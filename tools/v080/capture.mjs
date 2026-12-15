import { browser as launch } from "./browser.mjs";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const output = process.env.STILLS || "/tmp/stills080";
fs.mkdirSync(output, { recursive: true });
const browser = await launch();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
page.on("console", (msg) => {
  if (msg.type() === "error") {
    console.error(msg.text());
    errors.push(msg.text());
  }
});
const url = process.env.STUDY || "http://127.0.0.1:5173/studies/serena080/";
const args = process.argv.slice(2);
try {
  let reports;
  async function shot(version, name, state) {
    const file = output + "/" + version + "-" + name + ".png";
    const { data, stats } = await page.evaluate(
      async (options) => {
        const stats = await window.render080(options);
        const data = document.querySelector("#model").toDataURL();
        return { data, stats };
      },
      { version, width: 900, height: 900, ...state },
    );
    fs.writeFileSync(file, Buffer.from(data.split(",")[1], "base64"));
    if (state.gray) execFileSync("mogrify", ["-colorspace", "gray", file]);
    reports[name] = stats;
    console.log(file, stats.calls, stats.triangles);
  }
  for (const version of args[0]?.split(",") || ["old", "A", "B", "C"]) {
    // Isolate the renderer and canvas rasterization state for each model.
    await page.goto(url + "?capture");
    await page.waitForFunction(() => window.render080 != null, undefined, {
      polling: 50,
      timeout: 90000,
    });

    reports = {};
    const full = { full: true, width: 2000, height: 2000 };
    const poses = {
      up: { pitch: 15 },
      down: { pitch: -15 },
      bald: { hair: false, gems: false },
      clay: { gray: true, hair: false, gems: false },
      full,
    };
    if (version === "old")
      Object.assign(poses, {
        97: { ...full, scale: 0.97 },
        95: { ...full, scale: 0.95 },
      });
    for (let yaw of [0, 30, 45, 60, 70, 90, 180, -30, -45, -60, -70, -90])
      poses[yaw] = { yaw };
    if (version !== "old")
      for (let i = 0; i < 9; i++) poses["expr" + i] = { expression: i };
    for (const name of args.length > 1 ? args.slice(1) : Object.keys(poses)) {
      await shot(
        version,
        name,
        poses[name] ||
          (name.startsWith("look")
            ? { motion: "look", time: parseFloat(name.slice(4)) }
            : {
                yaw: parseFloat(name),
                hair: !name.endsWith("b"),
                gems: !name.endsWith("b"),
              }),
      );
    }
    fs.writeFileSync(
      output + "/" + version + ".json",
      JSON.stringify(reports, null, 2),
    );
  }
  if (errors.length) throw Error(errors[0]);
} finally {
  await browser.close();
}
