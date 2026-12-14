import { build } from "vite";
import { resolve, basename } from "node:path";
import { copyFileSync, existsSync, readdirSync } from "node:fs";
const root = resolve("studies/body");
await build({
  root,
  base: "./",
  publicDir: false,
  configFile: false,
  build: { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
for (const file of [
  "assets/characters/v07/Serena07-Game.glb",
  "assets/characters/v07/Serena07-Master.glb",
  "assets/characters/Serena06.glb",
  "public/THIRD_PARTY_NOTICES.txt",
  "assets/characters/v07/Serena07-Game.blend",
  "assets/characters/v07/Serena07-Master.blend",
  "assets/characters/Serena06.blend",
  ...readdirSync("docs/references/serena")
    .filter((f) => f.endsWith(".webp"))
    .map((f) => "docs/references/serena/" + f),
  ..."turn portrait tailoring overlay motion lod passes"
    .split(" ")
    .map((f) => "docs/v07/" + f + ".png"),
]) {
  if (existsSync(file) || !process.env.DRAFT)
    copyFileSync(file, root + "/dist/" + basename(file));
}
