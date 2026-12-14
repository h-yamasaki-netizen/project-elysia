import { grove } from "./grove";
import { surface } from "../textures/detail";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import {
  scene,
  camera,
  V,
  pi,
  time,
  quality,
  eclipseLight,
} from "../../src/render";
await R.init();
export const world = new R.World({ x: 0, y: 0, z: 0 });
const controller = world.createCharacterController(0.025);
export function body(r: number) {
  return world.createCollider(R.ColliderDesc.capsule(0.38, r).setSensor(true));
}
export function move(p: T.Vector3, b: R.Collider, d: T.Vector3) {
  if (d.lengthSq() < 1e-16) return;
  b.setTranslation({ x: p.x, y: p.y + 0.8, z: p.z });
  controller.computeColliderMovement(b, d, R.QueryFilterFlags.EXCLUDE_SENSORS);
  const a = controller.computedMovement();
  p.x = T.MathUtils.clamp(p.x + a.x, -36, 36);
  p.z = T.MathUtils.clamp(p.z + a.z, -50, 22);
  p.y = height(p.x, p.z);
}
let seed = 121;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const { sin, cos, abs, pow } = Math;
function channel(x: number) {
  return -5.8 + 1.1 * sin((x + 1.45) * 0.31);
}
const bridgeX = -1.45;
function bed(x: number, z: number) {
  const d = abs(z - channel(x)),
    dry =
      0.34 * sin(z * 0.28) +
      (0.55 * sin(x * 0.42 + z * 0.18) +
        1.31 * cos(z * 0.23 + x * 0.14) +
        0.65 * sin(x * 0.7)) *
        Math.min(1, (x * x) / 120) +
      Math.max(0, -z - 15) * 0.077;
  return T.MathUtils.lerp(
    -1.15 + 0.05 * cos(x * 4),
    dry,
    T.MathUtils.smoothstep(d, 1.35, 3.65),
  );
}
function deck(z: number) {
  return -0.29 + 0.64 * (1 - ((z + 5.8) / 3.44) ** 2);
}
export function height(x: number, z: number) {
  const ground = bed(x, z);
  return abs(x - bridgeX) < 1.94 && abs(z + 5.8) < 3.5
    ? Math.max(deck(z), ground)
    : ground;
}
function path(x: number, z: number) {
  return (
    abs(x - 1.65 * sin(z * 0.25)) + 0.21 * sin(3 * x + z) + 0.12 * cos(4 * z)
  );
}
const geo = new T.PlaneGeometry(108, 112, 294, 288)
    .rotateX(-pi / 2)
    .translate(0, 0, -13),
  pos = geo.attributes.position,
  colors = [];
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i),
    z = pos.getZ(i);
  pos.setY(i, bed(x, z));
  colors.push(
    1 - T.MathUtils.smoothstep(path(x, z) + rand() * 0.41, 0.7, 2.15),
    0.5 + 0.25 * sin(0.64 * x + 0.3 * z) + rand() * 0.19,
    rand(),
  );
}
geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
// Retain all samples through the creek and path; coarsen only the smooth
// outer hills. Neighbouring rows share the same indices, without LOD cracks.
const gridX = Array.from({ length: 295 }, (_, i) => i).filter(
  (i) => Math.abs(pos.getX(i)) < 12 || i % 3 === 0,
);
const gridZ = Array.from({ length: 289 }, (_, i) => i * 295).filter(
  (i) => Math.abs(pos.getZ(i) + 6) < 7 || i % 3 === 0,
);
const index: number[] = [];
for (let i = 1; i < gridZ.length; i++)
  for (let j = 1; j < gridX.length; j++) {
    const a = gridZ[i - 1] + gridX[j - 1],
      b = gridZ[i] + gridX[j - 1],
      c = gridZ[i] + gridX[j],
      d = gridZ[i - 1] + gridX[j];
    index.push(a, b, d, b, c, d);
  }
