# 素材台帳 v0.4

## 人体モデル

[VRM1_Constraint_Twist_Sample.vrm](https://github.com/pixiv/three-vrm/blob/dev/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm) v1.0.1、(c) 2022 pixiv Inc.、取得時 10,776,032 bytes。取得した原本の SHA-256 は 12c2b97e95e700783a6a550dc0eee2d7880aeedccef9ae67bc4c5a2f0f2631a2。

[VRM Public License 1.0](https://vrm.dev/licenses/1.0/) およびファイル内の VRMC_vrm.meta を確認。avatarPermission は everyone、commercialUsage は corporation、allowRedistribution は true、modification は allowModificationRedistribution、creditNotation は unnecessary。反社会・ヘイト用途は禁止。ライブラリ自体の MIT とモデルの利用条件は区別する。

加工は node tools/prepare.mjs /path/to/VRM1_Constraint_Twist_Sample.vrm で再現できる。ハッシュと許諾を確認し、未使用の法線画像とサムネイルのデータを除去し、名称を変更してライセンスを保持する。Blender 4.3.2 を確認したが、VRM の表情バインド、捻り制約、スプリングボーンを維持するため直接バイナリを再構成した。ランタイムで髪・目・衣装のシェーダーと追加パーツを適用するため、VRM 単体のビューア表示はゲーム内の完成衣装とは異なる。

## 同梱資産

下記のコード生成素材は本プロジェクトの独自制作。サイズは同梱ファイルのバイト数で、実行時のメモリ使用量とは異なる。ユーザー提供の参考画像はデザインの評価に限って使用した。

|パス|bytes|内容|
|---|---:|---|
|assets/animations/motion.ts|7,888|正規化ボーン用のモーション生成|
|assets/audio/synthesis.ts|1,253|効果音の PCM 合成|
|assets/characters/Serena.vrm|6,573,100|pixiv 提供の素体、表情、瞳等の埋め込みテクスチャ。上記 VRM 許諾|
|assets/enemies/guardian.ts|6,600|敵の外殻・羽根・予兆|
|assets/environment/valley.ts|17,692|地形、橋、樹木、花、遺跡、水面|
|assets/textures/detail.ts|832|地表用タイルテクスチャ生成|
|assets/vfx/effects.ts|9,546|軌跡、残像、魔法陣、光柱、火花|
|assets/weapons/regalia.ts|16,004|双剣、スカート、髪飾り、リボン|
|public/star.gltf|1,152|敵の星紋。gem.mjs から生成|
|src/hero.ts|9,670|人物用シェーダー、VRM 制御、顔アイコン|
|src/render.ts|5,245|空と雲、環境光、画面効果|
|src/main.tsx|11,261|ゲーム内地図と技アイコンの SVG、HUD|
|assets/characters/sculpt.ts|3,191|VRMの顔、袖、胴、表情差分をバインド空間で加工|
|assets/characters/locks.ts|9,607|追加の立体毛束、縁・光沢・揺れのGLSL|
|assets/animations/steps.ts|6,140|脚の二関節解、重心、回避、通常初段の姿勢|
|assets/textures/astral.ts|4,817|肩布と腰の星図の独自テクスチャ生成|
|studio.html|4,409|検証室の天球儀と操作アイコンの自作SVG|
|src/studio.ts|8,510|検証室の照明、カメラ、床影・再生制御|

## ライブラリ

- Three.js、@pixiv/three-vrm 3.6.1 とその関連モジュール、React、React DOM、scheduler、Howler.js は MIT、Rapier は Apache-2.0。
- 一般 UI アイコンは [Lucide](https://lucide.dev/) の lucide-react を利用。ISC、Feather 由来部分は MIT。OS フォントの再配布なし。
- npm の依存バージョンは package-lock.json に固定。ライセンス本文は [THIRD_PARTY_NOTICES.txt](../public/THIRD_PARTY_NOTICES.txt) に収録。外部3D生成サービスや有料契約は利用していない。

## v0.4 の由来と配信用ファイル

- 実体は同じ素体ファイル。SHA-256 は 5d2ea0cf8133838d4aadb3421d7bafab0fee4a494e7978d52aa1fde64fc08f3f。ランタイムの頂点変更・スキンウェイト再配分・モーフ補正・追加メッシュと組み合わせて使用する。VRM単体の再配布条件を変更していない。ゲームと検証室に既存ゲームの抽出素材、未確認のHubモデル、外部モーションは含まれない。
- docs/concepts はこの会話で imagegen を使って生成したオリジナルの目標画。自作の設計文と先に生成した本作用デザインを参照。OpenAIの出力利用条件の範囲で本プロジェクトの比較・検討に使用。第三者の資料は視覚分析用に限り、データ自体は収録しない。
- docs/quality の画像は上記オリジナルゲームの実行画面およびその比較表。旧版の公開画面とローカル検証を区別した。配信用の public/review は同じ画像のWebP圧縮版。外部参考画像は比較ページで選択時だけ出典サイトの画像を直接読み込む。無断再配布不可。画像ごとの出典と条件は [出典台帳](references/SOURCES.md) を参照。
- 追加のランタイム依存はない。Three.js付属の BufferGeometryUtils は MIT。FFmpeg はドキュメントの配信画像をエンコードする開発環境のツールで、バイナリは同梱しない。

|目標画|bytes|用途|
|---|---:|---|
|docs/concepts/01-first.png|2,020,258|三面図|
|docs/concepts/02-face.png|2,405,850|表情|
|docs/concepts/03-kit.png|2,630,415|衣装と双剣|
|docs/concepts/04-valley.png|3,375,538|風景|
|docs/concepts/05-08-scenes.png|3,442,881|探索・通常攻撃・スキル・必殺技|

[配信用画像の全ファイル、サイズ、SHA-256、用途](review-assets.md)
