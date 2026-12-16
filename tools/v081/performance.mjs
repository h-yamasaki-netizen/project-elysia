import { browser } from "../v080/browser.mjs";
import { writeFileSync } from "node:fs";
const b = await browser();
try {
  const p = await b.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(
    (process.env.SERENA_VIEWER || "http://127.0.0.1:5191/") + "?capture",
  );
  await p.waitForFunction(() => !!window.render081);
  const report = await p.evaluate(async () => {
    const gl = document.querySelector("#model").getContext("webgl2"),
      dev = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = dev
      ? gl.getParameter(dev.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    const pixel = new Uint8Array(4),
      results = [];
    // Synchronous readback is intentional. Include program and texture creation
    // only in cold start, keep medians separate from input or screen latency.
    async function sample(options) {
      const begin = performance.now();
      const info = await window.render081(options);
      const sent = performance.now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return { elapsed: performance.now() - begin, cpu: sent - begin, info };
    }
    const round = (n) => Math.round(n * 10) / 10;
    for (const [version, quality, w, h] of [
      ["old", "high", 768, 768],
      ["new", "high", 768, 768],
      ["new", "mobile", 768, 768],
      ["new", "mobile", 496, 532],
    ]) {
      const options = { version, quality, width: w, height: h };
      const first = await sample(options);
      for (const extra of [
        {},
        { outline: false, shade: false },
        { zoom: 0.2 },
      ]) {
        const opts = { ...options, ...extra };
        const { info } = await sample(opts);
        const a = [],
          b = [];
        for (let i = 0; i < 12; i++) {
          const { elapsed, cpu } = await sample({ ...opts, yaw: i * 15 });
          a.push(elapsed);
          b.push(cpu);
        }
        a.sort((x, y) => x - y);
        b.sort((x, y) => x - y);
        results.push({
          ...opts,
          calls: info.calls,
          triangles: info.triangles,
          programsResident: info.programs,
          firstFrameMS: round(first.elapsed),
          n: a.length,
          medianMS: round((a[5] + a[6]) / 2),
          p95MS: round(a[11]),
          submissionMedianMS: round((b[5] + b[6]) / 2),
        });
      }
    }
    return {
      renderer,
      browser: navigator.userAgent,
      method:
        "Fixed yaw 0 to 165, 15-degree step after warm-up; Javascript submission plus 1px synchronous readback. Not device FPS or input latency.",
      results,
    };
  });
  if (errors.length) throw Error(errors.join("\n"));
  writeFileSync(
    "docs/v081/performance.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(
    report.renderer,
    report.results.map((v) => v.medianMS),
  );
} finally {
  await b.close();
}
