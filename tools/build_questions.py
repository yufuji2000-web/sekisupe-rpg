#!/usr/bin/env python3
"""data/exams/*.json をまとめて data/questions.json を作る。

- 形式チェック（選択肢4つ、正解がア〜エ、図のファイルがあるか、問番号の重複）
- data/answers/<examKey>-<section>.json（IPA解答例を書き写したもの {"1":"ア",...}）があれば
  正解を機械的に突き合わせ、1問でもずれていたら止める
- 過去問がまだ1つもなければ data/sample.json を使う

使い方: python3 tools/build_questions.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KANA = ["ア", "イ", "ウ", "エ"]


def fail(msg):
    print("エラー:", msg)
    sys.exit(1)


def main():
    out = []
    files = sorted((ROOT / "data" / "exams").glob("*.json"))
    for f in files:
        doc = json.loads(f.read_text(encoding="utf-8"))
        key, sec = doc["examKey"], doc["section"]
        ans_file = ROOT / "data" / "answers" / f"{key}-{sec}.json"
        key_answers = json.loads(ans_file.read_text(encoding="utf-8")) if ans_file.exists() else None
        seen = set()
        for q in doc["questions"]:
            n = q["number"]
            where = f"{f.name} 問{n}"
            if n in seen:
                fail(f"{where}: 問番号が重複しています")
            seen.add(n)
            if len(q["choices"]) != 4:
                fail(f"{where}: 選択肢が4つではありません")
            if q["answer"] not in KANA:
                fail(f"{where}: 正解がア〜エではありません")
            if q.get("figure") and not (ROOT / "figures" / q["figure"]).exists():
                fail(f"{where}: 図 {q['figure']} がありません")
            if key_answers is not None:
                official = key_answers.get(str(n))
                if official != q["answer"]:
                    fail(f"{where}: 正解 {q['answer']} が IPA解答例 {official} と一致しません")
            out.append({
                "id": f"{key}-{sec.replace('-', '')}-{n:02d}",
                "exam": doc["exam"],
                "section": sec,
                "number": n,
                "field": q.get("field", ""),
                "question": q["question"],
                "choices": q["choices"],
                "answer": q["answer"],
                "figure": q.get("figure", ""),
                "explanation": q.get("explanation", ""),
                "explanationSource": "AI",
                "answerVerified": key_answers is not None,
                **({"mock": True} if doc.get("mock") else {}),
                **({"dupOf": q["dupOf"]} if q.get("dupOf") else {}),
            })
        status = "IPA解答例と照合済み" if key_answers is not None else "解答例と未照合"
        print(f"{f.name}: {len(doc['questions'])}問（{status}）")

    # 応用情報の午前で、支援士の午前Ⅰと同じ問題（重複）に「応用情報では何問目か」を付ける（問題一覧の応用情報タブ用）
    by_id = {q["id"]: q for q in out}
    ap_copies = []
    for f in files:
        doc = json.loads(f.read_text(encoding="utf-8"))
        dups = doc.get("duplicatesOfSC")
        if not dups:
            continue
        key = doc["examKey"]
        ans_file = ROOT / "data" / "answers" / f"{key}-{doc['section']}.json"
        ap_ans = json.loads(ans_file.read_text(encoding="utf-8")) if ans_file.exists() else {}
        for ap_n, sc_n in dups.items():
            sq = by_id.get(f"{key[2:]}-A1-{int(sc_n):02d}")
            if not sq:
                fail(f"{f.name}: 重複先 支援士 問{sc_n} が見つかりません")
            if ap_ans and ap_ans.get(str(ap_n)) != sq["answer"]:
                fail(f"{f.name}: 応用情報 問{ap_n} と支援士 問{sc_n} の正解が違います")
            sq.setdefault("ap", []).append({"exam": doc["exam"], "number": int(ap_n)})
            # 応用情報版（アプリの試験切り替え）用に、応用情報の問番号でのコピーも作る。支援士版では apCopy を読み込まない
            ap_copies.append({**{k: v for k, v in sq.items() if k not in ("ap", "mock", "dupOf")},
                              "id": f"{key}-A1-{int(ap_n):02d}", "exam": doc["exam"], "number": int(ap_n),
                              "apCopy": True, "dupOf": sq["id"]})

    for c in ap_copies:
        if c["id"] in by_id:
            fail(f"{c['id']}: 応用情報のコピーと同じidの問題がすでにあります")
    out += ap_copies
    print(f"応用情報版用のコピー（支援士午前Ⅰと同じ問題）{len(ap_copies)}問")

    if not out:
        out = json.loads((ROOT / "data" / "sample.json").read_text(encoding="utf-8"))
        print("過去問がまだないのでサンプル問題を使います")

    (ROOT / "data" / "questions.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"合計 {len(out)}問 → data/questions.json")

    # 科目Bの事件ファイル
    cases = []
    for f in sorted((ROOT / "data" / "cases").glob("*.json")):
        c = json.loads(f.read_text(encoding="utf-8"))
        for sc in c["scenes"]:
            for pg in sc.get("pages", []):
                if not (ROOT / "figures" / "pm" / pg).exists():
                    fail(f"{f.name}: 図 {pg} がありません")
            for q in sc["questions"]:
                if sum(1 for ch in q["choices"] if ch.get("correct")) != 1:
                    fail(f"{f.name} {q['label']}: 正解の選択肢がちょうど1つではありません")
                if not all(ch.get("result") for ch in q["choices"]):
                    fail(f"{f.name} {q['label']}: 結果のストーリーがない選択肢があります")
        cases.append(c)
    (ROOT / "data" / "cases.json").write_text(
        json.dumps(cases, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"事件ファイル {len(cases)}件 → data/cases.json")


if __name__ == "__main__":
    main()
