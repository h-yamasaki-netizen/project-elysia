# v0.6　セレナと魔晶獣の作り方

[設計と実画面](v06/process.jpg) ・ [ワイヤーと骨格](v06/mesh.jpg) ・ [魔晶獣](v06/beast.jpg) ・ [ファイル仕様・ハッシュ](v06/assets.json)

## 設計の決め方

ユーザー添付の「正面・斜め・横を生成し、髪／素体／顔を分けて造形する」手順を、今回使える Imagegen と Blender 4.3.2 の Python で実行した。比較資料左のセレナの目標画を優先した。投稿のキャラクターやスクリーンショット自体は収録しない。

1. [正面・側面・背面・斜め](v06/design/serena.png) は目線、肩、骨盤、膝、靴底を揃えたTポーズを指示。銀紫の髪、青い瞳、紺と白の衣装、金縁と四芒星を共通にした。
2. 同じキャラクターを基に [頭部・素顔・前後の髪と目](v06/design/head.png)、[衣装と装具の分解図](v06/design/parts.png) を作った。生成図には房の巻き数、肩布の厚さ、装飾位置の揺れがある。四方向の体格を基準にし、顔は頭部図、背中は分岐する長い髪、衣装は肩の金線と前中心の星を採用した。関節・左右対称点はスクリプトで共通化した。図の全ピクセルが厳密な正投影である保証はない。
3. [魔晶獣](v06/design/beast.png) は低く構える四足、濃紺の毛、白い襟、紅い結晶と琥珀の目。人型のセレナと重なっても背中の紅色が読めるよう設計した。
4. 各図を Blender の画像オブジェクトとして読み込んでパックした。形状は設計図を見ながら座標と曲線を手で指定した。自動の多視点復元や外部AIによる3D変換は行っていない。この環境には Astra と Blender MCP の接続がなく、Nano Banana 3 も直接利用できる専用接続を確認できなかった。外部サービスの契約・課金・データ送付なし。

## 再生成

リポジトリ直下で Blender 4.3.2 と Node 24 を使用。既存の2体のファイルを再生成するので、手作業で編集した原型は別名で保管する。

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/verify-blender.py
blender -b --factory-startup --python-exit-code 1 -P tools/model/serena.py
blender -b --factory-startup --python-exit-code 1 -P tools/model/vesper.py
node tools/verify-assets.mjs
```

- [forge.py](../tools/model/forge.py) は Y 上、正面 +Z を Blender 座標へ変換し、断面の補間・曲面グリッド・毛束・稜線を作る。法線、面ごとのスムーズ設定、UV、スキンと基準姿勢を構築。色と質感は各モデル1枚の 1,024×512 アトラス。虹彩、反射、毛流れ、生地を NumPy で生成し、UVの端に余白を置く。
- [serena.py](../tools/model/serena.py) は顔面、眼窩、鼻先、顎、睫毛、毛束、肩布、裾と装具を専用に造形。顔の Blink / Focus / Breath / Smile と59関節。左右の手先にソケットがあり、描画・軌跡・初段判定で共通。ゲームでは [hero.ts](../src/hero.ts) が肌、髪、目、金縁を切り替えるトゥーン陰影、瞬き、体幹と毛先の追従を加える。ソケット・指・揺れはランタイムが上書きする。
- [moves.py](../tools/model/moves.py) で run と strike01 の独立した骨格アクションを作成。支持脚の目標を骨盤空間に移して膝の二関節解を計算。Three.js では元クリップの時間を0〜1に正規化する。走行は前進3.35 mで1周、初段は750 msで1周。前進を焼き込まず、Rapier側の移動を一度だけ適用する。旧歩行、回避と派生段は同じ骨名に割り当てる。外部モーションの移植なし。
- [vesper.py](../tools/model/vesper.py) と [vesper.ts](../assets/enemies/vesper.ts) は18関節・6動作。AIの時間に従い Watch、Bound、Stalk、Pounce、Flinch、Fall に切り替える。被弾、伏せ、死亡は別の状態として検査する。
- 各 GLB を空シーンへ再読込し、Armature と Action を検査。Node 側でスキン、UV、法線、ウェイト属性、LOD別面数、モーフ名、クリップと埋め込み画像を検査。非圧縮の glTF 2.0 で Draco は不要。再出力した2体の GLB は検証用ファイルと SHA-256 が一致した。

## 編集ファイル

[Serena06.blend](../assets/characters/Serena06.blend) ・ [Vesper.blend](../assets/enemies/Vesper.blend) を開くと高詳細を表示する。Outliner から Blueprint_ を再表示するとパックした図を参照できる。必要ならオーバーレイも有効にする。GLBは共通リグに H_ と L_ を両方収録するので、一般のビューアでは片方の接頭辞のメッシュを非表示にする。実際の陰影と武器姿勢は [検証室](../studio.html) の表示が基準。古い VRM、追加パーツ、外部モーション、ゲームの画像を形状の入力に使っていない。

---

以下は v0.5.2 保存版の作業記録。旧 MToon の再生成には 7895cdd のチェックアウトを使う。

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
