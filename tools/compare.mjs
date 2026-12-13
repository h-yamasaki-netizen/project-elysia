import { browser } from "../check.mjs";
import fs from "node:fs";
const shots = ["face", "front", "field", "battle", "mobile"];
const page = await browser.newPage({ viewport: { width: 1500, height: 2300 } });
const img = (path) =>
  "data:image/png;base64," +
  fs.readFileSync("docs/" + path + ".png").toString("base64");
await page.setContent(`<style>
body{margin:0;background:#0d1627;color:#fff;font:16px system-ui}main{padding:32px 44px}
h1{font:34px Georgia;letter-spacing:6px;margin:0 0 24px;color:#f8e0a1}
header,section{display:grid;grid-template-columns:1fr 1fr;gap:16px}
header{font:bold 19px system-ui;letter-spacing:2px;color:#aac6dc}
h2{font-size:17px;color:#fae9bc;margin:20px 0 8px;letter-spacing:1.6px}
img{width:100%;height:auto;border-radius:6px}
</style><main><h1>PROJECT ELYSIA</h1><header><div>v0.1　改修前</div><div>v0.2　改修後</div></header>${shots.map((x, i) => "<h2>" + ["01　顔と髪の陰影", "02　全身と衣装", "03　星環の草原", "04　ファントムラッシュ", "05　タッチ操作画面"][i] + '</h2><section><img src="' + img("before/" + x) + '"><img src="' + img(x) + '"></section>').join("")}</main>`);
await page.locator("main").screenshot({ path: "docs/comparison.png" });
await browser.close();
