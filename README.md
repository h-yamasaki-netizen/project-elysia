# PROJECT ELYSIA v0.6　セレナと魔晶獣

**v0.7.1　セレナの比率・髪飾り・手の検証**　[3D検証室と入手手順](docs/v071/README.md) ・ [4方向の全身](docs/v071/turn.png) ・ [左右の手](docs/v071/hands.png) ・ [実装報告](docs/v071/IMPLEMENTATION_REPORT.md)。ゲームは従来版のままです。独立した検証室は `node tools/v071/build.mjs` でビルドできます。

**v0.7　セレナの全身モデル**　[検証室とマスター・ゲーム用LODの入手](docs/v07/README.md) ・ [原画、旧版と全身を比較](docs/v07/turn.png) ・ [実装報告](docs/v07/IMPLEMENTATION_REPORT.md)。承認済みの顔Cを保全した。ゲーム本体はv0.6を維持。全身の検証室だけをビルドするには `node tools/v07/build.mjs`。

**v0.6.3　セレナの目と斜め輪郭**　[検証室・Blender・GLB](docs/v063/README.md) ・ [比較画像](docs/v063/comparison.png) ・ [測定と残課題](docs/v063/IMPLEMENTATION_REPORT.md)。顔Cの採用は承認済み。検証室のみのビルドは `node tools/v063/build.mjs`。

**v0.6.2　顔の比較検証**　[A・BのBlender原型とGLB、検証室](docs/v062/README.md) ・ [原画と4方向を比較](docs/v062/comparison.png) ・ [実装報告](docs/v062/IMPLEMENTATION_REPORT.md)。専用ビルドは `node tools/v062/build.mjs`。ゲーム本体とv0.6.1は保全している。

**v0.6.1 Phase A**　[髪なし頭部の検証室・原型・GLB](docs/v061/README.md) ・ [4方向の比較](docs/v061/comparison.jpg) ・ [実装報告](docs/v061/IMPLEMENTATION_REPORT.md)。承認前の頭部はゲームから分離している。検証室のみのビルドは `node tools/v061/build.mjs`。

銀髪の双剣使いセレナを操作して、草原の奥に浮かぶ星環へ向かう短編3DアクションRPG。通常敵4体を倒すと1体につきHPが125回復する。星環の守護者を倒すとクリア。

[改修の記録](docs/IMPLEMENTATION_REPORT.md) ・ [比較画像と連番](docs/v06/README.md) ・ [品質評価](docs/QUALITY_REPORT.md)

石橋の先、赤い結晶の四足獣が最初の相手。近づいて左クリックまたは右の攻撃ボタンで初段を出す。突進の予兆は低い構えと地面の円。Shift または回避ボタンで離脱できる。

[新規制作した2体のGLBとBlender原型](docs/v06/README.md) ・ [操作と描画の実測値](docs/PERFORMANCE_REPORT.md)

![初段の打点を旧版と比較](docs/v06/review-1360.jpg)

## 起動

Node.js 24 と npm、WebGL 2 と WebAssembly を使えるブラウザを推奨。プロジェクト直下で次を実行する。

```sh
npm ci
npm run dev -- --port 3000
```

[ローカルでプレイ](http://localhost:3000/)。初回は依存パッケージ取得にネット接続が必要。ゲーム内の通信は同一サイトのファイルの読み込みのみ。ログイン、DB、API キーは不要。

ビルド済みの dist がある場合は、静的 HTTP サーバーでもプレイできる。例として Python 3 があれば次のコマンドで同じ URL を開ける。

```sh
python3 -m http.server 3000 --directory dist
```

## 操作

|動作|PC|スマートフォン・横画面|
|---|---|---|
|移動|WASD、Ctrl 併用で歩行|左スティック、浅く倒すと歩行|
|視点|右ボタンでドラッグ|ボタン以外をスワイプ|
|通常攻撃|左クリック、長押しで連撃|双剣ボタン、長押しで連撃|
|スキル|1〜4|青いボタン、左下から時計回り|
|必殺技|R|金の星|
|ジャンプ|Space|上向き矢印|
|回避|Shift、移動中に長押しでダッシュ|風のボタン|
|設定・再挑戦|Esc または歯車|歯車|

**攻略のヒント**　赤い円が濃くなる前に回避。2で接近してから3を使うと周囲の敵をまとめて攻撃できる。必殺技ゲージは最初から満タン。使用後は敵への攻撃で回復する。右上の本で操作を再確認できる。

## テストと公開

```sh
npm run build
npx playwright install chromium
npm test
npm run smoke
```

npm test は開発サーバーがポート3000で起動した状態で別の端末から実行する。npm run smoke はビルド済み dist をポート4173で一時的に配信する。Chromium の場所は CHROME 環境変数で指定できる。

Vercel はルートをプロジェクト直下にし、vercel.json を利用する。ビルドコマンドは npm run build、配信対象は dist。今回の確認には期限付きのプレビューを利用する。

- [システム仕様・初期値](docs/SYSTEM_SPEC.md)
- [素材とライセンス](docs/ASSET_LICENSES.md)
- [動作検証と既知の制約](docs/TEST_REPORT.md)

## v0.6 の検証

- [比較ページ](http://localhost:3000/review.html) で初段と設計画を確認。スキル1と必殺技の比較はv0.5.2の記録。前後のコマは矢印キーでも移動する。
- [キャラクター検証室](http://localhost:3000/studio.html) で正面・側面・背面・顔・動作を確認。初段のシーク値344が打点。「モデル検証」で骨格、ワイヤー、表情とLODを選択。
- [端末での計測](http://localhost:3000/?perf) は上部のFPS表示をタップすると端末内にJSONを保存できる。
- [開発用Combat Lab](http://localhost:3000/?lab) で1対1の同じシーンを再現。VFX・判定・速度・対象・視点を切替。通常のゲームは / で始まる。
- /?test は開発専用の固定ステップ。確認ページは通常の配信先でも /review.html と /studio.html で開く。Vercelでの公開は dist のみ。共有先は [実装報告](docs/IMPLEMENTATION_REPORT.md) 参照。

開発サーバーをポート3000で動かし、別端末で以下を実行する。UIと実際のGPU負荷を見るときは通常ループを使う。Chromium実行ファイルの指定は CHROME が利用可能。

```sh
node combat.test.mjs
npm test
npm run integration
npm run capture
node tools/profile.mjs
node tools/route.mjs
npm run sequence
node tools/quality.mjs docs/v06/after --full
npm run quality
node tools/study.mjs
node tools/response-test.mjs
node tools/live-controls.mjs
node tools/frame-test.mjs rerun
node tools/verify-assets.mjs
node tools/compare.mjs
sh tools/clip.sh
npm run build
npm run smoke
node tools/review-test.mjs
```

v0.6の比較元は docs/v06/before に固定。v0.5.2 当時の docs/screenshots、docs/phase-d、docs/quality/baseline は保存する。動画再生成には FFmpeg の libx264 と drawtext が必要。自動再読込を避けるため撮影中はソースや設定を編集しない。負荷を比較するときは他のブラウザ試験を止める。更新順と計測条件は [撮影メモ](docs/v06/README.md) と [性能報告](docs/PERFORMANCE_REPORT.md) を参照。

[制作手順](docs/ASSET_PIPELINE.md) の Blender は原型再生成時にのみ必要。配信には GLB を使用する。GitHub の art/v0.6-serena-response を評価用ブランチとし、main へのマージと通常敵B・ボスへの展開は承認後とする。
