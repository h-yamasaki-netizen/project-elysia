import { browser } from "../../check.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";

const root = resolve("studies/face");
const base = process.argv[2] || "docs/v062/three";
const quick = Boolean(process.env.QUICK);
const size = Number(process.env.SIZE || 808);
const server = await preview({
  configFile: false,
  root,
  preview: { host: "127.0.0.1", port: 4162, strictPort: true },
});
const page = await browser.newPage({ viewport: { width: size, height: size } });
const errors = [],
  log = [];
mkdirSync(base, { recursive: true });
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message.slice(0, 180));
});
page.on("console", (m) => {
  if (m.type() === "error") {
    errors.push(m.text());
    console.error(m.text().slice(0, 240));
  }
});
page.setDefaultTimeout(55000);
try {
  await page.goto("http://127.0.0.1:4162/?capture");
  await page.waitForFunction(() => window.study);
  async function shoot(version, label, opts = {}) {
    const file = version + "-" + label + ".png";
    const args = {
      angle: 0,
      pose: "Neutral",
      weight: 1,
      mode: "color",
      zoom: 1,
      gaze: 0,
      ...opts,
    };
    const { url, state } = await page.evaluate(
      async ({ version, args }) => {
        const studio = window.study;
        if (studio.state().version !== version) await studio.set({ version });
        await studio.set(args);
        return {
          url: document.querySelector("#model").toDataURL("image/png"),
          state: studio.state(),
        };
      },
      { version, args },
    );
    assert.equal(state.version, version);
    const bytes = Buffer.from(url.split(",")[1], "base64");
    assert.ok(bytes.length > 6500, file + " appears empty");
    assert.ok(state.triangles >= 74024);
    assert.equal(bytes.readUInt32BE(16), size);
    assert.equal(bytes.readUInt32BE(20), size);
    writeFileSync(base + "/" + file, bytes);
    log.push({ file, ...state });
    console.log(file, bytes.length);
  }
  const editions = (process.env.MODELS || "A,B,061").split(",");
  for (const v of editions) {
    for (const angle of [0, 30, 45, 90])
      await shoot(v, String(angle), { angle });
    for (const angle of quick ? [0, 45] : [0, 30, 45, 90])
      await shoot(v, "clay-" + angle, { angle, mode: "clay" });
    await shoot(v, "eye", { zoom: 2.37 });
    await shoot(v, "before", { mode: "before" });
    for (const pose of ["Smile", "Blink", "Resolve", "Open"])
      await shoot(v, pose, { pose });
    await shoot(v, "Open45", { angle: 45, pose: "Open" });
    await shoot(v, "half", { weight: 0.5, pose: "Blink", zoom: 1.76 });
    if (!quick) {
      await shoot(v, "shut", { angle: 45, pose: "Blink" });
      await shoot(v, "wire", { angle: 30, mode: "wire" });
      await shoot(v, "back", { angle: 180 });
      for (const gaze of [-1, 1])
        await shoot(v, "look" + gaze, { zoom: 1.95, gaze });
      for (const angle of [0, 30, 45, 90]) {
        await page.evaluate(
          async (angle) =>
            window.study.set({ angle, zoom: 1, gaze: 0, guide: true }),
          angle,
        );
        await page.waitForSelector("#outline image", { state: "attached" });
        await page.screenshot({
          path: base + "/" + v + "-overlay-" + angle + ".png",
        });
      }
      await page.evaluate(async () => window.study.set({ guide: false }));
    }
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    base + "/settings.json",
    JSON.stringify({ size, log, errors }, null, 2) + "\n",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
