---
owner: 開発チーム
updated: 2026-02-19
watch_paths:
  - src/logger/
  - "**/*log*"
staleness_days: 30
breaks_build_if_stale: false
---

# Observability

## Logging Standards
- Format: JSON Lines（1行1イベント）
- Required fields: timestamp, mode, gesture_type, result, session_id, latency_ms, fallback_used, timeout
- ログに含めてはいけない情報: ファイル名、ファイルパス、diff内容、コード断片、ランドマーク座標
- ファイル単位の集計が必要な場合: SHA-256先頭8桁でハッシュ化

## Log Event Example
```json
{"timestamp":"2026-02-19T14:32:01Z","mode":"approval","gesture_type":"thumbs_up","result":"recognized","session_id":"session_abc123","latency_ms":280,"fallback_used":false,"timeout":false}
```

## Agent Activity Logging
- Record: ジェスチャー確定イベント、Hook応答（allow/deny）、モード遷移、タイムアウト発生、フォールバック使用
- Replay: fixtureとしてJSON形式で保存。v0.1〜v0.7のテストはリプレイ入力で自動検証
- ログの保持期間: 未確定（Phase 1第1週で決定）

## Key Metrics

| Metric | Type | Alert Threshold | 計測方法 |
|--------|------|-----------------|---------|
| ジェスチャー決定率 | gauge | < 70% | 全操作中のジェスチャー完結割合 |
| 誤承認回数 | counter | > 0（即中止） | 操作ログから自動判定 |
| セッション誤爆回数 | counter | > 0（即中止） | 操作ログから自動判定 |
| 誤拒否回数 | counter | > 1/タスク | 操作ログから自動集計 |
| タイムアウト率 | gauge | > 20% | 操作モード突入回数に対するタイムアウト回数 |
| フォールバック使用回数 | counter | > 2/タスク | キーボード/ボタン代替操作の回数 |
| 認識レイテンシ | histogram | > 300ms | ジェスチャー検出〜Hook応答のms差 |
| 承認応答時間 | histogram | > 1000ms | ジェスチャー開始〜Hook応答完了のms |
| 認識率（静的） | gauge | < 95% | 100回試行中の正認識割合 |
| 認識率（動的） | gauge | < 90% | 100回スワイプ試行中の正認識割合 |

## Report Command
`make report` で上記全指標のpass/failを1コマンドで出力する。Go/No-Go判定に使用。

## Privacy Constraints
- カメラ映像: 保存しない（リアルタイム処理後に即破棄）
- ランドマーク座標: ログに記録しない
- Phase 2のLLM送信: 状態ラベルのみ。映像・座標・コード・ファイル名は禁止
