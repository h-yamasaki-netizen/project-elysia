# セレナの顔　v0.6.3

[3D検証室](https://rapid-quasar-ezvda6n.tmp.now/) は **2026年12月14日 22時55分19秒（日本時間）まで**。期限後は下記の手順で同じ検証室を開けます。公開先は顔の検証用に分離してあります。ゲーム本体と過去のモデルはそのままです。

- [正面の目を原画と等倍で比較](https://rapid-quasar-ezvda6n.tmp.now/?compare=detail)　[目の曲線・面積差](https://rapid-quasar-ezvda6n.tmp.now/?compare=masks)
- [推定28°と原画](https://rapid-quasar-ezvda6n.tmp.now/?view=28&outline)　[実45°と原画](https://rapid-quasar-ezvda6n.tmp.now/?view=45&outline)　[側面](https://rapid-quasar-ezvda6n.tmp.now/?view=90)
- [原型 .blend](../../assets/characters/v063/Serena-C.blend)　[書き出し .glb](../../assets/characters/v063/Serena-C.glb)　[実装報告](IMPLEMENTATION_REPORT.md)　[測定表](MEASUREMENTS.md)

最初は新案 C です。視点を合わせたまま「モデル」で旧版に切り替えられます。原画②は正面、推定28°、30°、45°、側面、背面で表示できます。任意の角度に回すと重ね表示を解除します。推定28°を押すと頭部高16個分の距離の透視に、他のプリセットでは正投影に戻ります。「投影」で角度を保ったまま切り替えられます。

「部位」の白は白目、水色は虹彩と反射、赤紫は上まつ毛、黄は眉です。比較資料の差分図では紫が一致、赤が原画のみ、青緑がモデルのみです。表情と視線は同時に変更できます。Blenderでは Face Controls のカスタムプロパティを操作してください。GLBには11系統のモーフターゲットが入っています。

![同条件での比較](comparison.png)

## リポジトリから起動する

ブランチは `art/v0.6.3-serena-contours`。Node.js 24 でリポジトリのルートから実行します。コミット済みのモデルと比較図を使う場合、Blender と Python は不要です。

```sh
npm ci
node tools/v063/build.mjs
node_modules/.bin/vite preview studies/contour --host 127.0.0.1 --port 4163 --strictPort
```

ブラウザで http://127.0.0.1:4163/ を開きます。配信対象は `studies/contour/dist/` のみ。ZIP版は全ファイルを展開し、`viewer/index.html` を開きます。ブラウザがローカルの実行を制限する場合は展開先で `python3 -m http.server 4175 --bind 127.0.0.1 --directory viewer` を実行し、http://127.0.0.1:4175/ を開きます。

## 測定を再現する

Blender 4.3.2、Python 3.12、NumPy 2.3.5、SciPy 1.17.0、Pillow 13.0.0、Chromium とプロジェクトの Playwright を使用。比較図の日本語フォントは Noto Sans CJK JP / Noto Serif CJK JP。Chromium の場所が異なる場合は環境変数 CHROME を設定します。データと撮影結果を上書きするため、再制作は別の作業ツリーで実行してください。

```sh
python3 tools/v063/trace.py
python3 tools/v063/projection.py sweep
# C を再制作する場合のみ。旧版は読み取り専用の入力
PASS=5 blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/v063/sculpt.py
blender -b --factory-startup -t 2 --python-exit-code 1 -P tools/v063/audit.py
python3 tools/v063/projection.py
DRAFT=1 node tools/v063/build.mjs
node tools/v063/capture.mjs
python3 tools/v063/eyes.py
python3 tools/v063/report.py
node tools/v063/boards.mjs
node tools/v063/build.mjs
node tools/v063/portable.mjs
node tools/v063/verify.mjs
node tools/v063/portable-test.mjs
```

起動中のプレビューを止めてから実行します。撮影は4162番、ローカル試験は4163番を使用します。再保存するとBlenderの管理情報や書き出し順でファイルのハッシュが変わり得ます。既存ファイルの整合性確認のみなら sculpt.py と再撮影を省略し、audit.py、projection.py、report.py を実行します。

[旧版AとB](../v062/README.md)　[旧版の計測点](../v062/survey.json)　[指示書](../NEXT_TASK_V063.md)　[設計資料の出所](../v062/ASSET_LICENSES.md)
