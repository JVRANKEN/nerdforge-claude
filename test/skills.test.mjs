import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pluginDir, readJson, readSkills } from './helpers.mjs';

const ref = join(pluginDir, 'reference');
const norm = (s) => s.replace(/\r\n/g, '\n').trim();
const stap0 = norm(readFileSync(join(ref, 'stap-0.md'), 'utf8'));
const zonderBestand = new Set(['show-stack', 'setup-nerdforge', 'new-app']);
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
  const zonderConnector = '4. Is de Notion-connector beschikbaar, haal dan `cfg:notion.projectPagina` op en controleer';
  for (const naam of ['create-issue', 'create-release']) {
    const s = skill(naam);
    if (!s) continue;
    assert.ok(s.body.includes(zonderConnector), `${naam}: controle op de projectpagina ontbreekt of stopt zonder connector`);
  }
  const u = skill('update-notion');
  if (u) assert.ok(u.body.includes('4. Haal `cfg:notion.projectPagina` op'), 'update-notion: controle op de projectpagina ontbreekt');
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
  assert.ok(s.body.includes('Zijn er geen oude verwerkt-labels, laat dan die `-label:`-delen weg.'));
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

test('config.md noemt per veld precies de skills die het veld gebruiken', () => {
  // setup-nerdforge vult alle velden en staat daarom niet in de kolom "Gebruikt door".
  const gebruikt = new Map();
  for (const s of skills) {
    if (s.dir === 'setup-nerdforge') continue;
    const sectie = s.body.split('## Gebruikte instellingen')[1]?.split(/\n## |\nArgumenten:/)[0] ?? '';
    for (const m of sectie.matchAll(/`cfg:([A-Za-z.]+)`/g)) {
      if (!gebruikt.has(m[1])) gebruikt.set(m[1], new Set());
      gebruikt.get(m[1]).add(s.dir);
    }
  }
  const md = norm(readFileSync(join(ref, 'config.md'), 'utf8'));
  const rijen = md.split('\n').filter((r) => /^\| `/.test(r)).map((r) => r.split('|').map((c) => c.trim()));
  assert.ok(rijen.length >= 20, 'te weinig velden gevonden in config.md');
  const velden = new Set();
  for (const cellen of rijen) {
    const veld = cellen[1].replace(/`/g, '');
    velden.add(veld);
    const prefix = veld.endsWith('.*') ? veld.slice(0, -1) : null;
    const verwacht = new Set();
    for (const [pad, set] of gebruikt) {
      if (pad === veld || (prefix && pad.startsWith(prefix))) for (const d of set) verwacht.add(d);
    }
    const genoemd = new Set([...cellen[4].matchAll(/`([a-z-]+)`/g)].map((m) => m[1]));
    assert.deepEqual([...genoemd].sort(), [...verwacht].sort(), `config.md: "Gebruikt door" van ${veld} klopt niet`);
  }
  for (const pad of gebruikt.keys()) {
    assert.ok(velden.has(pad) || [...velden].some((v) => v.endsWith('.*') && pad.startsWith(v.slice(0, -1))), `config.md mist het veld ${pad}`);
  }
});

test('catalogus.json heeft repo, map en lokaleMap', () => {
  assert.deepEqual(readJson(join(ref, 'catalogus.json')), {
    repo: 'JVRANKEN/Binder',
    map: 'docs/features',
    lokaleMap: '../Binder',
  });
});

test('add-feature noemt de voorwaarden voor de lokale bron', () => {
  const s = skill('add-feature');
  assert.ok(s, 'add-feature ontbreekt');
  for (const w of ['NERDFORGE_BINDER_PATH', 'lokaleMap', 'origin/main', 'schoon']) {
    assert.ok(s.body.includes(w), `add-feature noemt ${w} niet`);
  }
});

test('add-feature kent de drie toestanden', () => {
  const s = skill('add-feature');
  assert.ok(s, 'add-feature ontbreekt');
  for (const w of ['aanwezig', 'issue open', 'beschikbaar']) assert.ok(s.body.includes(w), `add-feature noemt ${w} niet`);
});

test('add-feature regelt vereiste functies', () => {
  const s = skill('add-feature');
  assert.ok(s, 'add-feature ontbreekt');
  assert.ok(s.body.includes('Depends on #'));
});

