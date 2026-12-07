#!/usr/bin/env python3
"""Fortloom predictive model: learns which kind of question tends to come next, from real chat pairs.
PyTorch MLP on bge transformer embeddings + an embedding memory of follow-up topics. Runs nightly."""
import json, os, sqlite3, sys, time, urllib.request
import numpy as np

DATA = "/home/ec2-user/MILAN/ai/data"
DB = os.path.join(DATA, "fortloom_learn.db")
OUT = os.path.join(DATA, "fortloom_predict.npz")
EMBED = "http://127.0.0.1:7313/v1/embeddings"
MIN_PAIRS = int(os.environ.get("FL_PRED_MIN_PAIRS", "50"))


def embed(texts):
    vecs = []
    for i in range(0, len(texts), 32):
        req = urllib.request.Request(EMBED, data=json.dumps({"input": texts[i:i + 32]}).encode(), headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=120) as r:
            d = json.loads(r.read())
        vecs += [x["embedding"] for x in sorted(d["data"], key=lambda x: x.get("index", 0))]
    M = np.array(vecs, dtype=np.float32)
    M /= np.linalg.norm(M, axis=1, keepdims=True) + 1e-8
    return M


def train(prev, nxt_intent, nxt_entity, out_path):
    import torch
    import torch.nn as nn
    torch.set_num_threads(1)
    classes = sorted(set(nxt_intent))
    y = np.array([classes.index(c) for c in nxt_intent])
    X = embed(prev)
    torch.manual_seed(7)
    rs = np.random.RandomState(7)
    idx = rs.permutation(len(y))
    cut = max(1, int(len(y) * 0.8))
    tr, te = idx[:cut], idx[cut:]
    net = nn.Sequential(nn.Linear(X.shape[1], 128), nn.ReLU(), nn.Dropout(0.2), nn.Linear(128, len(classes)))
    opt = torch.optim.AdamW(net.parameters(), lr=3e-3, weight_decay=1e-3)
    Xt, yt = torch.tensor(X), torch.tensor(y)
    for _ in range(200):
        net.train()
        opt.zero_grad()
        loss = nn.functional.cross_entropy(net(Xt[tr]), yt[tr])
        loss.backward()
        opt.step()
    net.eval()
    with torch.no_grad():
        acc = float((net(Xt[te]).argmax(1) == yt[te]).float().mean()) if len(te) else float("nan")
    base = float(np.mean(y[te] == np.bincount(y[tr]).argmax())) if len(te) else float("nan")
    tmp = out_path + ".tmp.npz"
    np.savez(tmp, n_layers=2, W0=net[0].weight.detach().numpy().T, b0=net[0].bias.detach().numpy(),
             W1=net[3].weight.detach().numpy().T, b1=net[3].bias.detach().numpy(),
             classes=np.array(classes), mem_E=X, mem_next=np.array(nxt_entity))
    os.replace(tmp, out_path)
    return acc, base, float(loss.item())


def selftest():
    prev, ni, ne = [], [], []
    for p in ["Bhagat Singh", "Mahatma Gandhi", "APJ Abdul Kalam", "Sachin Tendulkar", "Rabindranath Tagore", "Kalpana Chawla", "Virat Kohli", "Lata Mangeshkar", "Swami Vivekananda", "Sardar Patel"]:
        for t in ("Who was %s", "Tell me about %s", "%s kaun the"):
            prev.append(t % p); ni.append("fact"); ne.append(p)
    for p in ["Taj Mahal", "Ladakh", "Kerala", "Goa", "Varanasi", "Jaipur", "Lucknow"]:
        for t in ("Best time to visit %s", "%s ghumne kab jaye"):
            prev.append(t % p); ni.append("chat"); ne.append("")
    for t in ("Aaj ki taza khabar", "Latest news India", "What is trending today", "Cricket news today", "Top headlines now", "Aaj kya viral hai"):
        prev.append(t); ni.append("news"); ne.append("")
    for t in ("12 times 7", "What is 15 percent of 300", "Square root of 144", "45 divided by 9", "250 plus 375", "2 ki power 10"):
        prev.append(t); ni.append("math"); ne.append("")
    path = "/tmp/fortloom_predict_selftest.npz"
    acc, base, loss = train(prev, ni, ne, path)
    os.remove(path)
    print("SELFTEST pairs=%d accuracy=%.2f baseline=%.2f loss=%.3f" % (len(prev), acc, base, loss))
    return acc > base


def main():
    if "--selftest" in sys.argv:
        sys.exit(0 if selftest() else 1)
    con = sqlite3.connect(DB, timeout=10)
    con.execute("CREATE TABLE IF NOT EXISTS pairs (ts integer, prev_q text, q text, intent text, entity text)")
    rows = con.execute("SELECT prev_q, intent, entity FROM pairs WHERE ts > ? AND intent IS NOT NULL", (int(time.time()) - 30 * 86400,)).fetchall()
    con.close()
    if len(rows) < MIN_PAIRS:
        print("fortloom predict: %d question pairs so far, training starts at %d" % (len(rows), MIN_PAIRS))
        return
    acc, base, loss = train([r[0] for r in rows], [r[1] for r in rows], [r[2] or "" for r in rows], OUT)
    print("fortloom predict: trained on %d pairs, next-intent accuracy %.2f (baseline %.2f), loss %.3f" % (len(rows), acc, base, loss))


if __name__ == "__main__":
    main()
