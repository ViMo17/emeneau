import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeCases, runRegistry } from './rule71-offline-replay.mjs';

test('pinned replay set produces four passes and three expected unsupported outcomes', () => {
  const report = runRegistry();
  assert.equal(report.ok, true);
  assert.deepEqual(report.issues, []);
  assert.deepEqual(report.rows.map(({ id, status }) => [id, status]), [
    ['KP-ABJA', 'pass'], ['KP-VAG-ASTI', 'pass'], ['KP-VOICELESS', 'pass'],
    ['KP-BOUNDARY', 'unsupported'], ['T-READY', 'pass'],
    ['T-UNPREPARED', 'unsupported'], ['T-OTHER-CONTEXT', 'unsupported'],
  ]);
  assert.equal(report.executedCount, 7);
  for (const row of report.rows) assert.deepEqual(row.actual, row.expected);
});

test('missing, duplicated and unknown IDs cannot yield a green replay', () => {
  const fixtures = makeCases();
  const absent = fixtures.slice(1);
  const drift = fixtures.map((item) => item.id === 'KP-ABJA' ? { ...item, id: 'NOT-REGISTERED' } : item);
  assert.equal(runRegistry(absent).ok, false);
  assert.deepEqual(runRegistry(absent).issues, [{ kind: 'missing_id', id: 'KP-ABJA' }]);
  assert.equal(runRegistry([...fixtures, fixtures[0]]).ok, false);
  assert.deepEqual(runRegistry([...fixtures, fixtures[0]]).issues, [{ kind: 'duplicate_id', id: 'KP-ABJA' }]);
  assert.equal(runRegistry(drift).ok, false);
  assert.deepEqual(runRegistry(drift).issues, [
    { kind: 'unknown_id', id: 'NOT-REGISTERED' }, { kind: 'missing_id', id: 'KP-ABJA' },
  ]);
});

test('a wrong expected step or unexpectedly unsupported result fails the replay', () => {
  const fixtures = makeCases();
  fixtures[0].expected.steps[0].rule = 70;
  fixtures[1].input.boundary = undefined;
  const report = runRegistry(fixtures);
  assert.equal(report.ok, false);
  assert.equal(report.rows[0].status, 'fail');
  assert.equal(report.rows[1].status, 'fail');
  assert.equal(report.rows[1].actual.outcome, 'unsupported');
  assert.equal(report.rows[3].status, 'unsupported');
});
