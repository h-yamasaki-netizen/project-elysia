import { browser } from "../v080/browser.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
export const base = process.env.SERENA_VIEWER || "http://127.0.0.1:5191/";
const out = process.env.SHOTS || "/tmp/shot081";
const [mode = "new", ...filter] = process.argv.slice(2);
const shots = {};
function take(key, s) {
  if (!filter.length || filter.includes(String(key))) shots[key] = s;
}
if (mode === "old" || mode === "new") {
  for (const yaw of [0, 90, 45, 70, 180, 30, -30, -45, -70, -90, 135, -135])
    take(yaw, { yaw });
  take("bald90", { yaw: 90, hair: false, gems: false });
  take("plain90", { yaw: 90, gems: false });
  take("top", { pitch: 90 });
  take("bald", { hair: false, gems: false });
  take("rear", { yaw: 180, span: 0.96, center: 1.39 });
  take("body", { zoom: 0.2, width: 1536, height: 1536 });
  take("T", { zoom: 0.2, pose: "T", width: 1536, height: 1536 });
} else {
  for (const depth of [0, 0.1, 0.2])
    for (const yaw of [0, 45, 70, 90, 135, 180, "top"])
      take("depth" + depth * 100 + "-" + yaw, {
        depth,
        ...(yaw === "top" ? { pitch: 90 } : { yaw }),
        gems: false,
      });
  for (const light of ["front", "diagonal", "side", "back"])
    take(light, { light });
  for (let expression = 0; expression < 9; expression++)
    take("exp" + expression, { expression });
  for (const yaw of [0, 45, 70, 90])
    for (const blink of [0.55, 1])
      take("blink" + blink + "-" + yaw, { yaw, blink });
  for (const yaw of [0, 45, 90, 180])
    take("mobile" + yaw, { yaw, quality: "mobile" });
  for (const pose of ["A", "idle", "T", "stand"])
    take(pose, { pose, time: 1, zoom: 0.2, width: 840, height: 1480 });
  for (const k of ["outline", "shade", "gems", "hair"]) take(k, { [k]: false });
}
const b = await browser();
try {
  mkdirSync(out, { recursive: true });
  const page = await b.newPage();
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      console.error(msg.text().slice(0, 1500));
      errors.push(msg.text().slice(0, 70));
    }
  });
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  await page.goto(base + "?capture");
  await page.waitForFunction(() => window.render081 !== undefined);
  for (const [key, options] of Object.entries(shots)) {
    const [png, info] = await page.evaluate(
      async (s) => {
        const stats = await window.render081(s);
        return [document.querySelector("#model").toDataURL(), stats];
      },
      {
        version: mode === "old" ? "old" : "new",
        width: 1080,
        height: 1080,
        ...options,
      },
    );
    assert.deepEqual(errors, []);
    const file = out + "/" + mode + "-" + key;
    writeFileSync(file + ".png", Buffer.from(png.split(",")[1], "base64"));
    writeFileSync(file + ".json", JSON.stringify(info, null, 2));
    console.log(file, info.calls, info.triangles, info.span, info.y);
  }
} finally {
  await b.close();
}
