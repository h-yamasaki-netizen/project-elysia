# セレナ v0.7.1　全身と両手の3D検証室

[検証室を開く](https://rapid-ochre-jrj76gc.tmp.now/)　公開期限は **2026年12月15日 0時55分19秒（日本時間）**。Vercelの一時公開先で、ゲームとは別に配信。期限後も下の手順で同じ表示を再現できます。

[改修内容と計測値](IMPLEMENTATION_REPORT.md) ・ [正式設計図と素材台帳](ASSET_LICENSES.md) ・ [指示書](../NEXT_TASK_V071.md)

|版|編集用原型|配布用モデル|
|---|---|---|
|v0.7.1 Master|[Blender](../../assets/characters/v071/Serena071-Master.blend)|[GLB](../../assets/characters/v071/Serena071-Master.glb)|
|v0.7.1 Game|[Blender](../../assets/characters/v071/Serena071-Game.blend)|[GLB](../../assets/characters/v071/Serena071-Game.glb)|
|比較用 v0.7|[Blender](../../assets/characters/v07/Serena07-Master.blend)|[GLB](../../assets/characters/v07/Serena07-Master.glb)|

## 確認する順番

1. [自然立ち](https://rapid-ochre-jrj76gc.tmp.now/?pose=stand)で「旧 v0.7」「マスター」「ゲーム用」を切り替え、首と手首の高さを見比べます。画角・向き・再生位置は共通です。
2. [Tポーズと⑤の重ね合わせ](https://rapid-ochre-jrj76gc.tmp.now/?overlay)で原画の濃さを変えます。斜め図は30°と45°に共通です。ドラッグすると重ね合わせが解除されます。
3. [後ろ髪](https://rapid-ochre-jrj76gc.tmp.now/?view=hair&angle=180&pose=T)・[髪飾りの横顔](https://rapid-ochre-jrj76gc.tmp.now/?view=mount&angle=90&pose=T)・[襟元](https://rapid-ochre-jrj76gc.tmp.now/?view=neck&pose=T)を回して見ます。指でピンチ、ホイール、＋と−で拡大できます。
4. [右手](https://rapid-ochre-jrj76gc.tmp.now/?view=right&pose=guard&angle=45)・[左手](https://rapid-ochre-jrj76gc.tmp.now/?view=left&pose=guard&angle=45)を開くと、手首基準で片方の前腕・手と小道具を抽出します。掌側や甲側から見て、走行、回避、攻撃へ切り替え、再生またはスライダーで位置を確認できます。衣装との関係は「全身」「全景」で見ます。
5. 「比較資料」から[全身](turn.png)・[髪](portrait.png)・[髪飾り](mount.png)・[首](neck.png)・[腕](arms.png)・[両手](hands.png)・[動作](motion.png)・[LOD](lod.png)・[首の候補](passes.png)と原画6点を開けます。

Blender 4.3.2 では Armature の「Serena071」を選び、アクションエディターから Grip、Relax、run、strike01 を選択します。指を伸ばしたTポーズがバインド姿勢です。双剣を持つ状態は Grip で確認してください。顔の表情は「Face Controls」のカスタムプロパティで確認できます。GLBを汎用ソフトで開くと検証室用のシェーダーと揺れは付きません。

## 検証室を起動する

リポジトリ直下で Node.js 24 と npm を使用します。ビルド結果は `studies/fit/dist` に出力されます。

```sh
npm ci
node tools/v071/build.mjs
python3 -m http.server 4175 --bind 127.0.0.1 --directory studies/fit/dist
```

[ローカル検証室](http://127.0.0.1:4175/) にアクセスします。持ち出し用には `node tools/v071/portable.mjs` を実行し、`studies/fit/portable` 一式をコピーしてください。ZIP版もフォルダごと展開して index.html を開けます。端末がローカルHTMLを制限する場合は、展開した場所で上記のサーバーを `--directory .` に変更して起動します。

## 制作・撮影の再現

下の手順ではv0.7.1の出力を上書きします。原型とGLBを閲覧するだけなら再出力は不要です。Blender 4.3.2、Python 3、NumPy、Pillow、Playwright対応Chromium、日本語フォントを使用します。補助コードは従来の `tools/v07` と `tools/model` を読み込みます。

```sh
blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/v071/build.py
LOD=1 blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/v071/build.py
for n in 5 10; do
  NECK=$n LOD=1 blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/v071/build.py
done
blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/v071/audit.py
blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/v071/contacts.py
blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/v071/surfaces.py
python3 tools/v071/inventory.py
node tools/v071/rig.mjs
TRIAL=1 DRAFT=1 node tools/v071/build.mjs
node tools/v071/capture.mjs
MODELS=Five,Ten SHOTS=neck0,neck90 node tools/v071/capture.mjs docs/v071/trials
python3 tools/v071/measure.py
node tools/v071/boards.mjs
node tools/v071/build.mjs
node tools/v071/memory.mjs
node tools/v071/verify.mjs
node tools/v071/portable.mjs
node tools/v071/portable-test.mjs
```

`TRIAL_PATH` は首の比較候補の一時保存先で既定値は `/tmp/b71`。通常のビルドには候補のGLBを入れません。`TEST_URL` に公開先を指定すると verify.mjs は公開版のハッシュと操作を検査します。
