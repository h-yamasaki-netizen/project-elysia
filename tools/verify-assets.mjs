import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const out = [];
for (const [file, motions, order] of [
  ["assets/characters/Serena06.glb", ["run", "strike01"], 59],
  [
    "assets/enemies/Vesper.glb",
    ["Bound", "Fall", "Flinch", "Pounce", "Stalk", "Watch"],
    18,
  ],
]) {
  const buf = readFileSync(file);
  assert.equal(buf.toString("ascii", 0, 4), "glTF");
  assert.equal(buf.readUInt32LE(8), buf.length);
  const data = JSON.parse(buf.toString("utf8", 20, 20 + buf.readUInt32LE(12)));
  assert.ok(!data.extensionsUsed?.includes("VRMC_vrm"));
  const animationKeys = data.animations.map((a) => a.name).sort();
  assert.deepEqual(animationKeys, motions);
  const meshStats = {};
  for (const node of data.nodes.filter((n) => n.mesh != null)) {
    const mesh = data.meshes[node.mesh],
      skin = data.skins[node.skin];
    assert.equal(skin.joints.length, order);
    const lod = node.name.slice(0, 1);
    assert.ok(["H", "L"].includes(lod));
    let entry = (meshStats[lod] ??= { triangles: 0, meshes: 0 });
    for (const part of mesh.primitives) {
      for (const attr of [
        "POSITION",
        "NORMAL",
        "TEXCOORD_0",
        "JOINTS_0",
        "WEIGHTS_0",
      ])
        assert.ok(attr in part.attributes, attr);
      entry.meshes++;
      entry.triangles += data.accessors[part.indices].count / 3;
    }
    if (node.name.includes("Visage"))
      assert.deepEqual(mesh.extras.targetNames, [
        "Blink",
        "Focus",
        "Breath",
        "Smile",
      ]);
  }
  assert.ok(meshStats.H.triangles > meshStats.L.triangles);
  assert.ok(
    data.images.length && data.images.every((o) => o.bufferView != null),
  );
  assert.ok(data.animations.every((a) => a.channels.length > 0));
  out.push({
    file,
    bytes: buf.length,
    sha256: createHash("sha256").update(buf).digest("hex"),
    animationKeys,
    meshStats,
    joints: order,
    embeddedImages: data.images.length,
    materials: data.materials.length,
  });
}
console.log(out);
writeFileSync("docs/v06/assets.json", JSON.stringify(out, null, 2) + "\n");
