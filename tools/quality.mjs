import { browser } from "../check.mjs";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const out = process.argv[2] || "docs/quality/current";
const base = process.env.TEST_URL || "http://localhost:3000";
mkdirSync(out, { recursive: true });
let errors = [];
const page = await browser.newPage({ viewport: { width: 1080, height: 810 } });
page.setDefaultTimeout(90000);
page.on("pageerror", (e) => {
  errors.push(e);
  console.log(String(e));
});
page.on("console", (msg) => {
  if (msg.type() === "error") {
    errors.push(msg.text());
    console.error(msg.text());
  }
});
const snap = async (name) => {
  await page.screenshot({ path: out + "/" + name + ".png" });
  console.log(name);
};
const state = () =>
  page.evaluate(() => JSON.parse(window.render_game_to_text()));
const advance = (ms) => page.evaluate((ms) => window.advanceTime(ms), ms);
try {
  if (process.argv.includes("--mtoon"))
    throw Error("Use the v0.5.2 checkout to capture legacy MToon shaders.");
  await page.goto(base + "/studio.html?test");
  await page.waitForFunction(() => window.render_game_to_text);
  await advance(400);
  await snap("studio");
  console.log(await state());
  await page.evaluate(() => document.body.classList.add("clean"));
  for (const angle of ["0", "face", "90", "180", "30"]) {
    await page.evaluate((angle) => {
      document
        .querySelector('[data-angle="' + (angle === "30" ? "0" : angle) + '"]')
        .click();
    }, angle);
    if (angle === "30") {
      await page.mouse.move(530, 310);
      await page.mouse.down();
      await page.mouse.move(593, 310);
      await page.mouse.up();
      await advance(0);
    }
    await snap(
      { 0: "front", face: "face", 90: "side", 180: "back", 30: "three" }[angle],
    );
  }
  if (process.argv.includes("--full")) {
    await page.setViewportSize({ width: 704, height: 512 });
    for (const motion of ["walk", "run", "dodge", "strike"]) {
      await page.evaluate((m) => {
        document.querySelector('[data-angle="90"]').click();
        document.querySelector('[data-m="' + m + '"]').click();
      }, motion);
      for (const [i, t] of (motion === "strike"
        ? [0, 112, 200, 285, 344, 427, 556, 705, 875, 960]
        : [0, 125, 250, 375, 500, 625, 750, 875]
      ).entries()) {
        await page.evaluate((t) => {
          const s = document.querySelector("#seek");
          s.value = t;
          s.dispatchEvent(new Event("input"));
        }, t);
        assert.ok(Math.abs((await state()).phase - t / 1000) < 0.001);
        console.log(
          motion,
          i,
          await state().then(({ ankle, tip }) => ({ ankle, tip })),
        );
        await snap(motion + "-" + i);
      }
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
