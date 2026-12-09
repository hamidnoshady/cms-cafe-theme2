import assert from 'node:assert/strict';
import { readConfig, configurationError } from '../src/config.js';
import { CmsClient } from '../src/cms.js';

const config = readConfig();
const err = configurationError(config);
if (err) {
  console.error(`Cannot verify live CMS: ${err}`);
  process.exit(1);
}

const client = new CmsClient(config);
const site = await client.getSite();
assert.equal(site.contractVersion, 1, 'contractVersion must be 1');
console.log(JSON.stringify({
  ok: true,
  siteId: site.id,
  type: site.type,
  currency: site.store?.currency,
  locales: site.availableLocales,
  hasProductGrid: site.blocks?.includes('productGrid'),
}, null, 2));
