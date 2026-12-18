// Off-path T-READY acceptance fixture. Public app data.js, SHA 8a37f3b, lines 736–749.
// This profile is for the attested §70 output only, not a rule selector.
export const T_READY = {
  left: Object.freeze(['t', 'a', 't']),
  right: Object.freeze(['dh', 'i', 'r', 'a', 'ṇ', 'y', 'a', 'm']),
  boundary: 'word',
  preparedBy: 70,
};
Object.freeze(T_READY);

const sameGlyphs = (actual, expected) => Array.isArray(actual) &&
  actual.length === expected.length && expected.every((glyph, index) => actual[index] === glyph);

/** Compile a single §71 step from an explicitly prepared public fixture. */
export function traceTReady(input) {
  if (input?.preparedBy !== 70) {
    return { status: 'unsupported', reason: 'prepared_stage_required', steps: [], output: null };
  }
  const { left, right, boundary } = input;
  if (boundary !== T_READY.boundary ||
      !sameGlyphs(left, T_READY.left) || !sameGlyphs(right, T_READY.right)) {
    return { status: 'unsupported', reason: 'outside_attested_fixture', steps: [], output: null };
  }
  const index = left.length - 1;
  const before = { left: [...left], right: [...right], boundary };
  const after = { left: [...left.slice(0, index), 'd'], right: [...right], boundary };
  return {
    status: 'applied',
    steps: [{
      rule: 71,
      reason: 'voiced_trigger',
      trigger: { part: 'right', index: 0, glyph: right[0] },
      target: { part: 'left', index, from: left[index], to: after.left[index] },
      before,
      after,
    }],
    output: { ...after, text: after.left.join('') + ' ' + after.right.join('') },
  };
}
