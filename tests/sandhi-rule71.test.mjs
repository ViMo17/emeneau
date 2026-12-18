import { test } from 'node:test';
import assert from 'node:assert/strict';
import { traceRule71 } from '../docs/app/lib/sandhi-rule71.js';

test('§71 derives abja with the declared compound boundary', () => {
  assert.deepEqual(traceRule71({ left: ['a', 'p'], right: ['j', 'a'], boundary: 'compound' }), {
    status: 'applied',
    steps: [{
      rule: 71, reason: 'voiced_trigger',
      trigger: { part: 'right', index: 0, glyph: 'j' },
      target: { part: 'left', index: 1, from: 'p', to: 'b' },
      before: { left: ['a', 'p'], right: ['j', 'a'], boundary: 'compound' },
      after: { left: ['a', 'b'], right: ['j', 'a'], boundary: 'compound' },
    }],
    output: { left: ['a', 'b'], right: ['j', 'a'], boundary: 'compound', text: 'abja' },
  });
});

test('§71 derives vāg asti and preserves the external boundary', () => {
  const result = traceRule71({
    left: ['v', 'ā', 'k'], right: ['a', 's', 't', 'i'], boundary: 'word',
  });
  assert.equal(result.status, 'applied');
  assert.equal(result.steps.length, 1);
  assert.deepEqual(result.steps[0].target, { part: 'left', index: 2, from: 'k', to: 'g' });
  assert.deepEqual(result.steps[0].trigger, { part: 'right', index: 0, glyph: 'a' });
  assert.equal(result.output.text, 'vāg asti');
});

test('a voiceless stop is a supported negative, not an inferred full sandhi result', () => {
  assert.deepEqual(traceRule71({ left: ['a', 'p'], right: ['c', 'a'], boundary: 'compound' }), {
    status: 'no_match', reason: 'voiceless_trigger', steps: [],
    output: { left: ['a', 'p'], right: ['c', 'a'], boundary: 'compound', text: 'apca' },
  });
});

test('outside the slice there is no trace or claimed output', () => {
  const input = { left: ['a', 'p'], right: ['j', 'a'], boundary: 'compound' };
  const cases = [
    [{ ...input, boundary: undefined }, 'boundary'],
    [{ ...input, boundary: 'guess' }, 'boundary'],
    [{ ...input, left: [] }, 'parts'],
    [{ ...input, left: 'ap' }, 'parts'],
    [{ ...input, left: new Array(2) }, 'glyph'],
    [{ ...input, right: ['?', 'a'] }, 'glyph'],
    [{ ...input, right: ['m', 'a'] }, 'trigger'],
    [{ ...input, right: ['h', 'a'] }, 'trigger'],
    [{ ...input, right: ['dh', 'a'] }, 'trigger'],
    [{ ...input, left: ['a', 't'] }, 'target'],
  ];
  for (const [source, reason] of cases) {
    assert.deepEqual(traceRule71(source), { status: 'unsupported', reason, steps: [], output: null });
  }
});

test('the same calculation handles a synthetic pair on both declared boundaries', () => {
  const left = Object.freeze(['a', 'k']);
  const right = Object.freeze(['d', 'a']);
  const joined = traceRule71({ left, right, boundary: 'compound' });
  const spaced = traceRule71({ left, right, boundary: 'word' });
  assert.equal(joined.output.text, 'agda');
  assert.equal(spaced.output.text, 'ag da');
  assert.deepEqual(joined.steps[0].target, spaced.steps[0].target);
  assert.deepEqual(joined.steps[0].trigger, spaced.steps[0].trigger);
  assert.deepEqual(left, ['a', 'k']);
  assert.deepEqual(right, ['d', 'a']);
});
