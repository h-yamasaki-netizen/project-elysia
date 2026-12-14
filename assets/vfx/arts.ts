import * as T from "three";
import { V, quality, scene, camera } from "../../src/render";
import { atlas, type Axis } from "./aurora";
import { eclipse } from "../../src/combat";

const { smoothstep: ease } = T.MathUtils;
const { PI, sin, cos } = Math;
const vertexShader = `
varying vec2 st;
void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
function luminous(geometry: T.BufferGeometry, fragment: string) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: {
      atlas: { value: atlas },
      age: { value: 0 },
      brightness: { value: 0 },
      sun: { value: 0 },
    },
    vertexShader,
    fragmentShader:
      `
 varying vec2 st;uniform sampler2D atlas;uniform float age,brightness,sun;
 float thread(float x,float w){return exp(-abs(x)*w);}
 ` + fragment,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, mat);
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}
// A curved plane with a tapered end. Its moving head travels diagonally
// through the release point, past the end of the physical blade trail.
const crescent = new T.PlaneGeometry(1, 1, 80, 6);
const pos = crescent.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const u = crescent.attributes.uv.getX(i),
    v = crescent.attributes.uv.getY(i);
  const k = 2 * u - 1;
  pos.setXYZ(
    i,
    k,
    (v - 0.56) * (0.13 + 0.87 * sin(PI * u)) + 0.123 * k * k,
    -0.35 * k * k + 0.04 * v,
  );
}
crescent.computeBoundingSphere();
function slash() {
  const edge = luminous(
    crescent,
    `
 void main(){
  float u=st.x,v=st.y;
  float head=smoothstep(.0,.32,age);
  float reveal=(1.-smoothstep(head-.1,head+.05,u))*smoothstep(age*1.07-.76,age*.91-.32,u);
  float taper=smoothstep(.0,.134,u)*(1.-smoothstep(.86,1.,u));
  vec4 tex=texture2D(atlas,vec2(.008+.475*fract(u-age*.26+1.),.544+.407*v));
  float d=v-.594+.038*sin(3.14*u);
  float core=thread(d,61.)+.51*thread(d-.049,147.);
  float parallel=thread(d-.19+.15*sin(3.14159*u),89.)+.51*thread(d+.275-.057*sin(6.*u),98.);
  float sparks=pow(max(0.,sin(120.*u-39.*age+33.*v)),32.)*thread(d+.16,17.);
  float mask=thread(d,7.)+.48*thread(d+.091,4.)+tex.a*.38;
  float trail=(.39+.61*taper)*reveal*brightness*taper;
  vec3 color=mix(vec3(.015,.26,1.),vec3(.57,.041,.297),sun)*mask;
  color+=mix(vec3(.059,.79,1.),vec3(1.,.416,.06),sun)*(thread(d,13.)+parallel+.59*tex.a+sparks);
  color+=mix(vec3(.93,1.4,1.68),vec3(2.7,1.98,.92),sun)*(core+.38*tex.r*tex.a);
  gl_FragColor=vec4(color,trail*smoothstep(.0,.12,v)*(1.-smoothstep(.88,1.,v)));
 }`,
  );
  let life = 0,
    age = 0,
    far = false;
  const point = new V();
  return {
    edge,
    fire(
      origin: T.Vector3,
      yaw: number,
      side: number,
      ultimate: boolean,
      distance: number,
      blade: Axis,
    ) {
      age = 0;
      far = ultimate;
      life = far ? 0.486 : 0.432;
      point.copy(origin);
      point.y += far ? 0.821 : 1.155;
      const reach = far ? 0.89 : Math.min(3.7, Math.max(1.11, distance - 0.18));
      // Blend the casting hand into the launch origin. The energy crosses at
      // target depth, while the measured ribbon stays attached to the hilt.
      point.x -= sin(yaw) * reach;
      point.z -= cos(yaw) * reach;
      if (!far) point.lerp(blade.tip, 0.093);
      edge.rotation.set(
        0,
        yaw,
        far ? (side ? 0.216 : -0.149) : side ? -0.536 : 0.558,
        "YXZ",
      );
      edge.material.uniforms.sun.value = +far;
      edge.visible = true;
    },
    tick(dt: number, side: number) {
      if (!edge.visible) return;
      age += dt;
      const t = age / life;
      if (t >= 1) {
        edge.visible = false;
        return;
      }
      const u = edge.material.uniforms;
      u.age.value = t;
      u.brightness.value =
        (far ? (quality === 2 ? 1.005 : 0.72) : 0.974) *
        (1 - ease(t, far ? 0.14 : 0.32, 1));
      const spread = ease(t, 0, 0.4),
        span = far
          ? 3.8 + 4.3 * spread + 1.34 * t
          : 1.77 + 0.473 * spread + 0.225 * t;
      edge.scale.set(
        (side ? 1 : -1) * span,
        (far ? 2.12 : 1.03) * (1 - 0.45 * t),
        far ? 3.8 : 1.85,
      );
      edge.position.copy(point);
      edge.translateZ(-t * (far ? 0.78 : 0.38));
    },
  };
}
const blades = [slash(), slash()];

// Thin eclipse astrolabe, with twelve changing hour marks and an inner
// eight-point star. A separate perimeter stroke ripples out on each hit.
const floor = luminous(
  new T.PlaneGeometry(2, 2),
  `
