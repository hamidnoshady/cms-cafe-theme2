import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { formatPrice, formatDate, themeCss, majorToMinor } from '@eshobe/site-runtime';
import { queryString } from '../src/cms.js';
import { ContentCache } from '../src/cache.js';
import { resolveSiteRoute, localeFor, safeUrl, normalizePath } from '../src/routing.js';
import { verifyRevalidation, verifyReceipt, receiptSignature, escapeHtml, jsonScript } from '../src/security.js';
import { cmsOwnedApi } from '../src/proxy.js';
import { productViewModel, availability } from '../src/products.js';
import { activeModifierGroups, isTableToken, menuGroupsFor, menuSort, menuState, needsCart } from '../src/menu.js';
import { typographyCss } from '../src/typography.js';
import { lexical, hasWhyParsehMarker } from '../src/lexical.js';
import { createApp } from '../server.js';
import { startMockCms, API_KEY, SITE_ID, REVALIDATE_SECRET, RECEIPT_SECRET, ORDER_ID, PRODUCT_ID, simple, variable, cafeItem, cafeSoldOut, rejectedCafeOrder, allBlocks } from './fixtures.mjs';

async function running(t, options = {}) {
  const cms = await startMockCms();
  const env = { ESHOBE_CMS_URL: cms.origin, ESHOBE_API_KEY: API_KEY, ESHOBE_SITE_ID: SITE_ID, ESHOBE_SITE_DOMAIN: 'shop.example', ESHOBE_PUBLIC_ORIGIN: 'https://shop.example', ESHOBE_REVALIDATE_SECRET: REVALIDATE_SECRET, ESHOBE_RECEIPT_SECRET: RECEIPT_SECRET, ...options };
  const app = createApp({ env });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { await new Promise((resolve) => app.server.close(resolve)); await cms.close(); });
  return { ...app, cms, base: `http://127.0.0.1:${app.server.address().port}` };
}

test('runtime formatting, minor units, Jalali dates and safe CSS tokens', () => {
  assert.equal(formatPrice(180000, 'IRT', 'fa'), '\u06f1\u06f8\u06f0\u066c\u06f0\u06f0\u06f0 تومان');
  assert.equal(formatPrice(18000, 'IRT', 'fa'), '\u06f1\u06f8\u066c\u06f0\u06f0\u06f0 تومان');
  assert.equal(formatPrice(1250, 'USD', 'en'), '12.50 $');
  assert.equal(majorToMinor(9.98, 'USD'), 998);
  assert.match(formatDate('2024-05-02T10:00:00Z', 'fa'), /اردیبهشت/);
  assert.match(themeCss({ primary: '#7ac143', background: 'red;}</style>' }), /--primary:#7ac143/);
  assert.ok(!themeCss({ background: 'red;}</style>' }).includes('</style>'));
});

test('responsive typography generates safe media-query px tokens and blocks CSS injection', () => {
  const schema = {
    pageTitleSize: {
      type: 'responsiveFontSize',
      unit: 'px',
      min: 14,
      max: 60,
      default: { desktop: 22, tablet: 20, mobile: 18 },
      locales: ['fa', 'en'],
    },
  };
  const css = typographyCss(schema, {
    pageTitleSize: {
      desktop: 28,
      tablet: 24,
      mobile: 20,
      locales: { fa: { desktop: 26, tablet: 22, mobile: 19 } },
    },
  });
  assert.match(css, /--fs-page-title:28px;/);
  assert.match(css, /@media \(max-width: 1023px\)\{:root\{--fs-page-title:24px;\}\}/);
  assert.match(css, /@media \(max-width: 767px\)\{:root\{--fs-page-title:20px;\}\}/);
  assert.match(css, /:root\[lang="fa"\]\{--fs-page-title:26px;\}/);
  // Malicious string values are ignored and fall back to numeric defaults
  const malicious = typographyCss(schema, { pageTitleSize: { desktop: '30px;body{display:none}' } });
  assert.ok(!malicious.includes('display:none'));
  assert.match(malicious, /--fs-page-title:22px;/);
});

test('route and locale guards, stable paths and unsafe URL rejection', () => {
  assert.deepEqual(resolveSiteRoute([]), { kind: 'page', slug: 'home' });
  assert.deepEqual(resolveSiteRoute(['en', 'posts', 'hello']), { kind: 'post', slug: 'hello' });
  assert.deepEqual(resolveSiteRoute(['products', 'pasta']), { kind: 'product', slug: 'pasta' });
  assert.equal(resolveSiteRoute(['checkout', ORDER_ID]).order, ORDER_ID);
  assert.equal(localeFor({ availableLocales: ['fa'], defaultLocale: 'fa' }, ['en']), null);
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('//evil.example'), null);
  assert.equal(safeUrl('/about'), '/about');
  assert.equal(normalizePath('/a/../products/pasta'), '/products/pasta');
  assert.throws(() => resolveSiteRoute(['%E0%A4%A']));
});

