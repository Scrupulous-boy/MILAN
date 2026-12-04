// milan-crawler: MILAN AI's own crawler. Reads public news feeds and Wikipedia
// article pages (plain web pages, no third-party API) into a local SQLite index
// that the Python agent searches. Listens on localhost only.
package main

import (
	"database/sql"
	"encoding/json"
	"encoding/xml"
	"flag"
	"fmt"
	"html"
	"io"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"

	nethtml "golang.org/x/net/html"
	_ "modernc.org/sqlite"
)

const userAgent = "MILANbot/1.0 (+https://milanlife.in)"

type feed struct{ Source, Topic, URL string }

var feeds = []feed{
	{"The Hindu", "india", "https://www.thehindu.com/news/national/feeder/default.rss"},
	{"The Hindu", "world", "https://www.thehindu.com/news/international/feeder/default.rss"},
	{"The Hindu", "business", "https://www.thehindu.com/business/feeder/default.rss"},
	{"The Hindu", "sport", "https://www.thehindu.com/sport/feeder/default.rss"},
	{"The Hindu", "technology", "https://www.thehindu.com/sci-tech/technology/feeder/default.rss"},
	{"The Hindu", "science", "https://www.thehindu.com/sci-tech/science/feeder/default.rss"},
	{"The Hindu", "health", "https://www.thehindu.com/sci-tech/health/feeder/default.rss"},
	{"Hindustan Times", "india", "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml"},
	{"Hindustan Times", "sport", "https://www.hindustantimes.com/feeds/rss/sports/rssfeed.xml"},
	{"Hindustan Times", "entertainment", "https://www.hindustantimes.com/feeds/rss/entertainment/rssfeed.xml"},
	{"Mint", "markets", "https://www.livemint.com/rss/markets"},
	{"BBC", "world", "https://feeds.bbci.co.uk/news/world/rss.xml"},
	{"BBC", "technology", "https://feeds.bbci.co.uk/news/technology/rss.xml"},
	{"BBC", "science", "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml"},
	{"BBC", "health", "https://feeds.bbci.co.uk/news/health/rss.xml"},
}

var seedTopics = []string{
	"Prime Minister of India", "President of India", "Vice President of India",
	"Chief Minister of Uttar Pradesh", "Chief Justice of India", "Governor of the Reserve Bank of India",
	"President of the United States", "Prime Minister of the United Kingdom", "Secretary-General of the United Nations",
}

var (
	db     *sql.DB
	client = &http.Client{Timeout: 25 * time.Second}
	tagRe  = regexp.MustCompile(`<[^>]+>`)
	spRe   = regexp.MustCompile(`\s+`)
	refRe  = regexp.MustCompile(`\[(\d+|[a-z]|note \d+|citation needed)\]`)
	resRe  = regexp.MustCompile(`class="mw-search-result-heading"[^>]*>\s*<a href="(/wiki/[^"#?]+)"`)
	wikiMu sync.Mutex
	wikiAt time.Time
)

func clean(s string) string {
	s = html.UnescapeString(tagRe.ReplaceAllString(s, " "))
	return strings.TrimSpace(spRe.ReplaceAllString(s, " "))
}

