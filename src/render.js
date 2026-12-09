import { readFile } from 'node:fs/promises';
import { themeCss, dirFor, formatNumber, formatDate } from '@eshobe/site-runtime';
import { escapeHtml as e, jsonScript } from './security.js';
import { imageHtml, mediaUrl } from './media.js';
import { lexical, plainText, hasWhyParsehMarker, truncateLexicalAtMarker } from './lexical.js';
import { productViewModel } from './products.js';
import { documentPath, pathFor, publicOrigin } from './routing.js';
import { renderBlockWithCut } from './blocks.js';
import { renderReceipt } from './receipt.js';
import { asset } from './assets.js';
import { savoryHexLogoHtml, navigationView } from './navigation.js';
import { typographyCss } from './typography.js';
import { menuGroupsFor } from './menu.js';

const template = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(await readFile(new URL('../eshobe.theme.json', import.meta.url), 'utf8'));

const HEART_OUTLINE = '<svg class="dish-fav__icon dish-fav__icon--outline" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.4s-7.4-4.55-7.4-10.2A4.35 4.35 0 0 1 8.95 5.85c1.38 0 2.52.66 3.05 1.68.53-1.02 1.67-1.68 3.05-1.68a4.35 4.35 0 0 1 4.35 4.35c0 5.65-7.4 10.2-7.4 10.2Z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"/></svg>';
const HEART_SOLID = '<svg class="dish-fav__icon dish-fav__icon--solid" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.4s-7.4-4.55-7.4-10.2A4.35 4.35 0 0 1 8.95 5.85c1.38 0 2.52.66 3.05 1.68.53-1.02 1.67-1.68 3.05-1.68a4.35 4.35 0 0 1 4.35 4.35c0 5.65-7.4 10.2-7.4 10.2Z" fill="currentColor"/></svg>';
const SEARCH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m16 16 4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const CART_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="9" cy="19.5" r="1.4" fill="currentColor"/><circle cx="17" cy="19.5" r="1.4" fill="currentColor"/><path d="M3.5 5h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h7.6a1.5 1.5 0 0 0 1.45-1.1l1.65-6.8H6.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const MENU_BARS_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 7.5h14M5 12h14M5 16.5h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const FILTER_LINES_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.5 7.5h15M7.5 12h9M10 16.5h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const GRID_DOTS_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="5" width="5.5" height="5.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="13.5" y="5" width="5.5" height="5.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="5" y="13.5" width="5.5" height="5.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="13.5" y="13.5" width="5.5" height="5.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
const ARROW_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const YUM_EMOJI_SVG = '<svg class="menu-heading__emoji-svg" viewBox="0 0 28 28" width="24" height="24" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="12" fill="#FFCA28"/><circle cx="14" cy="14" r="12" fill="url(#yumG)"/><defs><radialGradient id="yumG" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(10 8) rotate(55) scale(19)"><stop stop-color="#FFE566"/><stop offset="1" stop-color="#FFB02E"/></radialGradient></defs><path d="M8.6 11.7c.7-1.2 2.1-1.2 2.8 0M16.6 11.7c.7-1.2 2.1-1.2 2.8 0" stroke="#5D3400" stroke-width="1.8" stroke-linecap="round"/><path d="M8.7 15.8c1.5 2.9 4.2 4 7 3.6 1.8-.3 3.4-1.2 4.3-3" stroke="#5D3400" stroke-width="1.8" stroke-linecap="round"/><path d="M16.1 18.5c.5 2.3 2.7 3.3 4.3 2.2 1.3-.9 1.4-2.9 0-4.1-1.1 1-2.6 1.6-4.3 1.9Z" fill="#FF4F64"/></svg>';

export function settingsFor(site) {
  const result = {};
  for (const [key, schema] of Object.entries(manifest.settings)) {
    result[key] = site.themeRuntime?.settings?.[key] ?? schema.default;
  }
  return result;
}

