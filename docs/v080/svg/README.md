# セレナ v0.8.0　SVGで編集できる頭部

[実装報告と検証結果](IMPLEMENTATION_REPORT.md) ・ [正面と旧版・A/B/C](front.jpg) ・ [C案の改修前後](iterations.jpg) ・ [まぶたと輪郭](trace.jpg) ・ [毛束と髪飾り](craft.jpg)

![07を基準にした顔、髪なし、斜め、横顔、閉眼の比較](iterations.jpg)

## 見る順序

1. [振り向き](look.mp4)で、閉眼時のまつ毛と正面に戻った時の口角を見る。[左右往復](arc.mp4)は目と口の変化、[全周回転](turn.mp4)は側面と後ろの重なりに向く。
2. 比較室で「C案」→「45°」→「表示・補正」。輪郭補正を0％にするとBと同じ状態になる。再生を止めてAに切り替えると、同じ時刻の立体の目とまぶたを比較できる。正面では「原画を重ねる」で07とのずれを見る。
3. スマホでは「比較画像」の「目と輪郭」「毛束と髪飾り」を開く。3D描画を待たずに見る場合は起動URLに `?media=trace`、`?media=craft`、`?media=turn` または `?media=look` を付ける。

[縦画面](mobile.jpg) ・ [横画面](landscape.jpg) ・ [原画を重ねる](overlay.jpg) ・ [PC](desktop.jpg) ・ [比較画像](gallery.jpg) ・ [動画](player.jpg)

## どこを編集するか

[Blender](../../../assets/characters/v080/svg/Serena080-SVG.blend) ・ [GLB](../../../assets/characters/v080/svg/Serena080-SVG.glb) ・ [元データ一式](../../../assets/characters/v080/svg/) ・ [生成処理](../../../tools/v080/svg/) ・ [比較室](../../../studies/serena080/)

|対象|元データと変更手順|
|---|---|
|顔の外側|[face.svg](../../../assets/characters/v080/svg/face.svg) の contour を閉じたまま編集する。座標は一辺770で原点は (385, 348)。13の高さで左右半幅の平均を求め、GLB再構築時に反映する。耳と鼻の下描きは位置確認用。|
|目、まつ毛、眉、口|同じSVGの aperture、upper、tuft、lower、brow、lip-half など。画面右を編集すると反対側にも反映。最下層の別表情には無髪用の眉と閉眼、歯と舌を収めた。IDとローカル座標系を維持してパス自体を編集する。ブラウザでは [paths.js](../../../studies/serena080/paths.js) が d を読み、[projection.js](../../../studies/serena080/projection.js) が表情、着色、虹彩、角度を制御。SVGの塗りやグループ移動はそのまま転写しない。|
|髪|[locks.json](../../../assets/characters/v080/svg/locks.json) が立体の基準。[locks.svg](../../../assets/characters/v080/svg/locks.svg) は正面の編集図。Inkscapeのノードツールでアンカーを動かし、ID、点数、パスの向きと座標系を維持する。奥行きと幅はJSONから継承する。接線は隣接点から再計算する。|
|髪飾り|[jewel-cut.svg](../../../assets/characters/v080/svg/jewel-cut.svg) の rim-cut と stone-cut の右上を変更する。北と東の頂点を軸に残し、2区間の三次ベジェと中心への直線を維持。残りの象限は反転し、上下の長さを調整する。角度、羽根、鎖と房は [jewel-design.json](../../../tools/v080/svg/jewel-design.json) で指定する。|

Blenderのアウトライナーで 06 Hair controls の目を開き、オーバーレイを有効にする。毛束の制御点を編集し、幅を持つ中心線では半径欄から半幅をmmで指定する。前髪の一部は両縁を個別に編集する。07 Aster guides は髪飾りの位置確認用で、メッシュの直接編集には Aster_Wings の Select • 頂点グループを使う。**ガイド編集後は下記の再構築が必要**。髪飾りのメッシュを直接編集した場合は別名保存する。手編集したメッシュから設計JSONへの逆変換は行わない。

