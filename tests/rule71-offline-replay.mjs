// Local, offline test harness. No DOM, network, or application entry point.
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import { traceRule71 } from '../docs/app/lib/sandhi-rule71.js';
import { traceTReady } from './fixtures/rule71-t-ready.mjs';

const CODE = 'https://github.com/ViMo17/emeneau/blob/8a37f3b4aa00c076c564c015e2e9faa87eb4a029/docs/app/data.js';
const REQUIRED = Object.freeze([
  'KP-ABJA', 'KP-VAG-ASTI', 'KP-VOICELESS', 'KP-BOUNDARY',
  'T-READY', 'T-UNPREPARED', 'T-OTHER-CONTEXT',
]);
const prepared = {
  left: ['t', 'a', 't'], right: ['dh', 'i', 'r', 'a', 'ṇ', 'y', 'a', 'm'],
  boundary: 'word', preparedBy: 70,
};
const step = (index, from, to, trigger, before, after) => ({ rule: 71,
  trigger: { part: 'right', index: 0, glyph: trigger },
  target: { part: 'left', index, from, to }, before, after });
const applied = (text, detail) => ({ outcome: 'applied', reason: null, stepCount: 1, steps: [detail], text });
const rejected = (reason) => ({ outcome: 'unsupported', reason, stepCount: 0, steps: [], text: null });

export function makeCases() {
  return [
    { id: 'KP-ABJA', source: CODE + '#L1010-L1018', runner: 'kp',
      input: { left: ['a', 'p'], right: ['j', 'a'], boundary: 'compound' },
      expected: applied('abja', step(1, 'p', 'b', 'j', 'ap|ja', 'ab|ja')) },
    { id: 'KP-VAG-ASTI', source: CODE + '#L1019-L1035', runner: 'kp',
      input: { left: ['v', 'ā', 'k'], right: ['a', 's', 't', 'i'], boundary: 'word' },
      expected: applied('vāg asti', step(2, 'k', 'g', 'a', 'vāk|asti', 'vāg|asti')) },
    { id: 'KP-VOICELESS', source: 'synthetic', runner: 'kp',
      input: { left: ['a', 'p'], right: ['c', 'a'], boundary: 'compound' },
      expected: { outcome: 'no_match', reason: 'voiceless_trigger', stepCount: 0, steps: [], text: 'apca' } },
    { id: 'KP-BOUNDARY', source: 'synthetic', runner: 'kp',
      input: { left: ['a', 'p'], right: ['j', 'a'] }, expected: rejected('boundary') },
    { id: 'T-READY', source: CODE + '#L736-L749', runner: 't',
      input: structuredClone(prepared),
      expected: applied('tad dhiraṇyam', step(2, 't', 'd', 'dh', 'tat|dhiraṇyam', 'tad|dhiraṇyam')) },
    { id: 'T-UNPREPARED', source: 'synthetic', runner: 't',
      input: { ...structuredClone(prepared), preparedBy: undefined },
      expected: rejected('prepared_stage_required') },
    { id: 'T-OTHER-CONTEXT', source: 'synthetic', runner: 't',
      input: { ...structuredClone(prepared), right: ['a', 's', 't', 'i'] },
      expected: rejected('outside_attested_fixture') },
  ];
}

const runners = new Map([['kp', traceRule71], ['t', traceTReady]]);
const parts = (frame) => frame.left.join('') + '|' + frame.right.join('');
const summarize = (trace) => ({
  outcome: trace.status,
  reason: trace.reason ?? null,
  stepCount: trace.steps.length,
  steps: trace.steps.map((item) => ({
    rule: item.rule, trigger: item.trigger, target: item.target,
    before: parts(item.before), after: parts(item.after),
  })),
  text: trace.output?.text ?? null,
});

export function runRegistry(entries = makeCases()) {
  const issues = [];
  const rows = [];
  const seen = new Set();
  for (const entry of entries) {
    const id = entry?.id;
    if (!REQUIRED.includes(id)) {
      issues.push({ kind: 'unknown_id', id: id ?? null });
      continue;
    }
    if (seen.has(id)) {
      issues.push({ kind: 'duplicate_id', id });
      continue;
    }
    seen.add(id);
    const { source, expected, runner, input } = entry;
    let actual = null;
    let error = null;
    try {
      if (typeof source !== 'string' || !source) throw new Error('missing_source');
      const apply = runners.get(runner);
      if (!apply) throw new Error('unknown_runner');
      actual = summarize(apply(input));
    } catch (problem) {
      error = String(problem.message ?? problem);
    }
    const matched = error === null && isDeepStrictEqual(expected, actual);
    const status = !matched ? 'fail' : actual.outcome === 'unsupported' ? 'unsupported' : 'pass';
    rows.push({ id, source: source ?? null, status, expected: expected ?? null, actual, error });
  }
  for (const id of REQUIRED) {
    if (!seen.has(id)) issues.push({ kind: 'missing_id', id });
  }
  return {
    schemaVersion: 1, requiredCount: REQUIRED.length, executedCount: rows.length,
    ok: issues.length === 0 && rows.length === REQUIRED.length &&
      rows.every((row) => row.status !== 'fail'),
    issues, rows,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = runRegistry();
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (!report.ok) process.exitCode = 1;
}
