// Production captures. The source sheets are unmodified reference panels;
// every 3D panel and angle uses the same viewer as the interactive study.
import { chromium } from "playwright";
import { preview } from "vite";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const out = "docs/v073",
  dist = process.env.STUDY_DIST || "dist";
await mkdir(out, { recursive: true });
const ui = await preview({
  root: "studies/atelier",
  configFile: false,
  build: { outDir: dist },
  preview: { host: "127.0.0.1", port: 5344 },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const report = {
  browser: browser.version(),
  fixedFrames: true,
  hardwareTested: false,
  boards: {},
};
try {
  await page.goto(ui.resolvedUrls.local[0] + "?capture");
  await page.waitForFunction(() => window.study?.draw);
  const art = await Promise.all(
    ["01_face_turnaround", "05_fullbody"].map(
      async (n) =>
        "data:image/webp;base64," +
        (await readFile("docs/references/serena/" + n + ".webp")).toString(
          "base64",
        ),
    ),
  );
  await page.evaluate(async (art) => {
    const refs = await Promise.all(
      art.map(async (src) => {
        let im = new Image();
        im.src = src;
        await im.decode();
        return im;
      }),
    );
    const panel = document.createElement("canvas"),
      ctx = panel.getContext("2d"),
      source = document.getElementById("model");
    const fill = (c, x, y, w, h) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, h);
    };
    const text = (str, x, y, font, col = "#3b2c54") => {
      ctx.font = font;
      ctx.fillStyle = col;
      ctx.fillText(str, x, y);
    };
    window.layout = async ({
      title,
      w,
      h,
      cols,
      rows,
      ss = 1,
      gap = 14,
      note = "",
      heading = 114,
    }) => {
      const pad = 22;
      panel.width = 2 * pad + cols.length * (w + gap) - gap;
      panel.height =
        heading + rows.length * (h + gap) - gap + pad + (note ? 44 : 0);
      const width = panel.width,
        height = panel.height;
      fill("#f2f0f4", 0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      text("SERENA", pad + 3, 44, "32px Georgia,serif");
      text(
        "07.3    /    " + title,
        pad + 176,
        43,
        "500 21px sans-serif",
        "#795f84",
      );
      let measures = [];
      for (const [i, col] of cols.entries()) {
        const x = pad + (w + gap) * i;
        text(
          col.label,
          x + 6,
          heading - 18,
          '500 24px "Noto Sans CJK JP",sans-serif',
        );
        for (const [j, row] of rows.entries()) {
          const y = heading + j * (h + gap);
          fill("#fcfaf7", x, y, w, h);
          if (col.variant === "Ref") {
            const [id, cx, top, sh] = row.ref,
              sw = (sh * w) / h;
            const panelWidth = id ? Math.min(462, sw) : sw;
            const rw = (panelWidth * w) / sw;
            ctx.drawImage(
              refs[id],
              cx - panelWidth * 0.5,
              top,
              panelWidth,
              sh,
              x + (w - rw) * 0.5,
              y,
              rw,
              h,
            );
          } else {
            const state = {
              variant: col.variant || "B",
              version: "Game",
              mode: "color",
              pose: "stand",
              phase: 0,
              view: "face",
              angle: 0,
              ...row,
              ...col,
            };
            if (row.baseAngle != null) {
              state.angle += row.baseAngle;
              delete state.baseAngle;
            }
            delete state.ref;
            delete state.label;
            delete state.caption;
            const ww = Math.round(w * ss),
              hh = Math.round(h * ss);
            const stats = await window.study.draw(state, ww, hh);
            measures.push({ ...state, ww, hh, ...stats });
            ctx.drawImage(source, x, y, w, h);
          }
          if (row.caption) {
            text(
              row.baseAngle == null
                ? row.caption
                : row.baseAngle + col.angle + "°",
              x + 15,
              y + 31,
              '500 19px "Noto Sans CJK JP",sans-serif',
              "#584574",
            );
          }
        }
      }
      if (note)
        text(
          note,
          pad + 5,
          height - 23,
          '500 19px "Noto Sans CJK JP",sans-serif',
          "#645971",
        );
      return { measures, uri: panel.toDataURL("image/jpeg", 0.959) };
    };
  }, art);
  const AB = [
    { variant: "A", label: "A 　現行の顔・髪を調整" },
    { variant: "B", label: "B 　顔と髪を再造形" },
  ];
  const reference = [{ variant: "Ref", label: "セレナ　原案" }, ...AB];
  const revisions = [{ variant: "Old", label: "従来　v0.7.2" }, ...AB];
  async function board(name, opts) {
    if (process.env.BOARDS && !process.env.BOARDS.split(",").includes(name))
      return;
    const { measures, uri } = await page.evaluate(
      (c) => window.layout(c),
      opts,
    );
    assert(measures.every((x) => x.calls > 0 && x.triangles > 0));
    assert.deepEqual(errors, []);
    report.boards[name] = measures;
    await writeFile(
      out + "/" + name + ".jpg",
      Buffer.from(uri.split(",")[1], "base64"),
    );
    console.log(name, measures.length);
  }
  await board("portrait", {
    title: "PORTRAIT     ·     MASTER",
    w: 554,
    h: 572,
    ss: 1.55,
    cols: reference,
    rows: [0, 45, 90].map((angle, i) => ({
      angle,
      version: "Master",
      ref: [0, [240, 604, 969][i], 159, 369],
    })),
    note: "原案①から抜粋。3Dは上から正面・45°・90°。原案の斜め顔と3Dの投影角度には差があります。",
  });
  await board("front", {
    title: "FRONT    ·    MASTER",
    cols: AB,
    w: 820,
    h: 848,
    ss: 1.35,
    rows: [{ version: "Master", angle: 0 }],
  });
  await board("full", {
    title: "SILHOUETTE    ·    MASTER",
    cols: reference,
    w: 704,
    h: 837,
    ss: 1.14,
    rows: [
      { view: "body", pose: "T", version: "Master", ref: [1, 260, 111, 696] },
      {
        view: "body",
        pose: "T",
        version: "Master",
        angle: 180,
        ref: [1, 1283, 111, 696],
      },
    ],
    note: "原案⑤と、同じTポーズでの全身。上段は正面、下段は背面。",
  });
  await board("hair", {
    title: "HAIR    ·    GAME",
    w: 508,
    h: 524,
    ss: 1.25,
    cols: revisions,
    rows: [
      { angle: -30 },
      { view: "hair", angle: 0 },
      { view: "hair", angle: 180 },
    ],
  });
  await board("costume", {
    title: "DETAILS    ·    MASTER",
    w: 614,
    h: 655,
    ss: 1.22,
    cols: AB,
    rows: [
      { view: "cloth", version: "Master" },
      { view: "body", version: "Master", angle: 180 },
      { view: "body", version: "Master", angle: 0 },
    ],
  });
  await board("expressions", {
    title: "EXPRESSION    ·    GAME",
    w: 444,
    h: 455,
    ss: 1.2,
    cols: AB,
    rows: [
      { angle: 30, expression: "Smile" },
      { expression: "Resolve", angle: -35 },
      { expression: "Blink" },
      { expression: "Open", angle: -10 },
    ],
  });
  await board("action", {
    title: "MOTION    ·    GAME",
    w: 368,
    h: 400,
    cols: [0.16, 0.38, 0.63, 0.85].map((phase) => ({
      label: Math.round(phase * 100) + " %",
      phase,
    })),
    rows: ["run", "dodge", "strike"].flatMap((pose) =>
      ["A", "B"].map((variant) => ({
        view: "action",
        pose,
        variant,
        caption: variant + "   " + pose,
        angle: 28,
      })),
    ),
  });
  for (const variant of ["A", "B"]) {
    await board("angle-" + variant, {
      title: "ROTATION    ·    " + variant,
      w: 298,
      h: 318,
      heading: 64,
      cols: [0, 1, 2, 3].map((i) => ({ label: "", angle: i * 15 })),
      rows: Array.from({ length: 6 }, (_, j) => ({
        view: "hair",
        baseAngle: j * 60,
        caption: "+" + j * 60 + "°",
      })),
    });
  }
  const metrics = await page.evaluate(async () => {
    const res = [];
    for (const version of ["Game", "Master"])
      for (const variant of ["Old", "A", "B"])
        for (const [view, w, h] of [
          ["action", 480, 480],
          ["face", 590, 610],
        ]) {
          const state = {
            variant,
            version,
            view,
            angle: 0,
            pose: "guard",
            mode: "color",
            phase: 0,
          };
          res.push({
            ...state,
            w,
            h,
            ...(await window.study.draw(state, w, h)),
          });
        }
    return res;
  });
  report.metrics = metrics;
  if (process.env.BOARDS) {
    const previous = JSON.parse(await readFile(out + "/review.json", "utf8"));
    report.boards = { ...previous.boards, ...report.boards };
  }
  await writeFile(out + "/review.json", JSON.stringify(report, null, 2) + "\n");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await ui.close();
}
