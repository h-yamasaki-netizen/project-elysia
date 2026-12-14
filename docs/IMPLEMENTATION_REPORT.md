# PROJECT ELYSIA v0.5.2　Phase D 実装報告

2026年12月14日。[統合指示書](NEXT_TASK.md) に沿って [A〜Cの初段を提出](https://github.com/h-yamasaki-netizen/project-elysia/blob/885d5383db64f7fd0726a5f8746f55a1f1303fb6/docs/IMPLEMENTATION_REPORT.md) した後、続行依頼を受けて **クロススラッシュ、エクリプスブレイカー、藤の石橋** に対象を広げた。既存の通常連撃と小画面での表示も調整した。スキル2〜4の専用演出は今回の対象外。mainへはマージしていない。

|確認先|内容|
|---|---|
|[プレイする](https://snappy-rowan-o8ar50v.tmp.now/)|橋方向に進み、左クリックで初段、1で交差斬撃、Rで必殺。タッチでは攻撃、青い双剣、金の星の各ボタンを使う。必殺は開始時から使用できる。小型敵は1打で倒れるので2回の打撃はボスで確認しやすい。|
|[交差](https://snappy-rowan-o8ar50v.tmp.now/review.html?move=cross) ・ [必殺](https://snappy-rowan-o8ar50v.tmp.now/review.html?move=eclipse) ・ [初段](https://snappy-rowan-o8ar50v.tmp.now/review.html?move=first)|同時刻の改修前後を並べた撮影済みの画面。矢印キーやボタンで前後に送れる。交差は300〜600ms、必殺は1.5秒の視点変更と2.1〜2.6秒の2打を確認できる。|
|[3D検証室](https://snappy-rowan-o8ar50v.tmp.now/studio.html)|共通のVRMと初段のクリップを再生。顔、背面、初段の34.4%の姿勢を確認できる。|
|公開条件|Vercelの一時公開。**2026年12月14日12時53分46秒（日本時間）まで**。既存の一時URLにも同じ静的ビルドを反映。アカウントの本番プロジェクト、カスタムドメインは未変更。期限後は [ローカル起動](../README.md) または所有者のプロジェクトで再デプロイ。|
|ブランチ・変更一覧|[combat/v0.5.2-first-strike](https://github.com/h-yamasaki-netizen/project-elysia/tree/combat/v0.5.2-first-strike) ・ [取得時のmain e010f4cからの全差分](https://github.com/h-yamasaki-netizen/project-elysia/compare/e010f4c...combat/v0.5.2-first-strike)|
|今回の実装|[455aa29603ddf3efa7cb78e250b50299b68468cc](https://github.com/h-yamasaki-netizen/project-elysia/commit/455aa29603ddf3efa7cb78e250b50299b68468cc) 。比較元は [885d538](https://github.com/h-yamasaki-netizen/project-elysia/commit/885d5383db64f7fd0726a5f8746f55a1f1303fb6)。続くコミットは資料、比較動画、検証記録。|

![必殺技を同時刻で比較](phase-d/review-ultimate-1360.jpg)

### 期限に依存しない確認資料

|対象|改修前後|連続フレーム|比較動画|
|---|---|---|---|
|初段|[固定視点](screenshots/comparison.jpg) ・ [追従](screenshots/gameplay.jpg)|[83.3ms間隔の12枚](screenshots/after/side.jpg)|[0.25倍速](screenshots/comparison.mp4)|
|クロススラッシュ|[4組の比較](phase-d/cross.jpg)|[100ms間隔の11枚](phase-d/cross-frames.jpg)|[0.5倍速](phase-d/cross.mp4)|
|エクリプスブレイカー|[5組の比較](phase-d/eclipse.jpg)|[100ms間隔の33枚](phase-d/eclipse-frames.jpg)|[0.5倍速](phase-d/eclipse.mp4)|
|フィールドとタッチ|[石橋](phase-d/field.jpg)|[タッチ抜粋19枚](phase-d/phone/)|[試行別の差](phase-d/passes.jpg)|

[初段](screenshots/README.md) の比較元はmain、[スキルと必殺](phase-d/README.md) はPhase C。右側は今回の最終ビルドと同じソースのゲーム画面。動画は固定刻みの連番を並べた無音のMP4。通常の敵HPは166。必殺の比較撮影と2打の検査時だけ両版とも敵HPを500に上げた。

## D　主な変更

|ファイル|変更内容|
|---|---|
|assets/animations/steps.ts、motion.ts、src/hero.ts、assets/weapons/regalia.ts|交差と必殺の骨盤、胸、両足、肘、手首の専用キー。握りと抜きを修正。通常2〜5段は初段から左右の反転や時間の再配置を行い、既存の速度と威力を維持。|
|src/combat.ts、game.ts、assets/audio/synthesis.ts|交差を560から780msに変更。0.71mまでの踏み込みと234・380msの2打を同期。必殺は1720ms。932・1303msで2打。スローと停止を分離し、上昇音と低音、数字の座標更新、回避後の残留判定を検査。|
|src/camera.ts、render.ts、assets/vfx/arts.ts、aurora.ts、effects.ts|必殺の眼差し、青紫の光輪、広角の2打、通常復帰を一連の時間軸で管理。交差の残光、日食と星図、光柱と粒子を品質ごとに制御。2打命中時の必殺は実時間換算で約2.94秒。|
|assets/environment/valley.ts、grove.ts、contact.ts、assets/textures/wisteria.webp|開始地点から橋までを重点改修。藤、下草、風、花、床石と象嵌、勾配に沿う足元の影。外周の三角形を減らし、地形の高さと衝突を共通化。新しい透過植生は本作用にimagegenで生成。|
|src/style.css、review.html、src/review.ts、tools/、smoke.mjs、combat.test.mjs|小画面のHUDと描画面積上限、3技の同期比較、撮影と判定検証、高画質のGLSLエラー検知、公開先ファイルの照合。|

[実装仕様・時刻表](COMBAT_SPEC.md) ・ [調整ごとの記録](IMPROVEMENT_LOG.md) ・ [素材と許諾](ASSET_LICENSES.md) ・ [撮影手順](../README.md)

## 再試験結果

Linux、Node 24.22.3、npm 11.19.1、Playwright、Chromium 156、SwiftShader。固定時間の判定試験と通常ループの起動・操作を分けた。

|試験|確認結果|
|---|---|
|npm ci、node combat.test.mjs、npm run build|ローカルキャッシュを使い53パッケージ導入。時間軸、連打予約、回避、CD、5段を確認。型検査、3入口のビルド、再ビルドの全ファイル比較に成功。大きいチャンクとlucide-reactの指示に関する警告あり。|
|npm run integration|[初段](screenshots/measurements.json) は257msでHP166、258msで140。[交差](phase-d/measurements.json) は233msで166、234msで117、380msで68。命中から48ms後も攻撃時刻は234msで停止。1打後回避で117、空振り・遮蔽時は166のまま。|
|必殺の時間と復元|粗い間隔と120Hz分割の5時点のHPは両方とも500、500、290、80、80。攻撃時刻とヒット数も一致。入力後3.19秒のHUD・レイヤー・照明の復元、停止、死亡、リセットを確認。|
|npm test、node tools/route.mjs|高画質のシェーダーエラーを修正し再試験に成功。PCで移動、ジャンプ、突進、連打、ボス撃破、再開。タッチ3点で移動・攻撃と視点変化−0.25。別の通し試験で通常敵4体とボスを撃破、主人公HP853。|
|npm run capture、npm run quality、npm run sequence、node tools/phase-d.mjs|高画質と検証室5方向・34姿勢、初段19コマ、2技の前後各44コマ、タッチの抜粋を撮影。検証室でPCとタッチの再生、停止、拡大、打点へ移動を確認。|
|node tools/compare.mjs、sh tools/clip.sh、sh tools/phase-clips.sh|成功。画像と動画の抜粋を目視。剣先の沈み、手前の葉、橋の草、数字とHUDの位置を修正して再撮影。|
|npm run smoke、node tools/review-test.mjs|本番ビルドでタッチ低画質とPC高画質の起動・ヘルプ・高画質の必殺入力を確認。比較画面1360×800、844×390、390×844で選択・再生・送りを確認。|
|node tools/published.mjs|[公開ゲーム](quality/live/game.png) ・ [検証室](quality/live/viewer.png) ・ [比較](quality/live/review.png) でHTTP 200。実際にタッチ攻撃、顔の拡大と停止、技選択とコマ送りを実施。配信した143ファイルすべてのSHA-256がローカルの本番ビルドと一致。|

### 描画

node tools/profile.mjs で開始位置の1描画を測定。影を含み後処理を除く。Phase Cは提出時の計測値。カメラと背景を含めた差。

|画質|Cの描画回数 / 三角形|Dの描画回数 / 三角形|三角形の変化|
|---|---:|---:|---:|
|高|195 / 919,696|200 / 810,611|−11.9%|
|中|182 / 877,122|187 / 766,111|−12.7%|
|低|110 / 538,226|115 / 410,004|−23.8%|

描画回数は各5回増えた。配信物は比較連番を含め約32.5MiB。公開版での連続3回の描画コールバック間隔は約817、1117、933ms。ソフトウェア描画では画面取得時にReadPixelsの待機警告が出た。実GPUのフレームレートは推定できない。

## 残課題

- [画面を根拠とする開発側の評価](QUALITY_REPORT.md) は **79 / 100**。目標85点には届いていない。特に振り抜きの長さ、接写から広角への切り替え、人物と光柱の重なりをレビューしてほしい。
- 急な坂と方向転換での支持脚、髪と肩や裾の干渉、複数の敵が重なるときの発光、傾斜面に対して水平な魔法陣に調整の余地がある。初段の刃線分判定とスキルの範囲判定は別。後続段は派生クリップ。
- iOS Safari、Android ChromeとPCの実GPUでフレーム時間、発熱、入力遅延、効果音とのずれを測る必要がある。恒久公開には所有者によるVercelの引き継ぎか再デプロイが必要。mainのマージは別途承認が必要。
- 指定のref.jpg、grid.jpg、elysia_ultimate.jpg、elysia_combat.jpg、elysia_movement.jpgは未受領。代わりにAで観察した画面、会話の3枚と今回の実画面を参照。第三者のゲーム画面と引き継ぎ用情報は配信物にもGitにも収録していない。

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
