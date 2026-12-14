import { build } from "vite";
import { copyFileSync, existsSync } from "node:fs";
import { resolve, basename } from "node:path";
const root = resolve("studies/face");
const dest = resolve(root, "dist");
await build({
  root,
  base: "./",
  configFile: false,
  publicDir: false,
  build: { outDir: dest, emptyOutDir: true, chunkSizeWarningLimit: 800 },
});
for (const file of [
  "public/THIRD_PARTY_NOTICES.txt",
  ...["01_face_turnaround", "02_head_base", "04_facial_details"].map(
    (k) => "docs/references/serena/" + k + ".webp",
  ),
  ...["blend", "glb"].flatMap((k) =>
    ["v061/SerenaHead", "v062/Serena-A", "v062/Serena-B"].map(
      (name) => "assets/characters/" + name + "." + k,
    ),
  ),
  ...[
    "comparison",
    "overlay",
    "detail",
    "clay",
    "expression",
    "cycles",
    "lighting",
    "angle",
  ].map((name) => "docs/v062/" + name + ".png"),
]) {
  if (!file.endsWith(".png") || existsSync(file))
    copyFileSync(file, resolve(dest, basename(file)));
}