func cut(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

func fetch(u string) ([]byte, string, error) {
	req, err := http.NewRequest("GET", u, nil)
	if err != nil {
		return nil, "", err
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept-Language", "en")
	resp, err := client.Do(req)
	if err != nil {
		return nil, "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, "", fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, 6<<20))
	return b, resp.Request.URL.String(), err
}

var layouts = []string{time.RFC1123Z, time.RFC1123, time.RFC3339, "Mon, 2 Jan 2006 15:04:05 -0700", "Mon, 2 Jan 2006 15:04:05 MST", "Mon, 02 Jan 2006 15:04:05 -0700"}

func parseTime(s string) int64 {
	s = strings.TrimSpace(s)
	for _, l := range layouts {
		if t, err := time.Parse(l, s); err == nil {
			return t.Unix()
		}
	}
	return time.Now().Unix()
}

type feedDoc struct {
	Items []struct {
		Title string `xml:"title"`
		Link  string `xml:"link"`
		Desc  string `xml:"description"`
		Pub   string `xml:"pubDate"`
	} `xml:"channel>item"`
	Entries []struct {
		Title   string `xml:"title"`
		Links   []struct {
			Href string `xml:"href,attr"`
		} `xml:"link"`
		Summary string `xml:"summary"`
		Updated string `xml:"updated"`
	} `xml:"entry"`
}

func upsertDoc(link, kind, source, topic, title, body string, published int64) error {
	_, err := db.Exec(`INSERT INTO docs(url,kind,source,topic,title,body,published,fetched) VALUES(?,?,?,?,?,?,?,?)
ON CONFLICT(url) DO UPDATE SET title=excluded.title, body=excluded.body, fetched=excluded.fetched`,
		link, kind, source, topic, title, body, published, time.Now().Unix())
	return err
}

func crawlFeed(f feed) (int, error) {
	b, _, err := fetch(f.URL)
	if err != nil {
		return 0, err
	}
	var d feedDoc
	dec := xml.NewDecoder(strings.NewReader(string(b)))
	dec.Strict = false
	dec.Entity = xml.HTMLEntity
	dec.CharsetReader = func(_ string, in io.Reader) (io.Reader, error) { return in, nil }
	if err := dec.Decode(&d); err != nil {
		return 0, err
	}
	n := 0
	add := func(title, link, body, pub string) {
		title, link = clean(title), strings.TrimSpace(link)
		if title == "" || !strings.HasPrefix(link, "http") {
			return
		}
		if upsertDoc(link, "news", f.Source, f.Topic, title, cut(clean(body), 600), parseTime(pub)) == nil {
			n++
		}
	}
	for _, it := range d.Items {
		add(it.Title, it.Link, it.Desc, it.Pub)
	}
	for _, e := range d.Entries {
		l := ""
		if len(e.Links) > 0 {
			l = e.Links[0].Href
		}
		add(e.Title, l, e.Summary, e.Updated)
	}
	return n, nil
}

func crawlAll() {
	var wg sync.WaitGroup
	var mu sync.Mutex
	sem := make(chan struct{}, 5)
	total, failed := 0, 0
	for _, f := range feeds {
		wg.Add(1)
		go func(f feed) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			n, err := crawlFeed(f)
			mu.Lock()
			defer mu.Unlock()
			if err != nil {
				failed++
				log.Printf("feed %s: %v", f.URL, err)
				return
			}
			total += n
		}(f)
	}
	wg.Wait()
	db.Exec(`DELETE FROM docs WHERE kind='news' AND published < ?`, time.Now().Add(-7*24*time.Hour).Unix())
	log.Printf("news crawl: %d items upserted, %d of %d feeds failed", total, failed, len(feeds))
}

// ---------- Wikipedia (article HTML, no API) ----------

type wikiPage struct {
	Title   string   `json:"title"`
	URL     string   `json:"url"`
	Lead    string   `json:"lead"`
	Infobox []string `json:"infobox"`
	Fetched int64    `json:"fetched"`
}

func attr(n *nethtml.Node, k string) string {
	for _, a := range n.Attr {
		if a.Key == k {
			return a.Val
		}
	}
	return ""
}

func hasClass(n *nethtml.Node, c string) bool {
	for _, x := range strings.Fields(attr(n, "class")) {
		if x == c {
			return true
		}
	}
	return false
}

func nodeText(n *nethtml.Node) string {
	var sb strings.Builder
	var walk func(*nethtml.Node)
	walk = func(n *nethtml.Node) {
		if n.Type == nethtml.ElementNode {
			switch n.Data {
			case "sup", "style", "script":
				return
			case "br", "li":
				sb.WriteString(" ")
			}
			if hasClass(n, "noprint") {
				return
			}
		}
		if n.Type == nethtml.TextNode {
			sb.WriteString(n.Data)
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(n)
	return strings.TrimSpace(spRe.ReplaceAllString(refRe.ReplaceAllString(sb.String(), ""), " "))
}

func parseArticle(b []byte) (string, []string) {
	doc, err := nethtml.Parse(strings.NewReader(string(b)))
	if err != nil {
		return "", nil
	}
	var content *nethtml.Node
	var find func(*nethtml.Node)
	find = func(n *nethtml.Node) {
		if content != nil {
			return
		}
		if n.Type == nethtml.ElementNode && n.Data == "div" && hasClass(n, "mw-parser-output") {
			content = n
			return
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			find(c)
		}
	}
	// Protected pages carry a small lock indicator that also uses .mw-parser-output,
	// so look only inside the article body (#mw-content-text).
	var root *nethtml.Node
	var byID func(*nethtml.Node)
	byID = func(n *nethtml.Node) {
		if root != nil {
			return
		}
		if n.Type == nethtml.ElementNode && attr(n, "id") == "mw-content-text" {
			root = n
			return
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			byID(c)
		}
	}
	byID(doc)
	if root == nil {
		root = doc
	}
	find(root)
	if content == nil {
		return "", nil
	}
	var paras, box []string
	stop := false
	var rows func(*nethtml.Node)
	rows = func(r *nethtml.Node) {
		if len(box) >= 40 {
			return
		}
		if r.Type == nethtml.ElementNode && r.Data == "tr" {
			var th, td *nethtml.Node
			for c := r.FirstChild; c != nil; c = c.NextSibling {
				if c.Type == nethtml.ElementNode && c.Data == "th" && th == nil {
					th = c
				}
				if c.Type == nethtml.ElementNode && c.Data == "td" && td == nil {
					td = c
				}
			}
			switch {
			case th != nil && td != nil:
				if k, v := nodeText(th), nodeText(td); k != "" && v != "" && len(v) < 400 {
					box = append(box, k+": "+v)
				}
			case th != nil || td != nil:
				cell := th
				if cell == nil {
					cell = td
				}
				if t := nodeText(cell); t != "" && len(t) < 300 {
					box = append(box, t)
				}
			}
			return
		}
		for c := r.FirstChild; c != nil; c = c.NextSibling {
			rows(c)
		}
	}
	var walk func(*nethtml.Node)
	walk = func(n *nethtml.Node) {
		if stop {
			return
		}
		if n.Type == nethtml.ElementNode {
			if n.Data == "h2" || (n.Data == "div" && hasClass(n, "mw-heading2")) {
				if len(paras) > 0 {
					stop = true
					return
				}
			}
			if n.Data == "table" {
				if hasClass(n, "infobox") && len(box) == 0 {
					rows(n)
				}
				return
			}
			if n.Data == "p" && !hasClass(n, "mw-empty-elt") {
				if t := nodeText(n); len(t) > 40 {
					paras = append(paras, t)
				}
				if len(paras) >= 4 {
					stop = true
				}
				return
			}
		}
		for c := n.FirstChild; c != nil; c = c.NextSibling {
			walk(c)
		}
	}
	walk(content)
	return strings.Join(paras, "\n\n"), box
}

func wikiGate() {
	wikiMu.Lock()
	defer wikiMu.Unlock()
	if d := time.Since(wikiAt); d < time.Second {
		time.Sleep(time.Second - d)
	}
	wikiAt = time.Now()
}

func resolveWiki(q string) (string, []byte, error) {
	wikiGate()
	b, final, err := fetch("https://en.wikipedia.org/w/index.php?title=Special:Search&go=Go&search=" + url.QueryEscape(q))
	if err != nil {
		return "", nil, err
	}
	if strings.Contains(final, "/wiki/") && !strings.Contains(final, "Special:Search") {
		return final, b, nil
	}
	m := resRe.FindSubmatch(b)
	if m == nil {
		return "", nil, fmt.Errorf("no Wikipedia article for %q", q)
	}
	wikiGate()
	b, final, err = fetch("https://en.wikipedia.org" + string(m[1]))
	return final, b, err
}

func wiki(q string, maxAge time.Duration) (*wikiPage, error) {
	key := strings.ToLower(strings.TrimSpace(q))
	var p wikiPage
	var box string
	err := db.QueryRow(`SELECT title,url,lead,infobox,fetched FROM wiki WHERE qkey=?`, key).Scan(&p.Title, &p.URL, &p.Lead, &box, &p.Fetched)
	cached := err == nil
	if cached {
		json.Unmarshal([]byte(box), &p.Infobox)
		if time.Since(time.Unix(p.Fetched, 0)) < maxAge {
			return &p, nil
		}
	}
	final, b, err := resolveWiki(q)
	if err != nil {
		if cached {
			return &p, nil
		}
		return nil, err
	}
	lead, lines := parseArticle(b)
	if lead == "" && len(lines) == 0 {
		if cached {
			return &p, nil
		}
		return nil, fmt.Errorf("could not read article for %q", q)
	}
	t := final[strings.Index(final, "/wiki/")+6:]
	if un, e := url.PathUnescape(t); e == nil {
		t = un
	}
	p = wikiPage{Title: strings.ReplaceAll(t, "_", " "), URL: final, Lead: lead, Infobox: lines, Fetched: time.Now().Unix()}
	bj, _ := json.Marshal(lines)
	db.Exec(`INSERT INTO wiki(qkey,title,url,lead,infobox,fetched) VALUES(?,?,?,?,?,?)
ON CONFLICT(qkey) DO UPDATE SET title=excluded.title,url=excluded.url,lead=excluded.lead,infobox=excluded.infobox,fetched=excluded.fetched`,
		key, p.Title, p.URL, p.Lead, string(bj), p.Fetched)
	upsertDoc(p.URL, "wiki", "Wikipedia", "reference", p.Title, cut(p.Lead+"\n"+strings.Join(lines, "\n"), 4000), p.Fetched)
	return &p, nil
}

func writeJSON(w http.ResponseWriter, code int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func main() {
	dbPath := flag.String("db", "/home/ec2-user/MILAN/ai/data/milan_ai.db", "sqlite file")
	listen := flag.String("listen", "127.0.0.1:7311", "listen address (keep it on localhost)")
	every := flag.Duration("every", 10*time.Minute, "news crawl interval")
	flag.Parse()
	var err error
	db, err = sql.Open("sqlite", "file:"+*dbPath+"?_pragma=busy_timeout(8000)&_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)")
	if err != nil {
		log.Fatal(err)
	}
	db.SetMaxOpenConns(1)
	for _, s := range []string{
		`CREATE TABLE IF NOT EXISTS docs(id INTEGER PRIMARY KEY, url TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, source TEXT, topic TEXT, title TEXT, body TEXT, published INTEGER, fetched INTEGER)`,
		`CREATE INDEX IF NOT EXISTS docs_kind_pub ON docs(kind, published DESC)`,
		`CREATE TABLE IF NOT EXISTS wiki(qkey TEXT PRIMARY KEY, title TEXT, url TEXT, lead TEXT, infobox TEXT, fetched INTEGER)`,
	} {
		if _, err := db.Exec(s); err != nil {
			log.Fatal(err)
		}
	}
	go func() {
		for {
			crawlAll()
			time.Sleep(*every)
		}
	}()
	go func() {
		for {
			for _, s := range seedTopics {
				if _, err := wiki(s, 12*time.Hour); err != nil {
					log.Printf("wiki seed %q: %v", s, err)
				}
			}
			time.Sleep(12 * time.Hour)
		}
	}()
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		var news, wk int
		db.QueryRow(`SELECT COUNT(*) FROM docs WHERE kind='news'`).Scan(&news)
		db.QueryRow(`SELECT COUNT(*) FROM wiki`).Scan(&wk)
		writeJSON(w, 200, map[string]int{"news": news, "wiki_pages": wk})
	})
	http.HandleFunc("/wiki", func(w http.ResponseWriter, r *http.Request) {
		q := strings.TrimSpace(r.URL.Query().Get("q"))
		if q == "" || len(q) > 200 {
			writeJSON(w, 400, map[string]string{"error": "q required"})
			return
		}
		p, err := wiki(q, 24*time.Hour)
		if err != nil {
			writeJSON(w, 404, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, 200, p)
	})
	http.HandleFunc("/crawl", func(w http.ResponseWriter, r *http.Request) {
		go crawlAll()
		writeJSON(w, 202, map[string]string{"status": "started"})
	})
	log.Printf("milan-crawler listening on %s", *listen)
	log.Fatal(http.ListenAndServe(*listen, nil))
}