test('Payload query encoding preserves nested where and locale', () => {
  const query = queryString({ where: { slug: { equals: 'درباره-ما' } }, locale: 'fa', depth: 1 });
  const params = new URLSearchParams(query);
  assert.equal(params.get('where[slug][equals]'), 'درباره-ما');
  assert.equal(params.get('locale'), 'fa');
});

test('HMAC v1 signs raw body only and receipt uses a different secret', () => {
  const raw = Buffer.from('{"siteId":"a","paths":[]}');
  const signature = `sha256=${createHmac('sha256', REVALIDATE_SECRET).update(raw).digest('hex')}`;
  assert.equal(verifyRevalidation(REVALIDATE_SECRET, raw, signature), true);
  assert.equal(verifyRevalidation(REVALIDATE_SECRET, Buffer.from(' ' + raw), signature), false);
  assert.equal(verifyRevalidation(REVALIDATE_SECRET, raw, 'sha256=' + '0'.repeat(64)), false);
  const receipt = receiptSignature(RECEIPT_SECRET, SITE_ID, ORDER_ID);
  assert.equal(receipt.length, 22);
  assert.equal(verifyReceipt(RECEIPT_SECRET, SITE_ID, ORDER_ID, receipt), true);
  assert.equal(verifyReceipt(REVALIDATE_SECRET, SITE_ID, ORDER_ID, receipt), false);
  assert.equal(verifyReceipt(RECEIPT_SECRET, 'other-site', ORDER_ID, receipt), false);
});

test('XSS escaping includes JSON script termination and lexical markup', () => {
  assert.equal(escapeHtml('<script>"x"&\''), '&lt;script&gt;&quot;x&quot;&amp;&#39;');
  assert.ok(!jsonScript({ text: '</script><script>alert(1)</script>' }).includes('</script>'));
  const html = lexical({ root: { children: [{ type: 'paragraph', children: [{ type: 'text', text: '<img onerror=alert(1)>' }] }, { type: 'link', fields: { url: 'javascript:alert(1)' }, children: [{ type: 'text', text: 'bad link' }] }] } }, { site: {}, locale: 'fa' });
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('javascript:'));
  assert.ok(html.includes('&lt;img'));
});

test('cache deduplicates, expires and stale invalidation cannot refill', async () => {
  let calls = 0; const cache = new ContentCache(20);
  const load = async () => { calls++; await new Promise((r) => setTimeout(r, 5)); return calls; };
  assert.deepEqual(await Promise.all([cache.get('a', load), cache.get('a', load)]), [1, 1]);
  cache.invalidate(); assert.equal(await cache.get('a', load), 2);
  let finish; const pending = cache.get('b', () => new Promise((r) => { finish = r; }));
  cache.invalidate(); finish('old'); assert.equal(await pending, 'old'); assert.equal(cache.entries.has('b'), false);
});

