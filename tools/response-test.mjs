// Separate the fixed-step camera response from timing of event delivery.
import { browser, open } from "../check.mjs";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const old = process.argv.includes("--baseline");
try {
  const page = await open(false, { width: 960, height: 540 }, 0);
  await page.evaluate(() => {
    const g = window.game;
    g.resetEncounter(7);
    g.step(1 / 60);
  });
  await page.mouse.move(430, 250);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(470, 250);
  await page.mouse.up({ button: "right" });
  const values = await page.evaluate(() => {
    const g = window.game,
      c = g.c,
      cam = window.rendering.camera;
    const look = { yaw: g.state.yaw, ratio: [] };
    for (let i = 0; i < 6; i++) {
      g.step(1 / 60);
      look.ratio.push(
        Math.atan2(cam.position.x - g.p.x, cam.position.z - g.p.z) / look.yaw,
      );
    }
    const late = [];
    for (const delay of [0.18, 0.21]) {
      g.resetEncounter(7);
      g.action(7);
      g.step(delay);
      for (let i = 0; i < 8; i++) g.action(0);
      const buffered = !!c.buffered;
      g.step(0.35 - delay);
      late.push({
        delay,
        buffered,
        id: c.id,
        elapsed: c.elapsed,
        combo: c.combo,
      });
    }
    g.resetEncounter();
    g.action(0);
    g.step(0.258);
    const freeze = g.freeze;
    g.action(7);
    const remaining = g.freeze;
    g.step(0.016);
    return {
      look,
      late,
      freeze,
      remaining,
      dodge: c.dodge,
      hits: g.foes[0].hits,
    };
  });
  console.log(values);
  assert.ok(
    Math.abs(values.look.yaw + 0.2) < 0.001 && values.look.ratio.at(-1) > 0.92,
  );
  assert.equal(values.late[0].id, 0);
  assert.equal(values.late[1].id, old ? 0 : 1);
  assert.equal(values.late[1].buffered, !old);
  assert.equal(values.hits, 1);
  assert.ok(Math.abs(values.freeze - 0.049) < 0.0001);
  if (!old) {
    assert.equal(values.remaining, 0);
    assert.ok(values.dodge < 0.32);
    assert.ok(values.look.ratio[0] > 0.7);
  }
  writeFileSync(
    "docs/v06/" + (old ? "before" : "after") + "/response.json",
    JSON.stringify(values, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
