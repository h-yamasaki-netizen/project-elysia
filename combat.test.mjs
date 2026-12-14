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
