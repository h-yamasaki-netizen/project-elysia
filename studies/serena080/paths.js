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
