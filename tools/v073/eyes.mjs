// Render the same iris twice, without and with hair, from the production
// atelier. Measures cyan pixels that remain visible, not facial similarity.
import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const out = process.env.EYES_OUT || "docs/v073";
const dist = process.env.EYES_DIST || "dist";
const server = await preview({
  configFile: false,
  root: "studies/atelier",
  build: { outDir: dist },
  preview: { host: "127.0.0.1", port: 5354 },
});
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 280));
  });
  await page.goto(server.resolvedUrls.local[0] + "?capture");
  await page.waitForFunction(() => window.study?.draw !== undefined);
  const result = await page.evaluate(async () => {
    const source = document.querySelector("#model");
    const size = 760;
    const frame = document.createElement("canvas");
    frame.width = frame.height = size;
    const ctx = frame.getContext("2d", { willReadFrequently: true });
    const sheet = document.createElement("canvas");
    const cols = ["Old", "A", "B"];
    const gallery = [-30, 45, -40, -45];
    const w = 550,
      h = 173,
      gap = 16,
      pad = 20,
      head = 116,
      pitch = h + 66;
    sheet.width = 2 * pad + 3 * w + 2 * gap;
    sheet.height = head + gallery.length * pitch + 75;
    const draw = sheet.getContext("2d");
    function rect(x, y, w, h, color) {
      draw.fillStyle = color;
      draw.fillRect(x, y, w, h);
    }
    function label(x, y, value, px, color = "#433957") {
      draw.fillStyle = color;
      draw.font = "500 " + px + 'px "Noto Sans CJK JP", sans-serif';
      draw.fillText(value, x, y);
    }
    rect(0, 0, sheet.width, sheet.height, "#f4f1f6");
    label(pad + 8, 49, "SERENA    /    前髪と瞳の重なり", 32);
    label(sheet.width - 321, 46, "GAME    /    760 × 760", 23, "#846b87");
    const measures = [];
    for (const [index, variant] of cols.entries()) {
      const x = pad + index * (w + gap);
      label(
        x + 10,
        98,
        ["v0.7.2　従来", "v0.7.3　A案", "v0.7.3　B案"][index],
        25,
      );
      for (const angle of [
        15, 25, 30, 35, 40, 45, -15, -25, -30, -35, -40, -45,
      ]) {
        // Keep the original 25–45° crop. At 15°, shift toward the centre
        // to cover the whole far iris, keeping the same width and height.
        const left = 136 + (Math.abs(angle) === 15 ? 28 : 0);
        const crop = [angle > 0 ? left : size - left - 190, 360, 190, 96];
        const pair = [];
        for (const hair of [false, true]) {
          const stats = await window.study.draw(
            {
              variant,
              version: "Game",
              hair,
              pose: "stand",
              mode: "color",
              view: "face",
              angle,
              phase: 0,
              expression: "Neutral",
            },
            size,
            size,
          );
          if (!stats?.triangles)
            throw Error("Empty frame " + variant + "/" + angle);
          ctx.clearRect(0, 0, size, size);
          ctx.drawImage(source, 0, 0);
          pair.push(ctx.getImageData(...crop).data);
        }
        const sample = (t) => {
          const blue = (pixels, i) =>
            pixels[i + 1] - pixels[i] > t &&
            pixels[i + 2] - pixels[i] > t &&
            pixels[i + 2] > 106;
          let without = 0,
            visible = 0;
          for (let i = 0; i < pair[0].length; i += 4)
            if (blue(pair[0], i)) {
              without++;
              if (blue(pair[1], i)) visible++;
            }
          if (!without)
            throw Error("No blue reference pixels " + variant + "/" + angle);
          return {
            threshold: t,
            without,
            visible,
            percent: Math.round((visible * 100) / without),
          };
        };
        const standard = sample(40);
        measures.push({
          variant,
          angle,
          crop,
          ...standard,
          sensitivity: [sample(25), sample(55)],
        });
        const row = gallery.indexOf(angle);
        if (row !== -1) {
          const y = head + row * pitch;
          rect(x, y, w, h + 49, "#fffdf9");
          draw.drawImage(frame, angle > 0 ? 6 : 204, 315, w, h, x, y, w, h);
          label(
            x + 21,
            y + h + 31,
            (angle < 0 ? "−" : "+") + Math.abs(angle) + "°",
            23,
            "#6b637d",
          );
          label(x + w - 98, y + h + 32, standard.percent + "%", 25);
        }
      }
    }
    label(
      pad + 9,
      sheet.height - 37,
      "同じモデル・角度で髪と飾りを隠した時の奥の瞳の青い画素のうち、通常表示でも見えた割合です。",
      24,
    );
    return { measures, image: sheet.toDataURL("image/jpeg", 0.96) };
  });
  assert.deepEqual(errors, []);
  assert.equal(result.measures.length, 36);
  const report = {
    browser: browser.version(),
    scope:
      "Game の静止姿勢。各モデル・各角度で、髪と髪飾りを非表示にした状態で奥の瞳の青色だった画素のうち、通常表示でも同じ位置で青色の条件を満たした割合。瞳の全体面積、形状の類似度、主観的な品質評価は含めない。描画環境や影で値は変動する。",
    settings: {
      width: 760,
      height: 760,
      view: "face",
      pose: "stand",
      phase: 0,
      expression: "Neutral",
      mode: "color",
      version: "Game",
    },
    rule: "G − R > threshold, B − R > threshold, B > 106. crop = [x, y, width, height] from top left. Percent rounded to nearest integer. without counts eligible pixels with hair disabled, visible counts those still eligible with hair enabled.",
    measures: result.measures,
  };
  await mkdir(out, { recursive: true });
  await Promise.all([
    writeFile(out + "/eyes.json", JSON.stringify(report, null, 2) + "\n"),
    writeFile(
      out + "/eyes.jpg",
      Buffer.from(result.image.split(",")[1], "base64"),
    ),
  ]);
  for (const variant of ["Old", "A", "B"])
    console.log(
      variant,
      result.measures
        .filter((m) => m.variant === variant)
        .map((m) => m.angle + "° " + m.percent + "%")
        .join(" / "),
    );
} finally {
  await browser?.close();
  await server.close();
}
