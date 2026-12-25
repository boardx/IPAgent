import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {calculators, evaluate} from '../public/field-notes/calculator.js';

test('all seven calculators match their static examples', async () => {
  assert.equal(Object.keys(calculators).length, 7);
  for (const [slug, {fields}] of Object.entries(calculators)) {
    const html = await readFile(new URL('../public/field-notes/' + slug + '/index.html', import.meta.url), 'utf8');
    const defaults = fields.map(f => f.initial);
    const result = evaluate(slug, defaults);
    assert.ok(html.includes('<strong>' + result.metric + '</strong>'), slug);
    for (let i = 0; i < fields.length; i++) {
      for (const bad of [NaN, Infinity, -1, fields[i].max + 1]) {
        const values = defaults.slice();
        values[i] = bad;
        assert.equal(evaluate(slug, values).index, i);
      }
    }
  }
});

test('measurement limits, controls, and cross-field validation', () => {
  assert.equal(evaluate('ultrasound-capacity', [15, 15, 40, 12]).metric, '60 s');
  assert.ok(evaluate('ultrasound-capacity', [0, 15, 40, 12]).error);
  assert.ok(evaluate('paired-imaging', [10.5, 2, 1]).error);
  assert.ok(evaluate('paired-imaging', [10, 11, 2]).error);
  assert.ok(evaluate('paired-imaging', [10, 2, 3]).error);
  assert.match(evaluate('paired-imaging', [10, 2, 0]).detail, /undefined/);
  assert.match(evaluate('ct-alignment', [5, 2, 10]).detail, /ambiguous/);
  assert.equal(evaluate('cycle-matching', [15, 15]).metric, '1 candidate');
  assert.equal(evaluate('cycle-matching', [14, 15]).metric, '2 candidates');
  assert.ok(evaluate('heat-release', [12, 5, 6]).error);
  assert.match(evaluate('heat-release', [12, 5, 1]).detail, /80%/);
  assert.match(evaluate('heat-release', [12, 0, 0]).detail, /undefined/);
  assert.equal(evaluate('optical-travel', [180, 150, 16, 2]).metric, '-3°');
  assert.equal(evaluate('optical-travel', [180, 150, 12, 3]).metric, '0°');
  assert.ok(evaluate('joint-deflection', [0, 2, 0.3]).error);
  assert.equal(evaluate('joint-deflection', [200, 0, 0.3]).metric, '0°');
});
