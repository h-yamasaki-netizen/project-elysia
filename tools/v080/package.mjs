import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { build } from "vite";

const root = "studies/serena080";
const dist = root + "/dist";
await build({ root, base: "./", configFile: false, publicDir: false });
const files = [
  ...[
    "front",
    "angles",
    "trace",
    "craft",
    "orbit",
    "base",
    "expression",
    "hair",
    "tpose",
    "proportion",
    "marks",
    "iterations",
  ].map((k) => k + ".jpg"),
  "turn.mp4",
  "arc.mp4",
  "look.mp4",
];
fs.mkdirSync(dist + "/review", { recursive: true });
for (const file of files)
  fs.copyFileSync("docs/v080/svg/" + file, dist + "/review/" + file);
const hash = (f) =>
  createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const originals = fs
  .readFileSync("docs/v080/SHA256SUMS", "utf8")
  .split("\n")
  .map((s) => s.split(" ")[0]);
let model = false,
  bytes = 0;
const report = {};
for (const file of fs.readdirSync(dist, { recursive: true }).sort()) {
  const f = path.join(dist, file);
  if (!fs.statSync(f).isFile()) continue;
  assert(!originals.includes(hash(f)), "Untransformed kit asset: " + file);
  if (file.endsWith(".glb")) {
    assert.equal(hash(f), hash("assets/characters/v080/svg/Serena080-SVG.glb"));
    model = true;
  }
  assert(!file.endsWith(".blend"));
  report[file] = fs.statSync(f).size;
  bytes += report[file];
}
assert(model);
console.log(
  "Packaged",
  files.length,
  "comparisons and videos.",
  bytes,
  "bytes",
);
