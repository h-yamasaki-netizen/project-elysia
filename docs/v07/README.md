# セレナ全身　v0.7

[3D検証室](https://agile-gust-x45qu39.tmp.now/) は日本時間 2026年12月14日 23時47分59秒まで。[実装報告と残課題](IMPLEMENTATION_REPORT.md) ・ [設計指示](../NEXT_TASK_V07.md) ・ [素材台帳](ASSET_LICENSES.md)

|用途|編集用ファイル|配布用ファイル|
|---|---|---|
|マスター|[Blender 原型](../../assets/characters/v07/Serena07-Master.blend)|[GLB](../../assets/characters/v07/Serena07-Master.glb)|
|ゲーム用 LOD|[Blender 原型](../../assets/characters/v07/Serena07-Game.blend)|[GLB](../../assets/characters/v07/Serena07-Game.glb)|

## 見比べ方

- [⑤の重ね合わせ](https://agile-gust-x45qu39.tmp.now/?overlay) を開き、原画の濃さを変える。視点ボタンで正面、30°、45°、側面、背面を切り替える。自由回転時は位置関係の異なる原画をいったん外す。30°と実45°は同じ図との比較。
- [髪と顔](https://agile-gust-x45qu39.tmp.now/?model=Master&view=face&angle=30) では髪を消すと承認済みの頭部と目元を確認できる。表情欄でまばたき、決意、微笑み、開口、左右の視線を確認する。Blenderの「Face Controls」には左右別の制御も残した。
- [構え](https://agile-gust-x45qu39.tmp.now/?pose=guard&angle=30) から走行、回避、攻撃を選択する。再生中にスライダーを動かすとその位置で停止する。髪と腰布の揺れ、双剣を個別に切り替えられる。上部GLBと下部Blenderの保存ボタンは現在選択中の版が対象。
- ドラッグで回転、ピンチ、ホイール、＋と−で拡縮。縦長画面では下部、横長の小画面では右パネルをスクロールして動作を選ぶ。端末性能に合わせて「ゲーム用」を選べる。
- [全身](turn.png) ・ [重ね合わせ](overlay.png) ・ [顔と髪](portrait.png) ・ [衣装と双剣](tailoring.png) ・ [動作](motion.png) ・ [LOD](lod.png) ・ [制作経過](passes.png) ・ [全100枚](three/)

## 期限後の起動

配布ZIPは全展開して `viewer/index.html` を開く。ローカルHTMLを制限するブラウザでは展開先で `python3 -m http.server 4175 --bind 127.0.0.1 --directory viewer` を実行し、[ローカル検証室](http://127.0.0.1:4175/)を開く。

GitHubからは `art/v0.7-serena-fullbody` を取得。以下はリポジトリ直下、Node.js 24で実行。通常のゲーム用 `dist` と検証室は独立している。

```sh
npm ci
node tools/v07/build.mjs
python3 -m http.server 4175 --bind 127.0.0.1 --directory studies/body/dist
```

## 原型の再出力と検査

コミット済み原型とGLBはそのまま開ける。再出力時はBlender 4.3.2、検査にはPython 3、NumPy、Pillow、Playwright対応のChromiumを使用。次の最初の2行はv0.7のファイルを上書きするため、編集済みの場合は別の作業コピーで実行する。顔Cの原本は読み込み専用。再生成時の保存時刻などによりファイル単位のハッシュは変動し得る。

```sh
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/v07/build.py
LOD=1 blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/v07/build.py
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/v07/audit.py
python3 tools/v07/inventory.py
DRAFT=1 node tools/v07/build.mjs
node tools/v07/capture.mjs docs/v07/three
python3 tools/v07/measure.py
node tools/v07/boards.mjs
node tools/v07/build.mjs
node tools/v07/memory.mjs
node tools/v07/verify.mjs
node tools/v07/portable.mjs
node tools/v07/portable-test.mjs
```

キャプチャは検証室と同じモデル、着色とモーションを固定時間で描く。前の稿は `locks`、`first`、`second`、`third` に保存済み。通常の再検査で過去の比較元を更新しない。配信先では `TEST_URL` を末尾スラッシュなしで指定して `node tools/v07/verify.mjs` を実行する。Vercelへ配信するディレクトリは `studies/body/dist` のみ。
