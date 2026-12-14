import { readFile, writeFile, readdir } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
const root = "studies/atelier/" + (process.env.STUDY_DIST || "dist") + "/";
const paths = await readdir(root + "assets");
const [js] = paths.filter((p) => p.endsWith(".js")),
  [css] = paths.filter((p) => p.endsWith(".css"));
let [html, code, styles, license] = await Promise.all(
  [
    root + "index.html",
    root + "assets/" + js,
    root + "assets/" + css,
    "node_modules/three/LICENSE",
  ].map((p) => readFile(p, "utf8")),
);
const models = [];
for (const p of paths) {
  if (p === js || p === css) continue;
  const data = await readFile(root + "assets/" + p);
  if (p.endsWith(".glb") || p.endsWith(".gz")) {
    const m = p.match(/^Serena07(?:3-([AB])|1)-(Game|Master)(?:\.glb)?-/);
    assert(m, "Unexpected model " + p);
    const key = (m[1] || "") + m[2];
    models.push(
      '<script type="application/octet-stream" id="model-' +
        key +
        '">' +
        (p.endsWith(".gz") ? data : gzipSync(data, { level: 7 })).toString(
          "base64",
        ) +
        "</script>",
    );
    continue;
  }
  const uri =
    "data:" +
    (p.endsWith(".webp") ? "image/webp" : "image/svg+xml") +
    ";base64," +
    data.toString("base64");
  html = html.replaceAll("./assets/" + p, uri);
  code = code.replaceAll("./" + p, uri).replaceAll(p, uri);
}
assert.equal(models.length, 6);
assert(!code.includes("</script"));
html = html
  .replace(
    /<script type="module" crossorigin src="[^"]+"><\/script>/,
    () =>
      '<script type="module">\n/*\n' + license + "*/\n" + code + "\n</script>",
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="[^"]+">/,
    () => "<style>" + styles + "</style>",
  )
  .replace("</body>", () => models.join("\n") + "</body>");
await writeFile("Serena-v073-AB.html", html);
