# gesture-dev-proposal

## Project Overview
.ai/INTENT.md を参照。

ハンズフリーAI駆動開発環境のジェスチャー認識プロジェクト。
Claude Codeの承認・レビューを音声+ジェスチャーで完結させるデスクトップ常駐アプリ。

## Documentation
このプロジェクトは .ai/ 配下にドキュメント体系を持つ。
コード変更時は doc-update スキルに従ってドキュメントを更新すること。

- 企画書: gesture-dev-proposal-v6.md
- ロードマップ: ロードマップ.txt
- 基本設計書: docs/2026-02-19_基本設計書.md

## Constraints
<!-- 不備が見つかったら以下に1行追加する。日付と理由を添える -->

### Coding Rules
- Python 3.11+, TypeScript 5.x, Rust stable の3言語構成
- MediaPipe は Tasks API のみ使用（Solutions API は 0.10.30 以降で削除済み）
- ログは JSON Lines 形式。ファイル名・コード断片・ランドマーク座標をログに含めない
- ファイル識別が必要な場合は SHA-256 先頭8桁でハッシュ化する
- カメラ映像は保存しない。リアルタイム処理後に即破棄

### Safety Rules
- 破壊的操作（ファイル削除、git push、デプロイ、Always Allow）はジェスチャーに割り当てない
- Phase 1 の採用/却下はマーキングのみ（ファイルシステムへの書き込みなし）
- タイムアウト時は安全側に倒す（承認モード: deny、レビュー/テスト確認: モード終了）
- グー（Stop）は全モードで最優先割り込み
- 誤承認・セッション誤爆が1回でも発生したら即中止

### Off-Limits
- OS入力注入（xdotool, pyautogui等）は使用しない。Hook応答+自前UIで完結する
- LLMへの映像データ・ランドマーク座標・ファイル名・コードの送信は禁止（Phase 2含む）
- MediaPipe Solutions API（旧API）は使用しない。Tasks API のみ使用
- Windows対応はPhase 1スコープ外

## Build & Test
.ai/BUILD.md を参照。

主要コマンド:
- `make test` — 全ユニットテスト
- `make e2e-sim-approval` — 100シナリオ承認E2E
- `make report` — Go/No-Go判定レポート
- `cargo tauri dev` — 開発サーバー起動
