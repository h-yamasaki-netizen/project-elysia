# 初段比較の見方

[側面の同時比較](comparison.jpg) ・ [実際の追従画面](gameplay.jpg) ・ [4分の1速の動画](comparison.mp4) ・ [調整3稿](passes.jpg) ・ [材質比較](materials.jpg)

|実時間|旧版|改修後|
|---|---|---|
|固定視点 12コマ|[一覧](before/side.jpg) ・ [時刻とHP](before/timing.json)|[一覧](after/side.jpg) ・ [時刻とHP](after/timing.json)|
|通常カメラ 7コマ|[一覧](before/play.jpg)|[一覧](after/play.jpg)|
|操作|[旧版の開始位置](before/play00.jpg)|[タッチ](after/touch.jpg) ・ [開発専用ラボ](after/lab.jpg)|

- PlaywrightとChromiumのソフトウェアWebGL。960×540、中画質。固定試験初期化後、最初の通常敵を (0,0,-1.87) へ移し、6回の1/60秒で整えて action(0) を1回。敵AIは稼働。5ステップずつ進めて実時間0〜916.67ms。端数はラベルだけ四捨五入する。wall clock を計測した動画ではない。
- sideNN は (3.23,1.25,1.45) から (0,0.93,-0.98) を見る42°の固定画角。HUDと追従視点向けの数字を非表示にし、直後に元のカメラを復元する。playNN は同じ実行の0、2、3、4、5、8、11コマ目で、HUDと数字を表示。MP4は固定視点の12枚を3コマ/秒で並べ、無音・中間フレーム補間なし。
- before は e010f4c のコードを展開して別起動したもの。再現時は現在の作業ツリーのツールを使い、TEST_URL に旧版の待受URLを与えて node tools/sequence.mjs scratch とする。比較元を上書きしない。after は npm run sequence。URL パラメータはどちらも /?test。
- pass1、pass2 は調整用の抜粋。第1稿の固定視点に追従用数字が映っている。最終比較用の両版は同じHUD設定で撮り直した。乱数粒子は点ごとの一致を保証しない。