test('café menu rules match the CMS: availability, order, retired add-ons and bounds', () => {
  assert.equal(menuState({ menuAvailability: 'sold_out', trackInventory: false }), 'sold_out');
  assert.equal(menuState({ menuAvailability: 'unavailable', inventory: 9, trackInventory: true }), 'unavailable');
  assert.equal(menuState({ menuAvailability: 'available', trackInventory: true, inventory: null }), 'unavailable');
  assert.equal(menuState({ menuAvailability: 'available', trackInventory: true, inventory: 0 }), 'sold_out');
  assert.equal(menuState({ menuAvailability: 'available', trackInventory: false }), 'available');
  assert.equal(menuState({}), 'available');

  assert.deepEqual(menuGroupsFor([cafeSoldOut, cafeItem]).map((p) => p.title), [cafeItem.title, cafeSoldOut.title]);
  assert.deepEqual(menuSort([{ menuOrder: 2, menuSourceId: 'b' }, { menuOrder: 1, menuSourceId: 'z' }, { menuOrder: 1, menuSourceId: 'a' }]).map((p) => p.menuSourceId), ['a', 'z', 'b']);

  const groups = activeModifierGroups(cafeItem);
  assert.equal(groups.length, 2);
  const toppings = groups.find((g) => g.sourceId === 'toppings');
  assert.deepEqual(toppings.options.map((o) => o.sourceId), ['tomato', 'pepper']);
  assert.equal(toppings.maxSelections, 2);
  assert.equal(toppings.minSelections, 0);
  const side = groups.find((g) => g.sourceId === 'side');
  assert.equal(side.minSelections, 1);
  assert.equal(side.maxSelections, 1);

  assert.equal(activeModifierGroups({ modifierGroups: [{ sourceId: 'x', label: 'X', maxSelections: 1, options: [{ sourceId: 'r', label: 'R', priceDelta: 1, active: false }] }] }).length, 0);
  assert.equal(needsCart(cafeItem), true);
  assert.equal(needsCart({ productType: 'simple' }), false);

  assert.equal(isTableToken('table-7-abc123'), true);
  assert.equal(isTableToken('short'), false);
  assert.equal(isTableToken('has space 12345'), false);
});

test('café view model prices add-ons, computes discount badge, mirrors sold-out', () => {
  const site = { store: { currency: 'IRT' }, media: { origin: 'https://shop.example' }, defaultLocale: 'fa' };
  const ready = productViewModel(cafeItem, site, 'fa', 0);
  assert.equal(ready.usesCart, true);
  assert.equal(ready.priceMinor, 40000);
  assert.equal(ready.state, 'available');
  assert.equal(ready.canBuy, true);
  assert.equal(ready.modifiers.length, 2);
  assert.equal(ready.modifiers[0].options[0].priceLabel, '+۲۰٬۰۰۰ تومان');

  const out = productViewModel(cafeSoldOut, site, 'fa', 1);
  assert.equal(out.state, 'sold_out');
  assert.equal(out.canBuy, false);
  assert.equal(out.stock, 0);
});

test('browser money formatting is byte-identical to @eshobe/site-runtime', async () => {
  const source = await readFile(new URL('../money.js', import.meta.url), 'utf8');
  const sandbox = { Intl };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox);
  const { formatPrice: browserPrice, formatDelta } = sandbox.eshobeMoney;
  for (const code of ['IRT', 'IRR', 'USD', 'EUR']) {
    for (const locale of ['fa', 'en']) {
      for (const minor of [0, 1, 998, 40000, 140000, 123456789]) {
        assert.equal(browserPrice(minor, code, locale), formatPrice(minor, code, locale), `${code} ${locale} ${minor}`);
      }
    }
  }
  assert.equal(formatDelta(20000, 'IRT', 'fa'), '+۲۰٬۰۰۰ تومان');
  assert.equal(formatDelta(-5000, 'IRT', 'fa'), '−۵٬۰۰۰ تومان');
  assert.equal(formatDelta(0, 'IRT', 'fa'), '');
});

test('Savory storefront renders POS order, pastel cards, sidebar, cart and table token', async (t) => {
  const { base, cms } = await running(t);
  cms.state.cafe = true;
  const html = await (await fetch(`${base}/?tableToken=table-7-abc123`)).text();
  assert.ok(html.indexOf(cafeItem.title) < html.indexOf(cafeSoldOut.title), 'POS menu order');
  assert.ok(html.includes('data-menu-count="2"'));
  assert.ok(html.includes('dish-card--pink'));
  assert.ok(html.includes('app-sidebar'));
  assert.ok(html.includes('stock-label'), 'sold-out chip');
  assert.ok(html.includes('id="cart-bar"'));
  const themeData = JSON.parse(html.match(/<script type="application\/json" id="theme-data">(.*?)<\/script>/s)[1]);
  assert.equal(themeData.cafe, true);
  assert.equal(themeData.tableToken, 'table-7-abc123');
  assert.equal(themeData.currency, 'IRT');
  assert.equal(themeData.products[0].modifiers.length, 2);
  // Forged table token is rejected rather than forwarded
  const forged = JSON.parse((await (await fetch(`${base}/?t=${encodeURIComponent('bad token!')}`)).text()).match(/<script type="application\/json" id="theme-data">(.*?)<\/script>/s)[1]);
  assert.equal(forged.tableToken, null);
});

