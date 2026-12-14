import { browser } from "../../check.mjs";
import { preview } from "vite";
import { resolve } from "node:path";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const root = resolve("studies/fit"),
  dir = process.argv[2] || "docs/v071/three";
const server = await preview({
  root,
  configFile: false,
  preview: {
    host: "127.0.0.1",
    port: +(process.env.PORT || 4178),
    strictPort: true,
  },
});
mkdirSync(dir, { recursive: true });
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
const errors = [],
  log = [];
const cached =
  process.env.RESUME && existsSync(dir + "/frames.json")
    ? JSON.parse(readFileSync(dir + "/frames.json"))
    : [];
page.on("pageerror", (e) => {
  console.error(e.message);
  errors.push(e.message);
});
page.on("console", (m) => {
  if (m.type() === "error" && !m.text().includes("404")) {
    console.error(m.text().slice(-540));
    errors.push(m.text());
  }
});
try {
  page.setDefaultTimeout(100000);
  await page.goto(
    "http://127.0.0.1:" + (process.env.PORT || 4178) + "/?capture",
  );
  await page.waitForFunction(() => window.study);
  for (const version of (process.env.MODELS || "Before,Game,Master").split(
    ",",
  )) {
    const shared =
      "left15-guard,right15-guard,body0,body30,body45,body90,body180,face0,face90,hair0,hair45,hair90,hair180,mount0,mount45,mount90,neck0,neck90,arm0,hang0-stand,body0-stand,body0-paired,action30-guard,right0-guard,right45-guard,right90-guard,left0-guard,left45-guard,left90-guard";
    const series = ["stand", "guard", "run", "dodge", "strike"].flatMap(
      (p, i) =>
        (i < 2 ? [3, 34, 70] : [3, 18, 34, 52, 70, 89]).map(
          (t) => "action" + [0, 30, 64, 30, 25][i] + "-" + p + "_" + t,
        ),
    );
    const hand = ["right", "left"].flatMap((side) =>
      ["run_18", "dodge_52", "strike_34"].map((move) => side + "45-" + move),
    );
    const frames = process.env.SHOTS?.split(",") || [
      ...shared.split(","),
      ...(version === "Before"
        ? []
        : ["body30-wire", "face0-bare", "face0-blink", "body45-clay", ...hand]),
      ...(version === "Game" ? series : []),
    ];
    for (const frame of frames) {
      const file = version + "-" + frame + ".png";
      const previous = cached.find((v) => v.file === file);
      if (previous && existsSync(dir + "/" + file)) {
        log.push(previous);
        continue;
      }
      const [, view, degree, mode] = frame.match(
        /^([a-z]+)([0-9]*)(?:-(.*))?$/,
      );
      let height = +(process.env.SIZE || 736);
      if (!process.env.SIZE && frame.includes("_")) height = 510;
      if (!process.env.SIZE && frame.startsWith("body") && !frame.includes("_"))
        height = 852;
      const width = height;
      const [pose, phase] = mode?.split("_") || [];
      const moving = ["stand", "guard", "strike", "run", "dodge"].includes(
        pose,
      );
      const params = {
        version,
        view,
        angle: +degree,
        mode: ["wire", "clay"].includes(mode) ? mode : "color",
        pose: moving ? pose : "T",
        phase: phase ? +phase / 100 : 0,
        hair: pose !== "bare",
        swords:
          (moving && pose !== "stand") ||
          pose === "paired" ||
          pose === "lowDraw",
        legacyLow: pose?.startsWith("low"),
        expression: ["blink", "smile", "resolve", "open"].includes(pose)
          ? pose.charAt(0).toUpperCase() + pose.slice(1)
          : "Neutral",
      };
      const { stats, url } = await page.evaluate(
        (opts) => window.study.capture(opts),
        { params, width, height },
      );
      const img = Buffer.from(url.split(",")[1], "base64");
      assert.ok(
        (mode === "wire"
          ? stats.lines > 10000
          : stats.triangles >
            (["left", "right"].includes(view) ? 1000 : 10000)) &&
          img.length > 5000,
        file + JSON.stringify(stats),
      );
      writeFileSync(dir + "/" + file, img);
      console.log(file, stats.calls, stats.triangles, img.length);
      log.push({ file, params, stats });
      writeFileSync(dir + "/frames.json", JSON.stringify(log, null, 2) + "\n");
      assert.deepEqual(errors, []);
    }
  }
  writeFileSync(dir + "/frames.json", JSON.stringify(log, null, 2) + "\n");
} finally {
  await browser.close();
  server.httpServer.close();
}
