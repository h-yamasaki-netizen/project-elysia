# セレナ v0.8.1　頭部の再構築

比較元は `art/v0.8.0-serena-svg` の `ec173eb9b4671975930bad5db9ccf2140400269b`。新規ブランチは `art/v0.8.1-serena-reconstruction`。旧モデル、各版の検証室、ゲーム本体の読み込み先は変更していません。

まず [正面と瞳](front.jpg)、[制作中の修正](revision.jpg)、[側面の髪と頭部](base.jpg)、[左右の全角度](views.jpg) をご覧ください。[測定方法と原画との差](MEASUREMENTS.md) と [実装・検証報告](REPORT.md) に判断材料をまとめています。

## 3D比較室

- 初期画面は正面、顔、自然立ちです。顔・上半身・全身ボタンは姿勢を変えません。足先を含めた全身は0.20倍、最小0.14倍、最大3.4倍です。ポーズごとのスキニング済み頂点の高さと鉛直軸からの半径で必要な画角を計算します。0.20倍でも窮屈なら折りたたみか「UI非表示」をお試しください。
- ドラッグで回転し、ピンチで拡大・縮小、2本指で平行移動、ダブルタップでカメラを戻します。マウスはホイールでズーム、Shift＋ドラッグで平行移動です。「自由カメラ」では1本指でも移動でき、もう一度押すと回転に戻ります。追加角度は「ほか」にあります。
- 原画07・旧版・新版を同じ画面で切り替えられます。「比較」で原画を重ねると正面の顔に戻ります。別の角度や上半身の位置に原画がずれて残らないよう、回転・縮小で重ね合わせを解除します。
- 旧版は従来のC案です。新版の「後ろ髪」A/B/C は**同じ新しい毛束**について厚みだけを変える試験です。Aは奥行き補正なし、Bは最大10%、標準Cは最大20%を削減。頭頂と襟足では変化を小さくしています。旧版のシルエットそのものは「旧版」で確認してください。
- 「表示」で髪・髪飾り・白黒・輪郭・陰影・照明・背景・画質を切り替えます。高品質は Master、スマホは Game を読み込みます。比較画像と動画は上部のボタンから直接開けます。WebGL 2 を利用できない場合も資料は閲覧できます。

## モデルと制作元

|ファイル|用途|
|---|---|
|[Serena081.blend](../../assets/characters/v081/Serena081.blend)|Blender 4.3.2 で保存。形状、スキン、表情、断面、カーブ、飾り、マテリアル、カメラを含みます。|
|[Serena081-Master.glb](../../assets/characters/v081/Serena081-Master.glb)|高品質メッシュ、71ボーン、11種類の形状キー名、埋め込みテクスチャ5枚。|
|[Serena081-Game.glb](../../assets/characters/v081/Serena081-Game.glb)|同じ制御点、骨格、表情から出力した軽量版。ゲーム本体には未適用。|
|[断面表](../../assets/characters/v081/sections.json)・[毛束](../../assets/characters/v081/locks.json)・[SVG図](../../assets/characters/v081/locks.svg)|編集可能な断面と毛束。生成の入力はJSON、SVGは曲線の確認用です。|
|[星の設定](../../tools/v081/jewel-design.json)・[宝石の輪郭](../../assets/characters/v080/svg/jewel-cut.svg)・[顔のSVG](../../assets/characters/v080/svg/face.svg)|前版の承認済み線を読み、取付位置や装飾寸法は新版の設定で決めます。|
|[検証室のソース](../../studies/serena081/)|顔と虹彩の投影、視点補正、線幅、髪のGLSL、カメラと入力を含みます。|

GLBを汎用ビューアーに置くだけでは検証室の見た目を再現できません。立体の目と口はGLBに残し、検証室では連続した顔面にSVG由来のパーツを重ね、視点補正を加えます。Blenderには独立したCyclesマテリアルと編集用の立体パーツを保存しています。[Blenderの実描画](blender.jpg) と [ブラウザの実描画](front.jpg) を分けて確認してください。

## 再生成

Node.js 24、npm、Python 3、Pillow、NumPy、svgelements、Noto CJKフォント、Blender 4.3.2、Chromium、FFmpeg/ffprobeを使用しました。コマンドはリポジトリのルートから実行します。生成前に編集中のファイルを別名で保存してください。

```sh
npm ci
npm ci --prefix tools/v073
npm ci --prefix tools/v081
node tools/v081/build.mjs
node tools/v081/sections.test.mjs
node tools/v081/locks-check.mjs
blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/v081/editable.py
python tools/v081/blender_sheet.py
```

`build.mjs` は保全済みv0.7.1 Masterを骨格の基準とし、v0.7.3〜0.8.0の関数とSVGを再利用します。標準入力は上のJSONです。`locks-design.mjs` は当初の曲線を再構成して編集したJSONを置き換えるため、通常の再生成では実行しません。

Blenderではアウトライナーの「06 Hair controls」「07 Aster guides」「08 Skull sections」を表示します。位置と太さ、断面指数・反り・ねじれ・光の位置などのカスタム値を変更できます。断面の上下はZ、前後はY、前方は負方向です。頭部の下側は設計ガイドとして残し、実際の頭皮は高さ1,708〜1,744 mmの範囲で徐々に新断面に合わせます。断面順と各毛束の制御点数を保ちます。

```sh
blender -b edited.blend --disable-autoexec --python-exit-code 1 --python tools/v081/blend_export.py -- /tmp/serena-edits
SERENA_LOCKS=/tmp/serena-edits/locks.json SERENA_SECTIONS=/tmp/serena-edits/sections.json node tools/v081/build.mjs
```

書き出し先には未使用のフォルダーを指定します。ガイドの変更は再生成後に最終メッシュへ反映されます。直接編集した三角形とベジェの接線はJSONに戻りません。採用時は編集済みのJSONを新版ディレクトリに残し、再生成・再検査してください。

## 撮影と配信

```sh
npx vite build studies/serena081 --base ./
python -m http.server 5191 --bind 127.0.0.1 --directory studies/serena081/dist
```

別の端末で次を実行します。Linux上のソフトウェア描画には `MESA=1`、別のサーバーには末尾が / の `SERENA_VIEWER` を指定できます。キットは比較図の再生成時にのみ必要です。旧版の比較原版は `before/` に保存済みで上書きしません。制作途中の画像は [比較図](revision.jpg) に記録済みです。

```sh
node tools/v081/capture.mjs old
node tools/v081/capture.mjs new
node tools/v081/capture.mjs check
python tools/v081/plates.py ../kit080/refs /tmp/shot081
python tools/v081/camera.py
python tools/v081/inspection.py /tmp/shot081 render
node tools/v081/ui-test.mjs screens
python tools/v081/inspection.py /tmp/shot081 phone
node tools/v081/film.mjs
python tools/v081/inspection.py /tmp/shot081 film
node tools/v081/performance.mjs
node tools/v081/package.mjs
node tools/v081/ui-test.mjs media
python tools/v081/bundle.py /tmp/serena-release
```

配信先は `studies/serena081/dist`。GLBのみを可逆圧縮し、展開後のSHA-256が原本と一致することを検査します。検証室ZIPをローカルで使う場合もHTTP経由で開きます。制作データZIPでは画像・動画の外部資料を別添とし、3D検証だけなら上記のViteビルドで動作します。
