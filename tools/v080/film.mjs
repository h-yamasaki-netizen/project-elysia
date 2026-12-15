// Usage: with the viewer running, node tools/v080/film.mjs [check|turn|arc|look].
// Optional SERENA_VIEWER=http://127.0.0.1:4173/ for a local production build.
// Never use RAF throughput for playback timing; the study clock is sampled at 30 Hz.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { browser as launch } from "./browser.mjs";

const url = new URL(
  process.env.SERENA_VIEWER || "http://127.0.0.1:5173/studies/serena080/",
);
url.searchParams.set("capture", "");
const out = process.env.SERENA_FILMS || "docs/v080/svg";
const modes =
  process.argv.length > 2
    ? process.argv.slice(2)
    : ["check", "turn", "arc", "look"];
const fps = 30,
  size = 900;
mkdirSync(out, { recursive: true });
const json = (name, stats) =>
  writeFileSync(
    out + "/" + name + ".json",
    JSON.stringify(stats, null, 2) + "\n",
  );
const fromURL = (url) => Buffer.from(url.split(",")[1], "base64");
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const round = (x) => +x.toFixed(4);
const quantiles = (samples) => {
  const a = samples.toSorted((x, y) => x - y);
  const p = (q) => round(a[Math.floor(q * (a.length - 1))]);
  return {
    samples: a.length,
    min: p(0),
    median: p(0.5),
    p95: p(0.95),
    max: p(1),
  };
};
const ff = (...args) =>
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...args], {
    maxBuffer: 24 * 1024 * 1024,
  });
const browser = await launch();
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  });
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("response", (r) => {
    if (!r.ok() && r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  await page.goto(url.href);
  await page.waitForFunction(
    () => typeof window.render080 === "function",
    undefined,
    { polling: 50, timeout: 90000 },
  );
  const environment = await page.evaluate(async (n) => {
    const canvas = document.querySelector("#model");
    const tmp = document.createElement("canvas"),
      ctx = tmp.getContext("2d", { willReadFrequently: true });
    // Composite transparent viewer backgrounds over the same flat paper in every mode.
    window.sampleFilm = async (opts = {}) => {
      const state = {
        width: n,
        height: n,
        version: "C",
        yaw: 0,
        pitch: 0,
        zoom: 1,
        hair: true,
        gems: true,
        gray: false,
        dark: false,
        expression: 0,
        correction: 1,
        blink: 0,
        smile: 0,
        talk: 0,
        scale: 1,
        full: false,
        ...opts,
      };
      const t = performance.now();
      const { yaw, pitch, blink, smile, talk, calls, triangles } =
        await window.render080(state);
      if (
        canvas.width !== state.width ||
        canvas.height !== state.height ||
        !calls
      )
        throw Error("Invalid WebGL sample");
      if (tmp.width !== canvas.width || tmp.height !== canvas.height) {
        tmp.width = canvas.width;
        tmp.height = canvas.height;
      }
      ctx.fillStyle = state.dark ? "#221b33" : "#fff";
      ctx.fillRect(0, 0, tmp.width, tmp.height);
      ctx.drawImage(canvas, 0, 0);
      // Read back a pixel through the composited canvas before stopping the timer.
      ctx.getImageData(0, 0, 1, 1);
      return {
        canvas: tmp,
        ctx,
        ms: performance.now() - t,
        yaw,
        pitch,
        blink,
        smile,
        talk,
        calls,
        triangles,
      };
    };
    await window.sampleFilm();
    const gl = canvas.getContext("webgl2"),
      ext = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      renderer: ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER),
    };
  }, size);
  environment.chromium = browser.version();
  console.log(environment);
  for (const mode of modes) {
    assert(["check", "turn", "arc", "look"].includes(mode));
    if (mode === "check") await check(page, environment);
    else await shoot(page, environment, mode);
    assert.deepEqual(errors, []);
  }
} catch (err) {
  console.error(errors);
  throw err;
} finally {
  await browser.close();
}

