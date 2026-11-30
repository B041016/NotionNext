#!/usr/bin/env python3
"""Export Markdown from the public Toolkit into the optional static fallback."""
import argparse, json, re
from pathlib import Path
from urllib.parse import urlsplit

def parse(text):
    group = None
    rows = []
    seen = set()
    for line in text.splitlines():
        if line.startswith("## "):
            group = line[3:].strip()
        elif group:
            m = re.fullmatch(r"\s*[-*]\s+\[([^\]]+)\]\((https?://[^)\s]+)\)\s*(?:—\s*(.*))?\s*", line)
            if m:
                name, url, desc = m.groups()
                u = urlsplit(url)
                if u.scheme in ("https", "http") and u.netloc and not u.username and not u.password and (group, url) not in seen:
                    rows.append(dict(group=group, name=name.strip(), url=url, desc=(desc or "").strip()))
                    seen.add((group, url))
    return rows

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("markdown", default="docs/personal-v6/Toolkit.md", nargs="?")
    p.add_argument("--output", default="public/personal/toolkit.json")
    a = p.parse_args()
    items = parse(Path(a.markdown).read_text(encoding="utf-8-sig"))
    if not items:
        raise SystemExit("No valid Toolkit entries; check Heading 2 and linked bullet list.")
    out = Path(a.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Exported {len(items)} tools to {out}")
