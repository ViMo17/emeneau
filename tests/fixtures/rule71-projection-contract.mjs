// Off-path semantic contract, not an animation adapter or a WebGL test.
import { isDeepStrictEqual } from 'node:util';
import { validateExampleData } from '../../docs/app/lib/slot-engine-validate.js';
import { computeWordGroups } from '../../docs/app/lib/slot-engine-words.js';

export function checkRule71Projection({ trace, view, scene, authoredStepIds }) {
  const structuralIssues = validateExampleData(scene);
  if (structuralIssues.length) return { ok: false, structuralIssues, issues: [] };
  const issues = [];
  const step = trace.steps?.[0];
  if (trace.status !== 'applied' || trace.steps.length !== 1 || step.rule !== 71 ||
      step.before.boundary !== 'word' || step.after.boundary !== 'word') {
    return { ok: false, structuralIssues, issues: ['not_a_supported_trace'] };
  }

  const { left, right, boundary } = step.before;
  const expectedTraceId = 'rule71:' + JSON.stringify([boundary, left, right]);
  const expectedStepId = expectedTraceId + ':0';
  if (view.traceId !== expectedTraceId || view.text.steps[0]?.stepId !== expectedStepId ||
      view.twoD.steps[0]?.stepId !== expectedStepId ||
      view.cubes?.steps[0]?.stepId !== expectedStepId ||
      !isDeepStrictEqual(authoredStepIds, [expectedStepId])) issues.push('step_identity');

  const records = scene.steps ?? [];
  if (records.length !== 1 || records[0].ruleNum !== step.rule || records[0].kind !== 'rule') {
    issues.push('rule_number');
  }
  const glyphs = new Map(scene.initial.map(({ slot, tr }) => [slot, tr]));
  const groups = computeWordGroups(scene.initial);
  const words = (table) => groups.map((slots) => slots.map((slot) => table.get(slot)));
  if (groups.length !== 2 || view.twoD.boundary !== 'word' || view.twoD.separator !== ' ' ||
      !isDeepStrictEqual(words(glyphs), [left, right])) {
    issues.push('word_boundary');
  }

  const triggerSlot = groups[1]?.[step.trigger.index];
  const targetSlot = groups[0]?.[step.target.index];
  if (glyphs.get(triggerSlot) !== step.trigger.glyph || glyphs.get(targetSlot) !== step.target.from) {
    issues.push('role_glyph');
  }
  const effects = scene.ops ?? [];
  const [influence, transform] = effects;
  if (effects.length !== 2 || influence?.type !== 'influence' ||
      influence.from !== triggerSlot || influence.to !== targetSlot) issues.push('influence_roles');
  if (transform?.type !== 'transform' || transform.at !== targetSlot ||
      transform.toGlyph !== step.target.to) issues.push('transform_target');
  const slots = records[0]?.activeSlots;
  if (!Array.isArray(slots) || slots.length !== 2 || !slots.includes(triggerSlot) ||
      !slots.includes(targetSlot)) issues.push('active_roles');

  if (transform?.type === 'transform') {
    const final = new Map(glyphs).set(transform.at, transform.toGlyph);
    const tokens = words(final);
    if (!isDeepStrictEqual(tokens, [step.after.left, step.after.right]) ||
        tokens.map((part) => part.join('')).join(' ') !== trace.output.text) {
      issues.push('final_slots');
    }
  }
  return { ok: issues.length === 0, structuralIssues, issues };
}
