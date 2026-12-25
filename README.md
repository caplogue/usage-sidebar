# usage-sidebar

Claude Code の mod（プラグイン）です。使用量を、メインの画面の横の細いパネル（27 桁）に出します。

> English: A Claude Code mod that shows your usage in a narrow side pane — weekly subscription usage (%), reset time, API credit balance, the current model and 5-hour usage. Labels are in Japanese. Install with the one line below. MIT License.

## 何が出るか

- **サブスク 週**：週の使用率（%）とバー、次の更新の日時。70% から黄、85% から赤
- **API 残高**：無料枠の残りとバー・付与の合計・期限・購入分・確認した日時（下の `credit.json` を置いたときだけ。無ければ「残高 —」）
- **週次制限対応モード**：`api-mode.json` の `until` が先の時刻のあいだ、いちばん上に出る
- **モデル名と 5 時間の使用率**（例 `Opus 5.5  5h 12%`）
- 30 秒おき、また使用率が動いたときに読み直します

週の使用率・5 時間の使用率・モデル名は Claude Code のセッションから直に取るので、設定なしで出ます。

## 入れ方

ターミナルの Claude Code の入力欄で 1 行：

```
/plugin install usage-sidebar --marketplace caplogue/usage-sidebar
```

`Add marketplace?` に `y`、続けて入れる範囲（ふつうは user）を選びます。シェルからは次の 1 行です。

```
claude plugin install usage-sidebar --marketplace caplogue/usage-sidebar
```

パネルはセッションの開始時に自動で開きます。端末の幅が狭いと自動では出ないので、そのときは `/usage-pane` で開きます。

## 設定

設定は要りません。データの置き場だけ変えられます。

| 環境変数 | 既定 | 中身 |
|---|---|---|
| `USAGE_SIDEBAR_DIR` | `~/.claude/pcw` | 下の JSON を読み書きするフォルダ |

置き場のファイル（どれも無くても動きます）：

| ファイル | 誰が書くか | 形 |
|---|---|---|
| `usage.json` | この mod（値が変わったときだけ。書けなくても表示は出ます） | `{"pct": 42, "resets_at": 1766620800, "five": 12, "at": "2026-12-25 12:00:00"}`（`resets_at` は Unix 秒・`at` は日本時間） |
| `credit.json` | 自分で用意する道具（API の残高を調べて書く） | `{"paid": 10.0, "at": 1766620800, "promo": [{"left": 3.5, "granted": 5.0, "expires": 1769212800}], "error": null}`（額はドル・時刻は Unix 秒。`error` が `"login"` なら「Console 要ログイン」と出る。`at` が 7 時間より古いと確認の日時が黄色） |
| `api-mode.json` | 自分で用意する道具 | `{"until": 1766620800}`（Unix 秒。この時刻まで「週次制限対応モード」と出る） |

`credit.json`・`api-mode.json` を書く道具はこのリポジトリに入っていません。

## 要るもの

- mod（`hooks/hooks.json` の `modules`）に対応した Claude Code。v2.1.358 で動かしています
- ターミナルで自動で開くには幅が要ります（狭いときは `/usage-pane`）
- 文言は日本語、色は暗い背景の端末に合わせてあります

## ライセンス

MIT License © 2026 Kyotani Inc（[LICENSE](LICENSE)）