## 手元で起動する

Node.js 24。キットなしで、Gitに保存したGLBと比較資料だけで起動できる。ゲーム本体とは別の配信ディレクトリを使う。

```sh
npm ci
node tools/v080/package.mjs
npx vite preview studies/serena080 --host 127.0.0.1 --port 4180 --strictPort
```

[比較室](http://127.0.0.1:4180/) ・ [目と輪郭](http://127.0.0.1:4180/?media=trace) ・ [髪飾り](http://127.0.0.1:4180/?media=craft) ・ [回転](http://127.0.0.1:4180/?media=turn)

## 再構築と再撮影

新しい作業コピーで行う。下記はこのブランチのSVG版のみを上書きする。変更後も残したいファイルは先に別名で保存する。Python 3.11以上、svgelements 1.9.6、Pillow、NumPy、Inkscape、Blender 4.3、ImageMagick、FFmpeg・FFprobe、Noto CJKとChromiumを使用する。設計資料はリポジトリの外に展開し、作業コピーの隣の `../kit080/refs/` に置く。07・09の変換をやり直す場合のみ [元の変換手順](../README.md#再生成する場合) の sources.py を使う。

```sh
npm ci --prefix tools/v073
npm ci --prefix tools/v080
python -m pip install svgelements==1.9.6 numpy Pillow
(cd ../kit080 && sha256sum -c SHA256SUMS)
```

髪を編集した場合は次の入力方法から一つを選ぶ。出力先のJSONは未使用のファイル名にする。検査の前に採用する制御点を locks.json にも保存する。標準状態の再生成ではこの段落を飛ばす。

```sh
# Inkscapeで編集した場合
python tools/v080/svg/locks-import.py /tmp/edited.svg /tmp/edited.json
# Blenderで編集した場合は上記の代わりにこちら
# blender -b /tmp/edited.blend --disable-autoexec --python-exit-code 1 --python tools/v080/svg/blend_export.py -- /tmp/edited.json
cp /tmp/edited.json assets/characters/v080/svg/locks.json
```

```sh
node tools/v080/svg/build.mjs
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python tools/v080/svg/editable.py
node tools/v080/svg/jewel-check.mjs > docs/v080/svg/jewel-check.json
python tools/v080/svg/check-sources.py
npx vite build studies/serena080 --base ./
npx vite preview studies/serena080 --host 127.0.0.1 --port 4180 --strictPort
```

別の端末で実行する。今回は Linux 上の Mesa で `MESA=1` を設定した。目印を手で読んだ座標はモデルごとに `--grids` の出力と突き合わせ、変わった位置を measure.py に反映して再集計する。自動計測は別の tracecheck.py が担当する。比較元は初版Cの実キャプチャ6枚を固定した [baseline](baseline/)。

```sh
export STUDY=http://127.0.0.1:4180/
export SERENA_VIEWER="$STUDY"
export STILLS=/tmp/svg080
node tools/v080/capture.mjs
python tools/v080/verify-frames.py "$STILLS"
python tools/v080/measure.py ../kit080/refs --stills "$STILLS" --out docs/v080/svg --before docs/v080/svg/baseline --grids /tmp/grids-svg
python tools/v080/svg/tracecheck.py ../kit080/refs docs/v080/svg/baseline "$STILLS"
python tools/v080/svg/craft.py ../kit080/refs docs/v080/svg/baseline "$STILLS"
node tools/v080/film.mjs look arc turn check
node tools/v080/package.mjs
node tools/v080/ui-test.mjs
```

[指示書](../Serena_v0.8.0_CODEX.md) ・ [原画15枚の用途](../ASSET_LICENSES.md) ・ [初版の記録とコード](https://github.com/h-yamasaki-netizen/project-elysia/tree/88d012527403e4df452344ae32be8a339c609047/docs/v080)
