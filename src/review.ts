import before from "../docs/screenshots/before/timing.json";
import after from "../docs/screenshots/after/timing.json";
const frames = import.meta.glob<string>(
  "../docs/screenshots/{before,after}/{play,side}[0-9][0-9].jpg",
  { eager: true, query: "?url", import: "default" },
);
const id = (s: string) => document.getElementById(s)!;
const seek = id("seek") as HTMLInputElement;
const rate = id("rate") as HTMLSelectElement;
let follow = false,
  frame = 4,
  playing = false,
  timer = 0;
const slots = () => (follow ? [0, 2, 3, 4, 5, 8, 11] : before.map((_, i) => i));
const panels = ["old", "now"].map((key, i) => ({
  label: id(key).querySelector(".stat")!,
  image: id(key).querySelector("img")!,
  data: i ? after : before,
  path: i ? "after" : "before",
}));
const url = (dir: string, i: number) =>
  frames[
    "../docs/screenshots/" +
      dir +
      "/" +
      (follow ? "play" : "side") +
      String(i).padStart(2, "0") +
      ".jpg"
  ];
function show(i: number) {
  frame = i;
  const clip = after[frame];
  id("time").textContent = String(clip.ms).padStart(3, "0") + " ms";
  id("phase").textContent = [
    "構え",
    "構え",
    "踏み込み",
    "振り抜き",
    "命中",
    "残光",
    "復帰",
    "復帰",
    "復帰",
    "復帰",
    "待機",
    "待機",
  ][i];
  seek.max = String(slots().length - 1);
  seek.value = String(slots().indexOf(i));
  for (const panel of panels) {
    panel.image.src = url(panel.path, frame);
    panel.label.textContent = "敵 HP " + panel.data[frame].hp;
  }
}
function pause() {
  clearTimeout(timer);
  playing = false;
  id("go").textContent = "▶ 再生";
}
function step(n: number) {
  const ids = slots();
  show(ids[(ids.indexOf(frame) + n + ids.length) % ids.length]);
}
function play() {
  playing = true;
  id("go").textContent = "Ⅱ 停止";
  const next = slots()[slots().indexOf(frame) + 1];
  timer = window.setTimeout(
    () => {
      step(1);
      play();
    },
    (next === undefined ? 240 : before[next].ms - before[frame].ms) /
      +rate.value,
  );
}
id("go").onclick = () => {
  if (playing) pause();
  else {
    show(0);
    play();
  }
};
id("prev").onclick = () => {
  pause();
  step(-1);
};
id("next").onclick = () => {
  pause();
  step(1);
};
seek.oninput = () => {
  pause();
  show(slots()[+seek.value]);
};
function view(value: boolean) {
  follow = value;
  id("side").ariaPressed = String(!follow);
  id("play").ariaPressed = String(follow);
  show(
    slots().reduce((a, b) =>
      Math.abs(a - frame) <= Math.abs(b - frame) ? a : b,
    ),
  );
  if (playing) {
    pause();
    play();
  }
  for (const { path } of panels)
    for (const i of slots()) new Image().src = url(path, i);
}
id("side").onclick = () => view(false);
id("play").onclick = () => view(true);
document.addEventListener("keydown", (e) => {
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLSelectElement
  )
    return;
  if (e.code === "ArrowRight" || e.code === "ArrowLeft") {
    pause();
    step(e.code === "ArrowRight" ? 1 : -1);
  }
});
view(false);
