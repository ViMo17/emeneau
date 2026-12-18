// Off-path observer for synthetic times and frame events. No RAF or renderer here.
const MIN_MS = 2000;
const MIN_FOREGROUND_TICKS = 120;

export function makeCloseObserver(now) {
  const generations = new Map();
  let foreground = true;
  let lastReading = -Infinity;
  const clock = () => {
    const value = now();
    if (!Number.isFinite(value) || value < lastReading) throw new Error('nonmonotonic_clock');
    lastReading = value;
    return value;
  };
  const get = (id) => {
    const item = generations.get(id);
    if (!item) throw new Error('unknown_generation');
    return item;
  };
  const resetWindow = (item, startedAt) => {
    item.startedAt = startedAt;
    item.lastTick = null;
    item.ticks = 0;
  };

  function open(generation) {
    clock();
    if (generations.has(generation)) throw new Error('duplicate_generation');
    generations.set(generation, { closeStartAt: null, closeAt: null, firstFrameBeforeClose: null, startedAt: null, lastTick: null, ticks: 0, completedWindow: null, lateFrames: [] });
  }

  function closeStart(generation) {
    const t = clock();
    const item = get(generation);
    if (item.closeStartAt !== null) throw new Error('duplicate_close_start');
    item.closeStartAt = t;
  }

  function closeEnd(generation) {
    const t = clock();
    const item = get(generation);
    if (item.closeAt !== null) throw new Error('duplicate_close');
    if (item.closeStartAt === null) throw new Error('close_start_missing');
    item.closeAt = t;
    resetWindow(item, foreground ? t : null);
  }

  function frameSubmitted(generation) {
    const t = clock();
    const item = get(generation);
    // Call order matters: a submission after closeEnd at the same timestamp
    // still belongs to a closed generation, even after another one opens.
    if (item.closeAt !== null) item.lateFrames.push(t);
    else if (item.closeStartAt === null && item.firstFrameBeforeClose === null) item.firstFrameBeforeClose = t;
  }

  function visibilityChanged(isForeground) {
    const t = clock();
    if (foreground === isForeground) return;
    foreground = isForeground;
    for (const item of generations.values()) {
      if (item.closeAt !== null) resetWindow(item, foreground ? t : null);
    }
  }

  function observerTick() {
    const t = clock();
    if (!foreground) return;
    for (const item of generations.values()) {
      if (item.startedAt === null || t <= item.startedAt || t === item.lastTick) continue;
      item.lastTick = t;
      ++item.ticks;
      const observedMs = t - item.startedAt;
      if (!item.completedWindow && observedMs >= MIN_MS && item.ticks >= MIN_FOREGROUND_TICKS) {
        item.completedWindow = { observedMs, ticks: item.ticks };
      }
    }
  }

  function report(generation) {
    const item = get(generation);
    const observedMs = item.lastTick === null ? 0 : item.lastTick - item.startedAt;
    if (item.closeAt === null) {
      return { ok: false, status: 'error', reason: 'close_end_missing', observedMs, ticks: item.ticks };
    }
    if (item.lateFrames.length) {
      return { ok: false, status: 'fail', reason: 'late_frame', observedMs, ticks: item.ticks,
        lateFrames: [...item.lateFrames] };
    }
    if (!item.completedWindow) {
      return { ok: false, status: 'error', reason: 'insufficient_foreground_window',
        observedMs, ticks: item.ticks };
    }
    if (item.firstFrameBeforeClose === null) {
      return { ok: false, status: 'cancelled', reason: 'before_first_frame', ...item.completedWindow };
    }
    return { ok: true, status: 'pass', ...item.completedWindow };
  }

  return { open, closeStart, closeEnd, frameSubmitted, visibilityChanged, observerTick, report };
}
