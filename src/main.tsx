import { meter } from "./meter";
import * as rendering from "./render";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Settings,
  BookOpen,
  Maximize,
  Minimize,
  X,
  RotateCcw,
  Diamond,
  ChevronUp,
  Wind,
  Swords,
  Compass,
} from "lucide-react";
import {
  player,
  p,
  c,
  state,
  boss,
  foes,
  action,
  pause,
  loop,
  director,
} from "./game";
import { mobile, quality, resize, renderer, V } from "./render";
import { names } from "./combat";
import { project } from "../assets/vfx/effects";
import { trees } from "../assets/environment/valley";
import { portrait } from "./hero";
import { Howler } from "howler";
import "./style.css";
if (import.meta.env.DEV) Object.assign(window, { rendering });
const face = portrait(player.root, renderer, rendering.scene);
resize();
const paths = [
  "M7 10L41 44M41 10L7 44",
  "M3 5Q25 21 44 44L26 31L10 14ZM45 5Q23 21 4 44L22 31L38 14ZM24 4L26 12L24 16L22 12Z",
  "M2 32L31 5L25 17ZM7 39L45 7L34 23ZM18 43L44 24L38 34ZM1 19L14 15L7 20Z",
  "M43 13C17 1 3 25 17 34Q7 15 43 13ZM5 35C31 47 45 23 31 14Q41 33 5 35ZM24 13L27 22L34 24L27 26L24 35L21 26L14 24L21 22Z",
  "M22 3L26 3L27 14L34 12L34 15L28 18L24 37L20 18L14 15L14 12L21 14ZM3 20L18 36L7 31ZM45 20L30 36L41 31ZM24 39L43 35L24 44L5 35Z",
  "M24 0L28 18L43 8L33 21L48 24L33 27L43 40L28 30L24 48L20 30L5 40L15 27L0 24L15 21L5 8L20 18Z",
];
function Skill({ k }: { k: number }) {
  const disabled = c.cd[k] > 0 || (k === 5 && c.energy < 100);
  return (
    <button
      aria-label={names[k]}
      title={names[k]}
      className={"skill s" + k + (disabled ? " dim" : "")}
      onPointerDown={(e) => {
        meter?.input("action" + k, e.nativeEvent);
        action(k);
      }}
    >
      <svg viewBox="0 0 48 48">
        <path d={paths[k]} fill="currentColor" />
        {k === 5 && (
          <circle
            cx="24"
            cy="24"
            r="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        )}
      </svg>
      {disabled && (
        <b>{c.cd[k] > 0 ? c.cd[k].toFixed(1) : Math.floor(c.energy) + "%"}</b>
      )}
      <kbd>{k === 5 ? "R" : k}</kbd>
    </button>
  );
}
const Forest = React.memo(() => (
  <>
    {trees.map(([x, z], i) => (
      <circle
        key={i}
        cx={x}
        cy={z}
        r="2"
        fill="#488350"
        stroke="#518e52"
        opacity=".8"
      />
    ))}
  </>
));
function MapHUD() {
  const dx = 75 - p.x * 3,
    dz = 75 - p.z * 3;
  return (
    <div className="map">
      <svg viewBox="0 0 150 150">
        <g transform={`translate(${dx} ${dz}) scale(3)`}>
          <path d="M-90 -110H90V80H-90Z" fill="#a4c970" />
          <path
            d="M-65 44L-47 1L-40 -4L-37 -19L-18 -28L-27 -42L-16 -53L-19 -70M53 29L27 11L25 -6L12 -15L21 -36L11 -56L42 -85"
            fill="#649958"
            stroke="#78ac60"
            strokeWidth="4"
          />
          <path
            d="M-60 -6 Q-48 -4 -38 -6 T-18 -6 T2 -6 T22 -6 T42 -6 L56 -6"
            stroke="#d7efd3"
            strokeWidth="4"
            fill="none"
          />
          <path
            d="M-60 -6 Q-48 -4 -38 -6 T-18 -6 T2 -6 T22 -6 T42 -6 L56 -6"
            stroke="#62bbd3"
            strokeWidth="3"
            fill="none"
          />
          <Forest />
          <path
            d="M-4 42Q3 25 0 16T0 0L-1.5 -6Q-2 -9 0 -14T0 -25V-57"
            stroke="#f8dfa3"
            strokeWidth="1.6"
            fill="none"
          />
          {[-1, 1].map((s) => (
            <path
              key={s}
              d={`M${s * 5} -10v-4m0 -4v-4m0 -5v-8h${-s * 4}`}
              stroke="#f2ebd1"
              strokeWidth="2"
            />
          ))}
          {foes.map(
            (e, i) =>
              e.hp > 0 && (
                <circle
                  key={i}
                  cx={e.p.x}
                  cy={e.p.z}
                  r={i === 4 ? 1.8 : 1.1}
                  fill="#ea524e"
                  stroke="white"
                  strokeWidth=".36"
                />
              ),
          )}
        </g>
        <path
          d="M75 62L84 84L75 80L66 84Z"
          transform={"rotate(" + -state.yaw * 57.296 + " 75 75)"}
          fill="#25defe"
          stroke="#164957"
          strokeWidth="2"
        />
      </svg>
      <b>N</b>
      <Compass size={24} />
    </div>
  );
}
function Touch() {
  const stickOwner = React.useRef(-1),
    attackOwner = React.useRef(-1);
  const knob = React.useRef<HTMLElement>(null);
  function stick(e: React.PointerEvent<HTMLElement>) {
    if (stickOwner.current !== e.pointerId) return;
    meter?.input("move", e.nativeEvent);
    const b = e.currentTarget.getBoundingClientRect();
    state.stick
      .set(
        ((e.clientX - b.left) / b.width) * 2 - 1,
        0,
        ((e.clientY - b.top) / b.height) * 2 - 1,
      )
      .clampLength(0, 1);
    knob.current!.style.transform =
      "translate(" + state.stick.x * 34 + "px," + state.stick.z * 34 + "px)";
  }
  return (
    <>
      <div
        className="joy"
        onPointerDown={(e) => {
          if (stickOwner.current !== -1) return;
          stickOwner.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          stick(e);
        }}
        onPointerMove={stick}
        onLostPointerCapture={(e) => {
          if (stickOwner.current !== e.pointerId) return;
          stickOwner.current = -1;
          state.stick.setScalar(0);
          knob.current!.style.transform = "";
        }}
      >
        <i ref={knob} />
      </div>
      <button
        className="atk"
        aria-label="攻撃"
        onPointerDown={(e) => {
          if (attackOwner.current !== -1) return;
          attackOwner.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          meter?.input("attack", e.nativeEvent);
          state.held = true;
          action(0);
        }}
        onLostPointerCapture={(e) => {
          if (attackOwner.current === e.pointerId) {
            attackOwner.current = -1;
            state.held = false;
          }
        }}
      >
        <Swords />
      </button>
      <button
        className="jump"
        aria-label="ジャンプ"
        onPointerDown={(e) => {
          meter?.input("action" + 6, e.nativeEvent);
          action(6);
        }}
      >
        <ChevronUp />
      </button>
      <button
        className="dodge"
        aria-label="回避"
        onPointerDown={(e) => {
          meter?.input("action" + 7, e.nativeEvent);
          action(7);
        }}
      >
        <Wind />
      </button>
    </>
  );
}
let muted = false;
function Panel() {
  const end = !c.hp || state.won,
    help = state.menu === "操作方法";
  const [reduced, setReduced] = useState(director.reduced);
  const [mute, set] = useState(muted);
  return (
    <aside>
      <section>
        {!end && (
          <button
            className="close"
            aria-label="閉じる"
            onClick={() => pause("")}
          >
            <X />
          </button>
        )}
        <small>✦　PROJECT ELYSIA　✦</small>
        <h2>
          {!c.hp ? "戦闘不能" : state.won ? "星環の守護者を撃破" : state.menu}
        </h2>
        {end ? (
          <p>
            {state.won
              ? "星環の草原に静寂が戻った。"
              : "赤い予兆を見たら回避しよう。"}
          </p>
        ) : help ? (
          <div className="help">
            <p>
              {mobile
                ? "左スティックで移動、右スワイプで視点変更。双剣を長押しで連撃。矢印でジャンプ、風で回避。"
                : "WASD で移動　右ドラッグで視点変更　左クリック長押しで5段攻撃"}
            </p>
            {!mobile && (
              <p>
                Space でジャンプ　Shift で回避・長押しでダッシュ　Ctrl
                で歩行　Esc で設定
              </p>
            )}
            {names.slice(1).map((n, i) => (
              <div key={n}>
                <kbd>{i === 4 ? "R" : i + 1}</kbd>
                {n}　
                {
                  [
                    "交差斬撃",
                    "突進連撃",
                    "回転攻撃",
                    "跳躍して範囲攻撃",
                    "命中でゲージ回復",
                  ][i]
                }
              </div>
            ))}
          </div>
        ) : (
          <>
            <p>グラフィック品質</p>
            <div>
              {["低", "中", "高"].map((q, i) => (
                <button
                  key={q}
                  className={quality === i ? "selected" : ""}
                  onClick={() => resize(i)}
                >
                  {q}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                muted = !mute;
                Howler.mute(!mute);
                set(!mute);
              }}
            >
              効果音　{mute ? "OFF" : "ON"}
            </button>
            <button
              aria-pressed={reduced}
              onClick={() => {
                director.setReduced(!reduced);
                setReduced(!reduced);
              }}
            >
              揺れ軽減　{reduced ? "ON" : "OFF"}
            </button>
          </>
        )}
        <footer>
          {!end && <button onClick={() => pause("")}>ゲームに戻る</button>}
          <button onClick={() => location.reload()}>
            <RotateCcw size={15} /> リスタート
          </button>
        </footer>
      </section>
    </aside>
  );
}
function HUD() {
  const close = p.distanceTo(boss.p) < 15 && boss.hp > 0;
  return (
    <main className={mobile ? "touch" : ""}>
      <MapHUD />
      <div className="quest">
        <div>
          <Diamond size={18} fill="#e3b856" />
          星環の草原
        </div>
        <span>星環の守護者を倒す</span>
        <em>{Math.round(p.distanceTo(boss.p))} m</em>
      </div>
      <nav>
        <button
          aria-label="操作方法"
          title="操作方法"
          onClick={() => pause("操作方法")}
        >
          <BookOpen />
        </button>
        <button
          aria-label="全画面"
          title="全画面"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen?.()
          }
        >
          {document.fullscreenElement ? <Minimize /> : <Maximize />}
        </button>
        <button aria-label="設定" title="設定" onClick={() => pause("設定")}>
          <Settings />
        </button>
      </nav>
      {close && (
        <div className="boss">
          星環の守護者
          <div className="bar">
            <i style={{ width: (boss.hp / boss.max) * 100 + "%" }} />
          </div>
        </div>
      )}
      {foes.slice(0, 4).map(
        (e, i) =>
          e.hp > 0 &&
          p.distanceTo(e.p) < 16 && (
            <div
              className="enemy"
              key={i}
              style={project(
                e.p.clone().add(new V(0, e.type === 0 ? 1.49 : 2.26, 0)),
              )}
            >
              <b>Lv. {e.type + 3}</b>
              <div className="bar">
                <i style={{ width: (e.hp / e.max) * 100 + "%" }} />
              </div>
            </div>
          ),
      )}
      <div className="stats">
        <img src={face} />
        <div className="vitals">
          <div className="name">
            セレナ <small>Lv. 5</small>
            <span>{c.hp} / 1200</span>
          </div>
          {[c.hp / 12, c.stamina, c.energy].map((v, i) => (
            <div key={i} className={"bar b" + i}>
              <i style={{ width: v + "%" }} />
            </div>
          ))}
        </div>
      </div>
      <div className="skills">
        {names.slice(1).map((n, i) => (
          <Skill key={n} k={i + 1} />
        ))}
      </div>
      {mobile && <Touch />}
      {c.active && c.kind > 0 && (
        <div className="cast">✦　{names[c.kind]}　✦</div>
      )}
      {(state.menu || !c.hp || state.won) && <Panel />}
    </main>
  );
}
const root = createRoot(document.querySelector("#hud")!);
document.querySelector("#loading")?.remove();
loop(() => root.render(<HUD />));
