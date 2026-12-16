// Production comparison room. Run with SERENA_VIEWER pointing to a static
// deployment, e.g. "http://127.0.0.1:5191/". No capture mode or mock renderer.
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { browser } from "../v080/browser.mjs";

const url = process.env.SERENA_VIEWER || "http://127.0.0.1:5191/";
const output = process.env.UI_OUT || "docs/v081/ui";
const mode = process.argv[2] || "all";
assert(["all", "media", "screens"].includes(mode));
const errors = [];
const models = new Set();
const b = await browser();
const write = (name, data) =>
  writeFileSync(
    join(output, name + ".json"),
    JSON.stringify({ chromium: b.version(), ...data, errors }, null, 2) + "\n",
  );

async function open(touch, query = "") {
  const page = await b.newPage({
    viewport: touch
      ? { width: 390, height: 844 }
      : { width: 1380, height: 820 },
    deviceScaleFactor: touch ? 2 : 1,
    hasTouch: touch,
    isMobile: touch,
  });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 250)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 250));
  });
  page.on("response", (r) => {
    const asset = new URL(r.url()).pathname.split("/").at(-1);
    if (r.ok() && /[.]glb(?:[.]gz)?$/.test(asset)) models.add(asset);
    if (r.status() >= 400)
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  await page.goto(url + query);
  return page;
}

async function ready(page) {
  await page.locator("#wait").waitFor({ state: "hidden" });
  await page.waitForFunction(
    () =>
      document.querySelector("#surface").getAttribute("aria-busy") === "false",
  );
  assert.deepEqual(errors, []);
}
async function layout(page) {
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
  const info = await page.evaluate(() => {
    const box = document.querySelector("#surface").getBoundingClientRect();
    const clipped = Array.from(
      document.querySelectorAll("button:enabled,label"),
    )
      .filter((el) => el.offsetWidth && el.scrollWidth > el.offsetWidth + 2)
      .map((el) => el.textContent.trim());
    return {
      viewport: [innerWidth, innerHeight],
      page: [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ],
      stage: [Math.round(box.width), Math.round(box.height)],
      dpr: devicePixelRatio,
      clipped,
    };
  });
  assert(
    info.page.every((v, i) => v <= info.viewport[i] + 1),
    JSON.stringify(info),
  );
  assert(info.stage.every((v) => v > 150));
  assert.deepEqual(info.clipped, []);
  return info;
}
async function save(page, name) {
  const info = await layout(page);
  await ready(page);
  await page.screenshot({ path: join(output, name + ".jpg"), quality: 95 });
  console.log(name, info.viewport, info.stage);
  return info;
}

// Compare the real, composited viewport to the same pixels with the model
// transparent. The halo, background and buttons must not count as the actor.
async function bounds(page, full = false) {
  await ready(page);
  const target = page.locator("#surface");
  const sample = async (style) =>
    PNG.sync.read(await target.screenshot({ type: "png", style }));
  const { width, height, data } = await sample("");
  const background = await sample("#model{opacity:0!important}");
  assert.equal(data.length, background.data.length);
  let x0 = width,
    y0 = height,
    x1 = 0,
    y1 = 0,
    count = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      if (
        Math.abs(data[i] - background.data[i]) +
          Math.abs(data[i + 1] - background.data[i + 1]) +
          Math.abs(data[i + 2] - background.data[i + 2]) <
        42
      )
        continue;
      count++;
      x0 = Math.min(x, x0);
      x1 = Math.max(x, x1);
      y0 = Math.min(y, y0);
      y1 = Math.max(y, y1);
    }
  assert(count > width * height * 0.015, "Blank or very small render");
  const margins = [x0, y0, width - x1 - 1, height - y1 - 1];
  if (full) {
    assert(
      margins.every((n) => n >= 2),
      "Model cropped: " + margins,
    );
    assert((y1 - y0) / height > 0.45, "Unexpectedly small full-body frame");
  }
  return { width, height, margins, modelPixels: count };
}

