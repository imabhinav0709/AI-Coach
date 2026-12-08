import test from "node:test";
import assert from "node:assert/strict";
import { remaining, clock } from "../lib/timing.mjs";
test("deadline survives missed ticks and stops at zero", () => {
  assert.equal(remaining(60000, 20001), 40);
  assert.equal(remaining(60000, 80000), 0);
  assert.equal(clock(61), "1:01");
});
