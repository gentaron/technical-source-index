# ORACLE | 日英FAQ・回答根拠の診断

最初の商品は、予約・EC・SaaSのサポート責任者向けのFAQ診断。試験価格は9,800円、顧客が利用権を確認したFAQ・手順書10件まで、日英の想定10問、回答根拠表、不一致と有人対応への切り替え、優先改善3件まで。目安は資料確定後5営業日。技術調査・構築・継続調査は初回案件の検証後に見積もる。

## リポジトリ監査

| 資産 | 既定ブランチで確認した制約 | 今回利用できる部分 |
| --- | --- | --- |
| [QAIZ](https://github.com/gentaron/QAIZ/blob/HEAD/COMPLIANCE.md) | 市場・ニュース等に取得、公開、MCPの関門。台帳の許諾済み第三者出所は0件。投資助言面に独立の関門 | 観測・公表・取得可能時点を区別し、主張を根拠まで追える設計。市場データとAPIはこのデモに接続しない |
| [Undercurrent](https://github.com/gentaron/seo/blob/HEAD/COMPLIANCE.md) | 台帳の許諾済み第三者出所は0件。旧観測データ・静的表示・MCP経由の公開を制限 | 矛盾と未確認を独立した結果として扱う方法。ライブAPI・保存済みデータは使用しない |
| [InfoCollect](https://github.com/gentaron/infocollect/actions/runs/47500741580) | 定期ダイジェストの成功を2026-12-05 UTCの履歴で確認。個人別予測、外部収集、定期ブログ、KB書き出しが旧経路に混在 | 既存SQLite FTS5を架空コーパスへ適用。ブラウザデモは同じ架空文書から出典、日英差、欠損を表示 |

本体の3リポジトリをサービス連携で結ぶ必要はない。QAIZの検証方法とUndercurrentの不一致扱いを診断の仕様に使い、InfoCollectの検索コードをオフラインで動かす。QAIZとUndercurrentの既存の権利台帳には許諾を追加していない。

## 実行と検証

```sh
npm run serve
node oracle/check-public.mjs
node --test oracle/demo.test.mjs oracle/rights.test.mjs
oracle_tmp=$(mktemp -d)
node oracle/make-kb.mjs "$oracle_tmp/kb"
python3 scripts/kb-fts.py --source "$oracle_tmp/kb" --db "$oracle_tmp/faq.sqlite" build
python3 scripts/kb-fts.py --source "$oracle_tmp/kb" --db "$oracle_tmp/faq.sqlite" search "キャンセル"
```

デモは架空の資料4件と質問4件。日本語と英語で、回答可能、日英で規定が違う、根拠なしの3状態を再現する。実データも外部APIも不要。ブラウザ上は固定のケースを判定し、SQLiteは同じ架空FAQを検索するCLIで別に検証できる。

## 権利と公開範囲

- [台帳](../config/data-rights.json)に承認済み第三者出所は0件。旧収集、AIブログ、EDU同期、KBの再生成、ブリーフ書き出し、PWAパックの通常CLIを止める。対応する Actions の自動トリガーを外し、手動実行もジョブはスキップする。
- Vercelと Actions 版 Pages は `oracle/public/` の静的ファイルだけを対象にする。旧 `docs/`、過去のActionsアーティファクトと旧デプロイ、直接設定された Pages、CDN・端末のPWAキャッシュ、外部KB利用者の状態は別途確認する。既存履歴と保管資料には手を加えていない。旧CLIの停止は旧アーカイブへのアクセス制御の代わりにならない。
- 顧客から扱う資料を預かる前に、対象の文書、目的、商用利用、保存期間、削除、再配布、外部AI送信を合意する。最初の診断は架空サンプルまたは利用権が確認された資料のみを対象にし、個人情報入りの問い合わせログは初回窓口で受け取らない。
- 旧機能を再開する際は、出所別の証拠・確認者・確認日・用途別権限を台帳に記録し、対象となる入口・経路へ許可判定を実装する。フラグや台帳の変更だけで旧機能は再開しない。
- サービス名は仮称。リポジトリ内のサービス案内にある9,800円は需要検証用の仮価格で、確定の受注・決済画面は設けていない。就労条件と事業運営上の条件が確認できた段階で有償パイロットを受付する。
