// Build review sheets from captured game pixels. No simulation state is changed.
import { browser } from "../check.mjs";
import { readFileSync, existsSync } from "node:fs";
const output = "docs/screenshots";
const frames = Array.from({ length: 12 }, (_, i) => String(i).padStart(2, "0"));
const follow = ["00", "02", "03", "04", "05", "08", "11"];
const img = (f) =>
  "data:image/" +
  (f.endsWith("jpg") ? "jpeg" : "png") +
  ";base64," +
  readFileSync(f).toString("base64");
const captured = (v, key) => output + "/" + v + "/" + key + ".jpg";
const time = (n) =>
  String(Math.round((+n * 1000) / 12)).padStart(3, "0") + " ms";
const timing = ["before", "after"].map((v) =>
  JSON.parse(readFileSync(output + "/" + v + "/timing.json")),
);
try {
  const page = await browser.newPage({
    viewport: { width: 1520, height: 3100 },
  });
  page.setDefaultTimeout(120000);
  async function sheet(name, title, headers, rows, width = 1480) {
    await page.setContent(`<style>
 body{margin:0;color:#e6efff;font:17px system-ui}main{width:${width}px;box-sizing:border-box;padding:30px 36px 36px;background:linear-gradient(125deg,#172d4b,#081225)}
 article,header{display:grid;grid-template-columns:repeat(${headers.length},minmax(0,1fr));gap:14px}header{color:#a4ddef;letter-spacing:1px;font-weight:bold;margin:20px 0 0}
 h1{margin:0 0 8px;color:#ffe1a0;font:23px Georgia;letter-spacing:4px}h2{font-size:19px;font-weight:500;margin:0}p{margin:16px 0 5px;color:#d1dfed;font-size:15px}img{width:100%;border-radius:3px;display:block}
 </style><main><h1>PROJECT ELYSIA　 /　 0.5.2</h1><h2>${title}</h2><header>${headers.map((t) => "<div>" + t + "</div>").join("")}</header>
 ${rows.map((row) => "<article>" + row.map(([title, file]) => "<div><p>" + title + '</p><img src="' + img(file) + '"></div>').join("") + "</article>").join("")}</main>`);
    await page
      .locator("img")
      .evaluateAll((imgs) => Promise.all(imgs.map((o) => o.decode())));
    await page
      .locator("main")
      .screenshot({ path: output + "/" + name + ".jpg", quality: 93 });
    console.log(name);
  }
  if (existsSync("docs/phase-d/after/timing.json")) {
    const paths = ["before", "after"].map((v) => "docs/phase-d/" + v + "/");
    const phaseD = paths.map((v) =>
      JSON.parse(readFileSync(v + "timing.json")),
    );
    const labels = ["改修前　 Phase C　・　885d538", "改修後　 Phase D"];
    for (const [move, title, selected] of [
      ["cross", "クロススラッシュ", [2, 3, 5, 6]],
      ["eclipse", "エクリプスブレイカー", [8, 16, 22, 26, 30]],
    ]) {
      const shot = (column, i) => [
        phaseD[column][move][i].ms +
          " ms　　敵 HP " +
          phaseD[column][move][i].hp,
        paths[column] + move + String(i).padStart(2, "0") + ".jpg",
      ];
      await sheet(
        "../phase-d/" + move,
        title + "　｜　同時刻の戦闘画面",
        labels,
        selected.map((i) => paths.map((_, j) => shot(j, i))),
      );
      const sequence = phaseD[1][move].map((_, i) => shot(1, i)),
        rows = [];
      for (let i = 0; i < sequence.length; i += 4)
        rows.push(sequence.slice(i, i + 4));
      await sheet(
        "../phase-d/" + move + "-frames",
        title + "　｜　改修後・100 ms間隔",
        ["", "", "", ""],
        rows,
        1820,
      );
    }
    await sheet("../phase-d/field", "藤の石橋　｜　出発地点と川岸", labels, [
      paths.map((p) => ["開始地点", p + "entry.jpg"]),
      paths.map((p) => ["戦闘カメラ", p + "cross09.jpg"]),
    ]);
    await sheet(
      "../phase-d/passes",
      "演出の調整　｜　石橋の手前",
      ["第1稿", "第2稿", "最終稿"],
      ["cross05", "eclipse11", "eclipse25"].map((file) =>
        ["pass1", "pass2", "after"].map((dir) => [
          file.slice(-2) * 100 + " ms",
          "docs/phase-d/" + dir + "/" + file + ".jpg",
        ]),
      ),
      1880,
    );
  }

  for (const [mode, keys] of process.argv.includes("--arts-only")
    ? []
    : [
        ["side", frames],
        ["play", follow],
      ]) {
    const cols = mode === "side" ? 4 : 3;
    const selected =
      mode === "side" ? ["02", "03", "04", "05"] : ["00", "03", "04", "05"];
    await sheet(
      mode === "side" ? "comparison" : "gameplay",
      mode === "side"
        ? "初段　｜　固定視点・同一入力"
        : "初段　｜　追従カメラ・HUD",
      ["改修前　 v0.2.0", "改修後　 v0.5.2"],
      selected.map((i) =>
        ["before", "after"].map((v, n) => [
          time(i) + "　敵 HP " + timing[n][+i].hp,
          captured(v, mode + i),
        ]),
      ),
    );
    for (const v of ["before", "after"]) {
      const parts = [];
      for (let i = 0; i < keys.length; i += cols)
        parts.push(
          keys.slice(i, i + cols).map((k) => [time(k), captured(v, mode + k)]),
        );
      await sheet(
        v + "/" + mode,
        (v === "before" ? "改修前　 v0.2.0" : "改修後　 v0.5.2") +
          (mode === "side" ? "　｜　固定視点" : "　｜　ゲーム画面"),
        Array(cols).fill(""),
        parts,
        1720,
      );
    }
  }
  await sheet(
    "passes",
    "初段　｜　発光と構図の調整",
    ["第1稿", "第2稿", "最終稿"],
    ["side03", "side04", "play04"].map((k) =>
      ["pass1", "pass2", "after"].map((v) => [
        time(k.slice(-2)),
        captured(v, k),
      ]),
    ),
    1720,
  );
  if (existsSync("docs/quality/current/back.png")) {
    const angles = ["face", "front", "side", "back"];
    await sheet(
      "materials",
      "セレナ　｜　同一形状・同一光源",
      ["標準 MToon", "採用したカスタム陰影"],
      angles.map((k, i) =>
        ["docs/screenshots/mtoon", "docs/quality/current"].map((v) => [
          ["顔", "正面", "横", "背面"][i],
          v + "/" + k + ".png",
        ]),
      ),
      1280,
    );
  }
} finally {
  await browser.close();
}
