// Contact sheets use captured pixels, plus separate, explicitly labelled measured lines.
import { browser } from "../../check.mjs";
import { readFileSync } from "node:fs";
import { paths } from "../../studies/head/guide.js";
import data from "../../docs/v061/landmarks.json" with { type: "json" };
import metrics from "../../docs/v061/measurements.json" with { type: "json" };

const dir = "docs/v061/";
const css = `
*{box-sizing:border-box}
body{margin:0;color:#312838;background:#fcfbf8;font:22px "Noto Sans CJK JP",sans-serif}
main{width:1780px;padding:54px 58px 42px}
header,footer,h1,h2{display:flex;align-items:center;justify-content:space-between}
header{font:bold 20px Georgia,serif;color:#40334f;letter-spacing:4px;padding-bottom:22px;border-bottom:2px solid #dfdad8}
header b{color:#825d38;font:500 17px "Noto Sans CJK JP",sans-serif;letter-spacing:3px}
h1{font:500 43px "Noto Serif CJK JP",serif;margin:27px 0 8px;letter-spacing:2px}
h1 span{font:italic 32px Georgia,serif;color:#735a80;letter-spacing:0}
p{margin:7px 0 28px;font-size:22px;color:#6c6270}
footer{font-size:19px;line-height:1.84;border-top:2px solid #e0dcd9;padding-top:19px;margin-top:26px;color:#584e5d}
.grid{display:grid;gap:20px}
figure{margin:0;min-width:0}
.shot{width:100%;position:relative;aspect-ratio:1;overflow:hidden;background:#f7f5ef}
.shot>img,.shot>svg{width:100%;height:100%;position:absolute;inset:0;object-fit:cover;display:block}
.title{font-size:21px;display:flex;gap:12px;padding:0 0 10px;align-items:baseline;color:#584869}
.title small{font:18px Georgia,serif;letter-spacing:1.7px;color:#896e4c}
.chip{position:absolute;top:16px;left:18px;color:#766978;font:18px Georgia,serif;letter-spacing:1px}
h2{color:#877055;letter-spacing:1px;font-size:21px;margin:26px 0 14px;font-weight:500}
.large{font-size:23px;background:#f3f0f4;color:#51455e;padding:20px 28px 23px;line-height:1.7}
`;
const file = (path) => readFileSync(dir + path);
const image = (base, style = "") =>
  '<img style="' +
  style +
  '" src="data:image/png;base64,' +
  file(base + ".png").toString("base64") +
  '">';
const grid = (n, items) =>
  '<div class="grid" style="grid-template-columns:repeat(' +
  n +
  ',1fr)">' +
  items.join("") +
  "</div>";
const card = (label, pic, tag = "", ratio = "1", badge = "") =>
  "<figure>" +
  (label
    ? '<div class="title"><small>' + tag + "</small>" + label + "</div>"
    : "") +
  '<div class="shot" style="aspect-ratio:' +
  ratio +
  '">' +
  (pic.startsWith("<") ? pic : image(pic)) +
  (badge ? '<b class="chip">' + badge + "</b>" : "") +
  "</div></figure>";
const list = [
  ["front", 0, "正面"],
  ["three", 45, "斜め"],
  ["side", 90, "側面"],
  ["back", 180, "背面"],
];
function sketch(deg) {
  const lines = paths(deg).map(
    (ps) =>
      '<polyline fill="none" stroke="#13808a" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.15" points="' +
      ps.map((p) => p.join(",")).join(" ") +
      '"/>',
  );
  const pts =
    deg === 0
      ? data.front.pupil
      : deg === 45
        ? data.threeQuarter.pupils
        : deg === 90
          ? [data.profile.pupil]
          : [];
  const cx = deg === 0 ? 197 : deg === 45 ? 492 : 800;
  for (const [x, y] of pts)
    lines.push(
      '<circle fill="#b07c3e" cx="' +
        (x - cx) +
        '" cy="' +
        (y - 309.5) +
        '" r="2.4"/>',
    );
  return '<svg viewBox="-165 -165 330 330">' + lines.join("") + "</svg>";
}
const cage = (box) =>
  file("cage.svg").toString().replace("-118 161 236 296", box);
