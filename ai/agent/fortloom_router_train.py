#!/usr/bin/env python3
"""Fortloom deep-learning router: a small PyTorch neural network trained on bge sentence embeddings to classify question intent.
Everything runs on this server: embeddings come from the local llama.cpp bge service, no external API.
Weights are saved as numpy arrays so the agent can run the network without loading PyTorch."""
import os, sys, json, time
import numpy as np
import torch, torch.nn as nn
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
torch.set_num_threads(1); np.random.seed(7)
HERE = os.path.dirname(os.path.abspath(__file__))
AGENT = os.path.join(HERE, 'fortloom_agent.py')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.normpath(os.path.join(HERE, '..', 'data', 'fortloom_router.npz'))
MARK = '# ---------------- 3. news index'
src = open(AGENT, encoding='utf-8').read()
ns = {'__file__': AGENT, '__name__': 'fortloom_train'}
exec(compile(src[:src.index(MARK)], 'agent', 'exec'), ns)
TRAIN, normalize, embed = ns['TRAIN'], ns['normalize'], ns['embed']
texts, labels = [], []
for lab, rows in TRAIN.items():
    for q in rows:
        texts.append(normalize(q) + ' ' + q.lower()); labels.append(lab)
classes = sorted(set(labels)); y = np.array([classes.index(l) for l in labels])
E = []
for i in range(0, len(texts), 16):
    E += [np.asarray(v, dtype=np.float32) for v in embed(texts[i:i + 16])]
E = np.stack(E)
def train_mlp(X, Y, epochs=400):
    torch.manual_seed(7)
    m = nn.Sequential(nn.Linear(X.shape[1], 128), nn.ReLU(), nn.Dropout(0.2), nn.Linear(128, len(classes)))
    opt = torch.optim.AdamW(m.parameters(), lr=3e-3, weight_decay=1e-3)
    Xt, Yt = torch.tensor(X), torch.tensor(Y, dtype=torch.long)
    for _ in range(epochs):
        m.train(); opt.zero_grad(); loss = nn.functional.cross_entropy(m(Xt), Yt); loss.backward(); opt.step()
    m.eval(); return m
def mlp_probs(m, X):
    with torch.no_grad(): return torch.softmax(m(torch.tensor(X)), 1).numpy()
def lr_fit(T, Y):
    p = make_pipeline(TfidfVectorizer(analyzer='char_wb', ngram_range=(2, 4), sublinear_tf=True), LogisticRegression(max_iter=3000, C=6))
    p.fit(T, [classes[i] for i in Y]); return p
def lr_probs(p, T):
    P = p.predict_proba(T); return P[:, [list(p.classes_).index(c) for c in classes]]
acc = {'ML  char-ngram LR': [], 'DL  bge + neural net': [], 'ML+DL ensemble': []}
T = np.array(texts, dtype=object)
for tr, te in StratifiedKFold(5, shuffle=True, random_state=7).split(E, y):
    m = train_mlp(E[tr], y[tr]); p = lr_fit(list(T[tr]), y[tr])
    a, b = lr_probs(p, list(T[te])), mlp_probs(m, E[te])
    for k, P in (('ML  char-ngram LR', a), ('DL  bge + neural net', b), ('ML+DL ensemble', 0.5 * a + 0.5 * b)):
        acc[k].append(float((P.argmax(1) == y[te]).mean()))
res = {k: round(float(np.mean(v)) * 100, 1) for k, v in acc.items()}
for k, v in res.items(): print('5-fold CV  %-22s %5.1f%%' % (k, v))
m = train_mlp(E, y)
np.savez(OUT, W1=m[0].weight.detach().numpy().T.astype(np.float32), b1=m[0].bias.detach().numpy().astype(np.float32),
         W2=m[3].weight.detach().numpy().T.astype(np.float32), b2=m[3].bias.detach().numpy().astype(np.float32), classes=np.array(classes))
json.dump({'trained_at': int(time.time()), 'examples': len(texts), 'cv': res, 'classes': classes}, open(OUT[:-4] + '.json', 'w'), indent=1)
print('saved neural network:', OUT, '| trained on', len(texts), 'examples |', E.shape[1], '-> 128 ->', len(classes))
