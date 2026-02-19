---
owner: テックリード
updated: 2026-02-19
watch_paths:
  - src/
  - lib/
staleness_days: 30
breaks_build_if_stale: false
---

# Architecture

## Module Map

| Module | Path | Responsibility | Owns (data/API) | Depends On |
|--------|------|----------------|------------------|------------|
| gesture-engine | src/gesture/ | MediaPipeによるジェスチャー認識（静的5種+動的スワイプ） | ランドマーク時系列、ジェスチャー確定イベント | MediaPipe 0.10.32 (Python) |
| state-machine | src/state/ | 操作モード管理（通常/承認/レビュー/テスト確認）、タイムアウト、Stop優先処理 | モード状態、遷移ログ | gesture-engine, hook-router |
| hook-router | src/hook/ | Claude Code Hooks PermissionRequest受信、session_id振り分け、allow/deny応答 | 承認待ちキュー（session_id別） | Claude Code Hooks |
| review-ui | src/ui/review/ | 番号付き変更ナビゲーション、diff表示、採否マーキング、サマリー表示 | 採否ステータス（メモリ上） | state-machine |
| voice-parser | src/voice/ | 音声コマンドの文字列パース（「2番」「にばん」「セッション1」等） | — | — |
| character-ui | src/ui/character/ | Tauri 2.0 常駐ウィンドウ（120x120px）、ポーズ画像切替、件数バッジ | キャラクター状態 | state-machine |
| logger | src/logger/ | JSON Lines操作ログの記録と自動集計、機密フィルタ | ログファイル（JSON Lines） | — |

## Boundary Rules
- gesture-engine → state-machine: ジェスチャー確定イベント（種別+タイムスタンプ）のみ渡す。ランドマーク座標はモジュール外に出さない
- hook-router → state-machine: PermissionRequest（session_id付き）のみ渡す
- state-machine → review-ui / character-ui: 状態変更通知のみ渡す
- logger: 全モジュールから呼び出し可能だが、ファイル名・コード断片・ランドマーク座標は記録禁止
- 循環依存は禁止

## Entry Points
- Application: Tauri アプリ起動（`cargo tauri dev` / ビルド版バイナリ）
- Gesture Engine: Python プロセス（Tauriから起動、IPC接続）
- Tests: `make test`（→ BUILD.md参照）
- Report: `make report`（操作ログからGo/No-Go判定を自動出力）

## Concurrency Boundaries
- Safe to work in parallel: gesture-engine内部、voice-parser内部、character-ui内部（各モジュール独立）
- Conflict-prone: state-machine（モード遷移ロジック）、hook-router（キュー操作）、logger（書き込み競合）
