// Playwright renders the comparison layout. The original WebPs are read-only.
import { browser } from "../../check.mjs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve("docs/v071");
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
      "</style><main><header><b>✦　P R O J E C T　E L Y S I A</b><aside>SERENA　 /　 FORM STUDY　 0.7.1　 　 " +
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
const models = ["Before", "Master", "Game"];
const names = [
  "設計図 / Nano Banana 3",
  "改修前　v0.7 Master",
  "改修後　v0.7.1 Master",
  "ゲーム用　v0.7.1 Game",
];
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
  "⑤の頭頂から靴底まで約655 px。正投影で撮影し、身長の差を残しています。斜め図には45°の撮影を並べました。腕が重なる部分は原画のままです。";
const row = (title, content) =>
  '<h2 style="grid-column:1/-1">' + title + "</h2>" + content;
const compare = (name, folder = "three") =>
  models.map((v) => panel(cell(folder + "/" + v + "-" + name))).join("");
const strip = (width, content) =>
  '<div style="grid-column:1/-1;display:flex;justify-content:space-between;gap:' +
  width +
  'px">' +
  content +
  "</div>";
const four = [0, 45, 90, 180],
  angle = (a) => ({ 0: "正面", 45: "斜め 45°", 90: "側面", 180: "背面" })[a];
const source = (n, x, y, size) => crop(n, x, y, 508 / size);
const line = (frame, original, title = "") =>
  panel(original, title) + compare(frame);
const wide = (frame, w = 603) =>
  models.map((v) => panel(hero(v, frame, w))).join("");
const arms = (frame, body) =>
  row(body, panel(full(0, 604), "⑤ Tポーズ") + wide(frame, 604));
