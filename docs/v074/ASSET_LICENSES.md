# Serena 0.7.4 素材台帳

|対象|出典・扱い|用途|
|---|---|---|
|[原案01〜06](../references/serena/)|ユーザー提供のNano Banana 3設計画。[既存の台帳](../v073/ASSET_LICENSES.md)を継承|照合・寸法の基準、比較資料、Blender内の参照用。原本6点は無変更|
|[v071](../../assets/characters/v071/)と[v073](../../assets/characters/v073/)|本プロジェクトの既存原型、顔C系のトポロジーとリグ、衣装、装備、マップとアニメーション。[原型の台帳](../v071/ASSET_LICENSES.md)|形状再計算の入力はv071、ルックと比較はA/B|
|[v074](../../assets/characters/v074/)|同一プロジェクト内で再制作した髪、頭部の変形、衣装と装飾の調整、遮蔽・陰影の再計算。[生成コード](../../tools/v074/)と[サイズ・ハッシュ](assets.json)|WebGLのGameとMaster、編集用に再読込したBlenderデータ|
|[動作](../../assets/animations/weightShift.ts)|プロジェクト独自の動作計算とCombatの時刻・移動定義。旧クリップは従来のものを保持|実行時に各リグを評価|
|比較静止画と無音MP4|上記の原案欄、同一モデルのブラウザ描画、Playwrightによるゲームの記録、FFmpegによるH.264出力|造形と動作のレビュー|
|依存関係|Three.js および Vite は MIT、Playwright と glTF Validator は Apache-2.0、pngjs は MIT。ツールの配布条件は各パッケージを参照|静的比較ページにThree.jsのライセンスを同梱|
|制作環境|Blender の Python モジュール、FFmpeg、Chromium と Noto Sans CJK JP は作業環境側で利用。配布物には実行環境とフォント本体を含めていない|編集・撮影・検査・エンコード|

ろてじんさんの制作工程の記述は、一周映像で形状を確認する際の参考とした。記事中のキャラクター、Keshin2D、Tripoのデータや外部ゲームの画像、音声、モデルは取り込んでいない。画像生成、外部生成API、素材購入は行っていない。参照画や既存資産に新たな二次利用許諾を付与するものではない。
