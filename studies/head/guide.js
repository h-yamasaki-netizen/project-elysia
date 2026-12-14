import data from "../../docs/v061/landmarks.json" with { type: "json" };
const { front: f, profile: p } = data;
// Attached drawing coordinates, independent of model vertices. Deliberately
// leave the neck open. It isn't part of the submitted geometry.
export function paths(deg, features = true) {
  const points = (arr, c) => arr.map(([x, y]) => [x - c, y - 309.5]);
  const flip = (arr) => arr.map(([x, y]) => [-x, y]);
  const both = (arr) => [arr, flip(arr)];
  const sides = f.shellHalfWidth.map(([y, x]) => [x, y - 309.5]);
  const ears = points(f.earOutside, f.center);
  if (deg === 90)
    return [p.profileEdge, p.backEdge, p.earEdge].map((arr) =>
      points(arr, 800),
    );
  if (deg === 180)
    return [
      ...both(points(data.back.shellRight, 1094)),
      ...both(points(data.back.ear, 1094)),
    ];
  if (deg === 45 || deg === 30)
    return ["shell", "ear", "eye", "ridge", "mouth"].map((k) =>
      points(data.threeQuarter[k], 492),
    );
  if (deg !== 0) return [];
  return [
    ...both(sides),
    ...both(ears),
    ...(features
      ? [
          ...both(points(f.eyeUpper, 197)),
          ...both(points(f.eyeLower, 197)),
          ...both(points(f.brow, 197)),
          points(f.lips, 197),
          [
            [-2, 59],
            [2, 59],
          ],
        ]
      : []),
  ];
}
export function draw(svg, deg, zoom = 1) {
  svg.setAttribute(
    "viewBox",
    [-165 / zoom, -165 / zoom, 330 / zoom, 330 / zoom].join(" "),
  );
  svg.innerHTML = paths(deg)
    .map(
      (ps) =>
        '<polyline points="' +
        ps.map((p) => p.join(",")).join(" ") +
        '" stroke="#037f87" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".91"/>',
    )
    .join("");
}
