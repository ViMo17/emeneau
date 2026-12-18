import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data as original } from '../docs/app/examples/rule61-hasannagacchat-slots.js';
import { N_SLOTS } from '../docs/app/lib/slot-engine-core.js';
import { validateExampleData } from '../docs/app/lib/slot-engine-validate.js';
import { computeWordGroups } from '../docs/app/lib/slot-engine-words.js';
import { gapExperiment } from './fixtures/rule61-gap-example.mjs';

function project(scene) {
  const buds = scene.ops.filter((op) => op.type === 'bud');
  assert.equal(buds.length, 1);
  const [bud] = buds;
  const initialGlyphs = new Map(scene.initial.map(({ slot, tr }) => [slot, tr]));
  assert.equal(initialGlyphs.get(bud.from), 'n');
  assert.equal(bud.toGlyph, 'n');
  assert.equal(initialGlyphs.has(bud.to), false);
  assert.equal(bud.to, bud.from + 1);
  const words = (items) => {
    const glyphs = new Map(items.map(({ slot, tr }) => [slot, tr]));
    return computeWordGroups(items).map((group) => group.map((slot) => glyphs.get(slot)).join(''));
  };
  assert.deepEqual(words(scene.initial), ['hasan', 'agacchat']);
  const after = scene.initial.concat({ slot: bud.to, tr: bud.toGlyph });
  assert.ok(after.every(({ slot }) => slot >= 0 && slot < N_SLOTS));
  return { bud, after, words: words(after), initialGlyphs };
}

test('a structurally valid §61 fixture leaves one empty slot immediately after the bud', () => {
  assert.deepEqual(validateExampleData(gapExperiment), []);
  const { bud, after, words, initialGlyphs } = project(gapExperiment);
  assert.deepEqual(words, ['hasann', 'agacchat']);
  assert.equal(words.join(' '), 'hasann agacchat');
  assert.equal(after.some(({ slot }) => slot === bud.to + 1), false);
  const rightStart = computeWordGroups(after)[1][0];
  assert.equal(rightStart, bud.to + 2);
  const triggers = gapExperiment.ops.filter((op) => op.type === 'influence');
  assert.deepEqual(triggers.map(({ from, to }) => [from, to]), [[1, 2], [rightStart, 2]]);
  assert.deepEqual(triggers.map(({ from }) => initialGlyphs.get(from)), ['a', 'a']);
  assert.deepEqual(gapExperiment.steps.map(({ ruleNum }) => ruleNum), [61]);
  assert.deepEqual(gapExperiment.steps[0].activeSlots, [1, 2, 3, rightStart]);
});

test('the structurally valid active scene is the negative boundary control', () => {
  assert.deepEqual(validateExampleData(original), []);
  const { bud, after, words } = project(original);
  assert.equal(after.some(({ slot }) => slot === bud.to + 1), true);
  assert.deepEqual(words, ['hasannagacchat']);
  assert.notDeepEqual(words, ['hasann', 'agacchat']);
});
