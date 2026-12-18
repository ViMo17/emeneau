import assert from 'node:assert/strict';
import { test } from 'node:test';
import { traceRule71 } from '../docs/app/lib/sandhi-rule71.js';
import { adaptRule71Trace } from '../docs/app/lib/sandhi-rule71-view.js';
import { data as generatedScene } from '../docs/app/examples/rule71-vak-asti-generated.js';
import { buildInfluenceTransformExample } from '../docs/app/lib/slot-engine-generate.js';
import { TRANSFORM_KIND } from '../docs/app/lib/slot-engine-core.js';
import { checkRule71Projection } from './fixtures/rule71-projection-contract.mjs';

const trace = traceRule71({ left: ['v', 'ā', 'k'], right: ['a', 's', 't', 'i'], boundary: 'word' });
const view = adaptRule71Trace(trace);
const authoredStepIds = [view.cubes.steps[0].stepId];
const check = (scene, ids = authoredStepIds) => checkRule71Projection({ trace, view, scene, authoredStepIds: ids });

test('existing vāk + asti polygon projects the same trace, roles and interword gap', () => {
  assert.deepEqual(check(generatedScene), { ok: true, structuralIssues: [], issues: [] });
});

test('a structurally valid scene with reversed influence or stale step ID cannot pass', () => {
  const altered = structuredClone(generatedScene);
  const influence = altered.ops[0];
  [influence.from, influence.to] = [influence.to, influence.from];
  assert.deepEqual(check(altered), { ok: false, structuralIssues: [], issues: ['influence_roles'] });
  assert.deepEqual(check(generatedScene, ['stale:0']), {
    ok: false, structuralIssues: [], issues: ['step_identity'],
  });
});

test('a structurally valid recomputed scene cannot delete the external gap', () => {
  const glued = buildInfluenceTransformExample({
    words: [['v', 'ā', 'k', 'a', 's', 't', 'i']],
    trigger: { word: 0, letter: 3 }, target: { word: 0, letter: 2 },
    toGlyph: 'g', transformKind: TRANSFORM_KIND.vargaPair, ruleNum: 71, color: 0xAE987A,
  });
  const result = check(glued);
  assert.equal(result.ok, false);
  assert.deepEqual(result.structuralIssues, []);
  assert.ok(result.issues.includes('word_boundary'));
  assert.ok(result.issues.includes('final_slots'));
});
