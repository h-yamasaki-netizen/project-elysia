import { browser, open } from "./check.mjs";
const page = await open();
try {
  const capture = async (name, kind, steps = 0) => {
    await page.evaluate(
      ({ name, kind, steps }) => {
        const r = window.rendering,
          g = window.game;
        document.querySelector("#hud").style.visibility = [
          "front",
          "face",
          "meadow",
          "vista",
        ].includes(name)
          ? "hidden"
          : "visible";
        if (kind !== undefined) g.action(kind);
        for (let i = 0; i < steps; i++) g.step(1 / 60);
        const cameras = {
          front: [0, 0.99, -2.35, 0, 0.94, 0],
          face: [-0.08, 1.667, -0.478, 0, 1.646, 0],
          vista: [-4, 3.8, 3, 1, 1, -14],
          meadow: [2.9, 1.12, 1.5, 5, 0.31, -2.6],
        };
        if (cameras[name]) {
          const [x, y, z, a, b, c] = cameras[name];
          r.camera.position.set(x, y, z);
          r.camera.lookAt(a, b, c);
        }
        window.update();
        r.render();
      },
      { name, kind, steps },
    );
    await page.screenshot({ path: "docs/" + name + ".png", timeout: 90000 });
    console.log(name);
  };
  await capture("face", undefined, 24);

  await capture("front");
  await page.evaluate(() => window.game.step(1 / 60));
  if (!process.argv.includes("quick")) {
    await capture("vista");
    await capture("meadow");
    await capture("ordinary", 0, 16);
    await page.evaluate(() => {
      for (let i = 0; i < 39; i++) window.game.step(1 / 60);
    });
    await capture("cinematic", 5, 63);
    await capture("ultimate", undefined, 65);
    await page.evaluate(() => {
      let r = window.rendering;
      r.renderer.info.autoReset = false;
      r.renderer.info.reset();
      r.renderer.render(r.scene, r.camera);
    });
    console.log(
      await page.evaluate(() => window.rendering.renderer.info.render),
    );
  }
} finally {
  await browser.close();
}
