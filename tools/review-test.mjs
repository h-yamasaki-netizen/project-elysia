import { browser } from "../check.mjs";
import assert from "node:assert/strict";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4182, strictPort: true },
});
const out = "docs/v06";
await mkdir(out, { recursive: true });
try {
  const errors = [];
  for (const [w, h] of [
    [1360, 800],
    [844, 390],
    [390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width: w, height: h },
      isMobile: w < 1000,
      hasTouch: w < 1000,
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:4182/review.html");
    await page
      .locator("figure img")
      .evaluateAll((img) => Promise.all(img.map((i) => i.decode())));
    assert.equal(await page.locator("#time").innerText(), "333 ms");
    assert.equal(await page.locator("#boards a").count(), 9);
    await page.locator("#boards img").evaluateAll((imgs) =>
      Promise.all(
        imgs.map((img) => {
          img.loading = "eager";
          return img.decode();
        }),
      ),
    );
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await page.locator("#cross").click();
    await page.locator("#now img").evaluate((o) => o.decode());
    assert.equal(await page.locator("#time").innerText(), "500 ms");
    assert.equal(await page.locator("#now .stat").innerText(), "敵 HP 68");
    await page.screenshot({
      path: "docs/v06/archive-" + w + ".jpg",
      quality: 93,
    });
    await page.locator("#eclipse").click();
    await page.locator("#now img").evaluate((o) => o.decode());
    assert.equal(await page.locator("#time").innerText(), "2200 ms");
    assert.equal(await page.locator("#now .stat").innerText(), "敵 HP 290");
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await page.screenshot({
      path: "docs/v06/archive-ultimate-" + w + ".jpg",
      quality: 93,
    });
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.locator("#time").innerText(), "2300 ms");
    await page.reload();
    assert.equal(
      await page.locator("#eclipse").getAttribute("aria-pressed"),
      "true",
    );
    await page.locator("#first").click();
    await page
      .locator("figure img")
      .evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
    assert.equal(await page.locator("#time").innerText(), "333 ms");
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
    await page.screenshot({ path: out + "/review-" + w + ".jpg", quality: 91 });
    await page.locator("#play").click();
    await page.locator("#prev").click();
    assert.equal(await page.locator("#time").innerText(), "250 ms");
    await page.locator("#next").click();
    await page.locator("#go").click();
    await page.waitForFunction(() => document.getElementById("seek").value > 0);
    await page.locator("#go").click();
    await page
      .locator("figure img")
      .evaluateAll((img) => Promise.all(img.map((i) => i.decode())));
    assert.equal(
      await page.locator("#side").getAttribute("aria-pressed"),
      "false",
    );
    console.log(w, h, "ok");
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
