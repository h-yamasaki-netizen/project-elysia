# PROJECT ELYSIA v0.5.2　Phase D の品質レビュー

[初段](screenshots/comparison.jpg) ・ [スキル1](phase-d/cross.jpg) ・ [必殺](phase-d/eclipse.jpg) ・ [フィールド](phase-d/field.jpg) ・ [比較動画と全コマ](phase-d/README.md) ・ [実装報告](IMPLEMENTATION_REPORT.md)

**暫定79 / 100。目標85点には未達。** [A〜C提出時の72点](https://github.com/h-yamasaki-netizen/project-elysia/blob/885d5383db64f7fd0726a5f8746f55a1f1303fb6/docs/QUALITY_REPORT.md) と同じ9項目で採点した。開発側の目視評価であり、採否はユーザー判断。以下の画像はゲームのWebGL描画とHUDを撮影したもの。

## 3稿で変えた点

![交差、顔、必殺の3稿](phase-d/passes.jpg)

- **交差の読みやすさ**　[改修前400ms](phase-d/before/cross04.jpg) は振りに対して両刃の帯が並んで見えた。[改修後400ms](phase-d/after/cross04.jpg) から [500ms](phase-d/after/cross05.jpg) にかけて右の残光に左が交差する。発光とダメージが重なる時間を短くし、肩の向きが切り替わるようにした。振り抜き後の右の剣先は [第1稿600ms](phase-d/pass1/cross06.jpg) の高さ−0.109mから [最終稿](phase-d/after/cross06.jpg) の0.308mへ修正した。
- **顔から広角へ**　[必殺の比較](phase-d/eclipse.jpg) では髪の生え際や顎が切れていた構図から、背景の光輪を含めて顔を見せる構図に変更。閉眼から開眼、溜め、解放、2回の発光、追従に戻るまでを [連続33コマ](phase-d/eclipse-frames.jpg) で確認した。2.5秒の [初稿](phase-d/pass1/eclipse25.jpg) で右下を覆った葉が [最終稿](phase-d/after/eclipse25.jpg) では消え、光柱の間に敵の位置が見える。発光の芯と中心付近の人物の重なりはまだ強い。
- **背景と操作**　[同じ橋の手前](phase-d/field.jpg) では左右の藤により星環までの奥行きが生まれた。草と花を橋の外に戻し、前景の濃淡をつけた。低画質では [タッチの命中](phase-d/phone/eclipse22.jpg) と [復帰後](phase-d/phone/eclipse32.jpg) で敵、攻撃方向、ボタン位置を確認した。縦画面は比較ページを検証。通常ゲームは横画面推奨。

## 評価の内訳

|項目|点数|根拠と残課題|
|---|---:|---|
|造形|12 / 15|[全身](front.png) は髪と双剣の輪郭が読める。素体はpixivのサンプルを加工したもの。専用原型との比較はできていない。|
|顔・髪・衣装|8 / 10|[接写](cinematic.png) に表情と反射。髪と肩飾り、脚と裾が接近する。|
|モーション|12 / 15|[交差の11コマ](phase-d/cross-frames.jpg) で荷重移動と右左の順が追える。後続段は初段の派生で、急旋回時と坂の接地は未保証。|
|フィールド|11 / 15|[橋](phase-d/field.jpg) の植生、川、路面に奥行きを加えた。樹冠と岩の角、斜めから見た葉の平面感が残る。|
|シェーダー・照明|8 / 10|[川岸](meadow.png) と [日食](phase-d/after/eclipse19.jpg) で背景と顔の明るさを分離。接地影は勾配による近似。|
|戦闘VFX|12 / 15|[二段の光](phase-d/eclipse.jpg) で発生、命中、余韻を区別。密集時の露出、坂の魔法陣、スキル2〜4が課題。|
|戦闘の爽快感|8 / 10|[打点・停止・回避の測定](phase-d/measurements.json) と [追従視点](screenshots/gameplay.jpg) を確認。実機での入力遅延と効果音の体感は未評価。|
|カメラと必殺|4 / 5|[一連のカット](phase-d/eclipse-frames.jpg) で視線、2打、操作復帰を確認。壁際や狭い角度での急な遮蔽は要検証。|
|UI|4 / 5|[横画面](phase-d/phone/cross05.jpg) で表示を整理。集団戦の数字と敵名がまだ重なる場合がある。|

## 初段についての継続記録

## 再撮影で見たこと

1. **直立して腕の帯だけが動く問題**　[旧版の連番](screenshots/before/side.jpg) は83msで左右に板状の光が見え、167msには頭に重なった。次の250msでもう敵HPが減り、417msの姿勢から急に戻る。両手の帯が攻撃時間のほとんどを占めていた。
2. **第1稿**　右手だけの風切りと一歩の踏み込みが読める。[333msの側面](screenshots/pass1/side04.jpg) では敵がほぼ黒い塊になった。[追従画面](screenshots/pass1/play04.jpg) もプレイヤー・敵・閃光が重なり、数字が顔側に乗った。手付け中の初回測定で剣先は正規化したクリップの34.4%で (0.268,0.648,−1.689)。敵コアより低いため肩の開きから調整した。
3. **第2稿**　発光時も両面の頂点色を保持、火花を手前に出して肩越しの横差を増やした。[側面](screenshots/pass2/side04.jpg) で暖色の接点は明確になったが、[ゲーム画面](screenshots/pass2/play04.jpg) の数字と閃光、振り抜きの線の角が気になった。
4. **最終稿**　振り区間を最大1/120秒で解き、実測線分間だけを補間、細い外縁を曲げ、閃光の大きさ・数字の位置・戦闘時の構図を再調整。[ゲーム画面](screenshots/after/play04.jpg) では顔の右に接点があり、数字が上に離れた。打点の剣先は (0.277,0.946,−1.781) に移った。座標は検証室でキャラクターのルートを原点にしたメートル相当値。実戦ではここに踏み込みと向きが加わる。旧版の被弾は約170ms、新版は258msで、速さの印象にも差がある。

![第1稿・第2稿・最終稿](screenshots/passes.jpg)

[BREAKの観察記録](BENCHMARK_BREAK.md) のJ入力後に見えた細い先行線と長さの違う残光を参考にした。現状は線の重なりと敵1体への打点まで。街全体に広がる二次的な破片、遠景との光の統一、大きく切り替わる特殊カメラの緩急には差がある。原作画面とコードの転載は行わない。

## キャラクター・材質・動き

[同一照明の材質比較](screenshots/materials.jpg) ではVRM素体に元のMToonを使うと茶色の頭頂部と追加した銀の房の境界が見え、衣装下の肌色も変わる。採用版は髪・瞳・肌・布を分離したカスタム陰影。形状と追加装備、レンズ、照明を固定した。元のテクスチャの差も含む見た目の比較で、シェーダー性能テストではない。

[正面](quality/current/front.png) ・ [顔](quality/current/face.png) ・ [側面](quality/current/side.png) ・ [背面](quality/current/back.png) ・ [屋外](face.png) ・ [低画質の命中](screenshots/after/touch.jpg) ・ [連続姿勢34枚](quality/current/)

- 走行1周期3.35m。左足支持相0〜0.219で足首Zは−0.332→0.399m。前進0.734mを引くと始終点差は約3mm、上下は約30mm。平坦な検証室での2点の推計。横移動・坂・急旋回の全相で滑りがないことは保証できない。足先と膝の折れは [走行0](quality/current/run-0.png) と [走行1](quality/current/run-1.png) で確認。
- [振り始め](quality/current/strike-2.png)、[打点](quality/current/strike-4.png)、[抜き](quality/current/strike-5.png)、[復帰](quality/current/strike-8.png) で把持の連続性と左手を確認。斜めから見た後ろ髪と肩飾り、裾と大腿が接近する。衣装全体の衝突解決は残る。
- 中画質の主線、低画質の接触点を確認。斬線は周囲の背景が透ける。中央の小さい白色芯は明るく、複数同時ヒット時の露出、実機のガンマと色差は未評価。Dでは局所的な勾配を足元の影に反映。段差を跨ぐ場合にはまだ改善の余地がある。
