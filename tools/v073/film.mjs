// Render two real GLBs on a single timeline. No post-hoc camera or colour retouch.
import { preview } from "vite";
import { chromium } from "playwright";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const out = "docs/v073";
await mkdir(out, { recursive: true });
const temp = await mkdtemp(join(tmpdir(), "atelierfilm-"));
const server = await preview({
  configFile: false,
  root: "studies/atelier",
  preview: { host: "127.0.0.1", port: 5310 },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(server.resolvedUrls.local[0] + "?capture");
  await page.waitForFunction(() => window.study);
  await page.evaluate(() => {
    const frame = document.createElement("canvas"),
      c = frame.getContext("2d"),
      source = document.querySelector("#model");
    frame.width = 1080;
    frame.height = 928;
    const fill = (color, x, y, w, h) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const txt = (str, x, y, font, color) => {
      c.fillStyle = color;
      c.font = font;
      c.fillText(str, x, y);
    };
    window.pair = async ({ params, caption, progress }) => {
      fill("#f6f3ef", 0, 0, 1080, 928);
      txt("SERENA", 31, 50, "34px Georgia, serif", "#362854");
      txt("07.3    /    " + caption, 211, 48, "500 21px sans-serif", "#775e85");
      for (const [j, variant] of ["A", "B"].entries()) {
        const x = 18 + j * 532;
        const bg = c.createRadialGradient(x + 249, 475, 35, x + 249, 495, 488);
        bg.addColorStop(0, "#fffefb");
        bg.addColorStop(1, "#e9e6ef");
        fill(bg, x, 80, 512, 765);
        await window.study.draw(
          { ...params, variant, version: "Game", mode: "color" },
          640,
          956,
        );
        c.drawImage(source, x, 80, 512, 765);
        txt(variant, x + 12, 896, "32px Georgia, serif", "#3c2d5b");
        txt(
          j === 0 ? "現行の顔と調整した髪" : "顔と髪を再造形",
          x + 64,
          893,
          "500 22px 'Noto Sans CJK JP', sans-serif",
          "#5b4d6e",
        );
      }
      fill("#ccb685", 0, 922, 1080 * progress, 6);
      return frame.toDataURL("image/jpeg", 0.975);
    };
  });
  const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
  const bump = (t, m, w) => Math.exp(-Math.pow((t - m) / w, 2));
  let i = 0;
  const clips = [
    [
      84,
      "PORTRAIT",
      (t) => ({
        pose: "stand",
        view: "face",
        angle: -32 + 76 * ease(t),
        phase: t,
        zoom: 0.98,
        morphs: {
          Blink: bump(t, 0.253, 0.023),
          Smile: 0.73 * bump(t, 0.47, 0.13),
        },
      }),
    ],
    [
      120,
      "TURNAROUND",
      (t) => ({
        pose: "stand",
        view: "hair",
        angle: 44 + 316 * ease(t),
        phase: (1.6 * t) % 1,
        zoom: 0.96,
      }),
    ],
    [
      48,
      "FULL LOOK",
      (t) => ({
        pose: "stand",
        view: "body",
        angle: -19 + 44 * ease(t),
        phase: t,
      }),
    ],
    [
      48,
      "RUN",
      (t) => ({
        pose: "run",
        view: "action",
        angle: 26 + 30 * t,
        phase: (2 * t) % 1,
        zoom: 1.32,
      }),
    ],
    [
      36,
      "DODGE",
      (t) => ({
        pose: "dodge",
        view: "action",
        angle: 32,
        phase: t,
        zoom: 1.24,
      }),
    ],
    [
      48,
      "FIRST STRIKE",
      (t) => ({
        pose: "strike",
        view: "action",
        angle: 25,
        phase: t,
        zoom: 1.19,
      }),
    ],
  ];
  const length = clips.reduce((n, c) => n + c[0], 0);
  for (const [count, caption, pose] of clips) {
    for (let k = 0; k < count; k++) {
      const uri = await page.evaluate((o) => window.pair(o), {
        params: pose(k / (count - 1)),
        caption,
        progress: (i + 1) / length,
      });
      await writeFile(
        join(temp, String(i++).padStart(4, "0") + ".jpg"),
        Buffer.from(uri.split(",")[1], "base64"),
      );
      assert.deepEqual(errors, []);
    }
    console.log(i, caption);
  }
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-framerate",
    "24",
    "-i",
    join(temp, "%04d.jpg"),
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "17",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    out + "/Serena-AB.mp4",
  ]);
} finally {
  await browser.close();
  await server.close();
  await rm(temp, { recursive: true, force: true });
}
