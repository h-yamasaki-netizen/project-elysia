# v0.7.4　セレナの造形と動作

[新版の入力素材・用途・検証に使ったツール](v074/ASSET_LICENSES.md) ・ [GLBのサイズとハッシュ](v074/assets.json)

---

# v0.7.1　セレナの全身と握り

[原画の出典・ファイルサイズ・利用範囲](v071/ASSET_LICENSES.md)。v0.7の自作素材と承認顔Cを基に、両版のモデルを別ファイルで制作しました。

---

# v0.7　セレナの全身

[原画6点の用途・原型とGLBの容量・配布条件](v07/ASSET_LICENSES.md)。承認済みの頭部Cと既存の動作を使い、髪と装飾、人体、衣装、双剣、リグとUVアトラスを本プロジェクトで制作。マスターとゲーム用の原型・GLBはそれぞれ別ファイル。

---

# v0.6.3　セレナの顔

旧Aを原型にプロジェクト内で制作した [Serena-C.blend](../assets/characters/v063/Serena-C.blend)（2,443,615 bytes）と [Serena-C.glb](../assets/characters/v063/Serena-C.glb)（5,626,412 bytes）。用途は頭部検証。旧版と同じ条件で扱う。ユーザー提供の[①②④](v062/ASSET_LICENSES.md)は設計の参照・比較用。新しい外部3D素材や生成画像はない。[全版のSHA-256](v063/audit.json) ・ [制作方法](v063/IMPLEMENTATION_REPORT.md)

---

# 素材台帳 v0.6.2　セレナの顔

ユーザー提供のNano Banana 3の正式な[設計資料6点](references/serena/)を原ファイル名のまま保存。①②④を顔の比較検証に使用。v0.6.1の原型を基に、頭部A、Bを別ファイルに保存。[利用範囲と容量](v062/ASSET_LICENSES.md) ・ [原画のハッシュ](v062/references.json)。

---

# 素材台帳 v0.6.1　Phase A

[セレナの髪なし頭部、4枚の内蔵テクスチャ、採寸データと比較用の既存資産](v061/ASSET_LICENSES.md)。新規の原型とGLBはゲームには組み込んでいない。

---

# 素材台帳 v0.6

## 今回新たに制作した資産