geo.setIndex(index);
geo.computeVertexNormals();
// Three deterministic seamless detail maps, sampled at different world scales.
const turf = new T.MeshLambertMaterial({ vertexColors: true });
turf.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, {
    grassMap: surface(17, 0.24, rand),
    sandMap: surface(4, 0.19, rand),
    rockMap: surface(9, 0.31, rand),
  });
  s.vertexShader =
    "varying vec3 land;varying float slope;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nland=position;slope=normal.y;",
    );
  s.fragmentShader =
    "varying vec3 land; varying float slope;uniform sampler2D grassMap,sandMap,rockMap;\n" +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `
 vec2 q=land.xz;
 vec3 green=mix(vec3(.013,.135,.147),vec3(.283,.54,.092),vColor.g)*texture2D(grassMap,q*.45).rgb;
 vec3 dirt=mix(vec3(.278,.155,.141),vec3(.735,.527,.31),vColor.g)*texture2D(sandMap,q*.27).rgb;
 vec3 rock=vec3(.29,.31,.39)*texture2D(rockMap,q*.35).rgb;
 diffuseColor.rgb=mix(mix(green,dirt,vColor.r),rock,max(1.-smoothstep(.67,.93,slope),1.-smoothstep(-.86,-.4,land.y)));
 float m=sin(q.x*2.12+q.y*.82)+.4*cos(q.x*7.-q.y*4.20)+.24*sin(q.y*12.+q.x*2.);
 float bank=.5+.5*sin(q.x*.49+sin(q.y*1.22)+q.y*.2);
 float fleck=smoothstep(.58,.92,bank+.13*m);
 diffuseColor.rgb*=mix(vec3(.605,.79,.949),vec3(1.15,1.11,.94),.24+.49*bank+.26*fleck);
 float edge=smoothstep(.12,.72,vColor.r)*(1.-smoothstep(.69,.98,vColor.r));
 diffuseColor.rgb*=1.-.234*edge;
 float foot=min(length(q-vec2(-7.7,-2.4)),length(q-vec2(8.6,-10.5)));
 float pillar=length(vec2(abs(q.x)-4.8,q.y+12.));
 diffuseColor.rgb*=mix(.44,1.,smoothstep(.81,2.32,min(foot*.54,pillar)));
 `,
    );
};
const ground = new T.Mesh(geo, turf);
ground.receiveShadow = true;
scene.add(ground);
const stream = new T.PlaneGeometry(90, 5.2, 220, 16).rotateX(-pi / 2);
const waterPos = stream.attributes.position;
for (let i = 0; i < waterPos.count; i++)
  waterPos.setXYZ(
    i,
    waterPos.getX(i),
    -0.615,
    waterPos.getZ(i) + channel(waterPos.getX(i)),
  );
