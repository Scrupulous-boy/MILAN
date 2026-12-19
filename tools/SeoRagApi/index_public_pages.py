import json
import os
import re
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

BASE = "https://milanlife.in"
SLUGS = [
    "instagram-alternative",
    "decentralized-social-media",
    "private-social-media",
    "indian-social-media-app",
    "web5",
]
EMBED_URL = "http://127.0.0.1:7313/v1/embeddings"
OUT = Path(__file__).resolve().parent / "data" / "public-pages.index.json"
MAX_CHARS = 1100


class PageParser(HTMLParser):
    TARGETS = {"title", "h1", "h2", "h3", "p", "li"}
    SKIP = {"script", "style", "noscript", "svg", "nav", "header", "footer"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks = []
        self.title = ""
        self.description = ""
        self.current_tag = None
        self.current_text = []
        self.skip_stack = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta" and attrs.get("name", "").lower() == "description":
            self.description = attrs.get("content", "")
        if self.skip_stack:
            if tag not in {"area", "base", "br", "col", "embed", "hr", "img",
                           "input", "link", "meta", "param", "source", "track", "wbr"}:
                self.skip_stack.append(tag)
            return
        if tag in self.SKIP:
            self.skip_stack.append(tag)
            return
        if self.current_tag is None and tag in self.TARGETS:
            self.current_tag = tag
            self.current_text = []

    def handle_endtag(self, tag):
        if self.skip_stack:
            for i in range(len(self.skip_stack) - 1, -1, -1):
                if self.skip_stack[i] == tag:
                    self.skip_stack = self.skip_stack[:i]
                    break
            return
        if self.current_tag == tag:
            text = re.sub(r"\s+", " ", " ".join(self.current_text)).strip()
            if text:
                if tag == "title":
                    self.title = text
                else:
                    self.blocks.append((tag, text))
            self.current_tag = None
            self.current_text = []

    def handle_data(self, data):
        if self.current_tag is not None and not self.skip_stack:
            self.current_text.append(data)


def split_long(text):
    words = text.split()
    result = []
    start = 0
    while start < len(words):
        end = start
        size = 0
        while end < len(words) and size + len(words[end]) + 1 <= MAX_CHARS:
            size += len(words[end]) + 1
            end += 1
        if end == start:
            end += 1
        result.append(" ".join(words[start:end]))
        if end >= len(words):
            break
        start = max(start + 1, end - 20)
    return result


def page_chunks(blocks):
    heading = ""
    units = []
    for tag, text in blocks:
        if tag in {"h1", "h2", "h3"}:
            heading = text
        elif tag in {"p", "li"}:
            units.append((heading + "\n" if heading else "") + text)

    chunks, current = [], ""
    for unit in units:
        if len(unit) > MAX_CHARS:
            if current:
                chunks.append(current)
                current = ""
            chunks.extend(split_long(unit))
        elif current and len(current) + len(unit) + 2 > MAX_CHARS:
            chunks.append(current)
            current = unit
        else:
            current = (current + "\n\n" + unit).strip()
    if current:
        chunks.append(current)
    return chunks


def embed_batch(texts):
    payload = json.dumps({"input": texts}).encode()
    req = Request(EMBED_URL, data=payload, headers={"Content-Type": "application/json"})
    with urlopen(req, timeout=90) as response:
        result = json.load(response)
    rows = sorted(result["data"], key=lambda row: row.get("index", 0))
    if len(rows) != len(texts):
        raise RuntimeError("Embedding response count did not match input count")
    vectors = [row["embedding"] for row in rows]
    if any(len(vector) != 384 for vector in vectors):
        raise RuntimeError("Expected 384-dimensional embeddings")
    return vectors


def main():
    documents = []
    for slug in SLUGS:
        url = f"{BASE}/{slug}"
        req = Request(url, headers={"User-Agent": "MILAN-SEO-RAG/0.1"})
        with urlopen(req, timeout=25) as response:
            if response.status != 200:
                raise RuntimeError(f"{url} returned HTTP {response.status}")
            source = response.read().decode("utf-8", errors="replace")

        parser = PageParser()
        parser.feed(source)
        chunks = page_chunks(parser.blocks)
        if not parser.title or not chunks:
            raise RuntimeError(f"Could not extract title/content from {url}")

        for chunk in chunks:
            documents.append({
                "url": url,
                "title": parser.title,
                "description": parser.description,
                "text": chunk,
            })
        print(f"Fetched {slug}: {len(chunks)} text chunks")

    for start in range(0, len(documents), 16):
        batch = documents[start:start + 16]
        inputs = [f"{doc['title']}\n{doc['description']}\n{doc['text']}" for doc in batch]
        vectors = embed_batch(inputs)
        for doc, vector in zip(batch, vectors):
            doc["embedding"] = [round(float(value), 6) for value in vector]

    result = {
        "schema_version": 1,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source_scope": "five allowlisted public MILAN SEO pages",
        "dimension": 384,
        "documents": documents,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUT.with_suffix(".tmp")
    temp.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
    os.replace(temp, OUT)
    print(f"Index ready: {len(documents)} chunks; 384 dimensions; {OUT}")


if __name__ == "__main__":
    main()
