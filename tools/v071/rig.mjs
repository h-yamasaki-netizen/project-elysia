// Evaluate the viewer's GLB and mixer without rendering. Image bitmaps are
// omitted only in this bone test. All visual checks load real textures.
import { createServer } from "vite";
import { Vector3 } from "three";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ close() {} });
globalThis.ProgressEvent ??= class extends Event {};
const host = await createServer({
  root: process.cwd(),
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
const report = {};
const round = (n) => Math.round(n * 1000) / 1000;
try {
  const { figure, files, unit } = await host.ssrLoadModule(
    "/studies/fit/figure.js",
  );
  for (const k of ["Before", "Game", "Master"]) {
    files[k] = URL.createObjectURL(
      new Blob([
        readFileSync(
          "assets/characters/" +
            (k === "Before" ? "v07" : "v071") +
            "/" +
            files[k].slice(2),
        ),
      ]),
    );
    const { apply, root } = await figure(k);
    const out = (report[k] = {});
    const bone = (name) => root.getObjectByName(name);
    const pos = (name) =>
      new Vector3().setFromMatrixPosition(bone(name).matrixWorld);
    const chart = (p) => [p.x / unit, 668 - p.y / unit, p.z / unit].map(round);
    const held = {};
    for (const [pose, steps] of [
      ["T", 1],
      ["stand", 1],
      ["guard", 1],
      ["run", 60],
      ["dodge", 32],
      ["strike", 90],
    ]) {
      const frames = [];
      const moving = steps > 1;
      for (let i = 0; i < (moving ? steps + 1 : 1); i++) {
        const phase = i / steps;
        apply({ pose, phase, swords: !["T", "stand"].includes(pose) });
        const sample = { phase: round(phase) };
        for (const h of ["right", "left"]) {
          const joint = (n) => pos(h + n);
          const hand = joint("Hand");
          const side = (sample[h] = {});
          if (!moving) {
            for (const n of ["UpperArm", "LowerArm", "Hand", "Socket"])
              side[n] = chart(joint(n));
            if (k !== "Before") {
              const tip = bone(h + "MiddleDistal").localToWorld(
                new Vector3((h === "left" ? 1 : -1) * 7.6 * unit, 0, 0),
              );
              side.middle = chart(tip);
            }
          }
          if (k === "Before" || pose === "T" || pose === "stand") continue;
          const base = joint("TrailBase"),
            tip = joint("TrailTip");
          assert.ok(Math.abs(tip.distanceTo(base) / unit - 300) < 1e-3);
          assert.ok(bone(h + "Socket").matrixWorld.determinant() > 0);
          // The asset-space transform from hand to sword must be rigid at every sample.
          const inv = bone(h + "Hand")
            .matrixWorld.clone()
            .invert();
          const local = tip.clone().applyMatrix4(inv);
          if (!held[h]) held[h] = local;
          assert.ok(local.distanceTo(held[h]) < 1e-5);
          side.base = chart(base);
          side.tip = chart(tip);
          side.wrist = chart(hand);
        }
        if (k !== "Before" || !moving) frames.push(sample);
      }
      if (frames.length) {
        if (moving) {
          const tips = frames.flatMap((f) => [f.left.tip[1], f.right.tip[1]]);
          console.log(k, pose, "max tip y", Math.max(...tips));
        }
        out[pose] = frames;
      }
    }
    console.log(k, out.stand[0].left);
    URL.revokeObjectURL(files[k]);
  }
  for (const action of ["guard", "run", "dodge", "strike"])
    assert.deepEqual(report.Game[action], report.Master[action]);
  writeFileSync("docs/v071/rig.json", JSON.stringify(report, null, 1) + "\n");
} finally {
  await host.close();
}
