// Narrow prototype of §71 only. No rule selection from card IDs, no scene data.
const voicedCounterpart = new Map([['k', 'g'], ['p', 'b']]);
const voicedTrigger = new Set([
  'a', 'ā', 'i', 'ī', 'u', 'ū', 'ṛ', 'ṝ', 'ḷ', 'e', 'ai', 'o', 'au',
  'g', 'j', 'ḍ', 'd', 'b',
]);
const voicelessTrigger = new Set(['k', 'c', 'ṭ', 't', 'p']);
const knownGlyph = new Set([
  ...voicedTrigger, ...voicelessTrigger,
  'kh', 'gh', 'ch', 'jh', 'ṭh', 'ḍh', 'th', 'dh', 'ph', 'bh',
  'ṅ', 'ñ', 'ṇ', 'n', 'm', 'y', 'r', 'l', 'v', 'ś', 'ṣ', 's', 'h', 'ṃ', 'ḥ',
]);

/**
 * Input: two prepared, nonempty NFC IAST glyph arrays; the caller supplies the
 * boundary. `compound` renders joined; `word` preserves one space. This
 * prototype does not tokenize, inflect, or infer boundaries. Only final k/p
 * followed by a vowel or a plain oral stop is supported; nasals, h and other
 * triggers are deliberately outside the slice.
 * @param {{left: readonly string[], right: readonly string[], boundary: 'compound'|'word'}} input
 */
export function traceRule71(input) {
  const unsupported = (reason) => ({ status: 'unsupported', reason, steps: [], output: null });
  const { left, right, boundary } = input ?? {};
  if (boundary !== 'compound' && boundary !== 'word') return unsupported('boundary');
  if (!Array.isArray(left) || !left.length || !Array.isArray(right) || !right.length) {
    return unsupported('parts');
  }
  // Array iteration (not .every) also rejects sparse arrays.
  for (const glyph of [...left, ...right]) {
    if (!knownGlyph.has(glyph)) return unsupported('glyph');
  }

  const index = left.length - 1;
  const from = left[index];
  const trigger = right[0];
  const to = voicedCounterpart.get(from);
  if (to === undefined) return unsupported('target');

  const render = (a, b) => a.join('') + (boundary === 'word' ? ' ' : '') + b.join('');
  const before = { left: [...left], right: [...right], boundary };
  if (voicelessTrigger.has(trigger)) {
    return {
      status: 'no_match', reason: 'voiceless_trigger', steps: [],
      output: { ...before, text: render(left, right) },
    };
  }
  if (!voicedTrigger.has(trigger)) return unsupported('trigger');

  const transformed = [...left.slice(0, index), to];
  const after = { left: transformed, right: [...right], boundary };
  return {
    status: 'applied',
    steps: [{
      rule: 71,
      reason: 'voiced_trigger',
      trigger: { part: 'right', index: 0, glyph: trigger },
      target: { part: 'left', index, from, to },
      before,
      after,
    }],
    output: { ...after, text: render(transformed, right) },
  };
}
