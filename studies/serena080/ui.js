const guide = new URL(
  "../../assets/characters/v080/guide.webp",
  import.meta.url,
).href;
const $ = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);
const buttonSet = (key, value) =>
  all("[data-" + key + "]").forEach((button) =>
    button.setAttribute(
      "aria-pressed",
      String(button.dataset[key] === String(value)),
    ),
  );
const versions = {
  Ref: ["原画 07", "正面のマスター原画を縮小表示"],
  old: ["旧版", "v0.7.4 の比較用モデル"],
  A: ["精密3D", "立体の目とまぶた、視点補正なし"],
  B: ["顔パーツ投影", "目や口の描画を視点に合わせる"],
  C: ["複合方式", "顔パーツの投影に輪郭補正を加える"],
};
const plates = {
  front: "原画と正面",
  trace: "目と輪郭",
  craft: "毛束と髪飾り",
  angles: "斜め",
  orbit: "各方向",
  base: "髪なし・無彩色",
  expression: "表情",
  hair: "髪の幅",
  tpose: "全身",
  proportion: "頭身・肩幅",
  marks: "測定点",
  iterations: "前版との比較",
};
const archive = import.meta.env.DEV ? "../../docs/v080/svg/" : "./review/";
const clips = {
  look: "振り向き・表情",
  turn: "全周回転",
  arc: "左右の往復と表情",
};

