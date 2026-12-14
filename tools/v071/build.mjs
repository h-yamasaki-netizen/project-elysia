import { build } from "vite";
import { resolve, basename } from "node:path";
import { copyFileSync, existsSync, readdirSync } from "node:fs";
const root = resolve("studies/fit");
if (process.env.TRIAL) process.env.VITE_TRIAL = "yes";
await build({
  root,
  base: "./",
  publicDir: false,
  configFile: false,
  build: { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
for (const file of [
  "assets/characters/v071/Serena071-Game.glb",
  "assets/characters/v071/Serena071-Master.glb",
  "assets/characters/v07/Serena07-Master.glb",
  "public/THIRD_PARTY_NOTICES.txt",
  "assets/characters/v071/Serena071-Game.blend",
  "assets/characters/v071/Serena071-Master.blend",
  "assets/characters/v07/Serena07-Master.blend",
  ...readdirSync("docs/references/serena")
    .filter((f) => f.endsWith(".webp"))
    .map((f) => "docs/references/serena/" + f),
  ..."turn portrait mount neck arms hands motion lod passes"
    .split(" ")
    .map((f) => "docs/v071/" + f + ".png"),
]) {
  if (existsSync(file) || !process.env.DRAFT)
    copyFileSync(file, root + "/dist/" + basename(file));
}
if (process.env.TRIAL)
  for (const n of [5, 10])
    copyFileSync(
      (process.env.TRIAL_PATH || "/tmp/b71") + "/" + n + "/Serena071-Game.glb",
      root + "/dist/Test" + n + ".glb",
    );
