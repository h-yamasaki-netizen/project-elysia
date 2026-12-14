# PROJECT ELYSIA — 統合改修指示 v0.5.2
v0.4.5 / v0.5 / v0.5.1 を置換する。既存 v0.2.0 を基準とし、機能追加より品質を優先。改修ブランチを作成し main に無断マージしない。

## 1. 参考と環境
- 技術ベンチマーク BREAK: https://action-3d.cheekygleam4096.chatgpt.site/
- 現行公開版: https://flying-jade-6u6fi21.tmp.now
- 画像参考: https://store.steampowered.com/app/3681810/ ; https://steamcommunity.com/app/3681810/screenshots/
- ユーザー提供 ref.jpg, grid.jpg, elysia_ultimate.jpg, elysia_combat.jpg, elysia_movement.jpg があれば最優先。未添付なら要求する。X/YouTube を必須にしない。
- BREAK をブラウザで実際に操作し、移動・攻撃・回避・特殊攻撃の連続フレームを比較。公開 HTML/JS/通信から確認できる技術のみ記録。素材・コードの無断流用禁止。アクセス不能なら明記し独自実装を継続。
- https://github.com/openai/plugins/tree/main/plugins/game-studio と https://github.com/openai/skills を調査。Game Studio、imagegen、ゲームテストスキルが実際に呼び出せるか検証。clone だけを導入成功としない。
- https://github.com/ahujasid/mcp-for-blender を調査。Blender 本体・アドオン・MCP 接続・GLB 書き出しを検証。第三者コードと権限を確認、操作ポート外部公開禁止。不可なら Blender headless Python を検証。既存台帳には Blender 4.3.2 確認済みとの記載があるが現在環境で再確認。
- Three.js、Rapier、three-vrm、React、Howler、Playwright は導入済み。R3F/Drei への移行は不要。候補 https://github.com/Alchemist0823/three.quarks ; https://github.com/pmndrs/postprocessing ; https://github.com/greensock/GSAP ; https://github.com/donmccurdy/glTF-Transform を比較し必要なものだけ導入。既存 EffectComposer と二重化しない。
- 素材候補 https://www.mixamo.com/ ; https://hub.vroid.com/ ; https://polyhaven.com/ ; https://ambientcg.com/ ; https://www.meshy.ai/ ; https://www.tripo3d.ai/ 。利用条件・再配布条件を個別確認。有料契約・購入は事前承認。取得不能なら具体的な素材名・URL・形式・配置先を提示。簡易素材で品質達成を宣言しない。

