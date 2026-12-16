const guide = new URL(
  "../../assets/characters/v080/guide.webp",
  import.meta.url,
).href;
const $ = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);
const buttonSet = (key, value) =>
  all("[data-" + key + "]").forEach((button) => {
    const pressed = String(button.dataset[key] === String(value));
    if (button.getAttribute("aria-pressed") !== pressed)
      button.setAttribute("aria-pressed", pressed);
  });

const plates = {
  front: "正面",
  revision: "修正前後",
  angles: "斜め・横顔",
  views: "全角度",
  camera: "画角",
  depth: "後ろ髪の厚み",
  crown: "頭頂部",
  profile: "側面",
  back: "背面",
  body: "全身",
  light: "照明",
  expression: "表情",
  blink: "閉眼",
  overlay: "重ね合わせ",
  base: "髪なし",
  mobile: "画質",
  phone: "スマホ表示",
  poses: "ポーズ",
  layers: "輪郭と色",
  blender: "Blender",
};
const archive = import.meta.env.DEV ? "../../docs/v081/" : "./review/";
const clips = {
  turn: "頭部の全周回転",
  full: "全身の全周回転",
  profileTurn: "正面から横顔",
  look: "表情・まばたき",
  idle: "待機",
  zoom: "ズーム操作",
};
function gallery(stop, resume) {
  const dialog = $("gallery"),
    video = $("video"),
    image = $("plate");
  image.onerror = video.onerror = () => {
    $("media-error").hidden = false;
  };
  function open(isMovie, key) {
    stop();
    const group = isMovie ? clips : plates;
    $("media-title").textContent = isMovie
      ? "3Dモデルの動画"
      : "原画と3Dモデルの比較";
    $("links").replaceChildren();
    function show(link) {
      for (const child of $("links").children)
        child.setAttribute("aria-current", String(child === link));
      $("open-media").href = link.href;
      image.hidden = isMovie;
      video.hidden = !isMovie;
      $("media-error").hidden = true;
      if (isMovie) {
        video.src = link.href;
        video.play().catch(() => {}); // iOS may require the player's own play button.
      } else {
        image.alt = link.textContent;
        image.src = link.href;
      }
    }
    for (const [id, title] of Object.entries(group)) {
      const a = document.createElement("a");
      a.href = archive + id + (isMovie ? ".mp4" : ".jpg");
      a.textContent = title;
      $("links").append(a);
      a.onclick = (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        show(a);
      };
      if (key === id) show(a);
    }
    // Select the first link when the gallery is opened from the toolbar.
    if (!key) show($("links").firstChild);
    dialog.showModal();
  }
  $("movies").onclick = () => open(true);
  $("stills").onclick = () => open(false);
  $("dismiss").onclick = () => dialog.close();
  dialog.onclose = () => {
    video.pause();
    resume();
  };
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (
      e.clientX < left ||
      e.clientX > right ||
      e.clientY < top ||
      e.clientY > bottom
    )
      dialog.close();
  };
  const media = new URLSearchParams(location.search).get("media");
  if (Object.hasOwn(clips, media) || Object.hasOwn(plates, media))
    open(Object.hasOwn(clips, media), media);
}

// The camera travels independently of the pose. Keep the same framing and time
// when switching between assets so comparisons do not change the subject.
const cameras = { face: 1, bust: 0.43, full: 0.2 };
const normalize = (a) => (((a % 360) + 540) % 360) - 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fps = 30;

