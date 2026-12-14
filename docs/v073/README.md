# セレナ v0.7.3　A案とB案の比較室

[顔の三方向](portrait.jpg)　・　[全身の原案比較](full.jpg)　・　[動作の連番](action.jpg)　・　[実装と測定結果](IMPLEMENTATION_REPORT.md)

![左からセレナの原案、A案、B案。上から正面、斜め、横顔](portrait.jpg)

**A案では承認済みの顔を維持し、B案では頬・顎・鼻・目元の立体形状と髪を作り直しました。** どちらも同じポーズと照明で表示しています。原案の斜め図は手描きのパースを含むため、3Dの45度と見える範囲が異なります。

## 見比べる順番

|見たい箇所|比較画像|比較室での確認方法|
|---|---|---|
|顔の印象|[正面の拡大](front.jpg) ・ [表情](expressions.jpg)|「顔」から「微笑み」「決意」「目を閉じる」「口を開く」を選びます。|
|目の見え方|[前髪の重なり](eyes.jpg)|「−30°」「45°」を選び「髪を表示」を切り替えます。|
|毛束・編み込み・後頭部|[従来版と比較](hair.jpg) ・ [A案の一周](angle-A.jpg) ・ [B案の一周](angle-B.jpg)|「上半身」で回転を開始し、耳の上と後ろ髪の下半分を見ます。|
|全身・衣装|[Tポーズ](full.jpg) ・ [衣装・自然立ち](costume.jpg)|「全身」と「衣装」を切り替え、白い肩布、襟、金刺繍、裾を見ます。|
|動作中の差|[走行・回避・初段](action.jpg)|「動作」でポーズを選び、コマを止めて「A・Bを交互に表示」を押します。|

初期表示は **B案の Game 版** です。角度、拡大率、表情を維持したまま「従来」「A案」「B案」を切り替えられます。タッチ操作では、指で左右に回転、ピンチで拡大できます。「原案を見る」から6枚の設計画を開けます。

[スマホ縦](phone.jpg)　・　[スマホ横](landscape.jpg)　・　[PC](desktop.jpg)

## モデル

|案|Game|Master|
|---|---|---|
|A|[GLB](../../assets/characters/v073/Serena073-A-Game.glb)|[GLB・gzip圧縮](../../assets/characters/v073/Serena073-A-Master.glb.gz)|
|B|[GLB](../../assets/characters/v073/Serena073-B-Game.glb)|[GLB・gzip圧縮](../../assets/characters/v073/Serena073-B-Master.glb.gz)|

モデルのテクスチャはGLBに内包しています。原案に合わせた輪郭、ハイライト、揺れ、一部の刺繍は比較室の描画処理です。一般的な3DビューアとBlenderの標準マテリアルでは見え方が変わります。

## 比較室を起動する

Node.js 24 と npm を使用。リポジトリ直下で次を実行します。Master は比較室が選択時に自動で展開します。

```sh
npm ci
npx vite build studies/atelier --base ./
python3 -m http.server 4180 --bind 127.0.0.1 --directory studies/atelier/dist
```

[比較室](http://127.0.0.1:4180/)を開きます。開発時はルートの `npm run dev` から `/studies/atelier/` にアクセスできます。

## 配布物と検証を再現する

追加の依存関係は検証・モデル生成用のフォルダ内に限定しています。最初の2コマンドでMasterの展開と検証も行います。Playwright 用 Chromium または `CHROME` 環境変数で指定した Chromium、動画には FFmpeg の libx264、日本語のラベルには Noto Sans CJK JP を使用します。

```sh
npm ci --prefix tools/v073
node tools/v073/verify.mjs
node tools/v073/portable.mjs
node tools/v073/ui-test.mjs
node tools/v073/eyes.mjs
node tools/v073/review.mjs
node tools/v073/film.mjs
```

配布用の単体HTMLはルートの `Serena-v073-AB.html`、動画は `docs/v073/Serena-AB.mp4` に生成します。単体HTMLはWebGL 2・JavaScript・gzip展開に対応するブラウザで利用できます。端末のファイルプレビューだけでは操作できない場合があります。動画は16秒の無音で、顔、上半身の回転、自然立ち、走行、回避、初段を順番に表示します。

## 形状とテクスチャを再生成する

下の操作は同名の生成物を更新します。編集を残したい場合は先に保存してください。v0.7.2のモデルはv0.7.1と共通のため、原型の読み込み先は v071 です。

```sh
for variant in A B; do
  for lod in Game Master; do
    node tools/v073/build.mjs "$variant" "$lod"
  done
done
node tools/v073/verify.mjs
npx vite build studies/atelier --base ./
```

Blender 4.3.2 で編集用ファイルを作る場合は次を実行します。

```sh
for variant in A B; do
  blender -b --factory-startup --python-exit-code 1 --python tools/v073/editable.py -- "$variant"
done
```

Blenderファイルは各Masterのメッシュ・骨・アクションを展開した編集版です。初期状態はTポーズです。アーマチュア「Serena071」のカスタムプロパティに表情スライダーがあり、原案6枚は画像エディターの「Sheet」から選択できます。ゲーム内の見え方はブラウザの比較室で確認します。

[制作元と利用素材](ASSET_LICENSES.md)　・　[従来の検証記録](../v072/IMPLEMENTATION_REPORT.md)