test('add-feature maakt het label aan als het ontbreekt', () => {
  const s = skill('add-feature');
  assert.ok(s, 'add-feature ontbreekt');
  assert.ok(s.body.includes('gh label create feature-catalogus'));
});

test('add-feature gebruikt beide labels', () => {
  const s = skill('add-feature');
  assert.ok(s, 'add-feature ontbreekt');
  assert.ok(s.body.includes('enhancement') && s.body.includes('feature-catalogus'));
});

test('execute-issue kent catalogus-issues', () => {
  const s = skill('execute-issue');
  assert.ok(s, 'execute-issue ontbreekt');
  for (const w of ['feature-catalogus', 'Recipe:', 'Depends on', 'Bestaat het bestand al in de app, toon dan het verschil en vraag het.', 'git remote get-url origin', 'git cat-file -e']) {
    assert.ok(s.body.includes(w), `execute-issue noemt ${w} niet`);
  }
});

test('add-feature controleert de origin van een lokale bron', () => {
  const s = skill('add-feature');
  assert.ok(s, 'add-feature ontbreekt');
  assert.ok(s.body.includes('git remote get-url origin'));
});

test('new-app is vrijgesteld van stap 0', () => {
  const s = skill('new-app');
  assert.ok(s, 'new-app ontbreekt');
  assert.ok(!s.body.includes('## 0. Instellingen lezen'), 'new-app mag niet beginnen met de vaste stap 0');
  const voor = s.body.split('/nerdforge:setup-nerdforge')[0];
  assert.ok(s.body.includes('/nerdforge:setup-nerdforge'), 'new-app roept setup-nerdforge niet aan');
  for (const regel of voor.split('\n').filter((r) => r.includes('nerdforge.json'))) {
    assert.ok(regel.includes('huidige app'), `new-app noemt nerdforge.json te vroeg: ${regel}`);
  }
});

test('new-app vraagt de map en maakt de repo privé', () => {
  const s = skill('new-app');
  assert.ok(s, 'new-app ontbreekt');
  for (const w of ['<map boven de huidige repo>', '--private', 'bevestig']) assert.ok(s.body.includes(w), `new-app noemt ${w} niet`);
});

test('new-app zet de GitHub-instellingen', () => {
  const s = skill('new-app');
  assert.ok(s, 'new-app ontbreekt');
  for (const w of ['feature-catalogus', 'Squash', 'Read and write']) assert.ok(s.body.includes(w), `new-app noemt ${w} niet`);
});

test('new-app laat secrets aan de eigenaar', () => {
  const s = skill('new-app');
  assert.ok(s, 'new-app ontbreekt');
  for (const w of ['§15.2', 'claude plugin install nerdforge@nerdforge --scope project']) assert.ok(s.body.includes(w), `new-app noemt ${w} niet`);
});

test('execute-issue leest bestanden van het recept vanaf de reporoot', () => {
  const s = skill('execute-issue');
  assert.ok(s, 'execute-issue ontbreekt');
  assert.ok(s.body.includes('git show <commit>:<bestand>'), 'execute-issue noemt git show <commit>:<bestand> niet');
});

test('new-app neemt het vereiste skelet van alle recepten over', () => {
  const s = skill('new-app');
  assert.ok(s, 'new-app ontbreekt');
  assert.ok(s.body.includes('Vereist in het skelet'), 'new-app noemt Vereist in het skelet niet');
});

test('add-feature zoekt open issues zonder --search', () => {
  const s = skill('add-feature');
  assert.ok(s, 'add-feature ontbreekt');
  assert.ok(!s.body.includes('--search'), 'add-feature mag --search niet gebruiken');
  assert.ok(s.body.includes('--limit 200'), 'add-feature mist --limit 200');
});

test('add-feature heeft een overzicht van alle apps dat alleen leest', () => {
  const s = skill('add-feature');
  assert.ok(s, 'add-feature ontbreekt');
  for (const w of ['--overzicht', '## Overzicht van alle apps', 'sla dan stap 0 over', '--no-archived', '.claude/nerdforge.json', 'leest alleen']) {
    assert.ok(s.body.includes(w), `add-feature noemt ${w} niet`);
  }
});
