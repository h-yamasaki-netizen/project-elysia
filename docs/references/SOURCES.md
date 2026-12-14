# v0.7.1　セレナの全身と握り

[原本6点](serena/)と[今回の用途・権利](../v071/ASSET_LICENSES.md)。①③⑤の毛流れ、①③⑥の星と羽、②④の顔と首、⑤⑥の腕・手袋を確認しました。自然立ちと指を曲げた握りは原画にないため、モデル上で調整しています。

---

# v0.7　全身の原画照合

[オリジナルの6点](serena/)をBlenderで直接確認し、①②④と顔の関係、③の毛束と色見本、⑤の実際の人体比率、⑥の衣装の厚みと装飾の位置を参照。[素材の取扱い](../v07/ASSET_LICENSES.md) ・ [採寸と実描画の比較](../v07/IMPLEMENTATION_REPORT.md)。新たな生成画像は使用していない。

---

# v0.6.3　頭部の原画照合

前版で保全したユーザー原画[②](serena/02_head_base.webp)を実寸で読み、両目を個別に採寸。[④](serena/04_facial_details.webp)で虹彩・上まつ毛と閉眼時の形、[①](serena/01_face_turnaround.webp)で目尻と眉を確認した。[トレースの定義](../v063/reference/trace.json) ・ [実レンダーとの比較](../v063/IMPLEMENTATION_REPORT.md)。3点は確認用に同一バイト列で配信。追加の参考画像や外部素材はない。

---

# v0.6.2　正式なセレナの設計資料

提供元はユーザー添付の `serena_references.zip`。公開元URLはない。Nano Banana 3で制作した[正式なWebP全6点](serena/)を2026年12月14日に入手。②を原寸で計測し、④を目元と口元、①を正面の印象の資料とした。③⑤⑥は読み込み確認と保管まで。今回の6点の保存とGitHub反映はユーザーの明示指定による。[ファイル別記録](../v062/ASSET_LICENSES.md) ・ [直接読み込み](../v062/decoding.txt) ・ [照合方法](../v062/IMPLEMENTATION_REPORT.md)。

---

# v0.6　設計資料と確認範囲

- ユーザー添付のX投稿画像と「セレナの比較資料」を確認。投稿に記載された多方向のTポーズとパーツ分離を工程の参考にした。投稿自体の映像、使用ツールの性能や精度の検証は行っていない。元画像を保存・配布していない。
- 比較資料左の本作目標画を基準に [独自設計4枚](../v06/design/) を Imagegen で制作。[Blender工程・制約](../ASSET_PIPELINE.md) ・ [制作素材と権利](../ASSET_LICENSES.md) ・ [実際の描画](../v06/README.md)。
- [BREAK](https://action-3d.cheekygleam4096.chatgpt.site/) は [既存のプレイ観察記録](../BENCHMARK_BREAK.md) を再利用。入力後の構えと軌跡、カメラが復帰する時点、人物を隠す発光を比較。今回新たに外部素材を取得していない。

以下は以前の調査。

# 参照先と確認範囲　v0.5.2

優先した [統合指示書](../NEXT_TASK.md) は v0.4.5 / v0.5 / v0.5.1 を置換する。2026-12-14 UTC 作業時に確認した範囲。

|資料|確認できた内容|利用範囲|
|---|---|---|
|[BREAK](https://action-3d.cheekygleam4096.chatgpt.site/)|公開ゲームを操作。W、J、横移動とShift、E。画面と公開レスポンス、JSを観察。|[36枚の観測内容](../BENCHMARK_BREAK.md)。速度やタイミングを抽出して転用せず、自作曲線を設計。|
|[旧公開ゲーム](https://flying-jade-6u6fi21.tmp.now)|主人公、HUD、遠景とロードされたモジュール。|同一リポジトリの旧レビュー用作業とmainを区別。[比較元](../screenshots/before/side.jpg) はmain。|
|[Steam Community](https://steamcommunity.com/app/3681810/screenshots/)|屋外、室内、強い遠近の腕と顔。|陰影と画面内の優先順位の参照に限定。再配布なし。|
|[Steam Store](https://store.steampowered.com/app/3681810/)|Site Error。|画像未確認。|
|会話で提供された3画面|黄金色の瞳の接写、赤金の放射、草原の探索画面。|視線・色分離・余白を比較。再掲載なし。|
|ref.jpg、grid.jpg、elysia_ultimate.jpg、elysia_combat.jpg、elysia_movement.jpg|確認依頼済み。作業時に5ファイルの提供は確認できなかった。|未評価。これらとの一致は主張しない。|
|[OpenAI plugins](https://github.com/openai/plugins/tree/main/plugins/game-studio)、[skills](https://github.com/openai/skills)、[MCP for Blender](https://github.com/ahujasid/mcp-for-blender)|公式文書と配布ファイルを確認。|実行範囲は [環境監査](../DEV_ENVIRONMENT_AUDIT.md)。|
|素材候補と素体|公開条項、埋込ライセンス、モデル属性。|[調達経路](../ASSET_PIPELINE.md) と [台帳](../ASSET_LICENSES.md)。|

Phase Dでは前述のBREAKの観察記録と提供3画面を用いた。顔の接写では視線の明るさ、広域攻撃では放射状の光とキャラクターの輪郭、草原では進路と花の明度差を [実画面](../phase-d/README.md) で再点検した。今回の比較元は [GitHub の 885d538](https://github.com/h-yamasaki-netizen/project-elysia/commit/885d5383db64f7fd0726a5f8746f55a1f1303fb6)。
