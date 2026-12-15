# PROJECT ELYSIA　セレナ v0.8.0

**[SVG改修版の比較と編集手順](svg/README.md) ・ [最新の実装報告](svg/IMPLEMENTATION_REPORT.md)**

以下は初版の記録です。このブランチの比較室と撮影ツールはSVG版を読み込みます。初版を再現するときは [88d0125 の作業コピー](https://github.com/h-yamasaki-netizen/project-elysia/tree/88d012527403e4df452344ae32be8a339c609047) を使用してください。

**[07と旧版・A/B/Cの正面を比較](front.jpg)　／　[初稿からの修正](iterations.jpg)　／　[実装報告](IMPLEMENTATION_REPORT.md)**

![正面比較](front.jpg)

## 先に見てほしい箇所

1. [振り向き](look.mp4) で、目を閉じて斜めを向き、微笑んでから正面に戻る時の印象を見る。首・頭・横髪・房のボーンも動く。
2. [斜め・横顔直前](angles.jpg) と [顔の測点](marks.jpg) で、遠い側の目と頬の線を比べる。原画13と14の画角は [測定記録](metrics.md) に推定根拠がある。
3. 比較室で「C案」→「45°」→「表示・補正」の順に選択。「輪郭補正」を0%にするとBと同じ曲面になる。「原画を重ねる」は正面07との位置合わせ用。「動画」「比較画像」は3D描画を待たずに開ける。

|比較資料|参照先|
|---|---|
|無髪・無彩色|[15・10と各案](base.jpg)|
|カメラ14方向|[旧版と3方式](orbit.jpg)|
|目と口|[12と9表情](expression.jpg)・[明暗背景、閉眼、会話](blink.jpg)・[連続フレーム](arc-detail.jpg)|
|髪と体形|[髪の幅と隙間](hair.jpg)・[05と頭の縮尺3通り](proportion.jpg)・[Tポーズ](tpose.jpg)|
|操作画面|[スマホ縦](mobile.jpg)・[原画の重ね合わせ](overlay.jpg)・[スマホ横](landscape.jpg)・[PC幅](desktop.jpg)・[比較図](gallery.jpg)・[動画](player.jpg)|
|実装|[依頼書](Serena_v0.8.0_CODEX.md)・[素材台帳](ASSET_LICENSES.md)・[数値](metrics.json)・[測定方法](metrics.md)|

### C案で収録した動画

|MP4|等速|確認用の抜粋とデータ|
|---|---|---|
|[全周回転](turn.mp4)|8秒|[復号画像](decoded-turn.jpg)・[検査記録](turn.json)|
|[左右往復と表情](arc.mp4)|6秒|[復号画像](decoded-arc.jpg)・[検査記録](arc.json)|
|[首と頭の振り向き](look.mp4)|6秒|[復号画像](decoded-look.jpg)・[検査記録](look.json)|

### モデルと実行に必要なもの

[Blenderファイル](../../assets/characters/v080/Serena080.blend)　／　[GLB](../../assets/characters/v080/Serena080.glb)　／　[分離テクスチャ](../../assets/characters/v080/parts/)　／　[Three.js実装](../../studies/serena080/)

GLBは共通のモデル。単体ビューアーではAの形状と標準マテリアルを確認できる。専用の陰影、BとCの顔パーツ描画、Cの輪郭補正、検証室の動きはブラウザで実行する。Blenderではアーマチュアのカスタムプロパティ Expression が0〜8の表情に対応する。個別スライダーはそこからの加減算。シーンのカメラ「00 Orbit」は1〜240フレームで一周する。全身は接続確認用の従来のボディ。

## 手元で開く

リポジトリのこのブランチで、Node.js 24を使用。コミット済みのファイルだけで起動できる。キットは素材を作り直す時だけ必要。

```sh
npm ci
node tools/v080/package.mjs
npx vite preview studies/serena080 --host 127.0.0.1 --port 4180 --strictPort
```

[比較室](http://127.0.0.1:4180/)　／　[正面](http://127.0.0.1:4180/?media=front)　／　[振り向き](http://127.0.0.1:4180/?media=look)

配信するのは studies/serena080/dist の中身のみ。旧版は gzip の展開に対応した WebGL 2 ブラウザで選択する。ゲーム本体のビルド先とは別。開発中は npm run dev の /studies/serena080/ からも使える。

## 再生成する場合

ZIPはリポジトリ外に展開する。入力先の例は ../kit080。直下に SHA256SUMS、manifest.csv、指示書、refs/ がある。新しい作業コピーで実行し、旧資料は保持する。Python 3、NumPy、Pillow、ImageMagick の convert と mogrify、Blender 4.3、FFmpeg・FFprobe、Noto CJK、日本語表示ができる Chromium を使う。バージョンによって画素や圧縮結果は変わり得る。

```sh
npm ci --prefix tools/v073
npm ci --prefix tools/v080
python tools/v080/sources.py ../kit080
node tools/v080/build.mjs
blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/v080/editable.py
npx vite build studies/serena080 --base ./
npx vite preview studies/serena080 --host 127.0.0.1 --port 4180 --strictPort
```

別の端末から以下を実行。CHROME は実行ファイルを指定する際に設定。未指定時は /usr/bin/chromium、なければPlaywright同梱版を使う。今回の静止画と動画では Linux の Mesa 環境で MESA=1 を設定した。他の環境では省略できる。補正量ゼロの一致は同じブラウザで確認する。

```sh
export STUDY=http://127.0.0.1:4180/
export SERENA_VIEWER="$STUDY"
export STILLS=/tmp/stills080
node tools/v080/capture.mjs
python tools/v080/verify-frames.py "$STILLS"
python tools/v080/measure.py ../kit080/refs --stills "$STILLS" --before docs/v080/pass1
node tools/v080/film.mjs turn arc look check
node tools/v080/package.mjs
node tools/v080/ui-test.mjs
```

静止画は原画の座標に換算した。目印は [measure.py](../../tools/v080/measure.py) で保持するため、造形を変えた場合は --grids で別の作業ディレクトリへ目盛り付き画像を出し、読み直して更新する。初稿の比較元 pass1 は再撮影で上書きしない。A/B/Cでカメラ、表情時刻、髪、照明を共通にする。操作画面の検査は screens と media に分けて実行できる。
