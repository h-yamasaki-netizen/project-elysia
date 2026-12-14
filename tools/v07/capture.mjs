import { browser } from "../../check.mjs";
import { preview } from "vite";
import { resolve } from "node:path";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const root = resolve("studies/body"),
  dir = process.argv[2] || "docs/v07/three";
const server = await preview({
  root,
  configFile: false,
  preview: { host: "127.0.0.1", port: 4178, strictPort: true },
});
mkdirSync(dir, { recursive: true });
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
const errors = [],
  log = [];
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
  await page.goto("http://127.0.0.1:4178/?capture");
  await page.waitForFunction(() => window.study);
  for (const version of (process.env.MODELS || "Game,Master,Legacy").split(
    ",",
  )) {
    const shared =
      "body0,body30,body45,body90,body180,face0,face45,face90,hair0,hair90,hair180,body0-stand,action30-guard,suit0,boots30,body0-paired";
    const detail =
      "body30-wire,face0-bare,face0-blink,face0-smile,face0-resolve,face0-open,arms10,body45-clay,body45-run_25,body45-dodge_33,action30-strike_35";
    const series = ["run", "dodge", "strike"]
      .flatMap((mode, i) =>
        [3, 18, 34, 52, 70, 89].map(
          (t) =>
            (i === 2 ? "action" : "body") +
            [64, 30, 25][i] +
            "-" +
            mode +
            "_" +
            t,
        ),
      )
      .join(",");
    const frames = (
      process.env.SHOTS ||
      [
        shared,
        version === "Legacy" ? "body0-low,body0-lowDraw" : detail,
        version === "Master"
          ? "saber0-paired,pair0-paired,suit145-bare,body90-stand,body28-stand,body30-guard,body180-stand,body30-stand,face30,hair45"
          : version === "Game"
            ? series
            : "",
      ]
        .filter(Boolean)
        .join(",")
    ).split(",");
    for (const frame of frames) {
      const file = version + "-" + frame + ".png";
      const previous =
        process.env.RESUME && existsSync(dir + "/frames.json")
          ? JSON.parse(readFileSync(dir + "/frames.json")).find(
              (v) => v.file === file,
            )
          : null;
      if (previous && existsSync(dir + "/" + file)) {
        log.push(previous);
        continue;
      }
      const [, view, degree, mode] = frame.match(
        /^([a-z]+)([0-9]*)(?:-(.*))?$/,
      );
      let height = +(process.env.SIZE || 1065);
      if (!process.env.SIZE && frame.includes("_")) height = 686;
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
            (["pair", "saber"].includes(view) ? 1000 : 10000)) &&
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
