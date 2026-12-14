import { gzipSync } from "node:zlib";
import { GLB } from "./glb.mjs";
import fs from "node:fs";
const [variant, lod, suffix = ""] = process.argv.slice(2);
if (
  !["A", "B"].includes(variant) ||
  !["Game", "Master"].includes(lod) ||
  !/^[-_a-z0-9]*$/i.test(suffix)
)
  throw Error("Use A|B Game|Master [suffix]");
const g = new GLB("assets/characters/v071/Serena071-" + lod + ".glb");
const target = "assets/characters/v073";
fs.mkdirSync(target, { recursive: true });
for (const k of [
  "hair" + variant,
  ...(variant === "B" ? ["faceB"] : []),
  "costume",
  "silk",
]) {
  const mod = await import("./" + k + ".mjs");
  await mod[k](g, lod, variant);
}
const dest = target + "/Serena073-" + variant + "-" + lod + suffix + ".glb";
g.save(dest);
if (lod === "Master" && !suffix)
  fs.writeFileSync(dest + ".gz", gzipSync(fs.readFileSync(dest), { level: 9 }));
console.log(dest, fs.statSync(dest).size);
