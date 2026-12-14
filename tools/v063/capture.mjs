import { browser } from "../../check.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";

const root = resolve("studies/contour");
const base = process.argv[2] || "docs/v063/three";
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
  await page.goto(
    "http://127.0.0.1:4162/?capture&model=" +
      (process.env.MODELS || "061").split(",")[0],
  );
  await page.waitForFunction(() => window.study);
  async function shoot(version, label, opts = {}) {
    const file = version + "-" + label + ".png";
    const args = {
      crop: false,
      distance: 0,
      guide: false,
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
    assert.ok(bytes.length > 800, file + " appears empty");
    assert.ok(state.triangles >= (args.crop ? 4000 : 74024));
    assert.equal(bytes.readUInt32BE(16), args.crop ? 1008 : size);
    assert.equal(bytes.readUInt32BE(20), args.crop ? 320 : size);
    writeFileSync(base + "/" + file, bytes);
    log.push({ file, ...state });
    console.log(file, bytes.length);
  }
  const editions = (process.env.MODELS || "061,A,B,C").split(",");
  for (const v of editions) {
    for (const angle of [0, 28, 30, 45, 90]) {
      const opt = { angle, distance: angle === 28 ? 16 : 0 };
      await shoot(v, String(angle), opt);
      if (!quick || angle === 45)
        await shoot(v, "clay-" + angle, { ...opt, mode: "clay" });
    }
    for (const pose of ["Blink", "Smile", "Resolve", "Open"])
      await shoot(v, pose, { pose });
    if (!quick) {
      await shoot(v, "28-ortho", { angle: 28 });
      await shoot(v, "45-weak", { angle: 45, distance: 16 });
      await shoot(v, "Blink45", { pose: "Blink", angle: 45 });
      await shoot(v, "wire", { angle: 30, mode: "wire" });
    }
    await page.setViewportSize({ width: 1008, height: 320 });
    await page.waitForFunction(
      () => document.querySelector("#model").width === 1008,
    );
    for (const mode of ["color", "parts", "disc"])
      await shoot(v, "eye-" + mode, { mode, crop: true });
    for (const gaze of [-1, 1])
      await shoot(v, "gaze" + gaze, { gaze, crop: true });
    for (const weight of [0.5, 1])
      await shoot(v, "blink" + weight, { pose: "Blink", weight, crop: true });
    if (!quick)
      await shoot(v, "shut-parts", {
        pose: "Blink",
        weight: 1,
        mode: "parts",
        crop: true,
      });
    await page.setViewportSize({ width: size, height: size });
    await page.waitForFunction(
      (s) => document.querySelector("#model").width === s,
      size,
    );
  }
  assert.deepEqual(errors, []);
  if (process.env.MODELS && existsSync(base + "/settings.json")) {
    const prior = JSON.parse(readFileSync(base + "/settings.json", "utf8"));
    assert.equal(prior.size, size);
    log.push(...prior.log.filter((item) => !editions.includes(item.version)));
  }
  log.sort((a, b) => a.file.localeCompare(b.file));
  writeFileSync(
    base + "/settings.json",
    JSON.stringify({ size, log, errors }, null, 2) + "\n",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
