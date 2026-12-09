/**
 * Responsive typography CSS generator matching Eshobe CMS's
 * `THEME_SETTINGS_STANDARD.md` §3 and `responsiveFontSizeCss`.
 *
 * Every interpolated px value is strictly validated as a finite safe number
 * within `[min, max]` and every locale is allowlisted (`fa` | `en`), preventing
 * CSS injection from stored settings.
 */

const BREAKPOINTS = ['desktop', 'tablet', 'mobile'];
const ALLOWED_LOCALES = new Set(['fa', 'en']);

function safePx(value, fallback, min = 1, max = 400) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.max(min, Math.min(max, Math.round(value * 100) / 100));
  return clamped;
}

function resolveRole(schema, raw) {
  const def = schema?.default ?? { desktop: 16 };
  const min = typeof schema?.min === 'number' ? schema.min : 1;
  const max = typeof schema?.max === 'number' ? schema.max : 400;

  const defDesktop = safePx(def.desktop, 16, min, max);
  const defTablet = safePx(def.tablet, defDesktop, min, max);
  const defMobile = safePx(def.mobile, defTablet, min, max);

  const isObj = raw && typeof raw === 'object' && !Array.isArray(raw);
  const baseDesktop = isObj && typeof raw.desktop === 'number' ? safePx(raw.desktop, defDesktop, min, max) : defDesktop;
  const baseTablet = isObj && typeof raw.tablet === 'number'
    ? safePx(raw.tablet, defTablet, min, max)
    : (isObj && typeof raw.desktop === 'number' ? baseDesktop : defTablet);
  const baseMobile = isObj && typeof raw.mobile === 'number'
    ? safePx(raw.mobile, defMobile, min, max)
    : (isObj && (typeof raw.tablet === 'number' || typeof raw.desktop === 'number') ? baseTablet : defMobile);

  const base = { desktop: baseDesktop, tablet: baseTablet, mobile: baseMobile };
  const locales = {};

  if (isObj && raw.locales && typeof raw.locales === 'object' && !Array.isArray(raw.locales)) {
    for (const [loc, layer] of Object.entries(raw.locales)) {
      if (!ALLOWED_LOCALES.has(loc) || !layer || typeof layer !== 'object' || Array.isArray(layer)) continue;
      let carried = null;
      const out = {};
      for (const bp of BREAKPOINTS) {
        if (typeof layer[bp] === 'number' && Number.isFinite(layer[bp])) {
          carried = safePx(layer[bp], base[bp], min, max);
          out[bp] = carried;
        } else if (carried !== null) {
          out[bp] = carried;
        } else {
          out[bp] = base[bp];
        }
      }
      if (BREAKPOINTS.some((bp) => out[bp] !== base[bp])) {
        locales[loc] = out;
      }
    }
  }

  return { base, locales };
}

const ROLE_SELECTORS = {
  pageTitleSize: { selector: ':root', prop: '--fs-page-title' },
  cardTitleSize: { selector: ':root', prop: '--fs-card-title' },
  bodyTextSize: { selector: ':root', prop: '--fs-body-text' },
  priceTextSize: { selector: ':root', prop: '--fs-price-text' },
};

export function typographyCss(manifestSettings = {}, runtimeSettings = {}) {
  const rules = [];
  const tabletRules = [];
  const mobileRules = [];
  const localeBlocks = { fa: { base: [], tablet: [], mobile: [] }, en: { base: [], tablet: [], mobile: [] } };

  for (const [key, target] of Object.entries(ROLE_SELECTORS)) {
    const schema = manifestSettings[key];
    if (!schema || schema.type !== 'responsiveFontSize') continue;
    const resolved = resolveRole(schema, runtimeSettings?.[key]);
    rules.push(`${target.prop}:${resolved.base.desktop}px;`);
    tabletRules.push(`${target.prop}:${resolved.base.tablet}px;`);
    mobileRules.push(`${target.prop}:${resolved.base.mobile}px;`);

    for (const [loc, layer] of Object.entries(resolved.locales)) {
      localeBlocks[loc].base.push(`${target.prop}:${layer.desktop}px;`);
      localeBlocks[loc].tablet.push(`${target.prop}:${layer.tablet}px;`);
      localeBlocks[loc].mobile.push(`${target.prop}:${layer.mobile}px;`);
    }
  }

  if (!rules.length) return '';
  const chunks = [
    `:root{${rules.join('')}}`,
    `@media (max-width: 1023px){:root{${tabletRules.join('')}}}`,
    `@media (max-width: 767px){:root{${mobileRules.join('')}}}`,
  ];

  for (const loc of ['fa', 'en']) {
    const b = localeBlocks[loc];
    if (!b.base.length) continue;
    chunks.push(
      `:root[lang="${loc}"]{${b.base.join('')}}`,
      `@media (max-width: 1023px){:root[lang="${loc}"]{${b.tablet.join('')}}}`,
      `@media (max-width: 767px){:root[lang="${loc}"]{${b.mobile.join('')}}}`,
    );
  }
  return chunks.join('\n');
}
