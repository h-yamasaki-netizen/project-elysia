# セレナ 0.7.4 ｜比較室

**[スマホ・PCで3D比較室を開く](https://agile-maroon-knx4bf7.tmp.now/)**

Vercelの一時URL。期限後も下記の画像、動画、モデルと再現手順はこのブランチに残る。原案と並べるには「新版」で「原案と並べる」をオンにする。動作は「動作」→「再生」。

![原案と新版の横画面](landscape.jpg)

[実装報告](IMPLEMENTATION_REPORT.md)　·　[素材台帳](ASSET_LICENSES.md)　·　[指示書](../NEXT_TASK_V074.md)

## 比較資料

|項目|ファイル|
|---|---|
|原案と両旧版・新版|[顔](face.jpg)・[左右31° / 45°](angles.jpg)・[髪なし](head.jpg)・[頭部輪郭](outline.jpg)|
|背中と横顔|[髪の幅・抜け](hair.jpg)・[③と後ろ髪](cascade.jpg)・[無彩色](clay.jpg)|
|体形と表情|[全身](full.jpg)・[④⑥の目、口、肩](parts.jpg)・[表情](expression.jpg)|
|動き|[20コマ](poses.jpg)・[入力と接地の記録](motion.json)|
|タッチ表示|[縦](mobile.jpg)・[横](landscape.jpg)・[動作](touch.jpg)・[PC](desktop.jpg)|
|現行ゲームのSerena06|[走行](game-run.jpg)・[回避](game-dodge.jpg)・[初段](game-strike.jpg)|

## 映像

上がB、下が新版。ゲーム版メッシュ、固定カメラ、床グリッド付き。WebGLの描画と動作制御を使った無音の収録。スマホで動画を直接再生する場合は上の比較室から「比較資料」へ進み、映像を選ぶ。

|方向|等速|0.5倍|MP4から取り出したコマ|
|---|---|---|---|
|正面|[5.6秒](front.mp4)|[11.2秒](front-half.mp4)|[全体](decoded-front.jpg)・[動作の詳細](detail-front.jpg)|
|側面|[5.6秒](side.mp4)|[11.2秒](side-half.mp4)|[全体](decoded-side.jpg)・[動作の詳細](detail-side.jpg)|
|背面|[5.6秒](back.mp4)|[11.2秒](back-half.mp4)|[全体](decoded-back.jpg)・[動作の詳細](detail-back.jpg)|
|新版の上半身一周|[6秒](turntable.mp4)|—|[一周の12コマ](decoded-turntable.jpg)|

## モデル

[Game GLB](../../assets/characters/v074/Serena074-Game.glb)　·　[Master GLB（gzip）](../../assets/characters/v074/Serena074-Master.glb.gz)　·　[Master Blender](../../assets/characters/v074/Serena074-Master.blend)　·　[数値とSHA-256](assets.json)

GameとMasterは比較室で直接切り替えられる。GLB内の従来のクリップと新版のリアルタイム動作は区別して検証する。

## 再現方法

Node.js 24、Playwright の Chromium、FFmpeg（libx264、drawtext）、日本語フォントを使用した。ルートから実行する。再生成する場合は未保存の編集を別に保管する。

```sh
npm ci
npm ci --prefix tools/v073
npm ci --prefix tools/v074
npx playwright install chromium
node tools/v073/verify.mjs
node tools/v074/build.mjs
node tools/v074/measure.mjs
npx vite build studies/serena --base ./
node tools/v074/review.mjs
node tools/v074/poses.mjs
node tools/v074/mobile.mjs
for view in front side back turntable; do
  node tools/v074/film.mjs "$view"
done
node tools/v074/package.mjs
npx vite preview studies/serena --host 127.0.0.1 --port 4180
```

最終コマンドで [ブラウザ確認](http://127.0.0.1:4180/) ができる。比較用の静止画・MP4を作り直さず、既存成果物を開くにはルートで `python3 -m http.server 4180 --bind 127.0.0.1` を実行し、[同梱の検証室](http://127.0.0.1:4180/docs/v074/study.html) を開く。HTML内のスクリプトからモデルと画像を相対参照する。HTMLだけを別フォルダに移さないこと。

開発中は `npm run dev` から `/studies/serena/` も使える。検証室は原案と比較対象を選択して表示し、動画もページ内で再生する。カメラは左右にドラッグ、静止時に2本指で拡大。動作タブの「追従」を外すと映像と同じ固定カメラになる。初期設定の Game は転送量を抑えた版。Master は gzip の展開に対応する WebGL 2 ブラウザで選択する。

### ゲームの回帰試験

```sh
npm run build
node combat.test.mjs
npm run dev -- --port 3000 --strictPort
```

別ターミナルから次を実行する。

```sh
node tools/v074/game.mjs
npm test
npm run smoke
```

`node tools/v074/gait.mjs` は同じ入力列で5つの調整値を180通り比較する補助試験。採用する設定を自動で書き戻すことはない。モデルの書き出しは `node tools/v074/build.mjs`、動作の原本は `assets/animations/weightShift.ts`、比較入力は `studies/serena/sequence.js`。各変更は専用ブランチで管理し、既存のv073の出力は上書きしない。

### Blenderでの編集

`node tools/v074/build.mjs` は標準のMaster GLBも展開する。GLBを変更する前に編集用ファイルが必要なら、Python 3.11の専用環境で以下を実行する。

```sh
python -m pip install 'numpy<2' 'bpy==4.3.0'
python tools/v074/editable.py
```

[編集用Blender](../../assets/characters/v074/Serena074-Master.blend) はMaster GLBを読み込み直したデータ。アーマチュアのカスタムプロパティで表情を操作できる。生成用曲線は [hair.mjs](../../tools/v074/hair.mjs) にあり、Blender内ではメッシュになっている。原案は画像エディターの Sheet から参照。実行時の陰影、アウトライン、接地計算、揺れはブラウザで確認する。
