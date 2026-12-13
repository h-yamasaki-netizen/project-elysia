import { browser } from "../check.mjs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const url = process.env.TEST_URL || "http://localhost:3000";
const page = await browser.newPage({ viewport: { width: 1580, height: 735 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (!r.ok() && r.status() !== 304) errors.push(r.url());
});
const root = "docs/quality/";
async function ready(selector) {
  await page
    .locator(selector)
    .evaluateAll(async (imgs) => Promise.all(imgs.map((i) => i.decode())));
  await page.evaluate(() => document.fonts.ready);
}
try {
  await page.goto(url + "/review.html");
  const nav = page.locator("nav button");
  assert.equal(await nav.count(), 17);
  for (let i = 0; i < (await nav.count()); i++) {
    const b = nav.nth(i);
    await b.click();
    await page.waitForFunction(
      (i) => document.querySelectorAll("nav button")[i].ariaPressed === "true",
      i,
    );
    await ready("figure:not([hidden]) img");
    const id = page.url().split("#")[1];
    assert.equal(
      await page.locator("#now img").getAttribute("src"),
      "review/new-" + id + ".webp",
    );
    if (!process.env.TEST_URL)
      await page.screenshot({
        path: root + "compare-" + id + ".png",
        fullPage: true,
      });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await nav.first().click();
  await page.waitForFunction(() => location.hash === "#face");
  await ready("figure:not([hidden]) img");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth === innerWidth,
    ),
  );
  if (!process.env.TEST_URL)
    await page.screenshot({ path: root + "review-phone.png", fullPage: true });
  console.log("17 plates, desktop and phone passed");
  assert.deepEqual(errors, []);
  if (!process.env.TEST_URL) {
    await page.goto(url + "/review.html");
    await page.setViewportSize({ width: 3240, height: 812 });
    for (const [id, title, frames] of [
      ["walk", "歩行", [0, 1, 2, 3, 4, 5, 6, 7]],
      ["run", "走行", [0, 1, 2, 3, 4, 5, 6, 7]],
      ["dodge", "回避", [0, 1, 2, 3, 4, 5, 6, 7]],
      ["strike", "通常攻撃・初段", [0, 1, 2, 3, 4, 5, 6, 7, 8]],
    ]) {
      const n = frames.length;
      const labels =
        id === "strike"
          ? [0, 16, 30, 39, 46, 54, 68, 85, 96]
          : frames.map((i) => i * 12.5);
      const html =
        '<!doctype html><html lang="ja"><meta charset="utf-8"><style>body{margin:0;font:24px system-ui;color:#ecf3fe;background:#0d162b;padding:26px}h1{font:32px serif;margin:0 0 12px}section{display:grid;grid-template-columns:repeat(' +
        n +
        ",1fr);gap:5px}img{width:100%;height:255px;object-fit:contain}span{font-size:17px;text-align:center}strong{font-size:19px;line-height:46px;color:#f6d990}p{font-size:16px;color:#ccdbea}b{color:#ffcb72}</style><h1>✦　SERENA　 /　" +
        title +
        "</h1>" +
        ["baseline", "current"]
          .map(
            (version, j) =>
              "<strong>" +
              (j ? "V0.4　改修後" : "V0.2　改修前") +
              "</strong><section>" +
              frames
                .map(
                  (i) =>
                    '<img src="../' + version + "/" + id + "-" + i + '.png">',
                )
                .join("") +
              labels
                .map(
                  (t) =>
                    "<span>" +
                    (id === "strike" && t === 46
                      ? "<b>46%　判定</b>"
                      : t + "%") +
                    "</span>",
                )
                .join("") +
              "</section>",
          )
          .join("") +
        "<p>右方向へ進む側面の姿勢。横軸はクリップ内の再生位置。比較用にキャラクターの中心を固定。全コマで剣先を含む画面全体を表示。</p></html>";
      const { writeFileSync } = await import("node:fs");
      const path = resolve(root + "frames/" + id + ".html");
      writeFileSync(path, html);
      await page.setContent(html.replaceAll('src="../', 'src="/docs/quality/'));
      await ready("img");
      await page.screenshot({
        path: root + "frames/" + id + ".png",
        fullPage: true,
      });
    }
  }
} finally {
  await browser.close();
}
