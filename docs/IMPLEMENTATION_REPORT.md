# PROJECT ELYSIA v0.5.2　初段レビュー

2026-12-14 UTC。対象は [統合指示書](NEXT_TASK.md) の Phase A〜C。セレナ、走行・回避・通常攻撃の初段、飛行する近接敵1体を主に確認した。既存のコンボ・スキル・ボス・HUDを維持した。全スキル、必殺技の新規クリップや専用VFX、背景の本制作、実機最適化は承認後のDに残した。

|項目|内容|
|---|---|
|比較元|[main e010f4c](https://github.com/h-yamasaki-netizen/project-elysia/commit/e010f4c6ee5ecd7dd6bd46cfd5bab2860858a865) の v0.2.0|
|改修ブランチ|[combat/v0.5.2-first-strike](https://github.com/h-yamasaki-netizen/project-elysia/tree/combat/v0.5.2-first-strike) 。mainへのマージなし|
|実装履歴|[3eaf41c](https://github.com/h-yamasaki-netizen/project-elysia/commit/3eaf41c3538d82f23bd05c682f0a31c174f4bdf6) 初段と検証機能、[bf055dc](https://github.com/h-yamasaki-netizen/project-elysia/commit/bf055dc93ae98aacdc0c93423ef1c710c7f7d054) 配信サイズと公開確認。続くコミットは資料と計測記録|
|差分|[mainの取得時点からの変更ファイル](https://github.com/h-yamasaki-netizen/project-elysia/compare/e010f4c...combat/v0.5.2-first-strike)|
|確認URL|[左右同期比較](https://nimble-charcoal-t15max2.tmp.now/review.html) ・ [ゲーム](https://nimble-charcoal-t15max2.tmp.now/) ・ [キャラクター検証室](https://nimble-charcoal-t15max2.tmp.now/studio.html)|
|公開範囲|Vercel CLI 69.1.0 による一時公開。期限は2026年12月14日 12時13分37秒 JST。既存の本番プロジェクト、ドメイン、mainの設定は変更していない。期限後は [README](../README.md) からローカルで再現できる。|

## 先に見る場所

1. 比較ページの **固定視点** で167ms、250ms、333ms、417msの前後を確認する。両画面とも同じ1回の入力。旧版に対して攻撃の打点は約88ms遅く、復帰は長い。0.5倍で肩・腰・右足を追える。
2. **追従カメラ** で火花と敵HP、主人公の頭が重なっていないかを見る。ゲームでは橋方向へ進んで左クリックか双剣ボタンを短く押す。長押しで既存コンボに接続する。
3. 検証室で「通常攻撃」を選び、スライダーを約34%へ。厳密な時刻には開発版の [Combat Lab](http://localhost:3000/?lab) の「命中位置」を使う。判定とVFXを個別に切り替える。公開サイトの比較ページは撮影済みの画像で、開発用の内部操作を公開していない。

[同時刻比較](screenshots/comparison.jpg) ｜ [追従画面](screenshots/gameplay.jpg) ｜ [動画](screenshots/comparison.mp4) ｜ [旧版12枚](screenshots/before/side.jpg) ｜ [改修版12枚](screenshots/after/side.jpg) ｜ [検証室](screenshots/after/lab.jpg) ｜ [撮影条件](screenshots/README.md)

![通常攻撃の比較](screenshots/review-1360.jpg)

## A　調査と準備

- [BREAKの技術・品質比較](BENCHMARK_BREAK.md)。公開Sandboxを操作し、移動・通常攻撃・横ダッシュ・MOONCUTを連続撮影。第三者のコードや画面素材の転載なし。Steamはストアにエラーがあり、コミュニティの静止画を参照した。[参照範囲](references/SOURCES.md) に未確認資料も記録。
- [開発環境](DEV_ENVIRONMENT_AUDIT.md)。公式Game Studioの配布物とgame-playtest等の手順を確認。登録スキルとしての直接呼出とBlender MCP接続は不可。ローカルのPlaywright、過去版develop-web-gameクライアント、imagegen、Blender 4.3.2のヘッドレスGLB書出し・再読込を使用。アドオン外部ポートは開放していない。
- [調達・制作](ASSET_PIPELINE.md) と [素材台帳](ASSET_LICENSES.md)。pixivの加工再配布可能なVRM、同プロジェクトの衣装・髪・双剣、今回手付けのキー、新規透過アトラスを使用。有料サービス・外部アカウント契約、依存追加なし。

## B / C　ゲームの変更

|主なファイル|実装した内容|
|---|---|
|assets/animations/steps.ts、motion.ts、src/hero.ts|脚・腰・胴・手の手付けキーを正規化骨格の位置・Quaternionトラックに変換。二関節IK、移動距離による位相、回避・着地・被弾の時間補正。|
|assets/characters、assets/weapons/regalia.ts、assets/textures/astral.ts|本プロジェクトの検証ブランチから投影用の形状補正、追加の房・裾・金具・生地模様・指に追従する双剣を移植。元のVRMファイルの変更なし。|
|src/combat.ts、game.ts、ai.ts、assets/enemies/guardian.ts|初段の基準時計、攻撃ID、踏み込み、キャンセルと連打予約、遮蔽、重複防止、命中時の敵硬直・色・音・数字・停止を統合。|
|src/camera.ts、render.ts、main.tsx|減衰追従、肩越しの構図、Rapier遮蔽、減衰振動、揺れ軽減設定、必殺のショット制御を分離。深度と高輝度の処理を調整。|
|assets/vfx/aurora.ts、effects.ts、assets/textures/aurora.webp|両端を実測した曲面、時間で消える発光、接触点に出る暖色の破片と衝撃波、残像のGPUスキニング。|
|src/lab.ts、studio.html、review.html、src/studio.*、src/review.ts、vite.config.ts、tools/|開発専用ラボ、共通VRM検証室、公開比較、連番撮影、自動回帰、配信照合。|

[仕様と時刻表](COMBAT_SPEC.md) ・ [見た目の方針](design.md) ・ [試作3稿](screenshots/passes.jpg) ・ [修正ログ](IMPROVEMENT_LOG.md)

## 試験結果

Linux、Node 24.22.3、npm 11.19.1、Chromium 156、Playwright、SwiftShader。固定試験はシミュレーションを指定した秒数進めた。実時間のループとタッチエミュレーションは別に確認した。

|試験|結果|
|---|---|
|npm ci、npm run build、node combat.test.mjs|成功。ローカルのnpmキャッシュを使用。3入口を出力。初段の全イベント通過、予約、回避無敵、5段、スキル回数とCD、死亡を検査。ビルドに大きいチャンクとライブラリ指示の警告あり。|
|npm test|成功。PC移動、ジャンプ、突進、長押し、画質、ボス撃破、再開とタッチ3点同時操作。タッチ時は攻撃と移動中にyawが−0.25に変化。|
|npm run integration|成功。[測定値](screenshots/measurements.json)。257msで敵166、258msに140。停止48ms後まで攻撃時刻と軌跡の描画数は同じ。空振り・回避・壁越しは166、命中演出0。15入力でも次段は1件。350ms一括と120Hz分割の攻撃時刻は0.301秒。遮蔽時カメラZは1.83、解除後3.44。死亡でHUD即復元、1.5秒後の画角50.995°。揺れ軽減とラボの各操作も確認。|
|node tools/route.mjs|成功。開幕から敵4体とボス全てのHPが0、勝利、主人公HP853。|
|npm run capture、npm run sequence、node tools/profile.mjs、node tools/compare.mjs|成功。屋外、正面、顔、移動、回避、初段、既存必殺を撮影。撮影後に比較表を目視し繰り返し修正。|
|npm run smoke、node tools/review-test.mjs|成功。ビルド済みゲームで操作説明の開閉。比較ページは1360×800、844×390、390×844で操作。|
|公式クライアント、Blender|初回は入力がロードより早かった。ゲーム初期化を待つよう調整し再実行。2ステップ後に攻撃番号1、1段目、33.3ms。[GLB試験](../tools/verify-blender.py) は1クリップを再読込。|
|npm run quality|成功。検証室の正面・顔・側面・背面・斜めと、歩行8、走行8、回避8、初段10の[連続姿勢](quality/current/)を取得。開発中の再読込と重なった試行を除き、固定した本番ビルドで一式を再実行した。PCとタッチで一時停止、速度、向き、ズーム、シークを確認。両方とも打点の位相は0.344。操作試験はCSS幅1440、844、390、DPR 0.67、連続姿勢は704×512、DPR 1。|
|node tools/published.mjs|公開先の[ゲーム](quality/live/game.png)、[検証室](quality/live/viewer.png)、[比較ページ](quality/live/review.png) は全てHTTP 200。タッチでヘルプの開閉と攻撃、顔の寄り、比較の250→333msのコマ送りと画像のデコードを確認。HTML、配信用素材、ライセンス等54件を手元のdistとSHA-256で照合して全て一致。ブラウザのページエラーとコンソールエラーなし。|

## 描画負荷と制約

開始地点での直接描画1回。影を含み、ポストプロセスを除く。旧版は [v0.2計測記録](TEST_REPORT.md) から引用。衣装やカメラも変わったため、増分すべてをVFXに帰することはできない。

|画質|旧版の描画回数 / 三角形|今回の描画回数 / 三角形|
|---|---:|---:|
|高|192 / 820,272|195 / 919,696|
|中|179 / 777,698|182 / 877,122|
|低|107 / 485,378|110 / 538,226|

- 残像1体の生成処理を [echo.mjs](../tools/echo.mjs) と同じ手順で各11回、初回も含めて比較した。CPUで頂点を変換する旧方式は中央値29.5ms、ボーン行列を保存しGPU側で変換する方式は1.7ms。JavaScriptの関数が戻るまでの時間で、描画完了やフレーム全体の時間を含まない。
- 公開版を同時検証中のソフトウェアWebGLで測った連続3回の描画コールバック間隔は約2150、2683、2267ms。画面取得時にはReadPixelsの待機警告も発生した。この環境で実時間プレイの滑らかさは評価できない。比較動画は固定刻みの画像を並べた無音の動画。PCの60fpsとスマホの30〜60fpsは未確認。
- 配信ビルドは比較ページの画像を含めて約20MiB。比較用連番は比較ページからのみ参照。Vercelの引き継ぎ用情報はリポジトリに含めていない。

## 残課題と確認をお願いしたい点

[根拠画像付きの暫定評価](QUALITY_REPORT.md) は **72 / 100**。目標の85点には届いていない。

1. 改修前後で、踏み込みの重さ、258msの打点、振り抜き後の残光、肩越しの見通しを確認してほしい。ゲームでは短押しと長押しを比較できる。次段へつながる最速時刻は490ms。
2. 平地の走行支持期の2点で足首の前後差は推定約3mm、上下差は約30mm。坂や急旋回の足滑り、髪と肩・裾と脚の干渉、複数同時ヒット時の露出、壁際の追従には追加の確認と調整が必要。判定は打点付近の線分で、攻撃窓全体の連続衝突ではない。
3. iOS Safari、Android Chrome、PCの実GPUで操作遅延・フレーム時間・発熱と音の聞こえ方を計測する必要がある。実機音声と映像のずれは未評価。
4. 指定画像 ref.jpg、grid.jpg、elysia_ultimate.jpg、elysia_combat.jpg、elysia_movement.jpg は今回未受領。入手後は会話の3枚と区別し、同条件で比較する。恒久公開にはVercelの所有者によるプロジェクト引き継ぎか、接続済みアカウントへの再デプロイが必要。
5. ユーザーによるB/Cの品質確認と承認まで、Phase Dの本制作、全スキルへの展開、mainへのマージは行わない。
