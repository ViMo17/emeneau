import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T_READY, traceTReady } from './fixtures/rule71-t-ready.mjs';
import { traceRule71 } from '../docs/app/lib/sandhi-rule71.js';
import { adaptRule71Trace } from '../docs/app/lib/sandhi-rule71-view.js';

test('T-READY emits only step 71 from the already prepared §70 output', () => {
  const trace = traceTReady(T_READY);
  assert.equal(trace.status, 'applied');
  assert.equal(trace.steps.length, 1);
  const [step] = trace.steps;
  assert.equal(step.rule, 71);
  assert.deepEqual(step.trigger, { part: 'right', index: 0, glyph: 'dh' });
  assert.deepEqual(step.target, { part: 'left', index: 2, from: 't', to: 'd' });
  assert.deepEqual(step.before, { left: T_READY.left, right: T_READY.right, boundary: 'word' });
  assert.deepEqual(step.after, { left: ['t', 'a', 'd'], right: T_READY.right, boundary: 'word' });
  assert.equal(trace.output.text, 'tad dhiraṇyam');
});

test('T-READY refuses other stages, segmentation, sandhi contexts and boundaries', () => {
  const inputs = [
    { ...T_READY, preparedBy: undefined },
    { ...T_READY, preparedBy: 71 },
    { ...T_READY, boundary: 'compound' },
    { ...T_READY, right: ['d', 'h', ...T_READY.right.slice(1)] },
    ...[['h', 'i', 'r', 'a', 'ṇ', 'y', 'a', 'm'], ['j', 'a', 'l', 'a', 'm'],
      ['m', 'i', 't', 'r', 'a', 'm'], ['a', 's', 't', 'i'], ['c', 'a'], ['dh', 'a']]
      .map((right) => ({ ...T_READY, right })),
  ];
  for (const input of inputs) {
    const trace = traceTReady(input);
    assert.equal(trace.status, 'unsupported');
    assert.deepEqual(trace.steps, []);
    assert.equal(trace.output, null);
  }
});

test('T-READY trace uses the same text/2D adapter without broadening the base rule', () => {
  assert.equal(traceRule71(T_READY).status, 'unsupported');
  const view = adaptRule71Trace(traceTReady(T_READY));
  const [text] = view.text.steps;
  const [scheme] = view.twoD.steps;
  assert.equal(text.before, 'tat dhiraṇyam');
  assert.equal(text.after, 'tad dhiraṇyam');
  assert.equal(text.stepId, scheme.stepId);
  assert.equal(view.twoD.separator, ' ');
  assert.deepEqual(scheme.before.right[0], { glyph: 'dh', index: 0, role: 'trigger' });
  assert.deepEqual(scheme.after.left[2], { glyph: 'd', index: 2, role: 'target' });
});
