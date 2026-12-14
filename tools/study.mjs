// Inspection stills and measured feet. Capture real renderers, no retouch.
import { browser, open } from "../check.mjs";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] || "docs/v06/after";
mkdirSync(out, { recursive: true });
const snap = (page, key) =>
  page.screenshot({
    path: out + "/" + key + ".jpg",
    quality: 95,
    timeout: 120000,
  });
try {
  const page = await browser.newPage({
    viewport: { width: 1080, height: 810 },
  });
  await page.goto(
    (process.env.TEST_URL || "http://localhost:3000") + "/studio.html?test",
  );
  await page.waitForFunction(() => window.render_game_to_text);
  await page.locator("#inspect summary").click();
  await page.evaluate(() => window.advanceTime(400));
  await snap(page, "control");
  await page.evaluate(() => document.body.classList.add("clean"));
  const select = (id, v) =>
    page.locator("#" + id).selectOption(v, { force: true });
  for (const m of ["wire", "skeleton", "solid"]) {
    await select("meshView", m);
    await snap(page, m);
  }
  await select("detailLevel", "low");
  await snap(page, "low");
  for (const [angle, expression, q] of [
    ["face", "auto", "low"],
    ["face", "blink", "high"],
    ["face", "smile", "high"],
    ["face", "focus", "high"],
  ]) {
    await page.evaluate(
      (a) => document.querySelector('[data-angle="' + a + '"]').click(),
      angle,
    );
    await select("detailLevel", q);
    await select("expression", expression);
    await snap(page, expression === "auto" ? "lowface" : expression);
  }
  await select("expression", "auto");
  const feet = await page.evaluate(() => {
    document.querySelector('[data-angle="90"]').click();
    document.querySelector('[data-m="run"]').click();
    const seek = document.getElementById("seek");
    return [0, 25, 50, 75, 100, 125, 150, 175, 200, 221].map((t) => {
      seek.value = t;
      seek.dispatchEvent(new Event("input"));
      const { ankle, phase } = JSON.parse(window.render_game_to_text());
      return { phase, ankle, worldZ: ankle[2] - 3.35 * phase };
    });
  });
  writeFileSync(out + "/support.json", JSON.stringify(feet, null, 2) + "\n");
  console.log(
    "support z range",
    Math.max(...feet.map((s) => s.worldZ)) -
      Math.min(...feet.map((s) => s.worldZ)),
  );
  await page.close();
  const battle = await open(false, { width: 760, height: 496 }, 1);
  const states = [];
  for (const [name, ms] of [
    ["front", 0],
    ["profile", 0],
    ["angle", 0],
    ["bound", 240],
    ["stalk", 530],
    ["release", 765],
    ["land", 848],
    ["ouch", 62],
    ["fall", 371],
  ]) {
    const status = await battle.evaluate(
      ({ name, ms }) => {
        const g = window.game,
          r = window.rendering,
          e = g.foes[0];
        // The identical state machine, including the telegraph and release.
        g.resetEncounter(name === "bound" ? 3.3 : 1.8);
        e.p.set(0, 0, 0);
        g.p.set(0, 0, name === "bound" ? 3.3 : 1.8);
        if (ms) {
          if (name === "bound") e.set("chase");
          else if (name === "ouch" || name === "fall")
            e.hurt(name === "ouch" ? 5 : e.hp);
          else {
            e.set("chase");
            e.cool = 0;
            g.step(0.001);
          }
          g.step(ms / 1000);
        }
        document.getElementById("hud").hidden = true;
        g.player.root.visible = false;
        const a = name === "front" ? 0 : name === "profile" ? 1.57 : 0.944;
        const d = ms ? 3.25 : 2.65;
        const cam = r.camera;
        cam.fov = ms ? 37 : 32;
        cam.updateProjectionMatrix();
        cam.position.set(
          e.p.x + d * Math.sin(a),
          e.p.y + (ms ? 1.22 : 0.855),
          e.p.z + d * Math.cos(a),
        );
        cam.lookAt(e.p.x, e.p.y + 0.535, e.p.z - 0.12);
        r.render();
        return {
          name,
          ms,
          state: e.state,
          hp: e.hp,
          player: g.c.hp,
          warn: e.model.warn.visible,
        };
      },
      { name, ms },
    );
    states.push(status);
    console.log(status);
    await snap(battle, "beast-" + name);
  }
  assert.equal(states[4].warn, true);
  assert.equal(states[6].player, 1132);
  assert.equal(states.at(-1).hp, 0);
  writeFileSync(out + "/states.json", JSON.stringify(states, null, 2) + "\n");
} finally {
  await browser.close();
}
