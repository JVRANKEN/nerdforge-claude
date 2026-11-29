import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pluginDir, readJson, readSkills } from './helpers.mjs';

const ref = join(pluginDir, 'reference');
const norm = (s) => s.replace(/\r\n/g, '\n').trim();
const stap0 = norm(readFileSync(join(ref, 'stap-0.md'), 'utf8'));
const zonderBestand = new Set(['show-stack', 'setup-nerdforge']);
const skills = readSkills();
const skill = (naam) => skills.find((s) => s.dir === naam);

test('elke skill begint met de vaste stap 0', () => {
  for (const s of skills) {
    if (zonderBestand.has(s.dir)) continue;
    const body = norm(s.body);
    const start = body.indexOf('## 0. Instellingen lezen');
    assert.ok(start >= 0, `${s.dir}: kop van stap 0 ontbreekt`);
    assert.ok(body.slice(start).startsWith(stap0), `${s.dir}: stap 0 wijkt af van reference/stap-0.md`);
  }
});

test('notion-skills controleren de projectpagina', () => {
  for (const naam of ['create-issue', 'create-release', 'update-notion']) {
    const s = skill(naam);
    if (!s) continue;
    assert.ok(s.body.includes('4. Haal `cfg:notion.projectPagina` op'), `${naam}: controle op de projectpagina ontbreekt`);
  }
});

test('elk cfg-veld bestaat in het schema', () => {
  const schema = readJson(join(ref, 'nerdforge.schema.json'));
  for (const s of skills) {
    for (const m of s.body.matchAll(/`cfg:([A-Za-z.]+)`/g)) {
      let node = schema;
      for (const segment of m[1].split('.')) {
        node = node?.properties?.[segment];
        assert.ok(node, `${s.dir}: cfg:${m[1]} staat niet in het schema`);
      }
    }
  }
});

test('create-issue noemt het geval zonder oude tags', () => {
  const s = skill('create-issue');
  if (!s) return;
  assert.ok(s.body.includes('cfg:meldingen.oudeTags'));
  assert.ok(s.body.includes('Zijn er geen oude tags, laat dan de OR-delen weg.'));
});

test('show-stack noemt elke laag van de blauwdruk', () => {
  const bd = norm(readFileSync(join(ref, 'blauwdruk.md'), 'utf8'));
  const tabel = bd.split('## 2. Stack')[1].split('\n---')[0];
  const lagen = tabel.split('\n').filter((r) => r.startsWith('|')).slice(2).map((r) => r.split('|')[1].trim());
  assert.ok(lagen.length >= 13, 'te weinig lagen gevonden in de blauwdruk');
  const s = skill('show-stack');
  assert.ok(s, 'show-stack ontbreekt');
  for (const laag of lagen) assert.ok(s.body.includes(laag), `show-stack noemt laag ${laag} niet`);
});