test('a café cart reaches the CMS unchanged via node:http with visitor Host and no credentials', async (t) => {
  const { base, cms } = await running(t);
  const body = {
    items: [{ product: cafeItem.id, quantity: 2, modifiers: [{ groupId: 'side', optionIds: ['saffron'] }] }],
    name: 'میزبان', phone: '09123456789', company: '',
    checkoutRequestId: '9f2c1a4e77b04d0f8c31ab77e0d5',
    serviceMode: 'dine_in', tableToken: 'table-7-abc123',
    paymentChoice: 'counter', locale: 'fa',
  };
  const response = await fetch(`${base}/api/checkout`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: 'payload-token=private', authorization: 'Bearer visitor' }, body: JSON.stringify(body) });
  assert.equal(response.status, 200);
  const write = cms.state.checkouts.at(-1);
  assert.deepEqual(write.body, body);
  assert.equal(write.headers.authorization, undefined);
  assert.equal(write.headers.cookie, undefined);
  assert.equal(write.headers.host, new URL(base).host);
});

test('/menu serves the Savory menu board and preserves tableToken for QR scans', async (t) => {
  const { base } = await running(t);
  const response = await fetch(`${base}/menu?tableToken=table-7-abc123`);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(html.includes('data-menu-count='));
  const data = JSON.parse(html.match(/<script type="application\/json" id="theme-data">(.*?)<\/script>/s)[1]);
  assert.equal(data.tableToken, 'table-7-abc123');
  assert.equal((await fetch(`${base}/about`)).status, 200);
});

test('browser assets are versioned by content hash and all served files exist', async (t) => {
  const { asset, assetVersion, staticFilesList } = await import('../src/assets.js');
  assert.match(assetVersion, /^[0-9a-f]{10}$/);
  const { base } = await running(t);
  const html = await (await fetch(`${base}/`)).text();
  for (const file of staticFilesList) assert.ok(html.includes(`${asset(file)}`), `${file} must carry version`);
  assert.equal((await fetch(`${base}/app.js?v=${assetVersion}`)).status, 200);
  const gsap = await fetch(`${base}/gsap.min.js?v=${assetVersion}`);
  assert.equal(gsap.status, 200);
  assert.match(await gsap.text(), /GreenSock|version/);
});

test('CMS proxy allowlist keeps health/revalidation local and staff collections private', () => {
  assert.equal(cmsOwnedApi('/api/checkout', 'POST'), true);
  assert.equal(cmsOwnedApi('/api/media/file/photo.jpg', 'GET'), true);
  assert.equal(cmsOwnedApi('/api/products', 'GET'), true);
  for (const path of ['/api/health', '/api/revalidate', '/api/orders', '/api/users', '/api/api-keys', '/api/sites', '/api/customers', '/api/coupons', '/api/redirects']) assert.equal(cmsOwnedApi(path, 'GET'), false);
});

