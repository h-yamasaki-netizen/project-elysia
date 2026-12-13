const { PI: pi, sin, cos } = Math;
import * as T from "three";
export function surface(scale: number, rough: number, rand: () => number) {
  const size = 256,
    buf = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = (i * pi * 2) / size,
        v = (j * pi * 2) / size;
      const c =
        0.82 +
        0.055 * sin(u * scale + cos(v * 3) * 4) +
        0.045 * sin(v * 5 + sin(u * 4)) +
        (rand() - 0.5) * rough;
      const k = (i + j * size) * 4;
      buf.set([c * 246, c * 248, c * 238, 255], k);
    }
  const m = new T.DataTexture(buf, size, size);
  m.wrapS = m.wrapT = T.RepeatWrapping;
  m.magFilter = T.LinearFilter;
  m.minFilter = T.LinearMipMapLinearFilter;
  m.generateMipmaps = true;
  m.needsUpdate = true;
  return { value: m };
}
