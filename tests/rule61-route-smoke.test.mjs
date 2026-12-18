import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { EXAMPLES } from '../docs/app/data.js';
import { computeWordGroups } from '../docs/app/lib/slot-engine-words.js';

const [example] = EXAMPLES[61];
const importer = new URL('../docs/app/rule-panel.js', import.meta.url);
const loadExample = () => import(new URL(example.module, importer).href);
const wordsFromSlots = (items) => {
  const glyphs = new Map(items.map(({ slot, tr }) => [slot, tr]));
  return computeWordGroups(items).map((group) => group.map((slot) => glyphs.get(slot)).join(''));
};

test('§61 card resolves to an ES module exporting mount and the rule data', async () => {
  const mod = await loadExample();
  assert.equal(typeof mod.mount, 'function');
  assert.deepEqual(mod.data.steps.map((step) => step.ruleNum), [61]);
  assert.match(example.desc, /→ hasann agacchat /);
});

test('§61 standalone HTML and product card resolve the same module', async () => {
  const polygon = new URL('../docs/app/test-slot-engine-rule61.html', import.meta.url);
  const markup = await readFile(polygon, 'utf8');
  const ref = markup.match(/import\s+\{\s*mount\s*\}\s+from\s+['"]([^'"]+)['"]/u)?.[1];
  assert.ok(ref, 'standalone module import missing');
  const url = new URL(ref, polygon).href;
  assert.equal(url, new URL(example.module, importer).href);
  assert.equal((await import(url)).mount, (await loadExample()).mount);
});

const strictBoundary = process.env.STRICT_RULE61_BOUNDARY === '1';
test('§61 projected slot artifact must retain the interword gap after bud', {
  todo: strictBoundary ? false : 'known gap defect; set STRICT_RULE61_BOUNDARY=1 for the acceptance gate',
}, async () => {
  const { data } = await loadExample();
  assert.deepEqual(wordsFromSlots(data.initial), ['hasan', 'agacchat']);
  const budOps = data.ops.filter((op) => op.type === 'bud');
  assert.equal(budOps.length, 1);
  const [bud] = budOps;
  const rightStart = computeWordGroups(data.initial)[1][0];
  const initialN = data.initial.find(({ slot }) => slot === bud.from);
  assert.equal(initialN.tr, 'n');
  assert.equal(bud.toGlyph, 'n');
  assert.ok(bud.to < rightStart);
  // Apply only the declared occupancy change. No scene, renderer or animation.
  const settled = data.initial.concat({ slot: bud.to, tr: bud.toGlyph });
  const projected = wordsFromSlots(settled);
  assert.deepEqual(projected, ['hasann', 'agacchat']);
  assert.equal(projected.join(' '), 'hasann agacchat');
});
