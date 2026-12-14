import { browser, open } from "../check.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const dest = "docs/screenshots/after";
await mkdir(dest, { recursive: true });
try {
  const p = await open(true, { width: 844, height: 390 }, 0);
  p.setDefaultTimeout(130000);
  const log = await p.evaluate(async () => {
    const g = window.game,
      r = window.rendering;
    const {
      resetEncounter: reset,
      c,
      action,
      step,
      foes,
      director,
      traces,
    } = g;
    const vfxGroup = traces[0].mesh.parent;
    const fx = () =>
      vfxGroup.children.filter((o) => o.isGroup && o.visible).length;
    const e = foes[0];
    function state() {
      return {
        hp: e.hp,
        hits: e.hits,
        elapsed: c.elapsed,
        id: c.id,
        freeze: g.freeze,
        combo: c.combo,
        samples: traces[0].mesh.visible
          ? traces[0].mesh.geometry.drawRange.count
          : 0,
        contacts: fx(),
      };
    }
    const series = {};
    reset();
    action(0);
    step(0.257);
    series.windup = state();
    step(0.001);
    series.hit = state();
    step(0.048);
    series.frozen = state();
    step(0.002);
    series.resumed = state();
    step(0.17);
    series.tail = state();
    step(0.5);
    series.rest = state();
    reset(6);
    action(0);
    step(0.27);
    series.whiff = state();
    reset();
    action(0);
    step(0.179);
    action(7);
    step(0.1);
    series.evade = { ...state(), dodge: c.dodge };
    step(0.33);
    series.escaped = state();
    reset();
    action(0);
    step(0.224);
    for (let n = 0; n < 15; n++) action(0);
    step(0.393);
    series.chain = state();
    reset();
    action(0);
    step(0.35);
    series.coarse = state();
    reset();
    action(0);
    for (let i = 0; i < 42; i++) step(1 / 120);
    series.fine = state();
    reset();
    const wall = g.wall();
    action(0);
    step(0.33);
    series.blocked = state();
    g.world.removeCollider(wall, true);
    reset();
    const rear = g.wall(true);
    step(0.1);
    series.close = r.camera.position.z;
    g.world.removeCollider(rear, true);
    step(0.6);
    series.return = r.camera.position.z;
    reset();
    action(5);
    step(0.38);
    series.portrait = document.body.classList.contains("cutin");
    c.iframe = 0;
    c.damage(1200);
    step(0.033);
    series.cutCancelled = !document.body.classList.contains("cutin");
    step(1.5);
    series.death = {
      hp: c.hp,
      cut: document.body.classList.contains("cutin"),
      fov: r.camera.fov,
    };
    reset();
    action(5);
    step(3.3);
    series.normal = {
      cut: document.body.classList.contains("cutin"),
      fov: r.camera.fov,
    };
    reset();
    action(0);
    step(0.315);
    r.render();
    window.update();
    return { series, reduced: director.reduced };
  });
  console.log(JSON.stringify(log, null, 2));
  const s = log.series;
  assert.equal(s.windup.hp, 166);
  assert.equal(s.hit.hp, 140);
  assert.equal(s.hit.contacts, 1);
  assert.equal(s.hit.samples, s.frozen.samples);
  assert.equal(s.hit.elapsed, s.frozen.elapsed);
  assert.ok(s.resumed.elapsed > s.hit.elapsed && s.tail.samples > 0);
  assert.ok(s.rest.hits === 1 && s.rest.contacts === 0 && !s.rest.samples);
  for (const k of ["whiff", "evade", "escaped", "blocked"])
    assert.ok(s[k].hp === 166 && !s[k].contacts && !s[k].freeze, k);
  assert.equal(s.chain.combo, 2);
  assert.equal(s.chain.id, 2);
  assert.equal(s.chain.hits, 1);
  assert.ok(Math.abs(s.coarse.elapsed - s.fine.elapsed) < 1e-7);
  assert.equal(s.coarse.hp, s.fine.hp);
  assert.ok(s.close < 2.5 && s.return > 3.4);
  assert.ok(
    s.portrait &&
      s.cutCancelled &&
      !s.death.cut &&
      !s.normal.cut &&
      s.death.hp === 0 &&
      Math.abs(s.death.fov - 51) < 0.02 &&
      Math.abs(s.normal.fov - 51) < 0.02,
  );
  assert.ok(log.reduced);
  await p.screenshot({ path: dest + "/touch.jpg", quality: 94 });
  await p.getByLabel("設定").tap();
  await p.evaluate(() => window.update());
  await p.getByRole("button", { name: /揺れ軽減/ }).tap();
  assert.equal(await p.evaluate(() => localStorage.elysiaShake), "0");
  await p.goto((process.env.TEST_URL || "http://localhost:3000") + "/?lab");
  const seek = p.getByRole("slider");
  await seek.waitFor();
  await p.getByRole("button", { name: "命中位置" }).click();
  await p.getByLabel("判定").check();
  assert.equal(await p.evaluate(() => window.game.foes[0].hp), 140);
  await p.screenshot({ path: dest + "/lab.jpg", quality: 92 });
  await p.getByLabel("VFX").uncheck();
  await p.getByLabel("カメラ").selectOption({ label: "追従" });
  await p.getByLabel("対象").selectOption({ label: "空振り" });
  assert.equal(await p.evaluate(() => window.game.foes[0].hp), 166);
  await p.getByRole("button", { name: "1コマ進む" }).click();
  assert.ok(Number(await seek.inputValue()) > 270);
  await p.getByLabel("再生速度").selectOption("1");
  await p.getByRole("button", { name: "再生", exact: true }).click();
  await p.waitForFunction(() => window.game.c.elapsed > 0.33);
  console.log("integration + lab ok");
} finally {
  await browser.close();
}
