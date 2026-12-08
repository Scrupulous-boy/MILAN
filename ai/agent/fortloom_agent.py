#!/usr/bin/env python3
"""Fortloom agent - the reasoning layer of MILAN AI.

1. A small ML model (char n-gram TF-IDF + logistic regression) decides what a
   question needs: news, a fact, MILAN help, date/time, maths or plain chat.
2. Tools gather evidence: the news index built by the Go crawler, Wikipedia
   pages read by the crawler, a safe calculator, the clock and MILAN pages.
3. Evidence is ranked with BM25 plus bge embeddings (deep learning, by meaning).
4. The local Fortloom model (llama.cpp) writes the answer from that evidence.
Everything runs on this server and listens on localhost only. Question text is
never written to logs.
"""
import ast
import json
import operator
import os
import re
import sqlite3
import threading
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, CountVectorizer, TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, "..", "data"))
CRAWL_DB = os.path.join(DATA, "milan_ai.db")
EMB_DB = os.path.join(DATA, "fortloom_emb.db")
LLM_URL = "http://127.0.0.1:7312/v1/chat/completions"
EMBED_URL = "http://127.0.0.1:7313/v1/embeddings"
CRAWLER = "http://127.0.0.1:7311"
IST = timezone(timedelta(hours=5, minutes=30))
QUERY_PREFIX = "Represent this sentence for searching relevant passages: "
LLM_LOCK = threading.Lock()


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def post_json(url, payload, timeout):
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def get_json(url, timeout):
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return None


# ---------------- 1. intent model (machine learning) ----------------
TRAIN = {
    "news": ["latest news", "today's top news", "what is happening in india today", "what happened today",
             "aaj ki taza khabar", "aaj kya hua", "latest cricket news", "breaking news", "stock market news today",
             "what is happening in the world", "आज की ख़बरें", "ताज़ा समाचार", "duniya mein kya ho raha hai",
             "latest election results", "sensex today", "top headlines", "what is going on in bihar",
             "latest update on the war", "india news today", "tech news today", "what is trending today", "trending topics in india", "top trending searches", "what is viral right now", "trending on youtube", "most popular videos today", "aaj kya trend ho raha hai", "viral khabar", "आज क्या ट्रेंड हो रहा है", "ट्रेंडिंग वीडियो", "what are people searching for", "hot topics today", "latest viral video", "trending songs this week", "what is happening in sports today", "match result today", "gold price today", "weather news today", "petrol price today", "trending in the world"],
    "fact": ["who is the prime minister of india", "who is the president of india", "who is the chief minister of uttar pradesh",
             "pradhan mantri kaun hai", "bharat ke rashtrapati kaun hai", "भारत के प्रधानमंत्री कौन हैं", "capital of france",
             "who is the ceo of google", "who is narendra modi", "population of india", "who won the world cup",
             "who is the governor of rbi", "who is elon musk", "tell me about the taj mahal", "what is the capital of japan",
             "who founded tesla", "up ke cm kaun hai", "who is the us president", "where is mount everest",
             "who is the chief justice of india", "who is the defence minister of india", "who is the cm of maharashtra", "what is the currency of japan", "who discovered gravity", "who is virat kohli", "how many states in india", "rbi ka governor kaun hai", "who is the president of france", "what is the tallest building in the world", "bharat ka grih mantri kaun hai"],
    "milan": ["what is milan", "what is a dwn", "what is a decentralized identifier", "how much do storage plans cost",
              "is my data private on milan", "how do i upgrade storage", "milan kya hai", "mera data safe hai kya",
              "how to post on milan", "what is chameleon browser", "how does milan chat work", "who founded milan",
              "what is the refund policy", "how do i reset my password", "how to follow someone", "what is web5",
              "decentralized web node", "मिलान क्या है", "how do i delete my account", "what can milan ai do"],
    "time": ["what time is it", "today's date", "aaj kaun sa din hai", "what day is it today", "current time in india",
             "आज की तारीख", "time kya hua hai", "what is the date today", "which month is it", "kitne baje hain"],
    "math": ["what is 25 * 4", "2+2", "calculate 15% of 2000", "100 divided by 7", "square root of 144", "12 times 12",
             "2 to the power 10", "solve 45 + 87", "1000 minus 375", "5 ka square"],
    "chat": ["hi", "hello", "how are you", "thank you", "good morning", "tell me a joke", "write a poem about rain",
             "namaste", "kaise ho", "who are you", "what can you do", "help me write an email", "give me motivation",
             "shukriya", "bye", "explain machine learning simply", "what is photosynthesis", "how to learn coding",
             "suggest a movie", "write a short story", "hey", "good night", "what's up", "i am bored", "write a song about friendship", "teach me english", "how to be productive", "kya haal hai", "make me laugh", "explain gravity like i am five"],
}


def build_intent_model():
    X, y = [], []
    for label, rows in TRAIN.items():
        X += rows
        y += [label] * len(rows)
    m = make_pipeline(TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), sublinear_tf=True),
                      LogisticRegression(max_iter=3000, C=6))
    m.fit(X, y)
    return m


INTENT = build_intent_model()
RE_MATH = re.compile(r"\d+(\.\d+)?\s*([+\-*/x×÷^%]|times|plus|minus|divided by|into|to the power)\s*\d+|square root|\d+\s*ka\s+square", re.I)
RE_MILAN = re.compile(r"\b(milan|dwn|web5|chameleon|fortloom|milanlife)\b|मिलान", re.I)
RE_TIME = re.compile(r"\b(what time|time now|kitne baje|today'?s date|date today|aaj ki tar[ie]e?kh|aaj kaun sa din|what day is it)\b|आज की तारीख|कितने बजे", re.I)
RE_NEWS = re.compile(r"\b(news|latest|breaking|headlines?|khabar|khabren|taza|happening|updates?|trend(?:s|ing)?|viral|most searched)\b|ख़बर|खबर|समाचार|ताज़ा|ताजा|ट्रेंड|वायरल", re.I)


# ---- deep-learning router: small neural network on bge embeddings, trained by fortloom_router_train.py (PyTorch), run here with numpy ----
_RT = {"mt": None}


def _router_probs(text):
    p = os.path.join(DATA, "fortloom_router.npz")
    try:
        mt = os.path.getmtime(p)
    except OSError:
        return None
    if mt != _RT["mt"]:
        z = np.load(p, allow_pickle=False)
        if "n_layers" in z.files:
            layers = [(z["W%d" % i], z["b%d" % i]) for i in range(int(z["n_layers"]))]
        else:
            layers = [(z["W1"], z["b1"]), (z["W2"], z["b2"])]
        _RT.update(mt=mt, layers=layers, classes=[str(c) for c in z["classes"]])
    h = np.asarray(embed([text])[0], dtype=np.float32)
    L = _RT["layers"]
    for i, (W, bias) in enumerate(L):
        h = h @ W + bias
        if i < len(L) - 1:
            h = np.maximum(0.0, h)
    e = np.exp(h - h.max())
    return dict(zip(_RT["classes"], e / e.sum()))


def classify(q, q_en):
    if RE_TIME.search(q):
        return "time"
    if RE_MATH.search(q) and len(q) < 120:
        return "math"
    if RE_MILAN.search(q) or re.search(r"\bDID\b", q):
        return "milan"
    text = q_en + " " + q.lower()
    comb = dict(zip(INTENT.classes_, INTENT.predict_proba([text])[0]))
    try:
        rp = _router_probs(text)
    except Exception:
        rp = None
    if rp:
        comb = {c: 0.5 * comb.get(c, 0.0) + 0.5 * rp.get(c, 0.0) for c in set(comb) | set(rp)}
    label = max(comb, key=comb.get)
    if RE_NEWS.search(q) and label in ("chat", "fact"):
        label = "news"
    return label


# ---------------- query normalisation (Hindi / Hinglish -> English search terms) ----------------
DEVA_MAP = [("प्रधानमंत्री", "prime minister"), ("प्रधान मंत्री", "prime minister"), ("राष्ट्रपति", "president"),
            ("मुख्यमंत्री", "chief minister"), ("मुख्य मंत्री", "chief minister"), ("उत्तर प्रदेश", "uttar pradesh"),
            ("यूपी", "uttar pradesh"), ("भारत", "india"), ("अमेरिका", "united states"), ("राजधानी", "capital"),
            ("ख़बरें", "news"), ("खबरें", "news"), ("ख़बर", "news"), ("खबर", "news"), ("समाचार", "news"),
            ("ताज़ा", "latest"), ("ताजा", "latest"), ("आज", "today"), ("दुनिया", "world"), ("चुनाव", "election"),
            ("क्रिकेट", "cricket"), ("मौसम", "weather"), ("ट्रेंड", "trending"), ("वायरल", "viral"), ("कौन", "who"), ("क्या", "what")]
LATIN_MAP = [(r"\bpradhan\s*mantri\b|\bpradhanmantri\b", "prime minister"), (r"\brashtrapati\b", "president"),
             (r"\bmukhya\s*mantri\b|\bmukhyamantri\b", "chief minister"), (r"\bcm\b", "chief minister"),
             (r"\bpm\b", "prime minister"), (r"\bbharat\b|\bhindustan\b", "india"), (r"\bamerica\b|\bamerika\b|\busa\b", "united states"),
             (r"\brajdhani\b", "capital"), (r"\bkhabar\b|\bkhabren\b|\bsamachar\b|\btaza\b", "news"), (r"\baaj\b", "today"),
             (r"\bduniya\b", "world"), (r"\bchunav\b", "election"), (r"\bkaun\b", "who"), (r"\bkya\b", "what"),
             (r"\b(ke|ki|ka|hai|hain|ho|raha|rahi|batao|bataiye|mein|me)\b", "")]


