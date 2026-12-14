// Run after the studies/anime build. All frames use the production bundle.
import { chromium } from "playwright";
import { preview } from "vite";
import { writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const out = "docs/v072";
await mkdir(out, { recursive: true });
const server = await preview({
  root: "studies/anime",
  configFile: false,
  preview: { host: "127.0.0.1", port: 5187 },
});
const errors = [];
const url = server.resolvedUrls.local[0];
const b = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await b.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const put = (name, uri) =>
  writeFile(name, Buffer.from(uri.split(",")[1], "base64"));
try {
  await page.goto(url + "?capture");
  await page.waitForFunction(() => window.study);
  await page.evaluate(() => {
    const source = document.querySelector("#model");
    const sheet = document.createElement("canvas"),
      ctx = sheet.getContext("2d");
    const text = (x, y, str, size, color = "#4b405f", font = "sans-serif") => {
      ctx.font = "500 " + size + "px " + font;
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
    };
    const rect = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    window.board = async ({ label, columns, rows, w, h, jpg = false }) => {
      const gutter = 18,
        top = 105,
        side = 24;
      sheet.width = columns.length * (w + gutter) - gutter + 2 * side;
      sheet.height = top + rows.length * (h + gutter) + 6;
      rect(0, 0, sheet.width, sheet.height, "#f2eff4");
      text(
        side,
        42,
        "SERENA    /    " + label,
        25,
        "#46365f",
        "Georgia, serif",
      );
      const measures = [];
      for (const [j, col] of columns.entries()) {
        const x = side + j * (w + gutter);
        text(x, 87, col.title, 23, j === 0 ? "#71657d" : "#59407d");
        for (const [i, row] of rows.entries()) {
          const y = top + i * (h + gutter);
          rect(x, y, w, h, "#fffcf8");
          const params = {
            version: "Game",
            pose: "stand",
            angle: 0,
            phase: 0,
            view: "face",
            mode: "color",
            ...row,
            ...col.opts,
          };
          const stats = await window.study.draw(params, w, h);
          ctx.drawImage(source, x, y);
          measures.push({ ...params, ...stats });
        }
      }
      return {
        measures,
        uri: sheet.toDataURL(jpg ? "image/jpeg" : "image/png", 0.967),
      };
    };
    window.frame = async (params, caption) => {
      const w = 760,
        h = 800;
      if (sheet.width !== w) {
        sheet.width = w;
        sheet.height = h + 100;
      }
      rect(0, 0, w, h + 100, "#f4f1f6");
      text(31, 43, "SERENA    /    0.7.2", 23, "#483559", "Georgia, serif");
      text(546, 43, caption, 18, "#74588d");
      await window.study.draw(
        { version: "Game", mode: "color", ...params },
        w,
        h,
      );
      ctx.drawImage(source, 0, 70);
      return sheet.toDataURL("image/jpeg", 0.967);
    };
  });
  if (process.argv.includes("--movie")) {
    const dir = await mkdtemp(join(tmpdir(), "serena-"));
    try {
      let n = 0;
      async function scene(count, caption, params) {
        for (let i = 0; i < count; i++) {
          const jpg = await page.evaluate(
            ([p, c]) => window.frame(p, c),
            [params(i / (count - 1)), caption],
          );
          await put(join(dir, String(n++).padStart(4, "0") + ".jpg"), jpg);
        }
        console.log(n, caption);
      }
      const ease = (t) => (1 - Math.cos(t * Math.PI)) * 0.5;
      await scene(60, "01    PORTRAIT", (t) => ({
        view: "face",
        pose: "stand",
        angle: 45 * ease(t),
        phase: t,
        zoom: 0.97,
      }));
      await scene(72, "02    HAIR", (t) => ({
        view: "hair",
        pose: "stand",
        angle: 45 + 150 * ease(t),
        phase: t,
        zoom: 0.93,
      }));
      await scene(42, "03    RUN", (t) => ({
        view: "action",
        pose: "run",
        phase: (t * 2) % 1,
        angle: 35 + 20 * t,
        zoom: 1.13,
      }));
      await scene(30, "04    EVADE", (t) => ({
        view: "action",
        pose: "dodge",
        phase: t,
        angle: 38,
      }));
      await scene(36, "05    STRIKE", (t) => ({
        view: "action",
        pose: "strike",
        phase: t,
        angle: 20,
      }));
      execFileSync("ffmpeg", [
        "-loglevel",
        "error",
        "-y",
        "-framerate",
        "24",
        "-i",
        join(dir, "%04d.jpg"),
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        out + "/serena.mp4",
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  } else {
    const columns = [
      { title: "v0.7.1", opts: { mode: "old" } },
      { title: "v0.7.2", opts: { mode: "color" } },
    ];
    const report = {
      browser: b.version(),
      device: "Playwright, software rendering, fixed samples",
      samples: {},
    };
    const take = async (name, config) => {
      const { measures, uri } = await page.evaluate((o) => window.board(o), {
        columns,
        ...config,
      });
      report.samples[name] = { width: config.w, height: config.h, measures };
      await put(out + "/" + name + ".jpg", uri);
      console.log(name, measures.length);
    };
    await take("face", {
      label: "PORTRAIT  ·  GAME",
      rows: [{ angle: 0 }, { angle: 45 }],
      w: 670,
      h: 644,
      jpg: true,
    });
    await take("hair", {
      label: "HAIR  ·  GAME",
      rows: [
        { angle: 90 },
        { angle: 180, view: "hair" },
        { angle: 0, view: "hair" },
      ],
      w: 584,
      h: 576,
      jpg: true,
    });
    await take("body", {
      label: "COSTUME  ·  GAME",
      rows: [{ view: "body" }, { view: "body", angle: 180 }],
      w: 520,
      h: 916,
      jpg: true,
    });
    await take("masks", {
      label: "LIGHTING  ·  MASTER",
      columns: [
        { title: "Base", opts: { mode: "base" } },
        { title: "Mask", opts: { mode: "shadow" } },
        { title: "Color", opts: { mode: "color" } },
      ],
      rows: [
        { version: "Master", angle: 25, expression: "Smile" },
        { version: "Master", angle: 0, expression: "Resolve", light: 95 },
        { version: "Master", angle: 0, expression: "Blink", light: -65 },
      ],
      w: 438,
      h: 450,
      jpg: true,
    });
    await take("motion", {
      label: "MOTION  ·  GAME",
      columns: [0.15, 0.36, 0.64, 0.88].map((phase) => ({
        title: Math.round(phase * 100) + " %",
        opts: { phase },
      })),
      rows: ["idle", "run", "dodge", "strike"].map((pose) => ({
        pose,
        view: "action",
        angle: 27,
      })),
      w: 376,
      h: 412,
      jpg: true,
    });
    const stats = await page.evaluate(async () => {
      const result = [];
      for (const version of ["Master", "Game"])
        for (const mode of ["old", "color"])
          for (const [view, width, height] of [
            ["action", 480, 480],
            ["face", 590, 610],
          ]) {
            const params = { version, mode, view, angle: 0, pose: "guard" };
            result.push({
              ...params,
              width,
              height,
              ...(await window.study.draw(params, width, height)),
            });
          }
      return result;
    });
    report.comparison = stats;
    for (const version of ["Game", "Master"]) {
      const [a, c] = stats.filter(
        (x) => x.version === version && x.view === "action",
      );
      assert(c.calls <= a.calls && c.triangles <= a.triangles);
    }
    await page.goto(url);
    await page.locator("#loading").waitFor({ state: "hidden" });
    await page.screenshot({ path: out + "/phone.jpg", quality: 95 });
    await page.locator("#ref").tap();
    assert.equal(await page.locator("#sheet option").count(), 6);
    for (let i = 0; i < 6; i++) {
      await page.locator("#sheet").selectOption({ index: i });
      await page.locator("#artwork").evaluate((img) => img.decode());
    }
    await page.locator("#close").tap();
    for (const mode of ["old", "base", "shadow", "color"]) {
      const button = page.locator('[data-mode="' + mode + '"]');
      await button.tap();
      await page.waitForFunction(
        (m) =>
          document.querySelector('[data-mode="' + m + '"]').ariaPressed ===
          "true",
        mode,
      );
    }
    await page.locator('[data-angle="45"]').tap();
    await page.locator("#lines").tap();
    await page.locator("#pose").selectOption("strike");
    await page.locator("#play").tap();
    await page.waitForFunction(
      () => +document.querySelector("#phase").value > 0,
    );
    await page.locator("#play").tap();
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator("#reset").tap();
    await page.waitForFunction(
      () => document.querySelector("#degrees").textContent === "0°",
    );
    await page.setViewportSize({ width: 1240, height: 850 });
    await page.locator('[data-version="Master"]').click();
    await page.locator('[data-view="hair"]').click();
    await page.waitForFunction(() =>
      document.querySelector("#info").textContent.startsWith("50 "),
    );
    await page.screenshot({ path: out + "/desktop.jpg", quality: 95 });
    await writeFile(
      out + "/metrics.json",
      JSON.stringify(report, null, 2) + "\n",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await server.close();
}
