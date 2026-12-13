import { browser, open } from "../check.mjs";
import assert from "node:assert/strict";
try {
  const page = await open();
  for (const q of [2, 1, 0]) {
    const metrics = await page.evaluate((q) => {
      const r = window.rendering,
        g = window.game,
        renderer = r.renderer;
      r.resize(q);
      g.step(1 / 60);
      renderer.info.autoReset = false;
      renderer.info.reset();
      renderer.render(r.scene, r.camera);
      let info = renderer.info.render;
      const geometry = { calls: info.calls, triangles: info.triangles };
      renderer.info.reset();
      renderer.info.autoReset = true;
      return { q, ...geometry };
    }, q);
    console.log(metrics);
  }
  await page.keyboard.down("w");
  for (const [name, n] of [
    ["run", 21],
    ["jump", 17],
    ["dodge", 8],
  ]) {
    if (name === "jump") await page.keyboard.press("Space");
    if (name === "dodge") await page.keyboard.press("Shift");
    const pos = await page.evaluate((n) => {
      const g = window.game,
        r = window.rendering;
      for (let i = 0; i < n; i++) g.step(1 / 60);
      r.render();
      window.update();
      return g.p.toArray();
    }, n);
    console.log(name, pos);
    assert.ok(pos.every(Number.isFinite));
    await page.screenshot({ path: "docs/" + name + ".png" });
  }
  await page.keyboard.up("w");
  await page.evaluate(() => {
    const g = window.game;
    for (let i = 0; i < 95; i++) g.step(1 / 60);
  });
  await page.mouse.down();
  await page.evaluate(() => {
    const g = window.game;
    for (let i = 0; i < 15; i++) g.step(1 / 60);
    window.rendering.render();
    window.update();
  });
  await page.screenshot({ path: "docs/melee.png" });
  await page.mouse.up();
} finally {
  await browser.close();
}
