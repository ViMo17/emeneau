import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attachPauseDebug } from '../docs/app/test-pause-debug.js';

function withDiagnostics(cubes, run) {
  const originals = new Map(['document', 'window', 'setInterval'].map(key => [
    key, Object.getOwnPropertyDescriptor(globalThis, key),
  ]));
  const nodes = new Map();
  const buttons = new Map();
  const handlers = new Map();
  let update;
  const add = (node) => nodes.set(node.id, node);
  const globals = {
    window: {
      __slotDebug: { cubes },
      addEventListener: (name, handler) => handlers.set(name, handler),
    },
    document: {
      createElement: () => ({
        querySelector(selector) {
          if (!buttons.has(selector)) buttons.set(selector, {
            addEventListener: (name, handler) => handlers.set(`${selector}:${name}`, handler),
          });
          return buttons.get(selector);
        },
      }),
      body: { appendChild: add },
      head: { appendChild: add },
      addEventListener() {},
    },
    setInterval: (handler) => { update = handler; },
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  try {
    run({ nodes, handlers, step: () => update() });
  } finally {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

function cube(tr) {
  const face = { opacity: 1, transparent: false, color: { getHexString: () => 'ffffff' } };
  const material = Array(6).fill(face);
  return {
    tr, matsMain: material,
    mesh: { material, position: { x: 0, z: 0 }, visible: true },
    shadow: { material: { opacity: 1 }, visible: true },
  };
}

test('pause dump keeps physical slots and skips the temporary split hold key', () => {
  const cubes = { 0: cube('a'), 4: cube('e'), 6: cube('a') };
  let elapsed = 11869;
  withDiagnostics(cubes, ({ nodes, step }) => {
    attachPauseDebug({ getElapsed: () => elapsed });
    const dump = nodes.get('pd-dump');
    assert.match(dump.textContent, /слот\s+0\s+"a"/u);
    assert.match(dump.textContent, /слот\s+4\s+"e"/u);
    cubes._hold_4_test = cubes[4];
    delete cubes[4];
    elapsed = 11870;
    step();
    assert.match(dump.textContent, /11870/u);
    assert.match(dump.textContent, /слот\s+6\s+"a"/u);
    assert.doesNotMatch(dump.textContent, /слот\s+4|NaN|_hold/u);
    assert.equal(nodes.get('pd-error').hidden, true);
  });
});

test('the step handler does not swallow a genuine engine error', () => {
  const engineError = new TypeError('engine failure sentinel');
  withDiagnostics({ 1: cube('a') }, ({ nodes, handlers }) => {
    attachPauseDebug({ getElapsed: () => 0, stepBy: () => { throw engineError; } });
    assert.throws(() => handlers.get('#pd-fwd50:click')(), error => error === engineError);
    handlers.get('error')({ message: engineError.message }); // browser event stand-in
    const banner = nodes.get('pd-error');
    assert.equal(banner.hidden, false);
    assert.equal(banner.textContent, 'JS-ошибка: engine failure sentinel');
  });
});

test('error banner reports only the source coordinates provided by the browser', () => {
  withDiagnostics({}, ({ nodes, handlers }) => {
    attachPauseDebug({ getElapsed: () => 0 });
    const receiveError = handlers.get('error');
    const banner = nodes.get('pd-error');
    receiveError({
      message: 'Cannot read properties of undefined',
      filename: 'https://example.test/app/test-pause-debug.js?rev=15#point',
      lineno: 71,
      colno: 39,
    });
    assert.equal(banner.textContent,
      'JS-ошибка: Cannot read properties of undefined (test-pause-debug.js, строка 71, столбец 39)');
    receiveError({ message: '', filename: '', lineno: 0, colno: 0 });
    assert.equal(banner.textContent, 'JS-ошибка: браузер не передал сообщение об ошибке');
    assert.equal(banner.hidden, false);
  });
});
