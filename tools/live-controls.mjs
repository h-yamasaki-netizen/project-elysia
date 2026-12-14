// Real RAF loop. Schedule discrete presses on observed simulation boundaries,
// not via advanceTime. Transport delay is measured separately in frame-test.mjs.
import { browser } from "../check.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const p = await browser.newPage({
  viewport: { width: 844, height: 390 },
  hasTouch: true,
  isMobile: true,
});
const cd = await p.context().newCDPSession(p);
const trace = [];
cd.on("Tracing.dataCollected", ({ value }) => {
  for (const v of value)
    if (["MajorGC", "MinorGC"].includes(v.name) && v.dur)
      trace.push({ name: v.name, ms: v.dur / 1000 });
});
try {
  await p.goto(
    (process.env.TEST_URL || "http://localhost:3000") + "/?perf&trial",
  );
  await p.waitForFunction(() => window.trial);
  await cd.send("Tracing.start", {
    categories: "devtools.timeline,v8",
    transferMode: "ReportEvents",
  });
  const result = await p.evaluate(async () => {
    const { resetEncounter: reset, c, foes, state, player } = window.trial;
    const button = document.querySelector(".atk"),
      dodge = document.querySelector(".dodge");
    const frame = () => new Promise((ok) => requestAnimationFrame(ok));
    const press = (el = button) => window.trial.action(el === button ? 0 : 7);
    async function until(check) {
      for (let i = 0; i < 80; i++) {
        await frame();
        if (check()) return;
      }
      throw Error("state not reached");
    }
    const answer = {};
    for (const test of ["miss", "hit", "cancel", "chain"]) {
      reset(test === "miss" ? 6 : 1.87);
      if (test === "chain") state.held = true;
      else press();
      await until(() => c.elapsed > 0.095);
      if (test === "cancel") press(dodge);
      if (test === "chain") await until(() => c.combo === 2);
      else await until(() => (!c.active && !c.dodge) || c.elapsed > 0.44);
      answer[test] = {
        hp: foes[0].hp,
        combo: c.combo,
        id: c.id,
        hits: foes[0].hits,
        elapsed: c.elapsed,
        held: state.held,
      };
      state.held = false;
    }
    reset(7);
    return answer;
  });
  console.log(result);
  assert.equal(result.miss.hp, 166);
  assert.equal(result.hit.hp, 140);
  assert.equal(result.cancel.hp, 166);
  assert.equal(result.chain.id, 2);
  const pos = async (s) => {
    const b = await p.locator(s).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const tap = (type, points) =>
    cd.send("Input.dispatchTouchEvent", {
      type: "touch" + type,
      touchPoints: points,
    });
  const attack = { ...(await pos(".atk")), id: 6 },
    move = { ...(await pos(".joy")), id: 3 },
    camera = { x: 553, y: 220, id: 7 };
  move.y -= 22;
  await tap("Start", [move]);
  await tap("Start", [move, attack]);
  await tap("Start", [move, attack, camera]);
  camera.x += 43;
  await tap("Move", [move, attack, camera]);
  await tap("End", [camera]);
  result.releaseView = await p.evaluate(() => {
    const { state: s } = window.trial;
    return { held: s.held, stick: s.stick.z, yaw: s.yaw };
  });
  await tap("End", []);
  await p.waitForFunction(() => !window.trial.state.held);
  result.releaseAll = await p.evaluate(() => {
    const { state: s } = window.trial;
    return { held: s.held, stick: s.stick.z, yaw: s.yaw };
  });
  console.log(result.releaseView, result.releaseAll);
  assert.ok(
    result.releaseView.held &&
      result.releaseView.stick < 0 &&
      result.releaseView.yaw < -0.1,
  );
  assert.equal(result.releaseAll.stick, 0);
  const done = new Promise((ok) => cd.once("Tracing.tracingComplete", ok));
  await cd.send("Tracing.end");
  await done;
  const data = {
    ...result,
    gc: {
      count: trace.length,
      totalMs: trace.reduce((n, v) => n + v.ms, 0),
      trace,
    },
  };
  writeFileSync(
    "docs/v06/after/live-controls.json",
    JSON.stringify(data, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
