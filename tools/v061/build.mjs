// Build just the review surface. No game routes or model switches are added to the RPG.
import { build } from "vite";
import { mkdirSync, copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
const app = resolve("studies/head");
const dest = resolve(app, "dist");
const sources = {
  previous: "7895cddac31179658de00c812bf29c814eeca08a",
  current: "81f9dfe7eb5edeaffde5f2b9e6acdb70e3c43337",
};
const alias = {};
for (const [name, revision] of Object.entries(sources)) {
  const dir = resolve(app, ".snapshots", name);
  mkdirSync(dir, { recursive: true });
  const common = [
    "src/hero.ts",
    "src/actorContext.ts",
    "src/combat.ts",
    "assets/animations",
  ];
  const files =
    name === "current"
      ? ["assets/characters/Serena06.glb"]
      : [
          "assets/characters/Serena.vrm",
          "assets/characters/locks.ts",
          "assets/characters/sculpt.ts",
          "assets/textures/astral.ts",
          "assets/weapons/regalia.ts",
        ];
  execFileSync("tar", ["-x", "-C", dir], {
    input: execFileSync(
      "git",
      ["archive", revision, "--", ...common, ...files],
      { maxBuffer: 12000000 },
    ),
  });
  alias["@" + name] = dir;
}
await build({
  root: app,
  base: "./",
  configFile: false,
  publicDir: false,
  resolve: { alias },
  build: { outDir: dest, emptyOutDir: true, chunkSizeWarningLimit: 1250 },
});
for (const [src, file] of [
  ["public/THIRD_PARTY_NOTICES.txt", "THIRD_PARTY_NOTICES.txt"],
  ["assets/characters/v061/SerenaHead.glb", "SerenaHead.glb"],
  ["assets/characters/v061/SerenaHead.blend", "SerenaHead.blend"],
  ["docs/v061/comparison.jpg", "comparison.jpg"],
  ["docs/v061/overlay.jpg", "overlay.jpg"],
  ...["blender", "detail", "expression", "topology", "passes"].map((k) => [
    "docs/v061/" + k + ".jpg",
    k + ".jpg",
  ]),
])
  if (existsSync(src)) copyFileSync(src, resolve(dest, file));
