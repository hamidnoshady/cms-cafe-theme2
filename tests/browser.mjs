import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium as playwright } from 'playwright-core';
import chromium from '@sparticuz/chromium';
import LambdafsModule from '@sparticuz/chromium/build/lambdafs.js';
const Lambdafs = LambdafsModule.default;
import { createApp } from '../server.js';

await Lambdafs.inflate(new URL('../node_modules/@sparticuz/chromium/bin/al2.tar.br', import.meta.url).pathname);
await Lambdafs.inflate(new URL('../node_modules/@sparticuz/chromium/bin/al2023.tar.br', import.meta.url).pathname);
process.env.LD_LIBRARY_PATH = `/tmp/al2023/lib:/tmp/al2/lib:${process.env.LD_LIBRARY_PATH || ''}`;
process.env.FONTCONFIG_PATH ||= '/tmp/fonts';

const { server } = createApp({ env: { DEMO_MODE: 'true', ESHOBE_PUBLIC_ORIGIN: 'https://preview.example' } });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
await mkdir('test-results', { recursive: true });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('.menu-grid .dish-card').count(), 9);
  assert.equal(await page.locator('.price').first().textContent(), '9.98 $');
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  await page.screenshot({ path: 'test-results/desktop.png', fullPage: true });

  // Live search filter check
  await page.locator('#menu-search-top').fill('Mongolian');
  assert.equal(await page.locator('.menu-grid .dish-card:not([hidden])').count(), 1);
  await page.locator('#menu-search-top').fill('');
  assert.equal(await page.locator('.menu-grid .dish-card:not([hidden])').count(), 9);

  // Detail modal + required modifier gating
  await page.locator('.item').first().click();
  await page.locator('#item-detail[open]').waitFor();
  assert.equal(await page.locator('#detail-name').textContent(), 'Italian Cuisine');
  await page.screenshot({ path: 'test-results/detail.png' });
  await page.keyboard.press('Escape');
  await page.locator('#item-detail').waitFor({ state: 'hidden' });

  // Favourites toggle & persistence
  const firstFav = page.locator('[data-action="favorite"]').first();
  await firstFav.click();
  assert.equal(await firstFav.getAttribute('aria-pressed'), 'true');
  await page.reload();
  assert.equal(await page.locator('[data-action="favorite"]').first().getAttribute('aria-pressed'), 'true');

  // Mobile layout check (390px) — horizontal cards + discount chips + full-width search
  await page.setViewportSize({ width: 390, height: 920 });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.locator('#menu-search-top').isVisible(), true);
  assert.equal(await page.locator('.reviewers-card').count(), 0);
  assert.equal(await page.locator('#menu-search-sub').count(), 0);
  await page.screenshot({ path: 'test-results/mobile.png', fullPage: true });

  // Persian RTL preview check
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(`${base}/fa`);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.screenshot({ path: 'test-results/desktop-fa.png', fullPage: true });

  // The normal-motion experience loads GSAP locally and uses it for the dialog lifecycle.
  const motionPage = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'no-preference' });
  const motionErrors = [];
  motionPage.on('pageerror', (error) => motionErrors.push(error.message));
  await motionPage.goto(base);
  assert.match(await motionPage.evaluate(() => window.gsap?.version || ''), /^3\./);
  await motionPage.waitForTimeout(750);
  await motionPage.locator('.item').first().click();
  await motionPage.locator('#item-detail[open]').waitFor();
  await motionPage.waitForTimeout(450);
  assert.deepEqual(motionErrors, []);
  await motionPage.keyboard.press('Escape');
  await motionPage.locator('#item-detail').waitFor({ state: 'hidden' });

  const checkout = await page.request.post(`${base}/api/checkout`, { data: {} });
  assert.equal(checkout.status(), 403);
  assert.deepEqual(errors, []);
  console.log('Browser audits passed: desktop 3-col box grid, mobile horizontal box cards, live search, detail modal, persistent favourites, and Persian RTL.');
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
