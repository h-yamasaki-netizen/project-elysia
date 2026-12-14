// Playwright renders the comparison layout. The original WebPs are read-only.
import { browser } from "../../check.mjs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve("docs/v063");
const json = (name) =>
  JSON.parse(readFileSync(root + "/" + name + ".json", "utf8"));
const shape = json("shape"),
  camera = json("camera"),
  eyes = json("three/metrics");
const originals = json("../v062/references").images.map((x) => resolve(x.path));
const editions = ["061", "A", "B", "C"],
  angles = [0, 28, 30, 45, 90];
const names = ["v0.6.1", "v0.6.2  A", "v0.6.2  B", "v0.6.3  C　｜　新案"];
const origins = [237, 591, 591, 591, 961];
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
    (201.5 - x) +
    "px;top:" +
    (201.5 - y) +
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

const css = `
*{box-sizing:border-box}body{margin:0;background:#f0eee9;color:#2c263c;font-family:"Noto Sans CJK JP",sans-serif}
main{width:2156px;padding:42px 44px 32px}header{border-top:2px solid #887654;padding-top:22px;display:flex;align-items:center;gap:20px}
b{color:#8c7042;letter-spacing:3px;font:600 18px/1.6 system-ui;letter-spacing:3px}
h1{font:500 40px/1.4 "Noto Serif CJK JP",serif;letter-spacing:2px;margin:10px 0 14px}
aside{margin-left:auto;font-size:18px;color:#716877;letter-spacing:2px}
article{display:grid;grid-template-columns:repeat(5,404px);gap:12px}
section{position:relative;overflow:hidden;background:#f8f6f0;border-radius:6px}
section img{display:block}
.box{position:relative;width:404px;height:404px;overflow:hidden;background:#f8f6f0}
h2{font:500 20px/42px "Noto Sans CJK JP";color:#4f435e;letter-spacing:1px;margin:0;border-bottom:1px solid #baad97}
i{position:absolute;top:13px;left:15px;color:#705f80;letter-spacing:1px;font:500 18px/1.45 "Noto Sans CJK JP"}
p{font:400 17px/1.6 "Noto Sans CJK JP";color:#50465c;border-top:1px solid #e0dcd5;padding:11px 0 14px;margin:0 15px;text-align:center}
footer{margin-top:24px;border-top:1px solid #baa990;padding-top:17px;font:400 19px/1.7 "Noto Sans CJK JP";color:#554d5e}
.source{position:absolute;top:0;left:0;opacity:.4}.stat{margin:18px 22px;font-size:17px;line-height:1.75}
.pair{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,1008px);gap:16px;justify-content:space-between}
.under{display:flex;align-items:center;gap:20px}
section svg{position:absolute;top:0;left:0}
h3{margin:0;padding:14px 24px;background:#f8f6f0;font:500 22px/1.6 "Noto Sans CJK JP";color:#55445f;letter-spacing:1px}
.stack{height:404px;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly}
`;
let no = 0;
const page = await browser.newPage({ viewport: { width: 2156, height: 1000 } });
page.setDefaultTimeout(100000);
async function board(file, title, content, footer) {
  const num = String(++no).padStart(2, "0");
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(file)) return;
  await page.setContent(
    '<!doctype html><html lang="ja"><meta charset="UTF-8"><style>' +
      css +
      "</style><main><header><b>✦　P R O J E C T　E L Y S I A</b><aside>SERENA　 /　 FACE STUDY　 0.6.3　 　 " +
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
const labels4 = ["正面", "推定 28°　弱透視", "30°", "実 45°", "側面 90°"];
const view = (v, a, d = a === 28 ? 16 : 0) =>
  shape[v].views.find((t) => t.angle === a && t.distance === d);
const f = (x) => x.toFixed(2);
const dx = (x) => (x > 0 ? "+" : "") + x.toFixed(1);
const lines = (p, i) => {
  const points = p.outline,
    split = points.findIndex(([y], j) => j && y < points[j - 1][0]);
  const sets = [points.slice(0, split), points.slice(split), p.jawRight];
  const mark = (x, y, col) =>
    '<circle cx="' +
    (202 + x - origins[i]) +
    '" cy="' +
    (y - 169) +
    '" r="3" stroke="white" stroke-width=".85" fill="' +
    col +
    '"/>';
  return (
    '<svg width="404" height="404">' +
    [1, 2]
      .map((j) => {
        const color = j === 1 ? "#ca4b54" : "#008e95";
        const lines = sets
          .filter((t) => t.length)
          .map(
            (t) =>
              '<polyline stroke="' +
              color +
              '" fill="none" stroke-width="1.5" points="' +
              t
                .map((a) => [202 + a[j] - origins[i], a[0] - 169].join(","))
                .join(" ") +
              '"/>',
          )
          .join("");
        const [x, y] = p.points[3],
          k = j === 1 ? 1 : 0;
        return (
          lines + mark(x - k * p.chinDelta[0], y - k * p.chinDelta[1], color)
        );
      })
      .join("") +
    "</svg>"
  );
};
const headRender = (v, a, i, mode) => {
  const isJaw = mode === "jaw",
    p = view(v, a);
  const caption = isJaw
    ? "輪郭平均 " +
      f(p.mae) +
      "　下顔最大 " +
      f(p.lowerMax) +
      "<br>顎先 Δx " +
      dx(p.chinDelta[0]) +
      "　Δy " +
      dx(p.chinDelta[1])
    : "";
  const addition =
    mode === "overlay"
      ? '<div class="source">' + head(i) + "</div>"
      : isJaw
        ? lines(p, i)
        : "";
  return panel(
    cell(v, (mode === "clay" ? "clay-" : "") + a) + addition,
    "",
    caption,
  );
};
const hero = (file) =>
  labels(["原画 ②　頭部", ...names]) +
  angles
    .map(
      (a, i) =>
        panel(
          head(i),
          labels4[i],
          file === "jaw"
            ? "基準　頭部高 334 px<br>首・耳は輪郭集計から除外"
            : "",
        ) + editions.map((v) => headRender(v, a, i, file)).join(""),
    )
    .join("");
const close = (v, k) =>
  '<img width="1008" src="' +
  data(root + "/three/" + v + "-" + k + ".png") +
  '">';
const crop = (n, x, y, w, h, z) =>
  '<div style="position:relative;width:' +
  w +
  "px;height:" +
  h +
  'px;overflow:hidden"><img width="' +
  1536 * z +
  '" style="position:absolute;left:' +
  (w / 2 - (x + 0.5) * z) +
  "px;top:" +
  (h / 2 - (y + 0.5) * z) +
  'px" src="' +
  data(originals[n - 1]) +
  '"></div>';
const title = (txt, h, sub = "") => panel("<h3>" + txt + "</h3>" + h, "", sub);
const pairs = (arr) => '<div class="pair">' + arr.join("") + "</div>";
const legend =
  "正面・30°・45°・側面は正投影。推定28°は頭部高の16倍の距離から撮影。原画の斜め図は3行とも共通。頭部中心と縮尺は全版で固定。";
const partNames = ["開口", "可視虹彩", "白目", "上まつ毛", "眉"],
  keys = ["aperture", "iris", "sclera", "lashes", "brow"];
const order = ["drawing", ...editions],
  captions = ["原画 ②", ...names];
try {
  await board(
    "comparison",
    "セレナの頭部　｜　カラー比較",
    hero("color"),
    legend,
  );
  await board("overlay", "原画 ② を40%で重ねた比較", hero("overlay"), legend);
  await board("clay", "眼窩・頬・下顎の形状　｜　石膏", hero("clay"), legend);
  await board(
    "jaw",
    "輪郭の差　｜　赤は原画、青緑は立体の投影",
    hero("jaw"),
    "顎先を丸印で表示。横方向の差を原寸の px で集計。斜め右の下顎は独立した追加計測で、平均・下顔最大には含めていません。" +
      legend,
  );
  function detailText(v) {
    const m = eyes[v].right;
    return (
      "画面右　　開口 " +
      f(m.size[0]) +
      " × " +
      f(m.size[1]) +
      " px　　 面積 " +
      f(m.aperture.area) +
      " px²　　 虹彩の遮蔽 " +
      (m.covered * 100).toFixed(1) +
      "%"
    );
  }
  await board(
    "detail",
    "開いた目の形　｜　原画の1 px を4 px で表示",
    pairs([
      title(
        "原画 ②　両目の大きさと形の基準",
        crop(2, 237, 381, 1008, 320, 4),
        detailText("drawing"),
      ),
      title(
        "補助資料　｜　① の顔と ④ の上まぶた",
        '<div class="under">' +
          crop(1, 241, 371, 474, 320, 1.95) +
          crop(4, 924, 264, 514, 320, 1.95) +
          "</div>",
        "① ④ は意匠を参照。左の②と下の4モデルが同じ縮尺です。",
      ),
      ...editions.map((v, i) =>
        title(names[i], close(v, "eye-color"), detailText(v)),
      ),
    ]),
    "まぶたの内側が開口。上まつ毛を除き、白目の影と角膜に映る光を含めました。瞼に隠れた原画の虹彩は、見える外周から推定した値です。",
  );
  function channel(v, i) {
    const img =
      '<div style="height:125px;position:relative;overflow:hidden"><img style="position:absolute;top:' +
      -i * 124 +
      'px;left:-6px" width="416" src="' +
      data(root + "/three/" + v + "-difference.png") +
      '"></div>';
    const a = eyes[v].left[keys[i]],
      b = eyes[v].right[keys[i]];
    return panel(
      img,
      "",
      v === "drawing"
        ? partNames[i] +
            "　" +
            Math.round(a.area) +
            " / " +
            Math.round(b.area) +
            " px²"
        : "IoU　" +
            a.iou.toFixed(3) +
            "　/　" +
            b.iou.toFixed(3) +
            "<br>面積比　" +
            a.ratio.toFixed(3) +
            "　/　" +
            b.ratio.toFixed(3),
    );
  }
  const curves = json("three/curves");
  function linePlot(v, color, dash = false) {
    const line = (points, i) =>
      '<polyline fill="none" stroke="' +
      color +
      '" stroke-width="2.3" ' +
      (dash ? 'stroke-dasharray="6 5"' : "") +
      ' points="' +
      points
        .map((p) => [(p[0] - 111) * 4, (p[i] - 341) * 4].join(","))
        .join(" ") +
      '"/>';
    return Object.values(curves[v])
      .map((face) =>
        Object.values(face)
          .map((run) => line(run, 1) + line(run, 2))
          .join(""),
      )
      .join("");
  }
  const charts = pairs(
    editions.map((v, i) =>
      title(
        names[i] + "　｜　赤は原画、青緑の破線は実描画",
        '<div style="position:relative"><div style="opacity:.52">' +
          close(v, "eye-color") +
          '</div><svg width="1008" height="320">' +
          linePlot("drawing", "#bf3744") +
          linePlot(v, "#007e88", true) +
          "</svg></div>",
      ),
    ),
  );
  await board(
    "masks",
    "目の形の差　｜　紫は一致、赤は原画のみ、青緑はモデルのみ",
    labels(captions) +
      partNames
        .map((n, i) => order.map((v) => channel(v, i)).join(""))
        .join("") +
      charts,
    "数値は画面左 / 画面右。実際に見える表面を、色分けして再描画した結果です。まつ毛は上の主線と毛先を含め、二重線を除いています。",
  );
  const trials = [
    [28, 0, "28-ortho"],
    [28, 16, "28"],
    [30, 0, "30"],
    [45, 0, "45"],
    [45, 16, "45-weak"],
  ];
  const trialName = [
    "28°　正投影",
    "推定 28°　弱透視",
    "30°　正投影",
    "実 45°　正投影",
    "実 45°　弱透視",
  ];
  const plot = () => {
    const xs = (a) => 65 + (a - 25) * 35,
      ys = (v) => 251 - Math.min(26, v) * 8.6;
    const mark = (x, y, t) =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" fill="#75667d" font-size="16">' +
      t +
      "</text>";
    const r = camera.base.A.scan;
    return (
      '<svg style="position:relative" width="1008" height="315">' +
      [5, 10, 15, 20, 25]
        .map(
          (v) =>
            '<path stroke="#e6dfd3" d="M55 ' +
            ys(v) +
            ' h900"/>' +
            mark(24, ys(v) + 5, v),
        )
        .join("") +
      [25, 28, 30, 35, 40, 45, 50]
        .map((v) => mark(xs(v) - 12, 279, v + "°"))
        .join("") +
      [0, 32, 16, 8]
        .map(
          (d, j) =>
            '<polyline fill="none" stroke="' +
            ["#9563a7", "#c2774e", "#007c88", "#777e59"][j] +
            '" stroke-width="2.5" points="' +
            r
              .filter((p) => p.distance === d)
              .map((p) => [xs(p.angle), ys(p.cost)].join(","))
              .join(" ") +
            '"/>',
        )
        .join("") +
      '<path d="M170 25v225" stroke-dasharray="4 4" stroke="#55445f"/></svg>'
    );
  };
  await board(
    "angle",
    "原画の斜め図に近いカメラを探す",
    labels(trialName) +
      ["A", "C"]
        .map((v) =>
          trials
            .map(([a, d, name]) => {
              const p = view(v, a, d);
              return panel(
                cell(v, name) + '<div class="source">' + head(1) + "</div>",
                v === "C" ? "新案 C" : "旧案 A",
                "輪郭平均 " +
                  f(p.mae) +
                  "　顎先 Δx " +
                  dx(p.chinDelta[0]) +
                  "<br>虹彩の中心間隔 " +
                  f(p.irisSpan) +
                  " px",
              );
            })
            .join(""),
        )
        .join("") +
      pairs([
        title(
          "旧案 A の7領域の平均差　｜　小さいほど原画に近い",
          plot(),
          "紫は正投影、橙は32頭分、青緑は16頭分、緑は8頭分の距離。",
        ),
        title(
          "原画 ②　と各投影の最小値",
          '<div class="under">' +
            head(1) +
            '<div class="stat">' +
            camera.base.A.minima
              .map(
                (m) =>
                  (m.distance ? "距離 " + m.distance + " 頭分" : "正投影") +
                  "　　" +
                  m.angle +
                  "°　　" +
                  m.cost.toFixed(3) +
                  " px",
              )
              .join("<br>") +
            "<br><br>原画の虹彩間隔　100.12 px<br>28°と45°を同じ縮尺で比較。</div></div>",
        ),
      ]),
    "固定軸で25〜50°、0.5°刻み。28°は旧案 A での推定。実45°では顎の前後位置と虹彩間隔の両方に差が残ります。",
  );
  const poses = ["Blink", "Blink45", "Smile", "Resolve", "Open"];
  await board(
    "expression",
    "まばたき・表情・視線",
    labels(["閉眼", "閉眼　45°", "微笑み", "決意", "開口"]) +
      editions
        .map((v, i) =>
          poses.map((k) => panel(cell(v, k), names[i].split("　")[0])).join(""),
        )
        .join("") +
      pairs(
        ["gaze-1", "gaze1", "blink0.5", "blink1"].map((key, i) =>
          title(
            [
              "新案　視線左",
              "新案　視線右",
              "新案　まばたき 50%",
              "新案　まばたき 100%",
            ][i],
            close("C", key),
          ),
        ),
      ),
    "同じシェイプキーを同じ割合で再生。閉眼は左右の Blink、視線は GazeLeft と GazeRight です。",
  );
} finally {
  await browser.close();
}
