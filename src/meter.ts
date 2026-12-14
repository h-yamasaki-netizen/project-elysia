// Opt-in instrumentation. Submission is the return of render(), not scan-out.
import { renderer } from "./render";
const enabled = new URLSearchParams(location.search).has("perf");
type Input = {
  kind: string;
  start: number;
  dispatch: number;
  sim?: number;
  pose?: number;
  view?: number;
  submit?: number;
};
type Frame = {
  frame: number;
  cpu: number;
  actor: number;
  physics: number;
  substeps: number;
  vfx: number;
  hud: number;
  submit: number;
  gpu?: number;
};
function create() {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  const queries: { q: WebGLQuery; f: Frame }[] = [];
  const samples: Frame[] = [],
    inputs: Input[] = [],
    long: number[] = [],
    gc: number[] = [];
  let queue: Input[] = [],
    stamp = 0,
    since = 0,
    draw = 0,
    edit = 0,
    active = false;
  const fresh = (): Frame => ({
    frame: 0,
    cpu: 0,
    actor: 0,
    physics: 0,
    substeps: 0,
    vfx: 0,
    hud: 0,
    submit: 0,
  });
  let current = fresh(),
    q: WebGLQuery | null = null;
  const clock = () => performance.now();
  const pct = (xs: number[]) => {
    if (!xs.length) return null;
    const v = xs.sort((a, b) => a - b),
      p = (n: number) => +v[Math.ceil(n * v.length) - 1].toFixed(2);
    return { n: v.length, p50: p(0.5), p95: p(0.95), p99: p(0.99) };
  };
  const types = PerformanceObserver.supportedEntryTypes;
  for (const [key, list] of [
    ["longtask", long],
    ["gc", gc],
  ] as const) {
    if (types.includes(key))
      new PerformanceObserver((es) => {
        for (const e of es.getEntries())
          if (e.startTime >= since) {
            list.push(e.duration);
            if (list.length > 600) list.shift();
          }
      }).observe({ type: key });
  }
  const pane = document.createElement("button");
  pane.style.cssText =
    "position:fixed;z-index:99;top:0;left:50%;transform:translateX(-50%);padding:4px 9px;color:#b9f9ff;background:#0b162dde;font:12px monospace;pointer-events:auto;width:auto;height:auto;border-radius:0 0 6px 6px;white-space:nowrap";
  pane.textContent = "計測中　↓ JSON";
  pane.setAttribute("aria-label", "計測結果を保存");
  document.body.appendChild(pane);
  function reset() {
    samples.length = inputs.length = long.length = gc.length = 0;
    queue = [];
    stamp = 0;
    since = clock();
  }
  function report() {
    const values = (get: (i: Input) => number | undefined) =>
      pct(
        inputs.flatMap((i) => {
          const v = get(i);
          return v == null ? [] : [v - i.start];
        }),
      );
    return {
      duration: clock() - since,
      viewport: [innerWidth, innerHeight],
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      quality: localStorage.elysiaQuality,
      units: "ms, event to WebGL submission (not display)",
      stats: Object.fromEntries(
        [...Object.keys(fresh()), "gpu"].map((k) => [
          k,
          pct(samples.flatMap((f) => f[k as keyof Frame] ?? [])),
        ]),
      ),
      input: {
        dispatch: values((i) => i.dispatch),
        sim: values((i) => i.sim),
        pose: values((i) => i.pose),
        view: values((i) => i.view),
        submit: values((i) => i.submit),
      },
      gpuTimer: !!ext,
      longTask: types.includes("longtask")
        ? { count: long.length, stats: pct([...long]) }
        : null,
      gc: types.includes("gc") ? gc : null,
      inputs,
      samples,
    };
  }
  Object.assign(window, { elysiaMetrics: { report, reset } });
  pane.onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(report(), null, 2)], {
        type: "application/json",
      }),
    );
    link.download = "elysia-timing.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  reset();
  return {
    input(kind: string, e: Event) {
      if (queue.length < 64)
        queue.push({ kind, start: e.timeStamp, dispatch: clock() });
    },
    begin(now: number) {
      while (
        queries.length &&
        gl.getQueryParameter(queries[0].q, gl.QUERY_RESULT_AVAILABLE)
      ) {
        const x = queries.shift()!;
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT))
          x.f.gpu = gl.getQueryParameter(x.q, gl.QUERY_RESULT) * 1e-6;
        gl.deleteQuery(x.q);
      }
      current = fresh();
      current.frame = stamp ? now - stamp : 0;
      stamp = now;
      edit = clock();
      active = true;
    },
    step() {
      current.substeps++;
      for (const i of queue) i.sim ??= clock();
    },
    split(k: "physics" | "actor" | "vfx" | "hud", t: number) {
      current[k] += clock() - t;
      if (k === "actor") for (const i of queue) i.pose ??= clock();
    },
    camera() {
      for (const i of queue) if (i.pose) i.view ??= clock();
    },
    draw() {
      current.cpu = clock() - edit;
      if (ext && queries.length < 8) {
        q = gl.createQuery();
        if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      }
      draw = clock();
    },
    end() {
      if (!active) return;
      const now = clock();
      current.submit = now - draw;
      if (q) {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        queries.push({ q, f: current });
        q = null;
      }
      if (current.frame > 0) {
        samples.push(current);
        if (samples.length > 900) samples.shift();
      }
      for (const i of queue)
        if (i.view) {
          i.submit = now;
          inputs.push(i);
          if (inputs.length > 300) inputs.shift();
        }
      if (queue.length) queue = queue.filter((i) => !i.view);
      active = false;
      if (samples.length % 12 === 1) {
        const values = samples.slice(-60);
        const fps =
          (1000 * values.length) / values.reduce((n, f) => n + f.frame, 0);
        const last = inputs[inputs.length - 1];
        pane.textContent =
          fps.toFixed(1) +
          " fps　入力→提出 " +
          (last ? Math.round(last.submit! - last.start) : "—") +
          " ms　↓ JSON";
      }
    },
  };
}
export const meter = enabled ? create() : undefined;
