import { browser } from "./check.mjs";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
});
try {
  const page = await browser.newPage({
    viewport: { width: 800, height: 450 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4173/");
  await page.waitForSelector(".map", { timeout: 90000 });
  assert.equal(await page.locator(".skill.dim").count(), 0);
  await page.getByLabel("操作方法").tap();
  await page.locator(".help").waitFor();
  await page.getByLabel("閉じる").tap();
  await page.locator(".help").waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log("Production smoke test passed");
} finally {
  await browser.close();
  server.httpServer.close();
}
