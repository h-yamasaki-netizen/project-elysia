# セレナの顔の比較検証室　v0.6.2

[実装報告と審査用URL](IMPLEMENTATION_REPORT.md) ・ [4方向](comparison.png) ・ [原画との重ね合わせ](overlay.png) ・ [目と口](detail.png) ・ [表情](expression.png) ・ [素材と権利](ASSET_LICENSES.md)

正面を先に見て、眉、口角、顎の印象を比べてください。右側のモデル選択で、視点と表情を固定したまま基準版、A、Bを切り替えられます。「原画②を重ねる」をオンにすると、原画の濃さを変更できます。30°と45°では同じ斜め図を使います。ドラッグで自由に回すと重ね合わせが解除されます。ズームはホイール、ピンチ、＋と−に対応します。

|頭部|Blender 4.3.2 原型|GLB|
|---|---|---|
|v0.6.1　保全した基準|[SerenaHead.blend](../../assets/characters/v061/SerenaHead.blend)|[SerenaHead.glb](../../assets/characters/v061/SerenaHead.glb)|
|A　原画の正面と横顔を優先|[Serena-A.blend](../../assets/characters/v062/Serena-A.blend)|[Serena-A.glb](../../assets/characters/v062/Serena-A.glb)|
|B　眼窩の奥行きを控えめに補正|[Serena-B.blend](../../assets/characters/v062/Serena-B.blend)|[Serena-B.glb](../../assets/characters/v062/Serena-B.glb)|

Blenderでは「Face Controls」のカスタムプロパティから各表情を操作できます。上下まぶたの独立キーと同じ側のBlinkを同時に最大にすると二重に変形します。片方の方式を使ってください。GLBでは同名のモーフを直接指定します。プレビュー用の輪郭とトゥーン陰影は検証室で描画します。

## 公開期限後に開く

提出用ZIPを展開した場合は、同梱の `viewer/index.html` を開いてください。ローカルファイルの読み込みが制限されている端末では `python3 -m http.server 4175 --bind 127.0.0.1 --directory viewer` を実行し、[ローカルの検証室](http://127.0.0.1:4175/) を開きます。

Gitから再構築する場合はリポジトリのルートで次を実行します。ゲーム本体への組み込みはありません。

```sh
# Node.js 24
npm ci
node tools/v062/build.mjs
python3 -m http.server 4175 --bind 127.0.0.1 --directory studies/face/dist
```

- [原画と30°を重ねる](http://127.0.0.1:4175/?model=A&view=30&outline) ・ [Bの横顔](http://127.0.0.1:4175/?model=B&view=90) ・ [瞳と口の比較](http://127.0.0.1:4175/?compare=detail)
- `node tools/v062/portable.mjs` で配信用ビルドを `studies/face/portable/` に展開できます。WebGL 2対応ブラウザが必要です。
- 検証用の自動化は `?capture` を指定したときだけ使用できます。ダウンロードする原型とGLBは選択中のモデルに連動します。

## 原画の読み込みと再現手順

原画6点は [serena](../references/serena/) にあります。[照合台帳](references.json)の `path` が実在する名前、`spec` が指示書上の対応名です。ZIPの直下にあった名前をそのまま使いました。

```sh
# Python 3.12 + Pillow + NumPy、Blender 4.3.2
python3 tools/v062/references.py
blender -b --factory-startup --python-exit-code 1 -P tools/v062/references.py
# 元のZIPを所持していれば、アーカイブとのバイト比較も実施
python3 tools/v062/references.py /path/to/serena_references.zip
blender -b --factory-startup --python-exit-code 1 -P tools/v062/references.py -- /path/to/serena_references.zip
```

下記は再制作する場合のみ実行します。v062の原型、書き出し、計測とキャプチャは再生成されます。手編集前に別名で保存してください。v061は読み取り専用の基準です。Blenderの保存日時や内部IDにより再保存時のファイルハッシュは変わることがあります。

```sh
python3 tools/v062/survey.py
blender -b --factory-startup --python-exit-code 1 -P tools/v062/sculpt.py
blender -b --factory-startup --python-exit-code 1 -P tools/v062/audit.py
RES=606 SAMPLES=18 blender -b --factory-startup -t 3 --python-exit-code 1 -P tools/v062/render.py
node tools/v062/build.mjs
node tools/v062/capture.mjs
python3 tools/v062/visibility.py
node tools/v062/boards.mjs
node tools/v062/build.mjs
node tools/v062/verify.mjs
node tools/v062/portable.mjs
node tools/v062/portable-test.mjs
```

[原画採寸](survey.json) ・ [保存済みメッシュの検査](measurements.json) ・ [可視部の計測](visible.json) ・ [WebGLの表示条件](three/settings.json) ・ [旧版の制作工程](../v061/README.md)
