import { browser } from "../../check.mjs";
import { preview } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const target = process.argv[2] || "docs/v061";
for (const sub of ["legacy", "three"])
  mkdirSync(target + "/" + sub, { recursive: true });
const server = await preview({
  configFile: false,
  root: resolve("studies/head"),
  preview: { host: "127.0.0.1", port: 4161, strictPort: true },
});
const url = "http://127.0.0.1:4161/";
const log = [],
  errors = [];
async function open(params, width, height, mobile = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
  });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("PAGE ERROR", e.message.slice(0, 300));
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text().slice(0, 240));
    }
  });
  await page.goto(url + params);
  await page.waitForSelector("#loading", { state: "hidden", timeout: 60000 });
  return page;
}
try {
  const w = Number(process.env.SIZE || 880);
  const page = await open("?capture", w, w);
  const grab = async (file, opts) => {
    const entry = await page.evaluate(async (o) => {
      await window.study.set(o);
      return window.study.state();
    }, opts);
    log.push({ ...entry, file });
    await page.screenshot({ path: target + "/" + file + ".png" });
    console.log(file, entry.triangles);
    if (entry.triangles < 1000) throw Error("Missing head");
  };
  await grab("three/vowel", { angle: 45, pose: "Open" });
  await page.evaluate(() => window.study.set({ pose: "Neutral" }));
  const angles = Object.entries({ front: 0, three: 45, side: 90, back: 180 });
  for (const [name, angle] of angles) await grab("three/" + name, { angle });
  for (const pose of ["Blink", "Open", "Smile", "Resolve", "Neutral"])
    await grab("three/" + pose, { angle: 0, pose });
  for (const [name, angle] of angles)
    await grab("three/" + name + "-clay", { mode: "clay", angle });
  await grab("three/wire", { angle: 31, mode: "wire" });
  for (const [name, angle] of angles)
    await grab("three/" + name + "-guide", {
      angle,
      mode: "color",
      guide: true,
    });
  for (const [name, opts] of Object.entries({
    eye: { zoom: 2.04 },
    left: { gaze: -1 },
    right: { gaze: 1 },
    half: { gaze: 0, pose: "Blink", weight: 0.5 },
    shut: { angle: 45, pose: "Blink", weight: 1, zoom: 1.23 },
    profileOpen: { angle: 90, pose: "Open", weight: 1, zoom: 1 },
    profileShut: { angle: 90, pose: "Blink" },
    attack: { angle: 45, pose: "Resolve" },
  }))
    await grab("three/" + name, { angle: 0, guide: false, ...opts });
  if (!process.env.QUICK)
    for (const version of ["052", "060"])
      for (const [name, angle] of angles)
        await grab("legacy/" + version + "-" + name, {
          angle,
          guide: false,
          pose: "Neutral",
          version,
        });
  await page.close();
  writeFileSync(target + "/capture.json", JSON.stringify(log, null, 2) + "\n");
  for (const [w, h, m] of [
    [1440, 920, false],
    [390, 844, true],
    [844, 390, true],
  ]) {
    const p = await open("", w, h, m);
    const shot = async (key) =>
      p.screenshot({
        path: target + "/" + key + w + ".jpg",
        quality: 94,
        fullPage: w === 390,
      });
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await shot("viewer-");
    const hit = async (selector) =>
      m ? p.locator(selector).tap() : p.locator(selector).click();
    await hit('#views [data-angle="45"]');
    await hit('[data-pose="Smile"]');
    await shot("gesture-");
    assert.equal(await p.locator("#degree").textContent(), "045°");
    await hit("#reset");
    if (w === 1440) {
      await p.mouse.move(360, 340);
      await p.mouse.down();
      await p.mouse.move(260, 340);
      await p.mouse.up();
      assert.equal(await p.locator("#degree").textContent(), "045°");
    }
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