const page = await browser.newPage({ viewport: { width: 1780, height: 1100 } });
async function board(key, i, title, en, sub, body, foot) {
  await page.setContent(
    '<!doctype html><html lang="ja"><meta charset="utf-8"><style>' +
      css +
      "</style><main><header>✧　PROJECT ELYSIA　 /　 SERENA<b>HEAD STUDY　　 A　 ·　 0" +
      i +
      "　 /　 V0.6.1</b></header><h1>" +
      title +
      "<span>" +
      en +
      "</span></h1><p>" +
      sub +
      "</p>" +
      body +
      "<footer>" +
      foot +
      "</footer></main></html>",
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => i.decode()));
  });
  await page
    .locator("main")
    .screenshot({ path: dir + key + ".jpg", quality: 96, type: "jpeg" });
  console.log(key);
}
try {
  const cols = [
    ["図②　採寸線", "TRACE"],
    ["v0.5.2", "VRM"],
    ["v0.6", "GLB"],
    ["v0.6.1", "NEW"],
  ];
  await board(
    "comparison",
    1,
    "セレナ　頭部の比較",
    "Four views",
    "左列は設計図②の手動採寸線。右の3列は各版の顔パーツを高さで揃えた Three.js の正投影です。",
    grid(
      4,
      list.flatMap(([view, angle], j) =>
        [
          sketch(angle),
          "legacy/052-" + view,
          "legacy/060-" + view,
          "three/" + view,
        ].map((shot, k) =>
          card(
            j === 0 ? cols[k][0] : "",
            shot,
            cols[k][1],
            "1",
            k === 0 ? angle + "°" : "",
          ),
        ),
      ),
    ),
    "青緑は輪郭と主要部、金は瞳の中心。原画の画素は含みません。額や生え際の色は旧版の素材に含まれています。<br>v0.5.2は髪と一緒に後頭部が外れ、顔の裏面が見えます。旧版の通常表示は目元の比較資料に併記しました。",
  );
  const pupil = metrics.measured;
  const w45 = (
    pupil.eyeRight.threeQuarter[0] - pupil.eyeLeft.threeQuarter[0]
  ).toFixed(2);
  await board(
    "overlay",
    2,
    "頭部の輪郭照合",
    "Measured contours",
    "青緑は図②から手で読んだ座標を結んだ線です。首と襟を除き、頭頂と顎の距離を279pxに揃えて重ねました。",
    grid(
      2,
      list.map(([view, angle, jp]) =>
        card(jp, "three/" + view + "-guide", angle + "°"),
      ),
    ),
    "図の列ごとの中心を固定し、斜め顔も平行移動で補正していません。斜めの瞳間隔は図で約82px、モデルで" +
      w45 +
      "px。<br>頭頂付近の直線は採寸点の間隔によるものです。後頭部の下端は首を作らず、顎の裏側まで閉じています。",
  );
  await board(
    "blender",
    3,
    "同じ頭部をふたつの描画で確認",
    "Material response",
    "上段は保存した .blend の Cycles、下段は書き出した GLB の Three.js。画角と縮尺は固定です。",
    grid(
      4,
      ["blender", "three"].flatMap((folder, i) =>
        list.map(([view, angle, jp]) =>
          card(
            (i ? "Three.js" : "Cycles") + "　" + jp,
            folder + "/" + view,
            angle + "°",
          ),
        ),
      ),
    ) +
      "<h2>材質を外した形状確認　　/　　Three.js</h2>" +
      grid(
        4,
        list.map(([view]) => card("", "three/" + view + "-clay")),
      ),
    "Cycles は面光源3灯と環境光、Webは肌・虹彩・線に分けたトゥーン描画です。石膏表示では輪郭線もオフにしました。",
  );
  await board(
    "expression",
    4,
    "表情と口元の動き",
    "Expression study",
    "Three.js の実描画。中央の段は目の拡大と、瞬きの途中、閉眼時の左右のまつ毛を確認するためのカットです。",
    grid(
      5,
      [
        ["Neutral", "通常"],
        ["Smile", "微笑"],
        ["Blink", "瞬き"],
        ["Resolve", "戦闘"],
        ["Open", "口を開く"],
      ].map(([k, l], i) => card(l, "three/" + k, "0" + (i + 1))),
    ) +
      "<h2>瞼の変形　　/　　同じモデルの連続状態</h2>" +
      grid(
        3,
        [
          ["eye", "開"],
          ["half", "半閉じ"],
          ["shut", "閉じた目　45°"],
        ].map(([k, l], i) => card(l, "three/" + k, i * 50 + " %", "1.38")),
      ) +
      "<h2>斜めと側面の確認</h2>" +
      grid(
        4,
        [
          ["attack", "戦闘"],
          ["vowel", "開口"],
          ["profileOpen", "開口"],
          ["profileShut", "瞬き"],
        ].map(([k, l], i) => card(l, "three/" + k, i < 2 ? "45°" : "90°")),
      ),
    "瞼・眉・口縁・口腔が対応するシェイプキーを使用します。今回は表情の形状確認までで、発音の全母音は対象外です。",
  );

  const zoomed = (key) => image("three/" + key, "object-position:50% 55%");
  const eyeCrop = (key) =>
    image(key, "width:162%;height:auto;left:-31%;top:-142%");
  await board(
    "detail",
    5,
    "瞳・眉・まつ毛の比較",
    "Eye study",
    "上段は各版の頭部の正投影から抜粋。中央は④の虹彩と上瞼の設計を参照して制作した v0.6.1 の拡大です。",
    grid(
      3,
      [
        ["legacy/052-front", "v0.5.2"],
        ["legacy/060-front", "v0.6"],
        ["three/front", "v0.6.1"],
      ].map(([k, l], i) => card(l, eyeCrop(k), "0" + (i + 1), "2.2")),
    ) +
      "<h2>濃紺の外周　　/　　上部の影　　/　　青緑の放射状の繊維　　/　　星形反射と白い光点</h2>" +
      grid(1, [card("", zoomed("eye"), "", "3.6")]) +
      "<h2>旧版の通常表示と今回の髪なし原型　　/　　下段のみ旧版の検証室の構図を使用</h2>" +
      grid(3, [
        card("v0.5.2", "../v06/before/face", "STUDIO", "1.33333"),
        card("v0.6", "../v06/after/face", "STUDIO", "1.33333"),
        card(
          "v0.6.1",
          image("three/front", "object-position:50% 88%"),
          "HEAD",
          "1.33333",
        ),
      ]),
    "旧版の仕上がりは髪の影や額の隠れ方の影響を受けます。髪を付けた状態での評価は今回の範囲外です。",
  );
  await board(
    "topology",
    6,
    "眼窩と口のエッジループ",
    "Edit mesh",
    "Blender の頭部本体から正面向きの辺を投影しました。青緑は編集用の瞼・口縁の頂点グループです。",
    grid(2, [
      card("頭部本体", cage("-128 165 256 291"), "BLEND"),
      card("三角形分割後", "three/wire", "GLB"),
    ]) +
      "<h2>局所拡大　　/　　頬・鼻・顎と同じ連続した面</h2>" +
      grid(2, [
        card("目の周囲", cage("11 295 79 64"), "01", "1.23"),
        card("口の周囲", cage("-43 369 86 70"), "02", "1.23"),
      ]),
    "本体のみで22,020頂点、22,050面。境界は両眼と口の3周です。まつ毛や虹彩は独立したパーツです。",
  );
  await board(
    "passes",
    7,
    "試作と修正の記録",
    "Blender iterations",
    "各段階で保存した Cycles の実描画。左から順に、形状、色、耳の組み立て、表情に合わせた立体を見直しました。",
    grid(
      4,
      ["front", "side"].flatMap((view, j) =>
        ["01-", "02-", "03-", "final"].map((k, i) =>
          card(
            j ? "" : ["初稿", "接続の修正", "耳の試作", "提出モデル"][i],
            (i === 3 ? "blender/" : "iterations/" + k) + view,
            "0" + (i + 1),
          ),
        ),
      ),
    ) +
      "<h2>耳と口の奥の確認　　/　　左2点が修正前、右2点が提出時の実描画</h2>" +
      grid(4, [
        card("耳の内側", "iterations/03-three", "CYCLES"),
        card("口腔の隙間", "iterations/04-open", "WEB"),
        card("耳の内側", "blender/three", "CYCLES"),
        card("開口 45°", "three/vowel", "WEB"),
      ]),
    "初稿の白飛び、横顔の継ぎ目、耳の中の浮いた曲面、斜めの開口時に見えた肌色の帯を修正しました。",
  );
} finally {
  await browser.close();
}
