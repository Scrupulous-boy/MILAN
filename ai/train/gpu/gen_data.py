#!/usr/bin/env python3
"""Fortloom teacher data (runs on the GPU box). Teacher: Qwen/Qwen2.5-7B-Instruct (Apache-2.0) via vLLM.
Stage 1: diverse user questions for every (language, topic). Stage 2: the teacher answers them as Fortloom.
Eval questions are excluded; questions or answers in the wrong script are dropped; truncated answers are dropped."""
import argparse, json, re, unicodedata

LANGS = {  # code: (name, script, weight)
    "hinglish": ("Hinglish (Hindi written in Roman/English letters, casual Indian style)", "LATIN", 3),
    "hi": ("Hindi (Devanagari script)", "DEVANAGARI", 3), "en": ("English", "LATIN", 3),
    "bn": ("Bengali", "BENGALI", 1), "ta": ("Tamil", "TAMIL", 1), "te": ("Telugu", "TELUGU", 1),
    "mr": ("Marathi (Devanagari script)", "DEVANAGARI", 1), "gu": ("Gujarati", "GUJARATI", 1), "kn": ("Kannada", "KANNADA", 1),
    "ml": ("Malayalam", "MALAYALAM", 1), "pa": ("Punjabi (Gurmukhi script)", "GURMUKHI", 1), "or": ("Odia", "ORIYA", 1),
    "ur": ("Urdu", "ARABIC", 1), "ne": ("Nepali", "DEVANAGARI", 1), "ar": ("Arabic", "ARABIC", 1), "fa": ("Persian", "ARABIC", 1),
    "es": ("Spanish", "LATIN", 1), "fr": ("French", "LATIN", 1), "de": ("German", "LATIN", 1), "pt": ("Portuguese", "LATIN", 1),
    "it": ("Italian", "LATIN", 1), "ru": ("Russian", "CYRILLIC", 1), "tr": ("Turkish", "LATIN", 1), "id": ("Indonesian", "LATIN", 1),
    "vi": ("Vietnamese", "LATIN", 1), "th": ("Thai", "THAI", 1), "ja": ("Japanese", "JA", 1), "zh": ("Simplified Chinese", "CJK", 1),
    "ko": ("Korean", "HANGUL", 1), "sw": ("Swahili", "LATIN", 1)}
TOPICS = ["cooking and simple recipes (Indian and world dishes, tea, coffee)", "everyday how-to tasks at home", "basic health and first aid (general, safe advice)",
          "physics and chemistry basics", "biology and the human body", "geography: countries, capitals, rivers, mountains", "world history",
          "Indian history and the freedom struggle", "Indian culture, festivals and food", "maths: arithmetic and word problems with the worked answer",
          "percentages, interest and money calculations", "Python programming", "JavaScript and web development (HTML, CSS)", "SQL and databases",
          "computers, smartphones and internet basics", "online safety, passwords and avoiding scams", "space and astronomy",
          "environment, climate and weather (general, not live forecasts)", "agriculture and farming", "animals and plants", "sports rules and famous events",
          "grammar and word meanings", "writing short messages, emails and applications", "study tips and exam preparation", "careers and job interviews",
          "personal finance basics: saving and budgeting", "travel and transport", "Indian government and constitution basics", "economics basics",
          "famous inventions and scientists", "units, measurement and conversions", "logic puzzles and reasoning", "general knowledge quiz facts",
          "social media and apps, including MILAN, a privacy-first social network from India", "motivation and productivity",
          "small business and shop management", "electricity and home appliance safety", "nutrition and healthy eating (general)",
          "music, art and literature basics", "explaining things simply to a child", "the assistant itself: who it is, who built it, what it can do"]
AUDIENCE = ["a student", "a homemaker", "a shopkeeper", "an office worker", "a farmer", "a curious teenager", "a retired person", "a software beginner"]
HINGLISH = re.compile(r"\b(hai|hain|ka|ki|ke|mein|aur|se|ko|kar|kaise|kya|nahi|hota|hoti|liye)\b", re.I)


def script_share(t, want):
    n = {}
    for c in t:
        if c.isalpha():
            k = unicodedata.name(c, "?").split(" ")[0]
            k = "JA" if k in ("HIRAGANA", "KATAKANA") else k
            n[k] = n.get(k, 0) + 1
    tot = sum(n.values())
    if not tot: return 0.0
    if want == "JA": return (n.get("JA", 0) + n.get("CJK", 0)) / tot if n.get("JA") else 0.0
    if want == "CJK": return 0.0 if n.get("JA") else n.get("CJK", 0) / tot
    return n.get(want, 0) / tot


