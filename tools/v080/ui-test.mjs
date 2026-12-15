// Run against the packaged site. Hardware emulation is deliberately not implied.
import assert from "node:assert/strict";
import fs from "node:fs";
import { browser as launch } from "./browser.mjs";
const browser = await launch();
const url = process.env.SERENA_VIEWER || "http://127.0.0.1:4180/";
const mode = process.argv[2];
const out = "docs/v080/svg/";
const errors = [];
async function tab(width, height, touch = true) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: touch ? 1.5 : 1,
    hasTouch: touch,
    isMobile: touch,
  });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return page;
}
async function save(page, name) {
  await page.screenshot({
    path: out + name + ".jpg",
    quality: 94,
    fullPage: true,
  });
  const size = await page.evaluate(() => [
    innerWidth,
    innerHeight,
    document.documentElement.scrollWidth,
    document.documentElement.scrollHeight,
  ]);
  assert(size[2] <= size[0] + 1, "horizontal overflow");
  console.log(name, size);
  return size;
}
async function screens() {
  const stats = { browser: browser.version(), screens: {} };
  const p = await tab(390, 844);
  const tap = (s) => p.locator(s).tap();
  const wait = () => p.locator("#wait").waitFor({ state: "hidden" });
  const shot = async (name) => {
    await wait();
    stats.screens[name] = await save(p, name);
  };
  await p.goto(url);
  await shot("mobile");
  for (const v of ["Ref", "old", "A", "B", "C"]) {
    await tap('[data-model="' + v + '"]');
    await wait();
    assert.equal(
      await p.locator('[data-model="' + v + '"]').getAttribute("aria-pressed"),
      "true",
    );
    if (v === "Ref") await p.locator("#art").evaluate((el) => el.decode());
    else assert.match(await p.locator("#source").innerText(), /3D/);
  }
  await tap('[data-pane="tuning"]');
  await tap("#overlay");
  assert(await p.locator("#opacity").isVisible());
  await p.locator("#opacity").fill("54");
  await shot("overlay");
  await tap("#overlay");
  await tap("#hair");
  await tap("#ornaments");
  await tap("#clay");
  await tap("#body");
  await p.locator("#scale").selectOption(".97");
  await tap("#reset");
  await p.locator("#amount").fill("0");
  assert.equal(await p.locator("#strength").innerText(), "0%");
  await p.locator("#amount").fill("100");
  await tap('[data-pane="face"]');
  await tap('[data-angle="45"]');
  await tap('[data-exp="3"]');
  await tap("#dark");
  await shot("closed");
  await tap("#reset");
  await p.locator("#preset").selectOption("down");
  assert.match(await p.locator("#degrees").innerText(), /-15/);
  await tap("#reset");
  const box = await p.locator("#surface").boundingBox();
  await p.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.45);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.42, {
    steps: 4,
  });
  await p.mouse.up();
  await p.waitForFunction(
    () => !document.querySelector("#degrees").textContent.startsWith("水平 0°"),
  );
  await tap("#plus");
  await p.waitForFunction(
    () => document.querySelector("#zoom").textContent === "1.2×",
  );
  await tap("#reset");
  await tap('[data-pane="motion"]');
  await tap("#next");
  await p.waitForFunction(() => document.querySelector("#seek").value === "1");
  await tap("#back");
  await p.waitForFunction(() => document.querySelector("#seek").value === "0");
  for (const option of ["turn", "arc", "look"])
    await p.locator("#loop").selectOption(option);
  await tap("#play");
  await p.waitForFunction(() => +document.querySelector("#seek").value > 1);
  await tap("#play");
  assert.equal(await p.locator("#play").getAttribute("aria-label"), "再生");
  await p.locator("#seek").fill("45");
  await p.waitForFunction(() =>
    document.querySelector("#degrees").textContent.includes("43°"),
  );
  await shot("motion");
  await p.setViewportSize({ width: 844, height: 390 });
  await tap("#reset");
  await tap('[data-angle="45"]');
  await shot("landscape");
  await p.setViewportSize({ width: 1280, height: 800 });
  await tap("#reset");
  await shot("desktop");
  await p.close();
  fs.writeFileSync(
    out + "ui.json",
    JSON.stringify({ ...stats, errors }, null, 2) + "\n",
  );
}
async function media() {
  const p = await tab(390, 844);
  const inspected = [];
  for (const k of ["front", "look"]) {
    await p.goto(url + "?media=" + k);
    await p.locator("#gallery[open]").waitFor();
    const links = p.locator("#links a");
    for (let i = 0; i < (await links.count()); i++) {
      const a = links.nth(i);
      await a.tap();
      const link = await a.getAttribute("href");
      if (k === "front") {
        await p.locator("#plate").evaluate((im) => im.decode());
        assert(await p.locator("#plate").evaluate((im) => im.naturalWidth > 0));
      } else {
        await p.waitForFunction(
          (key) => {
            const v = document.getElementById("video");
            return (
              v.currentSrc.endsWith(key) &&
              v.videoWidth === 900 &&
              v.readyState >= 2
            );
          },
          link.replace(/^\.\//, ""),
        );
        await p.locator("#video").evaluate(async (el) => {
          await el.play();
          el.currentTime = 1;
        });
        await p.waitForFunction(
          () => document.getElementById("video").currentTime > 1.1,
        );
      }
      inspected.push(link);
      if (i === 0) await save(p, k === "front" ? "gallery" : "player");
    }
  }
  assert.equal(inspected.length, 15);
  fs.writeFileSync(
    out + "media.json",
    JSON.stringify({ inspected, errors }, null, 2) + "\n",
  );
  await p.close();
}
try {
  if (mode !== "media") await screens();
  if (mode !== "screens") await media();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
