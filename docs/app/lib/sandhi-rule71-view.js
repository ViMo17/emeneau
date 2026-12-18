// View-model compiler for the narrow §71 trace. No DOM, WebGL, or UI imports.

/** @param {{left: string[], right: string[], boundary: string}} frame */
function display(frame) {
  const separator = frame.boundary === 'word' ? ' ' : '';
  return frame.left.join('') + separator + frame.right.join('');
}

/**
 * Consume only the trace from traceRule71. Glyphs have already been tokenized
 * as NFC IAST there; this adapter neither normalizes nor splits strings.
 * @param {ReturnType<typeof import('./sandhi-rule71.js').traceRule71>} trace
 */
export function adaptRule71Trace(trace) {
  if (trace.status === 'unsupported' || !trace.output) {
    return {
      traceId: 'rule71:unsupported:' + trace.reason,
      status: 'unsupported', reason: trace.reason,
      text: { result: null, steps: [] },
      twoD: { boundary: null, separator: null, steps: [] },
      cubes: null,
    };
  }
  const step = trace.steps[0];
  const input = step?.before ?? trace.output;
  const { boundary } = input;
  const separator = boundary === 'word' ? ' ' : '';
  const traceId = 'rule71:' + JSON.stringify([boundary, input.left, input.right]);

  if (trace.status === 'no_match') {
    return {
      traceId, status: 'no_match', reason: trace.reason,
      text: { result: null, unchanged: trace.output.text, steps: [] },
      twoD: { boundary, separator, steps: [] },
      cubes: null,
    };
  }

  const stepId = traceId + ':0';
  const { target, trigger } = step;
  const visualStep = {
    stepId, rule: step.rule, reason: step.reason, target, trigger,
  };
  const frame = (state) => ({
    left: state.left.map((glyph, index) => ({
      glyph, index, role: index === target.index ? 'target' : 'context',
    })),
    right: state.right.map((glyph, index) => ({
      glyph, index, role: index === trigger.index ? 'trigger' : 'context',
    })),
  });
  // Builder expects indices within groups; these are glyph indices, not slots.
  // It always spaces distinct groups, so a compound is passed as one group.
  const compound = boundary === 'compound';
  const words = compound
    ? [[...input.left, ...input.right]]
    : [[...input.left], [...input.right]];

  return {
    traceId, status: 'applied',
    text: {
      result: trace.output.text,
      steps: [{ ...visualStep, before: display(step.before), after: display(step.after) }],
    },
    twoD: {
      boundary, separator,
      steps: [{ ...visualStep, before: frame(step.before), after: frame(step.after) }],
    },
    cubes: {
      boundary, words,
      steps: [{
        stepId,
        ruleNum: step.rule,
        trigger: { word: compound ? 0 : 1, letter: trigger.index + (compound ? input.left.length : 0) },
        target: { word: 0, letter: target.index },
        toGlyph: target.to,
        transformKindKey: 'vargaPair',
      }],
    },
  };
}
