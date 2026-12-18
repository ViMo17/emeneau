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
    assert.match($('#summary').textContent, /Запись входных компонентов: apja/);
    $('[data-action="apply"]').click();
    assert.match($('#summary').textContent, /Вычисленный итог: abja/);
    assert.equal(all('.frame[data-boundary="compound"]').length, 1);
    assert.deepEqual(all('.target').map((node) => node.textContent), ['b']);
    assert.deepEqual(all('.trigger').map((node) => node.textContent), ['j']);
    assert.equal($('.frame').dataset.stepId, $('#detail').dataset.stepId);

    select('word');
    assert.match($('#summary').textContent, /vāk asti/);
    $('[data-action="apply"]').click();
    assert.match($('#summary').textContent, /vāg asti/);
    assert.match($('#detail').textContent, /остаётся пробел/);
    assert.equal(all('.frame[data-boundary="word"]').length, 1);
    assert.match($('.frame').getAttribute('aria-label'), /vāg asti/);
    assert.deepEqual(all('.target').map((node) => node.textContent), ['g']);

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
    assert.match($('#summary').textContent, /apja/);
    assert.equal(all('.frame').length, 1);
  } finally {
    window.close();
  }
});

test('back and repeat deterministically restore the frame for the same trace', async () => {
  const markup = await readFile(new URL('./fixtures/rule71-demo.html', import.meta.url), 'utf8');
  const { window } = new JSDOM(markup);
  try {
    const { document } = window;
    const $ = (selector) => document.querySelector(selector);
    mountRule71Fixture(document);
    for (const [kind, before, after, source, replacement] of [
      ['compound', 'apja', 'abja', 'p', 'b'],
      ['word', 'vāk asti', 'vāg asti', 'k', 'g'],
    ]) {
      $('button[data-case="' + kind + '"]').click();
      const stepId = $('.frame').dataset.stepId;
      const assertPhase = (expected, glyph) => {
        assert.ok($('#summary').textContent.includes(expected));
        assert.ok($('.frame').getAttribute('aria-label').includes(expected));
        assert.equal($('.target').textContent, glyph);
        assert.equal($('.frame').dataset.stepId, stepId);
        assert.equal($('#detail').dataset.stepId, stepId);
        assert.equal(document.querySelectorAll('.frame').length, 1);
      };
      assertPhase(before, source);
      $('[data-action="apply"]').click();
      assertPhase(after, replacement);
      $('[data-action="back"]').click();
      assertPhase(before, source);
      $('[data-action="apply"]').click();
      assertPhase(after, replacement);
    }
  } finally {
    window.close();
  }
});

test('close returns focus; detached actions cannot restore an obsolete scene', async () => {
  const markup = await readFile(new URL('./fixtures/rule71-demo.html', import.meta.url), 'utf8');
  const { window } = new JSDOM(markup);
  try {
    const { document } = window;
    const $ = (selector) => document.querySelector(selector);
    mountRule71Fixture(document);
    const firstApply = $('[data-action="apply"]');
    firstApply.click();
    const close = $('[data-action="close"]');
    close.focus();
    close.click();
    assert.equal(document.activeElement, $('button[data-case="compound"]'));
    assert.match($('#summary').textContent, /Схема закрыта.*apja/);
    assert.equal($('.frame'), null);
    assert.equal($('[data-action]'), null);
    firstApply.click();
    assert.equal($('.frame'), null);

    $('button[data-case="compound"]').click();
    const secondApply = $('[data-action="apply"]');
    firstApply.click(); // Even the same trace has a different active generation.
    assert.match($('#summary').textContent, /apja/);
    $('button[data-case="unsupported"]').click();
    secondApply.click();
    assert.match($('#summary').textContent, /не поддерживается/);
    assert.doesNotMatch($('#detail').textContent, /apja|abja/);
    assert.equal($('.frame'), null);
    assert.equal($('[data-action]'), null);
    assert.equal($('#detail').hasAttribute('data-step-id'), false);
  } finally {
    window.close();
  }
});
