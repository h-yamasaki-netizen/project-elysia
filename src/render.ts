import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { V, time, pi } from "./actorContext";
export { V, time, pi };
// MSAA allocates a multisampled canvas for the lifetime of its context.
// Avoid that cost when booting into low. High always has its own FXAA pass.
const lowBoot =
  localStorage.elysiaQuality === "0" ||
  (!localStorage.elysiaQuality && matchMedia("(pointer:coarse)").matches);
export const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(51, 1, 0.06, 220),
  canvas = document.querySelector("canvas")!,
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: !lowBoot,
    powerPreference: "high-performance",
  });
export const mobile = matchMedia("(pointer:coarse)").matches;
scene.fog = new T.FogExp2(0xa3b6e4, 0.021);
const ambient = new T.HemisphereLight(0xfff7ff, 0xa1a2ee, 1.51);
scene.add(ambient);
export const eclipseLight = { value: 0 };
export const sun = new T.DirectionalLight(0xffeaca, 2.21);
sun.position.set(-12, 20, 9);
scene.add(sun, sun.target);
sun.castShadow = true;
sun.shadow.normalBias = 0.028;
Object.assign(sun.shadow.camera, {
  left: -16,
  right: 16,
  top: 16,
  bottom: -16,
  far: 70,
});
renderer.shadowMap.type = T.PCFShadowMap;
const sky = new T.Mesh(
  new T.SphereGeometry(155, 40, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { time, eclipseLight },
    vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `
varying vec3 p;uniform float time, eclipseLight;
float h(vec2 a){return fract(sin(dot(a,vec2(41.5,81.2)))*4351.32);}
float n(vec2 a){vec2 b=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h(b),h(b+vec2(1,0)),f.x),mix(h(b+vec2(0,1)),h(b+1.),f.x),f.y);}
void main(){vec3 d=normalize(p);float y=max(.001,d.y);
vec3 c=mix(vec3(.46,.79,1.),vec3(.028,.34,.92),smoothstep(.0,.32,y));
vec2 uv=d.xz/(y+.06)*1.6+time*.009;
float a=n(uv)*.6+n(uv*2.3)*.24+n(uv*5.)*.11+n(uv*11.)*.05;
c=mix(c,mix(vec3(.68,.83,1.),vec3(1.),smoothstep(.50,.62,a+y*.17)),smoothstep(.55,.61,a)*smoothstep(.02,.12,y));
gl_FragColor=vec4(mix(c,c*vec3(.104,.057,.19),eclipseLight),1.);
#include <colorspace_fragment>
}`,
  }),
);
// Let opaque geometry reject sky fragments before computing five octaves of clouds.
sky.renderOrder = 9;
scene.add(sky);
const env = new T.DataTexture(
  new Uint8Array([
    137, 173, 255, 255, 180, 205, 255, 255, 204, 223, 255, 255, 132, 170, 255,
    255, 110, 144, 188, 255, 100, 137, 170, 255, 246, 221, 178, 255, 115, 162,
    206, 255,
  ]),
  4,
  2,
);
env.needsUpdate = true;
env.mapping = T.EquirectangularReflectionMapping;
scene.environment = env;
scene.environmentIntensity = 0.68;
const target = new T.WebGLRenderTarget(1, 1, {
  type: T.HalfFloatType,
  depthTexture: new T.DepthTexture(1, 1),
});
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    depthMap: { value: null },
    pixel: { value: new T.Vector2() },
  },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse,depthMap;uniform vec2 pixel;
 float depth(vec2 uv){return .06/(1.-texture2D(depthMap,uv).r*(1.-.06/220.));}
 void main(){
 vec3 c=texture2D(tDiffuse,vUv).rgb;
 float z=depth(vUv),occlusion=0.;
 for(int i=0;i<10;i++){
 float k=float(i),a=k*2.4;
 float dz=z-depth(vUv+vec2(cos(a),sin(a))*pixel*(2.+.91*k));
 occlusion+=smoothstep(.018,.105,dz)*(1.-smoothstep(.13,.49,dz));
 }
 c*=1.-.044*occlusion;
 c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.07);
 c=c*vec3(1.02,.992,1.016)+vec3(.004,.006,.019)*(1.-smoothstep(.0,.42,c.g));
 c*=1.-.31*dot(vUv-.5,vUv-.5);
 gl_FragColor=vec4(c,1.);
 }`,
});
composer.addPass(grade);
composer.addPass(
  new UnrealBloomPass(new T.Vector2(512, 256), 0.19, 0.28, 1.32),
);
composer.addPass(new OutputPass());
const fxaa = new ShaderPass(FXAAShader);
composer.addPass(fxaa);
export let quality =
  [0, 1, 2].find((q) => String(q) === localStorage.elysiaQuality) ??
  (mobile ? 0 : 2);
const dayAmbient = ambient.color.clone(),
  daySun = sun.color.clone();
export function solarEclipse(phase: number) {
  const a =
    T.MathUtils.smoothstep(phase, 0.19, 0.39) *
    (1 - T.MathUtils.smoothstep(phase, 0.8, 0.995));
  if (a === eclipseLight.value) return;
  eclipseLight.value = a;
  ambient.intensity = 1.51 * (1 - 0.6 * a);
  ambient.color.copy(dayAmbient).lerp(duskAmbient, a);
  sun.intensity = 2.21 * (1 - 0.75 * a);
  sun.color.copy(daySun).lerp(duskSun, a);
  scene.fog!.color.setHex(0xa3b6e4).lerp(nightHaze, a);
}
const nightHaze = new T.Color(0x372469),
  duskAmbient = new T.Color(0.45, 0.211, 1),
  duskSun = new T.Color(1, 0.403, 0.401);
export function resize(q = quality) {
  quality = q;
  localStorage.elysiaQuality = q;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const limit = mobile
    ? [495000, 862000, 1350000][q]
    : [1120000, 2240000, 3900000][q];
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      [0.88, 1, 1.5][q],
      Math.sqrt(limit / Math.max(1, innerWidth * innerHeight)),
    ),
  );
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = q > 0;
  sun.shadow.mapSize.setScalar(q == 2 ? 2048 : 1024);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  renderer.toneMapping = q ? T.NeutralToneMapping : T.NoToneMapping;
  renderer.toneMappingExposure = 1.02;
  if (q !== 2 && composer.readBuffer.width > 1) {
    // Free the full-resolution HDR, depth and bloom targets on downgrade.
    composer.setSize(1, 1);
  }
  if (q === 2) {
    // The scene pass writes into readBuffer. Keep its depth attachment
    // until the grade pass has sampled it, then bloom the HDR result.
    composer.setPixelRatio(1);
    composer.setSize(canvas.width, canvas.height);
    for (const rt of [composer.readBuffer, composer.writeBuffer]) {
      if (
        !rt.depthTexture ||
        rt.depthTexture.image.width !== canvas.width ||
        rt.depthTexture.image.height !== canvas.height
      ) {
        rt.depthTexture?.dispose();
        rt.depthTexture = new T.DepthTexture(canvas.width, canvas.height);
      }
    }
    fxaa.uniforms.resolution.value.set(1 / canvas.width, 1 / canvas.height);
    grade.uniforms.pixel.value.copy(fxaa.uniforms.resolution.value);
  }
}
resize();
addEventListener("resize", () => resize());
export function render() {
  sky.position.copy(camera.position);
  if (quality === 2) {
    grade.uniforms.depthMap.value = composer.readBuffer.depthTexture;
    composer.render();
  } else renderer.render(scene, camera);
}
