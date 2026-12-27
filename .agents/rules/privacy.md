---
always_on: true
description: 機密情報・トークン・秘密鍵ファイルへのアクセス禁止ルール
---

# 機密ファイル保護ルール

以下の機密ファイル・トークン・秘密鍵ファイルは、いかなる場合も読み取り・検索・コマンド出力（`cat`, `head`, `grep` 等）・参照を行ってはならない。

- `.env` および `.env.*`（ただしテンプレートである `.env.example` は除く）
- `*service-account*.json`（例: `firebase-service-account.json`）
- `supabase-export.json`
- `*.pem`, `*.key`, `*.p12`, `*.pfx`, SSH 秘密鍵

環境変数のキー一覧を確認する必要がある場合は、必ず `.env.example` のみを参照すること。
