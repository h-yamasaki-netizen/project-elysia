# Phase A の素材台帳

## 設計資料

ユーザー提供の Nano Banana 3 による正式図6枚を会話上で目視した。番号はシート見出しと [指示書](../NEXT_TASK_V061.md) の対応。添付順は⑥⑤④①②③。画像ファイルのバイト列は作業領域で取得できず、元の形式・ハッシュ・容量は実測していない。元画像はリポジトリ、モデル、配信物に含めていない。

|図|指示書でのファイル名|参照した箇所と今回の扱い|
|---|---|---|
|①|IMG_9029.webp|完成時の目尻、顎、表情を目視確認。髪は制作しない|
|②|IMG_9030.webp|髪なしの4方向。額、耳、頬、鼻、顎、顔の中心位置と幅を手動採寸|
|③|IMG_9031.webp|髪の各パーツは承認後の資料として確認のみ|
|④|IMG_9032.webp|青い虹彩の放射状の繊維、星形の反射、眉、上瞼、下まつ毛、口の形を参照|
|⑤|IMG_9033.webp|体格とTポーズは今回の対象外|
|⑥|IMG_9034.webp|衣装、装飾、双剣は今回の対象外|

本作の制作・比較に限定して参照。新たなデザイン画像の生成、画像から3Dを生成する外部サービス、製品購入は行っていない。原画の再配布許諾や独占性は主張しない。検証室にある原画の重ね合わせは、閲覧者が選んだ画像を端末内の一時URLで表示する。サーバーへ送信せず、原画を保持するストレージも使わない。

## 今回制作したデータ

|資産|容量|由来と用途|
|---|---:|---|
|[SerenaHead.blend](../../assets/characters/v061/SerenaHead.blend)|2,233,189 B|Blender 4.3.2 で新規制作した頭部、11系統のコントロール、正投影カメラ4台、照明3灯、内蔵テクスチャ|
|[SerenaHead.glb](../../assets/characters/v061/SerenaHead.glb)|5,628,696 B|上記の21メッシュと変形データ、18材質。メッシュの編集と実時間表示の検証に使用|
|[測定結果](measurements.json)|JSON|ハッシュ、頭部と各パーツの位置、接続、形状キーの連動先。配信用ファイルのバイト数も[検証記録](local.json)に保存|
|[原型のエッジ](cage.svg)、比較シート、PNG、撮影記録|[一覧](README.md)|原型の投影、採寸値、プロジェクトの実描画と過去の比較用キャプチャから作成|

顔のトポロジーやUVは旧VRMやv0.6からの転用なし。[atelier.py](../../tools/v061/atelier.py) に肌 1024²、虹彩 512²、白目 256²、耳のくぼみ 256² の色と模様を定義。全4枚を両方のモデルファイルへ格納。外部画像の貼り込みはない。形状、マテリアル、検証室のコードは当プロジェクト用に制作した。Blender自体は配布していない。

## 比較のために使う既存資産

- v0.5.2 は [7895cdd](https://github.com/h-yamasaki-netizen/project-elysia/commit/7895cddac31179658de00c812bf29c814eeca08a) の `assets/characters/Serena.vrm`（6,573,100 B）。元データは [VRM1_Constraint_Twist_Sample](https://github.com/pixiv/three-vrm/blob/dev/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm) © 2022 pixiv Inc.。[VRM Public License 1.0](https://vrm.dev/licenses/1.0/) とファイル内メタデータの範囲で比較利用。再配布・改変再配布可。利用制限、編集履歴と原本のハッシュは[既存台帳](../ASSET_LICENSES.md)に従う。
- v0.6 は [81f9dfe](https://github.com/h-yamasaki-netizen/project-elysia/commit/81f9dfe7eb5edeaffde5f2b9e6acdb70e3c43337) の `assets/characters/Serena06.glb`（4,443,332 B）。プロジェクト既存の独自モデル。[v0.6の記録](../v06/README.md)の撮影済み画像も、従来の髪あり表示を補うために使用。
- 検証室は旧版選択時だけ旧ローダーを動的に読み込む。公開物には比較用の既存資産と、Three.js、@pixiv/three-vrm等に関する [ライセンス表示](../../public/THIRD_PARTY_NOTICES.txt) を含める。既存の依存関係のみを使用し、ゲームのローダーや配信設定を変更していない。
