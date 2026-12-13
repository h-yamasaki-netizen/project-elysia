const pi = Math.PI;
import { Howl } from "howler";
function tone(f: number, length: number, noise: number) {
  const n = Math.floor(22050 * length),
    buf = new ArrayBuffer(44 + 2 * n),
    v = new DataView(buf);
  function str(i: number, s: string) {
    [...s].forEach((c, j) => v.setUint8(i + j, c.charCodeAt(0)));
  }
  str(0, "RIFF");
  str(8, "WAVEfmt ");
  str(36, "data");
  for (const [i, x] of [
    [4, 36 + 2 * n],
    [16, 16],
    [24, 22050],
    [28, 44100],
    [40, n * 2],
  ])
    v.setUint32(i, x, true);
  for (const [i, x] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    v.setUint16(i, x, true);
  let a = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    a += (2 * pi * f * (1.7 - t)) / 22050;
    v.setInt16(
      44 + 2 * i,
      13000 *
        (Math.sin(a) * (1 - noise) + noise * (Math.random() * 2 - 1)) *
        Math.sin(pi * Math.pow(t, 0.53)) ** 3 *
        (1 - t),
      true,
    );
  }
  return new Howl({
    src: [URL.createObjectURL(new Blob([buf], { type: "audio/wav" }))],
    format: ["wav"],
  });
}
const sounds = [
  tone(850, 0.22, 0.76),
  tone(103, 0.24, 0.44),
  tone(492, 0.48, 0.33),
  tone(72, 1.4, 0.44),
];
export function sound(i: number) {
  sounds[i].play();
}
