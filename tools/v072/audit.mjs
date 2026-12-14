// Run from the repo root with Node.js 24. Reads only the two v0.7.1 GLBs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const unique = (values) => [...new Set(values)].sort((a, b) => a - b);

async function audit(lod) {
  const file = `assets/characters/v071/Serena071-${lod}.glb`;
  const glb = await readFile(file);
  const u32 = (offset) => glb.readUInt32LE(offset);
  assert(
    glb.toString("ascii", 0, 4) === "glTF" &&
      u32(4) === 2 &&
      u32(8) === glb.length,
  );
  const end = 20 + u32(12);
  assert(u32(16) === 0x4e4f534a && u32(end + 4) === 0x004e4942);
  const g = JSON.parse(glb.toString("utf8", 20, end));
  const bin = glb.subarray(end + 8);
  assert.equal(bin.length, u32(end));
  function view(id) {
    const v = g.bufferViews[id],
      start = v.byteOffset ?? 0;
    assert(v.buffer === 0 && start + v.byteLength <= bin.length);
    return bin.subarray(start, start + v.byteLength);
  }
  // Both exports use tightly packed float UVs and unsigned short indices.
  function array(id, Type, size, code) {
    const a = g.accessors[id],
      data = view(a.bufferView);
    const stride = Type.BYTES_PER_ELEMENT * size,
      start = a.byteOffset ?? 0;
    assert(!a.sparse && !a.normalized && a.componentType === code);
    assert.equal(a.type, size === 1 ? "SCALAR" : "VEC2");
    assert.equal(g.bufferViews[a.bufferView].byteStride ?? stride, stride);
    assert(start + a.count * stride <= data.length);
    return new Type(data.buffer, data.byteOffset + start, a.count * size);
  }
  let rgbaBytes = 0,
    mipExtraBytes = 0;
  const images = g.images.map((image) => {
    const png = view(image.bufferView);
    assert(
      image.mimeType === "image/png" &&
        png.toString("ascii", 12, 16) === "IHDR",
    );
    let w = png.readUInt32BE(16),
      h = png.readUInt32BE(20);
    const size = [w, h];
    rgbaBytes += w * h * 4;
    while (w > 1 || h > 1) {
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      mipExtraBytes += w * h * 4;
    }
    return { name: image.name, size, sha256: sha(png) };
  });
  const atlas = { triangles: 0, crossTile: 0, meshes: {} };
  const primitives = g.meshes.flatMap((m) => m.primitives);
  let triangles = 0;
  for (const mesh of g.meshes) {
    for (const p of mesh.primitives) {
      const count = g.accessors[p.indices].count;
      assert((p.mode ?? 4) === 4 && count % 3 === 0);
      triangles += count / 3;
      if (g.materials[p.material].name !== "Serena071 • Woven silks") continue;
      const uv = array(p.attributes.TEXCOORD_0, Float32Array, 2, 5126);
      const indices = array(p.indices, Uint16Array, 1, 5123);
      const tile = Uint8Array.from({ length: uv.length / 2 }, (_, i) => {
        const x = Math.floor(8 * uv[i * 2]),
          y = 3 - Math.floor(4 * uv[i * 2 + 1]);
        assert(x >= 0 && x < 8 && y >= 0 && y < 4);
        return x + 8 * y;
      });
      assert(!atlas.meshes[mesh.name]); // One atlas primitive per mesh in v0.7.1.
      const row = {
        triangles: count / 3,
        crossTile: 0,
        tiles: unique(tile),
        combinations: {},
      };
      for (let i = 0; i < indices.length; i += 3) {
        const a = tile[indices[i]],
          b = tile[indices[i + 1]],
          c = tile[indices[i + 2]];
        assert(a !== undefined && b !== undefined && c !== undefined);
        if (a === b && b === c) continue;
        const key = unique([a, b, c]).join("/");
        row.combinations[key] = (row.combinations[key] ?? 0) + 1;
        row.crossTile++;
      }
      atlas.meshes[mesh.name] = row;
      atlas.triangles += row.triangles;
      atlas.crossTile += row.crossTile;
    }
  }
  assert(atlas.triangles > 0);
  atlas.tiles = unique(Object.values(atlas.meshes).flatMap((m) => m.tiles));
  return {
    file,
    sha256: sha(glb),
    bytes: glb.length,
    meshes: g.meshes.length,
    primitives: primitives.length,
    triangles,
    materials: g.materials.map((m) => m.name),
    joints: g.skins[0].joints.length,
    animations: g.animations.map((a) => a.name),
    morphs: [
      ...new Set(g.meshes.flatMap((m) => m.extras?.targetNames ?? [])),
    ].sort(),
    morphNormals: primitives.some((p) =>
      p.targets?.some((t) => t.NORMAL !== undefined),
    ),
    images,
    rgbaBytes,
    mipExtraBytes,
    rgbaWithMipsBytes: rgbaBytes + mipExtraBytes,
    atlas,
  };
}

const [Master, Game] = await Promise.all(["Master", "Game"].map(audit));
const report = {
  scope:
    "GLB内の全プリミティブを各1回集計。実行時の非表示・輪郭パス・描画回数は含まない。",
  atlasRule:
    "Woven silksのUV0を左下から8列×4行に区分。crossTileは3頂点のタイル番号が揃わない三角形数。全画素のにじみや重なりは未判定。",
  textureRule:
    "各PNGをRGBA8で1回展開し、1×1までの全ミップを別途加算した理論値。形状・モーフ・骨・描画先・ドライバ・CPU側の複製は除外。",
  Master,
  Game,
};
await mkdir("docs/v072", { recursive: true });
const json = JSON.stringify(report, null, 2).replace(/\[[^\[\]{}]*\]/g, (a) =>
  JSON.stringify(JSON.parse(a)),
);
await writeFile("docs/v072/atlas.json", json + "\n");
for (const { file, triangles, atlas } of [Master, Game])
  console.log(file, {
    triangles,
    atlasTriangles: atlas.triangles,
    crossTile: atlas.crossTile,
  });
