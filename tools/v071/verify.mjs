import { browser } from "../../check.mjs";
import { preview } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const server = process.env.TEST_URL
  ? null
  : await preview({
      root: resolve("studies/fit"),
      configFile: false,
      preview: { host: "127.0.0.1", port: 4179, strictPort: true },
    });
const base = process.env.TEST_URL || "http://127.0.0.1:4179";
const dist = "studies/fit/dist/";
const slot = server ? "local" : "published";
const errors = [],
  report = { assets: {}, versions: [], panels: [], errors };
try {
  const page = await browser.newPage({
    viewport: { width: 1250, height: 840 },
  });
  page.setDefaultTimeout(150000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 300));
  });
  await page.goto(new URL("/?angle=45&overlay", base).href, {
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
  await get("plate").evaluate(async (panel) => {
    const tick = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    panel.style.display = "none";
    await tick();
    panel.style.display = "";
    await tick();
  });
  const box = (await get("outline").getAttribute("viewBox"))
    .split(" ")
    .map(Number);
  assert.ok(
    box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0,
  );
  report.restoredViewBox = box;
  await page.locator('#views [data-angle="30"]').click();
  await angle(30);
  assert.equal(
    await page.locator("#outline image").getAttribute("x"),
    "-607.5",
  );
  await stage.screenshot({
    path: "docs/v071/" + slot + "-30.jpg",
    quality: 95,
  });
  await get("reset").click();
  await angle(0);
  console.log("angles verified");
  const panelNames = await page
    .locator("[data-img]")
    .evaluateAll((els) => els.map((e) => e.dataset.img));
  const sheet = page.locator("#outline image");
  assert.equal(await sheet.getAttribute("x"), "-262.5");
  await page.locator('#views [data-angle="90"]').click();
  assert.equal(await sheet.getAttribute("x"), "-934.5");
  await get("opacity").fill("78");
  assert.equal(await sheet.getAttribute("opacity"), "0.78");
  await get("guide").evaluate((b) => b.click());
  assert.equal(await sheet.count(), 0);
  for (const mode of ["clay", "wire", "color"]) {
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
    ["Game", "GAME LOD"],
    ["Before", "v0.7"],
    ["Master", "MASTER"],
  ]) {
    await page.locator('[data-version="' + v + '"]').click();
    await ready();
    assert.equal(await get("modeltag").textContent(), tag);
    const file = v === "Before" ? "Serena07-Master" : "Serena071-" + v;
    assert.ok((await get("save").getAttribute("href")).endsWith(file + ".glb"));
    assert.ok(
      (await get("blend").getAttribute("href")).endsWith(file + ".blend"),
    );
    report.versions.push(tag);
  }
  await page.locator('#views [data-angle="0"]').click();
  await page.locator('[data-pose="stand"]').click();
  await page.screenshot({
    path: "docs/v071/" + slot + ".jpg",
    quality: 94,
    fullPage: true,
  });
  await get("expression").selectOption("Blink");
  await page.locator('[data-view="face"]').click();
  await get("hair").evaluate((b) => b.click());
  await get("hair").evaluate((b) => b.click());
  await get("expression").selectOption("Neutral");
  report.poses = [];
  for (const key of ["guard", "dodge", "strike", "run", "T", "run"]) {
    await page.locator('[data-pose="' + key + '"]').click();
    assert.equal(await get("swords").isChecked(), key !== "T");
    report.poses.push(key);
    console.log("pose", key);
  }
  for (const view of [
    "mount",
    "neck",
    "arm",
    "hang",
    "right",
    "left",
    "body",
  ]) {
    const b = page.locator('[data-view="' + view + '"]');
    await b.click();
    assert.equal(await b.getAttribute("aria-pressed"), "true");
    if (view === "left" || view === "right") {
      assert.equal(await get("swords").isChecked(), true);
      assert.ok(await get("note").isVisible());
      await page.locator('[data-pose="run"]').click();
      assert.equal(await b.getAttribute("aria-pressed"), "true");
    }
  }
  report.details = true;
  await get("phase").fill("65");
  assert.equal(await get("phaseLabel").textContent(), "65%");
  // Pause in the browser as soon as the first new frame arrives.
  // This also works on slow software rendering hosts.
  const updated = await get("play").evaluate(async (b) => {
    b.click();
    for (let i = 0; i < 10; i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (document.querySelector("#phase").value !== "65") break;
    }
    b.click();
    return document.querySelector("#phase").value;
  });
  assert.notEqual(updated, "65");
  await get("sway").evaluate((b) => b.click());
  await page.locator('[data-pose="T"]').click();
  console.log("poses verified");
  for (const file of [
    "Serena071-Master.glb",
    "Serena071-Game.glb",
    "Serena07-Master.glb",
    "Serena071-Master.blend",
    "Serena071-Game.blend",
    "Serena07-Master.blend",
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
  phone.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 300));
  });
  phone.setDefaultTimeout(120000);
  await phone.goto(base + "/?model=Game");
  await phone.locator("#loading").waitFor({ state: "hidden" });
  report.touch = [];
  for (const [w, h] of [
    [390, 844],
    [844, 390],
  ]) {
    await phone.setViewportSize({ width: w, height: h });
    await phone.locator('[data-angle="30"]').tap();
    await phone.locator('[data-pose="stand"]').tap();
    await phone.locator('[data-version="Game"]').tap();
    await phone.locator("#loading").waitFor({ state: "hidden" });
    assert.equal(await phone.locator("#degree").textContent(), "030°");
    assert.ok(
      await phone.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await phone.evaluate(() => window.scrollTo(0, 0));
    await phone.screenshot({
      path: "docs/v071/" + slot + "-" + w + ".jpg",
      quality: 94,
      fullPage: true,
    });
    report.touch.push([w, h]);
    await phone.locator('[data-view="right"]').tap();
    assert.ok(await phone.locator("#note").isVisible());
    await phone.locator('[data-view="body"]').tap();
    await phone.locator("#compare").tap();
    await phone.locator('[data-img="portrait"]').tap();
    await phone.locator("#board").evaluate((img) => img.decode());
    await phone.locator("#close").tap();
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    "docs/v071/" + slot + ".json",
    JSON.stringify(report, null, 2) + "\n",
  );
} finally {
  await browser.close();
  server?.httpServer.close();
}
