// The stream crossing. Keep these patches independent of the level seed and
// colliders so changing density never moves a tree or changes combat.
import * as T from "three";
import { scene, time, quality, eclipseLight, camera } from "../../src/render";
import url from "../textures/wisteria.webp?url";
const sheet = await new T.TextureLoader().loadAsync(url);
sheet.colorSpace = T.SRGBColorSpace;
const { sin, cos, PI, abs } = Math;

export function grove(
  height: (x: number, z: number) => number,
  path: (x: number, z: number) => number,
  channel: (x: number) => number,
  trees: number[][],
) {
  let seed = 43127;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const batches: T.Matrix4[][] = [[], [], [], []],
    colors: T.Color[][] = [[], [], [], []];
  const obj = new T.Object3D();
  const put = (
    tile: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    tint: number,
    lean = 0,
  ) => {
    obj.position.set(x, y, z);
    obj.rotation.set(lean, yaw, (random() - 0.5) * 0.19, "YXZ");
    obj.scale.set(w, h, 1);
    obj.updateMatrix();
    batches[tile].push(obj.matrix.clone());
    colors[tile].push(new T.Color(tint).multiplyScalar(0.89 + random() * 0.24));
  };
  // Layered, overlapping sprays along the drip line around each trunk.
  function shrub(x: number, y: number, z: number, r: number, n: number) {
    for (let j = 0; j < n; j++) {
      const a = j * 2.4,
        d = r * (0.12 + 0.78 * random());
      const s = r * (0.79 + random() * 0.69);
      put(
        0,
        x + d * cos(a),
        y + s * 0.23,
        z + d * sin(a),
        s,
        s * (0.71 + 0.37 * random()),
        -a,
        0.56 * r > d ? 0x95c4bd : 0xbfe4bf,
        -0.28,
      );
    }
  }
  for (const [x, z] of trees) {
    if (abs(x) > 20 || z > 8 || z < -26) continue;
    const y = height(x, z),
      local = abs(x) < 11;
    const scale = local ? 1.2 : 1;
    shrub(x, y, z, 1.17, 12);
    // Cover the exposed silhouette as well as the skirt of the canopy.
    if (local)
      for (let j = 0; j < 18; j++) {
        const a = j * 2.4,
          d = 3.39 + random() * 0.59;
        put(
          0,
          x + cos(a) * d,
          y + 5.54 + 1.99 * random(),
          z + sin(a) * d,
          3.05,
          2.84,
          PI / 2 - a,
          0xb5ddbe,
          -0.17,
        );
      }
    for (let j = 0; j < (local ? 53 : 19); j++) {
      const a = j * 2.4,
        d = (1.05 + random() * 2.19) * scale,
        py = y + (5.07 + random() * 1.05 - d * 0.51) * scale;
      const px = x + cos(a) * d,
        pz = z + sin(a) * d,
        rot = PI * 0.5 - a + (random() - 0.5) * 1.16;
      const w = (1.44 + random() * 1.72) * scale;
      put(0, px, py, pz, w, w * 0.86, rot, 0xbce3c6, -0.37);
      if (local && j % 3 === 0) {
        put(
          1,
          px,
          py - w * 0.37,
          pz,
          w * 0.73,
          w * (0.71 + 0.34 * random()),
          rot,
          0xf9f0ff,
        );
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (const [x, z, h] of [
      [4.8, -12, sign < 0 ? 6.6 : 3.3],
      [5.5, -21, 5.4],
    ]) {
      const base = height(sign * x, z);
      for (let j = 0; j < 7; j++) {
        const a = (j * PI * 2) / 7,
          w = 1.03 + 0.46 * random(),
          height = w * (1 + random() * 0.95);
        put(
          1,
          sign * x + 0.963 * sin(a),
          base + h + 0.55 - height * 0.5,
          z + 0.963 * cos(a),
          w,
          height,
          a,
          0xeeefff,
          0.041,
        );
      }
      shrub(sign * x, base + 0.03, z + 0.34, 0.75, 10);
    }
  }
  // The low bank is planted in clusters. Gaps between them leave water,
  // landing space and the curved stone footpath easy to distinguish.
  for (let i = 0; i < 56; i++) {
    const x = random() * 31 - 15.5,
      z = channel(x) + (i % 2 ? 1 : -1) * (2.49 + random() * 0.68);
    if (abs(x + 1.45) < 3.58) continue;
    shrub(x, height(x, z) - 0.18, z, 0.44 + random() * 0.59, 4);
  }
  for (let i = 0; i < 2520; i++) {
    const x = random() * 26 - 13,
      z = -22 + random() * 28,
      y = height(x, z),
      d = path(x, z),
      bank = abs(z - channel(x));
    if (
      bank < 2.09 ||
      (abs(z + 5.8) < 3.69 && abs(x + 1.45) < 2.26) ||
      d < 1.19 + random() * 0.48 ||
      y < -0.59
    )
      continue;
    const band = sin(x * 1.81 + sin(z * 1.92)) + cos(z * 1.4 + x);
    const bloom =
      (band > 0.69 && random() < 0.68) || (d < 2.3 && random() < 0.21);
    const h = (0.235 + random() * 0.276) * (bloom ? 1.12 : 1);
    const tint = band < -0.57 ? 0x71bdb5 : bloom ? 0xfffefa : 0x9edaad;
    put(
      bloom ? 2 : 3,
      x,
      y + h * 0.382,
      z,
      h * (1.3 + random() * 0.64),
      h,
      random() * PI,
      tint,
    );
  }
  const bushes = batches.map((batch, tile) => {
    const geometry = new T.PlaneGeometry(1, 1, 2, 2);
    const mat = new T.MeshBasicMaterial({
      map: sheet,
      alphaTest: 0.47,
      side: T.DoubleSide,
    });
    const mesh = new T.InstancedMesh(geometry, mat, batch.length);
    const uv = geometry.attributes.uv;
    // Keep the four UV regions separate when sampling across mip levels.
    for (let j = 0; j < uv.count; j++) {
      const x = uv.getX(j),
        y = uv.getY(j);
      uv.setXY(
        j,
        ((tile % 2) + x * 0.968 + 0.016) * 0.5,
        ((tile < 2 ? 1 : 0) + y * 0.942 + 0.03) * 0.5,
      );
      geometry.attributes.position.setZ(
        j,
        (1 - (2 * x - 1) ** 2) * 0.114 + (y - 0.5) ** 2 * 0.11,
      );
    }
    mat.customProgramCacheKey = () => "grove" + tile;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { clock: time, eclipseLight });
      s.vertexShader =
        "uniform float clock;varying float heightOnStem;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          `
       heightOnStem=position.y+.5;
       float weight=${tile === 1 ? "1.-heightOnStem" : "heightOnStem"};
       vec3 center=instanceMatrix[3].xyz;
       float gust=sin(center.x*.83+center.z*.64+clock*1.66)+.24*sin(center.x*4.+clock*3.46);
       transformed.x+=weight*weight*gust*${tile < 2 ? ".044" : ".131"};
       #include <project_vertex>
     `,
        );
      s.fragmentShader =
        "uniform float eclipseLight;varying float heightOnStem;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `
       #include <color_fragment>
       diffuseColor.rgb*=mix(vec3(.47,.72,.85),vec3(1.17,1.1,1.03),smoothstep(.0,.69,heightOnStem));
       diffuseColor.rgb*=mix(vec3(1.),vec3(.325,.235,.57),eclipseLight);
     `,
        );
    };
    batch.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colors[tile][i]);
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
    return mesh;
  });
  return () => {
    const far = Math.hypot(camera.position.x, camera.position.z + 7);
    bushes.forEach((m, i) => {
      m.visible = far < (i < 2 ? 44 : 32);
      m.count = Math.round(
        batches[i].length * (i < 2 ? [0.78, 1, 1] : [0.58, 0.89, 1])[quality],
      );
    });
  };
}
