// Build a local, file:// friendly copy of the same Vite output. Only data that
// ES modules or GLTFLoader would need to fetch has to be embedded as blobs.
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  copyFileSync,
} from "node:fs";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
const root = resolve("studies/fit/dist");
const out = resolve("studies/fit/dist/../portable");
const files = readdirSync(join(root, "assets"));
const js = files.filter((f) => f.endsWith(".js"));
const entry = js.find((f) => f.startsWith("index-"));
const source = (file) => readFileSync(join(root, "assets", file), "utf8");
const modules = Object.fromEntries(js.map((f) => [f, source(f)]));
assert.ok(entry && modules[entry].includes("./Serena071-Master.glb"));
const assets = {};
for (const name of [
  "Serena071-Master.glb",
  "Serena071-Game.glb",
  "Serena07-Master.glb",
]) {
  assert.ok(modules[entry].includes("./" + name));
  assets["./" + name] = readFileSync(join(root, name)).toString("base64");
}
assert.equal(Object.keys(assets).length, 3);
mkdirSync(join(out, "assets"), { recursive: true });
for (const file of files.filter((f) => /\.(svg|css)$/.test(f)))
  copyFileSync(join(root, "assets", file), join(out, "assets", file));
for (const f of readdirSync(root).filter((f) =>
  /\.(glb|blend|png|webp|txt)$/.test(f),
))
  copyFileSync(join(root, f), join(out, f));

// The dependency graph of this build is acyclic. File URLs cannot be used
// as module specifiers by most browsers without a local HTTP server.
async function launch({ entry, assets, modules }) {
  const addresses = new Map();
  for (const [name, encoded] of Object.entries(assets)) {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    addresses.set(
      name,
      URL.createObjectURL(
        new Blob([bytes], { type: "application/octet-stream" }),
      ),
    );
  }
  const active = new Set();
  function link(name) {
    if (addresses.has(name)) return addresses.get(name);
    if (active.has(name)) throw Error("Circular import " + name);
    active.add(name);
    let src = modules[name];
    for (const dep of Object.keys(modules)) {
      if (src.includes("./" + dep)) src = src.replaceAll("./" + dep, link(dep));
    }
    for (const file of Object.keys(assets))
      src = src.replaceAll(file, addresses.get(file));
    active.delete(name);
    const url = URL.createObjectURL(
      new Blob([src], { type: "text/javascript" }),
    );
    addresses.set(name, url);
    return url;
  }
  await import(link(entry));
  function downloads() {
    const selected = document.querySelector(
      '[data-version][aria-pressed="true"]',
    )?.dataset.version;
    if (!selected) return;
    const path =
      selected === "Before" ? "./Serena07-Master" : "./Serena071-" + selected;
    document.getElementById("blend").href = path + ".blend";
    document.getElementById("save").href = path + ".glb";
  }
  new MutationObserver(downloads).observe(document.getElementById("modeltag"), {
    childList: true,
  });
  downloads();
}
const contents = JSON.stringify({ entry, assets, modules }).replaceAll(
  "<",
  "\\u003c",
);
const html = readFileSync(join(root, "index.html"), "utf8")
  .replace('rel="stylesheet" crossorigin', 'rel="stylesheet"')
  .replace(/<link rel="modulepreload"[^>]+>/g, "")
  .replace(
    /<script type="module" crossorigin src="[^"]+"><\/script>/,
    () =>
      '<script type="module">(' +
      launch.toString() +
      ")(" +
      contents +
      ")</script>",
  );
assert.ok(html.length > 20000000);
writeFileSync(join(out, "index.html"), html);
console.log(out);
