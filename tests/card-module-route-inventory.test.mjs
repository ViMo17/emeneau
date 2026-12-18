// Check declared module routes without importing an animation or mounting a scene.
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { test } from 'node:test';
import { EXAMPLES } from '../docs/app/data.js';

const panelUrl = new URL('../docs/app/rule-panel.js', import.meta.url);
const appUrl = new URL('./', panelUrl);

async function isFile(url) {
  try {
    return (await stat(url)).isFile();
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
    throw error;
  }
}

async function inspectRoutes(examples, exists = isFile) {
  const checks = [];
  for (const [rule, entries] of Object.entries(examples)) {
    for (const [index, example] of entries.entries()) {
      // A data-only example need not declare a module. A declared bad value
      // must stay in the inventory, not disappear through a truthy filter.
      if (!Object.hasOwn(example, 'module')) continue;
      const route = example.module;
      let status = 'invalid';
      if (typeof route === 'string' && route.startsWith('./') && !/[?#]/.test(route)) {
        const url = new URL(route, panelUrl);
        // Reject traversal and non-file routes rather than declaring exceptions.
        if (url.protocol === 'file:' && url.href.startsWith(appUrl.href)) {
          status = await exists(url) ? 'exists' : 'missing';
        }
      }
      checks.push({ rule, index, route, status });
    }
  }
  return checks;
}

test('each module declared by an EXAMPLES card resolves to a local file', async () => {
  const checks = await inspectRoutes(EXAMPLES);
  assert.ok(checks.length > 0, 'no module declarations found');
  const invalid = checks.filter(check => check.status !== 'exists');
  assert.deepEqual(invalid, [],
    `${checks.length} declared card module paths; unresolved:\n` +
    invalid.map(({ rule, index, route, status }) =>
      `EXAMPLES[${rule}][${index}].module: ${JSON.stringify(route)} (${status})`).join('\n'));
});

test('route inventory counts a missing file and an empty declaration', async () => {
  const checks = await inspectRoutes({
    61: [
      { desc: 'data only' },
      { module: './examples/found.js' },
      { module: './examples/typo.js' },
      { module: '' },
    ],
  }, async (url) => new URL('./examples/found.js', panelUrl).href === url.href);
  assert.deepEqual(checks.map(({ index, status }) => [index, status]),
    [[1, 'exists'], [2, 'missing'], [3, 'invalid']]);
});