def lang_ok(t, code):
    if script_share(t, LANGS[code][1]) < 0.6: return False
    return not (code == "hinglish" and len(HINGLISH.findall(t)) < 2)


def key(q): return re.sub(r"\W+", " ", q.lower()).strip()


def parse_list(text):
    m = re.search(r"\[.*\]", text, re.S)
    if m:
        try:
            v = json.loads(m.group(0))
            if isinstance(v, list): return [x.strip() for x in v if isinstance(x, str) and x.strip()]
        except Exception: pass
    return [re.sub(r"^\s*(\d+[.)]|[-*•])\s*", "", l).strip().strip('",') for l in text.splitlines() if len(l.strip()) > 8 and not l.strip().startswith(("[", "]", "```"))]


def main():
    from vllm import LLM, SamplingParams
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True); ap.add_argument("--eval", required=True)
    ap.add_argument("--teacher", default="Qwen/Qwen2.5-7B-Instruct"); ap.add_argument("--per", type=int, default=8)
    a = ap.parse_args()
    banned = {key(json.loads(l)["q"]) for l in open(a.eval, encoding="utf-8") if l.strip()}
    llm = LLM(model=a.teacher, dtype="bfloat16", max_model_len=4096, gpu_memory_utilization=0.90, enable_prefix_caching=True)
    jobs, convs = [], []
    for code, (name, script, w) in LANGS.items():
        for ti, topic in enumerate(TOPICS):
            for k in range(w):
                jobs.append((code, topic))
                convs.append([{"role": "system", "content": "You write realistic questions that people type to an AI assistant. Output only a JSON list of strings."},
                              {"role": "user", "content": "Write %d different questions that %s might ask an AI assistant about: %s. Write every question in %s. Make each question specific and natural; mix short and longer ones, easy and medium difficulty. Do not number them. Output only a JSON list of %d strings."
                               % (a.per, AUDIENCE[(ti + k * 3) % len(AUDIENCE)], topic, name, a.per)}])
    outs = llm.chat(convs, SamplingParams(temperature=0.9, top_p=0.95, max_tokens=1500))
    qs, seen = [], set()
    for (code, topic), o in zip(jobs, outs):
        for q in parse_list(o.outputs[0].text)[: a.per]:
            k = key(q)
            if 8 <= len(q) <= 400 and k not in seen and k not in banned and lang_ok(q, code):
                seen.add(k); qs.append((code, topic, q))
    print("stage 1: %d questions from %d prompts" % (len(qs), len(convs)), flush=True)
    teach = ("You are Fortloom, the AI assistant inside MILAN (milanlife.in), a privacy-first social network built by the MILAN team in India. "
             "Give a correct, helpful answer. Be brief: at most 6 short sentences, or up to 6 numbered steps, or a short code block with one line of explanation. "
             "Reply only in %s. Do not mention today's date or the time. Never invent facts; if the question needs live data such as news, prices or weather, say briefly that live sources must be checked.")
    outs = llm.chat([[{"role": "system", "content": teach % LANGS[c][0]}, {"role": "user", "content": q}] for c, t, q in qs],
                    SamplingParams(temperature=0.3, top_p=0.9, max_tokens=500))
    kept, stats = 0, {}
    with open(a.out, "w", encoding="utf-8") as f:
        for (code, topic, q), o in zip(qs, outs):
            ans = o.outputs[0].text.strip()
            if o.outputs[0].finish_reason != "stop" or not 10 <= len(ans) <= 2500 or "<think>" in ans or not lang_ok(ans, code): continue
            sysmsg = "You are Fortloom, the AI assistant built into MILAN (milanlife.in). Answer correctly and briefly.\nReply language: %s." % LANGS[code][0].split(" (")[0]
            f.write(json.dumps({"lang": code, "topic": topic, "messages": [{"role": "system", "content": sysmsg}, {"role": "user", "content": q},
                                                                        {"role": "assistant", "content": ans}]}, ensure_ascii=False) + "\n")
            kept += 1; stats[code] = stats.get(code, 0) + 1
    print("stage 2: kept %d answers; per language: %s" % (kept, " ".join("%s=%d" % kv for kv in sorted(stats.items()))), flush=True)


if __name__ == "__main__":
    main()
