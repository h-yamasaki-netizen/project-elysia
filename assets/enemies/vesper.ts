import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import url from "./Vesper.glb?url";
import { camera, quality } from "../../src/render";

const beast = await new GLTFLoader().loadAsync(url);
// Only translation at the pelvis and animated rotations are authored in Blender.
for (const clip of beast.animations) {
  clip.tracks = clip.tracks.filter(
    (t) => t.name.endsWith(".quaternion") || t.name === "hips.position",
  );
  clip.tracks.forEach((t) => t.scale(1 / clip.duration));
  clip.duration = 1;
}

export function vesper(root: T.Group) {
  const rig = clone(beast.scene);
  root.add(rig);
  rig.rotation.y = Math.PI;
  const high = rig.getObjectByName("H_VesperBody") as T.SkinnedMesh<
    T.BufferGeometry,
    T.MeshStandardMaterial | T.MeshLambertMaterial
  >;
  const low = rig.getObjectByName("L_VesperBody") as typeof high;
  const mat = new T.MeshLambertMaterial({
    map: high.material.map,
    side: T.DoubleSide,
  });
  const glow = { value: 0 },
    hurt = { value: 0 };
  mat.onBeforeCompile = (s) => {
    s.uniforms.charging = glow;
    s.uniforms.recoil = hurt;
    s.fragmentShader =
      "uniform float charging,recoil;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
   float nv=dot(inverseTransformDirection(normal,viewMatrix),normalize(vec3(-.5,.68,.45)));
   float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
   vec3 tint=diffuseColor.rgb; float ruby=step(.29,tint.r-tint.g); tint=mix(tint,sqrt(tint)*.5,.54*(1.-step(.2,tint.r)));
   outgoingLight=tint*(.67+.33*smoothstep(-.13,.04,nv))+edge*vec3(.15,.09,.25);
   outgoingLight+=ruby*(.23+1.55*charging)*vec3(1.,.03,.147)+recoil*vec3(.56,.147,.054);
   #include <opaque_fragment>`,
      );
  };
  for (const mesh of [low, high]) {
    mesh.material = mat;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
  }
  const mixer = new T.AnimationMixer(rig);
  const clips = new Map(
    beast.animations.map((c) => [
      c.name,
      mixer.clipAction(c).setLoop(T.LoopOnce, 1),
    ]),
  );
  let active: T.AnimationAction | undefined,
    followThrough = 0,
    previous = "";
  function update(state: string, age: number, wind: number, dt: number) {
    const d = root.position.distanceToSquared(camera.position);
    high.visible = d < (quality === 0 ? 62 : 245);
    low.visible = !high.visible;
    if (previous === "attack" && state === "chase") followThrough = 0.34;
    if (state !== "chase") followThrough = 0;
    previous = state;
    const charge = state === "attack" ? Math.min(1, age / wind) : 0;
    glow.value = charge;
    hurt.value =
      state === "hurt" || state === "down" ? Math.max(0, 1 - age * 6) : 0;
    let clip = "Watch",
      pos = (age / 2.56) % 1;
    if (state === "chase" || state === "patrol") {
      clip = "Bound";
      pos = (age * (state === "patrol" ? 0.73 : 1.81)) % 1;
    }
    if (charge) {
      clip = "Stalk";
      pos = Math.min(0.999, charge / 0.78);
    }
    if (charge > 0.78 || followThrough > 0) {
      clip = "Pounce";
      pos = charge
        ? ((charge - 0.78) / 0.22) * 0.34
        : 1 - (followThrough / 0.34) * 0.66;
      followThrough = Math.max(0, followThrough - dt);
    }
    if (state === "hurt" || state === "down") {
      clip = "Flinch";
      pos = Math.min(0.999, age / (state === "hurt" ? 0.21 : 1.3));
    }
    if (state === "dead") {
      clip = "Fall";
      pos = Math.min(0.999, age / 0.57);
    }
    const next = clips.get(clip)!;
    if (active !== next) {
      for (const old of clips.values())
        if (old !== active && old.isScheduled()) old.stop();
      next.reset().setEffectiveWeight(1).play();
      if (active)
        next.crossFadeFrom(active, clip === "Flinch" ? 0.025 : 0.069, false);
      active = next;
    }
    next.paused = true;
    next.time = Math.min(0.999, pos);
    mixer.update(dt);
  }
  update("idle", 0, 1, 0);
  return update;
}
