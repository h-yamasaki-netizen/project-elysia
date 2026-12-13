import { browser, open } from "../check.mjs";
import assert from "node:assert/strict";
const page = await open(true);
try {
  const result = await page.evaluate(() => {
    const g = window.game;
    const log = [];
    let next = 0;
    for (let i = 0; i < 3600 && g.c.hp && !g.state.won; i++) {
      const e = g.foes
        .filter((o) => o.hp > 0)
        .sort((a, b) => a.p.distanceTo(g.p) - b.p.distanceTo(g.p))[0];
      if (!e) break;
      const d = e.p.distanceTo(g.p);
      if (!g.c.active && d > 2.4)
        g.state.stick.copy(e.p).sub(g.p).setY(0).normalize();
      else g.state.stick.setScalar(0);
      if (!g.c.active && d < 2.55) {
        const k = [5, 1, 3, 4, 2, 0].find(
          (k) =>
            !g.c.cd[k] && (k !== 5 || (g.c.energy === 100 && e.type === 2)),
        );
        g.action(k);
      }
      g.step(1 / 60);
      if (i >= next) {
        log.push([i, Math.round(g.p.z), g.c.hp, ...g.foes.map((e) => e.hp)]);
        next += 120;
      }
    }
    return { won: g.state.won, hp: g.c.hp, foes: g.foes.map((e) => e.hp), log };
  });
  console.log(result);
  assert.ok(result.won);
} finally {
  await browser.close();
}
