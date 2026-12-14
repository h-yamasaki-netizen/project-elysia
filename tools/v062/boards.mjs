// Playwright renders the comparison layout. The original WebPs are read-only.
import { browser } from "../../check.mjs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve("docs/v062");
const json = (name) =>
  JSON.parse(readFileSync(root + "/" + name + ".json", "utf8"));
const ref = json("survey"),
  measure = json("measurements").editions,
  vis = json("visible");
const originals = json("references").images.map((x) => resolve(x.path));
const editions = ["061", "A", "B"],
  angles = [0, 30, 45, 90];
const names = ["v0.6.1　基準", "A　原案に寄せた形", "B　立体補正"];
const origins = [237, 591, 591, 961];
const data = (path) =>
  "data:image/" +
  (path.endsWith(".webp") ? "webp" : "png") +
  ";base64," +
  readFileSync(path).toString("base64");
const cell = (v, key, folder = "three") =>
  '<img width="404" height="404" src="' +
  data(root + "/" + folder + "/" + v + "-" + key + ".png") +
  '">';
const panel = (html, tag = "", desc = "") =>
  "<section>" +
  html +
  (tag ? "<i>" + tag + "</i>" : "") +
  (desc ? "<p>" + desc + "</p>" : "") +
  "</section>";
function sheet(n, x, y, clip = false) {
  const area = clip
    ? "clip-path:inset(195px " +
      (1536 - x - 164) +
      "px 325px " +
      (x - 164) +
      "px);"
    : "";
  return (
    '<div class="box"><img width="1536" height="864" style="position:absolute;left:' +
    (202 - x) +
    "px;top:" +
    (202 - y) +
    "px;" +
    area +
    '" src="' +
    data(originals[n - 1]) +
    '"></div>'
  );
}
const head = (i) => sheet(2, origins[i], 371, true);
const labels = (list) => list.map((x) => "<h2>" + x + "</h2>").join("");
const angleTag = (x) => (x === 0 ? "正面" : x + "°");
const old = "v0.6.1";
const css = `
*{box-sizing:border-box}body{margin:0;background:#f0eee9;color:#2c263c;font-family:"Noto Sans CJK JP",sans-serif}
main{width:1740px;padding:42px 44px 32px}header{border-top:2px solid #887654;padding-top:22px;display:flex;align-items:center;gap:20px}
b{color:#8c7042;letter-spacing:3px;font:600 18px/1.6 system-ui;letter-spacing:3px}
h1{font:500 40px/1.4 "Noto Serif CJK JP",serif;letter-spacing:2px;margin:10px 0 14px}
aside{margin-left:auto;font-size:18px;color:#716877;letter-spacing:2px}
article{display:grid;grid-template-columns:repeat(4,404px);gap:12px}
section{position:relative;overflow:hidden;background:#f8f6f0;border-radius:6px}
section img{display:block}
.box{position:relative;width:404px;height:404px;overflow:hidden;background:#f8f6f0}
h2{font:500 20px/42px "Noto Sans CJK JP";color:#4f435e;letter-spacing:1px;margin:0;border-bottom:1px solid #baad97}
i{position:absolute;top:13px;left:15px;color:#705f80;letter-spacing:1px;font:500 18px/1.45 "Noto Sans CJK JP"}
p{font:400 17px/1.6 "Noto Sans CJK JP";color:#50465c;border-top:1px solid #e0dcd5;padding:11px 0 14px;margin:0 15px;text-align:center}
footer{margin-top:24px;border-top:1px solid #baa990;padding-top:17px;font:400 19px/1.7 "Noto Sans CJK JP";color:#554d5e}
.stack{height:404px;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly}
`;
let no = 0;
const page = await browser.newPage({ viewport: { width: 1740, height: 1000 } });
page.setDefaultTimeout(100000);
async function board(file, title, content, footer) {
  const num = String(++no).padStart(2, "0");
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(file)) return;
  await page.setContent(
    '<!doctype html><html lang="ja"><meta charset="UTF-8"><style>' +
      css +
      "</style><main><header><b>✦　P R O J E C T　E L Y S I A</b><aside>SERENA　 /　 FACE STUDY　 0.6.2　 　 " +
      num +
      "</aside></header><h1>" +
      title +
      "</h1><article>" +
      content +
      "</article><footer>" +
      footer +
      "</footer></main></html>",
  );
  await page.evaluate(async () => {
    await Promise.all(Array.from(document.images, (i) => i.decode()));
    await document.fonts.ready;
  });
  await page.locator("main").screenshot({ path: root + "/" + file + ".png" });
  console.log(file);
}
try {
  const explain =
    "原画②の頭頂から顎までを334 pxに合わせた正投影。30°と45°には同じ斜め図を使用。襟と首は比較対象外。";
  for (const [file, title, prefix, folder, footer] of [
    [
      "comparison",
      "セレナの頭部　｜　正面と横顔",
      "",
      "three",
      "同じ照明、同じカラー表示でGLBを比較。",
    ],
    [
      "overlay",
      "原画②との重ね合わせ",
      "overlay-",
      "three",
      "ブラウザの原画表示を40%に固定。二重に見える箇所がずれ。",
    ],
    [
      "clay",
      "石膏表示　｜　眼窩・頬・顎の立体",
      "clay-",
      "three",
      "全パーツを同じ灰色の材質で描画。輪郭線を外し、まつ毛と眉の立体は残した。",
    ],
    [
      "cycles",
      "Blender　｜　編集用原型の確認",
      "",
      "cycles",
      "各.blendを開いてCyclesでレンダリング。WebGLの輪郭処理は使用していない。",
    ],
  ]) {
    const body =
      labels(["②　頭部設計図", ...names]) +
      angles
        .map(
          (a, i) =>
            panel(head(i), ["正面", "斜め", "斜め", "側面"][i]) +
            editions
              .map((v) => panel(cell(v, prefix + a, folder), angleTag(a)))
              .join(""),
        )
        .join("");
    await board(file, title, body, footer + "<br>" + explain);
  }
  const poses = [
    ["0", "通常"],
    ["half", "瞬き 50%", "拡大"],
    ["Blink", "閉眼"],
    ["Smile", "微笑"],
    ["Resolve", "戦闘"],
    ["Open", "開口"],
    ["Open45", "開口 45°"],
    ["shut", "閉眼 45°"],
  ];
  const expression = () =>
    [0, 4]
      .map(
        (start) =>
          labels(
            poses
              .slice(start, start + 4)
              .map(([k, l, m]) => l + (m ? "　" + m : "")),
          ) +
          editions
            .map((v) =>
              poses
                .slice(start, start + 4)
                .map(([k]) => panel(cell(v, k), v === "061" ? old : v))
                .join(""),
            )
            .join(""),
      )
      .join("");
  await board(
    "expression",
    "表情の遷移　｜　まぶた、眉、口角",
    expression(),
    "各段は上から v0.6.1、A、B。半閉眼のみ1.76倍。戦闘表情はResolve、開口はOpenを100%で表示。",
  );

  // The supplied sheets are displayed at native size. Frame the illustrated
  // areas independently, to keep adjacent captions out of a detail window.
  function samples(...regions) {
    return panel(
      '<div class="stack">' +
        regions
          .map(
            ([left, top, w, h]) =>
              '<div style="position:relative;overflow:hidden;width:' +
              w +
              "px;height:" +
              h +
              'px"><img style="position:absolute;left:-' +
              left +
              "px;top:-" +
              top +
              'px" src="' +
              data(originals[3]) +
              '"></div>',
          )
          .join("") +
        "</div>",
    );
  }
  function focus(v, x, y, w, pose) {
    const z = w / 404;
    return panel(
      '<div class="box"><img width="' +
        w +
        '" style="position:absolute;left:' +
        Math.round(202 - (202 + x) * z) +
        "px;top:" +
        Math.round(202 - (202 + y) * z) +
        'px" src="' +
        data(root + "/three/" + v + "-" + pose + ".png") +
        '"></div>',
    );
  }
  const detail =
    labels([
      "①　完成顔の印象",
      "②　頭部の基準",
      "④　虹彩と瞳孔",
      "④　まぶた・まつ毛",
    ]) +
    panel(sheet(1, 241, 360)) +
    panel(head(0)) +
    samples([36, 155, 387, 267]) +
    samples([785, 167, 273, 188], [1056, 168, 247, 186]) +
    labels(["v0.6.1　目元", "A　目元", "B　目元", "④　斜め・側面"]) +
    editions.map((v) => focus(v, 59, 15, 1430, "0")).join("") +
    samples([1219, 519, 277, 156], [1218, 678, 275, 150]) +
    labels(["v0.6.1　口角", "A　口角", "B　口角", "④　通常・開口・微笑"]) +
    editions.map((v) => focus(v, 0, 108, 1500, "0")).join("") +
    samples([42, 693, 164, 105], [206, 693, 165, 105], [869, 693, 168, 105]) +
    labels(["v0.6.1　開口", "A　開口", "B　開口", "④　眉の形"]) +
    editions.map((v) => focus(v, 0, 116, 1500, "Open")).join("") +
    samples([48, 500, 384, 116], [440, 500, 374, 116], [823, 500, 364, 116]);
  await board(
    "detail",
    "瞳の光とまつ毛、口元",
    detail,
    "原画は提供されたWebPの該当箇所を等倍で表示。正面描画を目元は約3.54倍、口元は約3.71倍で表示。①は完成顔の印象を参照するための資料。<br>虹彩上部の影と下の明るい弧、四光の瞳孔、上まぶたの厚み、眉尻の細さを確認。",
  );
  const light =
    labels(["モデル", "旧陰影", "調整後の陰影", "石膏"]) +
    editions
      .map(
        (v, i) =>
          panel(cell(v, "eye"), names[i]) +
          ["before", "0", "clay-0"].map((k) => panel(cell(v, k))).join(""),
      )
      .join("");
  await board(
    "lighting",
    "陰影の比較　｜　鼻下の影と虹彩の反射",
    light,
    "同じ行は同一のメッシュと表情。左端は目元の拡大。中央2列は同じテクスチャで陰影処理のみ変更。<br>石膏ではテクスチャと輪郭線を外し、鼻梁、上まぶた、口角に落ちる陰影を確認。",
  );
  const degrees =
    labels(["原画②　瞳の間隔・位置", ...names]) +
    angles
      .map((a, i) => {
        const t = ref.views[["front", "oblique", "oblique", "profile"][i]];
        const tag =
          a === 90
            ? "虹彩の横位置　" + t.irises[0][0]
            : "瞳の間隔　" + t.spacing;
        return (
          panel(head(i), angleTag(a), tag + " px") +
          editions
            .map((v) => {
              const m = measure[v].views[a],
                p = vis[v][a];
              const x = a === 90 ? m.markers.irisR[0] : m.spacing;
              const u = a === 90 ? p.visible[0][0] : p.spacing;
              return panel(
                cell(v, a),
                angleTag(a),
                "中心頂点　" +
                  x.toFixed(2) +
                  "　／　可視部　" +
                  u.toFixed(2) +
                  "<br>輪郭の平均絶対誤差　" +
                  m.outlineMAE.toFixed(2) +
                  " px",
              );
            })
            .join("")
        );
      })
      .join("");
  await board(
    "angle",
    "斜め図の検証　｜　30°と45°",
    degrees,
    "原画の瞳の間隔比から推定した角度は約" +
      ref.equivalentYaw +
      "°。原画は一枚のイラストなので、頭部全体の角度が同じとは限らない。<br>上3段は両眼の水平間隔、最下段は原画の左端からの横位置。可視部は青い画素の重心。全数値は原画上のpx。",
  );
} finally {
  await browser.close();
}
