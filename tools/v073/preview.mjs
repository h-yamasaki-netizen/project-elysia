import { chromium } from "playwright";
import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
const [variant, lod, suffix, ...shots] = process.argv.slice(2);
const dir = "assets/characters/v073/";
const glb =
  variant === "Old"
    ? "assets/characters/v071/Serena071-" + lod + ".glb"
    : dir +
      "Serena073-" +
      variant +
      "-" +
      lod +
      (suffix === "-" ? "" : suffix) +
      ".glb";
const data = await readFile(glb);
const res = await build({
  configFile: false,
  logLevel: "error",
  build: {
    write: false,
    minify: false,
    rolldownOptions: {
      input: "studies/atelier/main.js",
      output: { codeSplitting: false },
    },
  },
  plugins: [
    {
      name: "only-model",
      enforce: "pre",
      transform(c, id) {
        if (!id.endsWith("studies/atelier/main.js")) return;
        return c.replace(
          /const view\s*=[\s\S]*?const canvas =/,
          'const view=null;files["' +
            (variant === "Old" ? "" : variant) +
            lod +
            '"]="/test.glb";const canvas =',
        );
      },
    },
  ],
});
const code = res.output.find((x) => x.isEntry).code;
const server = createServer((req, resp) => {
  const glb = req.url === "/test.glb",
    js = req.url === "/app.js";
  resp.setHeader(
    "Content-Type",
    glb ? "model/gltf-binary" : js ? "text/javascript" : "text/html",
  );
  resp.end(
    glb
      ? data
      : js
        ? code
        : '<canvas id="model"></canvas><script type="module" src="/app.js"></script>',
  );
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const b = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await b.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 2600));
  });
  await page.goto("http://127.0.0.1:" + server.address().port + "/?capture");
  await page.waitForFunction(() => window.study, null, { timeout: 8000 });
  for (const arg of shots) {
    const [
      name,
      angle,
      view = "face",
      w,
      h,
      pose = "stand",
      phase,
      expression = "Neutral",
      mode = "color",
      hair = "true",
      zoom = 1,
    ] = arg.split(",");
    const params = {
      variant,
      version: lod,
      angle: Number(angle) || 0,
      view,
      pose,
      phase: Number(phase) || 0,
      expression,
      mode,
      hair: hair !== "false",
      zoom: +zoom,
    };
    const result = await page.evaluate((c) => window.study.capture(c), {
      params,
      width: +w || 520,
      height: +h || 540,
    });
    await writeFile(
      name + ".png",
      Buffer.from(result.url.split(",")[1], "base64"),
    );
    console.log(name, result.stats);
  }
} finally {
  await b.close();
  server.close();
}
