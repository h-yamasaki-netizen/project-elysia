# v0.7.1　セレナの素材台帳

## 設計資料と権利

ユーザー提供のNano Banana 3製・正式設計図をプロジェクトの照合と検証室で使用。原本は[受領時のハッシュ一覧](../v062/references.json)と[Blenderでの再検証](editable.json)を照合しています。全点1536 × 864のWebPで、画像の再生成、原画の変換、外部アセットの購入や追加取得は行っていません。比較パネルでは表示窓を使って一部を拡大しています。元資料の二次利用や再配布の許諾範囲は[受領時の記録](../v062/ASSET_LICENSES.md)を参照してください。

|原本|バイト|参照箇所|
|---|---:|---|
|[① 顔](../references/serena/01_face_turnaround.webp)|148,674|分け目、耳前の髪、星と目線の高さ、顎と襟の間隔|
|[② 頭部](../references/serena/02_head_base.webp)|71,926|頭部Cと首のつながり|
|[③ 髪](../references/serena/03_hair_breakdown.webp)|121,848|前後の層、後ろ髪の量、房と羽根の取り付け|
|[④ 顔の詳細](../references/serena/04_facial_details.webp)|96,126|眉と目の露出、表情の維持|
|[⑤ 全身](../references/serena/05_fullbody.webp)|133,054|Tポーズと四方向の輪郭、肩・袖・手袋・腰|
|[⑥ 衣装](../references/serena/06_costume_parts.webp)|127,298|襟と肩布、装身具、手袋と双剣のデザイン|

## モデル、テクスチャ、モーション

[頭部C](../v063/IMPLEMENTATION_REPORT.md)と[v0.7の原型・自作素材](../v07/ASSET_LICENSES.md)を継承。[今回の制作コード](../../tools/v071/)で曲面、金枠、房、手指、装備の親子関係、首の陰影用UVとアトラス、腕の動作を更新しました。生成テクスチャはファイル内に格納しています。既存の[動作生成コード](../../tools/model/moves.py)と[検証室と共通の再生処理](../../assets/animations/motion.ts)を利用しています。

|モデル|Blender原型のバイト数|GLBのバイト数|
|---|---:|---:|
|[Master](../../assets/characters/v071/Serena071-Master.blend) ・ [GLB](../../assets/characters/v071/Serena071-Master.glb)|8,479,617|15,842,544|
|[Game](../../assets/characters/v071/Serena071-Game.blend) ・ [GLB](../../assets/characters/v071/Serena071-Game.glb)|4,551,133|6,720,988|
|[比較用 v0.7 Master](../../assets/characters/v07/Serena07-Master.blend) ・ [GLB](../../assets/characters/v07/Serena07-Master.glb)|8,438,700|15,512,628|

[GLBのSHA-256と構成](assets.json) ・ [BlenderのSHA-256と表情検査](editable.json) ・ [既存ライブラリの表示事項](../../public/THIRD_PARTY_NOTICES.txt)。今回はThree.js、Vite、Playwrightを引き続き使用し、ゲームの依存関係は変更していません。
