// Build review sheets from captured game pixels. No simulation state is changed.
import { browser } from "../check.mjs";
import { readFileSync } from "node:fs";
const output = "docs/v06";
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
 </style><main><h1>PROJECT ELYSIA　 /　 0.6</h1><h2>${title}</h2><header>${headers.map((t) => "<div>" + t + "</div>").join("")}</header>
 ${rows.map((row) => "<article>" + row.map(([title, file]) => "<div><p>" + title + '</p><img src="' + img(file) + '"></div>').join("") + "</article>").join("")}</main>`);
    await page
      .locator("img")
      .evaluateAll((imgs) => Promise.all(imgs.map((o) => o.decode())));
    await page
      .locator("main")
      .screenshot({ path: output + "/" + name + ".jpg", quality: 93 });
    console.log(name);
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
      ["改修前　 v0.5.2", "改修後　 v0.6"],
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
        (v === "before" ? "改修前　 v0.5.2" : "改修後　 v0.6") +
          (mode === "side" ? "　｜　固定視点" : "　｜　ゲーム画面"),
        Array(cols).fill(""),
        parts,
        1720,
      );
    }
  }
  const pair = (file, label) =>
    ["before", "after"].map((dir) => [label, output + "/" + dir + "/" + file]);
  await sheet(
    "serena",
    "セレナ　｜　同じ検証室・同じ方向",
    ["v0.5.2　VRM", "v0.6　オリジナルGLB"],
    ["face", "front", "side", "back"].map((key, i) =>
      pair(key + ".png", ["顔", "正面", "側面", "背面"][i]),
    ),
  );
  await sheet(
    "process",
    "セレナ　｜　設計からゲーム用モデルへ",
    ["Imagegen　設計", "Blender　初稿", "Three.js　実画面"],
    [
      [
        ["顔・目・毛束", "docs/v06/design/head.png"],
        ["前髪と目元", "docs/v06/pass1/face.png"],
        ["額の影・まつ毛・虹彩", "docs/v06/after/face.png"],
      ],
      [
        ["四方向の設計", "docs/v06/design/serena.png"],
        ["後ろ髪の空隙", "docs/v06/pass1/back.png"],
        ["中間の毛束と裾の刺繍", "docs/v06/after/back.png"],
      ],
      [
        ["衣装・双剣の設計", "docs/v06/design/parts.png"],
        ["肩の貫通", "docs/v06/pass1/three.png"],
        ["肩の外形と布の間隔", "docs/v06/after/three.png"],
      ],
    ],
    1750,
  );
  await sheet(
    "mesh",
    "同じGLB　｜　スキニングと表情",
    ["メッシュ", "構造", "ゲーム描画"],
    [
      [
        ["三角形", "wire"],
        ["関節", "skeleton"],
        ["軽量モデル", "low"],
      ],
      [
        ["閉眼", "blink"],
        ["集中", "focus"],
        ["微笑", "smile"],
      ],
    ].map((row) => row.map(([nm, k]) => [nm, output + "/after/" + k + ".jpg"])),
    1736,
  );
  for (const [name, num] of [
    ["run", 8],
    ["strike", 10],
    ["dodge", 8],
  ]) {
    const groups = [];
    for (let j = 0; j < num; j += 4) {
      for (const d of ["before", "after"]) {
        groups.push(
          Array.from({ length: Math.min(num - j, 4) }, (_, i) => [
            (d == "before" ? "v0.5.2" : "v0.6") + "　" + (i + j + 1),
            output + "/" + d + "/" + name + "-" + (i + j) + ".png",
          ]),
        );
      }
    }
    await sheet(
      name,
      name.toUpperCase() + "　｜　各組の上段が旧版、下段が改修版",
      Array(4).fill(""),
      groups,
      1770,
    );
  }
  await sheet(
    "beast",
    "魔晶獣　｜　設計・調整と実戦の状態遷移",
    ["", "", ""],
    [
      [
        ["設計図", "design/beast.png"],
        ["初稿", "pass1/beast-front.jpg"],
        ["再造形", "after/beast-front.jpg"],
      ],
      ...[
        ["profile", "angle", "bound"],
        ["stalk", "release", "land"],
        ["ouch", "fall", "front"],
      ].map((row, j) =>
        row.map((k, i) => [
          [
            "側面",
            "斜め",
            "移動",
            "予兆 530 ms",
            "跳躍 765 ms",
            "着地 848 ms",
            "被弾",
            "撃破",
            "正面",
          ][i + j * 3],
          "after/beast-" + k + ".jpg",
        ]),
      ),
    ].map((row) => row.map(([a, b]) => [a, output + "/" + b])),
    1740,
  );
  await sheet(
    "entry",
    "ゲーム画面　｜　低画質、1280×720",
    ["v0.5.2", "v0.6"],
    [
      pair("entry.png", "開始地点"),
      pair("play04.jpg", "通常攻撃 333 ms（中画質）"),
    ],
    1750,
  );
} finally {
  await browser.close();
}
