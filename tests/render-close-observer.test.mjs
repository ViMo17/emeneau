import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeCloseObserver } from './fixtures/render-close-observer.mjs';

function makeFake() {
  let time = 0;
  const observer = makeCloseObserver(() => time);
  return { observer, at(ms, fn, ...args) { time = ms; fn(...args); } };
}

test('no closed-generation submissions over two seconds and 120 foreground ticks pass', () => {
  const { observer: o, at } = makeFake();
  at(0, o.open, 'A');
  at(1, o.frameSubmitted, 'A');
  at(9, o.closeStart, 'A');
  at(10, o.closeEnd, 'A');
  at(11, o.open, 'B');
  at(12, o.frameSubmitted, 'B');
  for (let i = 1; i <= 120; i++) at(10 + i * 2000 / 120, o.observerTick);
  assert.deepEqual(o.report('A'), { ok: true, status: 'pass', observedMs: 2000, ticks: 120 });
  at(2150, o.visibilityChanged, false);
  assert.equal(o.report('A').status, 'pass'); // an already observed window persists
});

test('a late frame of the old generation fails even after the new opening', () => {
  const { observer: o, at } = makeFake();
  at(0, o.open, 'A');
  at(9, o.closeStart, 'A');
  at(10, o.closeEnd, 'A');
  at(10, o.open, 'B');
  at(10, o.frameSubmitted, 'B');
  at(10, o.frameSubmitted, 'A'); // asynchronous order, same clock instant
  for (let i = 1; i <= 120; i++) at(10 + i * 17, o.observerTick);
  assert.deepEqual(o.report('A'), { ok: false, status: 'fail', reason: 'late_frame',
    observedMs: 2040, ticks: 120, lateFrames: [10] });
});

test('a short, sparse or interrupted foreground window is a separate error, never pass', () => {
  for (const [ticks, interval] of [[120, 16], [119, 18]]) {
    const { observer: o, at } = makeFake();
    at(0, o.open, 'A');
    assert.equal(o.report('A').reason, 'close_end_missing');
    at(0, o.closeStart, 'A');
    at(0, o.closeEnd, 'A');
    for (let i = 1; i <= ticks; i++) at(i * interval, o.observerTick);
    assert.deepEqual(o.report('A'), { ok: false, status: 'error', reason: 'insufficient_foreground_window',
      observedMs: ticks * interval, ticks });
  }
  const { observer: o, at } = makeFake();
  at(0, o.open, 'A');
  at(0, o.closeStart, 'A');
  at(0, o.closeEnd, 'A');
  for (let i = 1; i <= 70; i++) at(i * 17, o.observerTick);
  at(1200, o.visibilityChanged, false);
  at(3000, o.observerTick);
  at(5000, o.visibilityChanged, true);
  for (let i = 1; i <= 50; i++) at(5000 + i * 17, o.observerTick);
  at(5850, o.observerTick); // duplicate time is not another foreground tick
  assert.deepEqual(o.report('A'), { ok: false, status: 'error', reason: 'insufficient_foreground_window',
    observedMs: 850, ticks: 50 });
});

test('no pre-close A frame is cancellation, not a full-stop pass', () => {
  for (const duringClose of [false, true]) {
    const { observer: o, at } = makeFake();
    at(0, o.open, 'A');
    at(8, o.open, 'B');
    at(8, o.frameSubmitted, 'B');
    at(9, o.closeStart, 'A');
    if (duringClose) at(9, o.frameSubmitted, 'A');
    at(10, o.closeEnd, 'A');
    at(11, o.frameSubmitted, 'B');
    for (let i = 1; i <= 120; i++) at(10 + i * 2000 / 120, o.observerTick);
    assert.deepEqual(o.report('A'), { ok: false, status: 'cancelled', reason: 'before_first_frame',
      observedMs: 2000, ticks: 120 });
  }
});
