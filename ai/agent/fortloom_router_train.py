#!/usr/bin/env python3
"""Fortloom deep-learning router v2 (runs on this server, no external API).
1. Training data: the hand-written examples in fortloom_agent.py plus ~1,500 generated questions (English, Hindi, Hinglish).
2. Every question is embedded by the local bge neural network (llama.cpp).
3. A deeper PyTorch network learns intent: 384 -> 256 -> 128 -> 6 (ReLU, dropout, AdamW).
4. The live model is replaced only if the new one is at least as good on the fixed held-out benchmark (fortloom_heldout.json).
Usage: fortloom_router_train.py [--force]"""
import os, sys, json, time, random, re
import numpy as np
import torch, torch.nn as nn
from sklearn.model_selection import StratifiedKFold
torch.set_num_threads(1)
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.normpath(os.path.join(HERE, '..', 'data'))
AGENT = os.path.join(HERE, 'fortloom_agent.py'); LIVE = os.path.join(DATA, 'fortloom_router.npz'); HELD = os.path.join(DATA, 'fortloom_heldout.json')
MARK = '# ---------------- 3. news index'
src = open(AGENT, encoding='utf-8').read(); ns = {'__file__': AGENT, '__name__': 'fortloom_train'}
exec(compile(src[:src.index(MARK)], 'agent', 'exec'), ns)
TRAIN, normalize, embed, classify = ns['TRAIN'], ns['normalize'], ns['embed'], ns['classify']
held = [tuple(x) for x in json.load(open(HELD, encoding='utf-8'))]; held_set = {q.strip().lower() for q, _ in held}
R = random.Random(7)
def fill(tpls, **lists):
    out = []
    keys = list(lists)
    for t in tpls:
        for _ in range(40):
            out.append(t.format(**{k: R.choice(lists[k]) for k in keys if '{' + k + '}' in t}))
    return out
