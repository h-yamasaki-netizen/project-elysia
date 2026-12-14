# v0.6　比較資料と制作ファイル

[実装と期間限定URL](../IMPLEMENTATION_REPORT.md) ・ [品質の評価](../QUALITY_REPORT.md) ・ [操作と負荷](../PERFORMANCE_REPORT.md) ・ [素材台帳](../ASSET_LICENSES.md) ・ [再制作の手順](../ASSET_PIPELINE.md)

![v0.5.2 と v0.6 の初段](review-1360.jpg)

## 原画と3D

|対象|Imagegen 設計画|編集できる原型|ゲーム用モデル|
|---|---|---|---|
|セレナ|[四方向](design/serena.png) ・ [頭部](design/head.png) ・ [衣装・パーツ](design/parts.png)|[Serena06.blend](../../assets/characters/Serena06.blend)|[Serena06.glb](../../assets/characters/Serena06.glb)|
|魔晶獣|[多方向](design/beast.png)|[Vesper.blend](../../assets/enemies/Vesper.blend)|[Vesper.glb](../../assets/enemies/Vesper.glb)|

[生成スクリプト](../../tools/model/) ・ [面数・クリップ・SHA-256](assets.json) ・ [造形の経過](process.jpg) ・ [骨格、LODと表情](mesh.jpg) ・ [魔晶獣の予兆・攻撃・被弾](beast.jpg)

Blender の原型は高詳細を表示して保存。GLB を単体で開く際は H_ または L_ の片方を表示する。比較画面の「設計図」から4枚の設計画を開ける。別途、検証室の「モデル検証」で通常表示、ワイヤー、骨格、LOD、表情を切り替える。

## 同じ条件での撮影

|対象|v0.5.2|v0.6|比較|
|---|---|---|---|
|検証室|[正面](before/front.png) ・ [横](before/side.png) ・ [背面](before/back.png) ・ [顔](before/face.png)|[正面](after/front.png) ・ [横](after/side.png) ・ [背面](after/back.png) ・ [顔](after/face.png)|[全身と顔](serena.jpg)|
|通常攻撃　固定視点12枚|[連番](before/side.jpg) ・ [時刻](before/timing.json)|[連番](after/side.jpg) ・ [時刻](after/timing.json)|[並列画像](comparison.jpg) ・ [0.25倍 MP4](first.mp4)|
|通常攻撃　追従7枚|[連番](before/play.jpg)|[連番](after/play.jpg)|[HUDあり](gameplay.jpg)|
|検証室の動作|[旧コマ](before/)|[新コマ](after/)|[走行](run.jpg) ・ [回避](dodge.jpg) ・ [初段](strike.jpg)|
|低画質開始地点|[旧版](before/entry.png)|[新版](after/entry.png)|[フィールドと命中](entry.jpg)|

- 旧版は 7895cdd の docs/screenshots/after と docs/quality/current から、同じ時刻・同じ条件の既存描画を保全。開始地点と入力計測は旧版を別起動したもの。途中稿は [最初の顔](pass1/face.png)、[2稿](pass2/face.png)、[魔晶獣の初稿](pass1/beast-front.jpg)、[軽量化中の計測](prototype/draw.json)。最終値は after/ を使う。
- 新版は Playwright と Chromium で実描画。初段は960×540の中画質で敵を1.87 m先に配置し、1/60秒を6回進めて通常攻撃。5ステップごとに撮影。side はカメラ位置 (3.23, 1.25, 1.45)、注視点 (0, 0.93, −0.98)、42°、HUDと追従用数字を非表示。play は同じ試行の 0、2、3、4、5、8、11 コマを通常の追従カメラで撮影。命中時の停止も含む。動画は12枚を3枚/秒で4秒間表示し、補間はしていない。実際のプレイFPSは性能報告を参照。
- セレナの静止画は1080×810、動作は704×512。検証室の同じクリップを位相で停止。走行と回避は8位相、初段は打点34.4%を含む10位相。[足首の座標](after/support.json) は固定の平地換算。魔晶獣は [検査時刻と状態](after/states.json) を再現するため、実ゲームで敵を配置しAIを進めた。個体の検査に限り自分とHUDを非表示にし、カメラを固定した。
- [スマホ相当の打点](after/touch.jpg) ・ [検証ラボ](after/lab.jpg) ・ [縦幅](review-390.jpg) ・ [横幅](review-844.jpg) ・ [公開先の撮影](live/) ・ [必殺技の顔](../cinematic.png) ・ [必殺技の発光](../ultimate.png)。archive の付いた比較はスキル1と必殺技の v0.5.2 時点の資料。
- 同じ手順は [README](../../README.md) 下段。比較元のディレクトリに出力しない。再生成時に動作画像まで含めるには quality.mjs に --full を渡す。比較の生成後にビルドし、配信ページを検査する。
