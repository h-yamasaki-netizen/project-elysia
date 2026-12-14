// Imported only by Vite development builds on /?lab.
import * as T from "three";
import { Howler } from "howler";
import { action, c, foes, player, resetEncounter, step } from "./game";
import { camera, render, scene } from "./render";
import { firstStrike, contact } from "./combat";
import { axis, vfxGroup } from "../assets/vfx/aurora";

export function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  document.getElementById("hud")!.hidden = true;
  const panel = host.attachShadow({ mode: "open" });
  panel.innerHTML = `<style>
 form{font:13px system-ui;position:fixed;z-index:100;bottom:14px;left:50%;transform:translateX(-50%);width:min(92vw,820px);padding:12px 16px;color:white;background:#07132dee;border:1px solid #7b93ad66;border-radius:13px;box-shadow:0 6px 32px #040b2144}
 header,div{display:flex;align-items:center;gap:8px;flex-wrap:wrap}b{color:#ffe2a8;letter-spacing:2px;font:15px Georgia}
 output{margin-left:auto;font-variant-numeric:tabular-nums;color:#90f8ff}
 button,select{background:#223654;color:white;border:1px solid #637799;border-radius:5px;padding:5px 9px;cursor:pointer}
 input{accent-color:#5ae6ff;vertical-align:middle}
 #seek{width:100%;margin:9px 0 12px}button:first-child{background:#fee4ab;color:#092039}
 @media(max-height:500px){form{bottom:3px;padding:5px 9px;font-size:11px} #seek{margin:4px 0}}
 </style><form onsubmit="return false">
 <header><b>ELYSIA　/　COMBAT LAB</b> 初段　01 <output></output></header>
 <input id="seek" aria-label="再生位置" type="range" min="0" max="950" value="0" step="1">
 <div><button type="button" id="play">再生</button><button type="button" id="next">1コマ進む</button>
 <button type="button" id="impact">命中位置</button>
 <select aria-label="再生速度" id="speed"><option>.25</option><option selected>.5</option><option>1</option></select>倍
 <select aria-label="カメラ" id="view"><option>側面</option><option>追従</option><option>正面</option></select>
 <select aria-label="対象" id="target"><option>命中</option><option>空振り</option></select>
 <label><input id="fx" type="checkbox" checked>VFX</label>
 <label><input id="hit" type="checkbox">判定</label></div></form>`;
  const el = (id: string) => panel.getElementById(id) as HTMLInputElement;
  const text = panel.querySelector("output")!;
  const check = new T.Mesh(
    new T.SphereGeometry(0.68, 12, 8),
    new T.MeshBasicMaterial({
      color: 0xffdc76,
      wireframe: true,
      depthTest: false,
    }),
  );
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineBasicMaterial({ color: 0xf54eac, depthTest: false }),
  );
  check.renderOrder = line.renderOrder = 100;
  scene.add(check, line);
  let cursor = 0,
    playing = false,
    started = false;
  function draw() {
    const pos = camera.position.clone(),
      q = camera.quaternion.clone(),
      lens = camera.fov;
    if (el("view").value !== "追従") {
      camera.position.set(
        el("view").value === "側面" ? 3.23 : 1.8,
        1.25,
        el("view").value === "側面" ? 1.45 : -4.1,
      );
      camera.lookAt(0, 0.78, -0.98);
      camera.fov = 42;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    const enemy = foes[0];
    check.position.copy(enemy.p);
    check.position.y += 1.08;
    const { base, tip } = axis(player.blades[0], 0);
    line.geometry.setFromPoints([base, tip]);
    line.frustumCulled = false;
    line.visible = check.visible = el("hit").checked;
    vfxGroup.visible = el("fx").checked;
    document
      .querySelectorAll<HTMLElement>(".damage")
      .forEach((div) => (div.style.visibility = "hidden"));
    const a = c.elapsed;
    const label = !c.active
      ? "終了"
      : a < firstStrike.windup[1]
        ? "構え"
        : a < firstStrike.active[0]
          ? "振り"
          : a <= firstStrike.active[1]
            ? "判定"
            : a < firstStrike.recovery[0]
              ? "抜き"
              : "復帰";
    text.textContent =
      label +
      "　実 " +
      Math.round(cursor) +
      " / 動作 " +
      Math.round(a * 1000) +
      " ms　HP " +
      enemy.hp;
    el("seek").value = String(cursor);
    el("play").textContent = playing
      ? "停止"
      : cursor >= 950
        ? "最初から"
        : "再生";
    render();
    camera.position.copy(pos);
    camera.quaternion.copy(q);
    camera.fov = lens;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function seek(ms: number, force = false) {
    const dest = Math.min(950, ms);
    if (!started || force || dest < cursor) {
      resetEncounter(el("target").value === "命中" ? 1.87 : 5);
      action(0);
      started = true;
      cursor = 0;
    }
    step((dest - cursor) / 1000);
    cursor = dest;
    if (cursor >= 950) playing = false;
    draw();
  }
  function inspect(t: number, reset = false) {
    playing = false;
    Howler.mute(true);
    seek(t, reset);
    Howler.mute(false);
  }
  el("play").onclick = () => {
    playing = !playing;
    seek(cursor >= 950 ? 0 : cursor);
  };
  el("next").onclick = () => inspect(cursor + 1000 / 60);
  el("impact").onclick = () => inspect(contact * 1000);
  el("seek").oninput = () => inspect(+el("seek").value);
  el("target").onchange = () => inspect(cursor, true);
  for (const id of ["hit", "fx", "view"]) el(id).onchange = draw;
  let last = performance.now();
  function loop(now: number) {
    if (playing)
      seek(
        cursor +
          Math.min(67, Math.max(0, now - last)) * Number(el("speed").value),
      );
    last = now;
    requestAnimationFrame(loop);
  }
  inspect(0);
  requestAnimationFrame(loop);
}