async function screens() {
  const p = await open(true);
  const stats = { screens: {}, bounds: {}, gestures: [], layouts: [] };
  const shot = async (name) => {
    stats.screens[name] = await save(p, name);
  };
  const tap = (s) => p.locator(s).tap();
  const pressed = async (s) =>
    assert.equal(await p.locator(s).getAttribute("aria-pressed"), "true", s);
  const zoom = async (value) => {
    console.log("zoom", value);
    await p.waitForFunction(
      (v) => document.getElementById("zoom").textContent === v + "×",
      value,
      { timeout: 20000 },
    );
  };
  await ready(p);
  await pressed("[data-pose=stand]");
  await pressed("[data-model=new]");
  await pressed("[data-camera=face]");
  await shot("portrait");
  assert.equal(await p.locator("#quality").inputValue(), "mobile");

  const device = await p.context().newCDPSession(p);
  const touch = (type, touchPoints) =>
    device.send("Input.dispatchTouchEvent", { type, touchPoints });
  const box = await p.locator("#surface").boundingBox();
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const points = (r, dx = 0, dy = 0) =>
    [-1, 1].map((sign, id) => ({
      id,
      x: center.x + sign * r + dx,
      y: center.y + dy,
    }));
  await touch("touchStart", points(140));
  for (let i = 1; i <= 7; i++) await touch("touchMove", points(140 - 16 * i));
  await touch("touchEnd", []);
  await zoom("0.20");
  await pressed("[data-pose=stand]");
  stats.bounds.pinch = await bounds(p, true);
  stats.gestures.push("pinch to full body");
  await shot("full");
  await touch("touchStart", points(90));
  await touch("touchMove", points(90, 20, 14));
  await touch("touchEnd", []);
  stats.bounds.pan = await bounds(p);
  const shift = stats.bounds.pan.margins.map(
    (v, i) => v - stats.bounds.pinch.margins[i],
  );
  assert(
    Math.abs(shift[0] - 40) < 4 && Math.abs(shift[1] - 28) < 4,
    "DPR 2 pan: " + shift,
  );
  console.log("pan shift", shift);
  stats.gestures.push("two-finger pan");
  await touch("touchStart", points(20));
  await touch("touchMove", points(120));
  await touch("touchEnd", []);
  await zoom("1.2");
  await ready(p);
  stats.gestures.push("pinch to face");
  // CDP timestamps keep the intended 140 ms interval even if CPU
  // rasterization takes longer during a simultaneous screenshot.
  const origin = Date.now() / 1000;
  for (let i = 0; i < 2; i++) {
    const down = origin + i * 0.14;
    await device.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ id: 0, ...center }],
      timestamp: down,
    });
    await device.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
      timestamp: down + 0.05,
    });
  }
  await zoom("1.0");
  stats.gestures.push("double tap to reset");
  await touch("touchStart", [{ id: 0, ...center }]);
  await touch("touchMove", [{ id: 0, x: center.x - 78, y: center.y + 33 }]);
  await touch("touchEnd", []);
  await ready(p);
  assert.doesNotMatch(await p.locator("#degrees").textContent(), /^水平 0°/);
  stats.gestures.push("one-finger orbit");

  await tap("#reset");
  await tap("[data-camera=bust]");
  await zoom("0.43");
  await tap("[data-camera=full]");
  await zoom("0.20");
  for (const v of ["Ref", "old", "new"]) {
    await tap("[data-model=" + v + "]");
    await pressed("[data-model=" + v + "]");
    if (v === "Ref") await p.locator("#art").evaluate((el) => el.decode());
    else {
      await zoom("0.20");
      await ready(p);
    }
  }
  await tap("#fold");
  assert((await layout(p)).stage[1] > stats.screens.full.stage[1]);
  await shot("folded");
  await tap("[data-pane=pose]");
  for (const pose of ["T", "A", "idle", "stand"]) {
    await tap("[data-pose=" + pose + "]");
    await pressed("[data-pose=" + pose + "]");
    await zoom("0.20");
    if (pose === "T") stats.bounds.tpose = await bounds(p, true);
  }
  await tap("[data-pane=compare]");
  for (const d of ["0", "0.1", "0.2"])
    await p.locator("#depth").selectOption(d);
  await tap("#overlay");
  await zoom("1.0");
  await p.locator("#opacity").fill("48");
  assert.equal(await p.locator("#alpha").innerText(), "48%");
  await shot("overlay");
  await tap("#overlay");
  await tap("[data-pane=tuning]");
  for (const id of ["hair", "ornaments", "clay", "outline", "shade", "night"]) {
    await tap("#" + id);
    await tap("#" + id);
  }
  await p.locator("#light").selectOption("back");
  await p.locator("#light").selectOption("diagonal");
  await tap("[data-pane=face]");
  await tap('[data-exp="3"]');
  await tap('[data-angle="45"]');
  await tap("#dark");
  await shot("closed");
  await tap("#dark");
  await tap('[data-exp="0"]');
  await p.setViewportSize({ width: 844, height: 390 });
  await shot("landscape");
  await tap("[data-camera=full]");
  stats.bounds.landscape = await bounds(p, true);
  await tap("#focus");
  assert.equal(await p.locator(".cameras").isVisible(), false);
  await tap("#restore");
  await tap("#reset");
  for (const [width, height] of [
    [667, 375],
    [568, 320],
    [320, 568],
    [390, 640],
    [1024, 768],
    [1150, 650],
    [740, 620],
    [860, 520],
  ]) {
    await p.setViewportSize({ width, height });
    stats.layouts.push(await layout(p));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator("#preset").selectOption("top");
  assert.match(await p.locator("#degrees").textContent(), /上下 90°/);
  await tap("#reset");
  await tap("[data-pane=motion]");
  await tap("#next");
  await p.waitForFunction(() => document.getElementById("seek").value === "1");
  await tap("#back");
  await p.waitForFunction(() => document.getElementById("seek").value === "0");
  await tap("#play");
  await p.waitForFunction(() => +document.getElementById("seek").value > 1);
  await tap("#play");
  assert.equal(await p.locator("#play").getAttribute("aria-label"), "再生");
  await p.locator("#loop").selectOption("look");
  await p.locator("#seek").fill("45");
  await ready(p);
  assert.match(await p.locator("#degrees").textContent(), /43°/);
  await p.close();
  const desktop = await open(false);
  await ready(desktop);
  assert.equal(await desktop.locator("#quality").inputValue(), "high");
  stats.screens.desktop = await save(desktop, "desktop");
  await desktop.close();
  assert.deepEqual(errors, []);
  stats.models = [...models];
  for (const asset of ["Serena080-SVG", "Serena081-Game", "Serena081-Master"])
    assert(
      stats.models.some((m) => m.startsWith(asset)),
      "Missing asset " + asset,
    );
  write("screens", stats);
}

