// Faceted, elongated star ornament
import { writeFileSync } from "node:fs";
let data = [];
for (let s of [-1, 1])
  for (let i = 0; i < 8; i++) {
    data.push(0, 0, s * 0.32);
    for (let j of [i, i + 1]) {
      const a = (j * Math.PI) / 4,
        r = j % 2 ? 0.33 : 1;
      data.push(Math.cos(a) * r, Math.sin(a) * r * 1.55, 0);
    }
  }
const bytes = Buffer.from(new Float32Array(data).buffer);
writeFileSync(
  "public/star.gltf",
  JSON.stringify({
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: data.length / 3,
        type: "VEC3",
        min: [-1, -1.56, -0.33],
        max: [1, 1.56, 0.33],
      },
    ],
    bufferViews: [{ buffer: 0, byteLength: bytes.length }],
    buffers: [
      {
        byteLength: bytes.length,
        uri: "data:application/octet-stream;base64," + bytes.toString("base64"),
      },
    ],
  }),
);