const water = new T.Mesh(
  stream,
  new T.ShaderMaterial({
    uniforms: { time, eclipseLight },
    vertexShader: `
 varying vec3 p;uniform float time;
 void main(){p=position;p.y+=.016*sin(p.x*3.+time*2.+p.z*4.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `
 varying vec3 p;uniform float time,eclipseLight;
 void main(){
 vec2 q=vec2(p.x-time*.7,p.z);
 q+=.11*vec2(sin(q.y*3.2+sin(q.x*3.5)),sin(q.x*3.3+sin(q.y*3.6)));
 float h=sin(q.y*16.+sin(q.x*3.4)+time*1.4)+sin(q.x*5.+q.y*29.+time);
 float depth=1.-smoothstep(.6,2.18,abs(p.z+5.8-1.1*sin((p.x+1.45)*.31)));
 vec3 n=normalize(vec3(h*.043,1.,.06*cos(q.y*22.+q.x*4.)));
 vec3 ray=reflect(normalize(p-cameraPosition),n);
 vec3 c=mix(vec3(.012,.19,.29),vec3(.10,.7,.68),.91-.81*depth+.065*h);
 vec3 sky=mix(vec3(.18,.42,.51),vec3(.53,.77,1.),smoothstep(.05,.45,ray.y));
 float rim=pow(1.-max(.0,ray.y),2.);
 c=mix(c,sky,.14+.69*rim)+vec3(.68,.94,1.)*smoothstep(1.79,1.99,h)+.33*(1.-depth);
 float rip=sin(q.y*34.+sin(q.x*1.3)*1.13+time)+cos(q.x*21.+q.y*89.-time);
 float reflected=sin(p.x*.479+.084*h)+.38*sin(p.x*1.57+.274*rip);
 c=mix(c,vec3(.033,.258,.251),.45*smoothstep(.35,.91,reflected));
 float bridge=1.-smoothstep(1.4,3.45,abs(p.x+1.45+.16*h));
 c*=1.-vec3(.71,.53,.34)*bridge;
 c+=vec3(.51,.78,.98)*(smoothstep(1.852,2.,rip)+.61*smoothstep(.67,.77,1.-depth+.061*rip));
 c*=mix(vec3(1.),vec3(.19,.115,.43),eclipseLight);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  }),
);
scene.add(water);
const rock = new T.DodecahedronGeometry(1),
  leaf = new T.IcosahedronGeometry(1, 0),
  trunk = new T.CylinderGeometry(0.56, 1, 1, 9),
  stone = new T.BoxGeometry(),
  column = new T.CylinderGeometry(0.86, 1, 1, 12);
const petal = new T.BufferGeometry(),
  petals = [];
for (let j = 0; j < 5; j++) {
  const a = j * pi * 0.4;
  petals.push(
    0,
    0,
    0,
    cos(a - 0.51),
    0.36,
    sin(a - 0.51),
    cos(a + 0.51),
    0.36,
    sin(a + 0.51),
  );
  petals.push(
    cos(a - 0.51),
    0.36,
    sin(a - 0.51),
    cos(a) * 1.26,
    0.45,
    sin(a) * 1.26,
    cos(a + 0.51),
    0.36,
    sin(a + 0.51),
  );
}
petals.push(0, 0, 0, 0.087, -6, 0, -0.09, -6, 0);
petal.setAttribute("position", new T.Float32BufferAttribute(petals, 3));
petal.computeVertexNormals();
const blade = new T.BufferGeometry();
blade.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    [
      -0.5, 0, 0, 0.42, 0, 0, 1.5, 1, 0, 0, 0, -0.46, 0, 0, 0.45, 0, 0.88, -1.8,
      -0.5, 0, 0.15, 0.1, 0, 0.41, -1.65, 0.69, 0.1,
    ],
    3,
  ),
);
blade.computeVertexNormals();
const batches = new Map<T.BufferGeometry, [T.Matrix4, T.Color][]>(),
  obj = new T.Object3D();
function put(
  g: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  l = w,
  rz = 0,
  ry = 0,
) {
  if (
    (g === blade || g === petal) &&
    abs(z + 5.8) < 3.67 &&
    abs(x - bridgeX) < 2.34
  )
    return;
  obj.position.set(x, y, z);
  obj.rotation.set(0, ry, rz);
  obj.scale.set(w, h, l);
  obj.updateMatrix();
  if (!batches.has(g)) batches.set(g, []);
  batches.get(g)!.push([obj.matrix.clone(), new T.Color(c)]);
}
function block(x: number, z: number, r: number, h: number) {
  world.createCollider(
    R.ColliderDesc.cylinder(h / 2, r).setTranslation(
      x,
      height(x, z) + h / 2 - 0.3,
      z,
    ),
  );
}
export const trees: number[][] = [];
function tree(x: number, z: number, s: number) {
  const y = height(x, z);
  trees.push([x, z]);
  block(x, z, 0.39 * s, 4 * s);
  put(trunk, 0x634239, x, y + 2 * s, z, 0.48 * s, 4.8 * s, 0.48 * s, 0.09);
  // Buttressed trunk and exposed roots on the inner bank.
  if (abs(x) < 13)
    for (let i = 0; i < 7; i++) {
      let a = i * 2.4;
      put(
        trunk,
        0x634239,
        x + 0.51 * s * cos(a),
        y + 0.23 * s,
        z + 0.51 * s * sin(a),
        0.244 * s,
        1.55 * s,
        0.214 * s,
        0.96,
        -a,
      );
    }
  for (let i = 0; i < 6; i++) {
    let a = i * 2.4,
      r = i == 0 ? 0 : 1.65 * s,
      dx = cos(a) * r,
      dz = sin(a) * r,
      cy = y + (i == 0 ? 5.9 : 4 + rand()) * s;
    put(
      trunk,
      0x75503c,
      x + dx * 0.5,
      cy - 1.17 * s,
      z + dz * 0.5,
      0.19 * s,
      3 * s,
      0.19 * s,
      -0.65,
      -a,
    );
    for (let j = 0; j < 10; j++) {
      const u = (rand() - 0.5) * 2 * s,
        v = (rand() - 0.5) * 2 * s,
        f = rand(),
        size = (0.57 + rand() * 0.76) * s;
      put(
        leaf,
        [0x17475b, 0x1e6c5c, 0x44974d, 0x9abc49][Math.floor(f * 4)],
        x + dx + u,
        cy + (f - 0.52) * s,
        z + dz + v,
        size,
        size * 0.75,
        size,
        0.3 * rand(),
        rand() * 6,
      );
    }
  }
}
for (let i = 0; i < 120; i++) {
  let x = (rand() - 0.5) * 100,
    z = rand() * 85 - 56;
  if (abs(z - channel(x)) > 2.5 && abs(x) > 10 && Math.hypot(x, z) > 14)
    tree(x, z, 0.62 + rand() * 0.92);
}
tree(-7.7, -2.4, 1.17);
tree(8.6, -10.5, 1.23);
tree(10, 4, 1.2);
tree(-9, -22, 1.24);
for (let i = 0; i < 75; i++) {
  let x = (rand() - 0.5) * 82,
    z = rand() * 72 - 50,
    s = 0.35 + rand() * 1.86;
  if (abs(x) < 5 || abs(z - channel(x)) < 2.8) continue;
  block(x, z, s * 0.76, s * 1.6);
  put(rock, 0x889594, x, height(x, z), z, s, s * 1.06, s, 0.26, rand() * 6);
  put(
    rock,
    0x88ac47,
    x,
    height(x, z) + s * 0.59,
    z,
    s * 0.85,
    s * 0.48,
    s * 0.82,
  );
}
for (let i = 0; i < 108; i++) {
  const a = i * 2.4,
    x = cos(a) * (53 + rand() * 20),
    z = -10 + sin(a) * (57 + rand() * 25),
    h = 6 + rand() * 13 + 9 * abs(sin(a * 3));
  put(rock, 0x51739b, x, -1, z, 8 + rand() * 9, h, 12, rand() * 0.3, a);
  if (h > 21)
    put(rock, 0xeefaff, x - h * 0.03, h * 0.685, z, 7, h * 0.32, 7, 0.09, a);
}
const ivory = 0xe3d6b5,
  gold = 0xc79044;
