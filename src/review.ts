import before from "../docs/v06/before/timing.json";
import after from "../docs/v06/after/timing.json";
import oldArts from "../docs/phase-d/before/timing.json";
import newArts from "../docs/phase-d/after/timing.json";

const frames = import.meta.glob<string>(
  [
    "../docs/v06/{before,after}/{play,side}[0-9][0-9].jpg",
    "../docs/phase-d/{before,after}/{cross,eclipse}[0-9][0-9].jpg",
  ],
  { eager: true, query: "?url", import: "default" },
);
const id = (s: string) => document.getElementById(s)!;
const seek = id("seek") as HTMLInputElement;
const rate = id("rate") as HTMLSelectElement;
const originalNotes = id("notes").innerHTML;
const moves = {
  cross: {
    title: "クロススラッシュ",
    start: 5,
    data: [oldArts.cross, newArts.cross],
    notes: [
      [
        "右手から左手へ",
        "肩と腰の向きが入れ替わるところを、300〜500 msのコマ送りで確認できます。",
      ],
      [
        "2回の打点",
        "改修後の打点は攻撃開始から234 msと380 ms。命中ごとに49 msの停止が入ります。",
      ],
      [
        "比較条件",
        "石橋の手前で同じ敵に1回発動。左右のHPと斬線を同じ経過時間で比較できます。",
      ],
    ],
  },
  eclipse: {
    title: "エクリプスブレイカー",
    start: 22,
    data: [oldArts.eclipse, newArts.eclipse],
    notes: [
      [
        "視線と溜め",
        "閉じた目を開き、瞳と剣に光を集めます。1,500 ms前後で背後からの視点へ切り替わります。",
      ],
      [
        "解放と余韻",
        "光柱と衝撃波を2回に分け、攻撃後は元の追従視点へ戻します。",
      ],
      [
        "比較条件",
        "2回の命中を観察するため、両画面とも検証時のみ敵HPを500に設定。100 ms間隔の連続33枚です。",
      ],
    ],
  },
  first: {
    title: "通常攻撃の初段",
    start: 4,
    data: [before, after],
    notes: [],
  },
};
type Move = keyof typeof moves;
let move: Move = "cross";
let follow = false,
  frame = 0,
  playing = false,
  timer = 0;
const panels = ["old", "now"].map((key, i) => ({
  label: id(key).querySelector(".stat")!,
  version: id(key).querySelector("figcaption span")!,
  img: id(key).querySelector("img")!,
  path: i ? "after" : "before",
}));
const data = () => moves[move].data;
const slots = () =>
  follow ? [0, 2, 3, 4, 5, 8, 11] : data()[0].map((_, i) => i);
const url = (path: string, i: number) => {
  const part =
    move === "first"
      ? "v06/" + path + "/" + (follow ? "play" : "side")
      : "phase-d/" + path + "/" + move;
  return frames["../docs/" + part + String(i).padStart(2, "0") + ".jpg"];
};
function phase() {
  const clip = data()[1][frame];
  if (move === "first")
    return [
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
    ][frame];
  const t = clip.elapsed;
  if (move === "cross")
    return t < 132
      ? "構え"
      : t < 234
        ? "右の斬撃"
        : t < 305
          ? "一撃目"
          : t < 380
            ? "左の斬撃"
            : t < 490
              ? "二撃目"
              : t < 780
                ? "復帰"
                : "待機";
  return t < 248
    ? "集光"
    : t < 547
      ? "開眼"
      : t < 683
        ? "構え"
        : t < 932
          ? "振り抜き"
          : t < 1198
            ? "一撃目"
            : t < 1303
              ? "反転"
              : t < 1460
                ? "二撃目"
                : t < 1720
                  ? "復帰"
                  : "待機";
}
function show(i: number) {
  frame = i;
  id("time").textContent = String(data()[1][i].ms).padStart(3, "0") + " ms";
  id("phase").textContent = phase();
  const keys = slots();
  seek.max = String(keys.length - 1);
  seek.value = String(keys.indexOf(i));
  panels.forEach((p, index) => {
    p.img.src = url(p.path, i);
    p.label.textContent = "敵 HP " + data()[index][i].hp;
  });
  // Limit initial decoding on phones to the visible pair and its neighbours.
  for (const k of [keys.indexOf(i) + 1, keys.indexOf(i) - 1])
    if (keys[k] !== undefined)
      for (const p of panels) new Image().src = url(p.path, keys[k]);
}
function pause() {
  clearTimeout(timer);
  playing = false;
  id("go").textContent = "▶ 再生";
}
function step(d: number) {
  const keys = slots();
  show(keys[(keys.indexOf(frame) + d + keys.length) % keys.length]);
}
function play() {
  playing = true;
  id("go").textContent = "Ⅱ 停止";
  const keys = slots(),
    next = keys[keys.indexOf(frame) + 1];
  timer = window.setTimeout(
    () => {
      step(1);
      play();
    },
    (next === undefined ? 240 : data()[0][next].ms - data()[0][frame].ms) /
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
}
function choose(key: Move) {
  pause();
  move = key;
  frame = moves[key].start;
  const first = move === "first";
  id("section").textContent = first
    ? "COMBAT STUDY　 /　 v0.6"
    : "ARCHIVE　 /　 v0.5.2　 PHASE D";
  id("move").textContent = moves[key].title;
  id("views").hidden = !first;
  for (const name of Object.keys(moves))
    id(name).ariaPressed = String(name === move);
  panels[0].version.textContent = first ? "v0.5.2" : "Phase C";
  panels[1].version.textContent = first ? "v0.6" : "Phase D";
  id("end").textContent = data()[0].at(-1)!.ms + " ms";
  id("notes").innerHTML = first
    ? originalNotes
    : moves[key].notes
        .map(
          ([title, text], i) =>
            "<p><b>0" + (i + 1) + "　" + title + "</b>" + text + "</p>",
        )
        .join("");
  const link = new URL(location.href);
  link.searchParams.set("move", move);
  history.replaceState(null, "", link);
  view(false);
}
for (const name of Object.keys(moves) as Move[])
  id(name).onclick = () => choose(name);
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
const query = new URLSearchParams(location.search).get("move");
choose(query === "eclipse" || query === "cross" ? query : "first");
const boards = import.meta.glob<string>(
  [
    "../docs/v06/design/*.png",
    "../docs/v06/{process,mesh,beast,run,serena}.jpg",
  ],
  { eager: true, query: "?url", import: "default" },
);
for (const [file, label] of [
  ["process.jpg", "セレナの設計と実装"],
  ["serena.jpg", "旧版と新モデル"],
  ["mesh.jpg", "骨格・表情・軽量版"],
  ["beast.jpg", "魔晶獣の造形と戦闘"],
  ["run.jpg", "走行の連続フレーム"],
  ["design/serena.png", "四方向 T ポーズ"],
  ["design/head.png", "顔と髪の設計"],
  ["design/parts.png", "素体と衣装の分解図"],
  ["design/beast.png", "魔晶獣の設計"],
]) {
  const a = document.createElement("a"),
    img = document.createElement("img");
  img.src = a.href = boards["../docs/v06/" + file];
  img.alt = label;
  img.loading = "lazy";
  a.append(img, document.createTextNode(label + " ↗"));
  id("boards").append(a);
}
