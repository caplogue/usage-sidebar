export type Credit = {
  /** 期限内のプロモーションクレジットの残りと付与の合計（ドル） */
  left: number
  granted: number
  /** 期限内のクレジットのうち最後の期限（Unix ミリ秒）。期限内のものが無ければ null */
  expires: number | null
  /** 購入したクレジットの残高（ドル） */
  paid: number
  /** 画面から読んだ時刻（Unix ミリ秒） */
  at: number
  /** 最後の読み取りの失敗の理由（login＝ログイン切れ） */
  error: string | null
}

export type Usage = {
  /** このセッションのモデル（例 Opus 5.5） */
  model: string
  /** 5 時間ごとの使用率（0〜100）。出ないときは null */
  five: number | null
  /** サブスクの週の使用率（0〜100）。データの置き場の usage.json にも書く */
  pct: number | null
  /** 週の更新（Unix 秒） */
  resetsAt: number | null
  /** API の残高（データの置き場の credit.json から読む）。まだ読めていなければ null */
  credit: Credit | null
  /** 週次制限対応モード中か */
  apiMode: boolean
  /** 読んだ時刻（Unix ミリ秒） */
  at: number
}

declare module 'claude-code' {
  interface PluginState {
    'usage-sidebar': { usage: Shaped<Usage | null> }
  }
}
