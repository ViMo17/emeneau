import assert from 'node:assert/strict';
import { test } from 'node:test';

// Test-only model. No real panel, shared DOM, canvas or GPU resources.
function makeHandoff() {
  let version = 0, active = null;
  async function switchTo(create) {
    const mine = ++version;
    const old = active;
    active = null;
    if (old) await old.unmount();
    if (mine !== version) return "superseded";
    let next;
    try { next = await create(); }
    catch { return mine === version ? "create_failed_closed" : "superseded"; }
    if (mine !== version) { await next.unmount(); return "superseded"; }
    active = next;
    return "ready";
  }
  async function close() {
    ++version;
    const old = active;
    active = null;
    if (old) await old.unmount();
  }
  return {switchTo, close, id: () => active?.id ?? null};
}

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

test('a healthy replacement closes A and the next explicit close reaches B', async () => {
  const handoff = makeHandoff();
  const calls = [];
  const controller = (id) => ({ id, unmount: () => calls.push(id) });
  await handoff.switchTo(() => controller('A'));
  const result = await handoff.switchTo(() => controller('B'));
  assert.equal(result, 'ready');
  assert.equal(handoff.id(), 'B');
  await handoff.close();
  assert.deepEqual(calls, ['A', 'B']);
  assert.equal(handoff.id(), null);
});

test('an exception before B is returned leaves no current controller', async () => {
  const handoff = makeHandoff();
  const calls = [];
  await handoff.switchTo(() => ({ id: 'A', unmount: () => calls.push('A') }));
  const result = await handoff.switchTo(() => { throw new Error('B constructor failed before return'); });
  await handoff.close();
  assert.equal(result, 'create_failed_closed');
  assert.deepEqual(calls, ['A']);
  assert.equal(handoff.id(), null);
});

async function finishStaleCreation() {
  const handoff = makeHandoff();
  const calls = [];
  const late = deferred();
  const a = handoff.switchTo(() => late.promise);
  await handoff.switchTo(() => ({ id: 'B', unmount: () => calls.push('B') }));
  late.resolve({ id: 'A', unmount: () => calls.push('A') });
  const result = await a;
  return { handoff, calls, result };
}

test('late A creation disposes only A and leaves B current', async () => {
  const { handoff, calls, result } = await finishStaleCreation();
  assert.equal(result, 'superseded');
  assert.equal(handoff.id(), 'B');
  assert.deepEqual(calls, ['A']);
});

test('closing after late A creation still reaches B', async () => {
  const { handoff, calls } = await finishStaleCreation();
  await handoff.close();
  assert.deepEqual(calls, ['A', 'B']);
  assert.equal(handoff.id(), null);
});

test('late A cleanup does not overwrite B or run a stale create', async () => {
  const handoff = makeHandoff();
  const calls = [];
  const late = deferred();
  await handoff.switchTo(() => ({ id: 'A', unmount: async () => { calls.push('A'); await late.promise; } }));
  let staleCreated = false;
  const stale = handoff.switchTo(() => { staleCreated = true; return { id: 'stale', unmount() {} }; });
  await handoff.switchTo(() => ({ id: 'B', unmount: () => calls.push('B') }));
  late.resolve();
  assert.equal(await stale, 'superseded');
  assert.equal(staleCreated, false);
  assert.equal(handoff.id(), 'B');
  assert.deepEqual(calls, ['A']);
});
