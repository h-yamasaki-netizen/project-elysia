import * as T from "three";
import { V, scene, camera, quality } from "../../src/render";
import source from "../textures/aurora.webp?url";
export const atlas = await new T.TextureLoader().loadAsync(source);
atlas.colorSpace = T.SRGBColorSpace;
export const vfxGroup = new T.Group();
scene.add(vfxGroup);
const materialProps = {
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
} as const;
export type Axis = { base: T.Vector3; tip: T.Vector3 };
export function axis(blade: T.Object3D, index: number): Axis {
  return {
    base: blade.localToWorld(new V(0, 0.092, 0)),
    tip: blade.localToWorld(new V(index === 0 ? -0.093 : 0.093, 0.918, 0)),
  };
}
type Sample = Axis & { stamp: number };
const capacity = 44,
  bands = 8;
function ribbon() {
  const geom = new T.BufferGeometry();
  const positions = new T.BufferAttribute(
    new Float32Array(capacity * bands * 3),
    3,
  );
  const channels = new T.BufferAttribute(
    new Float32Array(capacity * bands * 3),
    3,
  );
  const faces: number[] = [];
  for (let i = 1; i < capacity; i++)
    for (let j = 1; j < bands; j++) {
      const k = i * bands + j;
      faces.push(k - bands - 1, k - 1, k, k, k - bands, k - bands - 1);
    }
  geom.setIndex(faces);
  geom.setAttribute("position", positions.setUsage(T.DynamicDrawUsage));
  geom.setAttribute("flow", channels.setUsage(T.DynamicDrawUsage));
  const mat = new T.ShaderMaterial({
    ...materialProps,
    uniforms: { art: { value: atlas } },
    vertexShader: `attribute vec3 flow; varying vec3 v;
 void main(){v=flow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D art; varying vec3 v;
 void main(){
 float u=v.x,x=v.y;
 float fade=v.z*smoothstep(0.,.095,u);
 float y=.75+(x-.74)*.35;
 vec4 ink=texture2D(art,vec2(.006+u*.485,y));
 float core=exp(-abs(x-.742)*68.);
 float outer=.905+.073*sin(u*3.14159);
 float glint=exp(-abs(x-outer)*107.)+.64*exp(-abs(x-.49+.23*sin(u*3.14))*78.);
 float frost=pow(max(0.,sin(111.*u+39.*x)),17.)*exp(-abs(x-.29)*16.);
 float wake=smoothstep(.02,.68,x)*(1.-smoothstep(.73,1.,x));
 vec3 col=vec3(.015,.158,.685)*wake+vec3(.14,.61,.87)*frost+vec3(.03,.87,1.5)*(glint*.84+ink.a*.73)+vec3(.94,1.32,1.7)*(core+ink.a*ink.r);
 gl_FragColor=vec4(col,fade);
 }`,
  });
  const mesh = new T.Mesh(geom, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.material.forceSinglePass = true;
  vfxGroup.add(mesh);
  return { mesh, positions, channels };
}
// History duration, not the number of simulation ticks, sets the arc length.
// Each segment is formed by two measured blade axes, including during recovery.
export function trail() {
  const { mesh, positions, channels } = ribbon();
  const history: Sample[] = [];
  const vertex = new V();
  let previous = -1;
  return {
    mesh,
    clear() {
      history.length = 0;
      mesh.visible = false;
      previous = -1;
    },
    sample(
      now: number,
      active: boolean,
      id: number,
      blade: Axis,
      main = false,
    ) {
      if (active && previous !== id) {
        history.length = 0;
        previous = id;
      }
      const life = main ? 0.196 : 0.116;
      while (history.length && now - history[0].stamp > life) history.shift();
      const last = history.at(-1);
      if (
        active &&
        (!last ||
          (now - last.stamp > 0.004 &&
            blade.tip.distanceToSquared(last.tip) > 0.00003))
      ) {
        if (history.length === capacity) history.shift();
        history.push({ ...blade, stamp: now });
      }
      mesh.visible = history.length >= 2;
      if (!mesh.visible) return;
      const span = history.at(-1)!.stamp - history[0].stamp;
      const points: Sample[] = [];
      for (let i = 0; i < history.length; i++) {
        const a = history[i],
          b = history[i + 1];
        points.push(a);
        if (
          !b ||
          history.length > capacity / 2 ||
          a.tip.distanceToSquared(b.tip) < 0.014
        )
          continue;
        const left = history[i - 1] ?? a,
          right = history[i + 2] ?? b;
        const between = (k: "tip" | "base") =>
          a[k]
            .clone()
            .lerp(b[k], 0.5)
            .addScaledVector(a[k], 0.0625)
            .addScaledVector(b[k], 0.0625)
            .addScaledVector(left[k], -0.0625)
            .addScaledVector(right[k], -0.0625);
        points.push({
          stamp: (a.stamp + b.stamp) / 2,
          tip: between("tip"),
          base: between("base"),
        });
      }
      points.forEach(({ base, tip, stamp }, i) => {
        const u = (stamp - history[0].stamp) / span,
          age = (now - stamp) / life;
        const power =
          (main ? 1 : 0.62) * (1 - age ** 1.8) * Math.min(1, span / 0.046);
        for (let j = 0; j < bands; j++) {
          const x = j / (bands - 1),
            k = i * bands + j;
          const width =
            (main ? 1.02 : 0.66) *
            (1 - age * 0.56) *
            (0.55 + 0.45 * Math.sin(u * Math.PI));
          vertex.lerpVectors(base, tip, 1 + (x - 0.74) * width);
          positions.setXYZ(k, vertex.x, vertex.y, vertex.z);
          channels.setXYZ(k, u, x, power);
        }
      });
      mesh.geometry.setDrawRange(0, (points.length - 1) * (bands - 1) * 6);
      positions.needsUpdate = channels.needsUpdate = true;
    },
  };
}

const plane = new T.PlaneGeometry(1, 1);
function light(tile: number, color: number) {
  const m = new T.ShaderMaterial({
    ...materialProps,
    uniforms: {
      art: { value: atlas },
      fade: { value: 1 },
      tint: { value: new T.Color(color) },
      cell: { value: new T.Vector2(tile % 2, tile < 2 ? 1 : 0) },
    },
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; uniform sampler2D art;uniform vec3 tint; uniform float fade; uniform vec2 cell;
 void main(){
 vec4 tex=texture2D(art,(cell+v)*.5);
 float edge=1.-smoothstep(.436,.495,max(abs(v.x-.5),abs(v.y-.5)));
 gl_FragColor=vec4(tex.rgb*tint,tex.a*fade*edge);
 }`,
  });
  m.forceSinglePass = true;
  return new T.Mesh(plane, m);
}
const chip = new T.OctahedronGeometry();
function fountain() {
  const star = light(1, 0xffe4a4),
    smoke = light(2, 0x65a9da),
    ring = light(3, 0x75eaff);
  star.material.depthTest = false;
  star.renderOrder = 5;
  const group = new T.Group(),
    shards = new T.InstancedMesh(
      chip,
      new T.MeshBasicMaterial({ ...materialProps, color: 0xff9d28 }),
      32,
    );
  shards.material.depthTest = false;
  shards.renderOrder = 4;
  shards.material.color.multiplyScalar(1.42);
  shards.frustumCulled = false;
  const obj = new T.Object3D();
  group.add(star, smoke, ring, shards);
  vfxGroup.add(group);
  group.visible = false;
  let age = 0;
  const speeds = Array.from({ length: 32 }, (_, i) => {
    const a = i * 2.4 + 0.43;
    const velocity = new V(
      Math.cos(a),
      Math.sin(a) * 0.83 + 0.2,
      Math.sin(i * 38) * 0.54,
    )
      .normalize()
      .multiplyScalar(3.1 + ((i * 31) % 11) * 0.51);
    return {
      velocity,
      rotation: new T.Quaternion().setFromUnitVectors(
        new V(0, 1, 0),
        velocity.clone().normalize(),
      ),
    };
  });
  return {
    group,
    start(point: T.Vector3, dir: number) {
      age = 0;
      group.visible = true;
      group.position.copy(point);
      shards.rotation.y = dir;
      shards.count = [10, 19, 32][quality];
    },
    update(dt: number) {
      if (!group.visible) return;
      age += dt;
      if (age > 0.43) {
        group.visible = false;
        return;
      }
      for (const card of [star, smoke, ring])
        card.quaternion.copy(camera.quaternion);
      star.rotateZ(-0.31 + age * 1.2);
      star.scale.setScalar(1.37 + age * 2);
      star.material.uniforms.fade.value =
        1.96 * (1 - Math.min(1, age / 0.154)) ** 2;
      smoke.position.y = age * 0.96;
      smoke.scale.setScalar(0.44 + age * 2.9);
      smoke.material.uniforms.fade.value =
        0.24 * Math.sin((age / 0.43) * Math.PI);
      ring.scale.setScalar(
        0.28 + 2.12 * (1 - (1 - Math.min(1, age / 0.3)) ** 3),
      );
      ring.material.uniforms.fade.value =
        1.21 * (1 - Math.min(1, age / 0.29)) ** 2;
      shards.material.opacity = Math.max(0, 1 - (age / 0.42) ** 2);
      for (let i = 0; i < shards.count; i++) {
        const { velocity, rotation } = speeds[i];
        obj.position.copy(velocity).multiplyScalar(0.049 + age * (1 - age));
        obj.position.y -= 4.7 * age * age;
        obj.quaternion.copy(rotation);
        obj.scale
          .set(0.016 + (i % 4) * 0.004, 0.112 + 0.029 * (i % 7), 0.016)
          .multiplyScalar(1 - age / 0.43);
        obj.updateMatrix();
        shards.setMatrixAt(i, obj.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
    },
  };
}
const pool = Array.from({ length: 5 }, fountain);
let cursor = 0;
export function contactFx(point: T.Vector3, angle: number) {
  const effect = pool[cursor++ % pool.length];
  effect.start(point, angle);
  effect.update(0);
}
export function tickContacts(dt: number) {
  pool.forEach((f) => f.update(dt));
}
export function resetContacts() {
  pool.forEach((f) => (f.group.visible = false));
}
