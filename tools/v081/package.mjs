// Build from the repository root, never modify the GLB or kit.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { build } from "vite";
import assert from "node:assert/strict";
const root = "studies/serena081",
  dist = root + "/dist",
  review = dist + "/review";
const art = "assets/characters/";
const digest = (b) => createHash("sha256").update(b).digest("hex");
const hash = (p) => digest(fs.readFileSync(p));
const originals = new Set(
  fs
    .readFileSync("docs/v080/SHA256SUMS", "utf8")
    .split("\n")
    .map((s) => s.split(" ")[0]),
);
const names = [
  "v080/svg/Serena080-SVG",
  "v081/Serena081-Game",
  "v081/Serena081-Master",
];
const models = new Set(names.map((p) => hash(art + p + ".glb")));
const media = [
  ..."front angles profile back body crown base overlay views camera revision depth light expression blink mobile phone poses layers blender"
    .split(" ")
    .map((v) => v + ".jpg"),
  ..."turn full profileTurn look idle zoom".split(" ").map((v) => v + ".mp4"),
];
process.env.VITE_PACKED = "1";
await build({ root, base: "./", configFile: false, publicDir: false });
fs.mkdirSync(review, { recursive: true });
const preview = process.argv.includes("--stills");
for (const file of media) {
  if (preview && file.endsWith(".mp4")) continue;
  const from = "docs/v081/" + file;
  if (file.endsWith(".mp4"))
    assert.equal(
      fs.statSync(from).size,
      JSON.parse(
        fs.readFileSync("docs/v081/motion/" + file.replace(".mp4", ".json")),
      ).bytes,
    );
  fs.copyFileSync(from, review + "/" + file);
}
for (const f of fs
  .readdirSync(dist + "/assets")
  .filter((v) => v.endsWith(".glb"))) {
  const path = dist + "/assets/" + f;
  assert(models.delete(hash(path)));
  fs.writeFileSync(path + ".gz", gzipSync(fs.readFileSync(path), { level: 6 }));
  assert.equal(digest(gunzipSync(fs.readFileSync(path + ".gz"))), hash(path));
  fs.unlinkSync(path); // uncompressed build copy only
}
assert.equal(models.size, 0);
const notices = ["three", "fflate"].map(
  (name) =>
    name + "\n" + fs.readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
);
fs.writeFileSync(dist + "/THIRD_PARTY.txt", notices.join("\n\n"));
const manifest = {};
for (const f of fs.readdirSync(dist, { recursive: true }).sort()) {
  const file = dist + "/" + f;
  if (!fs.statSync(file).isFile()) continue;
  const sha256 = hash(file),
    bytes = fs.statSync(file).size;
  assert(!originals.has(sha256));
  assert(!f.endsWith(".blend"));
  manifest[f] = { sha256, bytes };
}
const bytes = Object.values(manifest).reduce((v, k) => v + k.bytes, 0);
if (!preview)
  fs.writeFileSync(
    "docs/v081/site.json",
    JSON.stringify({ bytes, files: manifest }, null, 2) + "\n",
  );
console.log(
  bytes,
  "bytes incl. 3 GLBs and",
  fs.readdirSync(review).length,
  "media assets",
);
