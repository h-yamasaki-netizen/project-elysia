import { browser, open } from "../check.mjs";
import { mkdir, writeFile } from "node:fs/promises";
const name = process.argv[2] || "after";
const dest = "docs/screenshots/" + name;
await mkdir(dest, { recursive: true });
const results = [];
try {
  const page = await open(
    false,
    { width: 960, height: 540 },
    Number(process.env.QUALITY || 1),
  );
  await page.setViewportSize({ width: 960, height: 540 });
  await page.evaluate(
    (q) => {
      const g = window.game;
      window.rendering.resize(q);
      g.foes[0].p.set(0, 0, -1.87);
      for (let i = 0; i < 6; i++) g.step(1 / 60);
      g.action(0);
    },
    Number(process.env.QUALITY || 1),
  );
  for (let i = 0; i <= 11; i++) {
    for (const live of [false, true]) {
      if (process.env.SHORT && live && i !== 4) continue;
      if (live && ![0, 2, 3, 4, 5, 8, 11].includes(i)) continue;
      const state = await page.evaluate(
        ({ i, live }) => {
          const r = window.rendering,
            g = window.game,
            e = g.foes[0];
          if (!live && i) for (let j = 0; j < 5; j++) g.step(1 / 60);
          const pos = r.camera.position.clone(),
            q = r.camera.quaternion.clone(),
            fov = r.camera.fov;
          document.querySelector("#hud").style.visibility = live
            ? "visible"
            : "hidden";
          // The damage HUD uses the follow camera. Hide it for the inspection shot.
          const damage = document.querySelector(".damage");
          if (damage) damage.style.visibility = live ? "visible" : "hidden";
          if (!live) {
            r.camera.position.set(3.23, 1.25, 1.45);
            r.camera.lookAt(0, 0.93, -0.98);
            r.camera.fov = 42;
            r.camera.updateProjectionMatrix();
          }
          r.camera.updateMatrixWorld();
          window.update();
          r.render();
          r.camera.position.copy(pos);
          r.camera.quaternion.copy(q);
          r.camera.fov = fov;
          r.camera.updateProjectionMatrix();
          r.camera.updateMatrixWorld();
          return {
            ms: Math.round((i * 5000) / 60),
            elapsed: Math.round(g.c.elapsed * 1000),
            hp: e.hp,
            z: g.p.z,
            cam: pos.toArray(),
            fov,
          };
        },
        { i, live },
      );
      if (!live) results.push(state);
      if (process.env.SHORT && ![1, 2, 3, 4, 5, 6, 8].includes(i)) continue;
      const key = (live ? "play" : "side") + String(i).padStart(2, "0");
      await page.screenshot({
        path: dest + "/" + key + ".jpg",
        quality: 94,
        timeout: 90000,
      });
      console.log(key, state.ms, state.elapsed, state.hp);
    }
  }
  await writeFile(
    dest + "/timing.json",
    JSON.stringify(results, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