function tower(x: number, z: number, h: number, r = 0.75) {
  const y = height(x, z);
  block(x, z, r * 1.2, h);
  put(column, ivory, x, y + h * 0.49, z, r, h, r);
  for (const [dy, s, t, c] of [
    [0.2, 1.4, 0.75, 0xacaa9e],
    [0.66, 1.23, 0.18, ivory],
    [1, 1.02, 0.11, gold],
    [h - 0.62, 0.98, 0.13, gold],
    [h - 0.27, 1.12, 0.35, ivory],
    [h, 1.24, 0.22, ivory],
  ]) {
    put(column, c, x, y + dy, z, r * s, t, r * s);
  }
  for (let j = 0; j < 9; j++)
    put(
      rock,
      0x759e43,
      x + r * (rand() - 0.5) * 2,
      y + h + 0.1 - rand() ** 4 * 0.73,
      z + r * 0.91,
      0.21,
      0.25 + rand() * 0.52,
      0.25,
    );
  for (let j = 0; j < 8; j++)
    put(
      stone,
      0xc1b99f,
      x + 0.925 * r * cos((j * pi) / 4),
      y + h / 2,
      z + 0.925 * r * sin((j * pi) / 4),
      0.075,
      h - 1.46,
      0.075,
    );
  put(stone, gold, x, y + h * 0.64, z + r, 0.48, 0.48, 0.09, pi / 4);
  put(stone, 0x57faff, x, y + h * 0.64, z + r + 0.06, 0.31, 0.31, 0.08, pi / 4);
}
for (let side of [-1, 1]) {
  tower(side * 4.8, -12, side < 0 ? 6.6 : 3.3);
  tower(side * 5.5, -21, 5.4);
  tower(side * 7, -34, 10, 1.18);
  tower(side * 10, -37, 7, 1);
  for (let i = 0; i < 7; i++)
    tower(side * (15 + rand() * 12), -42 + i * 8, 2 + rand() * 8);
  for (let i = 0; i < 5; i++)
    put(
      stone,
      ivory,
      side * (7 + i * 1.6),
      height(side * 7, -34) + 9.5 - i * 0.15,
      -34,
      1.65,
      1,
      1.6,
    );
}
const halo = new T.Group();
halo.position.set(0, 8.6, -36);
scene.add(halo);
for (let i = 0; i < 3; i++) {
  const ring = new T.Mesh(
    new T.TorusGeometry([5, 4.54, 3.85][i], [0.38, 0.1, 0.06][i], 8, 80),
    i === 2
      ? new T.MeshBasicMaterial({ color: 0x78ffff })
      : new T.MeshLambertMaterial({ color: i ? gold : ivory }),
  );
  halo.add(ring);
}
for (let i = 0; i < 12; i++) {
  let a = (i * pi) / 6;
  put(stone, gold, 5 * cos(a), 8.6 + 5 * sin(a), -36, 1, 0.82, 1, a + 0.78);
}
const crystal = new T.Mesh(
  new T.OctahedronGeometry(1),
  new T.MeshStandardMaterial({
    color: 0x00cfff,
    emissive: 0x009fbd,
    flatShading: true,
  }),
);
crystal.scale.y = 2.55;
halo.add(crystal);
for (let j = -8; j <= 8; j++) {
  const z = -5.8 + j * 0.41,
    h = deck(z);
  // Aged twin gold inlays ending at a compass rose at the crest.
  for (const s of [-1, 1]) {
    put(
      stone,
      0xab7e45,
      bridgeX + s * 1.411,
      h + 0.001,
      z,
      0.038,
      0.022,
      0.403,
    );
    put(
      stone,
      0x45576b,
      bridgeX + s * 1.477,
      h + 0.001,
      z,
      0.076,
      0.022,
      0.403,
    );
  }
  for (let i = -2; i <= 2; i++)
    put(
      stone,
      (i + j) % 3 === 0 ? 0xb6abb1 : 0xd3c9b6,
      bridgeX + i * 0.78,
      h - 0.15,
      z,
      0.769,
      0.29,
      0.406,
      0,
    );
  for (const side of [-1, 1]) {
    const x = bridgeX + side * 1.97;
    put(stone, 0x908795, x, h - 0.32, z, 0.32, 0.86, 0.407);
    put(stone, ivory, x, h + 0.142, z, 0.39, 0.135, 0.409);
    // Short contrasting seams follow the curved span of the bridge.
    put(stone, 0xb88242, x - side * 0.19, h + 0.193, z, 0.038, 0.029, 0.397);
    if (j % 4 !== 0) {
      put(stone, 0x536880, x, h + 0.123, z, 0.428, 0.109, 0.368);
      put(stone, 0xdec57e, x, h + 0.191, z, 0.446, 0.034, 0.367);
    }
    if (j % 4 === 0) {
      block(x, z, 0.23, 1.1);
      put(stone, 0xaaa5ad, x, h + 0.365, z, 0.39, 0.72, 0.39);
      put(stone, gold, x, h + 0.68, z, 0.43, 0.074, 0.43);
      put(stone, ivory, x, h + 0.79, z, 0.49, 0.16, 0.49);
      put(column, 0x465e85, x, h + 0.261, z, 0.289, 0.142, 0.289);
      put(column, gold, x, h + 0.347, z, 0.286, 0.048, 0.286);
      put(column, gold, x, h + 0.862, z, 0.203, 0.055, 0.203);
      put(
        stone,
        0x485072,
        x,
        h + 0.506,
        z + 0.195,
        0.172,
        0.172,
        0.035,
        pi / 4,
      );
      put(
        stone,
        0xf6c675,
        x,
        h + 0.506,
        z + 0.217,
        0.084,
        0.084,
        0.024,
        pi / 4,
      );
      put(rock, 0x34cee9, x, h + 1.061, z, 0.113, 0.234, 0.113);
      for (let side of [-1, 1])
        put(
          stone,
          gold,
          x + side * 0.146,
          h + 0.993,
          z,
          0.043,
          0.271,
          0.044,
          -side * 0.311,
        );
    }
  }
}
for (let k = 0; k < 24; k++) {
  const a = (k * pi) / 12;
  put(
    stone,
    0xb38d4d,
    bridgeX + 0.913 * cos(a),
    deck(-5.8 + 0.913 * sin(a)) + 0.015,
    -5.8 + 0.913 * sin(a),
    0.052,
    0.028,
    0.236,
    0,
    -a,
  );
}
for (let k = 0; k < 8; k++) {
  const a = (k * pi) / 4;
  put(
    stone,
    0x405571,
    bridgeX + 0.354 * cos(a),
    deck(-5.8 + 0.354 * sin(a)) + 0.012,
    -5.8 + 0.354 * sin(a),
    k % 2 ? 0.299 : 0.71,
    0.021,
    0.113,
    0,
    -a,
  );
  put(
    stone,
    0xf0c779,
    bridgeX + 0.361 * cos(a),
    deck(-5.8 + 0.361 * sin(a)) + 0.028,
    -5.8 + 0.361 * sin(a),
    k % 2 ? 0.22 : 0.641,
    0.021,
    0.031,
    0,
    -a,
  );
}
for (let i = 0; i < 320; i++) {
  const x = rand() * 60 - 30,
    z = channel(x) + (i % 2 ? 1 : -1) * (1.55 + rand() * 0.94);
  if (abs(x - bridgeX) < 2.25) continue;
  const r = 0.15 + rand() ** 3 * 0.52;
  put(
    rock,
    i % 3 ? 0x626e86 : 0x718e82,
    x,
    bed(x, z),
    z,
    r,
    r * 0.85,
    r * 0.81,
    rand(),
    i,
  );
}
for (let i = 0; i < 690; i++) {
  const z = rand() * 58 - 42,
    x = sin(0.25 * z) * 1.65 + rand() * 5 - 2.5,
    s = rand() ** 4 * 0.17 + 0.025;
  if (abs(z + 5.8) < 3.4) continue;
  put(
    rock,
    rand() < 0.52 ? 0xe7c997 : 0xffe8b4,
    x,
    height(x, z) + 0.01,
    z,
    s,
    0.042,
    s * 0.67,
    0,
    rand() * 6,
  );
}
for (let i = 0; i < 98000; i++) {
  const x = rand() * 60 - 30,
    z = rand() * 68 - 48,
    y = height(x, z);
  if (
    path(x, z) < 0.96 + rand() * 0.89 ||
    abs(z - channel(x)) < 2.38 ||
    y < -0.61
  )
    continue;
  const s = 0.14 + rand() * 0.23;
  put(
    blade,
    [0x539955, 0x95bd52, 0x4d9267, 0x7bbd58][i % 4],
    x,
    y - 0.03,
    z,
    0.034 + rand() * 0.041,
    s,
    0.045,
    0,
    rand() * 6,
  );
  if (i % 46 === 0) {
    const color = [0xfff5df, 0xffbe35, 0x9877fa, 0xe0daff][
      Math.floor(rand() * 4)
    ];
    for (let j = 0; j < 5; j++)
      put(
        petal,
        color,
        x + rand() * 0.52,
        y + 0.18 + rand() * 0.22,
        z + rand() * 0.48,
        0.047,
        0.051,
        0.047,
        rand() * 0.75,
        rand() * 6,
      );
  }
}
// Scatter small leaf clusters along the crown silhouettes.
const crown = new T.BufferGeometry();
const leaves: number[] = [];
for (let i = 0; i < 38; i++) {
  const a = rand() * pi * 2,
    t = rand() * 1.65 - 0.57,
    x = cos(a) * cos(t),
    z = sin(a) * cos(t),
    y = sin(t);
  const dx = 0.083 * cos(a + 1.57),
    dz = 0.083 * sin(a + 1.57);
  leaves.push(
    x - dx,
    y,
    z - dz,
    x + dx,
    y,
    z + dz,
    x * 1.18,
    y + 0.17,
    z * 1.18,
  );
}
crown.setAttribute("position", new T.Float32BufferAttribute(leaves, 3));
crown.computeVertexNormals();
batches.set(
  crown,
  batches
    .get(leaf)!
    .filter(
      ([m], i) =>
        i % 2 === 0 && Math.hypot(m.elements[12], m.elements[14]) < 36,
    ),
);
const patches: {
  mesh: T.InstancedMesh;
  x: number;
  z: number;
  grass: boolean;
  canopy: boolean;
}[] = [];
for (const [g, list] of batches) {
  const grass = g === blade,
    canopy = g === leaf || g === crown,
    flower = g === petal;
  const m = new T.MeshLambertMaterial({
    side: grass || flower || g === crown ? T.DoubleSide : T.FrontSide,
  });
  m.customProgramCacheKey = () => g.uuid;
  if (g === trunk || g === stone || g === column || g === rock)
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        "varying vec3 stoneP;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nstoneP=position;",
        );
      s.fragmentShader =
        "varying vec3 stoneP;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float f=sin(dot(stoneP,vec3(41.,8.,29.))+sin(dot(stoneP,vec3(18.,14.,8.)))*3.);
 float a=sin(dot(stoneP,vec3(93.,36.,42.))+sin(stoneP.y*52.+stoneP.x*38.));
 diffuseColor.rgb*=.925+.051*f+.032*a;
 ${g === trunk ? "diffuseColor.rgb*=.63+.3*smoothstep(-.4,.3,stoneP.y);" : "diffuseColor.rgb*=.83+.23*smoothstep(-.47,.12,stoneP.y+a*.018);"}`,
        );
    };
  if (canopy || grass || flower)
    m.onBeforeCompile = (s) => {
      s.uniforms.wind = time;
      s.vertexShader =
        "uniform float wind;varying vec3 bladePos;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          `
 bladePos=position;
 transformed.x+=sin(wind*2.+instanceMatrix[3].x+instanceMatrix[3].z*.5)*${grass ? "position.y*.48" : ".044"};
 #include <project_vertex>`,
        );
      s.fragmentShader =
        "varying vec3 bladePos;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 ${grass ? "diffuseColor.rgb*=mix(vec3(.19,.32,.54),vec3(1.28,1.14,.91),bladePos.y);" : canopy ? "diffuseColor.rgb*=.89+.17*bladePos.y+.061*sin(17.*bladePos.x+sin(bladePos.y*29.)*4.+bladePos.z*17.);" : ""}
 `,
        );
    };
  const tiles = new Map<string, typeof list>();
  const cell = canopy ? 20 : 14;
  for (const entry of list) {
    const e = entry[0].elements,
      key =
        grass || flower || canopy
          ? [Math.floor(e[12] / cell), Math.floor(e[14] / cell)].join(",")
          : "0,0";
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key)!.push(entry);
  }
  for (const [key, tile] of tiles) {
    const mesh = new T.InstancedMesh(g, m, tile.length);
    tile.forEach(([matrix, c], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, c);
    });
    mesh.castShadow = !grass && !flower && g !== crown;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    if (grass || flower || canopy) {
      const [x, z] = key.split(",").map(Number);
      patches.push({
        mesh,
        x: (x + 0.5) * cell,
        z: (z + 0.5) * cell,
        grass,
        canopy,
      });
    }
  }
}
// Use a coarser faceted silhouette only for repeated geometry on low.
const cheapRock = new T.IcosahedronGeometry(1, 0),
  cheapTrunk = new T.CylinderGeometry(0.56, 1, 1, 6, 1, true);
const detail: [T.InstancedMesh, T.BufferGeometry, T.BufferGeometry][] = [];
for (const o of scene.children)
  if (
    o instanceof T.InstancedMesh &&
    (o.geometry === trunk || o.geometry === rock)
  )
    detail.push([o, o.geometry, o.geometry === rock ? cheapRock : cheapTrunk]);
const updateGrove = grove(height, path, channel, trees);
world.step();
export function field() {
  updateGrove();
  for (const [o, g, low] of detail) o.geometry = quality === 0 ? low : g;
  crystal.rotation.y = time.value;
  crystal.position.y = 0.4 * sin(time.value);
  for (const { mesh, x, z, grass, canopy } of patches) {
    const d = Math.hypot(x - camera.position.x, z - camera.position.z);
    if (canopy) {
      // Keep entire branch clumps on low. Thin distant clusters only.
      mesh.count = Math.round(
        mesh.instanceMatrix.count * (quality === 0 && d > 18 ? 0.6 : 1),
      );
      mesh.visible =
        mesh.geometry === crown
          ? quality > 0 && d < 24
          : d < [36, 50, 65][quality];
      continue;
    }
    mesh.visible = d < [21, 26, 36][quality];
    mesh.count = Math.round(
      mesh.instanceMatrix.count *
        (grass ? [0.23, 0.52, 0.84][quality] : [0.41, 0.68, 0.86][quality]) *
        (d < 14 ? 1 : d < 24 ? 0.52 : 0.22),
    );
  }
}
