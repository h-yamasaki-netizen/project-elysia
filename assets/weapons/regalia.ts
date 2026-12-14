import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mantle, brocade } from "../textures/astral";
import * as T from "three";
import { V, pi, time } from "../../src/actorContext";
const { sin, cos, abs } = Math;
const gold = 0xffc467,
  satin = 0x163a92,
  cream = 0xfff6dd,
  navy = 0x111438,
  sky = 0x5cedff;
function patch(
  parent: T.Object3D,
  cols: number,
  rows: number,
  fn: (u: number, v: number) => number[],
  lit = true,
) {
  const p: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    colors: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const [x, y, z, color] = fn(i / cols, j / rows);
      p.push(x, y, z);
      uv.push(i / cols, j / rows);
      colors.push(...new T.Color(color).toArray());
      const b = p.length / 3 - 1;
      if (i && j)
        idx.push(b - cols - 2, b - 1, b, b - cols - 2, b, b - cols - 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = { side: T.DoubleSide, vertexColors: true };
  const m = new T.Mesh(
    g,
    lit ? new T.MeshLambertMaterial(mat) : new T.MeshBasicMaterial(mat),
  );
  parent.add(m);
  m.castShadow = lit;
  m.userData.trim = true;
  return m;
}
function filigree(g: T.Object3D, x: number, y: number, z: number, r: number) {
  patch(
    g,
    8,
    5,
    (u, v) => {
      const a = u * 2 * pi,
        b = r * (0.06 + v) * (Math.round(8 * u) % 2 ? 0.29 : 1);
      return [
        x + b * cos(a),
        y + b * 1.37 * sin(a),
        z + r * (1 - v) * 0.48,
        v < 0.42
          ? u < 0.45
            ? 0x29a1d9
            : sky
          : v < 0.59
            ? navy
            : u < 0.42
              ? 0xffeaae
              : gold,
      ];
    },
    false,
  );
}
// Coalesce rigid ornaments in joint-local space. Blades, cloth panels and
// animated hem vertices stay independent of the immobile trim.
function batch(parent: T.Object3D, except: T.Mesh[] = []) {
  const buckets = [[], []] as T.Mesh[][];
  parent.traverse((o) => {
    if (
      o.parent !== parent &&
      !(o.parent?.userData.fixed && o.parent.parent === parent)
    )
      return;
    if (
      !(o instanceof T.Mesh) ||
      !o.userData.trim ||
      except.includes(o) ||
      o.material.map
    )
      return;
    buckets[+(o.material instanceof T.MeshLambertMaterial)].push(o);
  });
  parent.updateWorldMatrix(true, true);
  const inv = parent.matrixWorld.clone().invert();
  for (const all of buckets) {
    if (all.length < 2) continue;
    const parts = all.map((m) =>
      m.geometry.applyMatrix4(
        new T.Matrix4().multiplyMatrices(inv, m.matrixWorld),
      ),
    );
    const group = new T.Mesh(mergeGeometries(parts), all[0].material);
    group.castShadow = all[0].castShadow;
    parent.add(group);
    for (const m of all) {
      m.removeFromParent();
      m.geometry.dispose();
      if (m !== all[0]) (m.material as T.Material).dispose();
    }
  }
}
function medallion(
  base: T.Object3D,
  x: number,
  y: number,
  z: number,
  r: number,
) {
  const holder = new T.Group();
  holder.userData.fixed = true;
  base.add(holder);
  holder.position.set(x, y, z);
  patch(
    holder,
    48,
    8,
    (u, v) => {
      const a = u * 2 * pi,
        radius = r * (0.76 + 0.24 * v);
      return [
        cos(a) * radius,
        sin(a) * radius,
        r * 0.09 * sin(v * pi),
        v < 0.48 ? 0xffefa5 : 0xbf853f,
      ];
    },
    false,
  );
  patch(
    holder,
    24,
    3,
    (u, v) => [
      cos(u * 2 * pi) * v * r * 0.8,
      sin(u * 2 * pi) * v * r * 0.8,
      0,
      navy,
    ],
    false,
  );
  filigree(holder, 0, 0, 0.003, r * 1.24);
}

export function costume(bone: (n: string) => T.Object3D) {
  const hips = bone("hips"),
    head = bone("head");
  const panels: T.Group[] = [],
    blades: T.Group[] = [];
  const chest = bone("upperChest");
  const map = brocade();
  const hems: T.Mesh[] = [];
  // Bell-shaped, knife-pleated star chart and its underskirt.
  for (let layer = 0; layer < 2; layer++) {
    const outer = layer === 0;
    const m = patch(hips, 144, 16, (u, v) => {
      const a = (u - 0.5) * 2 * pi,
        f = cos(16 * a + v * 0.34);
      const r = 0.137 + 0.15 * v + 0.019 * f * v - layer * 0.014;
      return [
        sin(a) * r,
        0.091 - v * (0.419 + 0.009 * f + 0.025 * layer + 0.026 * (1 - cos(a))),
        cos(a) * r * 0.855,
        outer ? (f < -0.12 ? 0xa8a4c4 : 0xfffaff) : v > 0.96 ? 0x36406a : navy,
      ];
    });
    if (outer) (m.material as T.MeshLambertMaterial).map = map;
    hems.push(m);
  }
  // Two independent, overlapping white petal panels.
  for (let layer = 0; layer < 2; layer++) {
    const m = patch(hips, 48, 36, (u, v) => {
      const a = 0.045 + u * 2.08 + v * 0.38,
        f = cos(9 * a);
      const r = 0.153 + v * (0.08 + 0.091 * u + 0.006 * f) + layer * 0.011;
      const hem = 0.192 + 0.151 * u + 0.02 * f - 0.089 * layer;
      const edge = abs(v - 0.94);
      return [
        -sin(a) * r,
        0.098 - v * hem,
        cos(a) * r * 0.91,
        v > 0.977 || u < 0.011
          ? navy
          : edge < 0.015 ||
              u < 0.037 ||
              abs(v - 0.878) < 0.012 ||
              abs(v - 0.83 - 0.038 * f) < 0.012
            ? gold
            : f < -0.35
              ? 0xb8bedd
              : 0xfff8ef,
      ];
    });
    hems.push(m);
  }
  // Dual polished belt rims, interlaced sash and brass astrolabe.
  patch(hips, 96, 18, (u, v) => {
    const a = u * 2 * pi,
      r = 0.129 + 0.02 * v + 0.002 * cos(pi * v);
    return [
      sin(a) * r,
      0.176 - 0.095 * v - 0.018 * cos(a) * cos(a),
      cos(a) * r * 0.895,
      v < 0.08 || v > 0.92 || abs(v - 0.21) < 0.023 ? gold : navy,
    ];
  });
  for (const s of [-1, 1])
    patch(hips, 54, 10, (u, v) => {
      const a = u * pi,
        r = 0.163 - 0.019 * u;
      return [
        s * sin(a) * r,
        0.129 - 0.042 * v - 0.069 * sin(2 * a),
        r * cos(a) * 0.89,
        v < 0.13 || v > 0.87 ? gold : v < 0.25 ? 0x87644d : 0x2e3763,
      ];
    });
  medallion(hips, -0.013, 0.094, 0.157, 0.05);
  for (let l = 0; l < 2; l++)
    patch(hips, 32, 4, (u, v) => {
      const a = 0.045 + u * 1.24,
        r = 0.167 + 0.038 * sin(pi * u);
      return [
        r * sin(a),
        0.087 - 0.005 * v - (0.054 + 0.036 * l) * sin(pi * u),
        r * cos(a) * 0.91,
        Math.round(u * 32) % 2 ? 0xa66028 : gold,
      ];
    });
  // Moulded standing collar and double shoulder cape.
  patch(chest, 86, 40, (u, v) => {
    const a = u * 2 * pi,
      r = 0.05 + 0.025 * v;
    return [
      r * sin(a),
      0.166 - 0.126 * v - 0.012 * cos(a),
      r * cos(a),
      v < 0.031 ||
      v > 0.945 ||
      abs(v - 0.127) < 0.013 ||
      (abs(sin(a * 3)) < 0.088 && v < 0.41)
        ? gold
        : navy,
    ];
  });
  const cape = mantle();
  for (const s of [-1, 1])
    for (let l = 0; l < 2; l++) {
      const panel = patch(chest, 52, 28, (u, v) => {
        const a = u * pi,
          x = (0.06 + v * (0.155 + l * 0.014)) * sin(a);
        const r = 0.071 + v * 0.067;

        return [
          s * x,
          0.144 -
            0.098 * v -
            0.062 * abs(cos(a)) +
            0.022 * sin(pi * v) -
            l * 0.019,
          cos(a) * r,
          l ? (v > 0.96 ? gold : satin) : 0xffffff,
        ];
      });
      if (!l) (panel.material as T.MeshLambertMaterial).map = cape;
    }
  medallion(chest, 0, 0.042, 0.145, 0.032);
  for (const s of [-1, 1]) {
    const hand = bone(s > 0 ? "leftLowerArm" : "rightLowerArm");
    patch(hand, 26, 32, (u, v) => {
      const a = u * 2 * pi,
        r = 0.042 - 0.016 * v;
      return [
        s * (v * 0.19 + 0.014),
        cos(a) * r,
        sin(a) * r,
        abs(v - 0.07) < 0.027 ||
        abs(v - 0.92) < 0.029 ||
        abs(v - 0.45 - 0.21 * cos(2 * a)) < 0.025
          ? gold
          : navy,
      ];
    });
    const foot = bone(s > 0 ? "leftFoot" : "rightFoot");
    patch(foot, 28, 10, (u, v) => {
      const a = u * pi * 2,
        r = 0.034 + 0.004 * v;
      return [
        sin(a) * r,
        0.049 - 0.037 * v - 0.017 * cos(a),
        cos(a) * r - 0.004,
        v < 0.17 || v > 0.83 ? gold : navy,
      ];
    });
    medallion(foot, 0, 0.014, 0.035, 0.013);
  }
  for (const s of [-1, 1]) {
    const scarf = new T.Group();
    scarf.userData.fixed = true;
    hips.add(scarf);
    scarf.position.set(0, 0.123, -0.158);
    patch(scarf, 18, 22, (u, v) => {
      const b = u * 2 - 1;
      return [
        s * (0.03 + v * 0.177),
        v * (0.093 + b * 0.089),
        -0.039 * sin(pi * v) - 0.02 * cos(b * pi),
        abs(b) > 0.877 || v > 0.91 ? gold : abs(b) < 0.11 ? sky : navy,
      ];
    });
    filigree(scarf, 0, 0, -0.056, 0.057);
    scarf.rotation.y = pi;
    const t = new T.Group();
    panels.push(t);
    hips.add(t);
    t.position.set(s * 0.114, 0.092, -0.108);
    patch(t, 24, 48, (u, v) => {
      const b = u * 2 - 1,
        w = (0.045 + 0.042 * sin(pi * v)) * (1 - 0.6 * v ** 4);
      return [
        s * (v * 0.175 + b * w + 0.032 * sin(v * 6)),
        -v * (0.827 - 0.22 * abs(b)),
        -0.19 * v - 0.056 * sin(pi * v) + 0.05 * b * b,
        abs(b) > 0.935 || abs(v - 0.89) < 0.025
          ? gold
          : abs(b) > 0.845
            ? cream
            : abs(b) < 0.06
              ? sky
              : satin,
      ];
    });
    // Crescent hair clips, layered enamel feathers and chains
    const pin = new T.Group();
    pin.userData.fixed = true;
    head.add(pin);
    pin.position.set(s * 0.103, 0.092, 0.062);
    pin.scale.set(0.69, 0.79, 0.8);
    pin.rotation.y = s * 0.43;
    for (let i = 0; i < 3; i++)
      patch(pin, 8, 16, (u, v) => {
        const b = u * 2 - 1;
        return [
          s * ((0.084 - 0.007 * i) * v + b * 0.024 * sin(v * pi)),
          v * (0.104 - i * 0.043) + sin(pi * v) * 0.033,
          0.014 * i + 0.03 * v,
          abs(b) > 0.87 ? gold : i === 1 ? navy : satin,
        ];
      });
    filigree(pin, 0, 0, 0.039, 0.033);
    patch(pin, 4, 14, (u, v) => [
      (u - 0.5) * 0.007,
      -v * 0.105,
      0.021 + v * 0.017,
      gold,
    ]);
    filigree(pin, 0, -0.106, 0.039, 0.014);
    patch(t, 12, 28, (u, v) => [
      s * (0.003 + v * 0.206 + 0.02 * sin(v * 7) + (u - 0.5) * 0.055),
      -0.693 * v + 0.045 * abs(u - 0.5),
      -0.063 - v * 0.24,
      u < 0.1 || u > 0.9 ? gold : sky,
    ]);
    for (let a = 0; a < 2; a++) {
      const len = 0.11 + 0.029 * a;
      patch(
        pin,
        4,
        24,
        (u, v) => [
          s * (0.019 + a * 0.019 + 0.018 * v) + (u - 0.5) * 0.004,
          -v * len,
          0.021 + 0.036 * v,
          Math.round(v * 24) % 3 === 0 ? 0xffefad : 0xf3b74a,
        ],
        false,
      );
      patch(pin, 10, 12, (u, v) => {
        const r = 0.003 + 0.004 * v;
        return [
          s * (0.037 + a * 0.019) + r * cos(u * 2 * pi),
          -len - 0.036 * v,
          0.056 + r * sin(u * pi * 2),
          v < 0.18 ? navy : v > 0.87 ? 0xffeda1 : gold,
        ];
      });
    }
    const hand = bone(s > 0 ? "leftHand" : "rightHand"),
      blade = new T.Group();
    hand.add(blade);
    blade.position.set(s * 0.075, -0.018, 0);
    blades.push(blade);
    // Blade axis is local +Y, with a curved fuller, raised spine and two quillons
    patch(
      blade,
      12,
      42,
      (u, v) => {
        const a = u * 2 * pi,
          w =
            (0.022 + 0.015 * Math.exp(-((v - 0.16) ** 2) * 100)) * (1 - v ** 5);
        return [
          w * cos(a) + s * 0.093 * v * v,
          0.092 + 0.826 * v,
          0.011 * sin(a),
          abs(cos(a)) > 0.86 ? cream : abs(cos(a)) < 0.3 ? sky : 0x226fd6,
        ];
      },
      false,
    );
    patch(blade, 10, 18, (u, v) => [
      0.015 * cos(2 * pi * u),
      v * 0.251 - 0.144,
      0.015 * sin(2 * pi * u),
      v < 0.12 || v > 0.87 ? gold : navy,
    ]);
    for (const d of [-1, 1])
      patch(blade, 8, 18, (u, v) => [
        d * v * 0.097,
        0.093 + 0.08 * v * v + (u - 0.5) * (0.066 - 0.055 * v),
        0.02 * sin(pi * u),
        u < 0.23 || u > 0.77 ? gold : navy,
      ]);
    for (const d of [-1, 1]) {
      patch(
        blade,
        12,
        16,
        (u, v) => [
          d * (v * 0.057 + sin(pi * v) * 0.037) +
            (u - 0.5) * 0.024 * sin(pi * v),
          0.129 + v * 0.101,
          0.026 * sin(pi * v),
          u < 0.3 ? 0xd19f58 : gold,
        ],
        false,
      );
      const face = new T.Group();
      face.rotation.y = d === 1 ? 0 : pi;
      blade.add(face);
      filigree(face, 0, 0.126, 0.022, 0.038);
    }
  }
  const legs = [bone("rightUpperLeg"), bone("leftUpperLeg")];
  // Hem sweeps follow the leading thigh, leaving the waistband undisturbed.
  // Work from bind positions to avoid accumulation on paused frames.
  const fabric = hems.map((m) => {
    const pos = m.geometry.getAttribute("position");
    const rest = pos.clone();
    const weights = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = rest.getX(i),
        z = rest.getZ(i);
      weights[i * 3] = T.MathUtils.smoothstep(x, -0.114, 0.114);
      weights[i * 3 + 1] = T.MathUtils.smoothstep(z, -0.16, 0.16);
      weights[i * 3 + 2] = T.MathUtils.smoothstep(
        0.083 - rest.getY(i),
        0.008,
        0.31,
      );
    }
    return { pos, rest, weights };
  });
  for (const p of panels) batch(p);
  batch(hips, hems);
  batch(chest);
  batch(head);
  for (const side of ["left", "right"]) {
    batch(bone(side + "Foot"));
    batch(bone(side + "LowerArm"));
  }
  function drape(speed: number) {
    const [r, l] = legs.map((o) =>
      T.MathUtils.clamp(
        new T.Euler().setFromQuaternion(o.quaternion, "YXZ").x,
        -1.4,
        0.84,
      ),
    );
    const drive = Math.min(1, speed / 6);
    const breeze = 0.02 * sin(time.value * 2.19) + drive * 0.18;
    for (const { pos, rest: restP, weights: w } of fabric) {
      for (let i = 0; i < pos.count; i++) {
        const x = restP.getX(i),
          y = restP.getY(i) + 0.035,
          z = restP.getZ(i);
        const thigh = r + (l - r) * w[i * 3],
          front = w[i * 3 + 1],
          hem = w[i * 3 + 2];
        const a =
          hem *
          (Math.min(0, thigh + 0.37) * front +
            Math.max(0, thigh - 0.22) * (1 - front) +
            breeze * (1 - front));
        const c = cos(a),
          s = sin(a);
        pos.setXYZ(
          i,
          x * (1 + hem * 0.11 * abs(thigh)),
          y * c - z * s - 0.035,
          z * c + y * s,
        );
      }
      pos.needsUpdate = true;
    }
  }
  return {
    blades,
    update(
      speed: number,
      a: number,
      flare: number,
      first: boolean,
      twin: boolean,
    ) {
      drape(speed);
      for (const [i, t] of panels.entries()) {
        t.rotation.x =
          0.11 +
          0.6 * Math.min(1, speed / 6) +
          0.12 * sin(time.value * 3 + i) +
          0.3 * sin(a * pi);
        t.rotation.z = 0.09 * sin(time.value * 4 + i);
        const s = i ? 1 : -1,
          b = blades[i],
          f = sin(a * pi);
        const edge = b.children[0] as T.Mesh<
          T.BufferGeometry,
          T.MeshBasicMaterial
        >;
        edge.material.color.setRGB(1 + flare * 4, 1 + flare * 1.8, 1 + flare);
        if ((twin || (first && i === 0)) && a > 0) {
          const extend =
            T.MathUtils.smoothstep(a, 0.04, twin ? 0.19 : 0.28) *
            (1 - T.MathUtils.smoothstep(a, twin ? 0.724 : 0.61, 0.98));
          b.rotation.set(
            -0.53 * (1 - extend),
            0,
            -s * (0.64 + extend * 0.9),
            "ZXY",
          );
        } else
          b.rotation.set(
            -0.53 + f * 1.21 + flare * 0.45,
            0,
            s * (-0.61 + f * 0.5),
            "ZXY",
          );
      }
    },
  };
}
