import { Combat } from "./src/combat.ts";
import assert from "node:assert/strict";
const c = new Combat();
for (const [i, k] of [0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5].entries()) {
  assert.ok(c.start(k));
  if (k === 0) assert.equal(c.combo, (i % 5) + 1);
  let count = 0;
  while (c.active) c.tick(0.016, () => count++);
  assert.equal(count, [1, 2, 4, 4, 1, 2][k]);
  if (k) assert.equal(c.start(k), false);
}
assert.equal(c.energy, 0);
assert.ok(c.evade());
assert.equal(c.damage(90), false);
c.tick(0.6, () => {});
assert.ok(c.damage(1200));
assert.equal(c.hp, 0);
assert.equal(c.start(0), false);
console.log("combat ok");
const sim = new Combat(),
  events = [];
assert.ok(sim.start(0));
assert.equal(sim.duration, 0.75);
sim.tick(
  0.42,
  () => events.push("damage"),
  (e) => events.push(e),
);
assert.deepEqual(events, [
  "push",
  "trailOn",
  "swing",
  "hit",
  "damage",
  "trailOff",
]);
assert.ok(
  sim.register(2, 0) &&
    !sim.register(2, 0) &&
    sim.register(3, 0) &&
    sim.register(2, 1),
);
assert.equal(sim.start(0), false);
sim.tick(0.07, () => {});
assert.equal(sim.combo, 2);
assert.equal(sim.duration, 0.37);
assert.ok(sim.register(2, 0));
assert.ok(sim.evade());
assert.equal(sim.trail, false);
sim.tick(0.32, () => assert.fail("cancelled hit"));
assert.ok(sim.start(2));
const chain = [];
sim.tick(1, (_n, _r, i) => chain.push(i));
assert.deepEqual(chain, [0, 1, 2, 3]);
console.log("timeline ok");

// Phase D. Wall time, not clip time, elapses in each 49ms contact freeze.
const { crossSlash, eclipse, tempo, hitsOf, displacement } =
  await import("./src/combat.ts");
for (const [k, plan, damage, times] of [
  [1, crossSlash, 49, [0.234, 0.38]],
  [5, eclipse, 210, [0.932, 1.303]],
]) {
  const s = new Combat();
  assert.ok(s.start(k));
  assert.equal(s.plan, plan);
  assert.deepEqual(hitsOf(plan), times);
  for (let index = 1; index < plan.events.length; index++)
    assert.ok(plan.events[index].at > plan.events[index - 1].at);
  let hz = [],
    order = [];
  for (const event of plan.events) {
    assert.ok(Math.abs(s.nextBoundary - (event.at - s.elapsed)) < 1e-8);
    s.tick(
      s.nextBoundary,
      (n, r, i) => {
        assert.equal(n, damage);
        assert.equal(i, hz.length);
        hz.push(s.elapsed);
      },
      (c, i) => order.push([c, i]),
    );
    assert.ok(Math.abs(s.elapsed - event.at) < 1e-8);
  }
  assert.ok(
    hz.every((v, i) => Math.abs(v - times[i]) < 1e-8) && hz.length === 2,
  );
  assert.deepEqual(
    order.filter(([c]) => c === "release"),
    [
      ["release", 0],
      ["release", 1],
    ],
  );
  assert.equal(s.trail, false);
  s.tick(plan.duration, () => assert.fail("duplicate contact"));
  assert.equal(s.active, false);
  assert.ok(!s.start(k));
}
assert.equal(tempo(0.895), 0.445);
assert.equal(tempo(0.9), 1);
assert.equal(displacement(0.78, crossSlash.root), 0.71);
const late = new Combat();
late.start(1);
late.tick(0.672, () => {});
assert.ok(late.start(0));
assert.equal(late.combo, 1);
assert.ok(!late.trail);
const dodgeCancel = new Combat();
dodgeCancel.start(1);
let count = 0;
dodgeCancel.tick(0.24, () => count++);
assert.ok(dodgeCancel.evade());
dodgeCancel.tick(0.95, () => count++);
assert.equal(count, 1);
console.log("phase D cues, root motion, cooldown, buffer and dodge ok");

// An early dodge tap expires. A late tap is a single request for the
// simulation to consume after the lock. Repeated taps cannot stack attacks.
const tapped = new Combat();
assert.ok(tapped.evade());
const never = () => assert.fail("attack while evading");
tapped.tick(0.19, never);
assert.equal(tapped.start(0), false);
assert.equal(tapped.buffered, false);
tapped.tick(0.01, never);
assert.equal(tapped.start(1), false);
assert.equal(tapped.buffered, false);
for (let n = 0; n < 4; n++) assert.equal(tapped.start(0), false);
assert.equal(tapped.buffered, true);
tapped.tick(0.121, never);
assert.equal(tapped.dodge, 0);
assert.ok(tapped.start(0));
assert.equal(tapped.buffered, false);
assert.equal(tapped.id, 1);
tapped.tick(0.125, never);
tapped.start(0);
assert.equal(tapped.queued, true);
assert.ok(tapped.evade());
assert.equal(tapped.queued, false);
tapped.tick(0.57, never);
assert.equal(tapped.id, 1);
console.log("v0.6 dodge buffer and first-strike queue ok");