def generate():
    g = {}
    topics = ["cricket", "ipl", "the stock market", "sensex", "nifty", "bitcoin", "the election", "the weather", "football", "bollywood", "the budget",
              "gold price", "petrol price", "the war", "ai", "technology", "the economy", "rbi", "isro", "the monsoon", "the olympics", "tennis", "box office"]
    places = ["india", "usa", "the uk", "delhi", "mumbai", "lucknow", "the world", "pakistan", "japan", "bihar", "uttar pradesh", "canada", "australia",
              "dubai", "kerala", "bangalore", "america", "bharat", "भारत", "दिल्ली"]
    g['news'] = fill(["latest news about {t}", "{t} news today", "what is happening with {t}", "any update on {t}", "{t} latest update", "{t} ki taza khabar",
                      "{t} ke baare mein latest khabar", "{t} की ताज़ा ख़बर", "{t} से जुड़ी ख़बरें", "breaking news on {t}", "today's {t} headlines"], t=topics) + \
                fill(["what is trending in {p}", "trending in {p} today", "what's viral in {p}", "top trending searches in {p}", "trending youtube videos in {p}",
                      "most searched topics in {p}", "{p} mein kya trend ho raha hai", "{p} me aaj kya viral hai", "{p} में क्या ट्रेंड हो रहा है", "{p} की ताज़ा ख़बरें",
                      "latest news from {p}", "what is happening in {p} right now", "{p} news today", "trending songs in {p}", "viral videos from {p}"], p=places)
    off = [("prime minister", "pradhan mantri", "प्रधानमंत्री"), ("president", "rashtrapati", "राष्ट्रपति"), ("chief minister", "mukhyamantri", "मुख्यमंत्री"),
           ("governor", "rajyapal", "राज्यपाल"), ("finance minister", "vitt mantri", "वित्त मंत्री"), ("chief justice", "mukhya nyayadhish", "मुख्य न्यायाधीश")]
    fp = ["india", "uttar pradesh", "bihar", "maharashtra", "the usa", "the uk", "france", "japan", "pakistan", "delhi", "punjab", "gujarat"]
    fact = []
    for _ in range(150):
        o = R.choice(off); p = R.choice(fp)
        fact.append(R.choice(["who is the %s of %s" % (o[0], p), "current %s of %s" % (o[0], p), "%s ka %s kaun hai" % (p, o[1]),
                              "%s ke %s kaun hain" % (p, o[1]), "%s के %s कौन हैं" % (p, o[2]), "name of the %s of %s" % (o[0], p)]))
    fact += fill(["what is the capital of {c}", "{c} ki rajdhani kya hai", "what is the population of {c}", "what currency does {c} use",
                  "which language is spoken in {c}", "where is {c}"], c=["france", "japan", "brazil", "canada", "germany", "egypt", "nepal", "russia", "china", "italy", "kenya", "spain"])
    fact += fill(["who is {x}", "tell me about {x}", "{x} kaun hai", "how old is {x}", "where was {x} born"],
                 x=["narendra modi", "virat kohli", "elon musk", "sachin tendulkar", "amitabh bachchan", "taylor swift", "ratan tata", "apj abdul kalam",
                    "mukesh ambani", "lionel messi", "shah rukh khan", "mahatma gandhi"])
    fact += fill(["who invented the {i}", "who discovered {d}", "when was the {m} built", "who founded {o}", "who wrote {b}"],
                 i=["light bulb", "computer", "airplane", "radio", "printing press"], d=["gravity", "penicillin", "electricity", "dna"],
                 m=["taj mahal", "red fort", "qutub minar", "great wall of china"], o=["google", "apple", "tesla", "microsoft", "amazon", "infosys"],
                 b=["the ramayana", "harry potter", "gitanjali", "the mahabharata"])
    g['fact'] = fact
    chat = ["hi", "hello", "hey", "hello there", "hi fortloom", "good morning", "good afternoon", "good night", "namaste", "namaskar", "kaise ho", "kya haal hai",
            "how are you", "how are you doing", "what's up", "thanks", "thank you so much", "shukriya", "dhanyavaad", "bye", "see you later", "नमस्ते", "आप कैसे हैं", "धन्यवाद"]
    forms = [("poem", "kavita", "कविता"), ("story", "kahani", "कहानी"), ("song", "gaana", "गाना"), ("letter", "patra", "पत्र"), ("speech", "bhashan", "भाषण")]
    subj = ["rain", "friendship", "my mother", "india", "the moon", "love", "school", "the ocean", "winter", "a cat", "success", "nature"]
    for _ in range(120):
        f = R.choice(forms); s = R.choice(subj)
        chat.append(R.choice(["write a %s about %s" % (f[0], s), "compose a short %s on %s" % (f[0], s), "%s par ek %s likho" % (s, f[1]), "%s पर एक %s लिखो" % (s, f[2])]))
    chat += fill(["help me {t}", "can you help me {t}", "i want to {t}"], t=["write an email to my boss", "prepare for an interview", "plan my day", "learn python",
                 "improve my english", "study for exams", "save money", "start a business", "write a cover letter", "fix my sleep schedule", "be more confident"])
    chat += fill(["explain {c} simply", "what is {c} in simple words", "{c} kya hota hai", "explain {c} like i am five", "teach me about {c}"],
                 c=["machine learning", "photosynthesis", "gravity", "cryptocurrency", "quantum physics", "inflation", "black holes", "democracy",
                    "climate change", "artificial intelligence", "the internet", "electricity", "compound interest", "a neural network"])
    chat += fill(["tell me a joke", "tell me a fun fact", "i am feeling {e}", "i feel {e} today", "motivate me", "give me some advice", "suggest a {r}",
                  "recommend a good {r}"], e=["sad", "bored", "lonely", "happy", "stressed", "tired", "anxious"], r=["movie", "book", "song", "web series", "game", "recipe"])
    g['chat'] = chat
    acts = ["post a photo", "upgrade my storage", "reset my password", "delete my account", "follow someone", "send a message", "add money to my wallet",
            "get the verified badge", "change my profile picture", "copy my did", "install the app", "use the travel agent", "add a youtube song", "change the theme"]
    g['milan'] = fill(["how do i {a} on milan", "how to {a} in milan", "can i {a} on milan", "how do i {a}"], a=acts) + \
                 fill(["what is milan {f}", "milan {f} kya hai", "tell me about milan {f}"], f=["wallet", "verified", "storage plans", "chat", "dwn", "music",
                      "travel agent", "chameleon browser", "ai", "live", "pay"])
    g['time'] = ["what time is it", "what's the time", "time kya hua hai", "abhi kitne baje hain", "what is today's date", "aaj ki date kya hai", "what day is it today",
                 "which day is today", "aaj kaun sa din hai", "current time", "time please", "आज कौन सा दिन है", "अभी कितने बजे हैं", "what month is it",
                 "which year is it", "what time is it in india", "date and time please", "tell me the time", "kitna time hua", "today date"]
    math = []
    for _ in range(160):
        x, y, p = R.randint(2, 999), R.randint(2, 99), R.choice([5, 10, 12, 15, 18, 20, 25, 50])
        math.append(R.choice(["%d plus %d" % (x, y), "%d + %d" % (x, y), "what is %d times %d" % (x, y), "%d divided by %d" % (x, y), "%d minus %d" % (x, y),
                              "calculate %d%% of %d" % (p, x), "square root of %d" % (y * y), "%d ka square" % y, "%d into %d" % (x, y), "solve %d * %d" % (x, y)]))
    g['math'] = math
    out = {}
    for k, rows in g.items():
        seen = set(); clean = []
        for s in rows:
            s = re.sub(r"\s+", " ", s).strip()
            if s.lower() not in seen and s.lower() not in held_set:
                seen.add(s.lower()); clean.append(s)
        out[k] = clean
    return out
