import { browser, open } from "./check.mjs";
import assert from "node:assert/strict";
try {
  for (const mobile of [false, true]) {
    const page = await open(mobile);
    await page.screenshot({
      path: "docs/" + (mobile ? "mobile" : "field") + ".png",
    });
    const run = async (n) =>
      page.evaluate(async (n) => {
        const g = window.game,
          r = window.rendering;
        for (let i = 0; i < n; i++) g.step(1 / 60);
        window.update();
        return {
          hp: g.c.hp,
          z: g.p.z,
          combo: g.c.combo,
          kind: g.c.kind,
          air: g.state.air,
          foes: g.foes.map((e) => e.hp),
          yaw: g.state.yaw,
          won: g.state.won,
          quality: r.quality,
        };
      }, n);
    console.log(await run(0));
    if (!mobile) {
      await page.keyboard.down("w");
      assert.ok((await run(55)).z < -3);
      await page.keyboard.up("w");
      await page.keyboard.press("Space");
      assert.ok((await run(10)).air > 0);
      await run(48);
      await page.keyboard.press("2");
      const fight = await run(35);
      console.log(fight);
      assert.ok(fight.foes[0] < 166);
      await page.evaluate(async () => {
        const r = window.rendering;
        r.render();
      });
      await page.screenshot({ path: "docs/battle.png" });
      await run(36);
      await page.mouse.down();
      const combo = await run(94);
      console.log(combo);
      assert.equal(combo.foes[0], 0);
      await page.mouse.up();
      await page.keyboard.press("Escape");
      await run(0);
      await page.getByText("低", { exact: true }).click();
      assert.equal((await run(0)).quality, 0);
      await page.getByText("中", { exact: true }).click();
      assert.equal((await run(0)).quality, 1);
      await page.evaluate(() => window.rendering.render());
      await page.keyboard.press("Escape");
      await run(0);
      const ending = await page.evaluate(async () => {
        const g = window.game;
        const sim = (n) => {
          for (let i = 0; i < n; i++) g.step(1 / 60);
        };
        g.p.set(0, 1, -31);
        sim(135);
        const hp = g.c.hp;
        for (let k of [
          5, 1, 3, 4, 2, 0, 0, 0, 0, 0, 1, 5, 3, 4, 2, 1, 0, 0, 0, 0, 0,
        ]) {
          g.action(k);
          sim(k === 5 ? 185 : k === 0 ? 52 : 90);
          if (g.state.won) break;
        }
        return [hp, g.c.hp, g.boss.hp, g.state.won];
      });
      console.log(ending);
      assert.ok(ending[0] < 1200 && ending[3]);
      await run(0);
      await page.getByText("リスタート").click();
      await page.waitForSelector(".map", { timeout: 150000 });
      assert.equal((await run(0)).hp, 1200);
    } else {
      const session = await page.context().newCDPSession(page);
      const press = (type, touchPoints) =>
        session.send("Input.dispatchTouchEvent", { type, touchPoints });
      const pts = [
        { x: 102, y: 285, id: 1 },
        { x: 732, y: 321, id: 2 },
        { x: 480, y: 160, id: 3 },
      ];
      await press("touchStart", pts);
      pts[2].x += 50;
      await press("touchMove", pts);
      const result = await run(24);
      console.log(result);
      assert.ok(result.combo > 0 && result.z < 0 && result.yaw < 0);
      await press("touchEnd", []);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
