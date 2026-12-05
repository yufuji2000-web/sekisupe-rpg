# セキスペ・インシデントRPG

情報処理安全確保支援士試験（科目A-1・A-2）の過去問で遊ぶ、iPhone用の個人学習Webアプリ。

- サーバーなしの静的サイト（HTML/CSS/JavaScriptのみ、ビルド不要）
- プレイヤーデータは端末のlocalStorage。バックアップ画面からJSONで書き出し・読み込み
- 問題データは `data/questions.json`、図表は `figures/`
- ゲームの数値は `app.js` 先頭の `ROLES` / `RULES` / `MODES` で調整

ローカルで試す: `python3 -m http.server` を実行して http://localhost:8000 を開く。

過去問の出典：独立行政法人情報処理推進機構（IPA）情報処理安全確保支援士試験・情報セキュリティスペシャリスト試験 過去問題。解説はAI生成で、誤りを含む可能性がある。