def normalize(q):
    s = q.lower()
    for a, b in DEVA_MAP:
        s = s.replace(a, " " + b + " ")
    for a, b in LATIN_MAP:
        s = re.sub(a, " " + b + " ", s)
    if "chief minister" in s:
        s = re.sub(r"\bup\b", "uttar pradesh", s)
    s = re.sub(r"[\u0900-\u097F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


PLACES = r"(india|uttar pradesh|united states|united kingdom|uk|britain|bihar|maharashtra|delhi|gujarat|punjab|tamil nadu|kerala|karnataka|west bengal|rajasthan|madhya pradesh|china|russia|japan|pakistan|france|germany|canada|australia)"
OFFICES = r"(prime minister|vice president|president|chief minister|governor|chief justice|finance minister|home minister|foreign minister|defence minister|chancellor)"


def entity(q_en):
    s = q_en.lower().strip(" ?.!")
    s = re.sub(r"^(please\s+)?(tell me about|tell me|who\s+is|who's|who\s+are|who\s+was|what\s+is|what's|what\s+are|where\s+is|define|explain)\s+", "", s)
    m = re.match(r"^(the\s+)?capital (city )?of (.+)$", s)
    if m:
        return m.group(3).strip()
    s = re.sub(r"\b(the|current|currently|present|today|now|right now|abhi|who|what|is|are|of)\b", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    m = re.match(r"^%s\s+%s$" % (PLACES, OFFICES), s)
    if m:
        return m.group(2) + " of " + m.group(1)
    m = re.match(r"^%s\s+%s$" % (OFFICES, PLACES), s)
    if m:
        return m.group(1) + " of " + m.group(2)
    return s


# ---------------- 2. tools ----------------
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
       ast.Pow: operator.pow, ast.Mod: operator.mod, ast.FloorDiv: operator.floordiv, ast.USub: operator.neg, ast.UAdd: operator.pos}


def _ev(n):
    if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
        return n.value
    if isinstance(n, ast.BinOp) and type(n.op) in OPS:
        a, b = _ev(n.left), _ev(n.right)
        if isinstance(n.op, ast.Pow) and abs(b) > 100:
            raise ValueError("power too large")
        return OPS[type(n.op)](a, b)
    if isinstance(n, ast.UnaryOp) and type(n.op) in OPS:
        return OPS[type(n.op)](_ev(n.operand))
    raise ValueError("unsupported")


def safe_math(q):
    s = q.lower().replace("×", "*").replace("÷", "/").replace("^", "**")
    s = re.sub(r"(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)", r"(\1/100*\2)", s)
    s = re.sub(r"square root of\s*(\d+(?:\.\d+)?)", r"(\1**0.5)", s)
    s = re.sub(r"(\d+(?:\.\d+)?)\s*(?:ka\s+)?square\b", r"(\1**2)", s)
    s = re.sub(r"\bto the power( of)?\b", "**", s)
    s = re.sub(r"\b(times|x|into)\b", "*", s)
    s = re.sub(r"\bdivided by\b", "/", s)
    s = re.sub(r"\bplus\b", "+", s)
    s = re.sub(r"\bminus\b", "-", s)
    parts = re.findall(r"[\d\.\s\+\-\*/\(\)%]+", s)
    expr = max(parts, key=len).strip() if parts else ""
    if not re.search(r"\d", expr) or not re.search(r"[\+\-\*/%]", expr):
        return None, None
    try:
        v = _ev(ast.parse(expr, mode="eval").body)
    except Exception:
        return None, None
    if isinstance(v, float):
        v = round(v, 6)
    return expr, v


def embed(texts):
    r = post_json(EMBED_URL, {"input": texts}, 60)
    data = sorted(r["data"], key=lambda d: d.get("index", 0))
    M = np.array([d["embedding"] for d in data], dtype=np.float32)
    M /= (np.linalg.norm(M, axis=1, keepdims=True) + 1e-8)
    return M


def wiki_lookup(name):
    if not name or len(name) < 3:
        return None
    w = get_json(CRAWLER + "/wiki?q=" + urllib.parse.quote(name), 30)
    if not w or not (w.get("lead") or w.get("infobox")):
        return None
    return w


# ---------------- 3. news index: BM25 + embeddings ----------------
TOKEN = re.compile(r"(?u)\b\w\w+\b")
STOP = set(ENGLISH_STOP_WORDS)
GENERIC = {"news", "today", "latest", "top", "headlines", "headline", "breaking", "happening", "now", "update", "updates",
           "world", "india", "tell", "show", "give", "current", "events", "happened", "going"}
TOPICS = {"india": "india", "world": "world", "sport": "sport", "sports": "sport", "cricket": "sport", "business": "business",
          "market": "markets", "markets": "markets", "sensex": "markets", "tech": "technology", "technology": "technology",
          "science": "science", "health": "health", "entertainment": "entertainment", "bollywood": "entertainment"}


class NewsIndex:
    def __init__(self):
        self.lock = threading.Lock()
        self.docs, self.cv, self.X, self.idf, self.dl, self.avgdl = [], None, None, None, None, 1.0
        self.V, self.has = None, None
        con = sqlite3.connect(EMB_DB)
        con.execute("CREATE TABLE IF NOT EXISTS emb(url TEXT PRIMARY KEY, vec BLOB)")
        con.commit()
        con.close()

    def refresh(self):
        try:
            con = sqlite3.connect("file:%s?mode=ro" % CRAWL_DB, uri=True, timeout=15)
            rows = con.execute("SELECT url,source,topic,title,body,published FROM docs WHERE kind='news' ORDER BY published DESC LIMIT 3000").fetchall()
            con.close()
        except Exception as ex:
            log("news refresh failed:", ex)
            return
        docs = [{"url": r[0], "source": r[1] or "", "topic": r[2] or "", "title": r[3] or "", "body": r[4] or "",
                 "published": int(r[5] or 0)} for r in rows]
        if not docs:
            return
        cv = CountVectorizer(token_pattern=r"(?u)\b\w\w+\b", lowercase=True)
        X = cv.fit_transform([d["title"] + " " + d["title"] + " " + d["body"] for d in docs]).tocsc().astype(np.float32)
        n = X.shape[0]
        dl = np.asarray(X.sum(axis=1)).ravel()
        df = np.diff(X.indptr).astype(np.float32)
        idf = np.log(1.0 + (n - df + 0.5) / (df + 0.5)).astype(np.float32)
        V = np.zeros((n, 384), dtype=np.float32)
        has = np.zeros(n, dtype=bool)
        pos = {d["url"]: i for i, d in enumerate(docs)}
        con = sqlite3.connect(EMB_DB)
        for url, blob in con.execute("SELECT url, vec FROM emb"):
            i = pos.get(url)
            if i is not None:
                v = np.frombuffer(blob, dtype=np.float32)
                if v.shape[0] == 384:
                    V[i], has[i] = v, True
        con.close()
        with self.lock:
            self.docs, self.cv, self.X, self.idf, self.dl = docs, cv, X, idf, dl
            self.avgdl = float(dl.mean()) or 1.0
            self.V, self.has = V, has

    def embed_missing(self, limit):
        with self.lock:
            docs = list(self.docs)
            has = None if self.has is None else self.has.copy()
        todo = [d for i, d in enumerate(docs) if has is None or not has[i]][:limit]
        done = 0
        con = sqlite3.connect(EMB_DB)
        for k in range(0, len(todo), 8):
            batch = todo[k:k + 8]
            try:
                vecs = embed([(d["title"] + ". " + d["body"])[:400] for d in batch])
            except Exception as ex:
                log("embedding failed:", type(ex).__name__)
                break
            for d, v in zip(batch, vecs):
                con.execute("INSERT OR REPLACE INTO emb(url, vec) VALUES(?, ?)", (d["url"], v.astype(np.float32).tobytes()))
            con.commit()
            done += len(batch)
        con.close()
        return done

    def search(self, q_en, k=5):
        with self.lock:
            docs, cv, X, idf, dl, avgdl, V, has = self.docs, self.cv, self.X, self.idf, self.dl, self.avgdl, self.V, self.has
        if not docs:
            return [], 0.0
        toks = [t for t in TOKEN.findall(q_en.lower()) if t not in STOP]
        topic = next((TOPICS[t] for t in toks if t in TOPICS), None)
        specific = [t for t in toks if t not in GENERIC]
        if not specific:
            pool = [d for d in docs if topic is None or d["topic"] == topic] or docs
            out, seen = [], set()
            for d in sorted(pool, key=lambda d: -d["published"]):
                key = d["title"][:60].lower()
                if key not in seen:
                    seen.add(key)
                    out.append(d)
                if len(out) >= k:
                    break
            return out, 1.0
        bm = np.zeros(len(docs), dtype=np.float32)
        k1, b = 1.4, 0.75
        for t in set(specific):
            j = cv.vocabulary_.get(t)
            if j is None:
                continue
            col = X[:, j].toarray().ravel()
            bm += idf[j] * col * (k1 + 1) / (col + k1 * (1 - b + b * dl / avgdl))
        best = float(bm.max()) if len(bm) else 0.0
        score = bm / best if best > 0 else bm.copy()
        if has is not None and has.any():
            try:
                qv = embed([QUERY_PREFIX + q_en])[0]
                score = 0.55 * score + 0.45 * np.clip(V @ qv, 0, 1) * has
            except Exception:
                pass
        age_h = np.array([(time.time() - d["published"]) / 3600.0 for d in docs], dtype=np.float32)
        score = score * (1 + 0.25 * np.exp(-np.clip(age_h, 0, None) / 24.0))
        out, seen = [], set()
        for i in np.argsort(-score)[:k * 3]:
            if score[i] <= 0:
                break
            d = docs[int(i)]
            key = d["title"][:60].lower()
            if key not in seen:
                seen.add(key)
                out.append(d)
            if len(out) >= k:
                break
        return out, best


NEWS = NewsIndex()


def background():
    while True:
        NEWS.refresh()
        n = NEWS.embed_missing(160)
        if n:
            NEWS.refresh()
        time.sleep(120 if n else 300)


# ---------------- 4. answer ----------------
def now_ist():
    n = datetime.now(IST)
    return n.strftime("%A, %d %B %Y"), n.strftime("%I:%M %p").lstrip("0")


def fmt_date(ts):
    return datetime.fromtimestamp(ts, IST).strftime("%d %b %Y") if ts else ""


def _answer_core(body):
    t0 = time.time()
    msgs = [m for m in (body.get("messages") or []) if isinstance(m, dict) and str(m.get("text") or "").strip()]
    if not msgs:
        raise ValueError("no message")
    q = str(msgs[-1]["text"]).strip()[:1000]
    lang = str(body.get("lang") or "the same language as the user")[:80]
    q_en = normalize(q)
    intent = classify(q, q_en)
    day, clock = now_ist()
    ctx, sources = [], []
    wiki_ok = False

    def add_src(title, url):
        if url and not any(s["url"] == url for s in sources):
            sources.append({"title": title, "url": url})

    if intent == "time":
        ctx.append("Current date and time in India (IST): %s, %s." % (day, clock))
    if intent == "math":
        expr, val = safe_math(q)
        if expr is not None:
            ctx.append("Calculator (exact result): %s = %s" % (expr, val))
    if intent in ("fact", "news"):
        if intent == "fact":
            w = wiki_lookup(entity(q_en))
            if w:
                wiki_ok = True
                box = [l for l in (w.get("infobox") or []) if len(l) > 3][:7]
                ctx.append("Wikipedia article '%s' (read %s):\n%s\n%s" % (w.get("title"), fmt_date(w.get("fetched")), "\n".join(box), (w.get("lead") or "")[:360]))
                add_src(str(w.get("title")) + " - Wikipedia", w.get("url"))
        if intent == "news" or not wiki_ok:
            hits, best = NEWS.search(q_en, k=4 if intent == "news" else 2)
            if intent == "news" or best > 2.0:
                for d in hits[: (4 if intent == "news" else 2)]:
                    ctx.append("News from %s, %s: %s. %s" % (d["source"], fmt_date(d["published"]), d["title"], d["body"][:160]))
                    add_src(d["title"] + " (" + d["source"] + ")", d["url"])
    milan = [m for m in (body.get("milan") or []) if isinstance(m, dict) and m.get("text")]
    if intent == "milan":
        for m in milan[:2]:
            ctx.append("MILAN page '%s':\n%s" % (m.get("title", ""), str(m["text"])[:700]))
            add_src(m.get("title") or "MILAN", m.get("url"))

    context = "\n\n".join("[%d] %s" % (i + 1, c) for i, c in enumerate(ctx)) if ctx else "(none)"
    system = ("You are Fortloom, the AI assistant built into MILAN (milanlife.in), a privacy-first decentralized social network from India. "
              "\n"
              "Rules:\n"
              "- For news, current events and who holds an office now, use only the facts in CONTEXT. If CONTEXT does not contain the answer, say you do not have fresh information on that yet. Never invent names, numbers or dates.\n"
              "- Be clear and brief: at most 4 sentences, or up to 5 short bullet points for news.\n"
              "- Do not add a sources list or links; the app shows sources.\n"
              "- Reply only in the language named below.\n\n"
              "Today is %s and the time is %s IST. Reply language: %s.\n\nCONTEXT:\n%s") % (day, clock, lang, context)
    chat = [{"role": "system", "content": system}]
    for m in msgs[-5:-1]:
        chat.append({"role": "assistant" if m.get("role") == "assistant" else "user", "content": str(m["text"])[:500]})
    chat.append({"role": "user", "content": q})
    if not LLM_LOCK.acquire(timeout=100):
        return {"reply": "Fortloom is busy right now. Please try again in a moment.", "sources": [], "intent": intent,
                "cacheable": False, "usage": {}, "took_ms": int((time.time() - t0) * 1000)}
    try:
        temp = max(0.0, min(0.6, float(body.get("temperature") or 0.3)))
        r = post_json(LLM_URL, {"model": "fortloom", "messages": chat, "max_tokens": 280 if intent in ("news", "chat", "milan") else 160, "temperature": temp,
                                "top_p": 0.9, "repeat_penalty": 1.1, "cache_prompt": True}, 150)
    finally:
        LLM_LOCK.release()
    reply = ((r.get("choices") or [{}])[0].get("message") or {}).get("content", "").strip()
    reply = re.split(r"\n\s*(?:sources?|स्रोत)\s*:", reply, flags=re.I)[0].strip()
    u = r.get("usage") or {}
    took = int((time.time() - t0) * 1000)
    log("answered intent=%s context=%d took=%dms" % (intent, len(ctx), took))
    return {"reply": reply, "sources": sources[:4], "intent": intent, "cacheable": intent in ("milan", "math", "chat"),
            "usage": {"prompt_tokens": u.get("prompt_tokens", 0), "completion_tokens": u.get("completion_tokens", 0)},
            "took_ms": took}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send_json(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path.split("?")[0] == "/health":
            with NEWS.lock:
                n = len(NEWS.docs)
                e = int(NEWS.has.sum()) if NEWS.has is not None else 0
            return self.send_json(200, {"ok": True, "news_docs": n, "embedded": e})
        self.send_json(404, {"error": "not found"})

    def do_POST(self):
        if self.path.split("?")[0] != "/answer":
            return self.send_json(404, {"error": "not found"})
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > 300000:
            return self.send_json(413, {"error": "bad request size"})
        try:
            body = json.loads(self.rfile.read(n).decode("utf-8"))
            self.send_json(200, answer(body))
        except Exception as ex:
            log("answer failed:", type(ex).__name__, str(ex)[:160])
            self.send_json(500, {"error": "Fortloom could not answer right now."})



# ---- Fortloom fast path + in-memory answer cache (nothing written to disk) ----
import re as _fl_re, time as _fl_time, threading as _fl_thr
_FL_CACHE = {}
_FL_LOCK = _fl_thr.Lock()
_FL_TTL = {"news": 600, "fact": 21600, "chat": 86400, "milan": 3600, "time": 0, "math": 0}
_FL_PCT = _fl_re.compile(r"(\d+(?:\.\d+)?)\s*(?:%|percent)\s*of\s*(\d+(?:\.\d+)?)", _fl_re.I)
_FL_ARITH = _fl_re.compile(r"^[\d\s.+\-*/x\u00d7\u00f7^()%]+$")


def _fl_num(v):
    try:
        f = float(v)
    except Exception:
        return str(v)
    if f == int(f) and abs(f) < 1e15:
        return "{:,}".format(int(f))
    return ("%.6f" % f).rstrip("0").rstrip(".")


def _fl_fast(q):
    t = q.strip()
    m = _FL_PCT.search(t)
    if m:
        a, b = float(m.group(1)), float(m.group(2))
        return "math", "%s%% of %s is %s." % (_fl_num(a), _fl_num(b), _fl_num(a * b / 100.0))
    core = _fl_re.sub(r"^(?:what\s+is|what's|calculate|compute|solve|find)\s+", "", t.lower()).strip(" ?=.")
    if core and _FL_ARITH.match(core) and _fl_re.search(r"\d", core) and _fl_re.search(r"[+\-*/x\u00d7\u00f7^]", core):
        try:
            expr, val = safe_math(core)
        except Exception:
            expr, val = None, None
        if expr is not None and val is not None:
            return "math", "%s = %s" % (expr, _fl_num(val))
    return None, None


# ---- Fortloom trends tool: live Google and YouTube trends by country from MILAN Live data (no LLM, instant) ----
_TR_WORD = re.compile(r"trend|viral|most searched|ट्रेंड|वायरल", re.I)
_TR_YT = re.compile(r"youtube|video|song|gaana|gana|music|वीडियो|गाना|गाने|यूट्यूब", re.I)
_TR_CC = [("united states", "US"), ("usa", "US"), ("america", "US"), ("united kingdom", "GB"), ("uk", "GB"), ("britain", "GB"),
          ("england", "GB"), ("india", "IN"), ("bharat", "IN"), ("hindustan", "IN"), ("pakistan", "PK"), ("bangladesh", "BD"),
          ("nepal", "NP"), ("sri lanka", "LK"), ("canada", "CA"), ("australia", "AU"), ("new zealand", "NZ"), ("japan", "JP"),
          ("south korea", "KR"), ("korea", "KR"), ("singapore", "SG"), ("malaysia", "MY"), ("indonesia", "ID"), ("philippines", "PH"),
          ("thailand", "TH"), ("vietnam", "VN"), ("united arab emirates", "AE"), ("uae", "AE"), ("dubai", "AE"), ("saudi arabia", "SA"),
          ("saudi", "SA"), ("israel", "IL"), ("turkey", "TR"), ("egypt", "EG"), ("nigeria", "NG"), ("kenya", "KE"),
          ("south africa", "ZA"), ("germany", "DE"), ("france", "FR"), ("italy", "IT"), ("spain", "ES"), ("portugal", "PT"),
          ("netherlands", "NL"), ("ireland", "IE"), ("poland", "PL"), ("sweden", "SE"), ("ukraine", "UA"), ("russia", "RU"),
          ("brazil", "BR"), ("mexico", "MX"), ("argentina", "AR"), ("colombia", "CO"), ("chile", "CL"), ("peru", "PE"), ("guatemala", "GT")]
_TR_HI = [("भारत", "IN"), ("हिंदुस्तान", "IN"), ("अमेरिका", "US"), ("ब्रिटेन", "GB"), ("पाकिस्तान", "PK"), ("नेपाल", "NP"),
          ("बांग्लादेश", "BD"), ("जापान", "JP"), ("रूस", "RU"), ("कनाडा", "CA"), ("ऑस्ट्रेलिया", "AU"), ("दुबई", "AE"),
          ("जर्मनी", "DE"), ("फ्रांस", "FR")]
_TR_NAME, _TR_NAME_HI = {}, {}
for _n, _c in _TR_CC:
    _TR_NAME.setdefault(_c, _n.title().replace("Usa", "USA").replace("Uae", "UAE"))
for _n, _c in _TR_HI:
    _TR_NAME_HI.setdefault(_c, _n)


def _tr_country(q):
    for name, cc in _TR_HI:
        if name in q:
            return cc
    s = q.lower()
    for name, cc in _TR_CC:
        if re.search(r"\b" + re.escape(name) + r"\b", s):
            return cc
    return "IN"


def trends_tool(q, lang):
    yt = bool(_TR_YT.search(q))
    cc = _tr_country(q)
    hindi = "hindi" in lang.lower() or "हिन" in lang or bool(re.search(r"[\u0900-\u097F]", q))
    src = "YouTube Trending" if yt else "MILAN Live trends"
    con = sqlite3.connect("file:%s?mode=ro" % CRAWL_DB, uri=True, timeout=10)
    try:
        rows = con.execute("SELECT url, title, body, published FROM docs WHERE source = ? AND published > ?",
                           (src, int(time.time()) - 36 * 3600)).fetchall()
    finally:
        con.close()
    items = []
    for url, title, body, pub in rows:
        body = body or ""
        m = re.search(r"(?:Searched|Trending) in: ([A-Z,]+)", body)
        if not m or cc not in m.group(1).split(","):
            continue
        n = re.search(r"About (\d+)\+ searches|Views: (\d+)", body)
        num = int(n.group(1) or n.group(2)) if n else 0
        e = re.search(r"Channel: (.*?)\. Trending in:", body) if yt else re.search(r"Related headline: (.*?)\. Seen trending", body)
        extra = e.group(1) if e and e.group(1) not in ("none", "unknown") else ""
        items.append((num, int(pub or 0), title or "", url, extra, len(m.group(1).split(","))))
    if not items:
        return None
    def pick(pool, n, seen):
        out = []
        for it in pool:
            k = it[2].strip().lower()
            if k and k not in seen:
                seen.add(k)
                out.append(it)
            if len(out) >= n:
                break
        return out
    seen = set()
    local = sorted([it for it in items if it[5] <= 2], key=lambda x: (-x[0], -x[1]))
    wide = sorted([it for it in items if it[5] > 2], key=lambda x: (-x[0], -x[1]))
    top = pick(local, 5, seen)
    if len(top) < 5:
        top += pick(wide, 5 - len(top), seen)
    also = pick(wide, 2, seen)
    place = (_TR_NAME_HI.get(cc) if hindi else None) or _TR_NAME.get(cc, cc)
    if hindi:
        head = "%s में अभी %s:" % (place, "YouTube पर ट्रेंड हो रहे वीडियो" if yt else "Google पर सबसे ज़्यादा ट्रेंड हो रहे विषय")
        unit, foot = ("व्यूज़" if yt else "+ खोजें"), "MILAN Live से हर 10 मिनट में अपडेट।"
    else:
        head = "Top %s in %s right now:" % ("trending YouTube videos" if yt else "trending Google searches", place)
        unit, foot = ("views" if yt else "+ searches"), "Updated every 10 minutes from MILAN Live."
    lines = [head]
    for i, (num, pub, title, url, extra, ncc) in enumerate(top, 1):
        line = "%d. %s" % (i, title)
        if num:
            line += " (%s%s%s)" % (_fl_num(num), "" if unit.startswith("+") else " ", unit)
        if extra:
            line += " — " + extra
        lines.append(line)
    if also:
        lines.append(("कई देशों में भी ट्रेंड: " if hindi else "Also trending across many countries: ") + ", ".join(it[2] for it in also))
    lines.append(foot)
    return "\n".join(lines), [{"title": t + " (MILAN Live)", "url": u} for _, _, t, u, _, _ in top]


def answer(body):
    t0 = _fl_time.time()
    msgs = [m for m in (body.get("messages") or []) if isinstance(m, dict) and str(m.get("text") or "").strip()]
    if not msgs:
        raise ValueError("no message")
    q = str(msgs[-1]["text"]).strip()[:1000]

    def done(text, intent):
        return {"answer": text, "reply": text, "text": text, "sources": [], "intent": intent, "cacheable": False,
                "usage": {"prompt_tokens": 0, "completion_tokens": 0},
                "took_ms": int((_fl_time.time() - t0) * 1000), "fast": True}

    kind, text = _fl_fast(q) if q.isascii() else (None, None)
    if kind:
        return done(text, kind)
    try:
        q_en = normalize(q)
        intent = classify(q, q_en)
    except Exception:
        q_en, intent = q, ""
    if intent == "news" and _TR_WORD.search(q):
        try:
            tr = trends_tool(q, str(body.get("lang") or ""))
        except Exception as ex:
            log("trends tool error:", type(ex).__name__, ex)
            tr = None
        if tr:
            out = done(tr[0], "news")
            out["sources"], out["tool"] = tr[1], "trends"
            log("answered intent=news tool=trends took=%dms" % out["took_ms"])
            return out
    if intent == "time" and q.isascii():
        day, clock = now_ist()
        return done("It is %s IST on %s." % (clock, day), "time")
    key = None
    if len(msgs) == 1:
        try:
            temp = round(float(body.get("temperature") or 0.3), 1)
        except Exception:
            temp = 0.3
        key = (str(body.get("lang") or ""), " ".join(str(q).lower().split()).rstrip("?.!।؟？。 "), temp)  # CACHE-KEY-2: real words, not q_en
        with _FL_LOCK:
            hit = _FL_CACHE.get(key)
        if hit and hit[0] > _fl_time.time():
            out = dict(hit[1])
            out["cached"] = True
            out["took_ms"] = int((_fl_time.time() - t0) * 1000)
            return out
    out = _answer_core(body)
    if key and isinstance(out, dict) and (out.get("answer") or out.get("reply") or out.get("text")):
        ttl = _FL_TTL.get(str(out.get("intent") or ""), 3600)
        if ttl > 0:
            with _FL_LOCK:
                if len(_FL_CACHE) > 600:
                    for k in sorted(_FL_CACHE, key=lambda k: _FL_CACHE[k][0])[:200]:
                        _FL_CACHE.pop(k, None)
                _FL_CACHE[key] = (_fl_time.time() + ttl, dict(out))
    return out



# ---- Fortloom streaming: /answer_stream sends NDJSON events while the model writes ----
_FL_TLS = _fl_thr.local()
_fl_post_json_plain = post_json


def post_json(url, payload, timeout):
    sink = getattr(_FL_TLS, "sink", None)
    if sink is None or url != LLM_URL:
        return _fl_post_json_plain(url, payload, timeout)
    p = dict(payload)
    p["stream"] = True
    req = urllib.request.Request(url, data=json.dumps(p).encode("utf-8"), headers={"Content-Type": "application/json"})
    parts, usage = [], {}
    with urllib.request.urlopen(req, timeout=timeout) as r:
        for raw in r:
            line = raw.decode("utf-8", "ignore").strip()
            if not line.startswith("data:"):
                continue
            data = line[5:].strip()
            if data == "[DONE]":
                break
            try:
                ev = json.loads(data)
            except Exception:
                continue
            if ev.get("usage"):
                usage = ev["usage"]
            for ch in ev.get("choices") or []:
                piece = (ch.get("delta") or {}).get("content")
                if piece:
                    parts.append(piece)
                    try:
                        sink(piece)
                    except Exception:
                        pass
    return {"choices": [{"message": {"content": "".join(parts)}}], "usage": usage}


_fl_do_POST_plain = Handler.do_POST


def _fl_do_POST(self):
    if self.path.split("?")[0] != "/answer_stream":
        return _fl_do_POST_plain(self)
    n = int(self.headers.get("Content-Length") or 0)
    if n <= 0 or n > 300000:
        return self.send_json(413, {"error": "bad request size"})
    try:
        body = json.loads(self.rfile.read(n).decode("utf-8"))
    except Exception:
        return self.send_json(400, {"error": "bad request"})
    self.send_response(200)
    self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
    self.send_header("Cache-Control", "no-cache")
    self.end_headers()

    def emit(obj):
        try:
            self.wfile.write((json.dumps(obj, ensure_ascii=False) + "\n").encode("utf-8"))
            self.wfile.flush()
        except Exception:
            pass

    _FL_TLS.sink = lambda piece: emit({"t": "delta", "text": piece})
    _st_lock = threading.Lock()

    def _status(text):
        with _st_lock:
            emit({"t": "status", "text": str(text)[:120]})
    _FL_TLS.status = _status
    try:
        _status("Thinking...")
        out = answer(body)
        ev = {"t": "done"}
        ev.update(out if isinstance(out, dict) else {"reply": str(out)})
        emit(ev)
    except Exception as ex:
        log("answer_stream failed:", type(ex).__name__, str(ex)[:160])
        emit({"t": "error", "error": "Fortloom could not answer right now."})
    finally:
        _FL_TLS.sink = None
        _FL_TLS.status = None


Handler.do_POST = _fl_do_POST



# ---------------- Fortloom agentic core v3.1 (2026-12-07): plan -> tools -> check -> retry -> answer ----------------
LEARN_DB = os.path.join(DATA, "fortloom_learn.db")
_AG_QW = re.compile(r"\b(what|who|whom|whose|when|where|why|how|which|kya|kaun|kab|kahan|kaha|kyun|kaise|kitna|kitne|kitni|konsa|kaunsa)\b|क्या|कौन|कब|कहाँ|कहां|क्यों|कैसे|कितन", re.I)
_AG_STRONG = re.compile(r"\?\s+(?=\S)|;\s*|\s+(?:and also|also tell me|and then|saath hi)\s+|\s+साथ ही\s+", re.I)
_AG_AND = re.compile(r"\s+(?:and|aur|tatha)\s+|\s+(?:और|तथा)\s+", re.I)
_AG_FOLLOW = re.compile(r"\b(it|its|he|she|him|her|they|them|that|this|uska|uski|uske|iska|iski|iske|unka|unki|unke|inka|inki|wo|woh|more|detail|details)\b|उसका|उसकी|उसके|इसका|इसकी|इसके|उनका|उनकी|उनके", re.I)
_AG_WHO = re.compile(r"\b(who|whom|whose|what is|what are|what was|kaun|kya hai|kya tha|kya hota)\b|कौन|क्या है|क्या था", re.I)
_AG_SMALL = re.compile(r"\b(how are you|kaise ho|kya haal|kya chal|hello|hi|hey|thanks|thank you|shukriya|good (morning|night|evening)|your name|tum kaun|aap kaun|who are you)\b", re.I)


def _ag_plan(q):
    parts = []
    for p in _AG_STRONG.split(q):
        p = p.strip(" ?.,!")
        if not p:
            continue
        sub = [s.strip(" ?.,!") for s in _AG_AND.split(p)]
        if len(sub) > 1 and all(len(s.split()) >= 2 and _AG_QW.search(s) for s in sub):
            parts.extend(sub)
        else:
            parts.append(p)
    parts = [p for p in parts if len(p) >= 2]
    return parts[:3] if len(parts) > 1 else [q]


def _ag_prev_question(msgs, q):
    users = [str(m.get("text") or "") for m in msgs[:-1] if m.get("role") != "assistant"]
    if users and (len(q.split()) <= 5 or _AG_FOLLOW.search(q)):
        return users[-1][:300]
    return ""


_AG_PAST = re.compile(r"\b(first|former|previous|last|earlier|was|were|history|list|all|pehle|pehla|purane|1947)\b|पहले|पूर्व", re.I)
_AG_IAST = re.compile(r"[āīūṛṝḷṅṭḍṇśṣṃḥēō]")


def _ag_instant(part, p_en, w, lang):
    """Answer 'who holds office X now' straight from the Wikipedia infobox, without the LLM."""
    mo = re.search(OFFICES, p_en, re.I)
    if _AG_PAST.search(part) or not mo:
        return None
    title = _ag_clean(w.get("title") or "")
    if mo.group(1).lower() not in title.lower():
        return None
    for l in (w.get("infobox") or [])[:12]:
        m = re.match(r"\s*Incumbent\s+(.+?)\s+since\s+(.+?)\s*$", str(l))
        if m:
            name, since = _ag_clean(m.group(1)), _ag_clean(m.group(2))
            if not (2 < len(name) < 60) or _AG_IAST.search(name) or not since:
                return None
            lg = (lang or "").lower()
            if lg.startswith("hinglish"):
                return "%s abhi %s hain, %s se." % (title, name, since)
            if lg.startswith("hindi"):
                return "%s इस समय %s हैं (%s से)।" % (title, name, since)
            return "The %s is %s, in office since %s." % (title, name, since)
    return None


def _ag_clean(t):
    t = re.sub(r"\s*\(([^()]*)\)", lambda m: "" if (re.search(r"[^\x00-\x7f]", m.group(1)) or re.search(r"\b(ISO|IAST|lit\.|pronounced|listen|transl)", m.group(1))) else m.group(0), str(t or ""))
    t = re.sub(r"\S*[āīūṛṝḷṅṭḍṇśṣṃḥēō]\S*", "", t)
    return re.sub(r"\s{2,}", " ", t).strip()


def _ag_wiki_ctx(w):
    box = [_ag_clean(l) for l in (w.get("infobox") or []) if len(l) > 3][:7]
    box = [l for l in box if len(l) > 3 and sum(ord(ch) > 127 for ch in l) <= len(l) * 0.3 and not l.lower().startswith(("logo", "flag", "emblem", "seal"))]
    return "Wikipedia article '%s' (read %s):\n%s\n%s" % (w.get("title"), fmt_date(w.get("fetched")), "\n".join(box), _ag_clean(w.get("lead") or "")[:320])


def _ag_tools(part, lang, prev, milan, add_ctx, add_src, status=None):
    status = status or (lambda text: None)
    p_en = normalize(part)
    s_en = (normalize(prev) + " " + p_en).strip() if prev else p_en
    try:
        intent = classify(part, p_en)
    except Exception:
        intent = "chat"
    step = {"q": part[:90], "intent": intent, "tools": [], "found": False}

    def use(name, ok):
        step["tools"].append(name + (":ok" if ok else ":miss"))
        if ok:
            step["found"] = True

    if intent == "time":
        day, clock = now_ist()
        add_ctx("Current date and time in India (IST): %s, %s." % (day, clock))
        use("clock", True)
        return step
    if intent == "math":
        expr, val = safe_math(part)
        if expr is not None:
            add_ctx("Calculator (exact result): %s = %s" % (expr, val))
        use("calculator", expr is not None)
        return step
    if intent == "milan":
        n = 0
        for m in milan[:2]:
            add_ctx("MILAN page '%s':\n%s" % (m.get("title", ""), str(m["text"])[:700]))
            add_src(m.get("title") or "MILAN", m.get("url"))
            n += 1
        use("milan_pages", n > 0)
        return step
    if intent == "news" and _TR_WORD.search(part):
        status("Looking at live trends...")
        try:
            tr = trends_tool(part, lang)
        except Exception:
            tr = None
        if tr:
            add_ctx("Live trends right now:\n" + "\n".join(l.strip()[:110] for l in str(tr[0]).splitlines() if l.strip())[:520])
            for s in (tr[1] or [])[:2]:
                if isinstance(s, dict):
                    add_src(s.get("title") or "Trends", s.get("url"))
        use("trends", bool(tr))
        if tr:
            return step
    if intent == "fact" or (intent == "chat" and _AG_WHO.search(part) and not _AG_SMALL.search(part)):
        names = []
        for n in ((entity(normalize(prev)) if prev else ""), entity(s_en), entity(p_en)):
            n = (n or "").strip()
            if len(n) >= 3 and n not in names:
                names.append(n)
        status("Searching Wikipedia...")
        ok = False
        for n in names[:2]:
            w = wiki_lookup(n)
            if w:
                add_ctx(_ag_wiki_ctx(w))
                inst = _ag_instant(part, p_en, w, lang)
                if inst:
                    step["instant"] = inst
                add_src(str(w.get("title")) + " - Wikipedia", w.get("url"))
                ok = True
                break
        use("wikipedia", ok)
    if intent == "news" or (intent == "fact" and not step["found"]):
        k = 3 if intent == "news" else 2
        status("Checking the latest news...")
        hits, best = NEWS.search(s_en, k=k)
        if not hits or best < 1.0:
            kw = " ".join(t for t in TOKEN.findall(p_en.lower()) if t not in STOP and t not in GENERIC)
            if kw and kw != s_en:
                h2, b2 = NEWS.search(kw, k=k)
                step["tools"].append("news_retry")
                if h2 and b2 > best:
                    hits, best = h2, b2
        ok = bool(hits) and (intent == "news" or best > 2.0)
        if ok:
            for d in hits[:k]:
                add_ctx("News from %s, %s: %s. %s" % (d["source"], fmt_date(d["published"]), d["title"], d["body"][:160]))
                add_src(d["title"] + " (" + d["source"] + ")", d["url"])
        use("news", ok)
    return step


def _ag_grounded(reply, context):
    toks = set(re.findall(r"\d[\d,.]*\d|\d{2,}", reply)) | set(re.findall(r"\b[A-Z][a-zA-Z]{3,}\b", reply))
    toks = {t for t in toks if t.lower() not in ("this", "that", "there", "these", "they", "today", "here", "milan", "fortloom")}
    if not toks:
        return None
    low = context.lower()
    return round(sum(1 for t in toks if t.lower() in low) / float(len(toks)), 2)


def _ag_learn(row):
    try:
        import sqlite3
        c = sqlite3.connect(LEARN_DB, timeout=5)
        c.execute("create table if not exists turns (ts integer, q text, lang text, intent text, plan text, tools text, n_ctx integer, grounded real, took_ms integer, reply text, feedback integer)")
        cur = c.execute("insert into turns values (?,?,?,?,?,?,?,?,?,?,NULL)", row)
        rid = cur.lastrowid
        c.execute("delete from turns where ts < ?", (int(time.time()) - 30 * 86400,))
        c.commit()
        c.close()
        return rid
    except Exception as ex:
        log("learn log failed:", type(ex).__name__, ex)


def _answer_core(body):
    t0 = time.time()
    msgs = [m for m in (body.get("messages") or []) if isinstance(m, dict) and str(m.get("text") or "").strip()]
    if not msgs:
        raise ValueError("no message")
    q = str(msgs[-1]["text"]).strip()[:1000]
    lang = str(body.get("lang") or "the same language as the user")[:80]
    day, clock = now_ist()
    milan = [m for m in (body.get("milan") or []) if isinstance(m, dict) and m.get("text")]
    ctx, sources, trace = [], [], []

    def add_ctx(c):
        if c and c not in ctx and len(ctx) < 9 and sum(len(x) for x in ctx) + len(c) <= 2200:
            ctx.append(c)

    def add_src(title, url):
        if url and not any(s["url"] == url for s in sources):
            sources.append({"title": title, "url": url})

    plan = _ag_plan(q)
    prev = _ag_prev_question(msgs, q) if len(plan) == 1 else ""
    status = getattr(_FL_TLS, "status", None) or (lambda text: None)
    if len(plan) > 1:
        status("Breaking your question into %d parts..." % len(plan))

    def run(part):
        lc, ls = [], []
        try:
            st = _ag_tools(part, lang, prev, milan, lc.append, lambda t, u: ls.append((t, u)), status)
        except Exception as ex:
            log("agent step failed:", type(ex).__name__, str(ex)[:120])
            st = {"q": part[:90], "intent": "chat", "tools": ["error"], "found": False}
        return st, lc, ls
    if len(plan) > 1:
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(max_workers=len(plan)) as pool:
            results = list(pool.map(run, plan))
    else:
        results = [run(plan[0])]
    for st, lc, ls in results:
        trace.append(st)
        for c in lc:
            add_ctx(c)
        for t, u in ls:
            add_src(t, u)
    status("Writing the answer...")
    intents = [s["intent"] for s in trace]
    intent = "news" if "news" in intents else (intents[0] if intents else "chat")
    inst = trace[0].get("instant") if (len(plan) == 1 and trace and not prev) else None
    if inst:
        sink = getattr(_FL_TLS, "sink", None)
        if sink:
            try:
                sink(inst)
            except Exception:
                pass
        took = int((time.time() - t0) * 1000)
        tools = [t for s in trace for t in s["tools"]] + ["instant"]
        log("answered brain=instant intent=%s tools=%s took=%dms" % (intent, ",".join(tools), took))
        turn = None if body.get("nolog") else _ag_learn((int(time.time()), q[:300], lang[:40], intent, json.dumps(plan, ensure_ascii=False)[:400], ",".join(tools)[:300], len(ctx), 1.0, took, inst[:400]))
        return {"reply": inst, "sources": sources[:4], "intent": intent, "cacheable": False, "usage": {"prompt_tokens": 0, "completion_tokens": 0},
                "took_ms": took, "plan": plan, "agent": trace, "grounded": 1.0, "turn": turn, "brain": "instant"}
    context = "\n\n".join("[%d] %s" % (i + 1, c) for i, c in enumerate(ctx)) if ctx else "(none)"
    extra = ""
    if len(plan) > 1:
        extra += "- The user asked %d things. Answer each one in order as a short numbered list:\n%s\n" % (len(plan), "\n".join("  %d. %s" % (i + 1, p) for i, p in enumerate(plan)))
    miss = [s["q"] for s in trace if s["intent"] in ("fact", "news") and not s["found"]]
    if miss:
        extra += "- CONTEXT has nothing about: %s. For that part, say plainly that you could not find it yet; do not guess.\n" % "; ".join(miss)
    if prev:
        extra += "- This is a follow-up to the user's earlier question: %s. Words like he, she, it, his, her, uska, uski, iska, unka refer to: %s. Answer about that, using CONTEXT.\n" % (prev[:200], (entity(normalize(prev)) or prev[:80]))
    system = ("You are Fortloom, the AI assistant built into MILAN (milanlife.in), a privacy-first decentralized social network from India.\n"
              "Rules:\n"
              "- For news, current events, numbers and who holds an office now, use only the facts in CONTEXT. If CONTEXT does not contain the answer, say you do not have that information yet. Never invent names, dates or numbers.\n"
              "- Be clear and brief: at most 4 sentences, or up to 5 short bullet points for news.\n"
              "- Do not add a sources list or links; the app shows sources.\n"
              "- Reply only in the language named below.\n") + extra + (
              "\nCONTEXT:\n%s\n\nToday is %s and the time is %s IST. Reply language: %s." % (context, day, clock, lang))
    chat = [{"role": "system", "content": system}]
    for m in msgs[-5:-1]:
        chat.append({"role": "assistant" if m.get("role") == "assistant" else "user", "content": str(m["text"])[:500]})
    chat.append({"role": "user", "content": q})
    if not LLM_LOCK.acquire(timeout=100):
        return {"reply": "Fortloom is busy right now. Please try again in a moment.", "sources": [], "intent": intent,
                "cacheable": False, "usage": {}, "took_ms": int((time.time() - t0) * 1000)}
    try:
        temp = max(0.0, min(0.6, float(body.get("temperature") or 0.3)))
        mt = 300 if len(plan) > 1 else (280 if intent in ("news", "chat", "milan") else 160)
        r = post_json(LLM_URL, {"model": "fortloom", "messages": chat, "max_tokens": mt, "temperature": temp,
                                "top_p": 0.9, "repeat_penalty": 1.1, "cache_prompt": True}, 150)
    finally:
        LLM_LOCK.release()
    reply = ((r.get("choices") or [{}])[0].get("message") or {}).get("content", "").strip()
    reply = re.split(r"\n\s*(?:sources?|स्रोत)\s*:", reply, flags=re.I)[0].strip()
    u = r.get("usage") or {}
    took = int((time.time() - t0) * 1000)
    grounded = _ag_grounded(reply, context) if ctx else None
    tools = [t for s in trace for t in s["tools"]]
    log("answered intent=%s plan=%d tools=%s context=%d grounded=%s took=%dms" % (intent, len(plan), ",".join(tools) or "-", len(ctx), grounded, took))
    turn = None if body.get("nolog") else _ag_learn((int(time.time()), q[:300], lang[:40], intent, json.dumps(plan, ensure_ascii=False)[:400], ",".join(tools)[:300], len(ctx), grounded, took, reply[:400]))
    return {"reply": reply, "sources": sources[:4], "intent": intent, "cacheable": intent in ("milan", "math", "chat") and len(plan) == 1,
            "usage": {"prompt_tokens": u.get("prompt_tokens", 0), "completion_tokens": u.get("completion_tokens", 0)},
            "took_ms": took, "plan": plan, "agent": trace, "grounded": grounded, "turn": turn}


_ag_answer_plain = answer


def answer(body):
    try:
        msgs = [m for m in (body.get("messages") or []) if isinstance(m, dict) and str(m.get("text") or "").strip()]
        q = str(msgs[-1]["text"]).strip()[:1000] if msgs else ""
        multi = bool(q) and len(_ag_plan(q)) > 1
    except Exception:
        multi = False
    if multi:
        return _answer_core(body)
    return _ag_answer_plain(body)



# ---------------- Fortloom feedback: /feedback stores a user's thumbs up/down on an answer ----------------
_fb_do_POST_prev = Handler.do_POST


def _fb_do_POST(self):
    if self.path.split("?")[0] != "/feedback":
        return _fb_do_POST_prev(self)
    try:
        n = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(min(max(n, 0), 2000)).decode("utf-8")) if n > 0 else {}
        turn, vote = int(body.get("turn")), int(body.get("vote"))
        if vote not in (1, -1) or turn <= 0:
            raise ValueError("bad vote")
        import sqlite3
        c = sqlite3.connect(LEARN_DB, timeout=5)
        cur = c.execute("update turns set feedback = ? where rowid = ?", (vote, turn))
        ok = cur.rowcount == 1
        c.commit()
        c.close()
        log("feedback turn=%d vote=%d ok=%s" % (turn, vote, ok))
        return self.send_json(200, {"ok": ok})
    except Exception:
        return self.send_json(400, {"ok": False, "error": "bad feedback"})


Handler.do_POST = _fb_do_POST



# ---------------- Fortloom speed v4: cached Wikipedia lookups (6h) ----------------
_wk_plain = wiki_lookup
_WK = {}
_WK_LOCK = threading.Lock()


def wiki_lookup(name):
    k = (name or "").strip().lower()
    now = time.time()
    with _WK_LOCK:
        hit = _WK.get(k)
    if hit and hit[0] > now:
        return hit[1]
    w = _wk_plain(name)
    with _WK_LOCK:
        if len(_WK) > 2000:
            _WK.clear()
        _WK[k] = (now + (21600 if w else 900), w)
    return w


# ---- Predictive engine v1: guess the question while it is typed, warm knowledge before Enter (no LLM) ----
_PF_LOCK = threading.Lock()
_PF_BUSY = set()
_PF_STATS = {"calls": 0, "warmed": 0, "already": 0}


def _pf_cached(name):
    k = (name or "").strip().lower()
    with _WK_LOCK:
        hit = _WK.get(k)
    return bool(hit and hit[0] > time.time())


def _pf_warm(name):
    k = name.strip().lower()
    with _PF_LOCK:
        if k in _PF_BUSY or len(_PF_BUSY) > 4:
            return
        _PF_BUSY.add(k)
    try:
        wiki_lookup(name)
        _PF_STATS["warmed"] += 1
    except Exception:
        pass
    finally:
        with _PF_LOCK:
            _PF_BUSY.discard(k)


def predict_prefetch(text):
    text = str(text or "")[:300].strip()
    if len(text) < 4:
        return {"intent": None, "entity": None, "cached": False, "warming": False}
    _PF_STATS["calls"] += 1
    p_en = normalize(text)
    try:
        intent = classify(text, p_en)
    except Exception:
        intent = "chat"
    name = ""
    if intent in ("fact", "news") or (intent == "chat" and _AG_WHO.search(text)):
        name = (entity(p_en) or "").strip()
    if len(name) < 3:
        return {"intent": intent, "entity": None, "cached": False, "warming": False}
    if _pf_cached(name):
        _PF_STATS["already"] += 1
        return {"intent": intent, "entity": name, "cached": True, "warming": False}
    threading.Thread(target=_pf_warm, args=(name,), daemon=True).start()
    return {"intent": intent, "entity": name, "cached": False, "warming": True}


_pf_prev_post = Handler.do_POST


def _pf_do_POST(self):
    if self.path.split("?")[0] != "/prefetch":
        return _pf_prev_post(self)
    try:
        n = int(self.headers.get("Content-Length") or 0)
        body = json.loads(self.rfile.read(min(n, 4096)) or b"{}")
        res, code = predict_prefetch(body.get("text")), 200
        res["stats"] = dict(_PF_STATS)
    except Exception as e:
        res, code = {"error": str(e)[:120]}, 400
    data = json.dumps(res).encode("utf-8")
    self.send_response(code)
    self.send_header("Content-Type", "application/json")
    self.send_header("Content-Length", str(len(data)))
    self.end_headers()
    self.wfile.write(data)


Handler.do_POST = _pf_do_POST


# ---- Predictive engine v2: learn which question tends to come next (PyTorch-trained nightly, numpy inference) ----
_PR = {"mt": None}


def _pred_db():
    con = sqlite3.connect(os.path.join(DATA, "fortloom_learn.db"), timeout=10)
    con.execute("CREATE TABLE IF NOT EXISTS pairs (ts integer, prev_q text, q text, intent text, entity text)")
    return con


def _pred_log_pair(body):
    users = [str(m.get("text") or "").strip() for m in (body.get("messages") or []) if isinstance(m, dict) and m.get("role") != "assistant"]
    users = [u for u in users if u]
    if not users:
        return None
    if body.get("nolog") or len(users) < 2:
        return users[-1]
    prev, q = users[-2][:400], users[-1][:400]

    def work():
        try:
            q_en = normalize(q)
            it = classify(q, q_en)
            en = (entity(q_en) or "").strip() if (it in ("fact", "news") or _AG_WHO.search(q)) else ""
            if prev and _AG_FOLLOW.search(q):
                en = (entity(normalize(prev)) or "").strip() or en
            con = _pred_db()
            with con:
                con.execute("INSERT INTO pairs VALUES (?, ?, ?, ?, ?)", (int(time.time()), prev, q, it, en[:80]))
                con.execute("DELETE FROM pairs WHERE ts < ?", (int(time.time()) - 30 * 86400,))
            con.close()
        except Exception:
            pass
    threading.Thread(target=work, daemon=True).start()
    return q


def _pred_model():
    p = os.path.join(DATA, "fortloom_predict.npz")
    try:
        mt = os.path.getmtime(p)
    except OSError:
        return None
    if mt != _PR["mt"]:
        z = np.load(p, allow_pickle=False)
        _PR.update(mt=mt, layers=[(z["W%d" % i], z["b%d" % i]) for i in range(int(z["n_layers"]))],
                   classes=[str(c) for c in z["classes"]], E=z["mem_E"], nxt=[str(x) for x in z["mem_next"]])
    return _PR


def predict_next(q):
    m = _pred_model()
    if not m:
        return None
    e = np.asarray(embed([q])[0], dtype=np.float32)
    h = e
    for i, (W, b) in enumerate(m["layers"]):
        h = h @ W + b
        if i < len(m["layers"]) - 1:
            h = np.maximum(0.0, h)
    p = np.exp(h - h.max())
    p /= p.sum()
    k = int(p.argmax())
    sims = m["E"] @ e
    ents = []
    for i in np.argsort(-sims)[:6]:
        if sims[i] >= 0.80 and m["nxt"][i] and m["nxt"][i] not in ents:
            ents.append(m["nxt"][i])
    return {"intent": m["classes"][k], "p": round(float(p[k]), 3), "entities": ents[:2]}


def _pred_after(q):
    try:
        r = predict_next(q)
        if r:
            for en in r["entities"]:
                if not _pf_cached(en):
                    _pf_warm(en)
    except Exception:
        pass


_pred_core_prev = _answer_core


def _answer_core(body, *a, **k):
    q = None
    try:
        q = _pred_log_pair(body)
    except Exception:
        pass
    res = _pred_core_prev(body, *a, **k)
    if q and not body.get("nolog"):
        threading.Thread(target=_pred_after, args=(q,), daemon=True).start()
    return res


# ---- Predictive engine v3: predict rising trends and prepare their knowledge before people ask ----
_PT_STATS = {"cycles": 0, "warmed": 0, "last": None, "top": []}


def predict_rising(limit=8):
    con = sqlite3.connect("file:%s?mode=ro" % CRAWL_DB, uri=True, timeout=10)
    try:
        rows = con.execute("SELECT title, body, published FROM docs WHERE source = ? AND published > ?",
                           ("MILAN Live trends", int(time.time()) - 24 * 3600)).fetchall()
    finally:
        con.close()
    now, score = time.time(), {}
    for title, body, pub in rows:
        t = re.sub(r"\s+", " ", str(title or "")).strip()
        if not (3 <= len(t) <= 80):
            continue
        m = re.search(r"(?:Searched|Trending) in: ([A-Z,]+)", body or "")
        nc = len(m.group(1).split(",")) if m else 1
        age_h = max(0.0, (now - float(pub or now)) / 3600.0)
        s = nc * (2.0 if age_h < 3 else 1.0) / (1.0 + age_h / 6.0)
        k = t.lower()
        if k not in score or s > score[k][0]:
            score[k] = (s, t)
    return [t for s, t in sorted(score.values(), reverse=True)[:limit]]


def _pt_loop():
    time.sleep(20)
    while True:
        try:
            top = predict_rising(8)
            _PT_STATS.update(cycles=_PT_STATS["cycles"] + 1, last=int(time.time()), top=top[:5])
            for t in top:
                if not _pf_cached(t):
                    _pf_warm(t)
                    _PT_STATS["warmed"] += 1
                    time.sleep(2)
        except Exception as e:
            _PT_STATS["error"] = str(e)[:120]
        time.sleep(1200)


threading.Thread(target=_pt_loop, daemon=True).start()

_pt_prev_get = Handler.do_GET


def _pt_do_GET(self):
    if self.path.split("?")[0] != "/predict_stats":
        return _pt_prev_get(self)
    try:
        m = _pred_model()
        res = {"typing": dict(_PF_STATS), "trends": dict(_PT_STATS), "next_question_model": bool(m),
               "model_classes": (m or {}).get("classes")}
    except Exception as e:
        res = {"error": str(e)[:120]}
    data = json.dumps(res).encode("utf-8")
    self.send_response(200)
    self.send_header("Content-Type", "application/json")
    self.send_header("Content-Length", str(len(data)))
    self.end_headers()
    self.wfile.write(data)


Handler.do_GET = _pt_do_GET


# ---- Predictive engine v4: predictive prefill. While the user pauses typing, the LLM reads the prompt in advance
#      (KV cache, 1 token), so after Enter only the new tail is processed and the first word comes sooner ----
_PP = {"seq": 0, "last": ("", 0.0), "enabled": True}
_PP_ONE = threading.Lock()
_PF_STATS.update(prefill_runs=0, prefill_skipped=0)
_pp_prev_post_json = post_json


def post_json(url, payload, timeout):
    if url == LLM_URL and getattr(_FL_TLS, "prefill", False):
        p = dict(payload)
        p["max_tokens"] = 1
        p.pop("stream", None)
        return _pp_prev_post_json(url, p, timeout)
    return _pp_prev_post_json(url, payload, timeout)


def _pp_run(text, seq):
    time.sleep(0.6)
    if _PP["seq"] != seq or LLM_LOCK.locked():
        _PF_STATS["prefill_skipped"] += 1
        return
    lt, lts = _PP["last"]
    if lt == text and time.time() - lts < 60:
        return
    if not _PP_ONE.acquire(blocking=False):
        _PF_STATS["prefill_skipped"] += 1
        return
    try:
        _FL_TLS.prefill = True
        _FL_TLS.sink = None
        _FL_TLS.status = None
        _PP["last"] = (text, time.time())
        _answer_core({"messages": [{"role": "user", "text": text}], "nolog": True})
        _PF_STATS["prefill_runs"] += 1
    except Exception as e:
        _PF_STATS["prefill_error"] = str(e)[:120]
    finally:
        _FL_TLS.prefill = False
        _PP_ONE.release()


_pp_prev_predict = predict_prefetch


def predict_prefetch(text):
    r = _pp_prev_predict(text)
    t = str(text or "")[:300].strip()
    if _PP["enabled"] and r.get("intent") in ("fact", "chat", "news") and len(t) >= 10:
        _PP["seq"] += 1
        threading.Thread(target=_pp_run, args=(t, _PP["seq"]), daemon=True).start()
        r["prefill"] = True
    return r


_pp_prev_post = Handler.do_POST


def _pp_do_POST(self):
    if self.path.split("?")[0] != "/prefill_mode":
        return _pp_prev_post(self)
    n = int(self.headers.get("Content-Length") or 0)
    body = json.loads(self.rfile.read(min(n, 200)) or b"{}")
    _PP["enabled"] = bool(body.get("on", True))
    data = json.dumps({"prefill": _PP["enabled"]}).encode()
    self.send_response(200)
    self.send_header("Content-Type", "application/json")
    self.send_header("Content-Length", str(len(data)))
    self.end_headers()
    self.wfile.write(data)


Handler.do_POST = _pp_do_POST


# ---- Qwen3.5 base model: keep "thinking" off so answers start at once (works for /completion prompts and chat requests) ----
_q35_prev_post = post_json
def post_json(url, body, *a, **k):
    try:
        if isinstance(body, dict):
            if 'chat/completions' in str(url):
                body = dict(body); kw = dict(body.get('chat_template_kwargs') or {}); kw.setdefault('enable_thinking', False); body['chat_template_kwargs'] = kw
            elif isinstance(body.get('prompt'), str):
                p = body['prompt']; i = p.rfind('<|im_start|>assistant\n')
                if i >= 0 and '<think>' not in p[i:]:
                    j = i + len('<|im_start|>assistant\n'); body = dict(body); body['prompt'] = p[:j] + '<think>\n\n</think>\n\n' + p[j:]
    except Exception:
        pass
    return _q35_prev_post(url, body, *a, **k)


# ---- Every language: answer in the language and script the user wrote in; cap answer length so no reply runs on ----
_LANG_MAX_TOKENS = 250
_LANG_SCRIPTS = [("\u0900", "\u097f", "the same language as the user, written in Devanagari script"), ("\u0980", "\u09ff", "Bengali (Bangla script)"), ("\u0a00", "\u0a7f", "Punjabi (Gurmukhi script)"), ("\u0a80", "\u0aff", "Gujarati"), ("\u0b00", "\u0b7f", "Odia"), ("\u0b80", "\u0bff", "Tamil"), ("\u0c00", "\u0c7f", "Telugu"), ("\u0c80", "\u0cff", "Kannada"), ("\u0d00", "\u0d7f", "Malayalam"), ("\u0d80", "\u0dff", "Sinhala"), ("\u0e00", "\u0e7f", "Thai"), ("\u0600", "\u06ff", "the same language as the user, written in Arabic script (Arabic, Urdu or Persian, whichever the user used)"), ("\u0590", "\u05ff", "Hebrew"), ("\u0400", "\u04ff", "the same language as the user, written in Cyrillic script"), ("\u0370", "\u03ff", "Greek"), ("\u3040", "\u30ff", "Japanese"), ("\uac00", "\ud7af", "Korean"), ("\u4e00", "\u9fff", "Chinese"), ("\u10a0", "\u10ff", "Georgian"), ("\u0530", "\u058f", "Armenian"), ("\u1200", "\u137f", "Amharic (Ge'ez script)"), ("\u1780", "\u17ff", "Khmer"), ("\u1000", "\u109f", "Burmese")]
def _lang_of(t):
    t = str(t or "")[-600:]; counts = {}
    for ch in t:
        for lo, hi, name in _LANG_SCRIPTS:
            if lo <= ch <= hi: counts[name] = counts.get(name, 0) + 1; break
    if "Japanese" in counts: return "Japanese"
    return max(counts, key=counts.get) if counts and max(counts.values()) >= 2 else None
_lang_prev_post = post_json
def post_json(url, body, *a, **k):
    try:
        if isinstance(body, dict) and 'chat/completions' in str(url) and isinstance(body.get('messages'), list) and body.get('max_tokens') != 1:
            msgs = [dict(m) for m in body['messages']]
            users = [m for m in msgs if m.get('role') == 'user' and isinstance(m.get('content'), str)]
            name = _lang_of(users[-1]['content'] if users else "")
            rule = ("\nIMPORTANT: Reply only in " + name + ".") if name else "\nIMPORTANT: Reply in exactly the same language the user wrote in (for example Spanish to Spanish, French to French, Hinglish to Hinglish). Do not switch to English unless the user wrote in English."
            for m in msgs:
                if m.get('role') == 'system' and isinstance(m.get('content'), str): m['content'] = m['content'] + rule; break
            else: msgs.insert(0, {'role': 'system', 'content': rule.strip()})
            body = dict(body); body['messages'] = msgs
            mt = body.get('max_tokens')
            if mt is None or mt > _LANG_MAX_TOKENS: body['max_tokens'] = _LANG_MAX_TOKENS
    except Exception:
        pass
    return _lang_prev_post(url, body, *a, **k)


# ---- Agentic tools v2: live weather, live currency, unit conversion, stricter time detection, better general-knowledge rules ----
import urllib.parse as _t2_up
_T2_CACHE = {}
def _t2_fetch(url, ttl=600):
    hit = _T2_CACHE.get(url)
    if hit and hit[0] > time.time():
        return hit[1]
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Fortloom/1.0 (milanlife.in)"})
        with urllib.request.urlopen(req, timeout=8) as r:
            v = json.loads(r.read().decode("utf-8"))
    except Exception:
        return None
    if len(_T2_CACHE) > 400:
        _T2_CACHE.clear()
    _T2_CACHE[url] = (time.time() + ttl, v)
    return v

RE_TIME = re.compile(r"\b(what\s+time|time\s+(?:kya|kitna|kitne|batao|bata|hua|ho\s*gaya)|kitne\s+baje|baje\s+(?:hai|hain)|(?:aaj|today)(?:'s)?\s+(?:ki\s+|ka\s+)?(?:date|tareekh|tarikh|tithi)|what\s+(?:day|date)\s+is|current\s+(?:time|date)|time\s+now|abhi\s+(?:kya|kitna)\s+time|kaun\s+sa\s+din|which\s+day\s+is\s+today|what'?s\s+the\s+(?:time|date))\b|समय\s+क्या|कितने\s+बजे|आज\s+की\s+तारीख|आज\s+कौन\s+सा\s+दिन|अभी\s+क्या\s+समय|तारीख\s+क्या", re.I)
_t2_prev_classify = classify
def classify(q, q_en):
    lab = _t2_prev_classify(q, q_en)
    if lab == "time" and not RE_TIME.search(q):
        return "chat"
    return lab

_T2_WMO = {0: "clear sky", 1: "mainly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "fog", 51: "light drizzle", 53: "drizzle", 55: "heavy drizzle", 56: "freezing drizzle", 57: "freezing drizzle", 61: "light rain", 63: "rain", 65: "heavy rain", 66: "freezing rain", 67: "freezing rain", 71: "light snow", 73: "snow", 75: "heavy snow", 77: "snow grains", 80: "rain showers", 81: "rain showers", 82: "heavy rain showers", 85: "snow showers", 86: "snow showers", 95: "thunderstorm", 96: "thunderstorm with hail", 99: "thunderstorm with hail"}
_T2_WX = re.compile(r"\b(weather|forecast|temperature|mausam|mosam|barish|baarish|humidity)\b|मौसम|तापमान|बारिश", re.I)
_T2_STOP = set("what whats what's is the a an in at of for today tomorrow now right current currently weather forecast temperature how hows will be like mausam mosam ka ki ke kaisa kaisi kaise hai hain rahega rahegi aaj kal abhi mein me barish baarish hoga hogi batao bataiye bata please tell me city humidity there".split())
_T2_STOP_HI = ["मौसम", "तापमान", "बारिश", "कैसा", "कैसी", "रहेगा", "बताइए", "बताओ", "क्या", "अभी", "आज", "कल", "का", "की", "के", "है", "में"]
def _t2_city(q):
    t = re.sub(r"[?!.,।]", " ", q)
    for w in _T2_STOP_HI:
        t = re.sub(r"(^|\s)" + w + r"(?=\s|$)", " ", t)
    words = [w for w in t.split() if w.lower() not in _T2_STOP and not w.isdigit()]
    return " ".join(words[:3]).strip()
def _t2_weather(q):
    city = _t2_city(q)
    if not city:
        return None, None, "no_city"
    res = []
    for cand in dict.fromkeys([city, city.split()[0], city.split()[-1]]):
        g = _t2_fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&name=" + _t2_up.quote(cand), 86400)
        res = (g or {}).get("results") or []
        if res:
            break
    if not res:
        return None, None, "not_found"
    p = res[0]
    name = ", ".join(x for x in (p.get("name"), p.get("admin1"), p.get("country")) if x)
    f = _t2_fetch("https://api.open-meteo.com/v1/forecast?latitude=%s&longitude=%s&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=3" % (p["latitude"], p["longitude"]), 900)
    if not f or not f.get("current"):
        return None, None, "forecast_failed"
    c, d = f["current"], f.get("daily") or {}
    lines = ["Live weather for %s (Open-Meteo, local time %s): %s, %s°C (feels like %s°C), humidity %s%%, wind %s km/h." % (name, str(c.get("time", "")).replace("T", " "), _T2_WMO.get(c.get("weather_code"), "mixed conditions"), c.get("temperature_2m"), c.get("apparent_temperature"), c.get("relative_humidity_2m"), c.get("wind_speed_10m"))]
    for i, day in enumerate((d.get("time") or [])[:3]):
        rain = (d.get("precipitation_probability_max") or [None, None, None])[i]
        lines.append("%s (%s): %s, %s°C to %s°C, chance of rain %s%%." % (["Today", "Tomorrow", "Day after tomorrow"][i], day, _T2_WMO.get(d["weather_code"][i], "mixed"), d["temperature_2m_min"][i], d["temperature_2m_max"][i], rain))
    return "\n".join(lines), ("Open-Meteo weather: " + name, "https://open-meteo.com/"), "ok"

_T2_CUR = {"usd": "USD", "dollar": "USD", "dollars": "USD", "डॉलर": "USD", "$": "USD", "inr": "INR", "rupee": "INR", "rupees": "INR", "rupaye": "INR", "rupaya": "INR", "rupay": "INR", "rs": "INR", "₹": "INR", "रुपये": "INR", "रुपए": "INR", "रुपया": "INR", "eur": "EUR", "euro": "EUR", "euros": "EUR", "यूरो": "EUR", "€": "EUR", "gbp": "GBP", "pound": "GBP", "pounds": "GBP", "£": "GBP", "jpy": "JPY", "yen": "JPY", "aed": "AED", "dirham": "AED", "dirhams": "AED", "sar": "SAR", "riyal": "SAR", "riyals": "SAR", "cny": "CNY", "yuan": "CNY", "rmb": "CNY", "aud": "AUD", "cad": "CAD", "sgd": "SGD", "chf": "CHF", "bdt": "BDT", "taka": "BDT", "pkr": "PKR", "npr": "NPR", "lkr": "LKR", "rub": "RUB", "ruble": "RUB", "rubles": "RUB", "krw": "KRW", "thb": "THB", "baht": "THB", "myr": "MYR", "ringgit": "MYR", "idr": "IDR", "rupiah": "IDR", "brl": "BRL", "zar": "ZAR", "mxn": "MXN", "kwd": "KWD", "qar": "QAR", "omr": "OMR", "bhd": "BHD", "nzd": "NZD", "hkd": "HKD"}
_T2_CUR_TRIG = re.compile(r"\d.*\b(usd|dollars?|inr|rupees?|rupaye|rupaya|eur|euros?|gbp|pounds?|yen|dirhams?|riyals?|yuan|taka|rubles?|ringgit|baht|aed|sar|cny|aud|cad|sgd|bdt|pkr|npr)\b|\b(usd|dollars?|eur|euros?|gbp|dirhams?|riyals?)\b.*\d|\b(exchange rate|conversion rate)\b|डॉलर|रुपये|रुपए|यूरो|[₹$€£]\s*\d|\d\s*[₹$€£]", re.I)
def _t2_currency(q):
    low = q.lower()
    for s in "₹$€£":
        low = low.replace(s, " " + s + " ")
    toks = re.findall(r"[a-z]+|[\u0900-\u097f]+|[₹$€£]", low)
    seen = []
    for t in toks:
        c = _T2_CUR.get(t)
        if c and c not in seen:
            seen.append(c)
    if not seen:
        return None
    m = re.search(r"(\d[\d,]*(?:\.\d+)?)", q)
    amt = float(m.group(1).replace(",", "")) if m else 1.0
    src = seen[0]
    dst = seen[1] if len(seen) > 1 else ("INR" if src != "INR" else "USD")
    data = _t2_fetch("https://open.er-api.com/v6/latest/" + src, 3600)
    if not data or data.get("result") != "success" or dst not in (data.get("rates") or {}):
        return None
    rate = data["rates"][dst]
    return ("Live exchange rate (ExchangeRate-API, updated %s): 1 %s = %.4f %s, so %s %s = %s %s." % (str(data.get("time_last_update_utc", ""))[:25], src, rate, dst, _fl_num(amt), src, "{:,.2f}".format(amt * rate), dst), ("Rates by ExchangeRate-API", "https://www.exchangerate-api.com"))

_T2_UNITS = {"km": ("km", 1000.0, "len"), "kilometer": ("km", 1000.0, "len"), "kilometers": ("km", 1000.0, "len"), "kilometre": ("km", 1000.0, "len"), "kilometres": ("km", 1000.0, "len"), "mile": ("miles", 1609.344, "len"), "miles": ("miles", 1609.344, "len"), "m": ("m", 1.0, "len"), "meter": ("m", 1.0, "len"), "meters": ("m", 1.0, "len"), "metre": ("m", 1.0, "len"), "metres": ("m", 1.0, "len"), "cm": ("cm", 0.01, "len"), "mm": ("mm", 0.001, "len"), "ft": ("ft", 0.3048, "len"), "feet": ("ft", 0.3048, "len"), "foot": ("ft", 0.3048, "len"), "inch": ("inches", 0.0254, "len"), "inches": ("inches", 0.0254, "len"), "yard": ("yards", 0.9144, "len"), "yards": ("yards", 0.9144, "len"), "kg": ("kg", 1.0, "mass"), "kilo": ("kg", 1.0, "mass"), "kilogram": ("kg", 1.0, "mass"), "kilograms": ("kg", 1.0, "mass"), "g": ("g", 0.001, "mass"), "gram": ("g", 0.001, "mass"), "grams": ("g", 0.001, "mass"), "lb": ("lb", 0.45359237, "mass"), "lbs": ("lb", 0.45359237, "mass"), "pound": ("lb", 0.45359237, "mass"), "pounds": ("lb", 0.45359237, "mass"), "oz": ("oz", 0.028349523, "mass"), "ounce": ("oz", 0.028349523, "mass"), "ounces": ("oz", 0.028349523, "mass"), "l": ("L", 1.0, "vol"), "liter": ("L", 1.0, "vol"), "liters": ("L", 1.0, "vol"), "litre": ("L", 1.0, "vol"), "litres": ("L", 1.0, "vol"), "ml": ("mL", 0.001, "vol"), "gallon": ("gallons", 3.785411784, "vol"), "gallons": ("gallons", 3.785411784, "vol")}
_T2_UNIT_RE = re.compile(r"(\d+(?:\.\d+)?)\s*([a-zA-Z]+)\s+(?:in|to|into|mein|me|=)\s+([a-zA-Z]+)", re.I)
_T2_TEMP_RE = re.compile(r"(-?\d+(?:\.\d+)?)\s*(?:°\s*)?(c|celsius|f|fahrenheit)\s+(?:in|to|into|mein|me)\s+(?:°\s*)?(c|celsius|f|fahrenheit)\b", re.I)
def _t2_units(q):
    m = _T2_TEMP_RE.search(q)
    if m:
        v, a, b = float(m.group(1)), m.group(2).lower()[0], m.group(3).lower()[0]
        if a != b:
            r = v * 9 / 5 + 32 if a == "c" else (v - 32) * 5 / 9
            return "Unit conversion (exact): %s°%s = %s°%s" % (_fl_num(v), a.upper(), _fl_num(round(r, 2)), b.upper())
    m = _T2_UNIT_RE.search(q)
    if m:
        a, b = _T2_UNITS.get(m.group(2).lower()), _T2_UNITS.get(m.group(3).lower())
        if a and b and a[2] == b[2] and a[0] != b[0]:
            v = float(m.group(1))
            return "Unit conversion (exact): %s %s = %s %s" % (_fl_num(v), a[0], _fl_num(round(v * a[1] / b[1], 4)), b[0])
    return None

_t2_prev_tools = _ag_tools
def _ag_tools(part, lang, prev, milan, add_ctx, add_src, status=None):
    st = status or (lambda text: None)
    try:
        u = _t2_units(part)
        if u:
            add_ctx(u)
            return {"q": part[:90], "intent": "math", "tools": ["units:ok"], "found": True}
        if _T2_CUR_TRIG.search(part):
            st("Checking live exchange rates...")
            r = _t2_currency(part)
            if r:
                add_ctx(r[0]); add_src(*r[1])
                return {"q": part[:90], "intent": "news", "tools": ["currency:ok"], "found": True}
        if _T2_WX.search(part):
            st("Checking live weather...")
            txt, src, why = _t2_weather(part)
            if txt:
                add_ctx(txt); add_src(*src)
                return {"q": part[:90], "intent": "news", "tools": ["weather:ok"], "found": True}
            add_ctx("Weather tool: " + ("the user did not name a place; ask which city they mean." if why == "no_city" else "could not get live weather for that place right now; say so briefly and do not guess any numbers."))
            return {"q": part[:90], "intent": "chat", "tools": ["weather:miss"], "found": False}
    except Exception as ex:
        log("tools v2 failed:", type(ex).__name__, str(ex)[:120])
    return _t2_prev_tools(part, lang, prev, milan, add_ctx, add_src, status)

_T2_RULES = ("\nMention today's date or the time only if the user asks for it."
             "\nFor general knowledge (science, geography, history, language, how-to, recipes, health basics, coding), answer from your own knowledge even when CONTEXT is empty or unrelated. The 'no fresh information' rule applies only to recent news and to who holds an office right now."
             "\nWhen CONTEXT has live weather, exchange-rate or unit-conversion data, use those exact numbers.")
_t2_prev_post = post_json
def post_json(url, body, *a, **k):
    try:
        if isinstance(body, dict) and 'chat/completions' in str(url) and isinstance(body.get('messages'), list) and body.get('max_tokens') != 1:
            msgs = [dict(m) for m in body['messages']]
            for m in msgs:
                if m.get('role') == 'system' and isinstance(m.get('content'), str) and _T2_RULES not in m['content']:
                    m['content'] = m['content'] + _T2_RULES
                    break
            body = dict(body); body['messages'] = msgs
    except Exception:
        pass
    return _t2_prev_post(url, body, *a, **k)


# ---- DATE-ONLY-IF-ASKED: drop today's date and time from the prompt unless the user asks about date or time ----
_DT_ASK = re.compile(r"\b(date|time|today|tomorrow|yesterday|aaj|kal|tarikh|tareekh|samay|baje|waqt|clock)\b|तारीख|तिथि|समय|आज|कल|তারিখ|সময়|تاریخ|وقت|日付|時間|日期|时间|дата|время", re.I)
_DT_RX = re.compile(r"\n*Today is [^\n]*? IST\.\s*")
_dt_prev_post = post_json
def post_json(url, body, *a, **k):
    try:
        if isinstance(body, dict) and "chat/completions" in str(url) and isinstance(body.get("messages"), list):
            ms = body["messages"]
            users = [m for m in ms if m.get("role") == "user"]
            q = str(users[-1].get("content") or "") if users else ""
            if ms and ms[0].get("role") == "system" and isinstance(ms[0].get("content"), str) and not _DT_ASK.search(q) and "\nCONTEXT:\n(none)" in ms[0]["content"]:
                s2 = _DT_RX.sub("\n", ms[0]["content"])
                if s2 != ms[0]["content"]:
                    body = dict(body); body["messages"] = [dict(ms[0], content=s2)] + list(ms[1:])
    except Exception:
        pass
    return _dt_prev_post(url, body, *a, **k)


# ---- NEWS-RELEVANCE-1: drop retrieved snippets that do not contain the question's key words, so the model cannot link unrelated news ----
_NR_STOP = set("the and are was were for what who how why when where which with from this that about tell please latest today news update kya kaise kyu kyon kab kahan kaun kaunsa hai hain hua hui hue tha thi aur abhi batao bataiye bata yeh woh kar karo raha rahi rahe hota hoti diya gaya gayi kuch koi sab phir mein mujhe hum aap".split())
_NR_TOOL = re.compile(r"Live weather|Open-Meteo|exchange|conversion|convert|\u00b0C|\bINR\b|\bUSD\b", re.I)
_nr_prev_post = post_json
def post_json(url, body, *a, **k):
    try:
        if isinstance(body, dict) and "chat/completions" in str(url) and isinstance(body.get("messages"), list):
            ms = body["messages"]
            s = ms[0].get("content") if ms and ms[0].get("role") == "system" else None
            users = [m for m in ms if m.get("role") == "user"]
            q = str(users[-1].get("content") or "") if users else ""
            if isinstance(s, str) and "\nCONTEXT:\n[" in s and q.isascii() and not _NR_TOOL.search(s.split("\nCONTEXT:\n", 1)[1]):
                terms = {w for w in re.findall(r"[a-z0-9]{3,}", q.lower()) if w not in _NR_STOP}
                if terms:
                    need = min(2, len(terms))
                    head, rest = s.split("\nCONTEXT:\n", 1)
                    m = re.search(r"\n\n(?=Today is |Reply language:)|\n(?=Mention today's date)", rest)
                    ctx, tail = (rest[:m.start()], rest[m.start():]) if m else (rest, "")
                    parts = re.split(r"\n\n(?=\[\d+\] )", ctx)
                    keep = [x for x in parts if sum(1 for w in terms if w in x.lower()) >= need]
                    if len(keep) < len(parts):
                        if keep:
                            new = "\n\n".join(re.sub(r"^\[\d+\]", "[%d]" % (i + 1), x) for i, x in enumerate(keep))
                        else:
                            new = "(none)"
                            head += "\n- CONTEXT has nothing about this question. Say plainly that you could not find reliable recent information about it yet. Do not guess and do not connect unrelated news."
                        body = dict(body); body["messages"] = [dict(ms[0], content=head + "\nCONTEXT:\n" + new + tail)] + list(ms[1:])
    except Exception:
        pass
    return _nr_prev_post(url, body, *a, **k)


# ---- INSTANT-1: greetings and "who is / tell me about X" answered in about a second, without the LLM ----
_I1_GREET = re.compile(r"^(?:hi+|hello+|helo|hey+|hola|namaste|namaskar|namaskaar|good\s+(?:morning|afternoon|evening|night)|gm|gn|thanks|thank\s*you|thank\s*u|thx|shukriya|dhanyavad|dhanyawad|bye|goodbye|ok\s+bye|नमस्ते|नमस्कार|धन्यवाद|शुक्रिया|हेलो|हाय|अलविदा)[\s!.,?]*$", re.I)
_I1_EN = re.compile(r"^(?:who\s+is|who's|who\s+was|tell\s+me\s+about|what\s+is|what's)\s+(?P<e>[^?]{2,60}?)\s*\??$", re.I)
_I1_HG = re.compile(r"^(?P<e>[^?]{2,60}?)\s+(?:kaun\s+(?:hai|hain|the|thi|h)|kon\s+(?:hai|hain|h)|ke\s+ba+re\s+(?:me|mein|main)\s+(?:batao|bataiye|btao|bata)|kya\s+(?:hai|h))\s*\??$", re.I)
_I1_HI = re.compile(r"^(?P<e>[^?\u0964]{2,60}?)\s+(?:कौन\s+(?:है|हैं|थे|थी)|के\s+बारे\s+में\s+(?:बताओ|बताइए|बताएं)|क्या\s+है)\s*[?\u0964]*$")
_I1_STOP = set("time date weather mausam news price rate today aaj tomorrow kal you your yourself tum tu aap me mera meri my mine i he she him her they them it this that uska uski iska iski unka woh wo ye yeh milan milanlife fortloom chameleon".split())
def _i1_lang(q):
    if re.search(r"[\u0900-\u097f]", q): return "hi"
    if re.search(r"\b(namaste|namaskar|shukriya|dhanyavad|dhanyawad|kaun|kon|batao|bataiye|kya|hai|hain|ke|baare|bare|mein)\b", q, re.I): return "hinglish"
    return "en"
def _i1_out(text, t0, kind):
    took = int((time.time() - t0) * 1000)
    log("answered brain=instant1 kind=%s took=%dms" % (kind, took))
    return {"reply": text, "answer": text, "text": text, "sources": [], "intent": "instant", "cacheable": False, "usage": {"prompt_tokens": 0, "completion_tokens": 0}, "took_ms": took, "brain": "instant1"}
def _i1_try(q, t0):
    lang = _i1_lang(q)
    if _I1_GREET.match(q):
        ql = q.lower()
        kind = "thanks" if re.search(r"thank|thx|shukriya|dhanya|धन्यवाद|शुक्रिया", ql) else "bye" if re.search(r"bye|अलविदा", ql) else "hello"
        R = {"hello": {"en": "Hello! I am Fortloom, the AI inside MILAN. Ask me anything.", "hinglish": "Namaste! Main Fortloom hoon, MILAN ka AI. Kuch bhi poochiye.", "hi": "नमस्ते! मैं Fortloom हूँ, MILAN का AI। कुछ भी पूछिए।"},
             "thanks": {"en": "You are welcome! Anything else I can help with?", "hinglish": "Koi baat nahi! Aur kuch poochna hai?", "hi": "आपका स्वागत है! और कुछ पूछना है?"},
             "bye": {"en": "Goodbye! Come back anytime.", "hinglish": "Bye! Phir milte hain.", "hi": "अलविदा! फिर मिलते हैं।"}}
        return _i1_out(R[kind][lang], t0, "greeting")
    m = _I1_EN.match(q) or _I1_HG.match(q) or _I1_HI.match(q)
    if not m: return None
    e = re.sub(r"^(?:the|a|an)\s+", "", m.group("e").strip(), flags=re.I).strip(" .,'\"")
    words = [w for w in re.split(r"\s+", e.lower()) if w]
    if not words or len(words) > 6 or re.search(r"\d", e) or any(w in _I1_STOP for w in words): return None
    if re.search(r"[\u0900-\u097f]", e) or (m.re is _I1_HG and any(w in ("ki", "ka", "ke", "mein", "me", "ko", "se", "ne", "aur") for w in words)): return None
    w = wiki_lookup(e)
    if not w: return None
    title, lead = _ag_clean(w.get("title") or ""), _ag_clean(w.get("lead") or "")
    if len(lead) < 40 or re.search(r"may refer to|refers? to:", lead, re.I): return None
    tl = title.lower()
    if not any(x in tl for x in words if len(x) >= 3) and not re.search(r"[\u0900-\u097f]", e): return None
    sents = re.split(r"(?<=[.!?])\s+", lead)
    text = ""
    for snt in sents:
        if len(text) + len(snt) > 420 and text: break
        text = (text + " " + snt).strip()
        if len(text) > 160 and text.count(".") >= 2: break
    pre = {"en": "", "hinglish": "Wikipedia ke anusaar: ", "hi": "Wikipedia के अनुसार: "}[lang]
    return _i1_out(pre + text + "\n\n(Source: Wikipedia)", t0, "wiki")
_I1_prev_answer = answer
def answer(body):
    t0 = time.time()
    try:
        msgs = body.get("messages") or []
        last = msgs[-1] if msgs else {}
        q = str(last.get("text") or last.get("content") or "").strip()
        if 0 < len(q) <= 120:
            out = _i1_try(q, t0)
            if out: return out
    except Exception as ex:
        log("instant1 skipped:", type(ex).__name__, str(ex)[:120])
    return _I1_prev_answer(body)


# ---- INSTANT-2: questions about Fortloom itself (which model, who made you, what can you do) answered instantly ----
_I2_WHO = re.compile(r"^(?:which|what)\s+(?:ai\s+)?model\s+(?:are\s+you|is\s+this)|^(?:who|what)\s+are\s+you|^are\s+you\s+(?:chat\s*gpt|gpt|gemini|claude|llama|qwen|deepseek|grok|copilot|a\s+bot|ai|human|real)|^what(?:'s|\s+is)\s+your\s+name|^your\s+name|^(?:aap|tum|tu|ap)\s+(?:kaun|kon)\s+(?:ho|hai|h)|^(?:aap|tum|tu|ap)\s+kaun\s*sa\s+model|^(?:kaun\s*sa|konsa)\s+model|^(?:aapka|tumhara|apka)\s+naam|^आप\s+कौन|^तुम\s+कौन|^आपका\s+नाम|^तुम्हारा\s+नाम|^कौन\s+सा\s+मॉडल", re.I)
_I2_MAKER = re.compile(r"^who\s+(?:made|created|built|developed|trained|owns)\s+you|^(?:aapko|tumhe|tumko|apko)\s+(?:kisne|kis\s+ne)\s+(?:banaya|bnaya|train)|^आपको\s+किसने|^तुम्हें\s+किसने", re.I)
_I2_CAN = re.compile(r"^what\s+can\s+you\s+(?:do|help)|^how\s+can\s+you\s+help|^(?:aap|tum|ap)\s+kya\s+(?:kya\s+)?kar\s+sakte|^आप\s+क्या\s+(?:क्या\s+)?कर\s+सकते", re.I)
_I2_R = {
 "who": {"en": "I am Fortloom, the AI inside MILAN (milanlife.in). The MILAN team trained me on an open-source base model, and I can answer in many languages.",
         "hinglish": "Main Fortloom hoon, MILAN (milanlife.in) ka AI. MILAN ki team ne mujhe ek open-source base model par train kiya hai, aur main kai bhashaon mein jawab de sakta hoon.",
         "hi": "मैं Fortloom हूँ, MILAN (milanlife.in) का AI। MILAN की टीम ने मुझे एक open-source base model पर train किया है, और मैं कई भाषाओं में जवाब दे सकता हूँ।"},
 "maker": {"en": "I was built by the MILAN team in India. They trained me on an open-source base model to be fast, honest and useful in many languages.",
           "hinglish": "Mujhe MILAN ki team ne India mein banaya hai. Unhone mujhe ek open-source base model par train kiya hai, taaki main tez, imaandaar aur kai bhashaon mein kaam ka rahoon.",
           "hi": "मुझे MILAN की टीम ने भारत में बनाया है। उन्होंने मुझे एक open-source base model पर train किया है, ताकि मैं तेज़, ईमानदार और कई भाषाओं में उपयोगी रहूँ।"},
 "can": {"en": "I can answer questions in many languages, tell you who someone is, give live weather, currency rates and unit conversions, share recent news, help with code and write messages for you. Just ask.",
         "hinglish": "Main kai bhashaon mein sawaalon ke jawab de sakta hoon, kisi vyakti ke baare mein bata sakta hoon, live mausam, currency rate aur unit conversion de sakta hoon, taaza news bata sakta hoon, coding mein madad kar sakta hoon aur aapke liye message likh sakta hoon. Bas poochiye.",
         "hi": "मैं कई भाषाओं में सवालों के जवाब दे सकता हूँ, किसी व्यक्ति के बारे में बता सकता हूँ, live मौसम, currency rate और unit conversion दे सकता हूँ, ताज़ा खबरें बता सकता हूँ, coding में मदद कर सकता हूँ और आपके लिए message लिख सकता हूँ। बस पूछिए।"}}
_I2_prev_answer = answer
def answer(body):
    t0 = time.time()
    try:
        msgs = body.get("messages") or []
        last = msgs[-1] if msgs else {}
        q = re.sub(r"[\s?!.\u0964]+$", "", str(last.get("text") or last.get("content") or "").strip())
        if 0 < len(q) <= 80:
            kind = "maker" if _I2_MAKER.search(q) else "can" if _I2_CAN.search(q) else "who" if _I2_WHO.search(q) else None
            if kind:
                return _i1_out(_I2_R[kind][_i1_lang(q)], t0, "self-" + kind)
    except Exception as ex:
        log("instant2 skipped:", type(ex).__name__, str(ex)[:120])
    return _I2_prev_answer(body)


# ---- PERMANENT-CACHE-1: answers saved on disk (survive restarts) and shared by all users; fresh data (weather, news, money, time) is never cached ----
_PC_DB = os.path.join(DATA, "fortloom_cache.db")
_PC_TTL = {"chat": 3 * 86400, "math": 3 * 86400, "fact": 2 * 86400, "milan": 86400}
_PC_FRESH = re.compile(r"weather|currency|units|news|trends|time|calculator", re.I)
_PC_BAD = re.compile(r"busy right now|try again in a moment|could not|do not have|don't have|nahi mili|not available", re.I)
def _pc_model():
    try:
        m = re.search(r"([^\s\"=/]+\.gguf)", open("/etc/systemd/system/fortloom-llm.service").read())
        return m.group(1) if m else "default"
    except Exception:
        return "default"
_PC_MODEL = _pc_model()
def _pc_con():
    c = sqlite3.connect(_PC_DB, timeout=5)
    c.execute("CREATE TABLE IF NOT EXISTS answers (k TEXT PRIMARY KEY, q TEXT, out TEXT, intent TEXT, created INTEGER, expires INTEGER, hits INTEGER DEFAULT 0)")
    return c
try:
    _c = _pc_con(); _c.execute("DELETE FROM answers WHERE expires < ?", (int(time.time()),)); _c.commit(); _c.close()
except Exception as _e:
    log("permanent cache init:", _e)
def _pc_key(q):
    return _PC_MODEL + "|" + re.sub(r"[\s?!.,\u0964]+$", "", " ".join(q.lower().split()))
_pc_prev_answer = answer
def answer(body):
    t0 = time.time()
    msgs = body.get("messages") or []
    last = msgs[-1] if msgs else {}
    q = str(last.get("text") or last.get("content") or "").strip()
    key = _pc_key(q) if len(msgs) == 1 and 0 < len(q) <= 300 else None
    if key:
        try:
            c = _pc_con()
            row = c.execute("SELECT out FROM answers WHERE k = ? AND expires > ?", (key, int(time.time()))).fetchone()
            if row:
                c.execute("UPDATE answers SET hits = hits + 1 WHERE k = ?", (key,)); c.commit(); c.close()
                out = json.loads(row[0]); out["cached"] = True; out["brain"] = "cache"; out["took_ms"] = int((time.time() - t0) * 1000)
                log("answered brain=cache took=%dms" % out["took_ms"])
                return out
            c.close()
        except Exception as ex:
            log("permanent cache read:", ex)
    out = _pc_prev_answer(body)
    try:
        if key and isinstance(out, dict) and out.get("brain") not in ("instant1", "cache"):
            reply = str(out.get("reply") or "")
            tools = ",".join(t for st in (out.get("agent") or []) for t in st.get("tools", []))
            ttl = _PC_TTL.get(str(out.get("intent") or ""))
            if ttl and len(reply) > 2 and not _PC_BAD.search(reply) and not _PC_FRESH.search(tools):
                keep = {k2: v for k2, v in out.items() if k2 not in ("turn", "cached")}
                c = _pc_con()
                c.execute("INSERT OR REPLACE INTO answers (k, q, out, intent, created, expires, hits) VALUES (?, ?, ?, ?, ?, ?, 0)",
                          (key, q[:300], json.dumps(keep, ensure_ascii=False), str(out.get("intent")), int(time.time()), int(time.time()) + ttl))
                c.execute("DELETE FROM answers WHERE k IN (SELECT k FROM answers ORDER BY created ASC LIMIT max(0, (SELECT COUNT(*) FROM answers) - 50000))")
                c.commit(); c.close()
    except Exception as ex:
        log("permanent cache write:", ex)
    return out


# ---- TURBO-1: the writing step runs on Amazon Bedrock (Nova Lite, Sydney) for answers in about one to three seconds.
#      All Fortloom rules, tools and context are applied first; any Bedrock problem falls back to the local model automatically.
#      Kill switch: FORTLOOM_TURBO=0 in the service environment; model: FORTLOOM_TURBO_MODEL. ----
_TB_MODEL = os.environ.get("FORTLOOM_TURBO_MODEL", "apac.amazon.nova-lite-v1:0")
_TB_ON = os.environ.get("FORTLOOM_TURBO", "1") == "1"
_TB_STATS = {"ok": 0, "fallback": 0}
try:
    import boto3 as _tb_boto3, botocore.config as _tb_bcfg
except Exception as _e:
    _TB_ON = False; log("turbo disabled (boto3 missing):", _e)
_TB_CLIENT = None
def _tb_client():
    global _TB_CLIENT
    if _TB_CLIENT is None:
        _TB_CLIENT = _tb_boto3.client("bedrock-runtime", region_name="ap-southeast-2",
                                      config=_tb_bcfg.Config(connect_timeout=3, read_timeout=25, retries={"max_attempts": 1}))
    return _TB_CLIENT
if _TB_ON:
    try: _PC_MODEL = _PC_MODEL + "|turbo:" + _TB_MODEL
    except NameError: pass
_tb_local_post = _q35_prev_post
def _tb_post(url, body, *a, **k):
    if not (_TB_ON and url == LLM_URL and isinstance(body, dict) and isinstance(body.get("messages"), list) and body.get("max_tokens") != 1):
        return _tb_local_post(url, body, *a, **k)
    sent = []
    try:
        sys_txt = "\n".join(str(m.get("content")) for m in body["messages"] if m.get("role") == "system" and m.get("content"))
        conv = []
        for m in body["messages"]:
            role, txt = m.get("role"), str(m.get("content") or "").strip()
            if role not in ("user", "assistant") or not txt: continue
            if conv and conv[-1]["role"] == role: conv[-1]["content"][0]["text"] += "\n" + txt
            else: conv.append({"role": role, "content": [{"text": txt}]})
        while conv and conv[0]["role"] != "user": conv.pop(0)
        if not conv: raise ValueError("no user message")
        cfg = {"maxTokens": max(16, min(int(body.get("max_tokens") or 400), 800)), "temperature": max(0.0, min(float(body.get("temperature") or 0.3), 1.0)), "topP": 0.9}
        kw = dict(modelId=_TB_MODEL, messages=conv, inferenceConfig=cfg)
        if sys_txt: kw["system"] = [{"text": sys_txt}]
        sink = getattr(_FL_TLS, "sink", None)
        usage = {}
        if sink:
            for ev in _tb_client().converse_stream(**kw)["stream"]:
                d = ((ev.get("contentBlockDelta") or {}).get("delta") or {}).get("text")
                if d:
                    sent.append(d)
                    try: sink(d)
                    except Exception: pass
                if "metadata" in ev:
                    u = ev["metadata"].get("usage") or {}; usage = {"prompt_tokens": u.get("inputTokens", 0), "completion_tokens": u.get("outputTokens", 0)}
            text = "".join(sent)
        else:
            r = _tb_client().converse(**kw)
            text = "".join(c.get("text", "") for c in r["output"]["message"]["content"])
            u = r.get("usage") or {}; usage = {"prompt_tokens": u.get("inputTokens", 0), "completion_tokens": u.get("outputTokens", 0)}
        if not text.strip(): raise ValueError("empty reply")
        _TB_STATS["ok"] += 1
        return {"choices": [{"message": {"content": text}}], "usage": usage, "turbo": _TB_MODEL}
    except Exception as ex:
        _TB_STATS["fallback"] += 1
        log("turbo -> local model:", type(ex).__name__, str(ex)[:160])
        if sent:
            return {"choices": [{"message": {"content": "".join(sent)}}], "usage": {}}
        return _tb_local_post(url, body, *a, **k)
_q35_prev_post = _tb_post


def main():
    NEWS.refresh()
    threading.Thread(target=background, daemon=True).start()
    srv = ThreadingHTTPServer(("127.0.0.1", 7314), Handler)
    log("fortloom-agent listening on 127.0.0.1:7314 | news docs:", len(NEWS.docs))
    srv.serve_forever()


if __name__ == "__main__":
    main()
