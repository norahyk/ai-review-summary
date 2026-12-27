# 買い時チェッカー（日用品価格比較・相場記録アプリ）

店舗での買い物中に、目の前の日用品が「買い時」かどうかを直近の購入価格や同カテゴリ内の他商品と比較して即座に判断できる Web アプリケーション（PWA）です。  
夫婦・世帯間で招待コード（共有グループ ID）を使って商品・価格データをリアルタイムに共有できます。

## 主な機能

- **カテゴリ別ダッシュボード**: キッチン・洗面・ランドリー・お風呂・トイレなどの場所別に日用品カテゴリを整理
- **クイック買い時判定**: 税抜価格と内容量から基準単位あたりの単価を自動計算し、前回価格・最安値と比較
- **購入履歴の記録・閲覧**: 判定結果からそのまま店舗・購入日を選んで記録
- **マスタデータ管理**: カテゴリ・ブランド・店舗の追加・削除（紐づくデータのカスケード削除対応）
- **世帯共有（招待コード）**: アカウント設定画面の招待コードを共有するだけで夫婦間のデータを同期
- **認証**: Google ログイン / メールアドレス＋パスワード認証（Firebase Authentication）

## 技術スタック

- **フロントエンド**: Next.js 16 (App Router / Turbopack), React 19, TypeScript
- **UI**: Tailwind CSS v4, shadcn/ui, Base UI, Lucide Icons
- **バックエンド**: Firebase Authentication, Cloud Firestore (Standard Edition)
  - クレジットカード登録不要の **Spark（無料）プラン** で完結し、長期間未使用でもプロジェクトが自動停止しません。
- **パッケージマネージャ / ランタイム**: Bun (`bun` / `bunx`)
- **ホスティング**: Vercel

---

## 1. Firebase プロビジョニング手順（Firebase Console）

