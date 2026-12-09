import { formatPrice, formatNumber, toLocaleDigits } from '@eshobe/site-runtime';
import { plainText } from './lexical.js';
import { mediaUrl } from './media.js';
import { relationId, safeUrl, documentPath } from './routing.js';
import { activeModifierGroups, categoryOf, menuState, needsCart } from './menu.js';

export const MAX_QUANTITY = 99;
export const PASTEL_TONES = ['pink', 'cyan', 'peach', 'lime', 'blue', 'pink', 'blue', 'lime', 'peach'];
export const DISH_ARTWORKS = new Set(['noodles', 'lamb-chops', 'salad-bowl', 'steak-salsa', 'asian-pasta', 'rice-noodles', 'mongolian-beef', 'fries-meat']);

export function activeVariations(product) {
  return (product.variations ?? []).filter((v) => v.active !== false && Number.isSafeInteger(v.price) && v.price >= 0);
}

export function availability(product, variation) {
  const row = variation?.trackInventory ? variation : product;
  return row.trackInventory && Number.isFinite(row.inventory) ? Math.max(0, row.inventory) : null;
}

export function priceLabel(product, site, locale, variation) {
  const currency = site.store.currency;
  if (product.productType === 'variable' && !variation) {
    const prices = activeVariations(product).map((v) => v.price);
    if (!prices.length) return '';
    const min = Math.min(...prices), max = Math.max(...prices);
    return min === max ? formatPrice(min, currency, locale) : `${formatPrice(min, currency, locale)} – ${formatPrice(max, currency, locale)}`;
  }
  return formatPrice(variation?.price ?? product.price, currency, locale);
}

export function deltaLabel(delta, site, locale) {
  const currency = site.store.currency;
  if (!Number.isSafeInteger(delta) || delta === 0) return '';
  const sign = delta > 0 ? '+' : '−';
  return `${sign}${formatPrice(Math.abs(delta), currency, locale)}`;
}

function discountPercent(product, locale) {
  const price = Number(product.price ?? 0);
  const compare = Number(product.compareAtPrice ?? 0);
  if (compare > price && price > 0) {
    const pct = Math.round(((compare - price) / compare) * 100);
    if (pct > 0 && pct < 100) {
      return locale === 'fa'
        ? `${formatNumber(pct, 'fa')}٪ تخفیف`
        : `${formatNumber(pct, 'en')}% Off`;
    }
  }
  if (product.preview?.badge) return String(product.preview.badge);
  return '';
}

export function productViewModel(product, site, locale, index, { showBuyButton = true } = {}) {
  const type = product.productType || 'simple';
  const state = menuState(product);
  const variations = activeVariations(product).map((v) => ({
    key: String(v.key ?? ''),
    label: v.label || String(v.key ?? ''),
    price: priceLabel(product, site, locale, v),
    priceMinor: Number.isSafeInteger(v.price) ? v.price : (Number.isSafeInteger(product.price) ? product.price : 0),
    image: mediaUrl(v.image, site, 'large'),
    available: availability(product, v),
  })).filter((v) => v.key);
  const selected = variations.find((v) => v.available === null || v.available > 0) ?? variations[0];
  const stock = state === 'available' ? (type === 'variable' ? selected?.available : availability(product)) : 0;
  const externalUrl = type === 'external' ? safeUrl(product.externalUrl, { relative: false }) : null;
  const category = categoryOf(product);
  const notes = (product.attributes ?? []).filter((a) => a.visible !== false && !a.usedForVariation).flatMap((a) => (a.options ?? []).map((o) => o.value)).filter(Boolean).slice(0, 5);
  const preview = product.preview ?? {};
  const rawModifiers = activeModifierGroups(product);
  const modifiers = rawModifiers.map((group) => ({
    ...group,
    options: group.options.map((option) => ({ ...option, priceLabel: deltaLabel(option.priceDelta, site, locale) })),
  }));
  const priceMinor = Number.isSafeInteger(product.price) ? product.price : 0;
  const defaultArtwork = [...DISH_ARTWORKS][index % DISH_ARTWORKS.size];
  const artwork = DISH_ARTWORKS.has(preview.artwork) ? preview.artwork : defaultArtwork;
  const image = mediaUrl(product.image, site, 'medium') || (preview.dishImage ? preview.dishImage : '');
  const largeImage = mediaUrl(product.image, site, 'large') || image;
  const tone = PASTEL_TONES.includes(preview.tone) ? preview.tone : PASTEL_TONES[index % PASTEL_TONES.length];

  return {
    id: product.id,
    title: product.title,
    slug: product.slug,
    href: documentPath(site, locale, product, '/products'),
    num: formatNumber(index + 1, locale, { minimumIntegerDigits: 2 }),
    category: preview.category || category.name,
    categoryId: category.id || preview.categoryId || '',
    summary: product.summary || plainText(product.body)?.slice(0, 110) || '',
    description: preview.description || plainText(product.body) || product.summary || '',
    price: priceLabel(product, site, locale),
    compareAt: product.compareAtPrice > (product.price ?? 0) ? formatPrice(product.compareAtPrice, site.store.currency, locale) : '',
    discountBadge: discountPercent(product, locale),
    priceMinor,
    compareAtMinor: Number.isSafeInteger(product.compareAtPrice) ? product.compareAtPrice : 0,
    image,
    largeImage,
    tone,
    featuredAdd: Boolean(preview.featuredAdd),
    defaultFav: Boolean(preview.defaultFav),
    type,
    variations,
    selectedVariation: selected?.key || '',
    stock,
    state,
    canBuy: showBuyButton && ['simple', 'variable'].includes(type) && (type !== 'variable' || variations.length > 0) && stock !== 0 && state === 'available',
    externalUrl,
    buttonText: product.buttonText || '',
    grouped: (product.groupedProducts ?? []).filter((p) => typeof p === 'object' && p._status !== 'draft').map((p) => ({ title: p.title, href: documentPath(site, locale, p, '/products') })),
    notes: preview.notes ? preview.notes.split('|') : notes,
    prepTime: preview.prepTime ? toLocaleDigits(preview.prepTime, locale) : '',
    calories: preview.calories ? toLocaleDigits(preview.calories, locale) : '',
    artwork,
    modifiers,
    usesCart: needsCart(product),
  };
}

export { relationId };