async function media() {
  const inspected = [];
  for (const key of ["front", "turn"]) {
    const page = await open(true, "?media=" + key);
    await page.locator("#gallery[open]").waitFor();
    const links = page.locator("#links a");
    const n = await links.count();
    assert.equal(n, key === "front" ? 20 : 6);
    for (let i = 0; i < n; i++) {
      const link = links.nth(i);
      const href = await link.getAttribute("href");
      await link.tap();
      if (key === "front") {
        const dimensions = await page
          .locator("#plate")
          .evaluate(async (image) => {
            await image.decode();
            return [image.naturalWidth, image.naturalHeight];
          });
        assert(dimensions.every((v) => v > 0));
        inspected.push({ href, dimensions });
      } else {
        await page.waitForFunction((href) => {
          const v = document.getElementById("video");
          return (
            v.currentSrc === new URL(href, location.href).href &&
            v.readyState >= 2 &&
            v.videoWidth > 0
          );
        }, href);
        const dimensions = await page
          .locator("#video")
          .evaluate(async (video) => {
            await video.play();
            video.currentTime = 1;
            return [video.videoWidth, video.videoHeight];
          });
        await page.waitForFunction(
          () => document.getElementById("video").currentTime > 1.1,
        );
        inspected.push({ href, dimensions });
      }
      if (i === 0)
        await page.screenshot({
          path: join(output, key === "front" ? "gallery.jpg" : "player.jpg"),
          quality: 94,
        });
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  write("media", { inspected });
}

try {
  mkdirSync(output, { recursive: true });
  if (mode !== "media") await screens();
  if (mode !== "screens") await media();
} finally {
  if (errors.length) console.error(errors);
  await b.close();
}
