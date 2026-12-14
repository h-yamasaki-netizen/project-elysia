import { existsSync } from "node:fs";
import { chromium } from "playwright";
export const browser = await chromium.launch({
  executablePath:
    process.env.CHROME ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
export async function open(touch = false, viewport, q) {
  const page = await browser.newPage({
    viewport:
      viewport ||
      (touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }),
    hasTouch: touch,
    isMobile: touch,
  });
  page.setDefaultTimeout(150000);
  page.on("console", (m) => {
    if (m.type() === "error") throw Error(m.text());
    if (m.type() === "warning") console.log(m.text().slice(0, 800));
  });
  page.on("pageerror", (e) => {
    throw e;
  });
  if (q !== undefined)
    await page.addInitScript(
      (v) => (localStorage.elysiaQuality = v),
      String(q),
    );
  await page.goto((process.env.TEST_URL || "http://localhost:3000") + "/?test");
  await page.waitForSelector(".map", { timeout: 160000 });
  return page;
}
if (process.argv[1]?.endsWith("check.mjs")) {
  const page = await open();
  console.log(await page.title());
  await page.screenshot({ path: "/tmp/look.png" });
  await browser.close();
}
