import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountRule71Fixture } from './fixtures/rule71-demo.mjs';

test('autonomous rule 71 fixture renders trace, transitions and negative states', async () => {
  const markup = await readFile(new URL('./fixtures/rule71-demo.html', import.meta.url), 'utf8');
  const { window } = new JSDOM(markup);
  const { document } = window;
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const select = (key) => {
    const button = $('[data-case="' + key + '"]');
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.type, 'button');
    assert.equal(button.tabIndex, 0);
    button.focus();
    assert.equal(document.activeElement, button);
    button.click();
    assert.deepEqual(all('[aria-pressed="true"]'), [button]);
    assert.equal(document.activeElement, button);
  };
  try {
    mountRule71Fixture(document);
    assert.equal($('#summary').getAttribute('role'), 'status');
    assert.match($('#summary').textContent, /abja/);
    assert.equal(all('.frame[data-boundary="compound"]').length, 2);
    assert.deepEqual(all('.target').map((node) => node.textContent), ['p', 'b']);
    assert.deepEqual(all('.trigger').map((node) => node.textContent), ['j', 'j']);
    assert.equal($('.frame').dataset.stepId, $('#detail').dataset.stepId);

    select('word');
    assert.match($('#summary').textContent, /vāg asti/);
    assert.match($('#detail').textContent, /остаётся пробел/);
    assert.equal(all('.frame[data-boundary="word"]').length, 2);
    assert.match(all('.frame')[1].getAttribute('aria-label'), /vāg asti/);
    assert.deepEqual(all('.target').map((node) => node.textContent), ['k', 'g']);

    select('negative');
    assert.match($('#summary').textContent, /не применяется/);
    assert.match($('#detail').textContent, /Исходная запись без изменений: apca/);
    assert.equal(all('.frame').length, 0);
    assert.equal($('#detail').hasAttribute('data-step-id'), false);

    select('unsupported');
    assert.match($('#summary').textContent, /не поддерживается/);
    assert.match($('#detail').textContent, /Итоговая форма не вычислялась/);
    assert.equal(all('.frame').length, 0);
    assert.equal($('canvas'), null);

    select('compound');
    assert.match($('#summary').textContent, /abja/);
    assert.equal(all('.frame').length, 2);
  } finally {
    window.close();
  }
});
