import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { cp, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'astro';

let fixture;
let html;
before(async () => {
  fixture = await realpath(await mkdtemp(join(tmpdir(), 'planning-poker-button-test-')));
  // Resolve the same installed Astro runtime from this temporary project.
  const dependencies = dirname(dirname(fileURLToPath(import.meta.resolve('astro/package.json'))));
  await symlink(dependencies, join(fixture, 'node_modules'), 'dir');
  await mkdir(join(fixture, 'src/pages'), { recursive: true });
  await cp(fileURLToPath(new URL('../src/components', import.meta.url)), join(fixture, 'src/components'), { recursive: true });
  await cp(fileURLToPath(new URL('../tokens', import.meta.url)), join(fixture, 'tokens'), { recursive: true });
  await writeFile(join(fixture, 'src/pages/index.astro'), `---
import Button from '../components/Button.astro';
---
<form id="test-form">
  <Button id="default">Default action</Button>
  <Button id="submit" type="submit" name="action" value="save">Save changes</Button>
  <Button id="disabled" type="submit" disabled>Unavailable</Button>
  <Button id="enabled" disabled={false}>Available</Button>
</form>
<Button id="external" type="submit" form="test-form" formaction="/save"
  formmethod="post" formnovalidate name="intent" value="draft"
  aria-label="Save draft" aria-describedby="help" data-action="save"
  class="custom" class:list={['extra', { conditional: true }]} hidden>
  Custom label
</Button>
`);
  await build({ root: pathToFileURL(`${fixture}/`), configFile: false, logLevel: 'silent' });
  html = await readFile(join(fixture, 'dist/index.html'), 'utf8');
});
after(async () => {
  if (fixture) await rm(fixture, { recursive: true, force: true });
});

function button(id) {
  const result = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
    .find(match => match[1].includes(`id="${id}"`));
  assert.ok(result, `Expected a native button with id=${id}`);
  return { attributes: result[1], label: result[2].trim() };
}

test('buttons default to type=button inside a form; explicit submit is retained', () => {
  assert.match(button('default').attributes, /\btype="button"/);
  const submit = button('submit');
  assert.match(submit.attributes, /\btype="submit"/);
  assert.match(submit.attributes, /\bname="action"/);
  assert.match(submit.attributes, /\bvalue="save"/);
  assert.equal(submit.label, 'Save changes');
});

test('disabled is a native boolean attribute and false leaves the button enabled', () => {
  assert.match(button('disabled').attributes, /\sdisabled(?:\s|=|$)/);
  assert.doesNotMatch(button('enabled').attributes, /\sdisabled(?:\s|=|$)/);
});

test('form association, submit overrides and accessibility attributes reach the native button', () => {
  const { attributes, label } = button('external');
  for (const attribute of [
    'form="test-form"', 'formaction="/save"', 'formmethod="post"',
    'name="intent"', 'value="draft"', 'aria-label="Save draft"',
    'aria-describedby="help"', 'data-action="save"',
  ]) assert.ok(attributes.includes(attribute), `Missing ${attribute}`);
  assert.match(attributes, /\sformnovalidate(?:\s|=|$)/);
  assert.match(attributes, /\shidden(?:\s|=|$)/);
  const classes = attributes.match(/\bclass="([^"]*)"/)[1].split(/\s+/);
  for (const name of ['pp-button', 'custom', 'extra', 'conditional']) assert.ok(classes.includes(name));
  assert.equal(label, 'Custom label');
});
