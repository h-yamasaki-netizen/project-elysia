import { browser, open } from "../check.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const dir = process.argv[2] || "after";
const dest = "docs/phase-d/" + dir;
const mobile = process.env.TOUCH === "1";
const quick = process.env.QUICK === "1";
const q = Number(process.env.QUALITY ?? (mobile ? 0 : 1));
const width = mobile ? 844 : 896;
await mkdir(dest, { recursive: true });
try {
  const page = await open(mobile, { width, height: mobile ? 390 : 504 }, q);
  const snap = async (name) =>
    page.screenshot({
      path: dest + "/" + name + ".jpg",
      quality: 89,
      timeout: 100000,
    });
  const data = {};
  await snap("entry");
  for (const [kind, key, samples, distance] of [
    [1, "cross", 11, 2.35],
    [5, "eclipse", 33, 2.35],
  ]) {
    data[key] = [];
    await page.evaluate(
      ({ kind, distance }) => {
        const g = window.game;
        g.resetEncounter(distance);
        // Use a sturdy version of the same enemy so both ultimate beats land.
        if (kind === 5) g.foes[0].hp = g.foes[0].max = 500;
        window.update();
      },
      { kind, distance },
    );
    if (!mobile) await page.keyboard.press(kind === 5 ? "r" : "1");
    else
      await page
        .getByLabel(kind === 5 ? "エクリプスブレイカー" : "クロススラッシュ", {
          exact: true,
        })
        .tap();
    for (let i = 0; i < samples; i++) {
      const draw =
        !quick ||
        (kind === 5
          ? [3, 8, 11, 14, 16, 19, 20, 22, 23, 25, 28, 32]
          : [2, 3, 4, 5, 6, 8]
        ).includes(i);
      const o = await page.evaluate(
        ({ i, draw }) => {
          const g = window.game,
            r = window.rendering;
          if (i) for (let j = 0; j < 6; j++) g.step(1 / 60);
          if (draw) {
            window.update();
            r.render();
          }
          const e = g.foes[0];
          const round = (x) => Number(x.toFixed(3));
          return {
            ms: i * 100,
            elapsed: Math.round(g.c.elapsed * 1000),
            hp: e.hp,
            hits: e.hits,
            kind: g.c.kind,
            cut: document.body.classList.contains("cutin"),
            fov: round(r.camera.fov),
            camera: r.camera.position.toArray().map(round),
            blades: g.player.blades.map((b, j) =>
              b
                .localToWorld(g.p.clone().set(j ? 0.093 : -0.093, 0.918, 0))
                .toArray()
                .map(round),
            ),
          };
        },
        { i, draw },
      );
      assert.equal(o.kind, kind);
      data[key].push(o);
      if (!draw) continue;
      const file = key + String(i).padStart(2, "0");
      await snap(file);
      console.log(file, o.elapsed, o.hp, o.cut, o.blades);
    }
    assert.equal(data[key].at(-1).hp, kind === 5 ? 80 : 68);
  }
  await writeFile(dest + "/timing.json", JSON.stringify(data, null, 2) + "\n");
} finally {
  await browser.close();
}
