import * as T from "three";
import { scene, V } from "../../src/render";
import { height } from "./valley";
// One instanced pass for foot contact and hover shadows. Match both the
// camber of the stone path and the terrain when shadow maps are turned off.
export function contactShadows(
  hero: { root: T.Group; ankle: (left: boolean) => T.Vector3 },
  enemies: {
    p: T.Vector3;
    type: number;
    hp: number;
    model: { root: T.Object3D };
  }[],
) {
  const stamp = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI * 0.5),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexShader: `varying vec2 q;varying float dark;
    void main(){
     q=2.*uv-1.; dark=instanceColor.x;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
      fragmentShader: `varying vec2 q;varying float dark;
      void main(){float r=dot(q,q);gl_FragColor=vec4(.025,.033,.091,dark*exp(-4.5*r)*(1.-smoothstep(.66,1.,r)));}`,
    }),
    3 + enemies.length,
  );
  const stampPose = new T.Object3D(),
    normal = new V(),
    up = new V(0, 1, 0),
    opacity = new T.Color();
  stamp.renderOrder = -2;
  stamp.frustumCulled = false;
  scene.add(stamp);
  function add(p: T.Vector3, w: number, h: number, strength: number) {
    const { x, z } = p,
      y = height(x, z);
    if (y < -0.61 || strength <= 0) return;
    const slope = (a: number, b: number) =>
      T.MathUtils.clamp(a - b, -0.128, 0.128);
    normal
      .set(
        slope(height(x - 0.13, z), height(x + 0.13, z)),
        0.26,
        slope(height(x, z - 0.13), height(x, z + 0.13)),
      )
      .normalize();
    stampPose.position.set(x, y + 0.031, z);
    stampPose.quaternion.setFromUnitVectors(up, normal);
    stampPose.scale.set(w, 1, h);
    stampPose.updateMatrix();
    stamp.setMatrixAt(stamp.count, stampPose.matrix);
    stamp.setColorAt(stamp.count++, opacity.setRGB(strength, 0, 0));
  }
  return () => {
    stamp.count = 0;
    const p = hero.root.position;
    const distance = Math.max(0, p.y - height(p.x, p.z));
    add(p, 0.782, 0.612, 0.45 / (1 + distance));
    if (distance < 0.15)
      for (const left of [true, false]) {
        const a = hero.ankle(left);
        add(
          a,
          0.195,
          0.254,
          0.41 *
            (1 - T.MathUtils.smoothstep(a.y - height(a.x, a.z), 0.18, 0.43)),
        );
      }
    for (const e of enemies)
      if (e.hp && e.model.root.visible && p.distanceToSquared(e.p) < 400) {
        const s = e.type === 2 ? 1.67 : 0.87;
        add(e.p, s, s * 0.755, 0.29);
      }
    stamp.instanceMatrix.needsUpdate = true;
    if (stamp.instanceColor) stamp.instanceColor.needsUpdate = true;
  };
}
