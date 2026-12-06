#!/usr/bin/env python3
"""IPAの解答例PDF（午前）から正解を読み取り data/answers/<examKey>-<section>.json に保存する。

使い方: python3 tools/parse_answers.py <解答例.pdf> <examKey> <section>
例:     python3 tools/parse_answers.py 2023r05a_sc_am2_ans.pdf 2023a A-2
pdftotext（poppler）が必要。
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    pdf, key, sec = sys.argv[1:4]
    text = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True, check=True).stdout
    pairs = re.findall(r"問\s*(\d+)\s+([アイウエ])", text)
    if not pairs:  # 日本語フォントの言語パックが無いPDFは pdfplumber で読む
        import pdfplumber
        text = "\n".join(pg.extract_text() or "" for pg in pdfplumber.open(pdf).pages)
        pairs = re.findall(r"問\s*(\d+)\s+([アイウエ])", text)
    answers = {}
    for n, a in pairs:
        if n in answers and answers[n] != a:
            sys.exit(f"問{n} の正解が2通り読み取れました")
        answers[n] = a
    expected = {"A-1": 30, "A-2": 25}[sec]
    if sorted(map(int, answers)) != list(range(1, expected + 1)):
        sys.exit(f"{expected}問分そろっていません: {sorted(map(int, answers))}")
    out = ROOT / "data" / "answers" / f"{key}-{sec}.json"
    out.write_text(json.dumps(dict(sorted(answers.items(), key=lambda x: int(x[0]))), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{out.name}: {len(answers)}問")


if __name__ == "__main__":
    main()
