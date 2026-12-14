import { browser } from "../../check.mjs";

import { resolve } from "node:path";
import assert from "node:assert/strict";
try {
  const page = await browser.newPage({
    viewport: { width: 1190, height: 810 },
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 200));
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text().slice(0, 150));
      console.log(errors.at(-1));
    }
  });
  // Managed Chrome disallows file:// navigation. Serve only the extracted
  // static files from memory via Playwright; networking stays disabled.
  const dir = resolve(process.argv[2] || "studies/fit/portable");
  const origin = "http://127.0.0.1:4176";
  await page.route(/^https?:/, async (route) => {
    const url = new URL(route.request().url());
    const file = url.pathname.slice(1);
    if (
      url.origin !== origin ||
      !/^(index\.html|[a-z0-9_]+\.(png|webp)|assets\/[a-z0-9_-]+\.(svg|css))$/i.test(
        file,
      )
    ) {
      errors.push(file);
      return route.abort();
    }
    return route.fulfill({ path: resolve(dir, file) });
  });
  page.setDefaultTimeout(150000);
  await page.goto(origin + "/index.html");
  const loaded = () => page.locator("#loading").waitFor({ state: "hidden" });
  await loaded();
  for (const [v, label] of [
    ["Game", "GAME LOD"],
    ["Before", "v0.7"],
    ["Master", "MASTER"],
  ]) {
    await page.locator('[data-version="' + v + '"]').click();
    await loaded();
    assert.equal(await page.locator("#modeltag").textContent(), label);
    console.log(label);
  }
  await page.locator('#views [data-angle="45"]').click();
  await page.locator("#expression").selectOption("Smile");
  await page.locator('[data-view="face"]').click();
  await page.locator("#hair").evaluate((b) => b.click());
  await page.screenshot({ path: "docs/v071/portable.jpg", quality: 93 });
  await page.locator("#compare").click();
  for (const b of await page.locator("[data-img]").all()) {
    await b.click();
    await page.locator("#board").evaluate((img) => img.decode());
  }
  assert.deepEqual(errors, []);
  console.log("Offline OK");
} finally {
  await browser.close();
}