function gallery(stop, resume) {
  const dialog = $("gallery"),
    video = $("video"),
    image = $("plate");
  function open(isMovie, key) {
    stop();
    const group = isMovie ? clips : plates;
    $("media-title").textContent = isMovie
      ? "3Dモデルの等速映像"
      : "原画と3Dモデルの比較";
    $("links").replaceChildren();
    function show(link) {
      for (const child of $("links").children)
        child.setAttribute("aria-current", String(child === link));
      $("open-media").href = link.href;
      image.hidden = isMovie;
      video.hidden = !isMovie;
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

export function init(draw, canvas) {
  const main = document.querySelector("main"),
    stage = document.querySelector(".stage");
  const surface = $("surface"),
    art = $("art"),
    wait = $("wait");
  const fps = 30,
    duration = () => ($("loop").value === "turn" ? 8 : 6);
  const defaults = {
    version: "C",
    yaw: 0,
    pitch: 0,
    zoom: 1,
    hair: true,
    gems: true,
    gray: false,
    dark: false,
    expression: 0,
    correction: 1,
    scale: 1,
    full: false,
    time: 0,
    motion: null,
  };
  const state = { ...defaults };
  if (!draw) {
    state.version = "Ref";
    for (const b of all("[data-model]")) b.disabled = b.dataset.model !== "Ref";
  }
  let playing = false,
    previous,
    scheduled = false,
    rendering = false,
    dirty = false,
    lastVersion;
  const gl = draw && canvas.getContext("webgl2");
  let fence = null;
  const isRef = () => state.version === "Ref";
  const normalize = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
  const frame = () => Math.round(state.time * fps);

  function setPane(pane) {
    $("controls").dataset.active = pane;
    buttonSet("pane", pane);
  }
  function stop() {
    playing = false;
    previous = undefined;
    $("play").setAttribute("aria-label", "再生");
    $("play").querySelector("use").setAttribute("href", "#playmark");
  }
  function freeze() {
    stop();
    state.motion = null;
    state.time = 0;
  }
  function orient(yaw, pitch) {
    const y = Math.round(yaw),
      p = Math.round(pitch);
    const snap = p === 0 ? (y === -180 ? 180 : y) : null;
    $("degrees").textContent = "水平 " + y + "°　上下 " + p + "°";
    $("preset").value = String(
      snap ?? (p === 15 && y === 0 ? "up" : p === -15 && y === 0 ? "down" : ""),
    );
    if ($("preset").selectedIndex === -1) $("preset").value = "";
    buttonSet("angle", snap);
  }
  function syncArtwork() {
    if (art.hidden) return;
    art.style.width =
      Math.min(surface.clientWidth, surface.clientHeight) * state.zoom + "px";
    art.style.opacity = isRef() ? "1" : $("opacity").value / 100;
  }
  function sync() {
    const ref = isRef(),
      over = $("overlay").checked && !ref;
    const [name, detail] = versions[state.version];
    const title = document.createElement("strong");
    title.textContent = name;
    $("method").replaceChildren(title, detail);
    $("source").textContent = ref
      ? "原画 07"
      : (over ? "原画 07 ＋ " : "") +
        "3D " +
        (state.version === "old" ? "旧版" : state.version + "案");
    canvas.hidden = ref;
    art.hidden = !ref && !over;
    syncArtwork();
    if (ref) wait.hidden = true;
    else if (lastVersion !== state.version) {
      wait.textContent = "モデルを読み込み中…";
      wait.hidden = false;
    }
    $("degrees").hidden = ref;
    stage.classList.toggle("dark", state.dark && !ref);
    stage.classList.toggle("reference", ref);
    $("dark").setAttribute("aria-pressed", String(state.dark && !ref));
    $("hint").textContent = !draw
      ? "3Dを表示できません。比較画像と動画をご覧ください。"
      : ref
        ? "原画は正面のみ・ピンチで拡大"
        : "ドラッグで回転・ピンチで拡大";
    buttonSet("model", state.version);
    buttonSet("exp", state.motion ? null : state.expression);
    for (const el of all(
      ".pane input,.pane button,.pane select,#angles button,#preset,#dark",
    ))
      el.disabled = ref;
    $("correction").hidden = state.version !== "C";
    $("strength").value = $("amount").value + "%";
    $("alpha").hidden = $("opacity").hidden = !over;
    $("alpha").value = $("opacity").value + "%";
    $("body").disabled = ref || over;
    $("seek").max = duration() * fps;
    $("play").setAttribute("aria-label", playing ? "停止" : "再生");
    $("play")
      .querySelector("use")
      .setAttribute("href", playing ? "#pause" : "#playmark");
    if (!ref) orient(state.yaw, state.pitch);
  }

  // Queue at most one draw. A drag during a model download replaces the pending
  // sample, and a paused view does no background drawing.
  function schedule() {
    dirty = true;
    if (scheduled || rendering) return;
    scheduled = true;
    requestAnimationFrame(render);
  }
  function update() {
    sync();
    schedule();
  }
  async function render(now) {
    scheduled = false;
    if ($("gallery").open) return;
    // Do not queue motion frames behind unfinished GPU work. Never wait on
    // the input thread. The next rAF picks up the latest drag or scrub value.
    if (fence && !isRef()) {
      if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED)
        return schedule();
      gl.deleteSync(fence);
      fence = null;
    }
    if (playing && previous != null && now - previous < 1000 / fps - 1)
      return schedule();
    dirty = false;
    rendering = true;
    if (playing) {
      state.time =
        (state.time + (previous == null ? 0 : (now - previous) / 1000)) %
        duration();
      previous = now;
    }
    $("counter").value = frame() + " / " + duration() * fps + " コマ";
    $("seek").value = frame();
    $("zoom").textContent = state.zoom.toFixed(1) + "×";
    syncArtwork();
    try {
      if (!isRef()) {
        const snapshot = { ...state };
        // Lower only the interactive render target. Restore native still quality
        // after a drag, a pinch, or playback, keeping overlays at CSS resolution.
        if (playing || moving) {
          snapshot.pixelRatio = Math.min(
            devicePixelRatio,
            1.35,
            840 / Math.max(1, surface.clientWidth, surface.clientHeight),
          );
        }
        const result = await draw(snapshot);
        if (gl) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!dirty && result) {
          state.yaw = normalize(result.yaw ?? snapshot.yaw);
          state.pitch = result.pitch ?? snapshot.pitch;
          orient(state.yaw, state.pitch);
        }
      }
      if (!dirty) {
        wait.hidden = true;
        lastVersion = state.version;
      }
    } catch (error) {
      stop();
      if (!isRef()) {
        wait.textContent = "表示できません。比較画像と動画をご覧ください。";
        wait.hidden = false;
      }
      console.error(error);
    } finally {
      rendering = false;
      if (dirty || playing) schedule();
    }
  }
  function fixed(yaw, pitch = 0) {
    freeze();
    state.yaw = normalize(yaw);
    state.pitch = Math.max(-60, Math.min(60, pitch));
    update();
  }
  function zoom(value) {
    state.zoom = Math.max(0.68, Math.min(2.6, value));
    schedule();
  }
  function sample(t) {
    stop();
    state.time = Math.max(0, Math.min(duration(), Math.round(t * fps) / fps));
    state.motion = $("loop").value;
    update();
  }
  let previousZoom;
  function focus() {
    const active = main.classList.toggle("focused");
    if (active) {
      previousZoom = state.zoom;
      if (innerHeight > innerWidth * 1.3 && !state.full && state.zoom === 1)
        zoom(1.35);
    } else zoom(previousZoom);
    const label = active ? "操作パネルに戻る" : "大きく表示";
    $("focus").setAttribute("aria-label", label);
    $("focus").title = label;
    $("focus")
      .querySelector("use")
      .setAttribute("href", active ? "#close" : "#expand");
  }
  $("focus").onclick = focus;
  document.addEventListener("keydown", (e) => {
    if (
      e.key === "Escape" &&
      main.classList.contains("focused") &&
      !$("gallery").open
    )
      focus();
  });
  $("reset").onclick = () => {
    stop();
    Object.assign(state, defaults, { version: state.version });
    for (const el of all(".pane input")) {
      if (el.type === "checkbox") el.checked = el.defaultChecked;
      else el.value = el.defaultValue;
    }
    $("scale").selectedIndex = $("loop").selectedIndex = 0;
    update();
  };
  for (const button of all("[data-model]"))
    button.onclick = () => {
      stop(); // Preserve the current sample when comparing versions.
      state.version = button.dataset.model;
      update();
    };
  for (const button of all("[data-pane]"))
    button.onclick = () => setPane(button.dataset.pane);
  for (const button of all("[data-angle]"))
    button.onclick = () => fixed(+button.dataset.angle);
  for (const button of all("[data-exp]"))
    button.onclick = () => {
      freeze();
      state.expression = +button.dataset.exp;
      update();
    };
  $("preset").onchange = (e) => {
    const a = e.target.value;
    if (a === "up" || a === "down") fixed(0, a === "up" ? 15 : -15);
    else fixed(+a);
  };
  for (const [id, key] of Object.entries({
    hair: "hair",
    ornaments: "gems",
    clay: "gray",
    body: "full",
  })) {
    $(id).onchange = () => {
      state[key] = $(id).checked;
      if (id === "body") state.zoom = 1;
      update();
    };
  }
  $("amount").oninput = () => {
    state.correction = +$("amount").value / 100;
    update();
  };
  $("scale").onchange = () => {
    state.scale = +$("scale").value;
    update();
  };
  $("dark").onclick = () => {
    state.dark = !state.dark;
    update();
  };
  $("overlay").onchange = () => {
    if ($("overlay").checked) {
      state.full = $("body").checked = false;
      fixed(0);
    } else update();
  };
  $("opacity").oninput = () => {
    $("alpha").value = $("opacity").value + "%";
    art.style.opacity = $("opacity").value / 100;
  };
  $("plus").onclick = () => zoom(state.zoom + 0.2);
  $("minus").onclick = () => zoom(state.zoom - 0.2);
  $("zoom").onclick = () => zoom(1);
  $("back").onclick = () => sample((frame() - 1) / fps);
  $("next").onclick = () => sample((frame() + 1) / fps);
  $("seek").oninput = () => sample(+$("seek").value / fps);
  $("loop").onchange = () => sample(0);
  $("play").onclick = () => {
    if (playing) stop();
    else {
      if (!state.motion) state.time = 0;
      state.motion = $("loop").value;
      playing = true;
      previous = undefined;
    }
    update();
  };

  const fingers = new Map();
  let moving = false;
  function distance() {
    const [a, b] = fingers.values();
    return Math.max(
      2,
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    );
  }
  surface.onpointerdown = (e) => {
    surface.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
  };
  surface.onpointermove = (e) => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    const span = fingers.size === 2 ? distance() : 0;
    fingers.set(e.pointerId, e);
    if (span) {
      moving = true;
      zoom((state.zoom * distance()) / span);
    } else if (!isRef() && fingers.size === 1) {
      moving = true;
      freeze();
      state.yaw = normalize(state.yaw - (e.clientX - old.clientX) * 0.5);
      state.pitch = Math.max(
        -60,
        Math.min(60, state.pitch + (e.clientY - old.clientY) * 0.32),
      );
      schedule();
    }
  };
  surface.onlostpointercapture =
    surface.onpointerup =
    surface.onpointercancel =
      (e) => {
        fingers.delete(e.pointerId);
        if (!fingers.size && moving) {
          moving = false;
          update();
        }
      };
  surface.onkeydown = (e) => {
    if (isRef() || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const step = e.shiftKey ? 15 : 1;
    fixed(
      state.yaw +
        (e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0),
      state.pitch +
        (e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0),
    );
  };
  surface.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      zoom(state.zoom * Math.exp(-e.deltaY * 0.001));
    },
    { passive: false },
  );
  art.onerror = () => {
    wait.textContent = "原画を読み込めませんでした。";
    wait.hidden = false;
  };
  art.src = guide;
  setPane("face");
  gallery(stop, schedule);
  new ResizeObserver(schedule).observe(surface);
  sync();
}
