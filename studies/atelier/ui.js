const defaults = {
  variant: "B",
  version: "Game",
  mode: "color",
  view: "face",
  angle: 0,
  zoom: 1,
  hair: true,
  lines: true,
  light: 0,
  expression: "Neutral",
  pose: "stand",
  phase: 0,
};
const sheets = import.meta.glob("../../docs/references/serena/0[1-6]*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const angles = (value) => ((((value + 180) % 360) + 360) % 360) - 180;
const zoom = (value) => Math.max(0.7, Math.min(2.2, value));
const id = (key) => document.getElementById(key);
const pressed = (node, value) => {
  if (node.getAttribute("aria-pressed") !== String(value))
    node.setAttribute("aria-pressed", String(value));
};
const choices = document.querySelectorAll(
  "button[data-variant],button[data-angle],button[data-view],button[data-version],button[data-mode]",
);

export function init(draw, canvas) {
  const state = { ...defaults };
  let playing = false,
    turning = false,
    swapping = false,
    swapTimer;
  let pending = false,
    last = 0,
    revision = 0;
  const request = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(render);
  };
  const anglesByButton = document.querySelectorAll("[data-angle]");
  function syncAngle() {
    const a = Math.round(angles(state.angle));
    const value = (a === -180 ? 180 : a) + "°";
    if (
      id("degrees").textContent === value &&
      anglesByButton[0].hasAttribute("aria-pressed")
    )
      return;
    id("degrees").textContent = value;
    for (const el of anglesByButton)
      pressed(el, angles(a - Number(el.dataset.angle)) === 0);
  }
  function setRange(key) {
    const input = id(key);
    input.value = state[key];
    const percent =
      (100 * (Number(input.value) - Number(input.min))) /
      (Number(input.max) - Number(input.min));
    input.style.setProperty("--fill", percent + "%");
  }
  function sync() {
    canvas.toggleAttribute(
      "data-full",
      state.view === "body" || state.view === "action",
    );
    for (const el of choices) {
      const [key, value] = Object.entries(el.dataset)[0];
      if (key !== "angle") pressed(el, state[key] === value);
    }
    id("variant").textContent =
      state.variant === "Old" ? "従来" : state.variant;
    id("variant").toggleAttribute("data-old", state.variant === "Old");
    id("badge").textContent = state.version.toUpperCase();
    for (const key of ["expression", "pose"]) id(key).value = state[key];
    setRange("zoom");
    setRange("light");
    id("fit").textContent = Math.round(state.zoom * 100) + "%";
    id("lighting").textContent = state.light + "°";
    id("light").disabled = state.mode === "base";
    id("lines").disabled = state.mode !== "color";
    pressed(id("lines"), state.lines && state.mode === "color");
    pressed(id("hair"), state.hair);
    pressed(id("play"), playing);
    pressed(id("turn"), turning);
    pressed(id("swap"), swapping);
    id("play").querySelector("span").textContent = playing ? "停止" : "再生";
    id("swap").querySelector("span").textContent = swapping
      ? "交互表示を停止"
      : "A・Bを交互に表示";
    id("play").disabled = id("phase").disabled = state.pose === "T";
  }
  function cancelSwap() {
    clearTimeout(swapTimer);
    swapping = false;
  }
  function stop() {
    playing = turning = false;
    cancelSwap();
  }
  function update() {
    sync();
    request();
  }
  async function render(now) {
    pending = false;
    const seq = ++revision;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = playing || turning ? now : 0;
    if (playing) {
      const seconds = {
        stand: 3,
        idle: 3,
        guard: 2,
        run: 0.86,
        dodge: 0.84,
        strike: 0.9,
      };
      state.phase = (state.phase + dt / seconds[state.pose]) % 1;
    }
    if (turning) state.angle = angles(state.angle + dt * 23);
    syncAngle();
    setRange("phase");
    id("position").textContent = Math.round(state.phase * 100) + "%";
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2, 1500 / Math.max(w, h));
    const loading = id("loading");
    const delayed = setTimeout(() => {
      if (seq === revision) {
        loading.textContent = "モデルを読み込み中…";
        loading.hidden = false;
      }
    }, 280);
    try {
      const stats = await draw(
        { ...state },
        Math.round(w * ratio),
        Math.round(h * ratio),
      );
      if (seq !== revision || !stats) return;
      loading.hidden = true;
      const info =
        stats.calls +
        " 描画　·　" +
        stats.triangles.toLocaleString("ja-JP") +
        " 三角形";
      if (id("info").textContent !== info) id("info").textContent = info;
      if (playing || turning) request();
      if (swapping) {
        // Time each comparison from the first rendered frame, including cold loads.
        clearTimeout(swapTimer);
        swapTimer = setTimeout(() => {
          state.variant = state.variant === "A" ? "B" : "A";
          update();
        }, 1500);
      }
    } catch (error) {
      if (seq !== revision) return;
      console.error(error);
      stop();
      sync();
      loading.textContent =
        "モデルを表示できませんでした。再読み込みをお試しください。";
      loading.hidden = false;
    } finally {
      clearTimeout(delayed);
    }
  }
  for (const button of choices) {
    button.onclick = () => {
      const [key, value] = Object.entries(button.dataset)[0];
      state[key] = key === "angle" ? Number(value) : value;
      if (key === "variant") stop();
      if (key === "angle") turning = false;
      if (key === "view") {
        state.zoom = 1;
        if (value === "action" && ["stand", "T"].includes(state.pose))
          state.pose = "guard";
      }
      update();
    };
  }
  for (const key of ["pose", "expression", "zoom", "phase", "light"]) {
    id(key).oninput = (event) => {
      const value = event.target.value;
      state[key] =
        key === "pose" || key === "expression" ? value : Number(value);
      if (key === "phase") playing = false;
      if (key === "pose") {
        state.phase = 0;
        if (value === "T") playing = false;
        if (["guard", "run", "dodge", "strike"].includes(value)) {
          state.view = "action";
          state.zoom = 1;
        } else if (state.view === "action") state.view = "body";
      }
      update();
    };
  }
  for (const key of ["hair", "lines"])
    id(key).onclick = () => {
      state[key] = !state[key];
      update();
    };
  id("fit").onclick = () => {
    state.zoom = 1;
    update();
  };
  id("swap").onclick = () => {
    if (swapping) cancelSwap();
    else {
      turning = playing = false;
      swapping = true;
      state.variant = state.variant === "A" ? "B" : "A";
    }
    update();
  };
  id("play").onclick = () => {
    cancelSwap();
    playing = !playing;
    update();
  };
  id("turn").onclick = () => {
    cancelSwap();
    turning = !turning;
    update();
  };
  id("reset").onclick = () => {
    stop();
    Object.assign(state, defaults);
    document.querySelector("aside").scrollTop = 0;
    update();
  };
  const pointers = new Map();
  function distance() {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || pointers.size === 2) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    turning = false;
    update();
  };
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    if (pointers.size === 2) {
      const before = distance();
      pointers.set(e.pointerId, e);
      if (before > 4) state.zoom = zoom((state.zoom * distance()) / before);
    } else {
      const dx = pointers.get(e.pointerId).clientX - e.clientX;
      pointers.set(e.pointerId, e);
      state.angle = angles(state.angle + (dx * 220) / canvas.clientWidth);
    }
    update();
  };
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    state.zoom = zoom(state.zoom * Math.exp(-e.deltaY * 0.001));
    update();
  };
  canvas.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    turning = false;
    state.angle = angles(state.angle + (e.key === "ArrowRight" ? 5 : -5));
    update();
  };
  const dialog = document.querySelector("dialog"),
    sheet = id("sheet"),
    box = id("sheetView");
  const names = [
    "顔の四面図",
    "頭部",
    "髪の構造",
    "目と表情",
    "全身",
    "衣装と装飾",
  ];
  Object.keys(sheets)
    .sort()
    .forEach((path, i) =>
      sheet.add(new Option("0" + (i + 1) + "　" + names[i], path)),
    );
  function enlarge(on) {
    box.classList.toggle("enlarged", on);
    pressed(id("enlarge"), on);
    id("enlarge").textContent = on ? "全体" : "拡大";
    box.scrollTo(0, 0);
  }
  function openSheet(index) {
    sheet.selectedIndex = (index + sheet.length) % sheet.length;
    enlarge(false);
    id("artwork").src = sheets[sheet.value];
    id("artwork").alt = sheet.selectedOptions[0].text;
    id("sheetNo").textContent = sheet.selectedIndex + 1 + " / " + sheet.length;
  }
  id("ref").onclick = () => {
    stop();
    update();
    openSheet(
      {
        face: state.expression !== "Neutral" ? 3 : 0,
        hair: 2,
        body: 4,
        cloth: 5,
        action: 4,
      }[state.view],
    );
    dialog.showModal();
  };
  id("close").onclick = () => dialog.close();
  sheet.onchange = () => openSheet(sheet.selectedIndex);
  id("prev").onclick = () => openSheet(sheet.selectedIndex - 1);
  id("next").onclick = () => openSheet(sheet.selectedIndex + 1);
  id("enlarge").onclick = id("artwork").onclick = () =>
    enlarge(!box.classList.contains("enlarged"));
  new ResizeObserver(request).observe(canvas);
  update();
}
