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
  fixture = await realpath(await mkdtemp(join(fixtureParent, 'button-')));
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
  <Button id="form-link" href="#destination">Navigate</Button>
</form>
<Button id="external" type="submit" form="test-form" formaction="/save"
  formmethod="post" formnovalidate name="intent" value="draft"
  aria-label="Save draft" aria-describedby="help" data-action="save"
  class="custom" class:list={['extra', { conditional: true }]} hidden>
  Custom label
</Button>
{['primary','secondary'].map(variant => ['lg','sm'].map(size => <Button id={variant + '-' + size} href="/home" variant={variant} size={size}>Go home</Button>))}
<Button id="link" href="/home" target="_blank" rel="noopener noreferrer" download="guide.pdf" hreflang="en" referrerpolicy="no-referrer" type="text/html" aria-label="Go home" data-navigation="home" class="custom" class:list={['extra']} hidden>Home</Button>
<Button id="empty-link" href="">Current page</Button>
<Button id="url-link" href={new URL('https://example.test/home')}>URL object</Button>
<Button id="filtered" href="/home" {...({disabled:true,'aria-disabled':'true','aria-pressed':'true',type:'submit',form:'test-form',formaction:'/save',formenctype:'text/plain',formmethod:'post',formnovalidate:true,formtarget:'_blank',name:'intent',value:'save',command:'close',commandfor:'dialog',popovertarget:'popover',popovertargetaction:'show'} as any)}>Navigate</Button>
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

function anchor(id) {
  const result = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].find(match => match[1].includes(`id="${id}"`));
  assert.ok(result, `Expected a native anchor with id=${id}`);
  return {attributes: result[1],label: result[2].trim()};
}
test('href renders a native anchor with shared variants, sizes and slot labels, including empty and URL hrefs', () => {
  for(const variant of ['primary','secondary']) for(const size of ['lg','sm']) {
    const link=anchor(variant+'-'+size);
    assert.match(link.attributes,/href="\/home"/);
    assert.ok(link.attributes.includes('pp-button--'+variant));assert.ok(link.attributes.includes('pp-button--'+size));
    assert.equal(link.label,'Go home');assert.doesNotMatch(link.attributes,/\s(?:type|role|disabled)=/);
  }
  assert.match(anchor('empty-link').attributes,/\shref(?:=""|(?=\s|$))/);
  assert.match(anchor('url-link').attributes,/href="https:\/\/example.test\/home"/);
});
test('anchor attributes, classes and accessible names are forwarded without changing native semantics', () => {
  const {attributes,label}=anchor('link');
  for(const value of ['target="_blank"','rel="noopener noreferrer"','download="guide.pdf"','hreflang="en"','referrerpolicy="no-referrer"','type="text/html"','aria-label="Go home"','data-navigation="home"','custom','extra']) assert.ok(attributes.includes(value),value);
  assert.match(attributes,/\shidden(?:\s|=|$)/);assert.equal(label,'Home');
});
test('anchors never receive button-only attributes, disabled semantics or the default button type, even from untyped spreads', () => {
  const {attributes}=anchor('filtered');
  for(const key of ['disabled','aria-disabled','aria-pressed','type','form','formaction','formenctype','formmethod','formnovalidate','formtarget','name','value','command','commandfor','popovertarget','popovertargetaction']) assert.doesNotMatch(attributes,new RegExp(`\\s${key}(?:=|\\s|$)`),key);
  assert.doesNotMatch(anchor('form-link').attributes,/\stype=/);
});
