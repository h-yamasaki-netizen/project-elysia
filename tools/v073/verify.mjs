import { gunzipSync } from "node:zlib";
import { GLB } from "./glb.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
import { validateBytes } from "gltf-validator";
import { createHash } from "node:crypto";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const files = [];
for (const lod of ["Game", "Master"]) {
  const baseline = new GLB("assets/characters/v071/Serena071-" + lod + ".glb");
  for (const variant of ["A", "B"]) {
    const file =
      "assets/characters/v073/Serena073-" + variant + "-" + lod + ".glb";
    if (lod === "Master" && !fs.existsSync(file))
      fs.writeFileSync(file, gunzipSync(fs.readFileSync(file + ".gz")));
    const g = new GLB(file),
      doc = g.json;
    const bytes = fs.readFileSync(file);
    if (lod === "Master")
      assert.deepEqual(gunzipSync(fs.readFileSync(file + ".gz")), bytes);
    const old = baseline.json;
    const { issues } = await validateBytes(bytes, { maxIssues: 5000 });
    const { numErrors, numWarnings, numInfos, messages } = issues;
    const codes = {};
    for (const m of messages) {
      codes[m.code] = (codes[m.code] || 0) + 1;
    }
    console.log(lod, variant, numErrors, numWarnings, codes);
    for (const code of Object.keys(codes))
      console.log(messages.find((m) => m.code === code));
    const morphs = [
      ...new Set(doc.meshes.flatMap((m) => m.extras?.targetNames || [])),
    ].sort();
    assert.equal(morphs.length, 11);
    const sceneNodes = (ns) =>
      ns.map((n) => {
        const node = structuredClone(n);
        if (variant === "B" && node.mesh != null && node.extras)
          delete node.extras.source;
        return node;
      });
    assert.deepEqual(sceneNodes(doc.nodes), sceneNodes(old.nodes));
    assert.deepEqual(
      g.data(doc.skins[0].inverseBindMatrices),
      baseline.data(old.skins[0].inverseBindMatrices),
    );
    assert.deepEqual(doc.skins[0].joints, old.skins[0].joints);
    for (let i = 0; i < old.animations.length; i++) {
      const a = doc.animations[i],
        b = old.animations[i];
      assert.deepEqual(a.channels, b.channels);
      for (let j = 0; j < b.samplers.length; j++)
        for (const t of ["input", "output"])
          assert.deepEqual(
            g.data(a.samplers[j][t]),
            baseline.data(b.samplers[j][t]),
          );
    }
    let triangles = 0,
      hairTriangles = 0,
      faceBytes = 0;
    for (const m of doc.meshes) {
      const m0 = old.meshes.find((mesh) => mesh.name === m.name);
      assert.deepEqual(m.extras?.targetNames, m0.extras?.targetNames);
      for (const [i, p] of m.primitives.entries()) {
        const n = g.data(p.indices).length / 3;
        triangles += n;
        if (m.name.startsWith("Hair_")) hairTriangles += n;
        if (variant === "A" && p.attributes.JOINTS_0 == null) {
          const o = m0.primitives[i];
          assert.equal(p.material, o.material);
          for (const key of Object.keys(o.attributes)) {
            assert.deepEqual(
              g.data(p.attributes[key]),
              baseline.data(o.attributes[key]),
            );
            faceBytes += g.data(p.attributes[key]).byteLength;
          }
          assert.deepEqual(g.data(p.indices), baseline.data(o.indices));
          for (const [j, t] of (o.targets || []).entries())
            for (const key of Object.keys(t))
              assert.deepEqual(
                g.data(p.targets[j][key]),
                baseline.data(t[key]),
              );
        }
      }
    }
    if (variant === "A")
      for (let i = 1; i < 5; i++) assert.deepEqual(g.png(i), baseline.png(i));
    files.push({
      file,
      bytes: bytes.length,
      sha256: sha(bytes),
      triangles,
      hairMeshTriangles: hairTriangles,
      faceAttributesMatchedBytes: faceBytes,
      unchangedRigAndClips: true,
      morphs,
      joints: doc.skins[0].joints.length,
      images: doc.images.map((im, i) => ({
        name: im.name,
        sha256: sha(g.png(i)),
      })),
      validation: { numErrors, numWarnings, numInfos, codes },
    });
  }
}
fs.mkdirSync("docs/v073", { recursive: true });
fs.writeFileSync(
  "docs/v073/assets.json",
  JSON.stringify(files, null, 2) + "\n",
);
assert(files.every((f) => !f.validation.numErrors));