export function dishFallbackHtml(artwork = 'noodles') {
  return `<div class="dish-fallback dish-fallback--${e(artwork)}" aria-hidden="true">
    <svg viewBox="0 0 120 120" focusable="false">
      <circle cx="60" cy="60" r="54" fill="#ffffff" stroke="#e5ebe3" stroke-width="3"/>
      <circle cx="60" cy="60" r="42" fill="#f8faf6"/>
      <circle cx="48" cy="52" r="11" fill="#f59e0b" opacity="0.85"/>
      <circle cx="70" cy="56" r="13" fill="#ef4444" opacity="0.8"/>
      <circle cx="58" cy="72" r="10" fill="#7ac143" opacity="0.9"/>
      <path d="M40 62c8-10 32-10 40 0" fill="none" stroke="#92400e" stroke-width="3.5" stroke-linecap="round"/>
    </svg>
  </div>`;
}

export function dishPlateHtml(p, site, { eager = false, className = 'dish-plate__img' } = {}) {
  if (p.image) {
    if (p.image.startsWith('/public/dishes/')) {
      return `<img src="${e(p.image)}" alt="${e(p.title)}" class="${e(className)}" width="170" height="170" loading="${eager ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer">`;
    }
    return imageHtml({ url: p.image, alt: p.title }, site, p.title, { className, eager });
  }
  return dishFallbackHtml(p.artwork);
}

