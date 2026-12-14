# PROJECT ELYSIA v0.5.2　Phase D

銀髪の双剣使いセレナを操作して、草原の奥に浮かぶ星環へ向かう短編3DアクションRPG。通常敵4体を倒すと1体につきHPが125回復する。星環の守護者を倒すとクリア。

[改修の記録](docs/IMPLEMENTATION_REPORT.md) ・ [比較画像と連番](docs/screenshots/README.md) ・ [品質評価](docs/QUALITY_REPORT.md)

石橋に向かって進み、近くの敵に **1** でクロススラッシュ、**R** でエクリプスブレイカー。タッチでは青の双剣と金の星。[同期比較の画像と動画](docs/phase-d/README.md) を確認できる。

![エクリプスブレイカーの改修前後](docs/phase-d/review-ultimate-1360.jpg)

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

## v0.5.2 の検証

- [比較ページ](http://localhost:3000/review.html) でスキル1、必殺技、初段を切り替え。前後のコマは矢印キーでも移動する。
- [キャラクター検証室](http://localhost:3000/studio.html) で正面・側面・背面・顔・動作を確認。初段のシーク値344が打点。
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
node tools/phase-d.mjs after
TOUCH=1 QUICK=1 node tools/phase-d.mjs phone
node tools/quality.mjs docs/screenshots/mtoon --mtoon
npm run quality
node tools/compare.mjs
sh tools/clip.sh
sh tools/phase-clips.sh
npm run build
npm run smoke
node tools/review-test.mjs
```

初段の比較元は docs/screenshots/before、今回のスキルと必殺技の比較元は docs/phase-d/before に固定。画像を撮り直すときは [撮影条件](docs/screenshots/README.md) を参照。動画の再生成時だけ FFmpeg と libx264・drawtext を使用する。自動再読込の混入を避けるため、撮影中はソースや設定を編集しない。外部のアセットとモデル加工手順は [素材台帳](docs/ASSET_LICENSES.md) に記載。
