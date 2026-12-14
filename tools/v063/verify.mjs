import { browser } from "../../check.mjs";
import { preview } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const server = process.env.TEST_URL
  ? null
  : await preview({
      root: resolve("studies/contour"),
      configFile: false,
      preview: { host: "127.0.0.1", port: 4163, strictPort: true },
    });
const base = process.env.TEST_URL || "http://127.0.0.1:4163";
const dist = "studies/contour/dist/";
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
  assert.equal(await get("lens").inputValue(), "0");
  await page.locator('#views [data-angle="28"]').click();
  await angle(28);
  assert.equal(await get("lens").inputValue(), "16");
  await get("lens").selectOption("0");
  assert.equal(await get("projection").textContent(), "正投影");
  assert.ok(await page.locator("#outline image").count());
  await page.locator('#views [data-angle="30"]').click();
  await angle(30);
  await stage.screenshot({
    path: "docs/v063/" + slot + "-30.jpg",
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
  const sheet = page.locator("#outline image");
  assert.equal(await sheet.getAttribute("x"), "-237.5");
  await page.locator('#views [data-angle="90"]').click();
  assert.equal(await sheet.getAttribute("x"), "-961.5");
  await get("opacity").fill("78");
  assert.equal(await sheet.getAttribute("opacity"), "0.78");
  await page.locator(".switch").click();
  assert.equal(await sheet.count(), 0);
  for (const mode of ["clay", "wire", "parts", "color"]) {
    const b = page.locator('[data-mode="' + mode + '"]');
    await b.click();
    assert.equal(await b.getAttribute("aria-pressed"), "true");
  }
  await get("compare").click();
  for (const key of panelNames) {
    await page.locator('[data-img="' + key + '"]').click();
    await get("board").evaluate((img) => img.decode());
    assert.ok(await get("board").evaluate((img) => img.naturalWidth >= 1500));
    report.panels.push(key);
  }
  await get("close").click();
  console.log("panels", report.panels);
  for (const [v, tag] of [
    ["B", "v0.6.2 B"],

    ["061", "v0.6.1"],
    ["A", "v0.6.2 A"],
    ["C", "v0.6.3"],
  ]) {
    await page.locator('[data-version="' + v + '"]').click();
    await ready();
    assert.equal(await get("modeltag").textContent(), tag);
    const file = v === "061" ? "SerenaHead" : "Serena-" + v;
    assert.ok((await get("save").getAttribute("href")).endsWith(file + ".glb"));
    assert.ok(
      (await get("blend").getAttribute("href")).endsWith(file + ".blend"),
    );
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
  await page.screenshot({ path: "docs/v063/" + slot + ".jpg", quality: 94 });
  for (const file of [
    "Serena-C.glb",
    "Serena-C.blend",
    "Serena-A.blend",
    "Serena-B.blend",
    "Serena-A.glb",
    "Serena-B.glb",
    "SerenaHead.blend",
    "SerenaHead.glb",
    "THIRD_PARTY_NOTICES.txt",
    ...panelNames.map((k) => k + (k[0] === "0" ? ".webp" : ".png")),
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
  await page.close();
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  phone.on("pageerror", (e) => errors.push(e.message));
  phone.setDefaultTimeout(80000);
  await phone.goto(base + "/?model=B");
  await phone.locator("#loading").waitFor({ state: "hidden" });
  report.touch = [];
  for (const [w, h] of [
    [390, 844],
    [844, 390],
  ]) {
    await phone.setViewportSize({ width: w, height: h });
    await phone.locator('[data-angle="30"]').tap();
    await phone.locator('[data-pose="Smile"]').tap();
    await phone.locator('[data-version="C"]').tap();
    await phone.locator("#loading").waitFor({ state: "hidden" });
    assert.equal(await phone.locator("#degree").textContent(), "030°");
    assert.ok(
      await phone.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await phone.evaluate(() => window.scrollTo(0, 0));
    await phone.screenshot({
      path: "docs/v063/" + slot + "-" + w + ".jpg",
      quality: 94,
      fullPage: true,
    });
    report.touch.push([w, h]);
    await phone.locator("#compare").tap();
    await phone.locator('[data-img="detail"]').tap();
    await phone.locator("#board").evaluate((img) => img.decode());
    await phone.locator("#close").tap();
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    "docs/v063/" + slot + ".json",
    JSON.stringify(report, null, 2) + "\n",
  );
} finally {
  await browser.close();
  server?.httpServer.close();
}
