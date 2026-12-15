# 開発者向けガイド

- Node.js 24 と npm ci を使用。ソースは src と assets、配信ファイルは public。dist は npm run build で再生成する。
- src/combat.ts はブラウザ非依存。攻撃の時間や回数を変更したら combat.test.mjs の期待値も確認する。
- src/game.ts がシミュレーションと入力を管理する。React から毎フレームのゲーム状態を書き換えない。HUD 表示は src/main.tsx と src/style.css に集約する。
- 形状を追加するときは assets/enemies/guardian.ts の関節ごとの結合、assets/environment/valley.ts のインスタンス描画を活用する。星形装飾は node gem.mjs で再生成できる。素材の出所と条件を docs/ASSET_LICENSES.md に残す。
- npm run build と node combat.test.mjs を実行する。画面や入力の変更は README の npm test と npm run smoke でも確認し、docs 内のキャプチャと検証記録を更新する。
- 開発専用の固定ステップ検証は /?test を使用する。通常の動作確認には / を使用する。設定変更時は画質が localStorage に残る。
- v0.2 の姿勢と必殺技は npm run capture、負荷と移動中の画面は node tools/profile.mjs で確認する。VRM 加工手順と許諾は docs/ASSET_LICENSES.md を参照する。

## v0.4 キャラクター品質の継続検証

- 検証室は studio.html、ゲームは index.html。同じ src/hero.ts のモデルと assets/animations のクリップを使い、検証専用の見栄えに差し替えない。プレイヤーの見た目と再生位相は src/studio.ts の固定時間モードで再現できる。
- 資料は docs/references/SOURCES.md に確認範囲と権利を記載。実際に見た絵とタイトルだけの資料を区別する。目標画と実キャプチャを混同しない。外部画像・引き継ぎ用URLをコミットしない。
- 変更の前に比較元をGitで保全。npm run quality で同じ視点・位相の画像を更新し、正面・横・背面・顔・屋外・動作の連番を目視する。前の docs/quality/baseline を新しい画像で上書きしない。実機とエミュレーションは別扱い。
- 比較の更新順は README を参照。初段は判定位置の前後と重心、歩行・走行は支持脚と地面の相対変位を確認。描画回数、陰影、影の濃さ、衣装の交差、画質ごとの顔の見え方を記録する。見つけた問題は修正、再撮影し docs/IMPROVEMENT_LOG.md と docs/QUALITY_REPORT.md に残す。
- v0.3 の9項目・85点目標を維持。今回の合否はユーザー判断。次のフィールドと戦闘VFXの本制作は承認後。

## v0.5.2 初段の継続試験

- docs/NEXT_TASK.md が v0.4.5、v0.5、v0.5.1 に優先する。提出してから次段階へ進む。main へのマージには明示的な承認が必要。
- src/combat.ts の firstStrike と assets/animations/steps.ts を時刻の出所とする。攻撃番号・敵番号・打点番号で多重ヒットを防ぐ。停止中は実時間と攻撃時間を分ける。武器軌跡は最終ボーン姿勢を測る。
- 通常は /、固定刻みは /?test、開発専用の縦切りは /?lab。ゲームの描画と別物の美化版を作らない。Viteが再読込する間にUI試験を並走させない。
- docs/screenshots/before は e010f4c の比較元として保護。npm run integration、npm run sequence、npm run quality、node tools/compare.mjs の後、画面と連番を必ず開く。npm run build の前に before/after の timing.json と連番が揃っていることを確認。公開比較は /review.html、操作は node tools/review-test.mjs で確認。
- docs/ASSET_LICENSES.md と docs/IMPLEMENTATION_REPORT.md を更新する。外部作品の画像やコード、デプロイ引き継ぎ用リンクをGitに含めない。

## v0.5.2 Phase D

- main へのマージには別途指示が必要。Phase D の新しい比較基準は 885d538。docs/phase-d/before は保全し、撮影先は after、phone または試作用の別名にする。
- クロスと必殺は src/combat.ts が基準。命中、カメラ、影、音、残光を更新する際は combat.test.mjs と tools/integration.mjs を確認する。必殺を中断した後にレイヤー、HUD、フォグと照明が復元されることを必ず試す。
- README の手順で撮影後に比較ページをビルド。公開ページは通常攻撃、スキル1、必殺技の各コマと時刻データを直接参照する。高画質のみのシェーダーコンパイル失敗は型検査で検出できない。npm run smoke で高・低両方を確認する。

## v0.6 操作とモデル

- 現行の優先順は docs/NEXT_TASK_V06.md。比較元は combat/v0.5.2-first-strike の 7895cdd。docs/v06/before と以前の比較元を保全する。敵B、ボス、残りの技への展開と main へのマージはユーザー承認後。
- ゲームと検証室は Serena06.glb と同一のモーションを使う。素材の編集は tools/model と docs/ASSET_PIPELINE.md を確認。GLB 再出力後は node tools/verify-assets.mjs、node tools/study.mjs と README のゲーム試験を行う。走行と初段の原本は Blender の run と strike01。時刻と判定の原本は src/combat.ts。
- 固定刻みの比較と通常rAFの測定を分ける。node tools/frame-test.mjs rerun は他のブラウザと並走させない。/?perf の提出時刻と画面表示を混同しない。実機・GPUの測定有無を明記し、悪化した区間も残す。
- スチル、連番、ゲーム実画面を見直して判定の前後・足の支持・LOD・髪と衣装の交差を検査。再撮影と記録を更新し、再ビルド後に配信先を照合する。

## v0.7.4 セレナの比較

- [指示書](docs/NEXT_TASK_V074.md) と [再現手順](docs/v074/README.md) に従う。原案6枚、v073の両案と旧撮影処理を保存する。新しい造形は検証室で評価し、採用の承認と main へのマージ承認は別に扱う。
- 角度ごとの変形をせず、同じ縮尺・視点のカラー、無彩色、髪なし、左右斜め、背面を実際に開く。顔や毛束を動かしたら表情、前髪の遮蔽と髪の頂点属性を再検査する。
- 移動と初段の姿勢は assets/animations/weightShift.ts、時刻と移動量は src/combat.ts、検証入力は studies/serena/sequence.js で管理する。固定刻みの比較、実ゲーム、実機の結果を分け、床付近の距離、角度差、復帰先と映像を検査する。
