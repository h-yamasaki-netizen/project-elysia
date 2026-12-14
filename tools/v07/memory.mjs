// Observe actual WebGL 2 allocations for a single model on a fresh page.
// The count excludes programs, framebuffer, driver padding and browser-owned resources.
import { browser } from "../../check.mjs";
import { preview } from "vite";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const root = resolve("studies/body");
const server = await preview({
  root,
  configFile: false,
  preview: { host: "127.0.0.1", port: 4180, strictPort: true },
});
const results = {};
try {
  for (const [id, version, legacyLow] of [
    ["Low", "Legacy", true],
    ["High", "Legacy", false],
    ["Game", "Game", false],
    ["Master", "Master", false],
  ]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(150000);
    await page.addInitScript(() => {
      const p = WebGL2RenderingContext.prototype;
      const report = {
        buffers: 0,
        storage: [],
        skipped: [],
        mipped: 0,
        morph: 0,
        skeleton: 0,
      };
      window.alloc = report;
      const buffer = p.bufferData;
      p.bufferData = function (...args) {
        if (report.record)
          report.buffers +=
            typeof args[1] === "number" ? args[1] : args[1].byteLength;
        return buffer.apply(this, args);
      };
      for (const k of ["texStorage2D", "texStorage3D"]) {
        const orig = p[k];
        p[k] = function (target, count, format, w, h, depth = 1) {
          if (report.record) {
            const pixel =
              format === this.RGBA32F
                ? 16
                : format === this.SRGB8_ALPHA8 || format === this.RGBA8
                  ? 4
                  : 0;
            if (!pixel) report.skipped.push(format);
            let bytes = 0;
            for (let i = 0; i < count; i++)
              bytes +=
                Math.max(1, w >> i) * Math.max(1, h >> i) * depth * pixel;
            report.storage.push({ format, w, h, depth, count, bytes });
            report[
              k === "texStorage3D"
                ? "morph"
                : pixel === 16
                  ? "skeleton"
                  : "mipped"
            ] += bytes;
          }
          return orig.apply(this, arguments);
        };
      }
    });
    await page.goto("http://127.0.0.1:4180/?capture");
    await page.waitForFunction(() => window.study);
    const record = await page.evaluate(
      async (params) => {
        window.alloc.record = true;
        const result = await window.study.capture({
          width: 320,
          height: 320,
          params,
        });
        window.alloc.record = false;
        const { buffers, mipped, morph, skeleton } = window.alloc;
        return {
          ...window.alloc,
          total: buffers + mipped + morph + skeleton,
          stats: result.stats,
        };
      },
      { version, legacyLow, swords: true, pose: "T" },
    );
    assert.ok(record.stats.calls > 0 && record.buffers > 0);
    assert.deepEqual(record.skipped, []);
    results[id] = record;
    console.log(
      id,
      record.stats.calls,
      record.total,
      record.morph,
      record.mipped,
      record.buffers,
    );
    await page.close();
  }
  writeFileSync(
    "docs/v07/memory.json",
    JSON.stringify(results, null, 2) + "\n",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
