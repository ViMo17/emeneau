import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adaptRule71Trace } from '../docs/app/lib/sandhi-rule71-view.js';
import { traceRule71 } from '../docs/app/lib/sandhi-rule71.js';

const adapt = (left, right, boundary) => adaptRule71Trace(traceRule71({ left, right, boundary }));

test('compound has one cube glyph group and a shared step across all views', () => {
  const view = adapt(['a', 'p'], ['j', 'a'], 'compound');
  const t = view.text.steps[0], d = view.twoD.steps[0], c = view.cubes.steps[0];
  assert.equal(view.text.result, 'abja');
  assert.deepEqual([t.before, t.after], ['apja', 'abja']);
  assert.equal(view.twoD.separator, '');
  assert.equal(view.twoD.boundary, 'compound');
  assert.deepEqual(view.cubes.words, [['a', 'p', 'j', 'a']]);
  assert.equal(t.stepId, d.stepId);
  assert.equal(t.stepId, c.stepId);
  assert.equal(t.stepId, view.traceId + ':0');
  assert.deepEqual(c, {
    stepId: t.stepId, ruleNum: 71, target: { word: 0, letter: 1 },
    trigger: { word: 0, letter: 2 }, toGlyph: 'b', transformKindKey: 'vargaPair',
  });
  assert.deepEqual(d.after.left[1], { glyph: 'b', index: 1, role: 'target' });
  assert.deepEqual(d.before.left[1], { glyph: 'p', index: 1, role: 'target' });
  assert.deepEqual(d.after.right[0], { glyph: 'j', index: 0, role: 'trigger' });
});

test('word boundary preserves space and NFC diacritics across views', () => {
  const view = adapt(['v', 'ā', 'k'], ['a', 's', 't', 'i'], 'word');
  assert.equal(view.text.result, 'vāg asti');
  assert.equal(view.text.steps[0].before, 'vāk asti');
  assert.equal(view.twoD.boundary, 'word');
  assert.equal(view.twoD.separator, ' ');
  assert.deepEqual(view.cubes.words, [['v', 'ā', 'k'], ['a', 's', 't', 'i']]);
  assert.deepEqual(view.cubes.steps[0].trigger, { word: 1, letter: 0 });
  assert.deepEqual(view.twoD.steps[0].after.left[1], { glyph: 'ā', index: 1, role: 'context' });
});

test('highlight follows the trace, not the first spelling of the target', () => {
  const view = adapt(['k', 'ṛ', 'k'], ['d', 'ā'], 'compound');
  assert.equal(view.text.result, 'kṛgdā');
  assert.deepEqual(view.twoD.steps[0].after.left.map((item) => item.role), ['context', 'context', 'target']);
  assert.deepEqual(view.cubes.steps[0].trigger, { word: 0, letter: 3 });
});

test('negative and unsupported models carry no steps or cubes', () => {
  const control = adapt(['a', 'p'], ['c', 'a'], 'compound');
  assert.equal(control.status, 'no_match');
  assert.equal(control.text.unchanged, 'apca');
  assert.equal(control.text.result, null);
  const variants = [control,
    adapt(['a', 'p'], ['m', 'a'], 'compound'),
    adapt(['v', 'a\u0304', 'k'], ['a', 's', 't', 'i'], 'word'),
    adapt(['a', 'p'], ['j', 'a'], undefined)];
  for (const [index, view] of variants.entries()) {
    assert.deepEqual(view.text.steps, []);
    assert.deepEqual(view.twoD.steps, []);
    assert.equal(view.cubes, null);
    if (index) {
      assert.equal(view.status, 'unsupported');
      assert.equal(view.text.result, null);
      assert.equal(view.twoD.boundary, null);
    }
  }
});
