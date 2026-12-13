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