async function check(page, environment) {
  // The B identity check compares PNG bytes *before* video compression.
  const stats = {
    environment,
    frameSize: size,
    zeroCorrection: [],
    blink: [],
    timing: {},
  };
  for (const yaw of [-70, -45, 0, 30, 60, 90]) {
    const renders = [];
    for (const [version, correction] of [
      ["B", 1],
      ["C", 0],
      ["C", 1],
    ]) {
      const png = await page.evaluate(
        async (opts) => (await window.sampleFilm(opts)).canvas.toDataURL(),
        { version, correction, yaw },
      );
      renders.push(hash(fromURL(png)));
    }
    assert.equal(
      renders[0],
      renders[1],
      "C with zero compensation must match B at " + yaw,
    );
    stats.zeroCorrection.push({
      yaw,
      identical: true,
      enabledDiffers: renders[1] !== renders[2],
    });
  }
  assert(stats.zeroCorrection.some((s) => s.enabledDiffers));
  const plates = await page.evaluate(async () => {
    const plate = document.createElement("canvas"),
      g = plate.getContext("2d");
    const cell = 468,
      body = 259,
      rows = [
        { yaw: 0, blink: 0 },
        { yaw: 0, blink: 0.65 },
        { yaw: 0, blink: 1, dark: true },
        { yaw: -36, blink: 1 },
        { yaw: 45, smile: 0.82, talk: 0.55, dark: true },
        { yaw: 70, dark: true },
      ];
    const border = 16,
      header = 54;
    plate.width = cell * 3 + 4 * border;
    plate.height = header + rows.length * (body + 32 + border);
    g.fillStyle = "#f1edf6";
    g.fillRect(0, 0, plate.width, plate.height);
    g.fillStyle = "#403452";
    g.font = "bold 23px sans-serif";
    const blink = [];
    for (const [i, version] of ["A", "B", "C"].entries()) {
      const x = border + i * (cell + border);
      g.fillText(version + "    /    " + ["MESH", "LAYER", "HYBRID"][i], x, 35);
      for (const [j, opts] of rows.entries()) {
        const { canvas, ctx } = await window.sampleFilm({ version, ...opts });
        const y = header + j * (body + 32 + border);
        const label =
          opts.yaw +
          "°    " +
          (opts.talk
            ? "SMILE  +  TALK"
            : "BLINK  " + Math.round((opts.blink || 0) * 100) + "%");
        g.fillStyle = "#53436e";
        g.font = "16px sans-serif";
        g.fillText(label, x, y + 19);
        const w = opts.yaw ? 796 : 570;
        g.drawImage(
          canvas,
          (canvas.width - w) / 2,
          canvas.height * 0.502 - (w * body) / cell / 2,
          w,
          (w * body) / cell,
          x,
          y + 32,
          cell,
          body,
        );
        if (!opts.yaw) {
          // Cyan count within the fixed frontal eye crop only. Iris colour is a proxy for exposed iris.
          const pix = ctx.getImageData(300, 383, 300, 61).data;
          let cyan = 0;
          for (let k = 0; k < pix.length; k += 4)
            if (
              pix[k + 2] > 110 &&
              pix[k + 2] - pix[k] > 51 &&
              pix[k + 1] - pix[k] > 30
            )
              cyan++;
          blink.push({ version, blink: opts.blink, cyan });
        }
      }
    }
    return { blink, image: plate.toDataURL("image/jpeg", 0.975) };
  });
  stats.blink = plates.blink;
  writeFileSync(out + "/blink.jpg", fromURL(plates.image));
  for (const version of ["A", "B", "C"]) {
    const samples = await page.evaluate(async (version) => {
      const records = [];
      for (let i = -2; i < 12; i++) {
        const { calls, triangles, ms } = await window.sampleFilm({
          version,
          motion: "arc",
          time: i < 0 ? 0 : i * 0.5,
        });
        if (i >= 0) records.push({ calls, triangles, ms });
      }
      return records;
    }, version);
    stats.timing[version] = {
      calls: [...new Set(samples.map((r) => r.calls))],
      triangles: [...new Set(samples.map((r) => r.triangles))],
      renderAndReadbackMS: quantiles(samples.map((r) => r.ms)),
    };
  }
  console.log(stats);
  json("film-check", stats);
}

