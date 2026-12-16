// Untouched layers use the source Béziers. For a moving eyelid, sample the
// single continuous subpath once, then warp its points with the expression.
// This also accepts relative d commands produced by an SVG path editor.
import documentSource from "../../assets/characters/v080/svg/face.svg?raw";
const source = new DOMParser().parseFromString(documentSource, "image/svg+xml");
const paths = new Map();
for (const el of source.querySelectorAll("path[id]")) {
  const data = el.getAttribute("d");
  paths.set(el.id, { data, bezier: new Path2D(data) });
}

// Supplement the original 07/15 registration with the underglaze visible on
// the red-violet edge of the fan. Same local coordinates and blink warp.
const brush = {
  "lash-reflex": "M43 0 C59 -16 79 -16 96 -15 C74 -13 63 -13 43 0Z",
  "lash-fibre": "M48 -1 C62 -11 79 -13 93 -12 C73 -12 63 -10 48 -1Z",
  "lash-rim": "M36 -4 Q58 -21 87 -20 C65 -18 52 -14 36 -4Z",
  "lash-tip": "M111 -13 Q120 -15 128 -22 Q124 -15 114 -11Z",
  wetline: "M52 16 Q67 22 84 17 Q73.5 22.5 52 16Z",
  "fold-light": "M39 -8 C55 -27 74 -22 91 -23 C73 -22 56 -23 39 -8Z",
};
for (const [name, data] of Object.entries(brush))
  paths.set(name, { data, bezier: new Path2D(data) });

export function path(id, warp) {
  const curve = paths.get(id);
  if (!curve) throw Error("Missing Serena SVG path " + id);
  if (!warp) return curve.bezier;
  if (!curve.samples) {
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", curve.data);
    const length = p.getTotalLength(),
      n = Math.max(32, Math.ceil(length * 1.5));
    curve.samples = Array.from({ length: n + 1 }, (_, i) =>
      p.getPointAtLength((length * i) / n),
    );
  }
  const out = new Path2D();
  for (const { x, y } of curve.samples) out.lineTo(x, warp(x, y));
  out.closePath();
  return out;
}
