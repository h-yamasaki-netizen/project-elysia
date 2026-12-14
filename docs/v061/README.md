# セレナ　髪なし頭部の検証室

**v0.6.1 Phase A　顔の承認待ち**　｜　[実装報告](IMPLEMENTATION_REPORT.md)　｜　[素材台帳](ASSET_LICENSES.md)　｜　[指示書](../NEXT_TASK_V061.md)

[3Dで回す](https://brisk-aspen-bw52c0n.tmp.now/)　・　[正面に設計線を表示](https://brisk-aspen-bw52c0n.tmp.now/?outline)　・　[45度で重ねる](https://brisk-aspen-bw52c0n.tmp.now/?view=45&outline)　・　[比較資料を開く](https://brisk-aspen-bw52c0n.tmp.now/?compare)

Vercel の一時公開期限は **2026年12月14日 19時13分38秒（日本時間）**。ゲーム本番への変更はない。期限後は以下のファイルとローカルの起動手順を利用できる。

**[Blender 原型](../../assets/characters/v061/SerenaHead.blend)**　・　**[GLB](../../assets/characters/v061/SerenaHead.glb)**　・　[採寸点](landmarks.json)　・　[正規化座標・実測結果・SHA-256](measurements.json)

![3D検証室の初期表示](local.jpg)

## 見比べる順番

1. [4方向の新旧比較](comparison.jpg)で目尻、鼻先、口角、顎の高さを確認。左列は図②を見て手動で読み取った線。右3列は各版の実際のモデル。旧版の髪や装飾は検証中だけ非表示にした。
2. [目元の拡大](detail.jpg)で図④に沿って制作した虹彩、眉、まつ毛を確認。最下段は髪を付けた過去2版の通常表示も参照できる。
3. [4方向の輪郭](overlay.jpg)で図②とのずれを見る。斜めは正投影の45度を固定。[30度の補助画像](local-30.jpg)は図の向きによる差を調べるために追加した。
4. [Blender と Three.js](blender.jpg)や[編集用の面とワイヤー](topology.jpg)で形状を確認。[表情](expression.jpg)と[試作の記録](passes.jpg)では閉眼、口角と耳を重点的に確認できる。

![設計図②からの採寸線、v0.5.2、v0.6、v0.6.1](comparison.jpg)

## 3D 検証室の操作

- ドラッグで旋回、ホイールまたはピンチで拡大・縮小。正面、斜め45度、側面、背面の各ボタンは仰角も水平に戻す。リセットは視点と拡大率を初期化。
- 「設計図 ② の輪郭を重ねる」は測定線を表示する。斜め45度にすると30度の補助ボタンも表示される。ドラッグすると線は消える。測定データだけが配信物に含まれる。
- 「手元の原画②を重ねる」は16対9のシート全体を対象とする。画像ファイルを選ぶと、各方向に相当する領域を濃度可変で重ねる。元画像も比較資料の「旧版と新版」「輪郭の重ね合わせ」に表示する。「外す」で解除。原画は送信・永続保存しない。
- カラー、石膏、ワイヤーは同じジオメトリを使用。v0.6.1では通常、微笑、瞬き、戦闘、開口とその強さ、視線を切り替えられる。旧版は当時の初期状態で表示し、表情の互換性を仮定しない。

## Blender での編集

Blender 4.3.2 で原型を開く。正面カメラは `Study 0`。コレクション05の `Study 45`、`Study 90`、`Study 180` をアクティブカメラにすると同じ縮尺で確認できる。F12でCyclesを実行。既定のビューポートは色を確認するためフラット表示にしている。

コレクション05の `Face Controls` を選択し、オブジェクトプロパティのカスタムプロパティで0〜1の値を変更する。初期値はすべて0。左右はモデルから見た左右。

|調整|プロパティ|
|---|---|
|微笑、戦闘、開口|`Smile`、`Resolve`、`Open`|
|瞬き|`Blink.L`、`Blink.R`|
|上下の瞼のみ|`Upper.L`、`Upper.R`、`Lower.L`、`Lower.R`|
|視線の左右移動|`GazeLeft`、`GazeRight`|

同じ側の瞬きは上下の瞼の合計と等しい。二重に閉じないよう同じ側の `Blink` と `Upper` / `Lower` は片方の方式で確認する。GLBは変形名を保持し、Blenderのコントローラーや照明は含まない。頭部だけで眼球全周の回転や全身アニメーション向けのウェイトは付けていない。

## ローカルで確認する

Node.js 24、npm、Git、tarが必要。リポジトリのルートで実行する。比較に使う2つの版を `git archive` で取得するため履歴のあるクローンを使う。展開先は追跡外の `studies/head/.snapshots`。

```sh
git clone --branch art/v0.6.1-serena-head https://github.com/h-yamasaki-netizen/project-elysia.git
cd project-elysia
npm ci
node tools/v061/build.mjs
node_modules/.bin/vite preview studies/head --host 127.0.0.1 --port 4161
```

ブラウザで [http://127.0.0.1:4161/](http://127.0.0.1:4161/) を開く。配信するディレクトリは `studies/head/dist`。通常の `npm run build` はゲーム専用のため、生成先が異なる。

## オフライン版

上のビルド後に `node tools/v061/portable.mjs` を実行すると、`studies/head/portable` にローカル閲覧用の一式ができる。ZIPで受け取った場合はフォルダー全体を展開し、中の `index.html` を開く。CSS・比較用JPG・ダウンロード用ファイルも同じフォルダーに保つ。直接起動が制限されたPCでは、展開先で `python3 -m http.server 4161 --bind 127.0.0.1` を実行し、[ローカルの検証室](http://127.0.0.1:4161/) にアクセスする。

`node tools/v061/portable-test.mjs` で外部通信のないテストを再現できる。検証した管理環境ではChromeの file URL 制限により、Playwrightでローカルファイルのみを読み込んだ。[検証画面](portable.jpg)

## 原型と資料を再生成する

以下は提出用モデルと計測ファイルを上書きする。Blenderで手編集した場合は別名で保存し、実行前に差分を保全する。撮影には Chromium が必要。システムにない場合は `npx playwright install chromium` を実行する。Vite の検証サーバーに使うポート4161と4162を空ける。

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/v061/head.py
blender -b assets/characters/v061/SerenaHead.blend --python-exit-code 1 -P tools/v061/audit.py
VIEWS=three_Open,front_Open,front,three,side,back,front_Smile,front_Blink,front_Resolve,side_Blink RES=880 SAMPLES=48 blender -b assets/characters/v061/SerenaHead.blend --python-exit-code 1 -P tools/v061/render.py
node tools/v061/build.mjs
node tools/v061/capture.mjs
node tools/v061/boards.mjs
node tools/v061/build.mjs
node tools/v061/verify.mjs
```

原型の再保存時に内部管理情報や圧縮結果が異なる場合がある。SHA-256は提出物の照合用。形状の再現には測定値とレンダリングを使う。初期試作の画像は [iterations](iterations/) に保全しており、最終スクリプトで上書きしない。

[Cyclesの10枚](blender/)　・　[Three.jsの27枚](three/)　・　[旧版の8枚](legacy/)　・　[各撮影条件](capture.json)　・　[PC](viewer-1440.jpg)　・　[縦画面](viewer-390.jpg)　・　[横画面](viewer-844.jpg)
