import * as T from "three";
// Unwrapped, original celestial embroidery. The seam is on the back.
export function brocade() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 512;
  const c = canvas.getContext("2d")!;
  const gold = "#eacc85",
    silver = "#fff2d3";
  const bg = c.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, "#0f122d");
  bg.addColorStop(0.64, "#253573");
  bg.addColorStop(0.96, "#354890");
  bg.addColorStop(1, "#141939");
  c.fillStyle = bg;
  c.fillRect(0, 0, 2048, 512);
  function thread(
    x: number,
    y: number,
    r: number,
    color: string,
    line: number,
  ) {
    c.strokeStyle = color;
    c.lineWidth = line;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
  }
  function star(x: number, y: number, r: number, color = gold) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i * Math.PI) / 4,
        z = i % 2 === 0 ? r : r * 0.24;
      c.lineTo(x + z * Math.cos(a), y + z * Math.sin(a) * 1.38);
    }
    c.fill();
  }
  for (let i = 0; i < 16; i++) {
    const x = i * 128;
    c.fillStyle = i % 2 ? "#10153533" : "#050c2352";
    c.fillRect(x, 0, 64, 512);
    c.fillStyle = "#809fe94d";
    c.fillRect(x + 6, 0, 2, 512);
    if (i % 2) star(x, 450, 11, silver);
    star(x + 64, 465, 4);
    star(x + 64, 415, 4);
    if (i % 4 === 0) {
      c.fillStyle = "#b8a375";
      c.fillRect(x - 1, 0, 2, 330);
      star(x, 329, 12);
      star(x, 360, 4);
    }
  }
  for (const [x, y] of [
    [1210, 477],
    [220, 461],
    [1850, 455],
  ]) {
    thread(x, y, 163, gold, 5);
    thread(x, y, 145, gold, 2);
    thread(x, y, 98, gold, 2);
    for (let j = 0; j < 64; j++) {
      const a = (j * Math.PI) / 32;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = gold;
      c.fillRect(-1.3, -162, 2.6, j % 4 ? 7 : 16);
      c.restore();
    }
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.ellipse(x, y, 235, 53, Math.PI * (j / 3 + 0.09), 0, Math.PI * 2);
      c.lineWidth = j === 1 ? 3 : 2;
      c.strokeStyle = gold;
      c.stroke();
    }
    star(x, y - 163, 15, silver);
    star(x - 163, y, 10);
    star(x, y, 54);
    star(x, y, 39, "#1d2956");
  }
  for (let i = 0; i < 340; i++) {
    const r = T.MathUtils.seededRandom(i + 237);
    star(
      T.MathUtils.seededRandom() * 2048,
      T.MathUtils.seededRandom() * 457,
      r ** 5 * 5 + 1,
      r < 0.5 ? silver : gold,
    );
  }
  c.fillStyle = gold;
  for (const [y, h] of [
    [14, 4],
    [32, 2],
    [463, 2],
    [479, 6],
    [503, 3],
  ])
    c.fillRect(0, y, 2048, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  return map;
}
// Fine thread-work with a continuous UV border around each shoulder mantle.
export function mantle() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, "#c4c2df");
  gradient.addColorStop(0.33, "#fff8f1");
  gradient.addColorStop(1, "#eee9ff");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = "#202956";
  ctx.fillRect(0, 0, 1024, 94);
  ctx.fillStyle = "#ad7845";
  ctx.fillRect(0, 83, 1024, 17);
  ctx.fillRect(0, 475, 1024, 37);
  ctx.fillStyle = "#ffda7c";
  ctx.fillRect(0, 90, 1024, 6);
  ctx.fillRect(0, 485, 1024, 16);
  ctx.fillStyle = "#cc9651";
  ctx.fillRect(0, 446, 1024, 5);
  for (let i = 0; i < 2; i++) {
    ctx.save();
    if (i) {
      ctx.translate(1024, 0);
      ctx.scale(-1, 1);
    }
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#c99047";
    ctx.beginPath();
    ctx.moveTo(12, 16);
    ctx.lineTo(15, 355);
    ctx.quadraticCurveTo(287, 459, 387, 313);
    ctx.bezierCurveTo(485, 166, 255, 213, 332, 285);
    ctx.bezierCurveTo(311, 253, 389, 226, 362, 292);
    ctx.quadraticCurveTo(338, 379, 20, 346);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(36, 146);
    ctx.quadraticCurveTo(110, 247, 250, 267);
    ctx.lineWidth = 4;
    ctx.stroke();
    for (const [x, y, r] of [
      [159, 345, 60],
      [236, 259, 19],
      [287, 304, 10],
      [472, 370, 21],
      [393, 398, 10],
      [69, 231, 16],
    ]) {
      ctx.fillStyle = "#ffe697";
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) {
        const a = j * Math.PI * 0.25,
          l = j % 2 ? r * 0.2 : r;
        ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 1.64);
      }
      ctx.stroke();
      ctx.fill();
    }
    ctx.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;
  return map;
}
