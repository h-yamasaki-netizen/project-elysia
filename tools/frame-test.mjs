import { browser } from "../check.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
const base = process.env.TEST_URL || "http://localhost:3000";
const dest = "docs/v06/" + (process.argv[2] || "after");
mkdirSync(dest, { recursive: true });
const save = (name, x) =>
  writeFileSync(dest + "/" + name + ".json", JSON.stringify(x, null, 1) + "\n");
try {
  const errors = [];
  for (const t of (process.env.MODES || "draw,keys,touch").split(",")) {
    const touch = t === "touch",
      count = +process.env.COUNT || 72;
    const p = await browser.newPage({
      viewport:
        t === "draw"
          ? { width: 1280, height: 720 }
          : touch
            ? { width: 844, height: 390 }
            : { width: 960, height: 540 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(190000);
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text());
        console.log(m.text().slice(-500));
      }
    });
    await p.addInitScript(() => (localStorage.elysiaQuality = "0"));
    await p.goto(base + (t === "draw" ? "/?test" : "/?perf"));
    await p.waitForSelector(".map");
    if (t === "draw") {
      const rows = await p.evaluate(() => {
        const r = window.rendering,
          g = window.game,
          rr = r.renderer;
        const ret = [];
        for (const q of [2, 1, 0]) {
          r.resize(q);
          g.step(1 / 60);
          const parts = {},
            fn = rr.renderBufferDirect;
          rr.renderBufferDirect = function (...args) {
            const [, , geo, mat, obj] = args;
            const id = g.player.root.getObjectById(obj.id)
              ? "player"
              : g.foes.some((e) => e.model.root.getObjectById(obj.id))
                ? "enemy"
                : obj.name || geo.type + "-" + geo.attributes.position.count;
            const before = rr.info.render.triangles;
            fn.apply(this, args);
            const part = (parts[id] ??= { draw: 0, tris: 0 });
            part.draw++;
            part.tris += rr.info.render.triangles - before;
          };
          rr.info.autoReset = false;
          rr.info.reset();
          rr.render(r.scene, r.camera);
          ret.push({
            q,
            calls: rr.info.render.calls,
            tris: rr.info.render.triangles,
            parts,
          });
          rr.info.autoReset = true;
          rr.renderBufferDirect = fn;
        }
        return ret;
      });
      save("draw", rows);
      console.log(rows.map((r) => [r.q, r.calls, r.tris]));
      console.log(rows[2].parts);
      await p.screenshot({ path: dest + "/entry.png" });
    } else {
      const wait = (n) =>
        p.evaluate(
          (n) =>
            new Promise((ok) => {
              function next() {
                if (--n) requestAnimationFrame(next);
                else ok(true);
              }
              requestAnimationFrame(next);
            }),
          n,
        );
      await wait(9);
      await p.evaluate(() => window.elysiaMetrics.reset());
      const cd = await p.context().newCDPSession(p);
      const tap = (type, pts) =>
        cd.send("Input.dispatchTouchEvent", {
          type: "touch" + type,
          touchPoints: pts.map(([x, y, id]) => ({ x, y, id })),
        });
      const pos = async (sel) => {
        const b = await p.locator(sel).boundingBox();
        return [b.x + b.width / 2, b.y + b.height / 2];
      };
      const log = async () => p.evaluate(() => window.elysiaMetrics.report());
      if (touch) {
        const [x, y] = await pos(".joy"),
          [ax, ay] = await pos(".atk");
        const stick = [x, y - 20, 1],
          attack = [ax, ay, 2];
        await tap("Start", [stick]);
        await wait(3);
        await tap("Start", [stick, attack]);
        await tap("Start", [stick, attack, [520, 220, 3]]);
        await tap("Move", [stick, attack, [564, 227, 3]]);
        await tap("End", [[564, 227, 3]]);
        await wait(10);
        await tap("End", []);
      } else {
        await p.keyboard.down("w");
        await wait(5);
        await p.keyboard.up("w");
        await p.mouse.click(400, 250);
        await wait(2);
        await p.mouse.move(460, 240);
        await p.mouse.down({ button: "right" });
        await p.mouse.move(505, 250, { steps: 4 });
        await p.mouse.up({ button: "right" });
      }
      for (let i = 0; i < 3; i++) {
        if (touch) await p.locator(i === 1 ? ".dodge" : ".atk").tap();
        else if (i === 1) await p.keyboard.press("Shift");
        else await p.mouse.click(420, 240);
        await wait(6);
      }
      const remaining = count - (await log()).samples.length;
      if (remaining > 0) await wait(remaining);
      const report = await log();
      save(t, report);
      console.log(t, report.stats, report.input, report.longTask);
      if (!report.input.submit) throw Error("No input timing");
    }
    await p.close();
  }
  if (errors.length) throw Error(errors[0]);
} finally {
  await browser.close();
}
