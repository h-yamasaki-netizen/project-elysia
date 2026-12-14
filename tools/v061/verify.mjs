// Check the isolated site locally and after deployment. Never send a reference image.
import { browser } from "../../check.mjs";
import { preview } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const server = process.env.TEST_URL
  ? null
  : await preview({
      root: resolve("studies/head"),
      configFile: false,
      preview: { host: "127.0.0.1", port: 4162, strictPort: true },
    });
const base = process.env.TEST_URL || "http://127.0.0.1:4162";
const dist = "studies/head/dist/";
const slot = server ? "local" : "published";
const errors = [],
  report = { assets: {}, versions: [], panels: [], errors };
try {
  const page = await browser.newPage({
    viewport: { width: 1250, height: 840 },
  });
  page.setDefaultTimeout(100000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 300));
  });
  await page.goto(new URL("/?view=45&outline", base).href, {
    waitUntil: "domcontentloaded",
  });
  const ready = async () =>
    page.locator("#loading").waitFor({ state: "hidden" });
  await ready();
  const stage = page.locator("#stage");
  const get = (id) => page.locator("#" + id);
  const angle = async (a) =>
    assert.equal(
      await get("degree").textContent(),
      String(a).padStart(3, "0") + "°",
    );
  await angle(45);
  assert.ok(await page.locator("#outline polyline").count());
  await page.locator('#diagnostic [data-angle="30"]').click();
  await angle(30);
  await stage.screenshot({
    path: "docs/v061/" + slot + "-30.jpg",
    quality: 95,
  });
  await page.locator('#views [data-angle="90"]').click();
  await angle(90);
  await page.locator("#reset").click();
  await angle(0);
  console.log("angles verified");
  const panelNames = await page
    .locator("[data-img]")
    .evaluateAll((els) => els.map((e) => e.dataset.img));
  // Test optional overlay with a browser-created solid color swatch, never an original sheet.
  const requests = [];
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.method());
  });
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1280;
    c.height = 720;
    const x = c.getContext("2d");
    x.fillStyle = "#8c6162";
    x.fillRect(0, 0, 1280, 720);
    return c.toDataURL().split(",")[1];
  });
  await get("upload").setInputFiles({
    name: "swatch.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await page.locator("#outline image").waitFor({ state: "attached" });
  assert.equal(await page.locator("#outline image").getAttribute("x"), "-197");
  await page.locator('#views [data-angle="90"]').click();
  assert.equal(await page.locator("#outline image").getAttribute("x"), "-800");
  await get("opacity").fill("78");
  assert.equal(
    await page.locator("#outline image").getAttribute("opacity"),
    "0.78",
  );
  await get("unload").click();
  assert.equal(await page.locator("#outline image").count(), 0);
  assert.deepEqual(requests, []);
  report.referenceHTTP = requests.length;
  await get("compare").click();
  for (const key of panelNames) {
    await page.locator('[data-img="' + key + '"]').click();
    await get("board").evaluate((img) => img.decode());
    assert.ok(await get("board").evaluate((img) => img.naturalWidth === 1780));
    report.panels.push(key);
  }
  await get("close").click();
  console.log("panels", report.panels);
  for (const [v, tag] of [
    ["052", "v0.5.2"],
    ["060", "v0.6"],
    ["061", "v0.6.1"],
  ]) {
    await page.locator('[data-version="' + v + '"]').click();
    await ready();
    assert.equal(await get("modeltag").textContent(), tag);
    report.versions.push(tag);
  }
  await page.locator('#views [data-angle="0"]').click();
  await page.locator('[data-pose="Blink"]').click();
  await get("weight").fill("50");
  assert.equal(await get("strength").textContent(), "50%");
  await page.locator('[data-pose="Neutral"]').click();
  await get("gaze").fill("70");
  assert.equal(await get("eye").textContent(), "右70");
  await get("gaze").fill("0");
  await page.screenshot({ path: "docs/v061/" + slot + ".jpg", quality: 94 });
  for (const file of [
    "SerenaHead.blend",
    "SerenaHead.glb",
    "THIRD_PARTY_NOTICES.txt",
    ...panelNames.map((k) => k + ".jpg"),
  ]) {
    // Use the browser's network path for downloads as well as rendering.
    const { status, bytes, sha256 } = await page.evaluate(async (path) => {
      const response = await fetch("./" + path, {
        signal: AbortSignal.timeout(90000),
      });
      const body = await response.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", body);
      const sha256 = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      return { status: response.status, bytes: body.byteLength, sha256 };
    }, file);
    assert.equal(status, 200, file);
    assert.equal(
      sha256,
      createHash("sha256")
        .update(readFileSync(dist + file))
        .digest("hex"),
      file,
    );
    report.assets[file] = { bytes, sha256 };
    console.log(file, bytes);
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    "docs/v061/" + slot + ".json",
    JSON.stringify(report, null, 2) + "\n",
  );
} finally {
  await browser.close();
  server?.httpServer.close();
}