export function init(draw, canvas) {
  const main = document.querySelector("main"),
    stage = document.querySelector(".stage"),
    surface = $("surface"),
    art = $("art"),
    wait = $("wait");
  const state = {
    version: draw ? "new" : "Ref",
    pose: "stand",
    zoom: 1,
    yaw: 0,
    pitch: 0,
    panX: 0,
    panY: 0,
    hair: true,
    gems: true,
    gray: false,
    dark: false,
    outline: true,
    shade: true,
    light: "diagonal",
    quality: matchMedia("(pointer: coarse)").matches ? "mobile" : "high",
    depth: 0.2,
    correction: 1,
    expression: 0,
    time: 0,
    motion: null,
  };
  $("quality").value = state.quality;
  let playing = false,
    previous,
    idleTime = 0;
  let free = false,
    moving = false,
    lastModel;
  let scheduled = false,
    rendering = false,
    dirty = false,
    fence;
  const gl = draw && canvas.getContext("webgl2");
  const ref = () => state.version === "Ref";
  const running = () =>
    !ref() && (playing || (state.pose === "idle" && !state.motion));
  const duration = () => ($("loop").value === "turn" ? 8 : 6);
  const frame = () => Math.round(state.time * fps);
  const fallback = () => {
    wait.textContent = "3Dを読み込めません。比較画像と動画をご覧ください。";
    wait.hidden = false;
  };

  function pause() {
    previous = undefined;
    playing = false;
    $("play").setAttribute("aria-label", "再生");
    $("play").querySelector("use").setAttribute("href", "#playmark");
  }
  function freeze() {
    pause();
    state.motion = null;
    state.time = 0;
  }
  function setPane(id) {
    for (const panel of all(".pane")) panel.hidden = panel.id !== id;
    buttonSet("pane", id);
    fold(false);
  }
  function fold(collapsed) {
    $("options").hidden = collapsed;
    $("fold").setAttribute("aria-expanded", String(!collapsed));
    $("fold").setAttribute(
      "aria-label",
      collapsed ? "パネルを開く" : "パネルを閉じる",
    );
    main.classList.toggle("folded", collapsed);
  }
  function focus(hide) {
    main.classList.toggle("focused", hide);
    $("restore").hidden = !hide;
    $(hide ? "restore" : "focus").focus({ preventScroll: true });
  }
  function orient() {
    const y = Math.round(normalize(state.yaw)),
      p = Math.round(state.pitch);
    const fixed = p === 0 ? (y === -180 ? 180 : y) : null;
    const label = "水平 " + y + "°　上下 " + p + "°";
    if ($("degrees").textContent === label) return;
    $("degrees").textContent = label;
    $("preset").value = String(
      fixed ?? (p === 90 ? "top" : p === 15 ? "up" : p === -15 ? "down" : ""),
    );
    if ($("preset").selectedIndex < 0) $("preset").value = "";
    buttonSet("angle", fixed);
  }
  function syncArtwork() {
    if (art.hidden) return;
    const w = surface.clientWidth,
      h = surface.clientHeight;
    art.style.width = Math.min(w, h) * state.zoom + "px";
    art.style.left = 50 + state.panX * 100 + "%";
    art.style.top = 50 + state.panY * 100 + "%";
    art.style.opacity = ref() ? 1 : $("opacity").value / 100;
  }
  function cameraLabel() {
    const key = Object.keys(cameras).find(
      (k) => Math.abs(state.zoom - cameras[k]) < 0.0001,
    );
    buttonSet("camera", free ? "free" : key);
    const ratio = state.zoom.toFixed(state.zoom < 1 ? 2 : 1) + "×";
    if ($("zoom").textContent !== ratio) $("zoom").textContent = ratio;
  }
  function sync() {
    const over = $("overlay").checked && !ref();
    $("source").textContent = ref()
      ? "原画 07"
      : (over ? "原画 07 ＋ " : "") +
        (state.version === "old" ? "3D  0.8.0 C" : "3D  0.8.1");
    canvas.hidden = ref();
    art.hidden = !ref() && !over;
    syncArtwork();
    if (ref()) wait.hidden = true;
    else if (lastModel !== state.version + state.quality) {
      wait.textContent = "モデルを読み込み中…";
      wait.hidden = false;
    }
    $("degrees").hidden = ref();
    stage.classList.toggle("dark", state.dark && !ref());
    stage.classList.toggle("reference", ref());
    stage.classList.toggle("free", free);
    $("dark").setAttribute("aria-pressed", String(state.dark));
    $("dark")
      .querySelector("use")
      .setAttribute("href", state.dark ? "#sun" : "#moon");
    $("night").checked = state.dark;
    $("hint").textContent = !draw
      ? "3Dを表示できません。比較画像と動画をご覧ください。"
      : ref()
        ? "原画07・ドラッグで移動、ピンチで拡大縮小"
        : free
          ? "ドラッグで移動・自由カメラをもう一度押すと回転"
          : matchMedia("(pointer: coarse)").matches
            ? "1本指で回転・2本指で移動とズーム・ダブルタップで正面"
            : "ドラッグで回転・Shift＋ドラッグで移動・ホイールでズーム";
    buttonSet("model", state.version);
    buttonSet(
      "exp",
      state.motion && state.motion !== "turn" ? null : state.expression,
    );
    buttonSet("pose", state.pose);
    for (const el of all(
      ".pane input,.pane button,.pane select,#angles button,#preset,#dark",
    ))
      el.disabled = ref();
    if (!draw)
      for (const el of all(
        '[data-model]:not([data-model="Ref"]),[data-camera="bust"],[data-camera="full"]',
      ))
        el.disabled = true;
    $("depth").disabled = state.version !== "new";
    $("strength").value = $("amount").value + "%";
    $("alpha").hidden = $("opacity").hidden = !over;
    $("alpha").value = $("opacity").value + "%";
    $("play").setAttribute("aria-label", playing ? "停止" : "再生");
    $("play")
      .querySelector("use")
      .setAttribute("href", playing ? "#pause" : "#playmark");
    $("seek").max = duration() * fps;
    if (!ref()) orient();
    cameraLabel();
  }

  // One in-flight render at most. Coalesce requests while the GLB loads,
  // keeping the latest pose/gesture. Do not animate a hidden page or gallery.
  function schedule() {
    dirty = true;
    if (!running() && !$("gallery").open)
      surface.setAttribute("aria-busy", "true");
    if (scheduled || rendering || document.hidden || $("gallery").open) return;
    scheduled = true;
    requestAnimationFrame(render);
  }
  function update() {
    sync();
    schedule();
  }
  async function render(now) {
    scheduled = false;
    if (document.hidden || $("gallery").open) return;
    if (fence) {
      if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED)
        return schedule();
      gl.deleteSync(fence);
      fence = null;
    }
    const live = running();
    const dt = previous == null ? 0 : (now - previous) / 1000;
    if (live && !moving && dt > 0 && dt < 1 / fps - 0.001) return schedule();
    previous = live ? now : undefined;
    if (playing) state.time = (state.time + dt) % duration();
    if (state.pose === "idle" && !state.motion)
      idleTime = (idleTime + dt) % 3600;
    dirty = false;
    rendering = true;
    $("counter").value = frame() + " / " + duration() * fps + " コマ";
    $("seek").value = frame();
    cameraLabel();
    syncArtwork();
    try {
      if (!ref()) {
        const snapshot = { ...state };
        if (snapshot.pose === "idle" && !snapshot.motion)
          snapshot.time = idleTime;
        if (live || moving) {
          const mobile = state.quality === "mobile";
          snapshot.pixelRatio = Math.min(
            devicePixelRatio,
            mobile ? 1.35 : 2,
            (mobile ? 820 : 1380) /
              Math.max(1, surface.clientHeight, surface.clientWidth),
          );
        }
        const result = await draw(snapshot);
        if (gl) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!dirty && result) {
          state.yaw = normalize(result.yaw ?? snapshot.yaw);
          state.pitch = result.pitch ?? snapshot.pitch;
          orient();
        }
      }
      if (!dirty) {
        surface.setAttribute("aria-busy", "false");
        wait.hidden = true;
        lastModel = state.version + state.quality;
      }
    } catch (error) {
      pause();
      if (state.pose === "idle") state.pose = "stand";
      if (!ref()) fallback();
      console.error(error);
    } finally {
      rendering = false;
      if (dirty || running()) schedule();
    }
  }

  let sceneCamera = { version: "new", zoom: 1, panX: 0, panY: 0 };
  function version(v) {
    pause();
    if (v === "Ref" && !ref()) {
      const { version, zoom, panX, panY } = state;
      sceneCamera = { version, zoom, panX, panY };
      state.zoom = 1;
      state.panX = state.panY = 0;
      $("overlay").checked = false;
    } else if (ref() && v !== "Ref") {
      Object.assign(state, sceneCamera);
    }
    state.version = v;
    update();
  }
  function fixed(yaw, pitch = 0) {
    freeze();
    state.yaw = normalize(yaw);
    state.pitch = clamp(pitch, -90, 90);
    if (yaw || pitch) $("overlay").checked = false;
    update();
  }
  function zoom(value) {
    state.zoom = clamp(value, 0.14, 3.4);
    // Below face framing the camera tracks the torso. Do not leave an
    // independent floating reference at the old eye height.
    if (state.zoom < 1 && $("overlay").checked) {
      $("overlay").checked = false;
      sync();
    }
    schedule();
  }
  function frameCamera(name) {
    if (name === "free") free = !free;
    else {
      if (ref() && name !== "face" && draw) state.version = sceneCamera.version;
      free = false;
      state.panX = state.panY = 0;
      zoom(cameras[name]);
    }
    update();
  }
  function resetCamera() {
    frameCamera("face");
    fixed(0);
  }
  function sample(t) {
    pause();
    $("overlay").checked = false;
    state.time = clamp(Math.round(t * fps) / fps, 0, duration());
    state.motion = $("loop").value;
    update();
  }
  for (const el of all("[data-model]"))
    el.onclick = () => version(el.dataset.model);
  for (const el of all("[data-pane]"))
    el.onclick = () => setPane(el.dataset.pane);
  for (const el of all("[data-camera]"))
    el.onclick = () => frameCamera(el.dataset.camera);
  for (const el of all("[data-angle]"))
    el.onclick = () => fixed(+el.dataset.angle);
  for (const el of all("[data-pose]"))
    el.onclick = () => {
      freeze();
      state.pose = el.dataset.pose;
      idleTime = 0;
      update();
    };
  for (const el of all("[data-exp]"))
    el.onclick = () => {
      freeze();
      state.expression = +el.dataset.exp;
      update();
    };
  $("preset").onchange = (e) => {
    const value = e.target.value;
    const pitches = { top: 90, up: 15, down: -15 };
    if (Object.hasOwn(pitches, value)) fixed(0, pitches[value]);
    else fixed(+value);
  };
  $("reset").onclick = resetCamera;
  $("zoom").onclick = () => frameCamera("face");
  $("plus").onclick = () => zoom(state.zoom * 1.2);
  $("minus").onclick = () => zoom(state.zoom / 1.2);
  $("focus").onclick = () => focus(true);
  $("restore").onclick = () => focus(false);
  $("fold").onclick = () => fold(!$("options").hidden);
  document.addEventListener("keydown", (e) => {
    if (
      e.key === "Escape" &&
      main.classList.contains("focused") &&
      !$("gallery").open
    )
      focus(false);
  });
  for (const [id, prop] of Object.entries({
    hair: "hair",
    ornaments: "gems",
    clay: "gray",
    shade: "shade",
    outline: "outline",
    night: "dark",
  })) {
    $(id).onchange = () => {
      state[prop] = $(id).checked;
      update();
    };
  }
  for (const name of ["quality", "light", "depth"]) {
    $(name).onchange = () => {
      state[name] = name === "depth" ? +$(name).value : $(name).value;
      update();
    };
  }
  $("amount").oninput = () => {
    state.correction = +$("amount").value / 100;
    update();
  };
  $("dark").onclick = () => {
    state.dark = !state.dark;
    update();
  };
  $("overlay").onchange = () => {
    if ($("overlay").checked) resetCamera();
    else update();
  };
  $("opacity").oninput = () => {
    $("alpha").value = $("opacity").value + "%";
    syncArtwork();
  };
  $("back").onclick = () => sample((frame() - 1) / fps);
  $("next").onclick = () => sample((frame() + 1) / fps);
  $("seek").oninput = () => sample(+$("seek").value / fps);
  $("loop").onchange = () => sample(0);
  $("play").onclick = () => {
    if (playing) pause();
    else {
      $("overlay").checked = false;
      if (!state.motion)
        state.time =
          $("loop").value === "turn" ? ((state.yaw + 360) % 360) / 45 : 0;
      state.motion = $("loop").value;
      playing = true;
      previous = undefined;
    }
    update();
  };

  // Rebase after each change in finger count. Otherwise the first single
  // pointer after a pinch would rotate by the distance between the fingers.
  const fingers = new Map();
  let tap, lastTap, pinch;
  function pair() {
    const [a, b] = fingers.values();
    return {
      x: (a.x + b.x) * 0.5,
      y: (a.y + b.y) * 0.5,
      distance: Math.max(3, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  function pan(x, y) {
    state.panX = clamp(x, -0.45, 0.45);
    state.panY = clamp(y, -0.45, 0.45);
  }
  surface.onpointerdown = (e) => {
    if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    const point = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    surface.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, point);
    if (fingers.size === 1) tap = point;
    else {
      lastTap = tap = null;
      pinch = {
        ...pair(),
        zoom: state.zoom,
        panX: state.panX,
        panY: state.panY,
      };
    }
  };
  surface.oncontextmenu = (e) => e.preventDefault();
  surface.onpointermove = (e) => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    const x = e.clientX,
      y = e.clientY;
    if (tap && Math.hypot(x - tap.x, y - tap.y) < 3) return;
    tap = lastTap = null;
    moving = true;
    fingers.set(e.pointerId, { x, y });
    const w = surface.clientWidth,
      h = surface.clientHeight;
    if (fingers.size === 2) {
      const p = pair();
      pan(pinch.panX + (p.x - pinch.x) / w, pinch.panY + (p.y - pinch.y) / h);
      zoom((pinch.zoom * p.distance) / pinch.distance);
    } else if (fingers.size === 1) {
      if (free || ref() || e.shiftKey || e.buttons & 6) {
        pan(state.panX + (x - old.x) / w, state.panY + (y - old.y) / h);
      } else {
        if (state.motion || $("overlay").checked) {
          freeze();
          $("overlay").checked = false;
          sync();
        }
        state.yaw = normalize(
          state.yaw - ((x - old.x) * 230) / Math.min(w, 630),
        );
        state.pitch = clamp(
          state.pitch + ((y - old.y) * 130) / Math.min(h, 630),
          -90,
          90,
        );
      }
      schedule();
    }
  };
  function release(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (fingers.size === 2)
      pinch = {
        ...pair(),
        zoom: state.zoom,
        panX: state.panX,
        panY: state.panY,
      };
    if (fingers.size) return;
    if (e.type === "pointerup" && tap && e.timeStamp - tap.time < 300) {
      if (
        lastTap &&
        tap.time - lastTap.time < 340 &&
        Math.hypot(lastTap.x - tap.x, lastTap.y - tap.y) < 32
      ) {
        lastTap = null;
        resetCamera();
      } else lastTap = tap;
    }
    tap = null;
    if (moving) {
      moving = false;
      update();
    }
  }
  surface.onpointerup =
    surface.onpointercancel =
    surface.onlostpointercapture =
      release;
  surface.onkeydown = (e) => {
    if (e.key === "Home") {
      e.preventDefault();
      resetCamera();
      return;
    }
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const x = (e.key === "ArrowLeft") - (e.key === "ArrowRight");
    const y = (e.key === "ArrowUp") - (e.key === "ArrowDown");
    if (free || ref()) {
      pan(state.panX - x * 0.04, state.panY - y * 0.04);
      schedule();
    } else {
      const step = e.shiftKey ? 15 : 1;
      fixed(state.yaw + x * step, state.pitch + y * step);
    }
  };
  surface.addEventListener(
    "wheel",
    (e) => {
      if (e.metaKey) return;
      e.preventDefault();
      const distance = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      zoom(state.zoom * Math.exp(-distance * (e.ctrlKey ? 0.007 : 0.0015)));
    },
    { passive: false },
  );

  art.onerror = () => {
    wait.textContent = "原画を読み込めませんでした。";
    wait.hidden = false;
  };
  art.src = guide;
  setPane("pose");
  if (innerHeight < 650 && innerHeight > innerWidth) fold(true);
  gallery(pause, schedule);
  new ResizeObserver(schedule).observe(surface);
  document.addEventListener("visibilitychange", () => {
    previous = undefined;
    schedule();
  });
  update();
}
