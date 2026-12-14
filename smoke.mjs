import { browser } from "./check.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
});
try {
  const errors = [];
  for (const mobile of [true, false]) {
    const page = await browser.newPage({
      viewport: { width: 800, height: 450 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    page.setDefaultTimeout(150000);
    page.on("pageerror", (e) => errors.push(e.message));
    // A GLSL compiler failure goes to the console without a pageerror.
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto("http://127.0.0.1:4173/");
    await page.waitForSelector(".map");
    assert.equal(
      await page.evaluate(() => localStorage.elysiaQuality),
      mobile ? "0" : "2",
    );
    const press = async (label) => {
      const el = page.getByLabel(label, { exact: true });
      if (mobile) await el.tap();
      else await el.click();
    };
    await press("操作方法");
    await page.locator(".help").waitFor();
    await press("閉じる");
    await page.locator(".help").waitFor({ state: "hidden" });
    if (!mobile) {
      await page.keyboard.press("r");
      await page.locator("body.cutin").waitFor({ state: "attached" });
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
          ),
      );
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      "Production smoke test passed",
      mobile ? "touch / low" : "desktop / high",
    );
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
