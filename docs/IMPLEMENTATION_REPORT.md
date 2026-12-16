# v0.7.4　セレナの造形と動作

[実装報告と残課題](v074/IMPLEMENTATION_REPORT.md) ・ [スマホ比較室、動作映像、GLB、編集用Blender](v074/README.md)

---

# v0.7.1　セレナの全身と握り

[報告書と検証URL](v071/IMPLEMENTATION_REPORT.md) ・ [Blender原型・GLBと再現手順](v071/README.md) ・ [比較用の連番](v071/motion.png)。専用ブランチで顔Cと旧版を維持し、ゲーム本体への適用を保留しています。

---

# PROJECT ELYSIA v0.7　セレナ全身

[実装・検証報告](v07/IMPLEMENTATION_REPORT.md) ・ [3D検証室とモデル](v07/README.md) ・ [全身比較](v07/turn.png) ・ [顔と髪](v07/portrait.png) ・ [制作の経緯](v07/passes.png)。[指示書](NEXT_TASK_V07.md)に基づき、承認済みの顔Cを保全して2版を制作。全身の承認前につきゲームは保全。

---

# PROJECT ELYSIA v0.6.3　セレナの目と輪郭

[実装・検証報告](v063/IMPLEMENTATION_REPORT.md) ・ [検証室と原型の入手](v063/README.md) ・ [改修前後の比較](v063/comparison.png) ・ [曲線と部位](v063/masks.png) ・ [輪郭差](v063/jaw.png)

