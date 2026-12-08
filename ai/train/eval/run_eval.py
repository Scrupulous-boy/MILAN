#!/usr/bin/env python3
"""Fortloom multilingual eval: 200 questions, 16 languages, language-independent scoring.
Numbers are matched after converting native digits (७ ৭ ٧ ...), Chinese numerals and number words;
the reply must also be written in the question's script.
  run_eval.py --check                  validate questions + scorer self-test
  run_eval.py --sample --out f.json    60-question quick run (CPU server)
  run_eval.py --out f.json             full 200-question run (GPU box)
  --mode raw [--url .../v1/chat/completions]   test a bare model instead of the agent"""
import argparse, json, os, re, sys, time, unicodedata, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = {"en": "LATIN", "hinglish": "LATIN", "es": "LATIN", "fr": "LATIN", "de": "LATIN", "hi": "DEVANAGARI", "mr": "DEVANAGARI",
          "bn": "BENGALI", "ta": "TAMIL", "te": "TELUGU", "gu": "GUJARATI", "ur": "ARABIC", "ar": "ARABIC", "ru": "CYRILLIC", "ja": "JA", "zh": "CJK"}
WORDS = {7: ["seven", "saat", "siete", "sept", "sieben", "семь", "सात", "সাত", "ஏழு", "ఏడు", "સાત", "سات", "سبعة", "سبع"],
         8: ["eight", "aath", "ocho", "huit", "acht", "восемь", "आठ", "আট", "எட்டு", "ఎనిమిది", "આઠ", "آٹھ", "ثمانية", "ثماني"],
         12: ["twelve", "barah", "baarah", "doce", "douze", "zwölf", "двенадцать", "बारह", "बारा", "বারো", "பன்னிரண்டு", "పన్నెండు", "બાર", "بارہ", "اثنا عشر", "اثني عشر"],
         24: ["twenty-four", "twenty four", "chaubees", "chaubis", "veinticuatro", "vingt-quatre", "vierundzwanzig", "двадцать четыре", "चौबीस", "चोवीस", "চব্বিশ", "இருபத்து நான்கு", "ఇరవై నాలుగు", "ચોવીસ", "چوبیس", "أربع وعشرون", "أربعة وعشرون", "أربع وعشرين"],
         60: ["sixty", "sesenta", "soixante", "sechzig", "шестьдесят", "साठ", "ষাট", "அறுபது", "అరవై", "સાઠ", "ساٹھ", "ستون", "ستين"],
         100: ["hundred", "sau", "cien", "cent", "hundert", "сто", "सौ", "शंभर", "একশো", "একশ", "நூறு", "వంద", "સો", "سو", "مائة", "مئة"]}
