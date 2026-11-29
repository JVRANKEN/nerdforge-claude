import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, pluginDir, readJson, readSkills } from './helpers.mjs';

const marketplace = () => readJson(join(root, '.claude-plugin', 'marketplace.json'));
const plugin = () => readJson(join(pluginDir, '.claude-plugin', 'plugin.json'));

test('marketplace en plugin hebben dezelfde naam', () => {
  const m = marketplace();
  assert.equal(m.name, 'nerdforge');
  assert.equal(m.plugins[0].name, 'nerdforge');
  assert.equal(m.plugins[0].source, './plugins/nerdforge');
  assert.equal(plugin().name, 'nerdforge');
});

test('plugin.json heeft versie, beschrijving en auteur', () => {
  const p = plugin();
  assert.match(p.version, /^\d+\.\d+\.\d+$/);
  assert.ok(p.description && p.description.trim());
  assert.ok(p.author && p.author.name && p.author.name.trim());
});

test('CHANGELOG noemt de huidige versie', () => {
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
  assert.ok(changelog.includes(`## ${plugin().version}`));
});

test('elke skill heeft frontmatter', () => {
  for (const s of readSkills()) {
    assert.equal(s.frontmatter.name, s.dir);
    assert.ok((s.frontmatter.description ?? '').length > 40, `${s.dir}: description te kort`);
  }
});
