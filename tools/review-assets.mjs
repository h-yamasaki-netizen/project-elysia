import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const dir = process.argv[2] ?? "public/review";
mkdirSync(dir, { recursive: true });
// Encode standalone copies for the published review. Preserve original pixels,
// dimensions and all source PNGs in the documentation tree.
function encode(file, id) {
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-i",
    file,
    "-frames:v",
    "1",
    "-c:v",
    "libwebp",
    "-quality",
    "92",
    dir + "/" + id + ".webp",
  ]);
}
for (const [key, id] of [
  ["01-first", "turn"],
  ["02-face", "eyes"],
  ["03-kit", "kit"],
  ["04-valley", "valley"],
  ["05-08-scenes", "scenes"],
])
  encode("docs/concepts/" + key + ".png", id);
for (const id of [
  "face",
  "front",
  "side",
  "back",
  "three",
  "strike-4",
  "run-1",
  "walk-2",
  "dodge-4",
]) {
  for (const [path, label] of [
    ["baseline", "old"],
    ["current", "new"],
  ])
    encode("docs/quality/" + path + "/" + id + ".png", label + "-" + id);
}
for (const id of [
  "game-face",
  "vista",
  "field",
  "ordinary",
  "battle",
  "cinematic",
  "ultimate",
  "mobile",
]) {
  encode("docs/quality/baseline/" + id + ".png", "old-" + id);
  encode("docs/" + id.replace("game-", "") + ".png", "new-" + id);
}
