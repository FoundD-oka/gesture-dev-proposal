---
owner: DevOps / Platform
updated: 2026-02-19
watch_paths:
  - Makefile
  - package.json
  - Cargo.toml
  - pyproject.toml
  - src-tauri/
staleness_days: 14
breaks_build_if_stale: false
---

# Build

## Single Source of Truth
CI定義がすべての正。ローカルコマンドはCIの薄いラッパーである。

## Commands

| Action | Command | Timeout | Expected Exit |
|--------|---------|---------|---------------|
| Build (Tauri) | `cargo tauri build` | 10min | 0 |
| Dev (Tauri) | `cargo tauri dev` | — | — |
| Build (Python) | `pip install -e .` | 3min | 0 |
| Test (unit) | `make test` | 10min | 0 |
| Test (gesture replay) | `make test-gesture` | 5min | 0 |
| Test (hook replay) | `make replay-hook` | 5min | 0 |
| Test (e2e sim) | `make e2e-sim-approval` | 10min | 0 |
| Test (review UI) | `make test-review` | 5min | 0 |
| Test (voice parse) | `make test-voiceparse` | 3min | 0 |
| Lint (Python) | `make lint-py` | 3min | 0 |
| Lint (TypeScript) | `make lint-ts` | 3min | 0 |
| Lint (Rust) | `cargo clippy` | 5min | 0 |
| Report (Go/No-Go) | `make report` | 1min | 0 |

## Language / Runtime

| Language | Version | Purpose |
|----------|---------|---------|
| Python | 3.11+ | ジェスチャー認識エンジン（MediaPipe） |
| TypeScript | 5.x | UI・Hook連携 |
| Rust | stable | Tauri 2.0 デスクトップアプリ基盤 |

## Key Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| mediapipe | 0.10.32 | ジェスチャー認識（Tasks API） |
| tauri | 2.x | デスクトップ常駐アプリ |

## Environment Requirements
- macOS または Linux（Wayland対応）
- カメラデバイス（ジェスチャー認識用）
- マイクデバイス（音声入力用）
- Python 3.11+, Node.js 20+, Rust stable
- 環境変数: Phase 1で定義予定（.env.example を参照）

## Verification After Fix
1. `make test` が exit 0（全ユニットテスト通過）
2. `make e2e-sim-approval` が exit 0（100シナリオで誤承認/誤爆ゼロ）
3. `make report` が exit 0（Go/No-Go基準を全てpass）
4. `cargo clippy` / `make lint-py` / `make lint-ts` が exit 0
5. 変更ファイルが ARCHITECTURE.md の Module Map と整合