export function shell(ctx, content, { title, description = '', bodyClass = '', noindex = false, canonical, doc, jsonLd } = {}) {
  const { site, locale, config, requestOrigin } = ctx;
  const origin = publicOrigin(config, site, requestOrigin);
  const name = site.branding?.displayName || site.name;
  const pageTitle = title ? `${title} — ${name}` : name;
  const url = canonical ?? `${origin}${ctx.path === '/' ? '' : ctx.path}`;
  const og = mediaUrl(doc?.meta?.image || site.branding?.socialImage || site.branding?.defaultOgImage, site, 'og');
  const favicon = mediaUrl(site.branding?.favicon, site, 'thumbnail');
  const alternates = (ctx.alternates ?? []).map((a) => `<link rel="alternate" hreflang="${e(a.locale)}" href="${e(origin + a.path)}">`).join('');
  const typoCss = typographyCss(manifest.settings, site.themeRuntime?.settings);
  const noindexEffective = Boolean(noindex || ctx.showcase);
  const head = `<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="${e(/^#[0-9a-f]{3,6}$/i.test(site.theme?.background || '') ? site.theme.background : '#f7f5fb')}">
    <title>${e(pageTitle)}</title><meta name="description" content="${e(description)}">
    ${noindexEffective ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${e(url)}">${alternates}`}
    <meta property="og:title" content="${e(pageTitle)}"><meta property="og:description" content="${e(description)}"><meta property="og:type" content="website"><meta property="og:url" content="${e(url)}">
    ${og && !noindexEffective ? `<meta property="og:image" content="${e(new URL(og, origin).href)}"><meta name="twitter:card" content="summary_large_image">` : ''}
    ${favicon ? `<link rel="icon" href="${e(favicon)}">` : ''}
    <link rel="preload" href="/public/fonts/vazirmatn-${locale === 'fa' ? 'arabic' : 'latin'}-400-normal.woff" as="font" type="font/woff" crossorigin>
    <link rel="stylesheet" href="${asset('style.css')}"><link rel="stylesheet" href="${asset('cms.css')}">
    <style>${themeCss(site.theme)}${typoCss ? `\n${typoCss}` : ''}</style><script src="${asset('money.js')}"></script><script src="${asset('gsap.min.js')}" defer></script><script src="${asset('app.js')}" defer></script>
    ${jsonLd ? `<script type="application/ld+json">${jsonScript(jsonLd)}</script>` : ''}`;
  return template.replace('{{HEAD}}', head).replace('{{LANG}}', e(locale)).replace('{{DIR}}', dirFor(locale)).replace('{{BODY_CLASS}}', e(bodyClass)).replace('{{CONTENT}}', content);
}

function brandLogoHtml(site, brandName) {
  const logo = site.branding?.homeLogo || site.branding?.primaryLogo || site.branding?.logo;
  const img = logo ? imageHtml(logo, site, brandName, { className: 'brand-logo__img', eager: true, size: 'thumbnail' }) : '';
  if (img) return `<span class="brand-logo__custom">${img}</span><span class="brand-logo__text">${e(brandName)}</span>`;
  return `${savoryHexLogoHtml()}<span class="brand-logo__text">${e(brandName)}</span>`;
}

function sidebarHtml(ctx, categories = []) {
  const { site, locale, settings } = ctx;
  if (!settings.showNavigation) return '';
  const brandName = site.branding?.displayName || site.name || 'Savory';
  const homeUrl = pathFor(site, locale, '/');
  const navList = navigationView(ctx, ctx.headerNavItems || [], categories);

  return `<aside class="app-sidebar" id="app-sidebar" aria-label="${e(ctx.t.menuLabel)}">
    <div class="app-sidebar__head">
      <a class="brand-logo" href="${e(homeUrl)}">${brandLogoHtml(site, brandName)}</a>
      <button type="button" class="ui-button ui-button--ghost icon-circle app-sidebar__close" data-action="close-drawer" aria-label="${e(ctx.t.close)}">×</button>
    </div>
    <nav class="sidebar-nav" aria-label="${e(ctx.t.menuLabel)}">${navList}</nav>
  </aside>
  <div class="sidebar-backdrop" id="sidebar-backdrop" hidden data-action="close-drawer"></div>`;
}

function mobileTopbarHtml(ctx) {
  const { site, locale, t, settings } = ctx;
  const brandName = site.branding?.displayName || site.name || 'Savory';
  const homeUrl = pathFor(site, locale, '/');
  const orderingEnabled = ctx.orderingEnabled !== false;
  const cartBtn = orderingEnabled && ctx.cafe
    ? `<button type="button" class="ui-button ui-button--outline icon-circle mobile-topbar__cart" id="mobile-cart-btn" data-action="open-cart" aria-label="${e(t.viewOrder)}" hidden>${CART_ICON}<span class="mobile-cart-badge" id="mobile-cart-count">0</span></button>`
    : '';
  const drawerBtn = settings?.showNavigation !== false
    ? `<button type="button" class="ui-button ui-button--outline icon-circle" data-action="open-drawer" aria-label="${e(t.openMenuLabel)}" aria-controls="app-sidebar" aria-expanded="false">${MENU_BARS_ICON}</button>`
    : '';
  return `<header class="mobile-topbar">
    <a class="mobile-topbar__brand" href="${e(homeUrl)}" aria-label="${e(brandName)}">${brandLogoHtml(site, brandName)}</a>
    <div class="mobile-topbar__actions">
      <button type="button" class="ui-button ui-button--outline icon-circle" data-action="focus-search" aria-label="${e(t.search)}">${SEARCH_ICON}</button>
      ${cartBtn}
      ${drawerBtn}
    </div>
  </header>`;
}

export function renderCard(p, index, ctx, showBuyButton = true) {
  const { t, settings } = ctx;
  const addSolid = p.featuredAdd || index === 0 || index === 4;
  const favDefault = p.defaultFav;
  const plate = `<div class="dish-plate">${dishPlateHtml(p, ctx.site, { eager: index < 3 })}</div>`;
  const discountChip = p.discountBadge
    ? `<span class="dish-badge dish-badge--${e(p.tone)}">${e(p.discountBadge)}</span>`
    : `<span class="dish-badge dish-badge--empty" aria-hidden="true"></span>`;
  const addVariant = addSolid ? 'ui-button--primary dish-add--solid' : 'ui-button--outline';
  const favBtn = settings.showFavorites
    ? `<button class="ui-button ui-button--ghost dish-fav${favDefault ? ' is-on' : ''}" type="button" data-action="favorite" data-index="${index}" data-default-fav="${favDefault ? '1' : '0'}" aria-pressed="${favDefault ? 'true' : 'false'}" aria-label="${e(`${favDefault ? t.removeFavorite : t.favorite}: ${p.title}`)}">${HEART_OUTLINE}${HEART_SOLID}</button>`
    : '';

  let ctaMarkup = '';
  if (p.stock === 0 || p.state === 'sold_out' || p.state === 'unavailable') {
    ctaMarkup = `<span class="stock-label">${e(t.soldOut)}</span>`;
  } else if (p.externalUrl) {
    ctaMarkup = `<a class="ui-button ${addVariant} dish-add" href="${e(p.externalUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${e(p.buttonText || t.external)}"><span class="dish-add__plus">+</span><span class="dish-add__text">${e(p.buttonText || t.addBtn)}</span></a>`;
  } else if (p.canBuy && showBuyButton) {
    ctaMarkup = `<button class="ui-button ${addVariant} dish-add" type="button" data-action="cart" data-index="${index}" aria-label="${e(`${t.order}: ${p.title}`)}"><span class="dish-add__plus">+</span><span class="dish-add__text">${e(t.addBtn)}</span></button>`;
  }

  return `<article class="cell dish-card ui-card dish-card--${e(p.tone)}" data-product-index="${index}" data-category="${e(p.category)}" data-title="${e(p.title.toLowerCase())}" data-summary="${e((p.summary || '').toLowerCase())}">
    <div class="dish-card__top">
      ${discountChip}
      ${favBtn}
    </div>
    <a class="item dish-card__link" href="${e(p.href)}" aria-haspopup="dialog" aria-controls="item-detail" aria-label="${e(`${t.details}: ${p.title}, ${p.price}`)}" data-index="${index}">
      ${plate}
      <div class="dish-card__content">
        <h2 class="dish-card__title">${e(p.title)}</h2>
        <p class="dish-card__desc">${e(p.summary)}</p>
      </div>
    </a>
    <div class="dish-card__foot">
      <div class="dish-card__pricing">
        <span class="price dish-card__price">${e(p.price)}</span>
        ${p.compareAt ? `<s class="compare-price">${e(p.compareAt)}</s>` : ''}
      </div>
      <div class="item__actions">${ctaMarkup}</div>
    </div>
  </article>`;
}

export async function renderHome(ctx, page) {
  const { site, locale, client, t, settings } = ctx;
  const blocks = page?.layout ?? [];
  const grid = blocks.find((b) => b.blockType === 'productGrid' && site.blocks.includes('productGrid'));
  const cafe = grid?.mode === 'cafe';
  let products = [];
  if (grid) products = await client.productsForBlock(grid, site, locale, settings);
  else if (site.type === 'store' && !page) {
    const docs = await client.list('products', { locale, limit: settings.menuLimit }).then((result) => result.docs);
    products = docs.some((p) => p?.menuSourceSystem) ? menuGroupsFor(docs) : docs;
  }

  const productCutIdx = products.findIndex((p) => hasWhyParsehMarker(p?.title) || hasWhyParsehMarker(p?.summary));
  const stopAfterMenu = productCutIdx !== -1;
  if (stopAfterMenu) products = products.slice(0, productCutIdx);

  const orderingEnabled = ctx.orderingEnabled !== false;
  const showBuyButton = orderingEnabled && grid?.showBuyButton !== false;
  const views = products.map((p, i) => productViewModel(p, site, locale, i, { showBuyButton }));
  ctx.cafe = cafe || views.some((view) => view.usesCart);
  ctx.productViews = views;

  const categories = [...new Set(views.map((v) => v.category).filter(Boolean))];
  const brandName = site.branding?.displayName || site.name || 'Savory';
  const defaultHeading = locale === 'fa' && settings.menuTitle === 'Favorite menu' ? t.menu : (settings.menuTitle || t.menu);
  const menuTitle = grid?.heading || defaultHeading;
  const emoji = settings.menuEmoji
    ? `<span class="menu-heading__emoji" aria-hidden="true">${settings.menuEmoji === '😋' ? YUM_EMOJI_SVG : e(settings.menuEmoji)}</span>`
    : '';
  const heroText = page?.hero?.richText ? plainText(page.hero.richText) : '';
  const description = page?.meta?.description || heroText || `${brandName} — ${menuTitle}`;
  const cards = views.map((p, index) => renderCard(p, index, ctx, showBuyButton)).join('');

  const hasPills = categories.length > 1 || Boolean(settings.showFavorites);
  const categoryPills = categories.length > 1
    ? `<div class="category-pills" id="category-pills" role="tablist" aria-label="${e(t.filterLabel)}">
        <button type="button" class="ui-button ui-button--outline category-pill is-active" data-category-pill="" role="tab" aria-selected="true">${e(t.allCategories)}</button>
        ${settings.showFavorites ? `<button type="button" class="ui-button ui-button--outline category-pill" data-category-pill="__favorites__" role="tab" aria-selected="false">♥ ${e(t.favoritesOnly)}</button>` : ''}
        ${categories.map((cat) => `<button type="button" class="ui-button ui-button--outline category-pill" data-category-pill="${e(cat)}" role="tab" aria-selected="false">${e(cat)}</button>`).join('')}
      </div>`
    : (settings.showFavorites
      ? `<div class="category-pills" id="category-pills" role="tablist" aria-label="${e(t.filterLabel)}">
          <button type="button" class="ui-button ui-button--outline category-pill is-active" data-category-pill="" role="tab" aria-selected="true">${e(t.allCategories)}</button>
          <button type="button" class="ui-button ui-button--outline category-pill" data-category-pill="__favorites__" role="tab" aria-selected="false">♥ ${e(t.favoritesOnly)}</button>
        </div>`
      : '');

  const home = `${ctx.demoBanner}
  <div class="savory-shell${settings.showNavigation ? '' : ' savory-shell--no-sidebar'}">
    ${sidebarHtml(ctx, categories)}
    <div class="savory-main">
      ${mobileTopbarHtml(ctx)}
      <main class="poster menu-board" aria-label="${e(brandName)}" data-menu-count="${views.length}">
        <div class="menu-header">
          <h1 class="page-title menu-heading" id="menu-title"><span>${e(menuTitle)}</span>${emoji}</h1>
          <label class="search-pill search-pill--top ui-field">
            ${SEARCH_ICON}
            <input class="ui-input" type="search" id="menu-search-top" data-menu-search placeholder="${e(t.searchMenuPlaceholder)}" aria-label="${e(t.search)}" autocomplete="off">
          </label>
        </div>
        <div class="menu-subbar">
          <div class="menu-view-controls">
            ${hasPills ? `<button type="button" class="ui-button ui-button--outline view-btn is-active" id="toggle-filter-pills" data-action="toggle-filters" aria-expanded="true" aria-label="${e(t.filterLabel)}">${FILTER_LINES_ICON}</button>` : ''}
            <button type="button" class="ui-button ui-button--outline view-btn is-active" id="toggle-layout-mode" data-action="toggle-layout" aria-pressed="false" aria-label="${e(t.gridViewLabel)}">${GRID_DOTS_ICON}</button>
          </div>
          ${ctx.tableToken && orderingEnabled ? `<span class="table-qr-chip" role="status">${e(t.tableActive)}</span>` : ''}
        </div>
        ${categoryPills}
        <section class="menu-section" aria-labelledby="menu-title">
          <div class="menu-grid" id="menu-grid">${cards || `<p class="empty-menu">${e(t.emptyMenu)}</p>`}</div>
          <p class="empty-menu" id="empty-filter-msg" hidden>${e(t.emptyFilter)}</p>
        </section>
      </main>
      ${stopAfterMenu ? '' : await renderExtraBlocks(ctx, blocks, grid)}
      ${ctx.footerHtml}
      ${cartBarHtml(ctx)}
    </div>
  </div>
  ${detailHtml(ctx)}
  ${checkoutHtml(ctx)}
  <script type="application/json" id="theme-data">${jsonScript({ locale, defaultLocale: site.defaultLocale, siteKey: site.id || site.slug, demo: ctx.demo, showcase: Boolean(ctx.showcase), orderingEnabled, cafe: ctx.cafe, tableToken: ctx.tableToken ?? null, currency: site.store.currency, products: ctx.productViews, paymentMethods: site.paymentMethods || [], strings: t })}</script>
  <p class="sr-only" id="action-status" role="status" aria-live="polite"></p>`;

  return shell(ctx, home, { title: '', description, doc: page, canonical: `${publicOrigin(ctx.config, site, ctx.requestOrigin)}${pathFor(site, locale)}` });
}

export async function renderExtraBlocks(ctx, blocks, consumedGrid) {
  let output = '';
  for (const block of blocks) {
    if (block === consumedGrid) continue;
    const result = await renderBlockWithCut(block, {
      ...ctx,
      renderProductGrid: (products, options) => `<div class="menu-grid cms-product-grid">${products.map((p, i) => {
        const view = productViewModel(p, ctx.site, ctx.locale, i, options);
        const index = ctx.productViews.length;
        ctx.productViews.push(view);
        return renderCard(view, index, ctx, options.showBuyButton);
      }).join('')}</div>`,
      renderArticles: (docs) => articleGrid(docs, ctx),
    });
    output += result.html;
    if (result.cut) break;
  }
  return output ? `<div class="extra-blocks">${output}</div>` : '';
}

export function detailHtml(ctx) {
  const t = ctx.t;
  const orderingEnabled = ctx.orderingEnabled !== false;
  const name = ctx.site.branding?.displayName || ctx.site.name || 'Savory';
  return `<dialog class="detail" id="item-detail" aria-labelledby="detail-name" aria-describedby="detail-desc">
    <div class="ui-card detail__sheet">
      <div class="detail__topbar">
        <p class="detail__brand">${savoryHexLogoHtml()}<span>${e(name)}</span></p>
        <button class="ui-button ui-button--ghost detail__close" type="button" aria-label="${e(t.close)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="detail__scroll">
        <div class="detail__body">
          <div class="detail__art">
            <span class="detail__ghost" aria-hidden="true"></span>
            <div class="detail__stage"></div>
            <div class="detail__identity">
              <p class="detail__eyebrow"><span class="detail__num"></span><span class="detail__cat"></span></p>
              <h2 class="detail__name" id="detail-name"></h2>
            </div>
          </div>
          <div class="detail__info">
            <p class="detail__kicker">${e(t.aboutDish)}</p>
            <div class="detail__desc rich-text" id="detail-desc"></div>
            <ul class="detail__notes"></ul>
            <div class="detail__stats">
              <div class="detail__stat" data-stat="prepTime"><span class="detail__stat-label">${e(t.prepTime)}</span><span class="detail__stat-value" data-field="prepTime"></span></div>
              <div class="detail__stat" data-stat="calories"><span class="detail__stat-label">${e(t.calories)}</span><span class="detail__stat-value" data-field="calories"></span></div>
            </div>
            <div class="detail__variation" hidden><label for="detail-variation">${e(t.variation)}</label><select class="ui-input" id="detail-variation"></select></div>
            <div class="detail__modifiers" id="detail-modifiers" hidden></div>
            <div class="detail__purchase">
              <div class="detail__qty" id="detail-qty" hidden>
                <button type="button" data-step="-1" aria-label="${e(t.fewer)}">−</button>
                <output id="detail-quantity" aria-live="polite">۱</output>
                <button type="button" data-step="1" aria-label="${e(t.more)}">+</button>
              </div>
              <p class="detail__price">
                <span class="detail__price-amount"></span>
                <s class="detail__compare" hidden></s>
                <span class="detail__price-note">${e(t.perDish)}</span>
              </p>
              <button class="ui-button ui-button--primary detail__cta" type="button"${orderingEnabled ? '' : ' hidden'}><span>${e(t.order)}</span>${ARROW_ICON}</button>
            </div>
            <p class="detail__modifier-error" role="alert" hidden></p>
            <a class="detail__permalink" href="#">${e(t.viewProduct)}</a>
            <p class="detail__stock" role="status"></p>
            <p class="sr-only" role="status" aria-live="polite"></p>
          </div>
        </div>
      </div>
    </div>
  </dialog>`;
}

export function cartBarHtml(ctx) {
  if (!ctx.cafe || ctx.orderingEnabled === false) return '';
  const t = ctx.t;
  return `<div class="cart-bar" id="cart-bar" hidden>
    <button class="ui-button ui-button--primary cart-bar__button" type="button" data-action="open-cart">
      <span class="cart-bar__count" id="cart-count">0</span>
      <span class="cart-bar__label">${e(t.viewOrder)}</span>
      <strong class="cart-bar__total" id="cart-total"></strong>
    </button>
  </div>`;
}

export function checkoutHtml(ctx) {
  const t = ctx.t;
  const field = (name, label, type = 'text', extra = '') => `<label class="checkout-field">${e(label)}<input class="ui-input" name="${name}" type="${type}" ${extra}></label>`;
  return `<dialog class="checkout" id="checkout-dialog" aria-labelledby="checkout-title">
    <div class="ui-card checkout__panel">
      <div class="checkout__head">
        <div>
          <p class="checkout__eyebrow">${e(ctx.site.branding?.displayName || ctx.site.name || 'Savory')}</p>
          <h2 id="checkout-title">${e(t.checkoutTitle)}</h2>
        </div>
        <button type="button" class="ui-button ui-button--ghost checkout__close" aria-label="${e(t.close)}">×</button>
      </div>
      <div class="checkout__scroll">
        <div class="checkout__summary"><span id="checkout-product"></span><strong id="checkout-price"></strong></div>
        ${ctx.demo ? `<p class="notice">${e(t.demoCheckout)}</p>` : ''}
        <ul class="cart-lines" id="cart-lines" hidden></ul>
        <form id="checkout-form" data-honeypot="absent">
          ${/* Deliberately NO `company` input: CMS treats `company` as its anti-bot honeypot
               and silently returns 200 without creating an order when mobile browsers autofill it. */ ''}
          <label class="checkout-field" id="checkout-variation-field" hidden>${e(t.variation)}<select class="ui-input" name="variation" id="checkout-variation"></select></label>
          <div class="checkout-fields">
            <label class="checkout-field">${e(t.name)}<input class="ui-input" name="name" type="text" required maxlength="200" autocomplete="name"></label>
            <label class="checkout-field">${e(t.phone)}<input class="ui-input" name="phone" type="tel" required inputmode="tel" autocomplete="tel" dir="ltr" placeholder="09121234567"></label>
            <label class="checkout-field" id="checkout-quantity-field">${e(t.quantity)}<input class="ui-input" name="quantity" type="number" required min="1" max="99" value="1" inputmode="numeric"></label>
            ${field('email', t.email, 'email', 'autocomplete="email" dir="ltr" maxlength="254"')}
          </div>
          <fieldset class="checkout-methods checkout-service" id="checkout-service" hidden><legend>${e(t.serviceMode)}</legend><div id="service-modes"></div></fieldset>
          <fieldset class="checkout-methods checkout-service" id="checkout-payment-choice" hidden><legend>${e(t.payment)}</legend><div id="payment-choices"></div></fieldset>
          <label class="checkout-field" id="checkout-coupon-field">${e(t.coupon)}<input class="ui-input" name="couponCode" type="text" maxlength="80" autocomplete="off"></label>
          <label class="checkout-field">${e(t.note)}<textarea class="ui-input" name="note" rows="2" maxlength="500"></textarea></label>
          <fieldset class="checkout-methods" hidden><legend>${e(t.payment)}</legend><div id="payment-methods"></div></fieldset>
          <p class="checkout__secure">${e(t.secure)}</p>
          <p id="checkout-error" role="alert" hidden></p>
          <button class="ui-button ui-button--primary checkout__submit" type="submit"${ctx.demo || ctx.orderingEnabled === false ? ' disabled' : ''}>${e(ctx.demo ? t.demoCheckout : t.submit)}</button>
        </form>
      </div>
    </div>
  </dialog>`;
}

export function articleGrid(docs, ctx) {
  return `<div class="cms-grid article-grid" data-columns="3">${docs.map((doc) => `<article class="cms-card article-card">${doc.heroImage ? `<a href="${e(documentPath(ctx.site, ctx.locale, doc, '/posts'))}">${imageHtml(doc.heroImage, ctx.site, doc.title)}</a>` : ''}<div class="article-card__body">${doc.publishedAt ? `<time datetime="${e(doc.publishedAt)}">${e(formatDate(doc.publishedAt, ctx.locale))}</time>` : ''}<h2><a href="${e(documentPath(ctx.site, ctx.locale, doc, '/posts'))}">${e(doc.title)}</a></h2><p>${e(doc.meta?.description || '')}</p><a class="text-link" href="${e(documentPath(ctx.site, ctx.locale, doc, '/posts'))}">${e(ctx.t.readMore)} ↗</a></div></article>`).join('')}</div>`;
}

export async function renderContent(ctx, { heading, body = '', docs = [], page, extra = '', pagination, noindex = false }) {
  const settings = ctx.settings || settingsFor(ctx.site);
  const heroCut = page?.hero?.richText ? truncateLexicalAtMarker(page.hero.richText) : { value: null, cut: false };
  const heroHtml = heroCut.value ? lexical(heroCut.value, ctx) : '';
  const docCutIdx = docs.findIndex((doc) => hasWhyParsehMarker(doc?.title) || hasWhyParsehMarker(doc?.meta?.description));
  const keptDocs = heroCut.cut ? [] : (docCutIdx === -1 ? docs : docs.slice(0, docCutIdx));
  const keptBody = heroCut.cut ? '' : body;
  const keptExtra = heroCut.cut || docCutIdx !== -1 ? '' : extra;
  const content = `${ctx.demoBanner}
  <div class="savory-shell${settings.showNavigation ? '' : ' savory-shell--no-sidebar'}">
    ${sidebarHtml(ctx, [])}
    <div class="savory-main">
      ${mobileTopbarHtml(ctx)}
      <main class="content-page">
        <header class="content-page__head">
          <p class="eyebrow">${e(ctx.site.branding?.displayName || ctx.site.name)}</p>
          <h1 class="page-title">${e(heading)}</h1>
          ${page?.meta?.description ? `<p>${e(page.meta.description)}</p>` : ''}
        </header>
        ${heroHtml}
        ${keptBody}
        ${keptDocs.length ? articleGrid(keptDocs, ctx) : ''}
        ${keptExtra}
        ${pagination || ''}
      </main>
      ${ctx.footerHtml || ''}
      ${cartBarHtml(ctx)}
    </div>
  </div>
  ${detailHtml(ctx)}
  ${checkoutHtml(ctx)}
  <script type="application/json" id="theme-data">${jsonScript({ locale: ctx.locale, defaultLocale: ctx.site.defaultLocale, siteKey: ctx.site.id || ctx.site.slug, demo: ctx.demo, showcase: Boolean(ctx.showcase), orderingEnabled: ctx.orderingEnabled !== false, cafe: Boolean(ctx.cafe), tableToken: ctx.tableToken ?? null, currency: ctx.site.store.currency, products: ctx.productViews || [], strings: ctx.t, paymentMethods: ctx.site.paymentMethods || [] })}</script>
  <p class="sr-only" id="action-status" role="status" aria-live="polite"></p>`;
  return shell(ctx, content, { title: heading, description: page?.meta?.description || '', doc: page, noindex });
}

export async function renderBlocksPage(ctx, page) {
  ctx.productViews ??= [];
  const body = await renderExtraBlocks(ctx, page.layout ?? [], null);
  return renderContent(ctx, { heading: page.title, page, body, noindex: page.noindex });
}

export function renderError(ctx, status, message) {
  const content = `${ctx.demoBanner || ''}<main class="status-page">
    <div class="status-page__card">
      ${savoryHexLogoHtml()}
      <p class="eyebrow">${e(ctx.site?.branding?.displayName || 'Savory')}</p>
      <h1>${e(message)}</h1>
      <a class="cms-button" href="/">${e(ctx.t?.backHome || 'Back to menu')}</a>
    </div>
  </main>`;
  if (!ctx.site) {
    return template
      .replace('{{HEAD}}', `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${e(message)}</title><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/cms.css">`)
      .replace('{{LANG}}', 'fa')
      .replace('{{DIR}}', 'rtl')
      .replace('{{BODY_CLASS}}', '')
      .replace('{{CONTENT}}', content);
  }
  return shell(ctx, content, { title: message, noindex: true });
}

export { renderReceipt };