test('SSR Persian menu, all blocks, safe prices, canonical, redirects and 404s', async (t) => {
  const { base } = await running(t);
  const response = await fetch(`${base}/`); const html = await response.text();
  assert.equal(response.status, 200); assert.match(html, /lang="fa" dir="rtl"/);
  assert.ok(html.includes('\u06f1\u06f8\u06f0\u066c\u06f0\u06f0\u06f0 تومان'));
  assert.ok(html.includes('پاستا آزمایشی'));
  assert.ok(html.includes('منوی محبوب رستوران'));
  assert.ok(html.includes('rel="canonical" href="https://shop.example/"'));
  for (const block of allBlocks) assert.ok(html.includes(`data-block="${block.blockType}"`), block.blockType);
  assert.ok(!html.includes('unknownFutureBlock'));
  assert.ok(!html.includes(API_KEY));
  assert.ok(!html.includes(RECEIPT_SECRET));
  const redirect = await fetch(`${base}/old-menu?ref=card`, { redirect: 'manual' });
  assert.equal(redirect.status, 308); assert.equal(redirect.headers.get('location'), '/products/pasta?ref=card');
  assert.equal((await fetch(`${base}/de`)).status, 404);
  assert.equal((await fetch(`${base}/fa`, { redirect: 'manual' })).status, 308);
  assert.match(await (await fetch(`${base}/posts/salsa-story`)).text(), /اردیبهشت/);
  assert.match(await (await fetch(`${base}/search?q=سالسا`)).text(), /راز طعم سس سالسا/);
  assert.match(await (await fetch(`${base}/sitemap.xml`)).text(), /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});

test('signed receipt renders both payment & kitchen axes, rejection reason, and hides instructions on rejected order', async (t) => {
  const { base, cms } = await running(t);
  const signature = receiptSignature(RECEIPT_SECRET, SITE_ID, ORDER_ID);
  assert.equal((await fetch(`${base}/checkout/${ORDER_ID}?r=wrong`)).status, 404);
  const res1 = await fetch(`${base}/checkout/${ORDER_ID}?r=${signature}`);
  assert.equal(res1.status, 200);
  assert.equal(res1.headers.get('cache-control'), 'no-store');
  assert.equal(res1.headers.get('referrer-policy'), 'no-referrer');
  const html1 = await res1.text();
  for (const value of ['پاستا اول', 'پاستا دوم', 'خانواده', '۵۰۵٬۰۰۰ تومان', 'پرداخت کارت به کارت']) assert.ok(html1.includes(value), value);

  cms.state.orderDoc = rejectedCafeOrder;
  const html2 = await (await fetch(`${base}/checkout/${ORDER_ID}?r=${signature}`)).text();
  const start = html2.indexOf('<article class="receipt"');
  const receipt = html2.slice(start, html2.indexOf('</article>', start));
  assert.ok(receipt.includes('data-fulfilment="rejected"'));
  assert.ok(receipt.includes('میز ۸'));
  assert.ok(receipt.includes('data-rejection-reason'));
  assert.ok(receipt.includes('مواد اولیه تمام شد'));
  assert.ok(!receipt.includes('پرداخت کارت به کارت'));
});

test('checkout form never renders a visible company honeypot input', async (t) => {
  const { base } = await running(t);
  const html = await (await fetch(`${base}/`)).text();
  assert.ok(!html.includes('name="company"'), 'no company field in the checkout form');
});

test('strips "چرا پارسه" heading and all subsequent image-text blocks to the end of the page', async (t) => {
  for (const variant of ['چرا پارسه', 'چرا پارسه؟', 'چرا\u200cپارسه', 'چراپارسه', 'چرا رستوران پارسه؟', 'چرا کافه پارسه', 'چرا پارسۀ']) {
    assert.equal(hasWhyParsehMarker(variant), true, variant);
  }
  for (const safe of ['پیتزا پارسه', 'چراغ پارسه', 'ویژگی‌ها', 'منوی محبوب']) {
    assert.equal(hasWhyParsehMarker(safe), false, safe);
  }

  const { base, cms } = await running(t);

  // Case 1: "چرا پارسه" features block right after productGrid, followed by mediaBlock & testimonials
  cms.state.homeDoc = {
    id: 'home-id',
    title: 'خانه',
    slug: 'home',
    _status: 'published',
    layout: [
      { blockType: 'productGrid', populateBy: 'selection', products: [PRODUCT_ID, variable.id], showBuyButton: true, limit: 2 },
      { blockType: 'features', heading: 'چرا پارسه؟', items: [{ icon: simple.image, title: 'مواد اولیه تازه', description: 'تهیه روزانه' }] },
      { blockType: 'mediaBlock', media: simple.image, caption: 'عکس نوشته انتهای صفحه' },
      { blockType: 'testimonials', heading: 'نظرات', items: [{ quote: 'عالی بود', author: 'مهمان' }] },
    ],
  };
  const html1 = await (await fetch(`${base}/`)).text();
  assert.ok(html1.includes('پاستا آزمایشی'), 'menu dishes remain intact');
  assert.ok(!html1.includes('چرا پارسه'), '"چرا پارسه" heading itself is removed');
  assert.ok(!html1.includes('مواد اولیه تازه'), 'feature cards under "چرا پارسه" are removed');
  assert.ok(!html1.includes('عکس نوشته انتهای صفحه'), 'subsequent mediaBlock is removed');
  assert.ok(!html1.includes('عالی بود'), 'subsequent testimonials block is removed');
  assert.ok(!html1.includes('class="extra-blocks"'), 'no empty extra-blocks container left behind');

  // Case 2: Content before "چرا پارسه" stays, while "چرا پارسه" inside Lexical content + trailing columns & blocks are removed
  cms.state.homeDoc = {
    id: 'home-id',
    title: 'خانه',
    slug: 'home',
    _status: 'published',
    layout: [
      { blockType: 'productGrid', populateBy: 'selection', products: [PRODUCT_ID], showBuyButton: true, limit: 1 },
      {
        blockType: 'content',
        columns: [
          {
            size: 'full',
            richText: {
              root: {
                type: 'root',
                children: [
                  { type: 'paragraph', children: [{ type: 'text', text: 'خوش‌آمدگویی ابتدای بخش' }] },
                  { type: 'heading', tag: 'h2', children: [{ type: 'text', text: 'چرا پارسه' }] },
                  { type: 'paragraph', children: [{ type: 'text', text: 'توضیح بعد از چرا پارسه' }] },
                ],
              },
            },
          },
          {
            size: 'half',
            richText: { root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'text', text: 'ستون عکس نوشته بعدی' }] }] } },
          },
        ],
      },
      { blockType: 'mediaBlock', media: simple.image, caption: 'بنر پایانی حذف‌شده' },
    ],
  };
  const revalidateBody = JSON.stringify({ siteId: SITE_ID, paths: ['/'] });
  const revalidateSig = `sha256=${createHmac('sha256', REVALIDATE_SECRET).update(revalidateBody).digest('hex')}`;
  await fetch(`${base}/api/revalidate`, { method: 'POST', headers: { 'x-eshobe-signature': revalidateSig }, body: revalidateBody });

  const html2 = await (await fetch(`${base}/`)).text();
  assert.ok(html2.includes('خوش‌آمدگویی ابتدای بخش'), 'content before "چرا پارسه" is preserved');
  assert.ok(!html2.includes('چرا پارسه'), '"چرا پارسه" heading inside Lexical is removed');
  assert.ok(!html2.includes('توضیح بعد از چرا پارسه'), 'nodes after "چرا پارسه" are removed');
  assert.ok(!html2.includes('ستون عکس نوشته بعدی'), 'columns after "چرا پارسه" are removed');
  assert.ok(!html2.includes('بنر پایانی حذف‌شده'), 'blocks after "چرا پارسه" are removed');
});

