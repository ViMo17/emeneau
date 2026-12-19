import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { computeWordGroups } from '../docs/app/lib/slot-engine-words.js';
import { gapExperiment } from './fixtures/rule61-gap-example.mjs';

// This test exercises the actual bud state branch, not a WebGL scene or UI.
const source = readFileSync(new URL('../docs/app/lib/slot-engine-ops-move.js', import.meta.url), 'utf8');
const budSource = source.match(/^export (function applyBud\(op, elapsed, ctx\) \{[\s\S]*?^\})/m)?.[1];
assert.ok(budSource, 'the exact applyBud declaration must be identifiable');
const noop = () => {};
const makeCube = (tr) => ({
  tr, mesh: {
    position: { set(x) { this.x = x; } },
    scale: { setScalar: noop },
    material: [],
  },
  shadow: { position: {} },
});
const slotX = (slot) => slot * 10;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const identity = (x) => x;
const visual = {
  makeCube, slotX, clamp01, lerp, easeOutCubic: identity, easeOutBackProgress: identity,
  spawnPulseRing: noop, spawnLabelPill: noop, frontAnchor: noop, GROUP_RGB: 0, GROUP_COLOR: 0,
};
const applyBud = new Function(...Object.keys(visual), `${budSource}\nreturn applyBud;`)(...Object.values(visual));

function fresh() {
  const ops = gapExperiment.ops.filter(({ type }) => type === 'bud');
  assert.equal(ops.length, 1);
  const objects = [];
  const ctx = {
    cubes: Object.fromEntries(gapExperiment.initial.map(({ slot, tr }) => [slot, makeCube(tr)])),
    scene: { add: (x) => objects.push(x) },
  };
  return { op: { ...ops[0] }, ctx, objects };
}

function snapshot({ ctx, objects }) {
  const entries = Object.entries(ctx.cubes).map(([slot, cube]) => ({ slot: Number(slot), tr: cube.tr }));
  return {
    entries,
    words: computeWordGroups(entries).map((group) => group.map((slot) => ctx.cubes[slot].tr).join('')),
    addedObjects: objects.length,
  };
}

test('§61 fresh reconstruction restores the exact pre-bud snapshot and repeat produces one clone', () => {
  const first = fresh();
  const beforeMs = first.op.start - 1;
  const endMs = first.op.start + first.op.dur;
  applyBud(first.op, beforeMs, first.ctx);
  const before = snapshot(first);
  assert.deepEqual(before.words, ['hasan', 'agacchat']);
  assert.equal(first.ctx.cubes[3], undefined);
  assert.equal(first.ctx.cubes[4], undefined);
  applyBud(first.op, endMs, first.ctx);
  const after = snapshot(first);
  assert.deepEqual(after.words, ['hasann', 'agacchat']);
  assert.equal(first.ctx.cubes[2].tr, 'n');
  assert.equal(first.ctx.cubes[3].tr, 'n');
  assert.equal(first.ctx.cubes[4], undefined);
  assert.equal(first.ctx.cubes[5].tr, 'a');
  assert.equal(after.entries.length, before.entries.length + 1);
  assert.equal(after.addedObjects, 2); // a mesh plus its shadow, not two clones

  const second = fresh();
  applyBud(second.op, beforeMs, second.ctx);
  assert.deepEqual(snapshot(second), before);
  applyBud(second.op, endMs, second.ctx);
  applyBud(second.op, endMs + 100, second.ctx);
  assert.deepEqual(snapshot(second), after);
  assert.notEqual(second.ctx.cubes[3], first.ctx.cubes[3]);
  assert.equal(gapExperiment.ops.find(({ type }) => type === 'bud')._clone, undefined);
});

test('§61 same-scene clock reversal is a negative control, not a clean Back', () => {
  const state = fresh();
  const beforeMs = state.op.start - 1;
  applyBud(state.op, beforeMs, state.ctx);
  const before = snapshot(state);
  applyBud(state.op, state.op.start + state.op.dur, state.ctx);
  applyBud(state.op, beforeMs, state.ctx);
  assert.equal(state.ctx.cubes[3].tr, 'n');
  assert.notDeepEqual(snapshot(state), before);
});
