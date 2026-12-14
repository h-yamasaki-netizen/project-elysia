# 素材管理と再現手順

## 使用中の素材

- 同梱の Serena.vrm の元データ、ハッシュ、再配布許諾は [素材台帳](ASSET_LICENSES.md) に記載。VRMのJSONを再点検した。54のhumanoid定義、18のプリセット表情、22のspring、14の制約ノード、メッシュの三角形36,470、画像エントリ19。原本の再圧縮で表情や揺れの参照を失わないよう、今回はVRM自体は変更していない。
- GitHub [review/serena-v04 の 46614dc](https://github.com/h-yamasaki-netizen/project-elysia/tree/46614dca7c535fb7b3726c9e9953d374a952d783) の本プロジェクト用の髪、衣装、武器、検証室を選択移植。形状と生地のソースをGitオブジェクトと照合。旧仕様書や実行環境を合流していない。別プロジェクトのキャラクターやゲーム素材は未使用。
- [steps.ts](../assets/animations/steps.ts) の時間・関節・接地キーは今回手付け。正規化Tポーズ、前方+Z、シーンでY回転π、倍率1.14。キャラクター検証室とゲームで共有。元VRMの指・捻りを維持する。別骨格のFBXを流用していない。
- 透過 VFX アトラスは imagegen で本作向けに新規生成した。発注文の要旨は「正方形のRGBA、2×2、白と氷色の細い両端テーパー、金色四芒星と破片、空色の煙、正面向きの水色の環。文字・背景・枠なし」。元PNGを保全して品質95のWebPに変換。1254角、RGBA展開約6 MiB、ミップ込み約8 MiB。色空間sRGB。配布するのは1枚。領域の縁をGLSLでマスクする。

```sh
ffmpeg -i input.png -c:v libwebp -quality 95 assets/textures/aurora.webp
node tools/quality.mjs docs/screenshots/mtoon --mtoon
npm run quality
node tools/compare.mjs
```

## 候補の利用条件

2026-12-14に公開条件を確認。以下の外部サービスから今回の配布物への素材追加はない。契約・課金・アカウント作成も行っていない。

|候補|確認できた条件と再配布の判断|
|---|---|
|[Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html)|Adobe FAQに個人・商用・非営利プロジェクトでのロイヤリティフリー利用がある。公開リポジトリでの素材単体の再配布許諾は当該FAQで確定できない。今回は手付けを採用。|
|[VRoid Hub](https://hub.vroid.com/en/terms)|遷移先はpixiv共通規約。個別作者が設定したダウンロード、改変、再配布、商用、クレジットの全条件をモデル単位で確認できる場合だけ組込み候補とする。現行モデルの許諾は埋込メタデータから別途確認済み。|
|[Poly Haven](https://polyhaven.com/license)|公開アセットはCC0。素材の加工、商用、再配布に使用可能。サイト自体の画像・ロゴ・API利用条件は区別する。背景は保留。|
|[ambientCG](https://docs.ambientcg.com/license/)|ダウンロード素材はCC0 1.0。ゲームへのrawファイル同梱も明示。背景は保留。|
|[Meshy](https://www.meshy.ai/terms-of-use)|無料出力の権利はMeshyが保持し、規定の帰属表示を含むCC BY 4.0。サービス提供のアセット単体配布は別条件。入力権利・プラン差を未確定のまま生成しない。|
|[Tripo](https://www.tripo3d.ai/terms)|確認版5.2.1は無料出力を原則公開、権利を有する範囲で放棄または無償公衆ライセンス、改変再配布可。入力、第三者権利、有料内容、法令上の表示義務は別。今回利用なし。|

## 差し替える場合

A〜Cに外部欠品はない。将来の専用モーションを外注する場合は「双剣初段・右脚リード、0.75秒、前進0.545m、打点0.258秒、指のグリップ付き」を指定し、ソースと配信物を再配布可能な契約にする。Blenderで制作したアクションを GLB 2.0 または VRMA にし、assets/animations/serena-first-cut.glb 等に置く。ルート移動は別カーブに分けて二重移動を避ける。骨方向、靴底、接触点は同じ検証室と戦闘連番で再試験する。技術候補は [環境監査](DEV_ENVIRONMENT_AUDIT.md) に記載。

## 石橋の植生

[植生シート](../assets/textures/wisteria.webp) は本作向けに imagegen で生成。左上が樹冠、右上が藤、左下が花、右下が草の2×2透過画像。写真や参考ゲームの画像入力は使用していない。生成PNGを ImageMagick の品質90でWebPに変換し、1254×1254を保持。sRGBの1テクスチャを共有し、4種類の小分けしたUV、アルファテスト、風用の固定端、距離カリングとインスタンス数を使い分ける。GPU展開時はRGBAとミップで約8MiB。再生成時は外周のにじみと縮小時の縁を確認し、元のファイルを上書きする前に比較画像を残すこと。
