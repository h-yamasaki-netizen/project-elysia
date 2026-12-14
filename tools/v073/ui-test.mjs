import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
const failures = [],
  network = [],
  records = [];
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1.3,
    hasTouch: true,
    isMobile: true,
    offline: true,
  });
  p.on("pageerror", (e) => failures.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text().slice(0, 280));
  });
  p.on("request", (r) => {
    if (r.url().startsWith("http")) network.push(r.url().slice(0, 100));
  });
  p.setDefaultTimeout(65000);
  await p.goto(pathToFileURL("Serena-v073-AB.html").href, {
    waitUntil: "load",
  });
  const tap = (sel) => p.locator(sel).tap();
  async function waitModel(variant, lod, count) {
    await p.waitForFunction(
      ({ variant, lod, count }) =>
        document.getElementById("variant").textContent === variant &&
        document.getElementById("badge").textContent === lod.toUpperCase() &&
        document.getElementById("info").textContent.includes(count) &&
        document.getElementById("loading").hidden,
      { variant, lod, count },
    );
    records.push([variant, lod, await p.locator("#info").innerText()]);
    console.log(records.at(-1));
  }
  await waitModel("B", "Game", "187,748");
  await p.screenshot({ path: "docs/v073/phone.jpg", quality: 95 });
  await tap("#ref");
  assert.equal(await p.locator("#sheet option").count(), 6);
  for (let i = 0; i < 6; i++) {
    await p.locator("#sheet").selectOption({ index: i });
    await p.locator("#artwork").evaluate((img) => img.decode());
  }
  await tap("#close");
  await tap('[data-angle="-30"]');
  await tap('[data-variant="A"]');
  await waitModel("A", "Game", "173,618");
  await tap('[data-variant="Old"]');
  await p.waitForFunction(
    () =>
      document.getElementById("variant").textContent === "従来" &&
      document.getElementById("degrees").textContent === "-30°",
  );
  await p.waitForTimeout(900);
  await waitModel("従来", "Game", "173,618");
  await tap('[data-version="Master"]');
  await waitModel("従来", "Master", "302,236");
  await tap('[data-variant="B"]');
  await waitModel("B", "Master", "330,704");
  await tap('[data-variant="A"]');
  await waitModel("A", "Master", "302,236");
  await tap("#swap");
  await waitModel("B", "Master", "330,704");
  await tap("#swap");
  await tap("#hair");
  await p.waitForFunction(
    () =>
      document.getElementById("info").textContent.startsWith("44 ") ||
      !document.getElementById("info").textContent.includes("330,704"),
  );
  await tap("#hair");
  await waitModel("B", "Master", "330,704");
  await p.setViewportSize({ width: 844, height: 390 });
  await tap("#reset");
  await waitModel("B", "Game", "187,748");
  await p.screenshot({ path: "docs/v073/landscape.jpg", quality: 95 });
  await p.locator("#pose").selectOption("run");
  await tap("#play");
  await p.waitForFunction(
    () => Number(document.getElementById("phase").value) > 0.04,
  );
  await tap("#play");
  await tap("#reset");
  await p.setViewportSize({ width: 1260, height: 864 });
  await tap('[data-view="hair"]');
  await tap('[data-angle="30"]');
  await tap('[data-version="Master"]');
  await waitModel("B", "Master", "330,704");
  await p.screenshot({ path: "docs/v073/desktop.jpg", quality: 95 });
  assert.deepEqual(network, []);
  assert.deepEqual(failures, []);
  await writeFile(
    "docs/v073/ui.json",
    JSON.stringify(
      {
        browser: b.version(),
        offline: true,
        viewports: [
          [390, 844],
          [844, 390],
          [1260, 864],
        ],
        records,
        network,
        failures,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  console.log("Errors", failures);
  await b.close();
}