async function shoot(page, environment, motion) {
  const frames = motion === "turn" ? 240 : 180;
  const trace = [];
  using tmp = mkdtempDisposableSync(tmpdir() + "/serena080-" + motion + "-");
  const start = Date.now();
  for (let i = 0; i < frames; i++) {
    const { jpg, yaw, pitch, blink, smile, talk } = await page.evaluate(
      async (opts) => {
        const { canvas, ...info } = await window.sampleFilm(opts);
        return { jpg: canvas.toDataURL("image/jpeg", 0.98), ...info };
      },
      { motion, time: i / fps },
    );
    assert([yaw, pitch].every(Number.isFinite));
    trace.push({ frame: i, yaw, pitch, blink, smile, talk });
    writeFileSync(
      tmp.path + "/" + String(i).padStart(4, "0") + ".jpg",
      fromURL(jpg),
    );
    if ((i + 1) % 30 === 0)
      console.log(
        motion,
        i + 1,
        frames,
        "seconds elapsed",
        (Date.now() - start) / 1000,
      );
  }
  const mp4 = out + "/" + motion + ".mp4";
  ff(
    "-framerate",
    String(fps),
    "-i",
    tmp.path + "/%04d.jpg",
    "-vf",
    "scale=iw:ih:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-preset",
    "fast",
    "-crf",
    "14",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-movflags",
    "+faststart",
    mp4,
  );
  const stream = JSON.parse(
    execFileSync("ffprobe", [
      "-loglevel",
      "error",
      "-show_streams",
      "-of",
      "json",
      mp4,
    ]),
  ).streams[0];
  const {
    codec_name,
    pix_fmt,
    width,
    height,
    nb_frames,
    duration,
    avg_frame_rate,
  } = stream;
  assert.equal(+nb_frames, frames);
  assert.equal(+duration, frames / fps);
  assert.equal(avg_frame_rate, fps + "/1");
  assert.equal(width, size);
  assert.equal(height, size);
  // Work on the actual delivered MP4, including quantization and chroma subsampling.
  const picks = Array.from({ length: 16 }, (_, i) =>
    Math.floor((frames * i) / 16),
  );
  if (motion === "arc" || motion === "look") {
    for (const key of ["blink", "smile", "talk"]) {
      const peak = trace.reduce((a, b) => (a[key] > b[key] ? a : b));
      if (peak[key] > 0.1)
        picks[Math.min(15, Math.round((peak.frame * 16) / frames))] =
          peak.frame;
    }
  }
  const select = picks.map((n) => "eq(n," + n + ")").join("+");
  ff(
    "-i",
    mp4,
    "-vf",
    "select='" + select + "',scale=384:384,tile=4x4:padding=4:color=0xe6dfef",
    "-frames:v",
    "1",
    "-q:v",
    "2",
    out + "/decoded-" + motion + ".jpg",
  );
  if (motion === "arc")
    ff(
      "-i",
      mp4,
      "-vf",
      "select='between(n,10,15)+between(n,80,85)',crop=620:262:110:332,scale=346:146,tile=3x4:padding=3:color=0xeeeaf6",
      "-frames:v",
      "1",
      "-q:v",
      "2",
      out + "/arc-detail.jpg",
    );
  const side = 180,
    n = side * side;
  const decoded = ff(
    "-i",
    mp4,
    "-vf",
    "scale=180:180:flags=area,format=gray",
    "-f",
    "rawvideo",
    "pipe:1",
  );
  assert.equal(decoded.length, n * frames);
  const deltas = trace.map((sample, i) => {
    let sum = 0,
      face = 0;
    const a = ((i + frames - 1) % frames) * n,
      b = i * n;
    for (let k = 0; k < n; k++) {
      const d = Math.abs(decoded[b + k] - decoded[a + k]);
      sum += d;
      if (k % side >= 40 && k % side < 140 && k >= 66 * side && k < 124 * side)
        face += d;
    }
    return { frame: sample.frame, mean: sum / n, face: face / 5800 };
  });
  const report = {
    environment,
    motion,
    codec_name,
    pix_fmt,
    width,
    height,
    nb_frames,
    duration,
    avg_frame_rate,
    sha256: hash(readFileSync(mp4)),
    bytes: readFileSync(mp4).length,
    contactSheetFrames: picks,
  };
  for (const key of ["mean", "face"]) {
    const sort = deltas.toSorted((a, b) => b[key] - a[key]);
    report[key] = {
      ...quantiles(deltas.map((r) => r[key])),
      wrap: round(deltas[0][key]),
      peakFrames: sort.slice(0, 5).map((r) => r.frame),
    };
  }
  console.log(report);
  const rows = trace.map((r, i) =>
    [
      r.frame,
      r.yaw,
      r.pitch,
      r.blink,
      r.smile,
      r.talk,
      deltas[i].mean,
      deltas[i].face,
    ].map((x) => (Number.isFinite(x) ? round(x) : null)),
  );
  json(motion, {
    ...report,
    columns: [
      "frame",
      "yaw",
      "pitch",
      "blink",
      "smile",
      "talk",
      "MAE",
      "centralMAE",
    ],
    rows,
  });
}
