# AI Release Radar（個人研究用）
旧PWA・ORACLE・ブログ・公開APIとは別経路。旧停止措置は変更しない。
対象は GitHub Releases 38 リポジトリ（ハーネス、推論ランタイム、AIツール・SDK）と、公式モデル発表の候補リンク16件。モデル発表リンクは自動取得しない。監視対象が公開されていることは収集・保存の許可を意味しない。
    
## 実行
Node.js 20 以上。外部LLM・APIキー不要。
    
```sh
node --test scripts/ai-release-radar.test.mjs
node scripts/ai-release-radar.mjs
```
    
JSONを標準出力に返す。出所単位で権利審査を通過した場合のみ GitHub REST API の公開リリース一覧を取得。7日以内、1リポジトリ最新10件の範囲でバージョン・公式URL・公開日時・プレリリース状態のみを返す。本文・著者・添付ファイルは出力しない。性能・安全性は未検証。取得できなかった件数は null とする。0 は取得に成功した範囲に新着なし。全件遮断または取得失敗時は終了コード2。最新10件を超える更新は欠落し得る。
    
## 権利審査（既存台帳に統合）
`config/data-rights.json` の `approvedThirdPartySources` に出所ごとの実際の承認記録が必要。未承認の状態を自動で変更しない。次は形式のみの架空例。実際の許諾の確認・記録なしに追加しない。
    
```json
{
  "sourceId": "github-releases:OWNER/REPO",
  "status": "approved",
  "scope": "private-release-metadata",
  "reviewedBy": "実際の確認者",
  "reviewedAt": "ISO 8601 timestamp",
  "expiresAt": "ISO 8601 timestamp",
  "evidenceUrl": "https://実際の証拠URL",
  "permissions": {
    "automatedAccess": true,
    "storage": true,
    "redistribution": false,
    "mcpDistribution": false,
    "commercialUse": false,
    "aiProcessing": false
  }
}
```
    
一次資料: [GitHub Releases API](https://docs.github.com/en/rest/releases/releases)、[GitHub利用規約](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service)。API提供の事実と各出所の権利審査は別。レビューの実効性は人間が確認する。GitHub Actionsのログや保存期間も審査範囲に含める。
    
## 定期実行
別ワークフローは6時間ごと。非公開リポジトリで `ENABLE_PRIVATE_AI_RADAR=true` が明示設定された場合に限り収集ジョブを起動する。既存台帳が空ならネットワーク要求は発生しない。Actionsログへの出力のみで公開ディレクトリ・コミット・MCP・外部AIに転送しない。GitHub Actions無料枠の残量は別途確認。リポジトリ公開化や承認撤回時は過去ログも別途管理する。
    
今後の拡張: モデルカードの構造化メタデータ、新規プロジェクト発見、公式API/製品changelog、過去との差分履歴を個別審査のうえ追加。現在は未実装。