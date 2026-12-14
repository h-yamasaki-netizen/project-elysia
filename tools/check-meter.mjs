import { browser } from "../check.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
try {
  const p = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  p.setDefaultTimeout(150000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const resp = await p.goto(process.env.TEST_URL + "/?perf");
  assert.equal(resp.status(), 200);
  await p.waitForSelector(".map");
  await p.getByLabel("攻撃", { exact: true }).tap();
  await p.waitForFunction(
    () => window.elysiaMetrics.report().inputs.length > 0,
  );
  await p.waitForFunction(() =>
    document
      .querySelector('button[aria-label="計測結果を保存"]')
      .textContent.includes("fps"),
  );
  const downloaded = p.waitForEvent("download");
  await p.getByLabel("計測結果を保存").tap();
  const d = await downloaded;
  assert.equal(d.suggestedFilename(), "elysia-timing.json");
  const r = JSON.parse(await fs.readFile(await d.path(), "utf8"));
  assert.ok(r.input.submit.n > 0 && r.stats.frame.n > 0);
  console.log(
    "perf URL, input and JSON verified",
    r.stats.frame.n,
    r.input.submit.n,
  );
  await p.screenshot({ path: "docs/v06/live/metrics.jpg", quality: 92 });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
