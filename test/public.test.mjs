import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { root } from './helpers.mjs';

const skipDirs = new Set(['node_modules', '.git', 'test']);

function files(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!skipDirs.has(e.name)) out.push(...files(join(dir, e.name)));
    } else out.push(join(dir, e.name));
  }
  return out;
}

const appSpecific = /binderdex|pokebinder|JVRANKEN\/Binder|Binder v\d|Binderdex/i;
const blauwdrukSpecific = /Binder v\d|binderdex|pokebinder|JVRANKEN\/Binder/i;
const catalogusPad = 'plugins/nerdforge/reference/catalogus.json';
const okEmails = new Set(['noreply@anthropic.com']);

test('geen app-specifieke of private gegevens', () => {
  for (const file of files(root)) {
    const rel = relative(root, file).split(sep).join('/');
    const text = readFileSync(file, 'utf8');
    // catalogus.json is de enige plek voor de naam van de bron-repo; zie de test onderaan
    const re = rel === catalogusPad ? /binderdex|pokebinder|Binder v\d|Binderdex/i : rel === 'plugins/nerdforge/reference/blauwdruk.md' ? blauwdrukSpecific : appSpecific;
    assert.ok(!re.test(text), `${rel}: app-specifieke tekst`);

    for (const m of text.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g)) {
      assert.ok(m[0].endsWith('@example.com') || okEmails.has(m[0]), `${rel}: e-mailadres ${m[0]}`);
    }
    for (const m of text.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi)) {
      assert.equal(m[0], '00000000-0000-0000-0000-000000000000', `${rel}: uuid ${m[0]}`);
    }
    assert.ok(!/\b[0-9a-f]{32}\b/i.test(text), `${rel}: Notion-id zonder streepjes`);
    assert.ok(!/\b[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev\b/i.test(text), `${rel}: workers.dev-hostnaam`);
  }
});

test('blauwdruk blijft vrij van app-specifieke verwijzingen', () => {
  for (const tekst of ['github.com/JVRANKEN/Binder', 'Binder v3.3.0', 'binderdex', 'pokebinder']) {
    assert.ok(blauwdrukSpecific.test(tekst), `${tekst} moet verboden zijn in blauwdruk.md`);
  }
  assert.ok(!blauwdrukSpecific.test('zo is Binder technisch opgebouwd, Pokémon-kaarten'));
});

test('alleen catalogus.json mag JVRANKEN/Binder bevatten', () => {
  let gezien = false;
  for (const file of files(root)) {
    const rel = relative(root, file).split(sep).join('/');
    const heeft = /JVRANKEN\/Binder/.test(readFileSync(file, 'utf8'));
    if (rel === catalogusPad) gezien = heeft;
    else assert.ok(!heeft, `${rel}: bevat JVRANKEN/Binder`);
  }
  assert.ok(gezien, 'catalogus.json bevat de bron-repo niet');
});
