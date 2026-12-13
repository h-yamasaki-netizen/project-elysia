// node tools/prepare.mjs <VRM1_Constraint_Twist_Sample.vrm>
import fs from "node:fs";
import { createHash } from "node:crypto";
const src = fs.readFileSync(process.argv[2]);
if (
  createHash("sha256").update(src).digest("hex") !==
  "12c2b97e95e700783a6a550dc0eee2d7880aeedccef9ae67bc4c5a2f0f2631a2"
)
  throw Error("Unexpected VRM source");
const size = src.readUInt32LE(12),
  glb = JSON.parse(src.subarray(20, 20 + size)),
  data = src.subarray(28 + size);
const meta = glb.extensions.VRMC_vrm.meta;
if (
  !meta.allowRedistribution ||
  meta.modification !== "allowModificationRedistribution"
)
  throw Error("Check permissions");
delete meta.thumbnailImage;
meta.name = "Elysia • Serena base (modified pixiv sample)";
for (const mat of glb.materials) delete mat.normalTexture;
const unused = [1, 18].map((i) => glb.images[i].bufferView);
// Keep indices stable, alias the unused image entries before dropping their bytes.
for (const i of [1, 18]) glb.images[i] = glb.images[0];
const binary = [];
let length = 0;
for (const [i, v] of glb.bufferViews.entries()) {
  const start = v.byteOffset || 0;
  if (unused.includes(i)) {
    v.byteOffset = 0;
    v.byteLength = 4;
    continue;
  }
  const chunk = data.subarray(start, start + v.byteLength),
    pad = (4 - (chunk.length % 4)) % 4;
  v.byteOffset = length;
  binary.push(chunk, Buffer.alloc(pad));
  length += chunk.length + pad;
}
glb.buffers[0].byteLength = length;
const json = Buffer.from(JSON.stringify(glb)),
  header = Buffer.from(src.subarray(0, 20)),
  padding = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
header.writeUInt32LE(json.length + padding.length, 12);
header.writeUInt32LE(28 + json.length + padding.length + length, 8);
const binHeader = Buffer.from(src.subarray(20 + size, 28 + size));
binHeader.writeUInt32LE(length);
fs.writeFileSync(
  "assets/characters/Serena.vrm",
  Buffer.concat([header, json, padding, binHeader, ...binary]),
);
