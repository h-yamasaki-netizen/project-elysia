Original prompt: PROJECT ELYSIA 統合改修指示 v0.5.2 の Phase A–C。main を保全し、初段の品質を実画面で比較する。
- e010f4c で同一敵・固定カメラ・追従視点の比較元を収録。監査と開発経過は docs/IMPLEMENTATION_REPORT.md と docs/QUALITY_REPORT.md に記載。
- A は BREAK の36画像を観察し、公開ゲームとmainの差、Blender、公式ツールの利用可否を記録。
- B/C は手付けキー、判定、残光、カメラ、開発ラボ、公開比較を実装。2回以上の修正点と連番は docs/IMPROVEMENT_LOG.md を参照。
- A〜C提出後の実装続行依頼でDを実施。455aa29でスキル1・必殺・橋・後続段・タッチを改修。docs/phase-d/README.md に比較と連番を保存した。スキル2〜4の専用化、実機計測、最終品質の判断、mainのマージは保留。

## v0.6
7895cdd を基準に art/v0.6-serena-response で P0〜通常敵A を実装。ゲームのコードは 1fde2f0。設計、Blender 原型、比較、性能と限界は docs/IMPLEMENTATION_REPORT.md と docs/v06/README.md を参照。実GPUの確認とユーザー評価、敵B・ボスへの展開承認は残る。main は変更していない。
