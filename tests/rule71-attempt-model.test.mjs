import assert from 'node:assert/strict';
import { test } from 'node:test';
import { traceRule71 } from '../docs/app/lib/sandhi-rule71.js';
import { adaptRule71Trace } from '../docs/app/lib/sandhi-rule71-view.js';
import { makeRule71Attempt } from './fixtures/rule71-attempt-model.mjs';

const source = { left: ['v', 'ā', 'k'], right: ['a', 's', 't', 'i'], boundary: 'word' };
const command = (attempt, type, value) => attempt.dispatch({ attemptId: attempt.read().attemptId, type, value });

test('a prediction cannot expose the answer until an explicit reveal', () => {
  const trace = traceRule71(source);
  const before = structuredClone(trace);
  const view = adaptRule71Trace(trace);
  const attempt = makeRule71Attempt(trace);
  const hidden = (state) => {
    assert.equal(state.phase, 'prediction');
    assert.equal(state.answer, null);
    assert.equal(state.feedback, null);
    assert.doesNotMatch(JSON.stringify(state), /vāg asti/u);
  };
  hidden(attempt.read());
  hidden(command(attempt, 'reveal')); // nothing has been predicted
  hidden(command(attempt, 'predict', 'vāgasti'));
  const shown = command(attempt, 'reveal');
  assert.equal(shown.phase, 'revealed');
  assert.equal(shown.answer, 'vāg asti');
  assert.equal(shown.feedback, 'different'); // loss of the word boundary is not accepted
  assert.equal(shown.traceId, view.traceId);
  assert.equal(shown.stepId, view.text.steps[0].stepId);
  assert.deepEqual(trace, before);
});

test('reset clears old prediction and feedback and rejects delayed actions from it', () => {
  const attempt = makeRule71Attempt(traceRule71(source));
  const first = attempt.read();
  command(attempt, 'predict', 'vag asti');
  assert.equal(command(attempt, 'reveal').feedback, 'different');
  const fresh = command(attempt, 'reset');
  assert.deepEqual(fresh, { ...first, attemptId: first.attemptId + 1 });
  for (const type of ['predict', 'reveal', 'reset']) {
    assert.deepEqual(attempt.dispatch({ attemptId: first.attemptId, type, value: 'vag asti' }), fresh);
  }
  command(attempt, 'predict', 'vāg asti');
  assert.equal(command(attempt, 'reveal').feedback, 'match');
  assert.equal(attempt.read().stepId, first.stepId);
});

test('unsupported and no-match cases produce no score or disclosed form', () => {
  for (const trace of [traceRule71({ ...source, boundary: undefined }),
    traceRule71({ left: ['a', 'p'], right: ['c', 'a'], boundary: 'compound' })]) {
    const attempt = makeRule71Attempt(trace);
    for (const type of ['predict', 'reveal', 'reset']) {
      const state = command(attempt, type, 'arbitrary');
      assert.equal(state.phase, 'unassessed');
      assert.equal(state.stepId, null);
      assert.equal(state.prediction, null);
      assert.equal(state.answer, null);
      assert.equal(state.feedback, null);
    }
  }
});
