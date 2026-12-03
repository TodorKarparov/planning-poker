import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { cp, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'astro';

let fixture;
let html;
before(async () => {
  // Astro redirects out-of-cwd build intermediates to a shared directory.
  // Keep each fixture inside the ignored package metadata directory instead.
  const fixtureParent = fileURLToPath(new URL('../.astro/test-fixtures/', import.meta.url));
  await mkdir(fixtureParent, { recursive: true });
  fixture = await realpath(await mkdtemp(join(fixtureParent, 'text-field-')));
  const dependencies = dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json'))));
  await symlink(dependencies, join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import TextField from '../components/TextField.astro';
---
<form id="test-form">
<TextField id="name" label="Your name" name="name" value="Ada" required autocomplete="nickname"
  maxlength={40} data-name class="custom" class:list={['extra']} labelId="name-label" />
<TextField id="hint" label="Hinted field" hint="Useful guidance" aria-describedby="external-help hint-error" />
<TextField id="error" label="Error field" hint="Hidden guidance" error="Fix this value"
  errorId="custom-error" aria-invalid="false" aria-describedby="external-help" />
<TextField id="disabled" label="Disabled" disabled name="disabled" value="Not submitted" />
<TextField id="readonly" label="Read-only" readonly name="readonly" value="Submitted" />
<TextField label="Generated one" />
<TextField label="Generated two" />
</form>
<p id="external-help">External guidance</p>
<TextField id="external" label="External field" form="test-form" name="external" value="Associated" />
<TextField id="invalid" label="Externally invalid" aria-invalid="true" />
`);
  await build({
    root: pathToFileURL(`${fixture}/`),
    cacheDir: join(fixture, '.astro'),
    vite: { cacheDir: join(fixture, '.vite') },
    configFile: false,
    logLevel: 'silent',
  });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => {
  if (fixture) await rm(fixture, { recursive: true, force: true });
});

function input(id) {
  const match = [...html.matchAll(/<input\b([^>]*)>/g)].find(m => m[1].includes(`id="${id}"`));
  assert.ok(match, `Expected native input ${id}`);
  return match[1];
}
function attribute(markup, name) {
  return markup.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
}

test('labels are associated, IDs are unique, and generated IDs remain linked to messages', () => {
  assert.match(html, /<label[^>]*id="name-label"[^>]*for="name"/);
  const inputs = [...html.matchAll(/<input\b([^>]*)>/g)].map(m => m[1]);
  const ids = inputs.map(m => attribute(m, 'id'));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.ok(id);
    assert.ok(html.includes(`for="${id}"`));
    assert.ok(attribute(input(id), 'aria-describedby'));
  }
  const generated = ids.filter(id => id.startsWith('pp-text-field-'));
  assert.equal(generated.length, 2);
  for (const id of generated) {
    assert.equal(attribute(input(id), 'aria-describedby'), `${id}-error`);
    assert.ok(html.includes(`id="${id}-error"`));
  }
});

test('native attributes and caller classes reach the input; no validation is invented', () => {
  const markup = input('name');
  for (const [key, value] of Object.entries({ type: 'text', name: 'name', value: 'Ada', autocomplete: 'nickname', maxlength: '40' })) {
    assert.equal(attribute(markup, key), value);
  }
  assert.match(markup, /\srequired(?:\s|=|$)/);
  assert.match(markup, /\sdata-name(?:\s|=|$)/);
  const classes = attribute(markup, 'class').split(/\s+/);
  for (const name of ['pp-text-field__input', 'custom', 'extra']) assert.ok(classes.includes(name));
  assert.equal(attribute(input('hint'), 'maxlength'), undefined);
  assert.equal(attribute(input('hint'), 'aria-invalid'), undefined);
  assert.equal(attribute(input('external'), 'form'), 'test-form');
  assert.equal(attribute(input('external'), 'name'), 'external');
});

test('hint/error descriptions merge without duplicate IDs; error replaces hint and marks invalid', () => {
  assert.equal(attribute(input('hint'), 'aria-describedby'), 'external-help hint-error');
  assert.match(html, /<p[^>]*id="hint-error"[^>]*>Useful guidance<\/p>/);
  assert.equal(attribute(input('error'), 'aria-describedby'), 'external-help custom-error');
  assert.equal(attribute(input('error'), 'aria-invalid'), 'true');
  assert.match(html, /<p[^>]*id="custom-error"[^>]*aria-live="polite"[^>]*>Fix this value<\/p>/);
  assert.ok(!html.includes('Hidden guidance'));
  assert.equal(attribute(input('invalid'), 'aria-invalid'), 'true');
  assert.match(html, /<p[^>]*id="invalid-error"[^>]*><\/p>/);
});

test('disabled and read-only attributes preserve native form semantics', () => {
  assert.match(input('disabled'), /\sdisabled(?:\s|=|$)/);
  assert.match(input('readonly'), /\sreadonly(?:\s|=|$)/);
  assert.equal(attribute(input('readonly'), 'value'), 'Submitted');
  assert.doesNotMatch(input('readonly'), /\sdisabled(?:\s|=|$)/);
});
