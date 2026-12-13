# PROJECT ELYSIA v0.4　キャラクター確認版

[3Dビューアー](http://localhost:3000/studio.html) ／ [17項目の比較](http://localhost:3000/review.html) ／ [ゲーム本編](http://localhost:3000/)　ローカル起動後に利用できる。

![セレナの造形と顔の比較](docs/quality/compare-face.png)

今回の対象はセレナ1体のモデル・陰影と、待機・移動・回避・初段の検証。ゲームと検証室には同じVRM、衣装、GLSL、アニメーションクリップを使用する。ゲームのフィールドとVFXの本格改修は品質確認後に行う。

- 検証室では正面、側面、背面、顔アップを切り替えられる。ドラッグで回転、ホイールかピンチでズーム。速度ボタンは 1、0.5、0.25 倍。バーを動かすとその姿勢で止まる。画面右の四隅のアイコンでUIを隠し、背景をタップするか Esc で戻す。
- 比較資料は生成した目標画と旧版・確認版の実ゲーム画像を区別して表示する。外部画像は明示的に表示ボタンを押した場合のみ配信元に接続する。
- [評価と残課題](docs/QUALITY_REPORT.md) ・ [出典台帳](docs/references/SOURCES.md) ・ [現状監査](docs/VISUAL_RESEARCH.md) ・ [デザイン](docs/design.md) ・ [改修記録](docs/IMPROVEMENT_LOG.md) ・ [動作比較](docs/quality/frames/strike.png)
- Vercel での公開にはビルド済みの dist 全体を使用。確認用の一時URLには期限がある。アカウントで継続公開する際はこの版を含むブランチをインポートし、ルートをプロジェクト直下、フレームワークを Vite に指定する。引き継ぎ用の秘密リンクはリポジトリに保存しない。

## 検証室の再撮影

開発サーバーを起動した状態で以下を順番に実行する。docs/quality/baseline は旧版の記録として維持する。開発時のPNGと配信用WebPを区別する。FFmpeg は比較画像を再エンコードする場合のみ必要。

```sh
npm run quality
npm test
npm run capture
node tools/profile.mjs
node tools/review-assets.mjs
node tools/review-test.mjs
npm run build
npm run smoke
```

## ゲーム概要


銀髪の双剣使いセレナを操作して、草原の奥に浮かぶ星環へ向かう短編3DアクションRPG。通常敵4体を倒すと1体につきHPが125回復する。星環の守護者を倒すとクリア。

![星環の草原](docs/field.png)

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

Vercel はルートをプロジェクト直下にし、vercel.json を利用する。ビルドコマンドは npm run build、配信対象は dist。

- [システム仕様・初期値](docs/SYSTEM_SPEC.md)
- [素材とライセンス](docs/ASSET_LICENSES.md)
- [動作検証と既知の制約](docs/TEST_REPORT.md)

## 既存のゲーム撮影コマンド

[過去のv0.1とv0.2を比較](docs/comparison.png) ・ [全身](docs/front.png) ・ [必殺技のカットイン](docs/cinematic.png) ・ [発動](docs/ultimate.png)

初回は約6.6 MB の VRM を読み込む。スマートフォンでは低画質で開始する。星形の必殺技ボタンまたは R で、最初の戦闘から演出を確認できる。設定画面で画質を変更できる。

開発サーバーの起動中に次のコマンドで撮影と追加試験を実行できる。

```sh
npm run capture
node tools/profile.mjs
node tools/route.mjs
node tools/compare.mjs
```

撮影は開発用の固定ステップ制御を使う。比較画像には v0.1 時点の docs/before を使用。モデルの加工と再配布条件は docs/ASSET_LICENSES.md を参照。
