// Run after the normal build. Package the same compiled module for file:// review.
import { readFile, writeFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
const dist = "studies/anime/dist/";
const paths = await readdir(dist + "assets");
const data = await Promise.all(
  paths.map((p) => readFile(dist + "assets/" + p)),
);
let html = await readFile(dist + "index.html", "utf8");
const [js] = paths.filter((p) => p.endsWith(".js"));
const [css] = paths.filter((p) => p.endsWith(".css"));
let code = data[paths.indexOf(js)].toString();
const styles = data[paths.indexOf(css)].toString();
const license = await readFile("node_modules/three/LICENSE", "utf8");
for (const [i, p] of paths.entries()) {
  if (p === js || p === css) continue;
  const mime = p.endsWith(".webp")
    ? "image/webp"
    : p.endsWith(".svg")
      ? "image/svg+xml"
      : "model/gltf-binary";
  const uri = "data:" + mime + ";base64," + data[i].toString("base64");
  html = html.replaceAll("./assets/" + p, uri);
  code = code.replaceAll("./" + p, uri).replaceAll(p, uri);
  assert(!code.includes(p), "Unresolved asset " + p);
}
assert(!code.includes("</script"));
html = html.replace(
  /<script type="module" crossorigin src="[^"]+"><\/script>/,
  () =>
    '<script type="module">\n/*\n' + license + "*/\n" + code + "\n</script>",
);
html = html.replace(
  /<link rel="stylesheet" crossorigin href="[^"]+">/,
  () => "<style>" + styles + "</style>",
);
assert(html.includes("data:model/gltf-binary;base64,"));
await writeFile("Serena-v072.html", html);