[3D検証室](https://rapid-quasar-ezvda6n.tmp.now/) の公開期限は2026年12月14日22時55分19秒（日本時間）。[指示書](NEXT_TASK_V063.md)の顔のみを対象とし、ゲームへの組み込みを保留。

---

# PROJECT ELYSIA v0.6.2　セレナの顔

[実装報告](v062/IMPLEMENTATION_REPORT.md) ・ [検証室の起動とA/Bの原型](v062/README.md) ・ [4方向](v062/comparison.png) ・ [重ね合わせ](v062/overlay.png) ・ [原画6点](references/serena/)

[3D検証室](https://rapid-marimba-kf6w43p.tmp.now/) の公開期限は2026年12月14日21時48分14秒（日本時間）。[指示書](NEXT_TASK_V062.md) に従い、髪なし頭部を2案作成。顔の承認待ち。

---

# PROJECT ELYSIA v0.6.1　Phase A

[髪なし頭部の実装報告](v061/IMPLEMENTATION_REPORT.md) ・ [BlenderとGLB、起動手順](v061/README.md) ・ [設計線と旧2版の比較](v061/comparison.jpg) ・ [素材台帳](v061/ASSET_LICENSES.md)

[検証室](https://brisk-aspen-bw52c0n.tmp.now/) の公開期限は2026年12月14日19時13分38秒（日本時間）。[指示書](NEXT_TASK_V061.md) に従い、承認前の作業は頭部のみ。ゲームは以下のv0.6を維持した。

---

# PROJECT ELYSIA v0.6　実装報告

2026年12月14日。対象は [NEXT_TASK_V06.md](NEXT_TASK_V06.md) の P0、P1、P2の走行と初段、P3の通常敵A、および比較と動作試験。**評価用の小規模戦闘デモ。操作応答と造形の品質は継続検証中。**

- 取得元 [combat/v0.5.2-first-strike の 7895cdd](https://github.com/h-yamasaki-netizen/project-elysia/commit/7895cddac31179658de00c812bf29c814eeca08a)。[前回の記録](https://github.com/h-yamasaki-netizen/project-elysia/blob/7895cdd/docs/IMPLEMENTATION_REPORT.md) と Phase D のスキル・必殺を維持した。
- 改修先 [art/v0.6-serena-response](https://github.com/h-yamasaki-netizen/project-elysia/tree/art/v0.6-serena-response)。ゲーム実装と配信の基準は [1fde2f0](https://github.com/h-yamasaki-netizen/project-elysia/commit/1fde2f08a0f395163dfac7753f2ef7c1c0c16f23)。後続コミットは資料と検証ツール。main（e010f4c）にはマージしていない。
- [比較資料と3Dファイル](v06/README.md) ・ [性能報告](PERFORMANCE_REPORT.md) ・ [品質評価](QUALITY_REPORT.md) ・ [制作工程](ASSET_PIPELINE.md) ・ [素材台帳](ASSET_LICENSES.md)

## 実際に動かす

[ゲーム](https://fleet-bayou-0auj6ns.tmp.now/) ・ [初段を同じコマで比較](https://fleet-bayou-0auj6ns.tmp.now/review.html?move=first) ・ [設計図](https://fleet-bayou-0auj6ns.tmp.now/review.html?move=first#design) ・ [3D検証室](https://fleet-bayou-0auj6ns.tmp.now/studio.html) ・ [実機計測とJSON保存](https://fleet-bayou-0auj6ns.tmp.now/?perf)

Vercel の一時公開。**期限は2026年12月14日 15時16分22秒ごろ（日本時間、UTC 06:16:22）**。既存の本番環境は更新していない。期限後も [起動手順](../README.md) とGit内の比較資料を利用できる。ビルドした dist のみを配信。公開先で3ページのHTTP 200と全154ファイルのSHA-256一致を確認し、計測ページでJSONを保存した。[公開画面](v06/live/game.png) ・ [顔アップ](v06/live/viewer.png) ・ [コマ送り](v06/live/review.png) ・ [計測表示](v06/live/metrics.jpg)

石橋へ進み、紅い結晶を背負った魔晶獣に近づいて通常攻撃。横からの比較ページでは250 ms、333 ms、417 msを切り替えると接触前、命中、残光の違いが見える。検証室では「モデル検証」からLOD、骨格、ワイヤーと表情を選び、通常攻撃を34.4%で停止できる。

![実ゲームの初段の比較](v06/comparison.jpg)

## 変更と実測

|対象|変更|確認結果|
|---|---|---|
|P0 入力|視点の減衰、移動の旋回・停止、短い姿勢遷移、行動時のHUD更新、回避終了前120 msの1件予約、指ごとの所有権|[最初の1/60秒の追従](v06/after/response.json) が37.3%→72.8%。命中後の有効な回避では49 ms停止を解除。3本指のうち視点だけを離しても移動と攻撃を維持。|
|P0 負荷|専用LOD、UVと材質の集約、敵の距離判定、遠景と描画順、重複更新の削減|低画質410,004面・115回→191,312面・42回。高画質810,611面・200回→620,411面・96回。影込み、後処理除外。|
|P1 セレナ|[四方向図](v06/design/serena.png) と [頭部](v06/design/head.png)・[装具](v06/design/parts.png) を基に、専用の顔・髪・衣装・手指・ソケットとトゥーン表現を制作|[原型](../assets/characters/Serena06.blend) と [配信用GLB](../assets/characters/Serena06.glb)。高56,918面、低20,928面、59関節、4モーフ。旧VRMは配信せず、旧版再現用に保存。|
|P2 走行と初段|[Blenderの2アクション](../tools/model/moves.py) を同一の mixer で再生。移動距離で走行位相を進め、停止・旋回で上半身の重心を調整。前進は物理側だけに適用|[走行](v06/run.jpg) は支持脚の前後変位幅約4.65 mm（平地換算）。[初段](v06/strike.jpg) は258 msに1回命中。判定、残光、効果音、カメラは既存の戦闘時刻を共有。|
|P3 魔晶獣|[多方向図](v06/design/beast.png) から通常敵Aの2体に同じ四足の専用モデルを配置。HP166、既存AIの予兆840 msと接触判定を接続|[原型](../assets/enemies/Vesper.blend) と [配信用GLB](../assets/enemies/Vesper.glb)。高12,684面、低4,658面、18関節、6動作。[予兆から撃破](v06/beast.jpg) で530・765 msに警告あり、848 ms時点でプレイヤーHP1,132。|
|P4 検証|新ソケットで既存トレイルと残像を更新。顔の追従位置、発光、向きを新リグに接続。比較画面と検証室を再利用|[通常追従](v06/gameplay.jpg) ・ [動画](v06/first.mp4) ・ [開発ラボ](v06/after/lab.jpg) ・ [スマホ相当](v06/after/touch.jpg)。スキル1・必殺の過去比較にはアーカイブと表示。|

### 操作遅延の判定

Chromium の通常 rAF、低画質、ソフトウェア WebGL。イベントから描画提出の中央値は PC 入力 775.4→445.7 ms、タッチ 1,403.6→666.5 ms。平均はそれぞれ 1.38→2.46 FPS、1.60→2.94 FPS。PC側のCPU更新p99は 15.9→77.6 ms に悪化。**描画量は暫定予算内。50 ms、60/30 FPSは未達。** 実機GPU、端末の表示遅延、音の聴感、熱安定性は未測定。[測定条件・生データ・分位点](PERFORMANCE_REPORT.md)

### 制作方式の制約

この環境で Astra と Blender MCP は利用できず、Nano Banana 3 の専用接続も確認できなかった。添付の工程を参考に、Imagegen で4枚の設計画を生成。設計画を Blender 4.3.2 へ読み込み、座標・曲面・モーションを Python で新規設計した。画像からの自動3D復元ではない。外部有料API、素材契約、別作品のデータは使用していない。[既存のBREAK調査](BENCHMARK_BREAK.md) から、動作の間に背景が見える余白、予兆・打点・余韻の判読を比較基準にした。外部動画の再解析は行っていない。

## 回帰検証

Node 24.22.3、Playwright 1.66.0、Linux Chromium 156、SwiftShader。試験の実行順は [README](../README.md) を参照。

|試験|結果|
|---|---|
|npm ci、npm run build、node combat.test.mjs|成功。Vite のチャンクサイズと lucide-react のディレクティブ警告あり。|
|BlenderのGLB往復、node tools/verify-assets.mjs|試験用1動作と実モデル2体で成功。Draco不在の警告あり。非圧縮GLBを再読込し、再出力した両GLBのSHA-256も一致。|
|npm test、node tools/route.mjs|成功。移動加速を変更した稿はボスHP294で敗北。旧新ログを比較し、別の敵の攻撃時刻をずらした加速だけ従来値に戻した。試験条件は据え置き。再試験はボスHP0、自HP259、再起動後1,200。通常の全敵経路でも自HP853で勝利。|
|npm run integration、node tools/response-test.mjs|成功。[固定刻み](v06/after/combat.json) の命中・空振り・遮蔽・停止・キャンセル・連打・復帰、[スキルと必殺](v06/after/arts-timing.json) の2打と中断を確認。|
|node tools/live-controls.mjs、node tools/frame-test.mjs|実時間の[空振り・命中・回避・連打とタッチ](v06/after/live-controls.json)、通常ブラウザ入力を計測。性能合格とは別に判定。|
|npm run capture、npm run quality、npm run sequence、study・profile・compare・clip|成功。実画像、モーション連番、無音MP4と数値を収録し、目視で修正。|
|npm run smoke、node tools/review-test.mjs|配信用ビルドでタッチ低画質・デスクトップ高画質が成功。比較ページは1360×800、844×390、390×844で9枚の資料、コマ送り、再生と表示幅を確認。|
|公開先での published.mjs と check-meter.mjs|3画面を操作し、計測ページの攻撃後JSONに入力とフレームの記録を確認。|

## 残課題と判断

[暫定77 / 100](QUALITY_REPORT.md)。最終判断はユーザーに委ねる。実機での入力配信待ち・GPU時間の測定、顔と肩の変形、毛先と裾の干渉、坂と急停止の接地、魔晶獣の着地の重さが残る。回避・歩行の既存クリップや派生コンボの全段新作化、通常敵B・ボス・その他の技への展開は未実施。承認後の対象とする。

## セレナ v0.8.1

[実装結果と動画](v081/REPORT.md)・[造形の比較と測定](v081/MEASUREMENTS.md)・[編集と再生成](v081/README.md) に記録。検証室とモデルを独立して追加し、旧版の制作元とゲーム本体を維持した。
