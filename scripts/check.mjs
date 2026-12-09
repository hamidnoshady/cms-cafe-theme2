import { readdir, readFile, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { blockSlugsForSiteType, contractVersion } from '@eshobe/site-runtime';

const manifest = JSON.parse(await readFile('eshobe.theme.json', 'utf8'));
assert.equal(manifest.contractVersion, contractVersion);
assert.equal(manifest.proxiesApi, true);
assert.equal(manifest.build.healthCheckPath, '/api/health');
assert.equal(manifest.build.port, 3000);
assert.match(manifest.key, /^[a-z0-9-]+$/);
assert.equal(manifest.deployment.strategy, 'registry_image');
assert.equal(manifest.deployment.registryProvider, 'ghcr');
assert.match(manifest.deployment.registryImageRepository, /^ghcr\.io\/[a-z0-9._-]+\/[a-z0-9._/-]+$/i);

// Official Eshobe CMS showcase dataset CI gate (docs/themes/showcases.md §7)
const SHOWCASE_DATASETS = {
  'cafe-menu': 'store',
  architecture: 'portfolio',
  retail: 'store',
  portfolio: 'portfolio',
  business: 'business',
};
assert.ok(manifest.showcase && typeof manifest.showcase === 'object', 'showcase.dataset is required');
const expectedShowcaseSiteType = SHOWCASE_DATASETS[manifest.showcase.dataset];
assert.ok(expectedShowcaseSiteType, `unknown showcase.dataset: ${manifest.showcase.dataset}`);
assert.ok(
  Array.isArray(manifest.siteTypes) && manifest.siteTypes.includes(expectedShowcaseSiteType),
  `showcase.dataset ${manifest.showcase.dataset} requires siteTypes to include ${expectedShowcaseSiteType}`,
);
assert.ok(Array.isArray(manifest.locales) && manifest.locales.length > 0, 'locales must be non-empty');
for (const loc of manifest.locales) assert.ok(['fa', 'en'].includes(loc), `unsupported locale: ${loc}`);
const ALLOWED_SLOT_TYPES = new Set(['page', 'post', 'category', 'form', 'media']);
const seenSlots = new Set();
for (const slot of manifest.contentSlots ?? []) {
  assert.match(slot.key, /^[a-z][A-Za-z0-9]{0,63}$/);
  assert.ok(!seenSlots.has(slot.key), `duplicate contentSlot key: ${slot.key}`);
  seenSlots.add(slot.key);
  assert.ok(ALLOWED_SLOT_TYPES.has(slot.type), `unsupported contentSlot type: ${slot.type}`);
}

for (const color of ['primary', 'accent', 'background', 'foreground']) {
  assert.match(manifest.design[color], /^#[0-9a-f]{6}$/i);
}
for (const entry of manifest.env) {
  assert.match(entry.key, /^[A-Z][A-Z0-9_]{0,63}$/);
  assert.ok(!entry.key.startsWith('ESHOBE_') || entry.secret);
}
for (const [key, schema] of Object.entries(manifest.settings)) {
  assert.match(key, /^[a-z][A-Za-z0-9]{0,63}$/);
  if (schema.type === 'responsiveFontSize') {
    assert.equal(schema.unit, 'px');
    assert.equal(typeof schema.default?.desktop, 'number');
    assert.ok(schema.default.desktop >= schema.min && schema.default.desktop <= schema.max);
    for (const bp of ['tablet', 'mobile']) {
      if (schema.default[bp] !== undefined) {
        assert.equal(typeof schema.default[bp], 'number');
        assert.ok(schema.default[bp] >= schema.min && schema.default[bp] <= schema.max);
      }
    }
  } else {
    assert.equal(typeof schema.default, schema.type === 'text' || schema.type === 'select' ? 'string' : schema.type);
    if (schema.type === 'number') assert.ok(schema.default >= schema.min && schema.default <= schema.max);
  }
}

for (const file of ['server.js', 'app.js', 'money.js', ...((await readdir('src')).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`))]) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  assert.equal(result.status, 0, `${file}: ${result.stderr}`);
}

const clientSource = await readFile('src/cms.js', 'utf8');
assert.ok(clientSource.includes('Authorization: `Bearer ${this.config.apiKey}`'));
assert.ok(!clientSource.includes('headers: { Host:'));

const proxySource = await readFile('src/proxy.js', 'utf8');
assert.ok(!proxySource.includes('config.apiKey'));
assert.ok(proxySource.includes('transport.request'), 'visitor writes must use node:http/https to preserve Host');

const dockerfile = await readFile('Dockerfile', 'utf8');
const copyLine = dockerfile.split('\n').find((line) => line.includes(' app.js '));
assert.ok(copyLine, 'Dockerfile must copy the browser assets');
const { staticFilesList } = await import('../src/assets.js');
for (const file of staticFilesList) {
  const source = file === 'gsap.min.js' ? 'node_modules/gsap/dist/gsap.min.js' : file;
  assert.ok((await access(source).then(() => true, () => false)), `${file} is served but its source is missing`);
  if (file !== 'gsap.min.js') assert.ok(copyLine.includes(` ${file} `), `Dockerfile does not copy ${file}`);
}
const packageJson = JSON.parse(await readFile('package.json', 'utf8'));
assert.ok(packageJson.dependencies?.gsap, 'GSAP must be installed as a production dependency');
assert.ok(dockerfile.includes('npm ci --omit=dev'), 'Docker must install production dependencies before serving GSAP');

for (const type of ['store', 'business', 'portfolio']) assert.ok(blockSlugsForSiteType(type).length);
await access('public/fonts/LICENSE');
console.log('Manifest, contract, responsive typography schema, syntax, credential boundaries and Dockerfile asset checks passed.');
