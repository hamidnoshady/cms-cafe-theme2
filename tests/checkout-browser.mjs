import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { chromium as playwright } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import LambdafsModule from '@sparticuz/chromium/build/lambdafs.js';
import { createApp } from '../server.js';
import { startMockCms, API_KEY, SITE_ID, RECEIPT_SECRET, REVALIDATE_SECRET, variable, cafeItem } from './fixtures.mjs';

await LambdafsModule.default.inflate(new URL('../node_modules/@sparticuz/chromium/bin/al2.tar.br', import.meta.url).pathname);
await LambdafsModule.default.inflate(new URL('../node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
process.env.LD_LIBRARY_PATH = `/tmp/al2023/lib:/tmp/al2/lib:${process.env.LD_LIBRARY_PATH || ''}`;
process.env.FONTCONFIG_PATH ||= '/tmp/fonts';

const cms = await startMockCms();
const { server } = createApp({
  env: {
    ESHOBE_CMS_URL: cms.origin,
    ESHOBE_API_KEY: API_KEY,
    ESHOBE_SITE_ID: SITE_ID,
    ESHOBE_SITE_DOMAIN: 'shop.example',
    ESHOBE_PUBLIC_ORIGIN: 'https://shop.example',
    ESHOBE_RECEIPT_SECRET: RECEIPT_SECRET,
    ESHOBE_REVALIDATE_SECRET: REVALIDATE_SECRET,
  },
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`${base}/products/variable-pizza`);
  await page.locator('#product-page-variation').selectOption('large-stable');
  assert.match(await page.locator('.product-page__price').textContent(), /۲۳۰٬۰۰/);
  await page.locator('[data-buy-index="0"]').click();
  assert.equal(await page.locator('#checkout-variation').inputValue(), 'large-stable');
  await page.locator('#checkout-form [name="name"]').fill('علی رضایی');
  await page.locator('#checkout-form [name="phone"]').fill('۰۹۱۲۱۲۳۴۵۶۷');
  await page.locator('#checkout-form [name="quantity"]').fill('2');
  await page.locator('#checkout-form [name="couponCode"]').fill('WELCOME');
  await page.locator('#checkout-form [name="note"]').fill('لطفاً داغ ارسال شود');
  await page.locator('.checkout__submit').click();
  await page.waitForURL(/\/checkout\//);

  assert.equal(cms.state.checkouts.length, 1);
  const request = cms.state.checkouts[0];
  assert.equal(request.body.product, variable.id);
  assert.equal(request.body.variation, 'large-stable');
  assert.equal(request.body.quantity, 2);
  assert.equal(request.body.name, 'علی رضایی');
  assert.equal(request.body.gateway, 'test-psp');
  assert.equal(request.body.price, undefined);
  assert.equal(request.body.total, undefined);
  assert.equal(request.headers.authorization, undefined);
  assert.equal(request.headers.cookie, undefined);
  assert.ok((await page.locator('.receipt').textContent()).includes('۵۰۵٬۰۰۰ تومان'));

  // Café POS flow: table QR -> required modifier gates CTA -> cart checkout -> dine_in + counter
  cms.state.cafe = true;
  const before = cms.state.checkouts.length;
  const notice = JSON.stringify({ siteId: SITE_ID, paths: ['/'] });
  const noticeSignature = `sha256=${createHmac('sha256', REVALIDATE_SECRET).update(notice).digest('hex')}`;
  assert.equal((await page.request.post(`${base}/api/revalidate`, { data: notice, headers: { 'x-eshobe-signature': noticeSignature } })).status(), 200);

  await page.goto(`${base}/menu?tableToken=table-7-abc123`);
  await page.locator('.item[data-index="0"]').click();
  await page.locator('#detail-modifiers:not([hidden])').waitFor();
  assert.equal(await page.locator('.detail__cta').isDisabled(), true, 'required modifier blocks CTA');
  await page.locator('input[name="modifier-side"][value="saffron"]').check();
  assert.equal(await page.locator('.detail__cta').isEnabled(), true);
  await page.locator('.detail__cta').click();
  await page.locator('#checkout-dialog[open]').waitFor();
  assert.equal(await page.locator('.cart-line').count(), 1);
  assert.equal(await page.locator('input[name="serviceMode"][value="dine_in"]').isChecked(), true);
  await page.locator('#checkout-form [name="name"]').fill('میزبان آزمون');
  await page.locator('#checkout-form [name="phone"]').fill('09121234567');
  await page.locator('.checkout__submit').click();
  await page.waitForURL(/\/checkout\//);

  assert.equal(cms.state.checkouts.length, before + 1);
  const cartRequest = cms.state.checkouts.at(-1);
  assert.deepEqual(cartRequest.body.items, [{ product: cafeItem.id, quantity: 1, modifiers: [{ groupId: 'side', optionIds: ['saffron'] }] }]);
  assert.equal(cartRequest.body.serviceMode, 'dine_in');
  assert.equal(cartRequest.body.tableToken, 'table-7-abc123');
  assert.equal(cartRequest.body.paymentChoice, 'counter');
  assert.match(String(cartRequest.body.checkoutRequestId), /^[A-Za-z0-9._:-]{8,128}$/);
  assert.equal(cartRequest.body.product, undefined);
  assert.deepEqual(errors, []);
  console.log('Connected browser checkout checks passed: single-product variation checkout, POS table-QR cart checkout, add-on gating, and two-axis receipt.');
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await cms.close();
}
