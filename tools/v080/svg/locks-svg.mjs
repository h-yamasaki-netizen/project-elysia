// Exact uniform Catmull-Rom -> cubic Bézier conversion. Orthographic projection
// is affine, so projecting the handles gives the same paths as evaluating in 3D.
import { writeFileSync } from "node:fs";
export function lockSheet(curves) {
  const xy = ([x, y]) => [385 + x / 0.000565, 385 + (1.6592168 - y) / 0.000565];
  const pt = (a) => a.map((t) => +t.toFixed(2)).join(",");
  function path({ points }) {
    const p = points.map(xy);
    let d = "M" + pt(p[0]);
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 2] || p[i - 1],
        b = p[i - 1],
        c = p[i],
        e = p[i + 1] || c;
      const start = b.map((v, j) => v + (c[j] - a[j]) / 6);
      const end = c.map((v, j) => v - (e[j] - b[j]) / 6);
      d += " C" + pt(start) + " " + pt(end) + " " + pt(c);
    }
    return d;
  }
  const palette = {
    Mantle: "#594682",
    Crown: "#7d569c",
    Wisps: "#4c96ad",
    Temples: "#146389",
    Fringe: "#301446",
  };
  const xml = [
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="1100" height="1470" viewBox="-165 0 1100 1470" fill="none" stroke-linecap="round">',
    "<title>Serena • 07 • front lock guides</title>",
    "<desc>Control splines, projected from GLB metres at 0.565 mm per unit. Plate 07 corresponds to x = 0..770, y = 0..770. The grey dashed frame may be hidden.</desc>",
    '<g id="Plate07" inkscape:groupmode="layer" inkscape:label="07 crop"><rect width="770" height="770" stroke="#c6c9d6" stroke-dasharray="4 8"/></g>',
  ];
  for (const [group, ink] of Object.entries(palette)) {
    xml.push(
      `<g id="${group}" inkscape:groupmode="layer" inkscape:label="${group}" stroke="${ink}">`,
    );
    for (const c of curves.filter((c) => c.group === group)) {
      const weight = c.rail ? 2 : c.group === "Wisps" ? 0.9 : 1.45;
      const id = c.name.replace(/[^-.A-Za-z0-9_]/g, "_");
      xml.push(
        `<path id="${id}" inkscape:label="${id}" stroke-width="${weight}" d="${path(c)}"/>`,
      );
    }
    xml.push("</g>");
  }
  xml.push("</svg>", "");
  writeFileSync(
    new URL("../../../assets/characters/v080/svg/locks.svg", import.meta.url),
    xml.join("\n"),
  );
}
