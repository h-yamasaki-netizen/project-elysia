# v0.5.2 開発環境の監査

2026-12-14 UTC。対象は [e010f4c](https://github.com/h-yamasaki-netizen/project-elysia/commit/e010f4c6ee5ecd7dd6bd46cfd5bab2860858a865) からの作業ブランチ。Node 24、npm ci、Linux 上の Chromium と SwiftShader。登録済み機能、外部配布物、実行結果を分けて記す。

|対象|確認経路と結果|今回の使い方|
|---|---|---|
|[OpenAI Game Studio](https://github.com/openai/plugins/tree/31d70cc1dabdeb08f4e12e9b2209de4d262e7f96/plugins/game-studio)|公式ソースを一時領域で確認。manifest は 0.1.2、MIT 表記、9つのスキル、画像用スクリプト3本。利用可能なスキル、接続ツール、プラグイン検索に該当する登録はなかった。|game-studio、three-webgl-game、game-playtest の公開手順を読んで適用。render_sprite_preview_sheet.py の引数処理と Pillow の読み込みを実行。ホストからプラグインとして直接起動はできない。|
|[OpenAI Skills](https://github.com/openai/skills)|現行READMEは廃止とpluginsへの移行を案内。[develop-web-game の過去版](https://github.com/openai/skills/tree/30444aed500c00c85294d12074f6e3ee794f808a/skills/.curated/develop-web-game) の手順、クライアントを確認。|Playwrightの参照先とChromiumのパスを環境に合わせる。固定時間の advanceTime と render_game_to_text を開発モードに接続。初期化完了を待って再試験し、2ステップ後に攻撃番号1、1段目、33.3msを確認。|
|imagegen|A〜Cで透過RGBAを1枚生成、目視で4領域を確認。Dで植生を追加。|斬線・閃光・煙・衝撃波を [同一アトラス](../assets/textures/aurora.webp) からサンプル。外部生成サービスとの契約なし。|
|[MCP for Blender](https://github.com/ahujasid/mcp-for-blender)|GPL-3.0。READMEと公開 addon.py のホスト設定とコード実行経路を確認。既定の localhost:9876 に加えバインド先の変更と任意のPython実行が可能。Blender 内の addon_utils にMCPアドオンなし。MCP用ツール登録、専用コマンドとも検出なし。|MCPセッションは未接続。アドオンをインストールせず、リスナーを起動していない。外部操作ポートなし。導入する場合は分離した環境で版と権限を監査し、ループバックに限定する。|
|Blender本体|4.3.2 を再確認。[検証スクリプト](../tools/verify-blender.py) で1ボーンの回転キーをGLBに出力し、空シーンへ再読込。2,040 bytes、1 animation、1 action。|非圧縮GLBの往復に成功。拡張キャッシュの書込制限とDraco非搭載の警告あり。これは動作試験用データ。ゲームのクリップは正規化骨格用に手付けした。|
|Playwright|ブラウザ操作、WebGL描画、CDPの複数接点、スクリーンショットを実行。|固定刻み、通常ループ、タッチエミュレーションを区別。実機のFPS・遅延は未評価。|

インストール状況はこのセッションに限る。検索結果は全配布物の一覧ではない。[プラグイン一覧](https://chatgpt.com/plugins) には別の環境向けの配布物がある可能性がある。

## ランタイムの選定

Three r187、Vite、TypeScript、Rapier、three-vrm、React HUD、Howler を維持。依存追加なし。CPU、描画回数、既存の時刻管理、配布許諾の観点から公開READMEとライセンス表示を比較した。下記は机上比較で、性能の優劣を実測したものではない。

|候補|利点と制約|判断|
|---|---|---|
|[three.quarks](https://github.com/Alchemist0823/three.quarks) MIT|エミッター、バッチ描画。剣先に正確に乗せる履歴と判定軌道は別に必要。|5組のプール、InstancedMesh、専用リボンで足りる範囲。比較デモで改善を実証できていないため導入見送り。|
|[postprocessing](https://github.com/pmndrs/postprocessing) Zlib|パスの統合に利点。Three/examplesのComposerと深度バッファを二系統で管理すると負荷が増える。|既存Composerに限定。低・中は直接描画。|
|[GSAP](https://github.com/greensock/GSAP) 独自ライセンス|時系列とイージングに強み。外部クロックが増え、ヒット停止と固定試験への橋渡しが必要。|攻撃時刻とカメラの減衰を自前で管理。ライセンスの組込適合性について判断不要。|
|[glTF Transform](https://github.com/donmccurdy/glTF-Transform) MIT|オフラインの圧縮、検査向き。VRMC拡張、表情の紐付け、画像インデックスを保持する追加試験が必要。|既存VRMと加工手順を維持。|

```sh
npm ci
blender --background --factory-startup --python-exit-code 1 -P tools/verify-blender.py
npm run dev -- --port 3000
# 別端末
node tools/echo.mjs
npm run integration
```

## Phase D の再現条件

Aの調査結果を引き継いだ。新規のツール接続や依存追加はない。手付けの正規化骨格キー、imagegen の透過植生、Three.jsの直接描画と既存の高画質合成、ローカルのPlaywrightとFFmpegを使った。[回帰試験と環境の制限](IMPLEMENTATION_REPORT.md) と [撮影条件](phase-d/README.md) を参照。
