# セレナ全身 v0.7　素材台帳

## ユーザー提供の原画

本プロジェクトの設計、採寸、比較、検証室での表示に使用。[正式なWebP 6点の容量と利用範囲](../v062/ASSET_LICENSES.md) ・ [納入時のSHA-256](../v062/references.json) ・ [今回のBlenderでの照合](editable.json)。全点1,536 × 864。原画の再生成、再エンコード、ゲームテクスチャへの流用は行っていない。比較図はブラウザ上で表示範囲と縮尺を指定して撮影した資料。第三者の再利用、商用権利や独占性についての追加許諾は確認していない。

|資料|反映箇所|
|---|---|
|[① 顔](../references/serena/01_face_turnaround.webp)|前髪と目元、髪飾りの高さ、耳前の流れ|
|[② 頭部](../references/serena/02_head_base.webp)|承認した頭部Cの位置と首のつながり|
|[③ 髪](../references/serena/03_hair_breakdown.webp)|前後の層、曲率と捻り、羽と房、色見本|
|[④ 顔詳細](../references/serena/04_facial_details.webp)|瞳とまつ毛の見え方、閉眼と表情の確認|
|[⑤ 全身](../references/serena/05_fullbody.webp)|関節・身長、毛先と裾の位置、4方向の基準|
|[⑥ 衣装](../references/serena/06_costume_parts.webp)|ケープ、装身具、衣装の層、手袋、ブーツ、双剣|

## 自作のメッシュ、テクスチャ、アニメーション

[承認頭部C](../v063/IMPLEMENTATION_REPORT.md)は本プロジェクトで制作した原型を両版に継承。髪・体・衣装・双剣は [Blender用の制作コード](../../tools/v07/) で新規に曲面を生成した。髪と衣装のUVアトラスを各版に1枚、頭部の画像を4枚内蔵。原型には実行時のThree.jsシェーダーは含まれない。骨名と走行・初段のデータは既存の [v0.6](../v06/README.md) と [プロジェクト内の生成処理](../../tools/model/moves.py) を使用。新規の外部VRM、ゲーム素材、有償素材、外部AIサービスは使っていない。利用条件は本プロジェクトの元データに従う。

|用途|.blend のバイト数|.glb のバイト数|
|---|---:|---:|
|[マスター](../../assets/characters/v07/Serena07-Master.blend) ・ [配布GLB](../../assets/characters/v07/Serena07-Master.glb)|8,438,700|15,512,628|
|[ゲーム用LOD](../../assets/characters/v07/Serena07-Game.blend) ・ [配布GLB](../../assets/characters/v07/Serena07-Game.glb)|4,499,786|6,531,472|
|[比較用 v0.6](../../assets/characters/Serena06.blend) ・ [旧GLB](../../assets/characters/Serena06.glb)|7,573,960|4,443,332|

[GLBのSHA-256、材質、画像と骨格](assets.json) ・ [編集原型のSHA-256、表情とウェイト](editable.json) ・ [配信バイト列](published.json)。検証室は既存のThree.js、Vite、Playwrightを使用。再配布時は[ライセンス表記](../../public/THIRD_PARTY_NOTICES.txt)を同梱。
