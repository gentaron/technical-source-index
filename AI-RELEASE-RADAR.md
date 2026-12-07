# AI Release Radar（個人研究用）
旧PWA・ORACLE・ブログ・公開APIとは別経路。旧停止措置は変更しない。
V2 は GitHub Releases、Hugging Face のモデルリポジトリ作成・更新、GitHub の新規プロジェクト発見を独立して収集する。公式RSS 8系統から発表候補も取得する。個別製品チェンジログは手動確認候補として保持する。監視対象が公開されていることは収集・保存の許可を意味しない。
    
## 実行
Node.js 20 以上。外部LLM・APIキー不要。
    
```sh
node --test scripts/ai-release-radar.test.mjs scripts/ai-radar-v2.test.mjs
node scripts/ai-radar-v2.mjs
```
    
JSONを標準出力に返す。出所単位の承認後のみ7日間のメタデータを取得。GitHubは最大2ページ×50件、HFは作成日時と更新日時で各50件。検索上限・ページ欠落・レート制限・権利遮断・取得失敗を個別表示する。モデルリポジトリ作成は正式発表ではない。新規プロジェクトは候補。本文・著者・添付ファイルは出力しない。性能・安全性は未検証。欠損はnull。240リクエスト上限。ページ上限到達は部分観測。observed-complete は取得したAPI範囲の意味であり、世界全体の網羅を保証しない。
    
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
    
HF、GitHub discovery、公式RSS は sourceId をそれぞれ hf-models:AUTHOR、github-discovery:TOPIC、official-feed:ID、scope を private-ai-metadata とする。RSSは配信範囲が不明なため常に部分観測とし、出所URL・配信時刻・候補分類だけを返す。更新日時しかない場合もあるため正式公開日とはみなさない。本文・見出しは出力しない。GitHub Releases は従来形式。許諾は未登録のまま。

## 定期実行
別ワークフローは6時間ごと。非公開リポジトリで `ENABLE_PRIVATE_AI_RADAR=true` が明示設定された場合に限り収集ジョブを起動する。既存台帳が空ならネットワーク要求は発生しない。Actionsログへの出力のみで公開ディレクトリ・コミット・MCP・外部AIに転送しない。GitHub Actions無料枠の残量は別途確認。リポジトリ公開化や承認撤回時は過去ログも別途管理する。
    
未実装: RSSを提供しないクローズド製品チェンジログの自動取得、過去スナップショットとの継続差分、個別モデル性能・ライセンス検証、MCPへの公開・リモートUI。本番APIの到達性・各候補の正確性・実際の利用許諾も未確認。GitHub token は GitHub ホストにだけ送信する。HF API: https://huggingface.co/docs/huggingface_hub/package_reference/hf_api

## Private Radar UI

```sh
npm run radar:test
npm run radar:serve
# ブラウザ: http://127.0.0.1:8788
```

標準状態では権利台帳から監視候補と未観測状況を表示し、架空のイベントは表示しない。
権利審査済みの実観測結果を表示するには、同一PCで生成したJSONを非公開のローカルファイルとして指定する。

```sh
mkdir -p .cache
node scripts/ai-radar-v2.mjs > .cache/radar.json
npm run radar:serve -- .cache/radar.json
```

UI はタイムライン、観測網、公式リンク、検索・カテゴリ・ソート、追加表示、ライト/ダークテーマを提供する。再読み込みはローカルスナップショットを再取得するだけで外部収集は起動しない。
ループバック専用・固定経路・GET/HEADのみ。表示直前に現在の許諾を再検査し、失効した出所や古いイベントを除外する。第三者データのAI転送・公開・MCP配布はしない。既存のVercel/Pagesの公開先は変更しない。スマートフォンからの遠隔アクセスは未実装。ブラウザ描画の実機確認は別途必要。