void main(){
 vec2 p=2.*st-1.;
 float r=length(p),a=atan(p.y,p.x)+age*.31;
 float arc=abs(fract(a*1.909859+.5)-.5);
 float small=abs(fract(a*11.45916+.5)-.5);
 float dial=thread(r-.83,169.)+thread(r-.806,268.)*.48+thread(r-.56,193.)*.61;
 float rune=thread(abs(r-.69)+arc*.366-.078,148.) + thread(arc,54.)*step(.61,r)*step(r,.773);
 float grad=thread(small,16.)*step(.838,r)*step(r,.89-arc*.072);
 float petals=thread(r-.32-.287*pow(abs(cos(4.*a)),7.),139.);
 float point=thread(arc+2.*abs(r-.831),10.);
 vec3 c=vec3(.88,.36,.039)*(dial+rune+.86*grad+.7*petals)+vec3(.87,.56,.129)*point;
 c+=vec3(.092,.059,.361)*thread(r-.58,3.);
 gl_FragColor=vec4(c,brightness);
}`,
);
floor.rotation.x = -PI / 2;
const ring = luminous(
  new T.PlaneGeometry(2, 2),
  `
 void main(){
   vec2 q=st*2.-1.;
   float r=length(q),a=atan(q.y,q.x);
   vec4 tex=texture2D(atlas,st*.48+vec2(.51,.01));
   float flash=thread(r-.88+.007*sin(22.*a),88.);
   vec3 c=vec3(.46,.07,.856)*tex.a+vec3(1.45,.64,.18)*(flash+thread(r-.88,16.)*.51);
   gl_FragColor=vec4(c,brightness*(1.-smoothstep(.93,1.,r)));
 }`,
);
ring.rotation.x = -PI / 2;
const sparks = new T.InstancedMesh(
  new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
  160,
);
const gem = new T.Object3D();
const gold = new T.Color();
sparks.frustumCulled = false;
sparks.visible = false;
scene.add(sparks);
for (let i = 0; i < 160; i++)
  sparks.setColorAt(
    i,
    gold.setHex([0xffbc38, 0xf48d48, 0xffe795, 0xcb96ff][i % 4]),
  );
// Sun shards are faceted streaks with a soft animated core; all instances
// share one geometry and one draw. Their bases stay fixed to the ground.
const rays = new T.InstancedMesh(
  new T.PlaneGeometry(1, 1),
  new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { brightness: { value: 0 } },
    vertexShader: `varying vec2 st;void main(){st=uv;vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*world;}`,
    fragmentShader: `varying vec2 st; uniform float brightness;
 void main(){
 float v=st.y,d=abs(st.x-.5),h=1.-v;
 float core=exp(-d*69./(.17+h));
 float edge=exp(-abs(d-.108*h)*99.);
 float flare=exp(-d*10.)*h;
 vec3 col=vec3(2.1,1.4,.66)*core+vec3(1.5,.31,.021)*(flare+edge*.62)+vec3(.18,.024,.3)*exp(-d*4.);
 gl_FragColor=vec4(col,brightness*pow(h,.47)*smoothstep(.0,.063,v));
 }`,
  }),
  32,
);
rays.material.forceSinglePass = true;
rays.frustumCulled = false;
rays.visible = false;
scene.add(rays);
const point = new V();
function tableau(t: number, p: T.Vector3) {
  const release = t - 0.932,
    final = t - 1.303,
    fade = 1 - ease(t, 1.384, 1.72);
  const on = t > 0.09 && t < eclipse.duration;
  sparks.visible = floor.visible = on;
  rays.visible = ring.visible = on && release >= -1e-7;
  if (!on) return;
  floor.position.copy(p);
  floor.position.y += 0.054;
  floor.scale.setScalar(
    1.1 + ease(t, 0.08, 0.91) * 3.28 + 1.89 * ease(t, 1.111, 1.384),
  );
  floor.material.uniforms.age.value = t;
  floor.material.uniforms.brightness.value = ease(t, 0.09, 0.465) * fade * 1.4;
  const wave = final >= -1e-7 ? Math.max(0, final) : Math.max(0, release);
  const energy = 1 - ease(wave, 0.043, 0.364);
  ring.position.copy(floor.position);
  ring.position.y += 0.18;
  ring.scale.setScalar(
    (final < 0 ? 1.28 : 2.47) +
      7.45 * (1 - Math.pow(1 - Math.min(1, wave / 0.4), 3)),
  );
  ring.material.uniforms.brightness.value = energy * fade * 0.91;
  sparks.count = [55, 109, 160][quality];
  sparks.material.opacity = fade * ease(t, 0.083, 0.38);
  for (let i = 0; i < sparks.count; i++) {
    const a = i * 2.4 + t * 0.42,
      k = ((i * 137) % 199) / 199;
    const v = release < 0 ? (k + t * 0.68) % 1 : (k + release * 1.35) % 1;
    const d = release < 0 ? 0.43 + 2.61 * (1 - v) ** 1.9 : 1.13 + v * 6.67;
    gem.position.copy(p);
    gem.position.x += cos(a) * d;
    gem.position.z += sin(a) * d;
    gem.position.y += 0.12 + v * (1.4 + (1.73 * (i % 17)) / 17);
    gem.rotation.set(0.47 * sin(a), a, -0.25 * cos(a));
    gem.scale
      .set(0.018, 0.043 + ((i * 69) % 37) * 0.002, 0.018)
      .multiplyScalar((0.51 + k) * sin(PI * v));
    gem.updateMatrix();
    sparks.setMatrixAt(i, gem.matrix);
  }
  sparks.instanceMatrix.needsUpdate = true;
  if (!rays.visible) return;
  const count = (rays.count = [12, 22, 32][quality]);
  rays.material.uniforms.brightness.value = energy * fade * 1.14;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + (final > 0 ? 0.67 : 0);
    const h =
      (1.86 + ((i * 53) % 41) / 12) *
      (1 - Math.pow(1 - ease(wave, -0.119, 0.153), 3)) *
      (final > 0 ? 1.26 : 0.95);
    const r = 1.39 + (i % 5) * 0.56 + (final > 0 ? 1.14 : 0) + h * 0.22;
    gem.position.copy(p);
    gem.position.x += cos(a) * r;
    gem.position.z += sin(a) * r;
    gem.position.y += h * 0.38;
    gem.quaternion.copy(camera.quaternion);
    gem.rotateZ(-cos(a) * 0.533);
    gem.scale.set(0.72 + h * 0.213, h, 1);
    gem.updateMatrix();
    rays.setMatrixAt(i, gem.matrix);
  }
  rays.instanceMatrix.needsUpdate = true;
}
export const arts = {
  fire(
    i: number,
    origin: T.Vector3,
    yaw: number,
    ultimate: boolean,
    distance: number,
    blade: Axis,
  ) {
    blades[i].fire(origin, yaw, i, ultimate, distance, blade);
  },
  tick(dt: number, t: number, origin: T.Vector3) {
    blades.forEach((b, i) => b.tick(dt, i));
    tableau(t, origin);
  },
  clear() {
    blades.forEach((b) => (b.edge.visible = false));
    tableau(0, point);
  },
};
