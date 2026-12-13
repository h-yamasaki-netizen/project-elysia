# 出典台帳　2026-12-13 UTC

映像、掲載画像、コード、入口のHTMLだけを取得できたものを区別した。保存・再利用を許諾された第三者画像は今回ないため、直接リンクと観察記録のみを残す。閲覧した元画像はゲームにも検証室にも組み込んでいない。自作目標画は [concepts](../design.md)、検証キャプチャは [quality](../QUALITY_REPORT.md) を参照。

## 画像の記録

各ページに出典の画像URL、目視内容、旧版との差、採用方針、必要素材、制約を記載した。

[キャラクター](characters/README.md) ／ [フィールド](environment/README.md) ／ [モーション](motions/README.md) ／ [戦闘効果](vfx/README.md) ／ [必殺技](cinematics/README.md) ／ [画面構成](ui/README.md)

|出典と記号|確認範囲、判断|
|---|---|
|[Steam 4113810](https://store.steampowered.com/app/4113810)|HTTP 200 の内容が Site Error。ストア本文と画像は未確認。以下のコミュニティを利用。|
|[Steam コミュニティ A](https://steamcommunity.com/app/3681810/screenshots/)・[B](https://steamcommunity.com/app/4113810/screenshots/)|掲載画像を取得し目視。投稿ごとに撮影条件と品質が異なる。静止画の形と色に限定。|
|[SteamDB DB](https://steamdb.info/app/3681810/screenshots/)・[鳴潮 W](https://steamdb.info/app/3513350/screenshots/)|リンク先の Steam CDN 配信静止画を確認。個別の指定動画のフレームとは認定しない。|
|[HoYoLAB 7112865](https://www.hoyolab.com/article/7112865)・[5926999](https://www.hoyolab.com/article/5926999)|公開投稿データから画像を各3枚確認。夜の草と青い山、昼の風車と屋根。設定や撮影時刻は不明。|
|[VRoid Studio](https://vroid.com/studio)・[VRoid Hub](https://hub.vroid.com/)|Studio の顔・衣装の編集画像を確認。Hub は掲載ページのみ。作品ごとの改変、再配布許諾を確定できないモデルは取得しなかった。|
|[RealtimeVFX](https://realtimevfx.com/)・[Ice Dash Project](https://realtimevfx.com/t/ice-dash-project/32400)|掲載 GIF の複数フレームを確認。素材とコードは流用しない。|
|[崩壊スターレイル公式](https://hsr.hoyoverse.com/en-us/)|og:image の実画像を目視。告知用の構図として参考にした。ゲーム内のレンダリングとは区別。|

## 映像と代替資料

|出典|見られたもの・目的|差と方法・必要素材・制約|
|---|---|---|
|[指定X](https://x.com/eternallink3d/status/2131878045426548948)|元動画は403。提供静止画の①銀髪と金の目の寄り、②地上の放射状の光柱、③青緑の草原と戦闘HUDを確認。|旧版は目と眉の間に空きがあり、毛先の重なりが少ない。追加曲面と虹彩シェーダーで対応。戦闘・UIは比較のみ。|
|[ツインストライカー](https://www.youtube.com/watch?v=dIVbgw0kNKk)|本編・サムネイル未取得。DB5・6とA6で構えと色の対比を確認。|重心とリーチは自作の初段のキーで調整。攻撃速度・連携を精密に見るには時間軸のある映像が必要。|
|[公式チャンネル](https://www.youtube.com/@BPSR_Official)|接続不可。DB1・4・5の岩、草、空の明度で代替。|遠景の密度差は次段階。マップの遷移や風には動画が必要。|
|[カルテジア戦闘紹介](https://www.youtube.com/watch?v=P9dUQPIEdFs)|本編・サムネイル未取得。W5・6・7で接写・空中の輪郭・斬撃の形を比較。|専用の武器軌跡、入出カメラの速度、空中戦の検討は動画入手後。|
|[Hsin戦闘紹介](https://www.youtube.com/watch?v=CXiEM43zR6M)|本編・サムネイル未取得。W4・8で粒子の方位を比較。|予備動作と残光の間隔は未測定。連続フレームまたは動画が必要。|
|ref.jpg、grid.jpg|未添付で確認不能。v0.3 は返信本文を受領。|受領時は本資料より先に構図、色、プロポーションを照合し再採点する。|

## 技術資料・調達候補

|資料|確認した範囲|差、方針、必要なものと制限|
|---|---|---|
|[pixiv/three-vrm](https://github.com/pixiv/three-vrm)・[サンプル一覧](https://github.com/pixiv/three-vrm/blob/dev/packages/three-vrm/examples/index.html)・[animation例](https://github.com/pixiv/three-vrm/blob/dev/packages/three-vrm/examples/animations.html)|READMEとHTMLソース。正規化した腕の quaternion track、blink の数値トラック、不要頂点除去を確認。|既存3.6.1を継続。正規化リグで直接キーを作成。別骨格のリターゲットは不要。VRM許諾は別途台帳参照。|
|[AnimeVRM.engine](https://github.com/uemegu/AnimeVRM.engine)・[公開版](https://uemegu.github.io/AnimeVRM.engine/)|README、[FaceSdf](https://github.com/uemegu/AnimeVRM.engine/blob/main/src/shader/FaceSdf.ts)、[BangFade](https://github.com/uemegu/AnimeVRM.engine/blob/main/src/shader/BangFade.ts)、[AccentRim](https://github.com/uemegu/AnimeVRM.engine/blob/main/src/shader/AccentRim.ts)を調査。顔陰影、前髪と縁の分離。デモはHTMLまで。|顔用のSDFテクスチャがないため位置マスクと毛束UVを独自実装。main/LICENSE が404で、ライセンスを確定できずソースの転用と依存追加を避けた。|
|[Three.js skinning morph](https://threejs.org/examples/webgl_animation_skinning_morph)・[アニメ一覧](https://threejs.org/examples/?q=animat)・[全例](https://threejs.org/examples/)|HTMLとfiles.json、fadeToAction と表情の独立調整を確認。|AnimationMixer を維持。ゲームで遷移をブレンドし、比較用は同位相に直行。別の配布モデルは導入せず。|
|[Mixamo](https://www.mixamo.com/)|JSの入り口まで。クリップ・個別利用条件は未確認。|再配布できるクリップの確認が必要。今回は正規化骨格に直接オリジナルキーを作成。|
|[Shadertoy](https://www.shadertoy.com/)|403。作品・実装は未確認。|シェーダーを独自に記述。後続の専用ノイズは未導入。|
|[Poly Haven](https://polyhaven.com/)・[ambientCG](https://ambientcg.com/)|公開ページとCC0表記を確認。特定のファイルは未評価。|実写由来の素材は階調・圧縮を合わせる必要がある。今回は自作の刺繍テクスチャのみ。|
|[Meshy](https://www.meshy.ai/)・[Tripo](https://www.tripo3d.ai/)|公開紹介ページのみ。契約、生成、API利用なし。|骨・モーフ・ライセンス・価格を事前に確認できるまで調達しない。今回は既存の許諾済み素体。|
|[Blender](https://www.blender.org/)|サイトは403。ローカルは4.3.2。|VRM入出力による制約や表情差分の変化を避け、Three.js上でバインド空間を直接加工した。|

## 作業ツール

[OpenAI公式 skills](https://github.com/openai/skills) を調査。develop-web-game は現行の一覧にないため [履歴上の公開版](https://github.com/openai/skills/tree/30444aed500c00c85294d12074f6e3ee794f808a/skills/.curated/develop-web-game) の手順とスクリプトを参照・実行。Playwright の解決先と Chromium パスを環境に合わせた。テスト用の固定時間制御と状態JSONは検証室にも実装。imagegen は組み込み機能で目標画を生成。Playwright は既存の npm 依存と Chromium で使用。追加の有料サービスは利用していない。
