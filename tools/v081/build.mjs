import fs from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { validateBytes } from "gltf-validator";
import { GLB } from "../v073/glb.mjs";
import { faceB } from "../v073/faceB.mjs";
import { silk } from "../v073/silk.mjs";
import { costume } from "../v073/costume.mjs";
import { recutHair, finishHair } from "./hair.mjs";
import { ornaments } from "./ornaments.mjs";
import { outline } from "../v080/svg/outline.mjs";
import { sculpt, fittings } from "../v074/sculpt.mjs";
import { register } from "../v080/sculpt.mjs";

import { sections } from "./sections.mjs";
import { optimize } from "./optimize.mjs";
import { tuck } from "./seat.mjs";
for (const lod of process.argv[2] ? [process.argv[2]] : ["Master", "Game"]) {
  assert(["Master", "Game"].includes(lod));
  const origin = "assets/characters/v071/Serena071-Master.glb";
  const file = "assets/characters/v081/Serena081-" + lod + ".glb";
  const g = new GLB(origin),
    ref = new GLB(origin);
  recutHair(g, lod);
  sculpt(g);
  await costume(g, lod, "B");
  fittings(g);
  register(g, outline);
  await faceB(g, lod);
  tuck(g);
  const packDepth = sections(g, 0.2);
  silk(g, lod, "B");
  finishHair(g);
  packDepth();
  ornaments(g);
  for (const n of g.json.nodes)
    if (n.extras?.source?.includes("Serena-B")) n.extras.source = "Serena 081";
  const reduction = lod === "Game" ? await optimize(g) : {};
  g.save(file);
  const raw = fs.readFileSync(file),
    fresh = new GLB(file),
    doc = fresh.json;
  const { issues } = await validateBytes(raw, { maxIssues: 1000 });
  if (issues.numErrors) console.error(issues.messages.slice(0, 10));
  assert.equal(issues.numErrors, 0);
  assert.deepEqual(doc.skins[0].joints, ref.json.skins[0].joints);
  assert.deepEqual(
    fresh.data(doc.skins[0].inverseBindMatrices),
    ref.data(ref.json.skins[0].inverseBindMatrices),
  );
  for (const id of doc.skins[0].joints)
    assert.deepEqual(doc.nodes[id], ref.json.nodes[id]);
  const names = new Set(),
    parts = {};
  for (const m of doc.meshes) {
    const base = ref.json.meshes.find((a) => a.name === m.name);
    assert.deepEqual(m.extras?.targetNames, base.extras?.targetNames);
    for (const n of m.extras?.targetNames || []) names.add(n);
    for (const p of m.primitives) {
      parts[m.name] = (parts[m.name] || 0) + fresh.data(p.indices).length / 3;
      for (const shape of p.targets || [])
        for (const id of Object.values(shape))
          assert(fresh.data(id).every(Number.isFinite));
      if (m.name.startsWith("Hair_"))
        assert.equal(
          fresh.data(p.attributes._SILK).length,
          (4 * fresh.data(p.attributes.POSITION).length) / 3,
        );
    }
  }
  assert.equal(names.size, 11);
  const sha = (b) => createHash("sha256").update(b).digest("hex");
  const stats = {
    file,
    reduction,
    vertices: doc.meshes
      .flatMap((m) => m.primitives)
      .reduce((n, p) => n + doc.accessors[p.attributes.POSITION].count, 0),
    sha256: sha(raw),
    bytes: raw.length,
    triangles: Object.values(parts).reduce((x, y) => x + y, 0),
    joints: doc.skins[0].joints.length,
    errors: issues.numErrors,
    warnings: issues.numWarnings,
    parts,
    expressions: [...names],
    images: doc.images.map((img, i) => [
      img.name,
      sha(fresh.png(i)),
      fresh.png(i).length,
      fresh.png(i).readUInt32BE(16),
      fresh.png(i).readUInt32BE(20),
    ]),
    actions: doc.animations.map((a) => a.name),
    warningCodes: [
      ...new Set(
        issues.messages.filter((m) => m.severity === 1).map((m) => m.code),
      ),
    ],
  };
  fs.writeFileSync(
    "docs/v081/" + lod + ".json",
    JSON.stringify(stats, null, 2) + "\n",
  );
  console.log(stats.triangles, stats.bytes, stats.errors, stats.warnings);
}