const trial = (id, view) => panel(cell("trials/" + id + "-neck" + view));
const units = json("sections");
const waist = Object.values(units["180"].spans).map((k) => k.waistAndHair);
const inventory = json("assets");
const count = (v) => inventory[v].triangles.toLocaleString("ja-JP");
try {
  await board(
    "turn",
    "セレナ　全身の比率と輪郭",
    labels(names) +
      four
        .map((a) => panel(full(a, 616), angle(a)) + wide("body" + a, 616))
        .join(""),
    proof + "　腕は前腕を中心に伸ばし、自然立ちを優先しました。",
  );
  await board(
    "portrait",
    "髪の量と毛流れ　/　頭頂から腰の抜けまで",
    labels(names) +
      four
        .map((a, i) =>
          line(
            "hair" + a,
            crop(
              1,
              [241, 596, 946, 1316][i],
              468,
              508 / 548,
              508,
              508,
              [180, 161, 161, 203][i],
            ),
            "① " + angle(a),
          ),
        )
        .join("") +
      row(
        "③ 後ろ髪　/　⑤の背面、腰の高さで測定した外幅",
        panel(crop(3, 1048, 355, 508 / 411, 508, 508, 151), "③ 毛束") +
          models
            .map((v, i) =>
              panel(
                cell(human(v, "hair180"), 508, 400, 508),
                "",
                waist[i + 1] + " px",
              ),
            )
            .join(""),
      ),
    "上段の原画は髪の構成を見るため①をトリミング。3Dの3列は同一縮尺です。幅は⑤の基準線から下に227 px、5行の中央値。原画は " +
      waist[0] +
      " px。",
  );
  await board(
    "mount",
    "髪飾り　/　こめかみに沿う星の取り付け面",
    labels(names) +
      line("mount0", source(1, 327, 305, 224), "① 正面") +
      line("mount45", source(1, 657, 300, 221), "① 斜め") +
      line("mount90", source(1, 964, 299, 220), "① 側面") +
      row(
        "装飾の構造と顔全体のバランス",
        panel(source(6, 923, 544, 216), "⑥ 正面・側面") + compare("face0"),
      ),
    "金枠と青い石をまとめて側頭部へ向け、羽根を後方へ展開。正面では細く、側面からは面が見えます。中央の顔はCのままです。",
  );
  await board(
    "neck",
    "顎・襟・ケープ　/　首を取り巻く余白",
    labels(names) +
      line("neck0", source(1, 241, 464, 255), "① 正面") +
      line("neck90", source(1, 925, 464, 253), "① 側面") +
      line("face90", source(2, 951, 397, 385), "② 頭部"),
    "側面の手前にある黒い円形はTポーズでこちらに伸ばした手です。首の伸びと衣装の下げ幅を分けて調整しました。",
  );
  await board(
    "arms",
    "腕の比率　/　前腕・手首・指先",
    labels(names) +
      arms("body0", "Tポーズ　/　肩から中指まで") +
      row(
        "上腕と前腕の拡大　/　同じ距離で肩の端から指先まで",
        line("arm0", crop(5, 397, 281, 508 / 222, 508, 508, 89), "⑤ 袖の意匠"),
      ) +
      arms("body0-stand", "自然立ち　/　手首の高さと左右の収まり") +
      line("hang0-stand", source(5, 334, 375, 245), "⑤ 腰布"),
    "原画に自然立ちはありません。旧版と新版を同じ正投影で比較。肩・肘・手首の横座標は中心から57・128・170 px → 57・145・222 px。",
  );
  await board(
    "hands",
    "左右の手　/　構えでの指の重なり",
    labels(names) +
      ["right", "left"]
        .map(
          (s, i) =>
            row(
              (i ? "左手" : "右手") + "　/　手のひら側",
              line(
                s + "15-guard",
                crop(6, 473, 750, 508 / 167, 508, 508, 54),
                "⑥ 手袋",
              ),
            ) +
            row(
              (i ? "左手" : "右手") + "　/　外側から見た指の曲がり",
              line(s + "90-guard", source(6, 1282, 527, 180), "⑥ 柄の意匠"),
            ),
        )
        .join("") +
      row(
        "共通の構え　/　全身の中での向き",
        line("action30-guard", full(0, 508), "⑤ 比率のみ"),
      ),
    "原画に握りの指定はありません。拡大は構えから片側の前腕・手・小道具を抽出。全身と同じ骨、同じウェイトで、視点は手のローカル座標に固定しています。",
  );
  const moves = ["stand", "guard", "run", "dodge", "strike"];
  await board(
    "motion",
    "姿勢の連続確認　/　ゲーム用モデル",
    moves
      .map((p, i) => {
        const times = i < 2 ? [3, 34, 70] : [3, 18, 34, 52, 70, 89];
        const w = i < 2 ? 676 : 336;
        return row(
          ["自然立ち", "戦闘時の構え", "走行", "回避", "通常攻撃・初段"][i],
          strip(
            8,
            times
              .map((t) =>
                panel(
                  cell(
                    human(
                      "Game",
                      "action" + [0, 30, 64, 30, 25][i] + "-" + p + "_" + t,
                    ),
                    w,
                    i < 2 ? 506 : w,
                    i < 2 ? 627 : w,
                  ),
                  t + "%",
                ),
              )
              .join(""),
          ),
        );
      })
      .join("") +
      ["right", "left"]
        .map((s, i) =>
          row(
            (i ? "左手" : "右手") + "　/　手首に追従した斜め45°",
            ["guard", "run_18", "dodge_52", "strike_34"]
              .map((p, j) =>
                panel(
                  cell(human("Game", s + "45-" + p)),
                  ["構え", "走行 18%", "回避 52%", "初段 34%"][j],
                ),
              )
              .join(""),
          ),
        )
        .join(""),
    "数字は各クリップの位相です。自然立ちと構えは上体と毛先・衣装の小さな動きも比較できます。手の列では手首を基準に指のずれを追えます。",
  );
  await board(
    "lod",
    "マスターとゲーム用の形状",
    labels([
      "マスター　" + count("Master") + " 三角形",
      "ゲーム用　" + count("Game") + " 三角形",
      "マスター　各部",
      "ゲーム用　各部",
    ]) +
      ["face0", "face0-bare", "face0-blink", "body45-clay", "body30-wire"]
        .map(
          (key, i) =>
            ["Master", "Game"].map((v) => panel(cell(human(v, key)))).join("") +
            ["Master", "Game"]
              .map((v) =>
                panel(
                  cell(
                    human(
                      v,
                      [
                        "mount90",
                        "neck0",
                        "hair45",
                        "right45-guard",
                        "left45-guard",
                      ][i],
                    ),
                  ),
                ),
              )
              .join(""),
        )
        .join(""),
    "顔Cは両版とも同じ局所形状・表情を保持。輪郭線の追加描画はマスターで行います。ワイヤーでは肌と衣装の分割差を確認できます。",
  );
  await board(
    "passes",
    "首の長さ　/　3案の比較",
    labels(["旧 v0.7 Master", "案 A　＋5%", "案 B　＋10%", "採用　＋15%"]) +
      [0, 90]
        .map((a) =>
          row(
            angle(a),
            panel(cell(human("Before", "neck" + a))) +
              trial("Five", a) +
              trial("Ten", a) +
              panel(cell(human("Game", "neck" + a))),
          ),
        )
        .join(""),
    "3案は同じゲーム用モデル、同じ襟と肩の位置で比較。首の基準は首骨から頭骨までの垂直距離 27 px。顎と襟が重なりにくい＋15%を選びました。",
  );
} finally {
  await browser.close();
}