GEN = generate()
# ---- learn from MILAN AI users: thumbs-up answers become training data, some go to a live held-out set ----
LEARN = os.path.join(DATA, 'fortloom_learn.db'); HELD_LIVE = os.path.join(DATA, 'fortloom_heldout_live.json'); REPORT = os.path.join(DATA, 'fortloom_feedback_report.txt')
USER, _rows, _low = {}, [], []
try:
    import sqlite3, hashlib
    _c = sqlite3.connect('file:%s?mode=ro' % LEARN, uri=True)
    _rows = _c.execute("select q, intent, plan, tools, grounded, feedback, reply from turns where feedback is not null").fetchall()
    _low = _c.execute("select q, intent, tools, grounded, reply from turns where ts > ? and grounded is not null order by grounded asc limit 10", (int(time.time()) - 86400,)).fetchall()
    _c.close()
except Exception as _e:
    print('no feedback data yet (%s)' % type(_e).__name__)
try:
    held_live = [tuple(x) for x in json.load(open(HELD_LIVE, encoding='utf-8'))]
except Exception:
    held_live = []
hl_set = {q.strip().lower() for q, _ in held_live}
up = dn = 0; bad = []
for q, intent, plan, tools, grounded, fb, reply in _rows:
    try:
        parts = json.loads(plan or '[]')
    except Exception:
        parts = []
    if fb == 1:
        up += 1
        k = (q or '').strip().lower()
        if len(parts) == 1 and intent in TRAIN and 3 <= len(k) <= 200 and k not in held_set and k not in hl_set:
            if int(hashlib.md5(k.encode('utf-8')).hexdigest(), 16) % 5 == 0:
                held_live.append((q.strip(), intent)); hl_set.add(k)
            else:
                USER.setdefault(intent, []).append(q.strip())
    elif fb == -1:
        dn += 1; bad.append((q, intent, tools, grounded, (reply or '')[:160]))
