# v0.6.2 の素材と取扱い

## 正式な設計資料

ユーザーが提供した Nano Banana 3 制作の `serena_references.zip`（699,646 bytes）。このプロジェクトでの原画保存、GitHubへのコミット、顔の検証と比較の目的で使用。外部由来のゲーム素材を追加していない。原画についてフリー素材としての再利用許諾、商用利用条件、権利の独占性は確認していない。

全点 1,536 × 864、WebP。ZIP内の名前とファイル内容を維持。[各ファイルとZIPのSHA-256](references.json) ・ [PythonとBlenderの照合結果](decoding.txt)

|図|原ファイル|bytes|指示書との対応|今回の使用箇所|
|---|---|---:|---|---|
|①|[01_face_turnaround.webp](../references/serena/01_face_turnaround.webp)|148,674|IMG_9029.webp|完成時の正面の目尻・眉・口元の印象|
|②|[02_head_base.webp](../references/serena/02_head_base.webp)|71,926|IMG_9030.webp|正投影との比較、重ね合わせ、原寸採寸|
|③|[03_hair_breakdown.webp](../references/serena/03_hair_breakdown.webp)|121,848|IMG_9031.webp|保存と読込確認のみ|
|④|[04_facial_details.webp](../references/serena/04_facial_details.webp)|96,126|IMG_9032.webp|虹彩の構造、まつ毛の太さ、眉、閉眼、口角を目視で照合|
|⑤|[05_fullbody.webp](../references/serena/05_fullbody.webp)|133,054|IMG_9033.webp|保存と読込確認のみ|
|⑥|[06_costume_parts.webp](../references/serena/06_costume_parts.webp)|127,298|IMG_9034.webp|保存と読込確認のみ|

検証室の原画表示には①②④の同じバイト列を使用。比較用PNGはWebページ上で原寸の該当領域を3Dの描画と並べた別資料。WebPを加工した代替原画や新規デザイン画は作成していない。原画をテクスチャやモデルに埋め込んでいない。

## 原型、GLB、検証室

[前版の素材台帳](../v061/ASSET_LICENSES.md) の独自頭部、手続き生成した材質、表情キーを使用。原画の採寸結果に合わせて本プロジェクト内で頂点を調整し、肌と虹彩を手続き的に更新。新しい外部モデル、VRM、外部生成API、有償素材は使用していない。

|頭部|.blend の bytes|.glb の bytes|用途|
|---|---:|---:|---|
|[v0.6.1](../../assets/characters/v061/)|2,233,189|5,628,696|変更前の比較元|
|[A](../../assets/characters/v062/Serena-A.blend)|2,360,360|5,625,244|設計図の正面と側面を優先した原型|
|[B](../../assets/characters/v062/Serena-B.blend)|2,362,426|5,625,240|眼窩の後退を弱めた原型|

各版とも4枚の画像データはGLB内に格納。[全6ファイルのチェックサム](measurements.json)。検証室は既存のThree.js（MIT）、Vite、Playwrightと自作コードを使用。[配布時のライセンス表記](../../public/THIRD_PARTY_NOTICES.txt)を同梱。図版はBlender、Chromiumでの自作モデル描画と上記提供物を用いた検証資料。
