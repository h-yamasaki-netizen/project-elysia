// Share the actual v0.7 lighting, facial material and animation mixer.
import { figure as load, files, unit } from "../body/figure.js";
export { files, unit };
Object.assign(files, {
  Before: "./Serena07-Master.glb",
  Master: "./Serena071-Master.glb",
  Game: "./Serena071-Game.glb",
});
if (import.meta.env.VITE_TRIAL)
  Object.assign(files, { Five: "./Test5.glb", Ten: "./Test10.glb" });
const cache = new Map();
export function figure(version) {
  if (!cache.has(version)) cache.set(version, build(version));
  return cache.get(version);
}
async function build(version) {
  const model = await load(version);
  if (version === "Before") return model;
  const { root, apply: sample } = model;
  const poses = JSON.parse(
    root.getObjectByName("Serena071").userData.articulation,
  );
  const joints = new Map(model.joints.map((j) => [j.name, j]));
  function apply(state) {
    sample(state);
    if (import.meta.env.VITE_TRIAL && ["Five", "Ten"].includes(version)) {
      for (const o of model.parts)
        if (o.userData.edge) o.userData.edge.visible = false;
    }
    const { pose, swords } = state;
    for (const [key, value] of Object.entries(
      poses[swords ? "Grip" : "Relax"],
    )) {
      const joint = joints.get(key);
      if (pose === "T" && !swords) joint.quaternion.identity();
      else joint.rotation.set(...value, "YXZ");
    }
    for (const s of [-1, 1]) {
      const joint = (k) => joints.get((s === 1 ? "left" : "right") + k);
      // The prop is authored in the palm frame. Clear the old socket animation.
      joint("Socket").quaternion.identity();
      if (pose === "stand") {
        joint("UpperArm").rotation.set(-0.04, 0, -s * 1.34);
        joint("LowerArm").rotation.set(0.01, -s * 0.14, -s * 0.16);
        joint("Hand").rotation.set(0.06, -s * 0.05, s * 0.025);
      } else if (pose === "dodge") {
        joint("Hand").rotation.set(0.17, -s * 0.15, -s * 0.09);
      }
    }
    root.updateMatrixWorld(true);
  }
  return { ...model, apply };
}
