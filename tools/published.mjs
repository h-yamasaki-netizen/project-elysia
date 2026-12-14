import { browser } from "../check.mjs";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const base = new URL(process.env.TEST_URL).origin;
const hash = (data) => createHash("sha256").update(data).digest("hex");
const errors = [];
mkdirSync("docs/v06/live", { recursive: true });
try {
  for (const [route, name, mobile] of [
    ["/studio.html?test", "viewer", false],
    ["/", "game", true],
    ["/review.html", "review", false],
  ]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 844, height: 390 }
        : { width: 1080, height: 660 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    page.setDefaultTimeout(210000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    const r = await page.goto(base + route, { waitUntil: "domcontentloaded" });
    assert.ok(r.ok());
    assert.equal(new URL(page.url()).origin, base);
    if (name === "viewer") {
      await page.waitForFunction(() => window.render_game_to_text);
      await page.getByRole("button", { name: "顔アップ" }).click();
      await page.waitForFunction(
        () => JSON.parse(window.render_game_to_text()).zoom > 4.62,
      );
      await page.getByRole("button", { name: "一時停止" }).click();
    }
    if (name === "review") {
      await page.locator("#now img").evaluate((o) => o.decode());
      assert.equal(await page.locator("#time").innerText(), "333 ms");
      await page.locator("#cross").click();
      assert.equal(await page.locator("#time").innerText(), "500 ms");
      await page.locator("#eclipse").click();
      await page.locator("#now img").evaluate((o) => o.decode());
      assert.equal(await page.locator("#time").innerText(), "2200 ms");
      await page.locator("#first").click();
      await page.locator("#play").click();
      await page.locator("#prev").click();
      assert.equal(await page.locator("#time").innerText(), "250 ms");
      await page.locator("#next").click();
      assert.equal(await page.locator("#time").innerText(), "333 ms");
      await page.locator("#side").click();
      await page
        .locator("figure:not([hidden]) img")
        .evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
    }
    if (name === "game") {
      await page.waitForSelector(".map");
      await page.getByLabel("操作方法").tap();
      await page.locator(".help").waitFor();
      await page.getByLabel("閉じる").tap();
      await page.locator(".help").waitFor({ state: "hidden" });
      assert.equal(await page.locator(".skill.dim").count(), 0);
      assert.equal(await page.evaluate(() => typeof window.game), "undefined");
      await page.getByLabel("攻撃", { exact: true }).tap();
      console.log(
        "Three real RAF intervals / ms",
        await page.evaluate(async () => {
          const times = [];
          for (let i = 0; i < 4; i++)
            times.push(await new Promise(requestAnimationFrame));
          return times.slice(1).map((t, i) => t - times[i]);
        }),
      );
    }
    await page.screenshot({
      path: "docs/v06/live/" + name + ".png",
      timeout: 210000,
    });
    console.log(route, r.status(), await page.title());
    if (name === "review") {
      const files = [
        "star.gltf",
        "THIRD_PARTY_NOTICES.txt",
        "index.html",
        "studio.html",
        "review.html",
        ...readdirSync("dist/assets", { withFileTypes: true })
          .filter((o) => o.isFile())
          .map((o) => "assets/" + o.name),
      ];
      let current = 0;
      await Promise.all(
        Array.from({ length: 5 }, async () => {
          while (current < files.length) {
            const path = files[current++];
            const result = await page.evaluate(
              async (path) => {
                const r = await fetch(path, { cache: "force-cache" });
                const digest = await crypto.subtle.digest(
                  "SHA-256",
                  await r.arrayBuffer(),
                );
                return {
                  status: r.status,
                  hash: Array.from(new Uint8Array(digest), (x) =>
                    x.toString(16).padStart(2, "0"),
                  ).join(""),
                };
              },
              "/" + (path === "index.html" ? "" : path),
            );
            assert.equal(result.status, 200);
            assert.equal(result.hash, hash(readFileSync("dist/" + path)), path);
          }
        }),
      );
      console.log("Verified files by SHA-256", files.length);
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
