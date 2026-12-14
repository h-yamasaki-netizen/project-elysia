// Playwright renders the comparison layout. The original WebPs are read-only.
import { browser } from "../../check.mjs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve("docs/v07");
const json = (name) =>
  JSON.parse(readFileSync(root + "/" + name + ".json", "utf8"));
const originals = json("../v062/references").images.map((x) => resolve(x.path));
const data = (path) =>
  "data:image/" +
  (path.endsWith(".webp") ? "webp" : "png") +
  ";base64," +
  readFileSync(path).toString("base64");
const panel = (html, tag = "", desc = "") =>
  "<section>" +
  html +
  (tag ? "<i>" + tag + "</i>" : "") +
  (desc ? "<p>" + desc + "</p>" : "") +
  "</section>";
const labels = (list) => list.map((x) => "<h2>" + x + "</h2>").join("");

const css = `
*{box-sizing:border-box}body{margin:0;background:#f0eee9;color:#2c263c;font-family:"Noto Sans CJK JP",sans-serif}
main{width:2156px;padding:42px 44px 32px}header{border-top:2px solid #887654;padding-top:22px;display:flex;align-items:center;gap:20px}
b{color:#8c7042;letter-spacing:3px;font:600 18px/1.6 system-ui;letter-spacing:3px}
h1{font:500 40px/1.4 "Noto Serif CJK JP",serif;letter-spacing:2px;margin:10px 0 14px}
aside{margin-left:auto;font-size:18px;color:#716877;letter-spacing:2px}
article{display:grid;grid-template-columns:repeat(4,508px);gap:12px}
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
page.setDefaultTimeout(160000);
async function board(file, title, content, footer) {
  const num = String(++no).padStart(2, "0");
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(file)) return;
  await page.setContent(
    '<!doctype html><html lang="ja"><meta charset="UTF-8"><style>' +
      css +
      "</style><main><header><b>✦　P R O J E C T　E L Y S I A</b><aside>SERENA　 /　 FULL BODY　 0.7　 　 " +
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
const models = ["Legacy", "Master", "Game"];
const names = ["原画 ⑤", "旧 v0.6", "マスター　v0.7", "ゲーム用　v0.7"];
const cell = (file, width = 508, height = width, display = width) => {
  const s =
    typeof file === "number" ? originals[file - 1] : root + "/" + file + ".png";
  return (
    '<div style="position:relative;overflow:hidden;width:' +
    width +
    "px;height:" +
    height +
    'px"><img style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:' +
    display +
    'px" src="' +
    data(s) +
    '"></div>'
  );
};
const crop = (index, x, y, z, w = 508, h = w, clip = 0) => {
  const a = clip
    ? "clip-path:inset(" +
      (index === 5 ? 133 : 0) +
      "px " +
      (1536 - x - clip) +
      "px " +
      (index === 5 ? 56 : 0) +
      "px " +
      (x - clip) +
      "px);"
    : "";
  const html =
    '<img width="1536" style="position:absolute;transform-origin:top left;transform:translate(' +
    (w / 2 - z * (x + 0.5)) +
    "px," +
    (h / 2 - z * (y + 0.5)) +
    "px) scale(" +
    z +
    ");" +
    a +
    '" src="' +
    data(originals[index - 1]) +
    '">';
  return (
    '<div style="position:relative;overflow:hidden;width:' +
    w +
    "px;height:" +
    h +
    'px">' +
    html +
    "</div>"
  );
};
const human = (version, name) => "three/" + version + "-" + name;
const hero = (v, frame, sz = 710) => cell(human(v, frame), 508, sz, sz);
const full = (a, size = 710) =>
  crop(
    5,
    { 0: 262, 30: 607, 45: 607, 90: 934, 180: 1286 }[a],
    467,
    size / 710,
    508,
    size,
    a === 90 ? 135 : 225,
  );
const proof =
  "⑤の頭頂から靴底まで約655 px。正投影で撮影し、身長の差を残しています。斜め図は30°と実45°で共用。腕が重なる部分は原画のままです。";
const row = (title, content) =>
  '<h2 style="grid-column:1/-1">' + title + "</h2>" + content;
const compare = (name, folder = "three") =>
  models.map((v) => panel(cell(folder + "/" + v + "-" + name))).join("");
const table = (overlay) =>
  labels(names) +
  [0, 30, 45, 90, 180]
    .map((a) => {
      const original = full(a, 550);
      return (
        panel(
          original,
          ["正面", "30°", "実 45°", "側面", "背面"][
            [0, 30, 45, 90, 180].indexOf(a)
          ],
        ) +
        models
          .map((v) =>
            panel(
              hero(v, "body" + a, 550) +
                (overlay ? '<div class="source">' + original + "</div>" : ""),
            ),
          )
          .join("")
      );
    })
    .join("");
const cap = (frame, label, w = 508, h = w, d = w) =>
  panel(cell(frame, w, h, d), "", label);
const m = (frame, label, w, h, d) =>
  cap(human("Master", frame), label, w, h, d);
const strip = (width, content) =>
  '<div style="grid-column:1/-1;display:flex;justify-content:space-between;gap:' +
  width +
  'px">' +
  content +
  "</div>";
try {
  await board(
    "turn",
    "セレナ　｜　全身の比率とシルエット",
    table(false),
    proof,
  );
  await board("overlay", "設計図⑤を40%で重ねた比較", table(true), proof);
  await board(
    "portrait",
    "承認済みの顔と、毛先までの流れ",
    labels(["原画 ①・③", ...names.slice(1)]) +
      [
        [0, 241],
        [45, 595],
        [90, 945],
      ]
        .map(
          ([a, x]) =>
            panel(crop(1, x, 337, 1.45, 508, 508, 164), a + "°") +
            compare("face" + a),
        )
        .join("") +
      panel(crop(1, 241, 473, 0.925, 508, 508, 197), "正面") +
      compare("hair0") +
      panel(crop(1, 946, 473, 0.925, 508, 508, 191), "側面") +
      compare("hair90") +
      panel(crop(3, 1043, 336, 1.18, 508, 508, 182), "背面") +
      compare("hair180") +
      row(
        "v0.7 マスター　｜　②の頭部と表情を保持",
        m("face0-bare", "髪と飾りを非表示") +
          m("face0-blink", "閉眼") +
          m("face0-smile", "微笑み") +
          m("face0-resolve", "決意"),
      ),
    "旧版と新2版を同じ縮尺で撮影。①の斜めは実45°の描画と比較。③の背面は配置の資料で、髪の長さは⑤を優先しました。",
  );
  const suit = strip(
    12,
    panel(cell(6, 1018, 585, 1018), "", "原画 ⑥　パーツの分解図") +
      m("suit0", "マスター　ケープとコルセット", 510, 585, 585) +
      m("suit145-bare", "背面の縁と装飾　髪なし", 516, 585, 585),
  );
  await board(
    "tailoring",
    "衣装・手袋・ブーツと双剣",
    suit +
      row(
        "マスター　｜　装飾と裾のディテール",
        m("arms10", "袖口と指の形状") +
          m("boots30", "脚の刺繍とヒール") +
          m("hair45", "髪飾りと肩布") +
          m("pair0-paired", "双剣　ソケット上の静止形状"),
      ) +
      strip(
        12,
        panel(crop(6, 1344, 638, 1.36, 406, 560), "", "原画 ⑥　双剣") +
          m("saber0-paired", "一振りの正面", 256, 560, 560) +
          m("body0-stand", "自然立ち", 448, 560, 560) +
          m("body90-stand", "側面", 375, 560, 560) +
          m("body180-stand", "背面", 535, 560, 560),
      ),
    "双剣の単独表示は同じGLBから他の部位を非表示にして撮影。静止時はソケットの正面が見える向きです。",
  );
  const phases = [3, 18, 34, 52, 70, 89];
  const sequence = (prefix) =>
    strip(
      8,
      phases
        .map((t) =>
          cap(human("Game", prefix + "_" + t), t + "%", 338, 389, 389),
        )
        .join(""),
    );
  await board(
    "motion",
    "姿勢・変形・二次動作の確認",
    labels(["自然立ち", "構え", "走行", "回避"]) +
      ["body30-stand", "body30-guard", "body45-run_25", "body45-dodge_33"]
        .map((f) => panel(hero("Master", f)))
        .join("") +
      row("走行　｜　ゲーム用　64°", sequence("body64-run")) +
      row("回避　｜　ゲーム用　30°", sequence("body30-dodge")) +
      row("通常攻撃・初段　｜　ゲーム用　25°", sequence("action25-strike")) +
      row(
        "双剣の構え　｜　旧版・マスター・ゲーム用と初段のマスター",
        compare("action30-guard") +
          panel(cell(human("Master", "action30-strike_35"))),
      ),
    "位相はクリップ先頭からの割合。同じクリップ時間で骨を評価し、髪・腰布とソケットに追従を加えました。移動距離の検証はゲーム統合後の対象です。",
  );
  const report = json("assets");
  const facts = json("three/frames");
  const specs = models.slice(1).map((v) => {
    const a = report[v],
      r = facts.find((r) => r.file === v + "-body0-paired.png").stats;
    return (
      a.triangles.toLocaleString("en-US") +
      " 面　 /　 " +
      r.calls +
      " 回描画　 /　 " +
      (a.bytes / 1048576).toFixed(2) +
      " MiB"
    );
  });
  await board(
    "lod",
    "マスターとゲーム用の描画差",
    labels(["マスター", "ゲーム用", "マスター", "ゲーム用"]) +
      [
        "body0",
        "body30-wire",
        "face0",
        "face0-bare",
        "body45-clay",
        "suit0",
        "boots30",
        "action30-strike_35",
      ]
        .map((f) =>
          ["Master", "Game"]
            .map((v, i) =>
              cap(
                human(v, f),
                f === "body0" ? specs[i] : f.includes("wire") ? "ワイヤー" : "",
                508,
                f.startsWith("body") ? 676 : 508,
                f.startsWith("body") ? 676 : 508,
              ),
            )
            .join(""),
        )
        .join(""),
    "面数は双剣を含むGLBの三角形数、回数は双剣を表示したカラー描画、容量はGLBのファイルサイズです。",
  );
  await board(
    "passes",
    "制作途中の比較　｜　原画と実際のレンダリング",
    labels(["原画", "初稿", "2稿", "提出版"]) +
      panel(crop(1, 241, 337, 1.45, 508, 508, 164)) +
      ["locks/Game-face0", "second/Game-face0", "three/Game-face0"]
        .map((f) => panel(cell(f)))
        .join("") +
      panel(crop(1, 946, 337, 1.45, 508, 508, 164)) +
      ["locks/Game-face90", "second/Game-face90", "three/Game-face90"]
        .map((f) => panel(cell(f)))
        .join("") +
      panel(crop(3, 1043, 336, 1.18, 508, 508, 182)) +
      ["locks/Game-hair180", "second/Game-hair180", "three/Game-hair180"]
        .map((f) => panel(cell(f)))
        .join("") +
      panel(full(0)) +
      ["first/Game-body0", "second/Game-body0", "three/Game-body0"]
        .map((f) => panel(cell(f, 508, 710, 710)))
        .join("") +
      panel(full(90)) +
      ["first/Game-body90", "second/Game-body90", "three/Game-body90"]
        .map((f) => panel(cell(f, 508, 710, 710)))
        .join(""),
    "ゲーム用同士を比較。初稿の頭部は全身制作前の状態です。前髪の奥行き、後ろ髪の位相、肩布と腰布、宝石の位置を順に変更しました。",
  );
} finally {
  await browser.close();
}
