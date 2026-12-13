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