モデル、リグ、モーション、UVアトラスは本プロジェクト用の独自制作。既存VRMのメッシュやテクスチャを再利用していない。画像4点はユーザー提供の制作工程・本作セレナの目標画を参考に、Imagegen で設計用に生成。画像の取扱いは [OpenAI利用規約](https://openai.com/policies/terms-of-use/) の出力に関する条項に従う。独自制作分・生成画像について第三者へのCC0許諾や独占性は表明しない。元のX投稿や他作品の画像は同梱していない。ゲームのサーフェスには Blender のスクリプトで生成したテクスチャを使用。比較画像と動画はプロジェクトの描画と設計図から作成した。

|ファイル|バイト|用途|
|---|---:|---|
|[assets/characters/Serena06.blend](../assets/characters/Serena06.blend)|7,573,960|セレナの新原型、設計画像3枚を内包|
|[assets/characters/Serena06.glb](../assets/characters/Serena06.glb)|4,443,332|セレナ、59関節、2 LOD、4表情、2動作|
|[assets/enemies/Vesper.blend](../assets/enemies/Vesper.blend)|2,068,704|魔晶獣の新原型、設計画像1枚を内包|
|[assets/enemies/Vesper.glb](../assets/enemies/Vesper.glb)|1,743,272|四足の魔晶獣、18関節、2 LOD、6動作|
|[assets/enemies/vesper.ts](../assets/enemies/vesper.ts)|4,019|魔晶獣の描画とアクション切替|
|[tools/model/forge.py](../tools/model/forge.py)|14,638|共通の曲面、UV・テクスチャ、骨格・編集ファイル出力|
|[tools/model/serena.py](../tools/model/serena.py)|28,170|専用メッシュ、顔のモーフ、装具、毛束|
|[tools/model/moves.py](../tools/model/moves.py)|6,519|走行と初段のBlender用キー生成|
|[tools/model/vesper.py](../tools/model/vesper.py)|12,840|四足歩行、結晶、AI対応の動作生成|
|[docs/v06/design/serena.png](../docs/v06/design/serena.png)|1,778,672|Imagegen　セレナの四方向図|
|[docs/v06/design/head.png](../docs/v06/design/head.png)|2,270,124|Imagegen　頭部・表情パーツ|
|[docs/v06/design/parts.png](../docs/v06/design/parts.png)|1,869,376|Imagegen　衣装と装飾の分解図|
|[docs/v06/design/beast.png](../docs/v06/design/beast.png)|1,599,917|Imagegen　魔晶獣の多方向図|

[Blender再生成手順](ASSET_PIPELINE.md) ・ [GLBのSHA-256と内訳](v06/assets.json)。Blender 4.3.2 は制作ツールとして使用し、実行ファイルは配布しない。外部3D生成API、他者のリグ、購入素材、外部モーションを新規導入していない。製品ビルドには両GLBと比較用画像が入り、.blend と旧VRMは入らない。

旧版の再現用に Serena.vrm、sculpt.ts、locks.ts、astral.ts、regalia.ts、three-vrm の依存と旧比較画像を保全した。以下の人体モデルに関する記述は v0.5.2 までが対象。

## 旧版専用の人体モデルと許諾記録

[VRM1_Constraint_Twist_Sample.vrm](https://github.com/pixiv/three-vrm/blob/dev/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm) v1.0.1、(c) 2022 pixiv Inc.、取得時 10,776,032 bytes。取得した原本の SHA-256 は 12c2b97e95e700783a6a550dc0eee2d7880aeedccef9ae67bc4c5a2f0f2631a2。

[VRM Public License 1.0](https://vrm.dev/licenses/1.0/) およびファイル内の VRMC_vrm.meta を確認。avatarPermission は everyone、commercialUsage は corporation、allowRedistribution は true、modification は allowModificationRedistribution、creditNotation は unnecessary。反社会・ヘイト用途は禁止。ライブラリ自体の MIT とモデルの利用条件は区別する。

加工は node tools/prepare.mjs /path/to/VRM1_Constraint_Twist_Sample.vrm で再現できる。ハッシュと許諾を確認し、未使用の法線画像とサムネイルのデータを除去し、名称を変更してライセンスを保持する。Blender 4.3.2 を確認したが、VRM の表情バインド、捻り制約、スプリングボーンを維持するため直接バイナリを再構成した。ランタイムで髪・目・衣装のシェーダーと追加パーツを適用するため、VRM 単体のビューア表示はゲーム内の完成衣装とは異なる。

## リポジトリに保管した資産

下記のコード生成素材は本プロジェクトの独自制作。サイズは同梱ファイルのバイト数で、実行時のメモリ使用量とは異なる。ユーザー提供の参考画像はデザインの評価に限って使用した。

|パス|bytes|内容|
|---|---:|---|
|assets/animations/steps.ts|17,048|手付けの初段・連撃・交差斬撃・必殺・歩行・走行・回避のカーブと二関節IK|
|assets/environment/grove.ts|7,209|枝葉と藤・花・草の配置、風、品質別の密度制御|
|assets/environment/contact.ts|2,826|地形の傾きに追従する足元と敵の影|
|assets/textures/wisteria.webp|897,540|本作用にimagegenで生成した透明な植生アトラス。第三者の参照入力なし|
|assets/vfx/arts.ts|10,246|交差する光刃、星図、光柱、衝撃波、粒子の専用シェーダー|
|assets/characters/sculpt.ts|3,191|正規化前の形状補正|
|assets/characters/locks.ts|9,607|前髪と横髪のメッシュ|
|assets/textures/astral.ts|4,817|衣装用の模様と生地|
|assets/textures/aurora.webp|653,146|本作向けimagegen生成。透過4領域。第三者素材の参照入力なし|
|assets/vfx/aurora.ts|9,323|専用曲面、時刻履歴と接触粒子プール|
|assets/animations/motion.ts|10,026|GLBの独立アクションと旧クリップを同じ骨格へ接続|
|assets/audio/synthesis.ts|1,556|効果音の PCM 合成|
|assets/characters/Serena.vrm|6,573,100|pixiv 提供の素体、表情、瞳等の埋め込みテクスチャ。上記 VRM 許諾|
|assets/enemies/guardian.ts|7,402|通常敵Bとボスの外殻・羽根、予兆の共有処理|
|assets/environment/valley.ts|22,905|地形、橋、樹木、花、遺跡、水面|
|assets/textures/detail.ts|832|地表用タイルテクスチャ生成|
|assets/vfx/effects.ts|9,073|軌跡、残像、魔法陣、光柱、火花|
|assets/weapons/regalia.ts|16,165|双剣、スカート、髪飾り、リボン|
|public/star.gltf|1,152|敵の星紋。gem.mjs から生成|
|src/hero.ts|8,184|人物用シェーダー、GLB 制御、顔アイコン|
|src/render.ts|7,182|空と雲、環境光、画面効果|
|src/main.tsx|12,552|ゲーム内地図と技アイコンの SVG、HUD|

[制作工程・選択移植元・候補ごとの権利](ASSET_PIPELINE.md)。独自制作分は本プロジェクトの成果物として同梱。生成した2枚のアトラスは [OpenAI利用規約](https://openai.com/policies/terms-of-use/) の出力に関する条項に従う。独占性や独自のCC0許諾は主張しない。BREAKとSteamの素材・コードは同梱していない。

## ライブラリ

- Three.js、@pixiv/three-vrm 3.6.1 とその関連モジュール、React、React DOM、scheduler、Howler.js は MIT、Rapier は Apache-2.0。
- 一般 UI アイコンは [Lucide](https://lucide.dev/) の lucide-react を利用。ISC、Feather 由来部分は MIT。OS フォントの再配布なし。
- npm の依存バージョンは package-lock.json に固定。ライセンス本文は [THIRD_PARTY_NOTICES.txt](../public/THIRD_PARTY_NOTICES.txt) に収録。外部3D生成サービスや有料契約は利用していない。

## セレナ v0.8.0　SVG改修

[原画の用途と来歴](v080/ASSET_LICENSES.md) は初版を継承。提供された15枚を参照し、07・15の顔、03・11の髪と飾りに対応する曲線を本プロジェクト用に作成した。[SVG・JSON・Blender・GLB](../assets/characters/v080/svg/) のうち、配信用はGLBとブラウザで使用する曲線。原画07の表示ガイドと09由来の虹彩・頬は初版の変換結果を再利用した。ZIP、原画一式、編集用Blenderファイルは比較室の配信物に含めない。原画の権利は提供元の条件に従う。

追加の制作ツールは [Inkscape](https://inkscape.org/)（GPL）と [svgelements 1.9.6](https://pypi.org/project/svgelements/1.9.6/)（MIT）。前者は編集と再保存、後者は輪郭曲線の解析に使い、いずれもブラウザには同梱しない。モデルの容量と識別値は [GLB](v080/svg/assets.json) と [Blender](v080/svg/blender.json) を参照。外部のモデル素材、生成サービス、公式プラグインのアセットは追加していない。

## セレナ v0.8.1

- [v0.8.0の素材記録](v080/ASSET_LICENSES.md) に従い、提供された正式設計資料15枚を本作の比較に使用。原画・ZIPの再配布や新デザインの生成は行わない。検証室の原画07の縮小表示、比較図、09由来の虹彩と頬は従来の制作目的の範囲で使用。
- [新版](../assets/characters/v081/) は既存のセレナv0.7.1 Master、制作コード、SVGとJSONに基づく自作の追加形状・質感・制御データ。GLBのテクスチャ名、バイト、解像度、SHA-256は [Master](v081/Master.json) と [Game](v081/Game.json) に収録。Blenderファイルは [再読込記録](v081/blender.json) を参照。外部ゲームのキャラクター、テクスチャ、動画素材を使用していない。
- 参考動画はユーザー添付の manaimovie-2132791365281120381-video-1280x720.mp4。工程の目視分析に使用。動画、音声、静止画はリポジトリ・配信・ZIPに含めない。
- 造形・出力にBlender 4.3.2（GPL）、検査にKhronos glTF Validator（Apache-2.0）、PNG処理にpngjs（MIT）、軽量化にmeshoptimizer 1.1.1（MIT）を使用。検証室はThree.js（MIT）、同梱版fflate（MIT）を使用。FFmpegとlibx264は生成用ツールで、実行ファイルは配布物に含めない。ライブラリのライセンスによってセレナ原画に別途の利用権が付与されることはない。
