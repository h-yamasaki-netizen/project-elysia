# 藤の石橋　Phase D 実画面比較

[操作できるゲームの確認先](../IMPLEMENTATION_REPORT.md) ・ [調整過程](passes.jpg) ・ [テスト測定値](measurements.json)

|確認内容|見比べる画像|連番|動画|
|---|---|---|---|
|スキル1　クロススラッシュ|[同時刻の4組](cross.jpg)|[改修後11枚](cross-frames.jpg)|[0.5倍速の左右比較](cross.mp4)|
|必殺技　エクリプスブレイカー|[同時刻の5組](eclipse.jpg)|[改修後33枚](eclipse-frames.jpg)|[0.5倍速の左右比較](eclipse.mp4)|
|開始地点・石橋|[同じ視点の2組](field.jpg)|[改修前](before/entry.jpg) ・ [改修後](after/entry.jpg)|[高画質の川岸](../meadow.png)|
|タッチ・低画質|[全体](phone/entry.jpg) ・ [交差](phone/cross05.jpg)|[瞳](phone/eclipse08.jpg) ・ [一撃目](phone/eclipse22.jpg) ・ [二撃目](phone/eclipse25.jpg) ・ [復元](phone/eclipse32.jpg)|[抜粋19枚](phone/)|
|比較ページ|[PC](review-ultimate-1360.jpg) ・ [横画面](review-844.jpg) ・ [縦画面](review-390.jpg)|[初段の比較](../screenshots/README.md)| |

![石橋と戦闘画面](field.jpg)

## 条件

- 左は [885d538](https://github.com/h-yamasaki-netizen/project-elysia/commit/885d5383db64f7fd0726a5f8746f55a1f1303fb6) からソース、素材、public、index.html、package.jsonを展開し別ポートで起動したもの。右は同じブランチのPhase D。撮影ツールは両者共通。前の [初段の比較](../screenshots/README.md) は基準が main e010f4c なので区別する。
- Linux上のPlaywrightとChromium、SwiftShader。896×504、中画質、同じHUDありの通常追従カメラ。タッチは844×390、低画質。起動直後の entry と、開発用 /?test で同じ初期化を行った戦闘の画像。各技の前に resetEncounter(2.35) を呼び、敵AIを動かしたままキーボードの1とR、または実際のHUDの技ボタンを押した。最初の敵は通常166 HP。必殺技の両方の命中を測る撮影のみ500 HPに引き上げた。ゲーム本体は166のまま。
- 100msごとに実時間相当の1/60秒を6回進め、ゲームのカメラ、UI、レンダラーから取得。各フレームのカメラ、刃先、打点、敵HPは [初期版](before/timing.json) と [改修後](after/timing.json) に記録。ms が入力からの経過時間、elapsed が停止とスローを差し引いた攻撃時刻。タッチは [同じ44時点](phone/timing.json) を計算し、代表18枚と開幕の1枚を撮影した。
- 比較動画は実際の左右フレームを5枚/秒で並べて30fpsのMP4に符号化。1コマにつき6フレーム同じ画像を表示。実時間キャプチャや動き補間は使わず、音声は含めない。端末でのフレームレートや打音の品質を示すものではない。
- 比較ページは撮影済みの画像。実プレイはサイトのルート。通常プレイで1回目の必殺技を最初の小型敵に当てると1撃で倒せる。2撃とも見たい場合はボスで使う。

## 再現

プロジェクトルートで npm ci と npm run dev を実行し、別端末で [README](../../README.md) の検証手順を使う。標準の待受はポート3000。別ポートを使う場合は TEST_URL にそのオリジンを設定する。

- [撮影スクリプト](../../tools/phase-d.mjs) の引数は保存先フォルダ名。比較元を再検証するときは別環境で885d538を起動し、現在のツールで node tools/phase-d.mjs check-old を実行する。before に再出力しない。
- 撮影スクリプトの実行中はソースを変更しない。自動再読込が入ったときは対象の試行を破棄して再実行する。比較画像は node tools/compare.mjs、動画は sh tools/phase-clips.sh で更新できる。