初回構築時は [Firebase Console](https://console.firebase.google.com/) で以下を準備します。

### 1-1. プロジェクト作成
1. Firebase Console で **「プロジェクトを追加」** をクリックし、新規プロジェクトを作成します（Spark 無料プランのままで問題ありません）。

### 1-2. Authentication の有効化
1. 左メニューから **構築 > Authentication** を開き、**「始める」** をクリックします。
2. **Sign-in method** タブで以下のプロバイダを有効化します：
   - **Google**（プロジェクトのサポートメールを選択して保存）
   - **メール / パスワード**（メールリンクは不要）
3. **Settings > 承認済みドメイン（Authorized domains）** に以下が登録されていることを確認・追加します：
   - `localhost`（ローカル開発用、ポート番号や `http://` は付けない）
   - 本番の Vercel ドメイン（例: `your-app.vercel.app`、独自ドメインを使う場合はそれも追加）

### 1-3. Cloud Firestore の作成
1. 左メニューから **構築 > Firestore Database** を開き、**「データベースの作成」** をクリックします。
2. エディションは **Standard Edition（`(default)` データベース）** を選択します。
3. ロケーションは **`asia-northeast1`（東京）** を選択します。
4. セキュリティルールは **本番環境モード** で作成します（次の手順でリポジトリ内の `firestore.rules` をデプロイして上書きします）。

### 1-4. ウェブアプリの登録と設定値の取得
1. Firebase Console の **プロジェクトの概要 > ウェブアプリを追加（`</>`）** からアプリを登録します（Firebase Hosting の設定チェックは不要）。
2. 表示される `firebaseConfig` の各値（`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`）を控えます。

### 1-5. セキュリティルール・インデックスのデプロイ
ローカル端末からリポジトリ直下で以下を実行し、`firestore.rules` と `firestore.indexes.json` をデプロイします。

```bash
bunx firebase-tools@latest login
bunx firebase-tools@latest use <作成したFirebaseプロジェクトID>
bunx firebase-tools@latest deploy --only firestore
```

> **補足**: `bunx` 経由の Firebase CLI でログインや一部コマンドが動作しない環境では、[Firebase CLI スタンドアロンバイナリ](https://firebase.google.com/docs/cli) を利用するか、Firebase Console の **Firestore Database > ルール** に `firestore.rules` の内容を直接貼り付けて公開することもできます。

---

## 2. ローカル開発セットアップ

### 依存関係のインストール
```bash
bun install
```

### 環境変数の設定
`.env.example` をコピーして `.env.local` を作成し、手順 1-4 で控えた値を設定します。

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...

# ローカルで Firebase Emulator を使う場合のみ true
NEXT_PUBLIC_USE_FIREBASE_EMULATOR=false

# Web Push 通知を使う場合（任意）
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
```

### 開発サーバー起動・検証コマンド
```bash
# 開発サーバー起動 (http://localhost:3000)
bun run dev

# 本番ビルド & 型チェック
bun run build

# ユニットテスト実行
bun test

# ESLint チェック
bun run lint
```

#### （任意）Firebase Emulator を使ったローカル検証
```bash
bunx firebase-tools@latest emulators:start --only auth,firestore
```
`.env.local` で `NEXT_PUBLIC_USE_FIREBASE_EMULATOR=true` にすると、アプリがローカルの Auth（9099）/ Firestore（8080）エミュレータに接続します。

---

## 3. Vercel デプロイ設定

1. Vercel のプロジェクト設定 **Settings > Environment Variables** に、`.env.local` と同じ `NEXT_PUBLIC_FIREBASE_*` 変数を登録します（Production / Preview / Development）。
   - 旧環境変数（`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`）は不要なので削除して構いません。
2. 再デプロイを実行します。
3. デプロイ先のドメイン（例: `xxx.vercel.app`）が Firebase Console の **Authentication > Settings > 承認済みドメイン** に登録されていることを確認してください。未登録の場合、Google ログイン時に `auth/unauthorized-domain` エラーが発生します。

---

## 4. Supabase からの既存データ移行手順

Supabase 上に保存されている既存データ（`households`, `items`, `brands`, `stores`, `purchase_records`）を既存の UUID を維持したまま Firestore へ移行するためのスクリプトを用意しています。

### 事前準備
1. Supabase プロジェクトが一時停止（Paused）している場合、Supabase ダッシュボードから一時的に **Restore** します。
2. Supabase ダッシュボードの **Project Settings > API Keys** から `Project URL` と **Secret key（`sb_secret_...`）** を控えます（※Legacy タブの `service_role` キーでも可）。
3. Firebase Console の **プロジェクト設定 > サービスアカウント > 新しい秘密鍵の生成** から JSON キーをダウンロードし、プロジェクトルートに `firebase-service-account.json` として保存します（`.gitignore` により Git 管理対象から自動除外されます）。

### 移行コマンドの実行
1. まず `--dry-run` と `--export` を付けてデータ取得・バックアップ・変換件数を確認します：
   ```bash
   SUPABASE_URL=https://<your-project>.supabase.co \
   SUPABASE_SECRET_KEY=<sb_secret_...> \
   GOOGLE_APPLICATION_CREDENTIALS=./firebase-service-account.json \
   bun run scripts/migrate-supabase-to-firestore.ts --dry-run --export ./supabase-export.json
   ```
2. 出力された件数と **`Migrated household_id(s)`** を確認・メモします。
3. 問題なければバックアップ JSON から Firestore へ本番投入します（冪等な `set` 書き込みのため再実行しても重複しません）：
   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=./firebase-service-account.json \
   bun run scripts/migrate-supabase-to-firestore.ts --input ./supabase-export.json
   ```

### 移行後のデータ紐付け
1. アプリに **Google でログイン** します。
2. `/account`（アカウント設定）画面の **「招待コード (共有グループID)」** に手順 2 でメモした `household_id` を貼り付けて **「プロフィールを更新」** を押します。
3. ホーム画面・履歴画面で過去データがすべて表示されることを確認してください（パートナーのアカウントでも同じ招待コードを入力すれば共有されます）。

### 後片付け（セキュリティ上重要）
移行と動作確認が完了したら、手元の秘密ファイルと不要ファイルを削除してください：
- `firebase-service-account.json`（Firebase サービスアカウント秘密鍵）
- `supabase-export.json`（移行用バックアップ JSON）
- `supabase/` ディレクトリおよび `package.json` の `devDependencies.supabase`（完全に Supabase を終了する場合）

---

## 関連ドキュメント

- [要求仕様書](docs/要求仕様書.md)
- [開発ステータス](docs/開発ステータス.md)
- [Firestore セキュリティルール](firestore.rules)
