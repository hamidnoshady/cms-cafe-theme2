import { escapeHtml as e } from './security.js';
import { pathFor } from './routing.js';

const NAV_ICONS = {
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="4.5" width="6.2" height="6.2" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.65"/><rect x="13.3" y="4.5" width="6.2" height="6.2" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.65"/><rect x="4.5" y="13.3" width="6.2" height="6.2" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.65"/><rect x="13.3" y="13.3" width="6.2" height="6.2" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.65"/></svg>',
  order: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="19.5" r="1.4" fill="currentColor"/><circle cx="17" cy="19.5" r="1.4" fill="currentColor"/><path d="M3.5 5h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h7.6a1.5 1.5 0 0 0 1.45-1.1l1.65-6.8H6.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2s-7-4.35-7-9.85A4.15 4.15 0 0 1 9.15 6.2c1.28 0 2.32.62 2.85 1.55.53-.93 1.57-1.55 2.85-1.55A4.15 4.15 0 0 1 19 10.35c0 5.5-7 9.85-7 9.85Z" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/></svg>',
  tag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.2V6.3A1.8 1.8 0 0 1 6.3 4.5h5.9l7.3 7.3a1.8 1.8 0 0 1 0 2.55l-5.15 5.15a1.8 1.8 0 0 1-2.55 0l-7.3-7.3Z" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/><circle cx="9" cy="9" r="1.15" fill="currentColor"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 13.5 13.5 10.5M9 17.5l-1.8 1.8a3.5 3.5 0 0 1-5-5L4 12.5M15 6.5l1.8-1.8a3.5 3.5 0 0 1 5 5L20 11.5" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/></svg>',
  table: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.65"/><rect x="14" y="4" width="6" height="6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.65"/><rect x="4" y="14" width="6" height="6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.65"/><path d="M14 14h2.5v2.5H14zM18 18h2v2h-2zM14 19h2v1h-2zM18 14h2v2h-2z" fill="currentColor"/></svg>',
  chevron: '<svg class="sidebar-nav__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export function savoryHexLogoHtml() {
  return `<span class="savory-hex" aria-hidden="true">
    <svg viewBox="0 0 36 36" focusable="false">
      <polygon points="18,2 32,10 32,26 18,34 4,26 4,10" fill="var(--primary, #7ac143)"/>
      <g stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M12.5 12.5 23.5 23.5"/>
        <path d="M23.5 12.5 12.5 23.5"/>
        <circle cx="18" cy="10.2" r="1.1" fill="#ffffff" stroke="none"/>
        <circle cx="18" cy="25.8" r="1.1" fill="#ffffff" stroke="none"/>
        <circle cx="10.2" cy="18" r="1.1" fill="#ffffff" stroke="none"/>
        <circle cx="25.8" cy="18" r="1.1" fill="#ffffff" stroke="none"/>
      </g>
    </svg>
  </span>`;
}

export function navigationView(ctx, cmsItems = [], categories = []) {
  const { site, locale, t, path: currentPath, settings } = ctx;
  const homeUrl = pathFor(site, locale, '/');
  const orderingEnabled = ctx.orderingEnabled !== false;
  const isMenuRoute = currentPath === '/' || currentPath === '/menu' || currentPath === homeUrl || currentPath === `${homeUrl.replace(/\/$/, '')}/menu`;

  let primaryMarkup = '';
  if (cmsItems.length) {
    const ids = new Set(cmsItems.map((i) => i.id));
    const iconKeys = ['menu', 'tag', 'heart', 'link'];
    let idx = 0;
    const renderCms = (parent = null, seen = new Set()) => cmsItems
      .filter((i) => (ids.has(i.parent) ? i.parent : null) === parent)
      .map((i) => {
        if (seen.has(i.id)) return '';
        const next = new Set(seen).add(i.id);
        const children = cmsItems.some((child) => child.parent === i.id);
        const iconSvg = NAV_ICONS[iconKeys[idx++ % iconKeys.length]];
        const active = i.url === currentPath || (isMenuRoute && i.url === homeUrl);
        if (children) {
          return `<li class="sidebar-nav__item sidebar-nav__item--group${active ? ' is-active' : ''}">
            <details${active ? ' open' : ''}>
              <summary class="sidebar-nav__link">${iconSvg}<span>${e(i.label)}</span>${NAV_ICONS.chevron}</summary>
              <ul class="sidebar-nav__sub">${renderCms(i.id, next)}</ul>
            </details>
          </li>`;
        }
        return `<li class="sidebar-nav__item${active ? ' is-active' : ''}">
          <a class="sidebar-nav__link" href="${e(i.url)}"${i.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${iconSvg}<span>${e(i.label)}</span></a>
        </li>`;
      }).join('');
    primaryMarkup = renderCms();
  } else {
    const items = [
      {
        icon: NAV_ICONS.menu,
        label: t.navMenu,
        href: homeUrl,
        active: isMenuRoute,
        action: 'reset-filter',
        badge: '',
      },
      ...(settings?.showFavorites !== false
        ? [{
          icon: NAV_ICONS.heart,
          label: t.navFavorites,
          href: homeUrl,
          active: false,
          action: 'filter-favorites',
          badge: '',
        }]
        : []),
      ...(orderingEnabled && ctx.cafe
        ? [{
          icon: NAV_ICONS.order,
          label: t.navMyOrder,
          href: homeUrl,
          active: false,
          action: 'open-cart-or-link',
          badge: '<span class="sidebar-badge" id="sidebar-cart-count" hidden>0</span>',
        }]
        : []),
    ];

    primaryMarkup = items.map((item) => `<li class="sidebar-nav__item${item.active ? ' is-active' : ''}" data-nav-key="${e(item.action)}">
      <a class="sidebar-nav__link" href="${e(item.href)}" data-nav-action="${e(item.action)}">${item.icon}<span>${e(item.label)}</span>${item.badge}</a>
    </li>`).join('');
  }

  const categorySection = categories.length
    ? `<div class="sidebar-section">
        <p class="sidebar-section__label">${e(t.navCategories)}</p>
        <ul class="sidebar-cats" aria-label="${e(t.navCategories)}">
          ${categories.map((cat) => `<li><button type="button" class="sidebar-cat" data-category-filter="${e(cat)}">${NAV_ICONS.tag}<span>${e(cat)}</span></button></li>`).join('')}
        </ul>
      </div>`
    : '';

  const tablePill = ctx.tableToken && orderingEnabled
    ? `<div class="sidebar-status sidebar-status--table" role="status">${NAV_ICONS.table}<span>${e(t.tableActive)}</span></div>`
    : (!orderingEnabled && !ctx.showcase
      ? `<div class="sidebar-status">${e(t.menuOnlyNotice)}</div>`
      : '');

  const langBasePath = currentPath === '/menu' || currentPath.endsWith('/menu') ? '/menu' : '/';
  const tokenQuery = ctx.tableToken ? `?tableToken=${encodeURIComponent(ctx.tableToken)}` : '';
  const languages = site.availableLocales
    .filter((l) => l !== locale)
    .map((l) => `<a class="sidebar-lang" href="${e(`${pathFor(site, l, langBasePath)}${tokenQuery}`)}" hreflang="${e(l)}" lang="${e(l)}">${l === 'fa' ? 'فارسی' : 'EN'}</a>`)
    .join('');

  return `<ul class="sidebar-nav__list">${primaryMarkup}</ul>
    ${categorySection}
    <div class="sidebar-footer">
      ${tablePill}
      ${languages ? `<div class="sidebar-langs" aria-label="${e(t.language)}">${languages}</div>` : ''}
    </div>`;
}
