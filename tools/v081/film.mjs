// Deterministic offline sampling of the same viewer and same camera functions.
// No image warps, interpolated video frames or substitution of concept sheets.
import { browser } from "../v080/browser.mjs";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const fps = 24,
  out = process.env.FILMS || "docs/v081";
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clips = {
  turn: [7, 960, 960, (t) => ({ yaw: t * 360 })],
  full: [7, 756, 1260, (t) => ({ zoom: 0.2, yaw: t * 360 })],
  profileTurn: [5, 960, 960, (t) => ({ yaw: 90 * smooth((t - 0.05) / 0.88) })],
  look: [6, 960, 960, (t) => ({ motion: "look", time: t * 6 })],
  idle: [
    6,
    756,
    1260,
    (t) => ({ pose: "idle", yaw: 13, zoom: 0.2, time: t * 6 }),
  ],
  zoom: [
    6,
    756,
    1260,
    (t) => ({
      zoom:
        1.8 *
        Math.pow(
          0.2 / 1.8,
          smooth((t - 0.05) / 0.4) - smooth((t - 0.59) / 0.38),
        ),
    }),
  ],
};
const b = await browser(),
  errors = [];
mkdirSync(out, { recursive: true });
mkdirSync(out + "/motion", { recursive: true });
const modes = process.argv.slice(2);
try {
  const page = await b.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    (process.env.SERENA_VIEWER || "http://127.0.0.1:5191/") + "?capture",
  );
  await page.waitForFunction(() => !!window.render081);
  for (const key of modes.length ? modes : Object.keys(clips)) {
    const [duration, w, h, sample] = clips[key],
      total = duration * fps;
    const path = out + "/" + key + ".mp4";
    const enc = spawn(
      "ffmpeg",
      [
        "-nostdin",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        String(fps),
        "-vcodec",
        "mjpeg",
        "-i",
        "-",
        "-threads",
        "2",
        "-pix_fmt",
        "yuv420p",
        "-c:v",
        "libx264",
        "-crf",
        "15",
        "-movflags",
        "+faststart",
        path,
      ],
      { stdio: ["pipe", "ignore", "inherit"] },
    );
    const end = once(enc, "exit"),
      hash = createHash("sha256"),
      start = Date.now();
    try {
      for (let i = 0; i < total; i++) {
        const s = { ...sample(i / total), width: w, height: h };
        const data = await page.evaluate(async (o) => {
          await window.render081(o);
          return document
            .getElementById("model")
            .toDataURL("image/jpeg", 0.987)
            .split(",")[1];
        }, s);
        assert.deepEqual(errors, []);
        const buf = Buffer.from(data, "base64");
        hash.update(buf);
        if (!enc.stdin.write(buf)) await once(enc.stdin, "drain");
        if (i % 24 === 0)
          console.log(key, i, total, (Date.now() - start) / 1000);
      }
    } finally {
      enc.stdin.end();
    }
    assert.equal((await end)[0], 0);
    const probe = JSON.parse(
      execFileSync("ffprobe", [
        "-v",
        "error",
        "-count_frames",
        "-show_entries",
        "stream=codec_name,width,height,nb_read_frames,duration,avg_frame_rate",
        "-of",
        "json",
        path,
      ]),
    ).streams[0];
    assert.deepEqual(
      [+probe.nb_read_frames, probe.width, probe.height],
      [total, w, h],
    );
    const data = {
      ...probe,
      bytes: statSync(path).size,
      sourceSHA256: hash.digest("hex"),
    };
    writeFileSync(
      out + "/motion/" + key + ".json",
      JSON.stringify(data, null, 2) + "\n",
    );
  }
} finally {
  await b.close();
}