## 2. コード監査に基づく修正
### P0 モーション
assets/animations/motion.ts の pose() は sin/cos で関節を生成し、41サンプルの1秒クリップにしている。AnimationMixer は既存なので再利用し、主攻撃・走行・回避を専用の作者制作/モーション素材または Blender で制作したキーフレームへ置換。VRM normalized bones にリターゲットし、骨格方向・手の握り・武器軸・足接地を検証。移動速度に合わせた歩幅、接地IK、腰の移動、踏み込み、予備動作、振り抜き、復帰を実装。現在 dodge の真偽値入力や hit/land の時間変換、クロスフェード、clip の終了境界も監査。単なるサンプル数増加は禁止。
### P0 戦闘同期
src/combat.ts は通常攻撃0.37秒（5段目+0.16秒）、必殺技1.65秒、正規化 beats による命中。src/game.ts の strike() は命中イベントで斬撃を生成し、移動・アニメーション・VFX の更新順が独立。CombatTimeline を単一の攻撃時刻の基準とし、attack ID、clip、windup、active、recovery、cancel window、root displacement、trail on/off、hit event、audio、camera cue をデータ化。まず通常攻撃1種類を0.65〜0.8秒程度の初期値で調整（参考動画から計測した値ではない）。例: 0–150ms 構え、100–240ms 踏み込み、150–340ms 振り抜き、240–290ms 命中窓、340–750ms 復帰。実クリップに合わせ修正。命中判定は武器軌跡/適切な範囲と遮蔽、攻撃ID・敵ID・hit index で重複防止。空振りでは命中VFX/ヒットストップなし。既存コンボ・CD・回避・敵AI・HPの回帰試験維持。freeze は既存49msを出発点とし、実時間とゲーム時間を分離。固定ステップの途中で複数イベントを飛ばさない。
### P0 カメラ
src/game.ts step() の camera.position.copy(focus)、毎ステップ Math.random() の shake、close 分岐による直接顔アップを CameraDirector へ分離。通常追従は位置・注視点・FOVを独立した減衰補間、遮蔽は既存 Rapier raycast を活用し縮退/復帰を滑らかに。戦闘では敵とプレイヤーを画角に保持、入力優先、過剰な自動旋回禁止。シェイクは時間連続の減衰ノイズまたはインパルスを加算し基準位置に累積しない。必殺技は CinematicDirector でショット、注視点、FOV、補間、HUD、時間倍率を管理。3秒前後を初期案とし構え→顔/武器→振り抜き→広角命中→余韻→滑らかな復帰。終了・中断・死亡・リスタートで確実に復元。スマホに揺れ軽減設定。
### P1 VFX
assets/vfx/effects.ts の trail() は12点固定でサブステップ依存、停止時に即非表示。武器の根元/先端を姿勢更新後にサンプルし、時刻付き履歴、寿命・幅・透明度・UV・残光で制御。ヒット停止中の重複サンプルを避ける。wave() の数式アークを専用斬撃テクスチャ＋曲面メッシュ＋コア/外縁/残光へ発展。命中位置に火花、閃光、短い衝撃波、敵リアクションを同期。three.quarks は比較デモで効果がある場合採用。echo() のCPUスキニング負荷を測定し必要なら簡略化。粒子プール、寿命、破棄、描画上限を管理。imagegen が利用可能なら透過斬撃・火花・煙・衝撃波のオリジナル素材を制作し実際に使用。白飛び・キャラクター遮蔽を防止。低画質でも主要斬撃の形状を維持。
### P1 キャラクター
src/hero.ts は pixiv VRM サンプルを読み込み MeshLambertMaterial と独自シェーダーへ置換し、assets/weapons/regalia.ts の衣装を追加。素材台帳を確認し、専用の衣装・武器メッシュとテクスチャを優先。MToon と現行 shader を同一照明で比較し、表情・spring bone・捻り制約・輪郭・透明素材を保持。顔アップ、正面、背面、側面、攻撃姿勢で確認。髪と肩、衣装の干渉を修正。適切な素材なしに商用品質を主張しない。
### P1 描画・背景
src/render.ts は既存 EffectComposer、UnrealBloomPass、独自 depth grade、FXAA、4x2環境テクスチャを使用。高画質のみ composer、低中は直接描画。既存と新構成をA/B比較し、選択的Bloom、色調、接地影、環境光、必要時のみDOFを採用。深度テクスチャの参照タイミング、near/far、resize時の破棄、色空間を検証。低中画質にも軽量な主要VFX表現を残す。assets/environment/valley.ts の手続き生成を活かしつつ、近景の草木・岩・地面・遺跡をライセンス確認済み素材で改善。小規模戦闘エリアに集中。既存フィールド全体を破壊しない。

## 3. 検証・段階的実装
A: 環境監査、BREAK調査、既存撮影、素材調達経路の確立。ツール利用不可は代替策で進める。
B: キャラクター1体・走行・通常攻撃1種類・敵1体の縦切りデモ。既存 /?test と capture.mjs を再利用し Combat Lab を開発専用に追加（再生/停止/コマ送り/速度/カメラ/VFX/判定/タイムライン）。同一条件で撮影。
C: 通常攻撃のモーション、命中、VFX、音、カメラを統合し、空振り/命中/回避/連打を検証。改善前後の連続フレームを約60〜100ms間隔で撮影。視覚評価が可能なら少なくとも2回改善し差分を記録。B/Cの品質をユーザーが確認できる状態で一度報告する。未承認のまま全スキルへ展開しない。
D（承認後）: スキル1種類、必殺技1種類、背景1箇所、残り既存機能への展開、スマホ最適化。
既存の npm ci、npm run build、node combat.test.mjs、npm test、npm run smoke、npm run capture、tools/profile.mjs、tools/route.mjs、tools/compare.mjs を必要に応じて更新し実行。固定ステップと実時間プレイを区別。ソフトウェアWebGLのFPSを実機性能としない。iOS実機未検証は明記。既存の通常ゲームと操作を維持し、DB/オンライン/育成追加は禁止。

## 4. 成果物と連携
docs/DEV_ENVIRONMENT_AUDIT.md、docs/BENCHMARK_BREAK.md、docs/ASSET_PIPELINE.md、docs/COMBAT_SPEC.md、docs/design.md、docs/QUALITY_REPORT.md、docs/ASSET_LICENSES.md、docs/IMPLEMENTATION_REPORT.md を更新または作成。docs/screenshots/before, after に比較画像、連続フレーム、撮影条件を保存。AGENTS.md に継続ルールを追記。
報告にはブランチ/commit、変更ファイル、素材出典と許諾、利用できたツール、実際のテスト結果、未達、ユーザーに必要な作業、動作URL（公開可能な場合）を含める。
品質判定: 足滑り、腕だけの攻撃、武器ずれ、斬撃と命中の不一致、急なカメラ移動、白飛び、簡易素材のままを合格としない。参考画像と実際の画面を比較し、視覚確認できない場合は未評価とする。ビルド成功だけでは完成ではない。最終承認はユーザー。
