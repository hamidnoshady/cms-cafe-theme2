import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const ALLOWED_CATEGORIES = new Set(['typography', 'colors', 'layout', 'navigation', 'motion', 'advanced']);
const ALLOWED_LOCALES = new Set(['fa', 'en']);

const manifest = JSON.parse(await readFile('eshobe.theme.json', 'utf8'));

for (const [key, schema] of Object.entries(manifest.settings ?? {})) {
  assert.match(key, /^[a-z][A-Za-z0-9]{0,63}$/, `setting key ${key}`);
  assert.match(String(schema.labelFa ?? ''), /\S/, `${key}: labelFa is required`);
  assert.match(String(schema.labelEn ?? ''), /\S/, `${key}: labelEn is required`);
  if (schema.category !== undefined) {
    assert.ok(ALLOWED_CATEGORIES.has(schema.category), `${key}: unsupported category ${schema.category}`);
  }
  if (schema.section !== undefined) {
    assert.match(schema.section, /^[a-z][a-zA-Z0-9-]{0,31}$/, `${key}: invalid section ${schema.section}`);
  }

  const { type, default: value, min, max } = schema;
  if (type === 'text' || type === 'select') {
    assert.strictEqual(typeof value, 'string', `${key}: default must be a string`);
  } else if (type === 'number') {
    assert.strictEqual(typeof value, 'number', `${key}: default must be a number`);
    if (min !== undefined) assert.ok(Number(value) >= min, `${key}: default below min`);
    if (max !== undefined) assert.ok(Number(value) <= max, `${key}: default above max`);
  } else if (type === 'boolean') {
    assert.strictEqual(typeof value, 'boolean', `${key}: default must be a boolean`);
  } else if (type === 'responsiveFontSize') {
    assert.strictEqual(schema.unit, 'px', `${key}: unit must be px`);
    assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${key}: default must be a breakpoint object`);
    assert.strictEqual(typeof value.desktop, 'number', `${key}: default.desktop is required`);
    for (const [bp, num] of Object.entries(value)) {
      assert.ok(['desktop', 'tablet', 'mobile'].includes(bp), `${key}: unknown breakpoint ${bp}`);
      assert.strictEqual(typeof num, 'number', `${key}.${bp}: must be number`);
      assert.ok(num >= min && num <= max, `${key}.${bp}: out of [min,max]`);
    }
    if (schema.locales !== undefined) {
      assert.ok(Array.isArray(schema.locales), `${key}: locales must be array`);
      for (const loc of schema.locales) assert.ok(ALLOWED_LOCALES.has(loc), `${key}: invalid locale ${loc}`);
    }
  } else {
    assert.fail(`${key}: unknown setting type ${type}`);
  }
}

assert.equal(typeof manifest.build.port, 'number', 'build.port must be a number');
assert.equal(typeof manifest.build.healthCheckPath, 'string', 'build.healthCheckPath must be a string');

console.log('Typecheck OK: manifest settings (including responsiveFontSize) conform to their declared types.');
