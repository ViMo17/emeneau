// Off-path model for one teaching attempt; no UI or lesson content.
import { adaptRule71Trace } from '../../docs/app/lib/sandhi-rule71-view.js';

export function makeRule71Attempt(trace) {
  // The adapter is read once. None of its answer-bearing view model is exposed.
  const view = adaptRule71Trace(trace);
  const { traceId } = view;
  const stepId = view.text.steps[0]?.stepId ?? null;
  const answer = view.text.result;
  const assessable = view.status === 'applied' && stepId !== null && typeof answer === 'string';
  let attemptId = 1;
  const initial = () => ({ traceId, stepId, attemptId,
    phase: assessable ? 'prediction' : 'unassessed',
    prediction: null, answer: null, feedback: null });
  let state = initial();

  const read = () => ({ ...state });
  const dispatch = (action) => {
    if (action?.attemptId !== attemptId) return read();
    if (action.type === 'reset') {
      ++attemptId;
      state = initial();
    } else if (assessable && state.phase === 'prediction') {
      if (action.type === 'predict' && typeof action.value === 'string' && action.value.trim()) {
        state = { ...state, prediction: action.value };
      } else if (action.type === 'reveal' && state.prediction !== null) {
        state = { ...state, phase: 'revealed', answer,
          feedback: state.prediction === answer ? 'match' : 'different' };
      }
    }
    return read();
  };
  return { read, dispatch };
}
