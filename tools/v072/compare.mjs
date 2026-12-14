// Keep each design panel at its native proportions. Only the two renders
// have a shared camera; the design sheet uses hand-drawn perspectives.
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { preview } from "vite";
const server = await preview({
  root: "studies/anime",
  configFile: false,
  preview: { host: "127.0.0.1", port: 5188 },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const source = await readFile(
    "docs/references/serena/01_face_turnaround.webp",
  );
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + "?capture");
  await page.waitForFunction(() => window.study);
  const uri = await page.evaluate(
    async (ref) => {
      const art = new Image();
      art.src = ref;
      await art.decode();
      const panel = document.createElement("canvas"),
        ctx = panel.getContext("2d");
      const width = 470,
        height = 475,
        pad = 12;
      panel.width = (width + pad) * 3 + pad;
      panel.height = (height + pad) * 3 + 114;
      ctx.fillStyle = "#ebe8f1";
      ctx.fillRect(0, 0, panel.width, panel.height);
      ctx.font = "500 28px Georgia, serif";
      ctx.fillStyle = "#514468";
      ctx.fillText("SERENA    /    CHARACTER STUDY", 24, 42);
      ctx.font = '500 23px "Noto Sans CJK JP", sans-serif';
      ["原案  01", "従来  v0.7.1", "新案  v0.7.2"].forEach((s, i) =>
        ctx.fillText(s, 24 + i * (width + pad), 90),
      );
      for (const [row, angle] of [0, 45, 90].entries()) {
        const y = 114 + row * (height + pad);
        const size = 369;
        const xCenter = [240, 604, 969][row];
        ctx.drawImage(
          art,
          xCenter - (size * width) / height / 2,
          159,
          (size * width) / height,
          size,
          pad,
          y,
          width,
          height,
        );
        for (const [index, mode] of ["old", "color"].entries()) {
          const x = pad + (index + 1) * (width + pad);
          ctx.fillStyle = "#f8f7f3";
          ctx.fillRect(x, y, width, height);
          await window.study.draw(
            {
              view: "face",
              version: "Game",
              pose: "stand",
              angle,
              mode,
              phase: 0,
            },
            width,
            height,
          );
          ctx.drawImage(document.querySelector("#model"), x, y);
        }
      }
      return panel.toDataURL("image/jpeg", 0.966);
    },
    "data:image/webp;base64," + source.toString("base64"),
  );
  await writeFile(
    "docs/v072/comparison.jpg",
    Buffer.from(uri.split(",")[1], "base64"),
  );
} finally {
  await browser.close();
  await server.close();
}
