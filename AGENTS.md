# 開発者向けガイド

- Node.js 24 と npm ci を使用。ソースは src と assets、配信ファイルは public。dist は npm run build で再生成する。
- src/combat.ts はブラウザ非依存。攻撃の時間や回数を変更したら combat.test.mjs の期待値も確認する。
- src/game.ts がシミュレーションと入力を管理する。React から毎フレームのゲーム状態を書き換えない。HUD 表示は src/main.tsx と src/style.css に集約する。
- 形状を追加するときは assets/enemies/guardian.ts の関節ごとの結合、assets/environment/valley.ts のインスタンス描画を活用する。星形装飾は node gem.mjs で再生成できる。素材の出所と条件を docs/ASSET_LICENSES.md に残す。
- npm run build と node combat.test.mjs を実行する。画面や入力の変更は README の npm test と npm run smoke でも確認し、docs 内のキャプチャと検証記録を更新する。
- 開発専用の固定ステップ検証は /?test を使用する。通常の動作確認には / を使用する。設定変更時は画質が localStorage に残る。
- v0.2 の姿勢と必殺技は npm run capture、負荷と移動中の画面は node tools/profile.mjs で確認する。VRM 加工手順と許諾は docs/ASSET_LICENSES.md を参照する。