json.dump([list(x) for x in held_live], open(HELD_LIVE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
for k, v in USER.items():
    for q in v:
        GEN.setdefault(k, []).extend([q] * 3)
held = held + [x for x in held_live if x[0].strip().lower() not in held_set]
with open(REPORT, 'w', encoding='utf-8') as f:
    f.write('Fortloom feedback report %s\nthumbs up: %d | thumbs down: %d | new training questions: %d | live held-out size: %d\n\n' % (time.strftime('%Y-%m-%d %H:%M'), up, dn, sum(len(v) for v in USER.values()), len(held_live)))
    for q, intent, tools, g, rep in bad[-50:]:
        f.write('DOWN | intent=%s | tools=%s | grounded=%s\n  Q: %s\n  A: %s\n\n' % (intent, tools, g, (q or '')[:160], rep))
    f.write('--- lowest grounded answers in the last 24h ---\n')
    for q, intent, tools, g, rep in _low:
        f.write('LOW %s | intent=%s | tools=%s\n  Q: %s\n  A: %s\n\n' % (g, intent, tools, (q or '')[:160], (rep or '')[:160]))
print('user feedback: %d up, %d down -> %d new training questions, live held-out %d (report: %s)' % (up, dn, sum(len(v) for v in USER.values()), len(held_live), REPORT))
classes = sorted(TRAIN)
def to_xy(rows_by_class):
    T, Y = [], []
    for k, rows in rows_by_class.items():
        for q in rows:
            T.append(q); Y.append(classes.index(k))
    return T, np.array(Y)
cache = {}
def emb(texts):
    need = [t for t in texts if t not in cache]
    for i in range(0, len(need), 16):
        for t, v in zip(need[i:i + 16], embed([normalize(x) + ' ' + x.lower() for x in need[i:i + 16]])):
            cache[t] = np.asarray(v, dtype=np.float32)
    return np.stack([cache[t] for t in texts])
def net(dims):
    layers = []
    for i in range(len(dims) - 1):
        layers.append(nn.Linear(dims[i], dims[i + 1]))
        if i < len(dims) - 2:
            layers += [nn.ReLU(), nn.Dropout(0.3 if len(dims) > 3 else 0.2)]
    return nn.Sequential(*layers)
def train(X, Y, dims, epochs=300):
    torch.manual_seed(7); m = net(dims); opt = torch.optim.AdamW(m.parameters(), lr=2e-3, weight_decay=1e-3)
    Xt, Yt = torch.tensor(X), torch.tensor(Y, dtype=torch.long)
    for _ in range(epochs):
        m.train(); opt.zero_grad(); nn.functional.cross_entropy(m(Xt), Yt).backward(); opt.step()
    m.eval(); return m
def probs(m, X):
    with torch.no_grad(): return torch.softmax(m(torch.tensor(X)), 1).numpy()
SHALLOW, DEEP = [384, 128, len(classes)], [384, 256, 128, len(classes)]
Th, Yh = to_xy(TRAIN); Tg, Yg = to_xy(GEN)
print('training data: %d hand-written + %d generated = %d questions (%s)' % (len(Th), len(Tg), len(Th) + len(Tg), ', '.join('%s %d' % (k, len(v)) for k, v in GEN.items())))
t0 = time.time(); Xh, Xg = emb(Th), emb(Tg); print('embedded with local bge in %.0fs' % (time.time() - t0))
gen_only = train(Xg, Yg, DEEP); a_gen = float((probs(gen_only, Xh).argmax(1) == Yh).mean())
print('(a) deep net trained ONLY on generated data, tested on the 140 hand-written questions: %.1f%%' % (a_gen * 100))
cv_s, cv_d = [], []
for tr, te in StratifiedKFold(5, shuffle=True, random_state=7).split(Xh, Yh):
    cv_s.append(float((probs(train(Xh[tr], Yh[tr], SHALLOW, 400), Xh[te]).argmax(1) == Yh[te]).mean()))
    m = train(np.vstack([Xh[tr], Xg]), np.concatenate([Yh[tr], Yg]), DEEP)
    cv_d.append(float((probs(m, Xh[te]).argmax(1) == Yh[te]).mean()))
print('(b) 5-fold CV on hand-written questions: current shallow net (140 ex) %.1f%%  ->  deep net + generated data %.1f%%' % (np.mean(cv_s) * 100, np.mean(cv_d) * 100))
final = train(np.vstack([Xh, Xg]), np.concatenate([Yh, Yg]), DEEP)
lin = [l for l in final if isinstance(l, nn.Linear)]
W = [(l.weight.detach().numpy().T.astype(np.float32), l.bias.detach().numpy().astype(np.float32)) for l in lin]
def cand_probs(text):
    h = np.asarray(embed([text])[0], dtype=np.float32)
    for i, (w, b) in enumerate(W):
        h = h @ w + b
        if i < len(W) - 1: h = np.maximum(0.0, h)
    e = np.exp(h - h.max()); return dict(zip(classes, e / e.sum()))
def held_acc(fn):
    ns['_router_probs'] = fn
    wrong = [(q, w, ns['classify'](q, normalize(q))) for q, w in held]
    return 1 - sum(1 for q, w, g in wrong if g != w) / len(held), [(q, w, g) for q, w, g in wrong if g != w]
cur_fn = ns['_router_probs']
h_cur, _ = held_acc(cur_fn); h_new, wrong = held_acc(cand_probs); ns['_router_probs'] = cur_fn
print('(c) held-out benchmark (%d questions never trained on): live model %.0f%%  ->  new deep model %.0f%%' % (len(held), h_cur * 100, h_new * 100))
for q, w, g in wrong: print('    still wrong: %-40s want %-5s got %s' % (q[:40], w, g))
if h_new >= h_cur or '--force' in sys.argv:
    tmp = LIVE[:-4] + '.tmp.npz'
    np.savez(tmp, n_layers=np.array(len(W)), classes=np.array(classes), **{('W%d' % i): w for i, (w, b) in enumerate(W)}, **{('b%d' % i): b for i, (w, b) in enumerate(W)})
    os.replace(tmp, LIVE)
    json.dump({'trained_at': int(time.time()), 'architecture': ' -> '.join(map(str, DEEP)), 'examples': len(Th) + len(Tg), 'hand_written': len(Th),
               'generated': len(Tg), 'gen_only_on_human': round(a_gen * 100, 1), 'cv_shallow': round(np.mean(cv_s) * 100, 1),
               'cv_deep': round(np.mean(cv_d) * 100, 1), 'heldout_before': round(h_cur * 100, 1), 'heldout': round(h_new * 100, 1)},
              open(LIVE[:-4] + '.json', 'w'), indent=1)
    print('DEPLOYED deep model (%s) to %s' % (' -> '.join(map(str, DEEP)), LIVE))
else:
    print('KEPT CURRENT MODEL (new model was worse on the held-out benchmark)')