test('explicit DEMO_MODE preview renders Savory dishes and blocks writes; unconfigured production refuses demo fallback', async () => {
  for (const env of [{ DEMO_MODE: 'true' }, {}]) {
    const app = createApp({ env }); await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${app.server.address().port}`;
    try {
      const html = await (await fetch(base)).text();
      if (env.DEMO_MODE) {
        assert.ok(html.includes('Design preview'));
        assert.ok(html.includes('Italian Cuisine'));
        assert.ok(html.includes('Sliced lamb chops'));
        assert.equal((await fetch(`${base}/api/checkout`, { method: 'POST', body: '{}' })).status, 403);
      } else {
        assert.ok(html.includes('CMS connection required'));
        assert.ok(!html.includes('Italian Cuisine'));
      }
    } finally { await new Promise((r) => app.server.close(r)); }
  }
});

test('ESHOBE_SHOWCASE=true enforces read-only showcase contract: noindex, banner, hidden checkout, 403 writes, working read proxy', async (t) => {
  const { base, cms } = await running(t, { ESHOBE_SHOWCASE: 'true', ESHOBE_SHOWCASE_DATASET: 'cafe-menu' });
  cms.state.cafe = true;

  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  const html = await res.text();
  assert.ok(html.includes('<meta name="robots" content="noindex,nofollow">'));
  assert.ok(html.includes('نسخه نمایشی'));
  assert.ok(!html.includes('id="cart-bar"'), 'cart bar hidden in showcase');
  assert.ok(!html.includes('data-action="cart"'), 'add-to-order buttons hidden in showcase');

  const robots = await (await fetch(`${base}/robots.txt`)).text();
  assert.match(robots, /Disallow:\s*\//);

  const checkoutRes = await fetch(`${base}/api/checkout`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(checkoutRes.status, 403);
  assert.equal(checkoutRes.headers.get('x-robots-tag'), 'noindex');

  const formRes = await fetch(`${base}/api/form-submissions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(formRes.status, 403);

  const readProxyRes = await fetch(`${base}/api/media/file/dish.png`);
  assert.equal(readProxyRes.status, 200);
  assert.equal(readProxyRes.headers.get('content-type'), 'image/png');
});

test('orderingEnabled=false runs menu-only digital menu mode with table QR preserved and writes blocked', async (t) => {
  const { base, cms } = await running(t);
  cms.state.cafe = true;
  cms.state.site.themeRuntime = {
    ...(cms.state.site.themeRuntime || {}),
    settings: { ...(cms.state.site.themeRuntime?.settings || {}), orderingEnabled: false },
  };

  const html = await (await fetch(`${base}/menu?tableToken=table-7-abc123`)).text();
  assert.ok(html.includes(cafeItem.title));
  assert.ok(html.includes('stock-label'), 'sold-out badges remain visible in menu-only mode');
  assert.ok(!html.includes('data-action="cart"'), 'buy buttons omitted in menu-only mode');
  assert.ok(!html.includes('id="cart-bar"'), 'cart bar omitted in menu-only mode');
  const themeData = JSON.parse(html.match(/<script type="application\/json" id="theme-data">(.*?)<\/script>/s)[1]);
  assert.equal(themeData.orderingEnabled, false);
  assert.equal(themeData.tableToken, 'table-7-abc123');

  const writeRes = await fetch(`${base}/api/checkout`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(writeRes.status, 403);
});

test('end-user sidebar renders POS categories and contains zero backend/admin navigation items', async (t) => {
  const { base, cms } = await running(t);
  cms.state.cafe = true;
  const html = await (await fetch(`${base}/`)).text();
  assert.ok(html.includes('sidebar-cats'), 'renders POS categories section');
  assert.ok(html.includes('data-category-filter='), 'renders clickable category filters');
  for (const forbidden of ['پیک‌ها', 'صورتحساب', 'تاریخچه سفارش', 'اعلان‌ها', 'تنظیمات', 'Drivers', 'Order History', 'Setting']) {
    assert.ok(!html.includes(forbidden), `must not render backend/admin nav label: ${forbidden}`);
  }
});

test('GET /api/checkout/callback and /api/payments/methods preserve visitor Host, X-Forwarded-Proto, and no-store without leaking credentials', async (t) => {
  const { base, cms } = await running(t);
  const expectedHost = new URL(base).host;

  const cb = await fetch(`${base}/api/checkout/callback?order=${ORDER_ID}&Status=OK`, {
    redirect: 'manual',
    headers: { 'x-forwarded-proto': 'https', cookie: 'session=secret', authorization: 'Bearer visitor' },
  });
  assert.equal(cb.status, 302);
  assert.equal(cb.headers.get('cache-control'), 'no-store');
  assert.match(cb.headers.get('location') || '', new RegExp(`^/checkout/${ORDER_ID}\\?r=`));
  const cbReq = cms.state.requests.find((r) => r.path.startsWith('/api/checkout/callback'));
  assert.equal(cbReq.host, expectedHost, 'Host header preserved on GET payment callback');
  assert.equal(cbReq.headers['x-forwarded-proto'], 'https', 'X-Forwarded-Proto preserved behind reverse proxy');
  assert.equal(cbReq.headers.authorization, undefined);
  assert.equal(cbReq.headers.cookie, undefined);

  const pm = await fetch(`${base}/api/payments/methods`, { headers: { 'x-forwarded-proto': 'https' } });
  assert.equal(pm.status, 200);
  assert.equal(pm.headers.get('cache-control'), 'no-store');
  const pmReq = cms.state.requests.find((r) => r.path === '/api/payments/methods');
  assert.equal(pmReq.host, expectedHost, 'Host header preserved on GET /api/payments/methods');
  assert.equal(cmsOwnedApi('/api/checkout/receipt', 'GET'), true);
});

test('required modifier group with all options retired marks item unavailable per cafe-menu.md §2.4', () => {
  const brokenRequired = {
    ...cafeItem,
    modifierGroups: [
      {
        sourceId: 'size',
        label: 'اندازه',
        minSelections: 1,
        maxSelections: 1,
        active: true,
        options: [{ sourceId: 'retired-only', label: 'قدیمی', priceDelta: 0, active: false }],
      },
    ],
  };
  assert.equal(activeModifierGroups(brokenRequired).length, 0);
  assert.equal(menuState(brokenRequired), 'unavailable');
  const vm = productViewModel(brokenRequired, { store: { currency: 'IRT' }, media: { origin: 'https://shop.example' }, defaultLocale: 'fa' }, 'fa', 0);
  assert.equal(vm.canBuy, false);
  assert.equal(vm.state, 'unavailable');
});

test('counter-payment café receipt shows counter method, modifiers, live refresh link, suppresses bank instructions, and never renders tableToken', async (t) => {
  const { base, cms } = await running(t);
  const signature = receiptSignature(RECEIPT_SECRET, SITE_ID, ORDER_ID);
  cms.state.orderDoc = {
    ...rejectedCafeOrder,
    payment: { provider: 'counter' },
    items: [
      {
        productTitle: 'لاته کارامل',
        quantity: 1,
        unitPrice: 165000,
        total: 165000,
        modifiers: [{ groupLabel: 'شیر', options: [{ label: 'شیر جو دوسر' }] }],
      },
    ],
    cafe: {
      fulfillment: 'preparing',
      serviceMode: 'dine_in',
      tableLabel: 'میز ۳',
      tableToken: 'SECRET-QR-TOKEN-NEVER-RENDER',
      paymentChoice: 'counter',
    },
  };
  const html = await (await fetch(`${base}/checkout/${ORDER_ID}?r=${signature}`)).text();
  assert.ok(html.includes('در حال پخت'), 'shows preparing fulfilment state');
  assert.ok(html.includes('پرداخت در صندوق'), 'shows pay-at-counter method');
  assert.ok(html.includes('شیر جو دوسر'), 'shows chosen modifiers on receipt');
  assert.ok(html.includes('میز ۳'), 'shows staff tableLabel');
  assert.ok(html.includes('receipt__refresh'), 'shows live status refresh button for active fulfilment');
  assert.ok(!html.includes('پرداخت کارت به کارت'), 'suppresses bank-transfer instructions for counter payment');
  assert.ok(!html.includes('SECRET-QR-TOKEN-NEVER-RENDER'), 'never renders tableToken on receipt');
});

test('tableToken is preserved across language switches on /menu', async (t) => {
  const { base, cms } = await running(t);
  cms.state.cafe = true;
  const html = await (await fetch(`${base}/menu?tableToken=table-7-abc123`)).text();
  assert.ok(html.includes('href="/en/menu?tableToken=table-7-abc123"'), 'language switcher preserves tableToken on /menu');
});

test('showcase mode forwards dataset revision, disables CMS forms, returns 404 on /checkout without receipt secret, and keeps demo badge on error pages', async (t) => {
  const { base, cms } = await running(t, {
    ESHOBE_SHOWCASE: 'true',
    ESHOBE_SHOWCASE_DATASET: 'cafe-menu',
    ESHOBE_RECEIPT_SECRET: '',
  });
  cms.state.datasetRevision = 'cafe-menu@v2-rev1';

  const homeRes = await fetch(`${base}/`);
  assert.equal(homeRes.status, 200);
  assert.equal(homeRes.headers.get('x-eshobe-dataset-revision'), 'cafe-menu@v2-rev1');
  const homeHtml = await homeRes.text();
  assert.match(homeHtml, /class="cms-form"[\s\S]*?<button class="cms-button" type="submit" disabled>/, 'formBlock submit disabled in showcase');

  const receiptRes = await fetch(`${base}/checkout/${ORDER_ID}?r=anything`);
  assert.equal(receiptRes.status, 404, 'showcase returns 404 instead of 503 when ESHOBE_RECEIPT_SECRET is unset');
  assert.equal(receiptRes.headers.get('x-robots-tag'), 'noindex');
  const receiptHtml = await receiptRes.text();
  assert.ok(receiptHtml.includes('نسخه نمایشی'), 'error page still shows showcase demo badge');

  const cbRes = await fetch(`${base}/api/checkout/callback?order=${ORDER_ID}`);
  assert.equal(cbRes.status, 403, 'showcase blocks payment callback endpoint');
});


