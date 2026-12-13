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
export function trail(b: T.Group) {
  const positions = new Float32Array(72),
    g = new T.BufferGeometry(),
    idx: number[] = [],
    col: number[] = [];
  for (let i = 0; i < 12; i++) {
    const k = i * 2,
      f = (1 - i / 12) ** 2;
    col.push(0, 0.15 * f, 0.49 * f, 0.32 * f, 1.21 * f, 2.36 * f);
    if (i) idx.push(k - 2, k - 1, k, k, k - 1, k + 1);
  }
  g.setAttribute("position", new T.BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  scene.add(m);
  let count = 0;
  return (active: boolean) => {
    if (!active) {
      m.visible = false;
      count = 0;
      return;
    }
    positions.copyWithin(6, 0, 66);
    b.localToWorld(new V(0, 0.25, 0)).toArray(positions);
    b.localToWorld(new V(0, 0.96, 0)).toArray(positions, 3);
    count = Math.min(12, count + 1);
    g.setDrawRange(0, 6 * (count - 1));
    m.visible = count > 1;
    g.attributes.position.needsUpdate = true;
  };
}
export function echo(root: T.Object3D) {
  const vertices: number[] = [],
    indices: number[] = [];
  root.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh) || !o.geometry.index) return;
    o.skeleton.update();
    const v = new V(),
      idx = o.geometry.index,
      base = vertices.length / 3;
    for (let i = 0; i < o.geometry.attributes.position.count; i++) {
      o.getVertexPosition(i, v);
      v.applyMatrix4(o.matrixWorld);
      vertices.push(v.x, v.y, v.z);
    }
    for (let i = 0; i < idx.count; i++) indices.push(base + idx.getX(i));
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      color: 0x64dfff,
      transparent: true,
      opacity: 0.27,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(mesh);
  fx.push((dt) => {
    mesh.material.opacity -= dt * 0.91;
    if (mesh.material.opacity > 0) return false;
    scene.remove(mesh);
    geo.dispose();
    mesh.material.dispose();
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
let lane = 0;
export function number(p: T.Vector3, n: number, red = false) {
  const div = document.createElement("strong");
  document.body.append(div);
  div.className = "damage";
  div.textContent = String(n);
  div.style.color = red ? "#ff7866" : n >= 100 ? "#ffe395" : "white";
  const pt = p.clone();
  pt.y += 1.76;
  const dx = ((lane++ % 3) - 1) * 48;
  let t = 0;
  fx.push((dt) => {
    t += dt;
    pt.y += dt * 1.33;
    const a = project(pt);
    Object.assign(div.style, {
      left: a.left + dx + "px",
      top: a.top + "px",
      display: a.display,
      opacity: String(Math.min(1, (0.95 - t) * 3)),
    });
    if (t < 0.95) return false;
    div.remove();
    return true;
  });
}