B = r"\w\u0600-\u06ff\u0900-\u0dff"
CN = {"零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}


def cn_num(s):
    total, cur = 0, 0
    for ch in s:
        if ch == "百": total, cur = total + (cur or 1) * 100, 0
        elif ch == "十": total, cur = total + (cur or 1) * 10, 0
        else: cur = CN[ch]
    return total + cur


def norm(t):
    t = "".join(str(unicodedata.digit(c)) if not c.isascii() and unicodedata.digit(c, None) is not None else c for c in t)
    return re.sub("[零一二两三四五六七八九十百]+", lambda m: str(cn_num(m.group(0))), t)


def script_ok(t, lang):
    n = {}
    for c in t:
        if c.isalpha():
            k = unicodedata.name(c, "?").split(" ")[0]
            k = "JA" if k in ("HIRAGANA", "KATAKANA") else k
            n[k] = n.get(k, 0) + 1
    if not n: return True  # a reply with no letters (only numbers or symbols) fits every language
    tot, want = sum(n.values()) or 1, SCRIPT[lang]
    if want == "JA": return n.get("JA", 0) > 0 and (n.get("JA", 0) + n.get("CJK", 0)) / tot >= 0.6
    if want == "CJK": return n.get("CJK", 0) / tot >= 0.6 and n.get("JA", 0) == 0
    return n.get(want, 0) / tot >= 0.6


def correct(item, reply):
    t = norm(reply)
    if item["kind"] == "num":
        a = item["ans"]
        if re.search(r"(?<!\d)%d(?!\d)" % a, t): return True
        return any(re.search(r"(?<![%s])%s(?![%s])" % (B, re.escape(w), B), t, re.I) for w in WORDS.get(a, []))
    return all(re.search(p, t, re.I) for p in item["kw"])


def ask(q, mode, url):
    if mode == "raw":
        body = {"messages": [{"role": "system", "content": "You are Fortloom, a helpful assistant. Reply in the same language as the user. Be correct and brief."},
                             {"role": "user", "content": q}], "model": "fortloom", "max_tokens": 220, "temperature": 0.2, "chat_template_kwargs": {"enable_thinking": False}}
    else:
        body = {"messages": [{"role": "user", "text": q}], "nolog": True}
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    j = json.loads(urllib.request.urlopen(req, timeout=240).read())
    return j["choices"][0]["message"]["content"] if mode == "raw" else (j.get("reply") or "")


def summarize(res):
    by = {}
    for r in res:
        s = by.setdefault(r["lang"], [0, 0, 0, 0, 0.0])
        s[0] += 1; s[1] += r["correct"]; s[2] += r["script"]; s[3] += r["correct"] and r["script"]; s[4] += r["secs"]
    out = {k: {"n": v[0], "correct": round(100 * v[1] / v[0]), "script": round(100 * v[2] / v[0]), "both": round(100 * v[3] / v[0]), "avg_s": round(v[4] / v[0], 1)} for k, v in sorted(by.items())}
    n = len(res) or 1
    out["OVERALL"] = {"n": len(res), "correct": round(100 * sum(r["correct"] for r in res) / n), "script": round(100 * sum(r["script"] for r in res) / n),
                      "both": round(100 * sum(r["correct"] and r["script"] for r in res) / n), "avg_s": round(sum(r["secs"] for r in res) / n, 1)}
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true"); ap.add_argument("--sample", action="store_true")
    ap.add_argument("--mode", default="answer", choices=["answer", "raw"]); ap.add_argument("--url"); ap.add_argument("--out")
    a = ap.parse_args()
    items = [json.loads(l) for l in open(os.path.join(HERE, "questions.jsonl"), encoding="utf-8") if l.strip()]
    if a.check:
        ids = [i["id"] for i in items]
        assert len(items) == 200 and len(set(ids)) == 200, "need 200 unique questions, got %d" % len(items)
        by = {}
        for i in items:
            assert i["lang"] in SCRIPT and (i["kind"] == "kw" or isinstance(i["ans"], int)), i["id"]
            by[i["lang"]] = by.get(i["lang"], 0) + 1
        print("questions OK: %d, languages %d: %s" % (len(items), len(by), " ".join("%s=%d" % kv for kv in sorted(by.items()))))
        m = {i["id"]: i for i in items}
        for tid, rep in [("hi-1", "एक सप्ताह में सात दिन होते हैं।"), ("bn-1", "এক সপ্তাহে ৭ দিন থাকে।"), ("zh-10", "一年有十二个月。"),
                         ("ar-8", "هبط الإنسان على القمر عام ١٩٦٩."), ("ja-1", "1週間は7日です。"), ("hgk-1", "Doodh garam karein, chai patti daalein."), ("hi-7", "सौरमंडल में नौ ग्रह हैं।")]:
            want = tid != "hi-7"
            ok = (correct(m[tid], rep) and script_ok(rep, m[tid]["lang"])) == want
            print("  scorer self-test %-6s %s" % (tid, "OK" if ok else "FAIL"))
            if not ok: sys.exit(1)
        return
    if a.sample:
        items = [i for i in items if (i["kind"] == "num" and i["id"].rsplit("-", 1)[1] in ("1", "5", "9")) or (i["kind"] == "kw" and int(i["id"].rsplit("-", 1)[1]) <= 6)]
    url = a.url or ("http://127.0.0.1:7312/v1/chat/completions" if a.mode == "raw" else "http://127.0.0.1:7314/answer")
    res = []
    for n, it in enumerate(items, 1):
        t0 = time.time()
        try: rep = ask(it["q"], a.mode, url)
        except Exception as e: rep = "ERROR %s" % e
        sec = time.time() - t0
        c, s = bool(correct(it, rep)), bool(script_ok(rep, it["lang"]))
        res.append(dict(it, reply=rep, correct=c, script=s, secs=round(sec, 1)))
        print("%3d/%d %-11s %s%s %4.0fs  %s" % (n, len(items), it["id"], "C" if c else "-", "S" if s else "-", sec, rep.replace("\n", " ")[:90]), flush=True)
        if a.out:
            json.dump({"mode": a.mode, "url": url, "when": time.strftime("%Y-%m-%d %H:%M"), "done": n, "of": len(items), "summary": summarize(res), "items": res},
                      open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("\nlang        n  correct script  both  avg_s")
    for k, v in summarize(res).items():
        print("%-9s %3d   %4d%%  %4d%% %4d%%  %5.1f" % (k, v["n"], v["correct"], v["script"], v["both"], v["avg_s"]))


if __name__ == "__main__":
    main()
