import { browser } from "../check.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const out = process.argv[2] || "docs/quality/current";
const base = process.env.TEST_URL || "http://localhost:3000";
mkdirSync(out, { recursive: true });
const errors = [];
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 844, height: 390 }
        : { width: 1440, height: 900 },
      isMobile: mobile,
      deviceScaleFactor: Number(process.env.STUDIO_DPR || 1),
      hasTouch: mobile,
    });
    page.setDefaultTimeout(90000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    await page.goto(base + "/studio.html");
    await page.waitForFunction(() => window.render_game_to_text);
    const state = () =>
      page.evaluate(() => JSON.parse(window.render_game_to_text()));
    const tap = async (name) => {
      const el = page.getByRole("button", { name, exact: true });
      await (mobile ? el.tap() : el.click());
    };
    const snap = (name) => page.screenshot({ path: out + "/" + name + ".png" });
    await snap(mobile ? "phone" : "desktop");
    await tap("顔アップ");
    await page.waitForFunction(
      () => JSON.parse(window.render_game_to_text()).zoom > 4.63,
    );
    await snap(mobile ? "phone-face" : "portrait");
    await tap("側面");
    await tap("走行");
    await tap("再生速度");
    assert.equal((await state()).mode, "run");
    assert.equal((await state()).speed, 0.5);
    await tap("一時停止");
    const stopped = (await state()).phase;
    await page.waitForTimeout(150);
    assert.equal((await state()).phase, stopped);
    await tap("再生");
    await tap("背面");
    await page.waitForFunction(
      () =>
        Math.abs(
          Math.abs(JSON.parse(window.render_game_to_text()).angle) - Math.PI,
        ) < 0.06,
    );
    await tap("正面");
    await tap("通常攻撃");
    await tap("再生速度");
    await page.locator("#seek").evaluate((s) => {
      s.value = 344;
      s.dispatchEvent(new Event("input"));
    });
    const contact = await state();
    console.log("seek", contact);
    assert.ok(
      !contact.playing && contact.phase === 0.344 && contact.mode === "strike",
    );
    await tap("自動回転");
    await page.waitForFunction(
      () => JSON.parse(window.render_game_to_text()).spin,
    );
    await tap("正面");
    await tap("拡大");
    await page.waitForFunction(
      () => JSON.parse(window.render_game_to_text()).zoom > 1.23,
    );
    await tap("縮小");
    await page.waitForFunction(
      () => JSON.parse(window.render_game_to_text()).zoom < 1.08,
    );
    await tap("UIを隠す");
    if (mobile) {
      const cdp = await page.context().newCDPSession(page);
      for (const [type, points] of [
        ["touchStart", [322, 422]],
        ["touchMove", [282, 472]],
        ["touchEnd", []],
      ]) {
        await cdp.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: points.map((x, id) => ({ x, y: 205, id })),
        });
      }
      await page.waitForFunction(
        () => JSON.parse(window.render_game_to_text()).zoom > 1.6,
      );
      await page.touchscreen.tap(452, 155);
      await tap("正面");
      await tap("待機");
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(600);
      await snap("phone-vertical");
    } else {
      await page.mouse.move(766, 380);
      await page.mouse.down();
      await page.mouse.move(872, 406);
      await page.mouse.up();
      await page.waitForFunction(
        () => Math.abs(JSON.parse(window.render_game_to_text()).angle) > 0.58,
      );
      await page.keyboard.press("Escape");
    }
    assert.ok(await page.getByText("正面", { exact: true }).isVisible());
    console.log({ mobile, success: true, contact });
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
