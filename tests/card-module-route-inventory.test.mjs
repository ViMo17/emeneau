// Check declared module routes without importing an animation or mounting a scene.
import assert from 'node:assert/strict';
import { readdir, stat } from 'node:fs/promises';
import { test } from 'node:test';
import { EXAMPLES } from '../docs/app/data.js';

const panelUrl = new URL('../docs/app/rule-panel.js', import.meta.url);
const appUrl = new URL('./', panelUrl);

async function isExactFile(url, fs = { readdir, stat }) {
  try {
    // stat alone can accept the wrong case or spelling on Windows. Compare
    // the actual directory entry at every level before checking file type.
    const components = url.pathname.slice(appUrl.pathname.length).split('/');
    let parent = appUrl;
    for (let index = 0; index < components.length; index++) {
      const encoded = components[index];
      const exact = decodeURIComponent(encoded);
      if (!exact || /[/\\]/.test(exact)) return false;
      if (!(await fs.readdir(parent)).includes(exact)) return false;
      parent = new URL(encoded + (index + 1 < components.length ? '/' : ''), parent);
    }
    return (await fs.stat(url)).isFile();
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
    throw error;
  }
}

async function inspectRoutes(examples, exists = isExactFile) {
  const checks = [];
  for (const [rule, entries] of Object.entries(examples)) {
    for (const [index, example] of entries.entries()) {
      // A data-only example need not declare a module. A declared bad value
      // must stay in the inventory, not disappear through a truthy filter.
      if (!Object.hasOwn(example, 'module')) continue;
      const route = example.module;
      let status = 'invalid';
      if (typeof route === 'string' && route.startsWith('./') &&
          route === route.trimEnd() && !/[?#\t\r\n\\]/.test(route)) {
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

test('exact route spelling even when the filesystem would normalize case and spaces', async () => {
  const filesystemKey = url => decodeURIComponent(url.pathname)
    .split('/').map(part => part.trimEnd().toLowerCase()).join('/');
  const dir = new URL('./examples/', appUrl);
  const file = new URL('./examples/Rule Sample.js', appUrl);
  const dirs = new Map([
    [filesystemKey(appUrl), ['examples']],
    [filesystemKey(dir), ['Rule Sample.js']],
  ]);
  const insensitiveFs = {
    readdir: async url => dirs.get(filesystemKey(url)) ?? [],
    stat: async url => ({ isFile: () => filesystemKey(url) === filesystemKey(file) }),
  };
  assert.equal(await isExactFile(file, insensitiveFs), true);
  for (const typo of [
    './Examples/Rule Sample.js', './examples/rule Sample.js', './examples/Rule Sample.js%20',
  ]) {
    const url = new URL(typo, appUrl);
    assert.equal((await insensitiveFs.stat(url)).isFile(), true, 'old stat accepts ' + typo);
    assert.equal(await isExactFile(url, insensitiveFs), false, typo);
  }
  const unescaped = await inspectRoutes({ 61: [{ module: './examples/Rule Sample.js ' }] },
    url => isExactFile(url, insensitiveFs));
  assert.equal(unescaped[0].status, 'invalid', 'URL must not trim a literal trailing space');
});
