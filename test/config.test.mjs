import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { pluginDir, readJson } from './helpers.mjs';

const ref = join(pluginDir, 'reference');

function compile() {
  const ajv = new Ajv2020({ allErrors: true });
  ajv.addFormat('email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  return ajv.compile(readJson(join(ref, 'nerdforge.schema.json')));
}

const voorbeeld = () => readJson(join(ref, 'voorbeeld.nerdforge.json'));

test('voorbeeld is geldig', () => {
  const validate = compile();
  assert.ok(validate(voorbeeld()), JSON.stringify(validate.errors));
});

test('verplichte velden', () => {
  const validate = compile();

  const zonderId = voorbeeld();
  delete zonderId.app.id;
  assert.equal(validate(zonderId), false, 'app.id is verplicht');

  const zonderHaken = voorbeeld();
  zonderHaken.meldingen.tag = 'voorbeeld';
  assert.equal(validate(zonderHaken), false, 'tag moet haken hebben');

  const extra = voorbeeld();
  extra.app.kleur = 'rood';
  assert.equal(validate(extra), false, 'extra velden zijn niet toegestaan');
});
