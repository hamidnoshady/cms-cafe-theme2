import assert from 'node:assert/strict';
import { readConfig, configurationError } from '../src/config.js';
import { CmsClient } from '../src/cms.js';
import { activeModifierGroups, menuState } from '../src/menu.js';

const config = readConfig();
const err = configurationError(config);
if (err) {
  console.error(`Cannot verify live CMS: ${err}`);
  process.exit(1);
}

const client = new CmsClient(config);
const site = await client.getSite();
assert.equal(site.contractVersion, 1, 'contractVersion must be 1');

const warnings = [];
if (site.type !== 'store') warnings.push(`site.type is "${site.type}" — café menus require "store" so productGrid is available.`);
if (!site.blocks?.includes('productGrid')) warnings.push('site.blocks does not include "productGrid".');

const locale = site.defaultLocale || 'fa';
const home = await client.getHomePage(site, locale);
const grid = (home?.layout ?? []).find((b) => b.blockType === 'productGrid');
if (!home) warnings.push('No published home page found for home slot binding.');
else if (!grid) warnings.push('Bound home page has no productGrid block; the menu will render empty.');
else if (grid.mode !== 'cafe') warnings.push(`home productGrid.mode is "${grid.mode || 'catalog'}" (expected "cafe" for POS café ordering).`);

const { docs: products } = await client.list('products', { locale, limit: 100, depth: 1 });
if (grid?.limit && products.length > grid.limit) {
  warnings.push(`productGrid.limit (${grid.limit}) is smaller than published product count (${products.length}); raise limit up to 100.`);
}
const orderingEnabled = !config.showcase && site.themeRuntime?.settings?.orderingEnabled !== false;
if (orderingEnabled && !config.receiptSecret) {
  warnings.push('ESHOBE_RECEIPT_SECRET is unset; signed order receipt pages will return 503 until configured in Site Theme Settings.');
}

const summary = {
  ok: warnings.length === 0,
  siteId: site.id,
  domain: site.domain,
  status: site.status,
  type: site.type,
  currency: site.store?.currency,
  locales: site.availableLocales,
  hasProductGrid: Boolean(site.blocks?.includes('productGrid')),
  homeBound: Boolean(site.themeRuntime?.bindings?.home?.id),
  homeGridMode: grid?.mode ?? null,
  homeGridLimit: grid?.limit ?? null,
  orderingEnabled,
  receiptSecretConfigured: Boolean(config.receiptSecret),
  publishedProducts: products.length,
  posProducts: products.filter((p) => Boolean(p.menuSourceSystem)).length,
  availableProducts: products.filter((p) => menuState(p) === 'available').length,
  soldOutProducts: products.filter((p) => menuState(p) === 'sold_out').length,
  productsWithModifiers: products.filter((p) => activeModifierGroups(p).length > 0).length,
  paymentMethods: (site.paymentMethods || []).map((m) => m.id),
  warnings,
};

console.log(JSON.stringify(summary, null, 2));
if (warnings.length) process.exitCode = 1;
