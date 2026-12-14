import * as T from "three";
export { sound } from "../audio/synthesis";
import { scene, V, camera, quality, pi } from "../../src/render";
const fx: ((dt: number) => boolean)[] = [];
export function effects(dt: number) {
  for (let i = fx.length - 1; i >= 0; i--) if (fx[i](dt)) fx.splice(i, 1);
}
// Swept asymmetric edge with a second, displaced filament.
function edge() {
  const geo = new T.BufferGeometry(),
    points = [],
    uv = [],
    tri = [];
  for (let i = 0; i <= 76; i++) {
    const t = i / 76,
      a = (t - 0.5) * 4.5,
      w = Math.sin(Math.PI * t) ** 0.64;
    for (let j = 0; j < 3; j++) {
      const r = 0.98 - (2 - j) * 0.146 * w;
      points.push(Math.sin(a) * r, 0.25 * Math.sin(2 * a), -Math.cos(a) * r);
      uv.push(t, j / 2);
      const k = i * 3 + j;
      if (i && j) tri.push(k - 4, k - 3, k, k - 4, k, k - 1);
    }
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(tri);
  return geo;
}
const arc = edge(),
  circle = new T.RingGeometry(0.82, 1, 96);
export function wave(
  p: T.Vector3,
  r: number,
  angle: number,
  tilt: number,
  full: boolean,
  color = 0x57cfff,
) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { age: { value: 0 }, tint: { value: new T.Color(color) } },
    vertexShader: `varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 q;uniform float age;uniform vec3 tint;
 void main(){
 float x=${full ? "length(q-.5)*11.11-4.55" : "q.y"};
 float filament=exp(-abs(x-.94)*45.)+.45*exp(-abs(x-.63)*65.);
 float streak=pow(max(x,0.),3.)+filament;
 float mask=${full ? "1." : "smoothstep(age*.7-.1,age*.7+.12,q.x)*(1.-smoothstep(.45+age,.55+age,q.x))"};
 gl_FragColor=vec4(tint*1.82+vec3(filament*2.1),streak*(1.-age)*mask);}`,
  });
  const mesh = new T.Mesh(full ? circle : arc, mat);
  mesh.position.copy(p);
  mesh.position.y += full ? 0.26 : 1;
  mesh.rotation.set(full ? -pi / 2 : 0.06, angle, tilt, "YXZ");
  scene.add(mesh);
  let t = 0;
  fx.push((dt) => {
    t += dt / (full ? 0.54 : 0.34);
    mesh.scale.setScalar(r * (1 - (1 - t) ** 3 * 0.62));
    mat.uniforms.age.value = t;
    if (t < 1) return false;
    scene.remove(mesh);
    mat.dispose();
    return true;
  });
}
export function sigil(p: T.Vector3, r: number, ultimate: boolean) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      age: { value: 0 },
      tint: { value: new T.Color(ultimate ? 0xffa32f : 0x45caff) },
    },
    vertexShader:
      "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 q;uniform float age;uniform vec3 tint;
 float line(float x){return 1.-smoothstep(.002,.012,abs(x));}
 void main(){float d=length(q),a=atan(q.y,q.x)+age*.57;
 float spoke=abs(cos(8.*a));
 float cut=d*cos(mod(a,1.0472)-.5236);
 float glow=line(d-.96)+line(d-.82)+line(d-.51)+line(cut-.65)+line(d-.16-spoke*.48);
 glow+=line(d-.884)*step(.43,cos(a*64.))+.32*pow(spoke,42.)*(1.-smoothstep(.6,.89,d));
 gl_FragColor=vec4(tint*2.+vec3(glow*.45),clamp(glow,0.,1.)*sin(age*3.14159));}`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  mesh.position.copy(p);
  mesh.position.y += 0.113;
  mesh.rotation.x = -pi / 2;
  scene.add(mesh);
  let age = 0;
  fx.push((dt) => {
    age += dt / (ultimate ? 1.36 : 0.84);
    mat.uniforms.age.value = age;
    mesh.scale.setScalar(r * Math.min(1, 0.32 + age * 2.5));
    if (age < 1) return false;
    scene.remove(mesh);
    mesh.geometry.dispose();
    mat.dispose();
    return true;
  });
}
export function pillars(p: T.Vector3, r: number) {
  const n = [16, 26, 38][quality],
    m = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      n,
    );
  const o = new T.Object3D();
  m.position.copy(p);
  m.frustumCulled = false;
  scene.add(m);
  for (let i = 0; i < n; i++)
    m.setColorAt(
      i,
      new T.Color(i % 2 ? 0xff4a12 : 0xffde8d).multiplyScalar(1.42),
    );
  let t = 0;
  fx.push((dt) => {
    t += dt;
    for (let i = 0; i < n; i++) {
      const a = (i * pi * 2) / n,
        d = (0.26 + (0.36 * (i % 3)) / 2) * r,
        h =
          Math.sin(
            Math.PI * T.MathUtils.clamp((t - (i % 3) * 0.07) * 1.46, 0, 1),
          ) *
          (1.14 + (i % 4) * 0.65);
      o.position.set(Math.cos(a) * d, h * 0.65, Math.sin(a) * d);
      o.scale.set(0.037 + h * 0.037, h * 1.42, 0.042 + h * 0.032);
      o.rotation.set(0.33 * Math.sin(a), 0, -0.33 * Math.cos(a));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    m.material.opacity = Math.max(0, 0.84 - t * 0.98);
    if (t < 0.85) return false;
    scene.remove(m);
    m.dispose();
    m.geometry.dispose();
    m.material.dispose();
    return true;
  });
}
// Freeze bone transforms, not the 3D vertices. The shared source geometry and
// inverse bind matrices remain read-only. Dispose only the snapshot textures.
const ghosts = new Set<T.Group>();
const ghostMaterial = new T.MeshBasicMaterial({
  color: 0x62dcff,
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
});
export function echo(root: T.Object3D) {
  if (ghosts.size >= (quality ? 3 : 1)) return;
  const snap = new T.Group(),
    mat = ghostMaterial.clone();
  const skeletons = new Map<T.Skeleton, T.Skeleton>();
  mat.opacity = 0.19;
  root.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh) || !o.visible) return;
    if (quality === 0 && !/Regalia|Cascade|Visage/i.test(o.name)) return;
    let frozen = skeletons.get(o.skeleton);
    if (!frozen) {
      const bones = o.skeleton.bones.map((b: T.Bone) => {
        const out = new T.Bone();
        out.matrixWorld.copy(b.matrixWorld);
        return out;
      });
      frozen = new T.Skeleton(bones, o.skeleton.boneInverses);
      skeletons.set(o.skeleton, frozen);
    }
    const m = new T.SkinnedMesh(o.geometry, mat);
    m.bind(frozen, o.bindMatrix);
    m.matrix.copy(o.matrixWorld);
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    snap.add(m);
  });
  ghosts.add(snap);
  scene.add(snap);
  fx.push((dt) => {
    mat.opacity -= dt * 0.86;
    if (mat.opacity > 0) return false;
    skeletons.forEach((s) => s.dispose());
    ghosts.delete(snap);
    scene.remove(snap);
    mat.dispose();
    return true;
  });
}
const spark = new T.OctahedronGeometry();
export function burst(p: T.Vector3, c = 0xffe29d) {
  const n = [7, 16, 32][quality],
    m = new T.InstancedMesh(spark, new T.MeshBasicMaterial({ color: c }), n);
  const obj = new T.Object3D(),
    vel = Array.from({ length: n }, () =>
      new V(
        Math.random() - 0.5,
        Math.random() - 0.21,
        Math.random() - 0.5,
      ).multiplyScalar(7),
    );
  m.position.copy(p);
  m.position.y += 0.8;
  scene.add(m);
  let t = 0;
  fx.push((dt) => {
    t += dt;
    vel.forEach((v, i) => {
      obj.position.copy(v).multiplyScalar(t);
      obj.position.y -= 6 * t * t;
      obj.scale
        .set(i % 5 ? 0.022 : 0.063, i % 5 ? 0.232 : 0.08, 0.031)
        .multiplyScalar(1.1 - 2 * t);
      obj.rotation.z = -Math.atan2(v.x, v.y);
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    if (t < 0.55) return false;
    scene.remove(m);
    m.material.dispose();
    m.dispose();
    return true;
  });
}
export function project(p: T.Vector3) {
  const a = p.clone().project(camera);
  return {
    left: ((a.x + 1) * innerWidth) / 2,
    top: ((1 - a.y) * innerHeight) / 2,
    display: a.z > 1 || a.z < 0 ? "none" : "block",
  };
}
const labels = new Set<() => void>();
export function projectDamage() {
  for (const update of labels) update();
}
let lane = 0;
export function number(p: T.Vector3, n: number, red = false) {
  const div = document.createElement("strong");
  document.body.append(div);
  div.className = "damage";
  div.textContent = String(n);
  div.style.color = red ? "#ff7866" : n >= 100 ? "#ffe395" : "white";
  const pt = p.clone();
  pt.y += 1.85;
  const dx = 48 + (lane++ % 3) * 17;
  let t = 0;
  // Reproject after camera motion, even during contact stop. Numeric style
  // values assigned directly to the DOM are otherwise rejected by CSS.
  const place = () => {
    const a = project(pt);
    Object.assign(div.style, {
      left: a.left + dx + "px",
      top: a.top + "px",
      display: a.display,
      opacity: String(Math.min(1, (0.95 - t) * 3)),
    });
  };
  labels.add(place);
  place();
  fx.push((dt) => {
    t += dt;
    pt.y += dt * 1.33;
    if (t < 0.95) return false;
    labels.delete(place);
    div.remove();
    return true;
  });
}
