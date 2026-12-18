// Off-path §61 experiment. Source card and scene stay unchanged.
import { data as original } from '../../docs/app/examples/rule61-hasannagacchat-slots.js';

const layout = structuredClone(original);
layout.initial = [
  { slot: 0, tr: 'has' },
  { slot: 1, tr: 'a' },
  { slot: 2, tr: 'n' },
  // slot 3 is reserved for the n clone; slot 4 stays empty.
  { slot: 5, tr: 'a' },
  { slot: 6, tr: 'ga' }, // compress only the non-participating g+a context
  { slot: 7, tr: 'c' },
  { slot: 8, tr: 'ch' },
  { slot: 9, tr: 'at' },
];
layout.steps[0].activeSlots = [1, 2, 3, 5];
for (const op of layout.ops) {
  if (op.type === 'influence' && op.from === 4) op.from = 5;
}
export const gapExperiment = layout;
