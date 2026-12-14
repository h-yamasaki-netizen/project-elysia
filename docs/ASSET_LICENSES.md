# 素材台帳 v0.5.2

## 人体モデル

[VRM1_Constraint_Twist_Sample.vrm](https://github.com/pixiv/three-vrm/blob/dev/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm) v1.0.1、(c) 2022 pixiv Inc.、取得時 10,776,032 bytes。取得した原本の SHA-256 は 12c2b97e95e700783a6a550dc0eee2d7880aeedccef9ae67bc4c5a2f0f2631a2。

[VRM Public License 1.0](https://vrm.dev/licenses/1.0/) およびファイル内の VRMC_vrm.meta を確認。avatarPermission は everyone、commercialUsage は corporation、allowRedistribution は true、modification は allowModificationRedistribution、creditNotation は unnecessary。反社会・ヘイト用途は禁止。ライブラリ自体の MIT とモデルの利用条件は区別する。

加工は node tools/prepare.mjs /path/to/VRM1_Constraint_Twist_Sample.vrm で再現できる。ハッシュと許諾を確認し、未使用の法線画像とサムネイルのデータを除去し、名称を変更してライセンスを保持する。Blender 4.3.2 を確認したが、VRM の表情バインド、捻り制約、スプリングボーンを維持するため直接バイナリを再構成した。ランタイムで髪・目・衣装のシェーダーと追加パーツを適用するため、VRM 単体のビューア表示はゲーム内の完成衣装とは異なる。

## 同梱資産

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
|assets/vfx/aurora.ts|9,320|専用曲面、時刻履歴と接触粒子プール|
|assets/animations/motion.ts|8,656|正規化ボーン用のモーション生成|
|assets/audio/synthesis.ts|1,556|効果音の PCM 合成|
|assets/characters/Serena.vrm|6,573,100|pixiv 提供の素体、表情、瞳等の埋め込みテクスチャ。上記 VRM 許諾|
|assets/enemies/guardian.ts|6,925|敵の外殻・羽根・予兆|
|assets/environment/valley.ts|22,325|地形、橋、樹木、花、遺跡、水面|
|assets/textures/detail.ts|832|地表用タイルテクスチャ生成|
|assets/vfx/effects.ts|9,065|軌跡、残像、魔法陣、光柱、火花|
|assets/weapons/regalia.ts|16,165|双剣、スカート、髪飾り、リボン|
|public/star.gltf|1,152|敵の星紋。gem.mjs から生成|
|src/hero.ts|9,998|人物用シェーダー、VRM 制御、顔アイコン|
|src/render.ts|6,739|空と雲、環境光、画面効果|
|src/main.tsx|11,632|ゲーム内地図と技アイコンの SVG、HUD|

[制作工程・選択移植元・候補ごとの権利](ASSET_PIPELINE.md)。独自制作分は本プロジェクトの成果物として同梱。生成した2枚のアトラスは [OpenAI利用規約](https://openai.com/policies/terms-of-use/) の出力に関する条項に従う。独占性や独自のCC0許諾は主張しない。BREAKとSteamの素材・コードは同梱していない。

## ライブラリ

- Three.js、@pixiv/three-vrm 3.6.1 とその関連モジュール、React、React DOM、scheduler、Howler.js は MIT、Rapier は Apache-2.0。
- 一般 UI アイコンは [Lucide](https://lucide.dev/) の lucide-react を利用。ISC、Feather 由来部分は MIT。OS フォントの再配布なし。
- npm の依存バージョンは package-lock.json に固定。ライセンス本文は [THIRD_PARTY_NOTICES.txt](../public/THIRD_PARTY_NOTICES.txt) に収録。外部3D生成サービスや有料契約は利用していない。
