/* Savory Box Menu interactions, search/filter, mobile drawer, and dual checkout:
 *
 * - Plain store products use single-product checkout (`{product, quantity, ...}`).
 * - POS café items use cart checkout (`{items:[{product, quantity, modifiers}], checkoutRequestId, serviceMode, paymentChoice, ...}`).
 *
 * Client cart is strictly in-memory (clearing on reload so shared table devices never leak
 * another guest's draft) and estimates prices only — Eshobe CMS recalculates everything server-side.
 */
(() => {
  'use strict';
  const dataNode = document.getElementById('theme-data');
  if (!dataNode) return;
  const data = JSON.parse(dataNode.textContent);
  const products = data.products || [];
  const t = data.strings;
  const money = window.eshobeMoney;
  const cafe = Boolean(data.cafe);
  const orderingEnabled = data.orderingEnabled !== false;
  const currency = data.currency;
  const locale = data.locale;
  const detail = document.getElementById('item-detail');
  const checkout = document.getElementById('checkout-dialog');
  const form = document.getElementById('checkout-form');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const liveStatus = document.getElementById('action-status');
  const storageKey = `savory-menu:favourites:${data.siteKey}`;
  const canAnimate = () => Boolean(gsap && !reduceMotion.matches);

  function animateReveal(elements, options = {}) {
    const targets = [...(elements || [])].filter(Boolean);
    if (!targets.length || !canAnimate()) return;
    gsap.killTweensOf(targets);
    gsap.fromTo(targets,
      { opacity: 0, y: options.y ?? 18, scale: options.scale ?? 0.985 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: options.duration ?? 0.42,
        stagger: options.stagger ?? 0.045,
        ease: options.ease ?? 'power3.out',
        clearProps: 'transform,opacity,visibility',
      },
    );
  }

  function animateDialogIn(dialog) {
    const panel = dialog?.querySelector('.detail__sheet, .checkout__panel');
    if (!panel || !canAnimate()) return;
    gsap.killTweensOf(panel);
    gsap.fromTo(panel,
      { opacity: 0, y: 16, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power3.out', clearProps: 'transform,opacity,visibility' },
    );
  }

  function animateDialogOut(dialog, done) {
    const panel = dialog?.querySelector('.detail__sheet, .checkout__panel');
    if (!panel || !canAnimate()) { done(); return; }
    gsap.killTweensOf(panel);
    gsap.to(panel, {
      opacity: 0,
      y: 10,
      scale: 0.99,
      duration: 0.18,
      ease: 'power2.in',
      overwrite: true,
      onComplete: () => {
        gsap.set(panel, { clearProps: 'transform,opacity,visibility' });
        done();
      },
    });
  }

  let favourites = null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) favourites = new Set(parsed.filter((v) => typeof v === 'string'));
    }
  } catch { /* Private browsing */ }
  if (!favourites) {
    favourites = new Set(products.filter((p) => p.defaultFav).map((p) => p.id));
  }

  let activeIndex = null;
  let closeTimer = 0;
  let closing = false;
  let checkoutClosing = false;
  let submitting = false;
  let detailTrigger = null;
  let checkoutTrigger = null;
  let cartTrigger = null;
  let checkoutMode = 'single';
  let activeCategory = '';
  let searchQuery = '';

  const $ = (selector) => detail?.querySelector(selector);
  const setText = (selector, value) => { const el = $(selector); if (el) el.textContent = value || ''; };

  /* ----------------------------- money preview ---------------------------- */
  const price = (minor) => (money && money.isCurrency(currency) ? money.formatPrice(minor, currency, locale) : String(minor));

  /* --------------------------- mobile drawer ------------------------------ */
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  function setDrawer(open) {
    if (!sidebar) return;
    sidebar.classList.toggle('is-open', open);
    if (backdrop) backdrop.hidden = !open;
    document.body.classList.toggle('has-drawer', open);
    document.querySelectorAll('[data-action="open-drawer"]').forEach((btn) => {
      btn.setAttribute('aria-expanded', String(open));
    });
  }
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="open-drawer"]')) {
      setDrawer(!sidebar?.classList.contains('is-open'));
      return;
    }
    if (event.target.closest('[data-action="close-drawer"]')) {
      setDrawer(false);
      return;
    }
    if (event.target.closest('[data-action="focus-search"]')) {
      const searchInput = document.getElementById('menu-search-top');
      searchInput?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      searchInput?.focus();
    }
  });

  /* ------------------- live search, category & layout --------------------- */
  const searchInputs = [...document.querySelectorAll('[data-menu-search]')];
  const menuGrid = document.getElementById('menu-grid');
  const emptyFilterMsg = document.getElementById('empty-filter-msg');
  const categoryPillsWrap = document.getElementById('category-pills');

  if (canAnimate()) {
    const heading = document.querySelector('.menu-header, .content-page__head');
    const controls = document.querySelector('.menu-subbar');
    const cards = [...document.querySelectorAll('.menu-grid .dish-card, .cms-grid .cms-card')];
    const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (heading) intro.fromTo(heading,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.48, clearProps: 'transform,opacity,visibility' },
      0,
    );
    if (controls) intro.fromTo(controls,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.38, clearProps: 'transform,opacity,visibility' },
      0.08,
    );
    if (cards.length) intro.fromTo(cards,
      { opacity: 0, y: 24, scale: 0.975 },
      { opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.055, clearProps: 'transform,opacity,visibility' },
      heading ? 0.13 : 0,
    );
  }

  if (gsap) document.querySelectorAll('.dish-card').forEach((card) => {
    const plate = card.querySelector('.dish-plate');
    if (!plate) return;
    card.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch' || !canAnimate()) return;
      gsap.to(plate, { scale: 1.055, y: -2, duration: 0.42, ease: 'power2.out', overwrite: 'auto' });
    });
    card.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'touch' || !canAnimate()) return;
      gsap.to(plate, { scale: 1, y: 0, duration: 0.32, ease: 'power2.out', overwrite: 'auto' });
    });
  });

  function applyFilter() {
    if (!menuGrid) return;
    const cards = [...menuGrid.querySelectorAll('.dish-card')];
    if (!cards.length) return;
    const q = searchQuery.trim().toLowerCase();
    let visibleCount = 0;
    const entering = [];
    cards.forEach((card) => {
      const idx = Number(card.dataset.productIndex);
      const prod = products[idx];
      const matchQuery = !q
        || (card.dataset.title || '').includes(q)
        || (card.dataset.summary || '').includes(q)
        || (card.dataset.category || '').toLowerCase().includes(q);
      const matchCat = !activeCategory
        || (activeCategory === '__favorites__' ? (prod && favourites.has(prod.id)) : card.dataset.category === activeCategory);
      const show = matchQuery && matchCat;
      const wasHidden = card.hidden;
      card.hidden = !show;
      if (show) {
        visibleCount += 1;
        if (wasHidden) entering.push(card);
      }
    });
    if (emptyFilterMsg) emptyFilterMsg.hidden = visibleCount > 0;
    if (entering.length) animateReveal(entering, { y: 12, scale: 0.99, duration: 0.32, stagger: 0.04 });
  }

  searchInputs.forEach((input) => {
    input.addEventListener('input', () => {
      searchQuery = input.value;
      searchInputs.forEach((other) => { if (other !== input) other.value = searchQuery; });
      applyFilter();
    });
  });

  function syncCategoryControls() {
    document.querySelectorAll('[data-category-pill]').forEach((b) => {
      const on = (b.dataset.categoryPill || '') === activeCategory;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    document.querySelectorAll('[data-category-filter]').forEach((b) => {
      const on = (b.dataset.categoryFilter || '') === activeCategory;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('.sidebar-nav__item[data-nav-key]').forEach((item) => {
      const key = item.dataset.navKey;
      const isFav = activeCategory === '__favorites__';
      const isAll = !activeCategory;
      if (key === 'reset-filter') item.classList.toggle('is-active', isAll);
      else if (key === 'filter-favorites') item.classList.toggle('is-active', isFav);
    });
  }

  document.addEventListener('click', (event) => {
    const pill = event.target.closest('[data-category-pill]');
    if (pill) {
      activeCategory = pill.dataset.categoryPill || '';
      syncCategoryControls();
      applyFilter();
      return;
    }
    const sideCat = event.target.closest('[data-category-filter]');
    if (sideCat) {
      const nextCat = sideCat.dataset.categoryFilter || '';
      activeCategory = activeCategory === nextCat ? '' : nextCat;
      if (categoryPillsWrap) categoryPillsWrap.hidden = false;
      syncCategoryControls();
      setDrawer(false);
      applyFilter();
      return;
    }
    const navAction = event.target.closest('[data-nav-action]');
    if (navAction) {
      const act = navAction.dataset.navAction;
      if (act === 'reset-filter' && menuGrid) {
        event.preventDefault();
        activeCategory = '';
        searchQuery = '';
        searchInputs.forEach((i) => { i.value = ''; });
        syncCategoryControls();
        setDrawer(false);
        applyFilter();
      } else if (act === 'filter-favorites' && menuGrid) {
        event.preventDefault();
        activeCategory = activeCategory === '__favorites__' ? '' : '__favorites__';
        if (categoryPillsWrap) categoryPillsWrap.hidden = false;
        syncCategoryControls();
        setDrawer(false);
        applyFilter();
      } else if (act === 'open-cart-or-link') {
        event.preventDefault();
        setDrawer(false);
        if (orderingEnabled && cart.size > 0) openCart(navAction);
      }
      return;
    }
    const filterBtn = event.target.closest('[data-action="toggle-filters"]');
    if (filterBtn && categoryPillsWrap) {
      const nextHidden = !categoryPillsWrap.hidden;
      categoryPillsWrap.hidden = nextHidden;
      filterBtn.classList.toggle('is-active', !nextHidden);
      filterBtn.setAttribute('aria-expanded', String(!nextHidden));
      return;
    }
    const layoutBtn = event.target.closest('[data-action="toggle-layout"]');
    if (layoutBtn && menuGrid) {
      const compact = menuGrid.classList.toggle('menu-grid--compact');
      layoutBtn.setAttribute('aria-pressed', String(compact));
      layoutBtn.classList.toggle('is-active', !compact);
    }
  });

  /* -------------------------------- favourites ---------------------------- */
  function syncFavourites() {
    document.querySelectorAll('[data-action="favorite"]').forEach((button) => {
      const product = products[Number(button.dataset.index)];
      if (!product) return;
      const on = favourites.has(product.id);
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', `${on ? t.removeFavorite : t.favorite}: ${product.title}`);
    });
  }
  function pop(button) {
    if (canAnimate()) {
      gsap.fromTo(button,
        { scale: 0.78 },
        { scale: 1, duration: 0.4, ease: 'back.out(3)', clearProps: 'transform' },
      );
      return;
    }
    button.classList.remove('is-pop');
    void button.offsetWidth;
    button.classList.add('is-pop');
  }
  syncFavourites();
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action="favorite"]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const product = products[Number(button.dataset.index)];
    if (!product) return;
    if (favourites.has(product.id)) favourites.delete(product.id); else favourites.add(product.id);
    try { localStorage.setItem(storageKey, JSON.stringify([...favourites])); } catch { /* in-memory fallback */ }
    syncFavourites();
    pop(button);
    if (activeCategory === '__favorites__') applyFilter();
    if (liveStatus) liveStatus.textContent = `${product.title}: ${favourites.has(product.id) ? t.addedFav : t.removedFav}`;
  });

  /* ------------------------------- the cart ------------------------------- */
  const cart = new Map();
  let pendingRequestId = null;
  let pendingSignature = null;
  let detailSelection = {};
  let detailQuantity = 1;

  const signatureOf = (index, selection, variationKey = '') => {
    const product = products[index];
    if (!product) return '';
    const parts = (product.modifiers || []).map((group) => `${group.sourceId}:${(selection[group.sourceId] || []).slice().sort().join(',')}`);
    return `${product.id}|${variationKey}|${parts.join('|')}`;
  };
  const cartCount = () => [...cart.values()].reduce((sum, line) => sum + line.quantity, 0);
  const cartTotal = () => [...cart.values()].reduce((sum, line) => sum + line.unitMinor * line.quantity, 0);
  function modifierSnapshot(product, selection) {
    return (product.modifiers || []).flatMap((group) => {
      const ids = selection[group.sourceId] || [];
      return ids.length ? [{ groupId: group.sourceId, optionIds: ids.slice() }] : [];
    });
  }
  function selectionDelta(product, selection) {
    let sum = 0;
    for (const group of product.modifiers || []) {
      for (const id of selection[group.sourceId] || []) {
        const option = group.options.find((candidate) => candidate.sourceId === id);
        if (option) sum += option.priceDelta;
      }
    }
    return sum;
  }
  function selectionComplete(product, selection) {
    return (product.modifiers || []).every((group) => (selection[group.sourceId] || []).length >= group.minSelections);
  }
  function resetRequestId() { pendingRequestId = null; pendingSignature = null; }
  function randomId() {
    try {
      if (globalThis.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
      if (globalThis.crypto && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(16); crypto.getRandomValues(bytes);
        return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch { /* fall through */ }
    return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
  const MAX_CART_LINES = 50;
  function maxQuantityFor(product, variationKey = '') {
    const variation = variationKey ? product?.variations?.find((v) => v.key === variationKey) : null;
    const stock = product?.type === 'variable' ? variation?.available : product?.stock;
    return Number.isInteger(stock) && stock > 0 ? Math.min(99, stock) : 99;
  }
  function addToCart(index, quantity, selection, variationKey = '') {
    const product = products[index];
    if (!product || !selectionComplete(product, selection)) return false;
    const modifiers = modifierSnapshot(product, selection);
    const key = signatureOf(index, selection, variationKey);
    const variation = variationKey ? product.variations?.find((v) => v.key === variationKey) : null;
    const basePrice = variation?.priceMinor ?? product.priceMinor ?? 0;
    const unitMinor = basePrice + selectionDelta(product, selection);
    const maxQty = maxQuantityFor(product, variationKey);
    const existing = cart.get(key);
    if (existing) {
      existing.quantity = Math.min(maxQty, existing.quantity + quantity);
    } else {
      if (cart.size >= MAX_CART_LINES) {
        if (liveStatus) liveStatus.textContent = t.cartLineLimit || t.error;
        return false;
      }
      cart.set(key, {
        key,
        index,
        productId: product.id,
        title: variation ? `${product.title} (${variation.label})` : product.title,
        variation: variationKey || '',
        quantity: Math.min(maxQty, quantity),
        unitMinor,
        modifiers,
        selection: JSON.parse(JSON.stringify(selection)),
      });
    }
    resetRequestId();
    renderCart();
    return true;
  }
  function setQuantity(key, quantity) {
    const line = cart.get(key);
    if (!line) return;
    const maxQty = maxQuantityFor(products[line.index], line.variation);
    const next = Math.max(0, Math.min(maxQty, quantity));
    if (next === 0) cart.delete(key); else line.quantity = next;
    resetRequestId();
    renderCart();
  }
  function renderCartBar() {
    const count = cartCount();
    const formatted = new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : locale).format(count);
    const bar = document.getElementById('cart-bar');
    if (bar) {
      const wasHidden = bar.hidden;
      bar.hidden = !orderingEnabled || count === 0;
      document.body.classList.toggle('has-cart-bar', orderingEnabled && count > 0);
      if (orderingEnabled && count > 0 && wasHidden) animateReveal([bar], { y: 16, scale: 0.98, duration: 0.34, stagger: 0 });
      const countNode = document.getElementById('cart-count');
      const totalNode = document.getElementById('cart-total');
      if (countNode) countNode.textContent = formatted;
      if (totalNode) totalNode.textContent = price(cartTotal());
    }
    const sideBadge = document.getElementById('sidebar-cart-count');
    if (sideBadge) {
      sideBadge.hidden = !orderingEnabled || count === 0;
      sideBadge.textContent = formatted;
    }
    const mobileBtn = document.getElementById('mobile-cart-btn');
    const mobileBadge = document.getElementById('mobile-cart-count');
    if (mobileBtn) mobileBtn.hidden = !orderingEnabled || count === 0;
    if (mobileBadge) mobileBadge.textContent = formatted;
  }
  function renderCartLines() {
    const list = document.getElementById('cart-lines');
    if (!list) return;
    list.hidden = cart.size === 0;
    list.replaceChildren(...[...cart.values()].map((line) => {
      const item = document.createElement('li');
      item.className = 'cart-line';
      item.dataset.key = line.key;
      const body = document.createElement('div');
      body.className = 'cart-line__body';
      const title = document.createElement('strong');
      title.className = 'cart-line__title';
      title.textContent = line.title;
      body.append(title);
      const choice = (line.modifiers || []).map((modifier) => {
        const group = (products[line.index]?.modifiers || []).find((candidate) => candidate.sourceId === modifier.groupId);
        const labels = modifier.optionIds.map((id) => group?.options.find((option) => option.sourceId === id)?.label).filter(Boolean);
        return labels.join(locale === 'fa' ? '، ' : ', ');
      }).filter(Boolean).join(' · ');
      if (choice) { const span = document.createElement('span'); span.className = 'cart-line__choice'; span.textContent = choice; body.append(span); }
      const stepper = document.createElement('div');
      stepper.className = 'cart-line__qty';
      const fewer = document.createElement('button');
      fewer.type = 'button'; fewer.dataset.cartStep = '-1'; fewer.textContent = '−'; fewer.setAttribute('aria-label', `${t.fewer}: ${line.title}`);
      const value = document.createElement('output');
      value.textContent = new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : locale).format(line.quantity);
      const more = document.createElement('button');
      more.type = 'button'; more.dataset.cartStep = '1'; more.textContent = '+'; more.setAttribute('aria-label', `${t.more}: ${line.title}`);
      stepper.append(fewer, value, more);
      const total = document.createElement('span');
      total.className = 'cart-line__total';
      total.textContent = price(line.unitMinor * line.quantity);
      item.append(body, stepper, total);
      return item;
    }));
  }
  function renderCart() {
    renderCartBar();
    renderCartLines();
    if (checkout?.open && checkoutMode === 'cart') {
      renderCartSummary();
      if (cart.size === 0) checkout.close();
    }
  }
  document.addEventListener('click', (event) => {
    const step = event.target.closest('[data-cart-step]');
    if (!step) return;
    const key = step.closest('.cart-line')?.dataset.key;
    const line = key ? cart.get(key) : null;
    if (!line) return;
    setQuantity(key, line.quantity + Number(step.dataset.cartStep));
  });
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action="open-cart"]');
    if (!btn) return;
    openCart(btn);
  });
  renderCart();

  if (!detail || !checkout || !form) return;

  /* --------------------------- add-ons in the sheet ----------------------- */
  function renderModifiers(product) {
    const container = $('#detail-modifiers');
    const groups = product.modifiers || [];
    container.hidden = !groups.length;
    detailSelection = {};
    container.replaceChildren(...groups.map((group) => {
      const fieldset = document.createElement('fieldset');
      fieldset.className = 'modifier';
      fieldset.dataset.group = group.sourceId;
      const legend = document.createElement('legend');
      legend.textContent = group.label;
      const hint = document.createElement('span');
      hint.className = 'modifier__hint';
      hint.textContent = group.maxSelections === 1 ? t.chooseOne : t.chooseAny;
      if (group.minSelections > 0) {
        const required = document.createElement('span');
        required.className = 'modifier__required';
        required.textContent = t.required;
        legend.append(' ', required);
      }
      legend.append(' ', hint);
      fieldset.append(legend);
      const single = group.maxSelections === 1 && group.minSelections >= 1;
      group.options.forEach((option) => {
        const label = document.createElement('label');
        label.className = 'modifier__option';
        const input = document.createElement('input');
        input.type = single ? 'radio' : 'checkbox';
        input.name = `modifier-${group.sourceId}`;
        input.value = option.sourceId;
        const text = document.createElement('span');
        text.className = 'modifier__label';
        text.textContent = option.label;
        label.append(input, text);
        if (option.priceLabel) {
          const add = document.createElement('span');
          add.className = 'modifier__delta';
          add.textContent = option.priceLabel;
          label.append(add);
        }
        fieldset.append(label);
      });
      return fieldset;
    }));
    for (const group of groups) detailSelection[group.sourceId] = [];
  }

  function selectionFromDetail() {
    const selection = {};
    for (const group of products[activeIndex]?.modifiers || []) {
      selection[group.sourceId] = [...detail.querySelectorAll(`input[name="modifier-${CSS.escape(group.sourceId)}"]:checked`)].map((input) => input.value);
    }
    return selection;
  }

  function syncModifierLimits() {
    const product = products[activeIndex];
    if (!product) return;
    for (const group of product.modifiers || []) {
      const inputs = [...detail.querySelectorAll(`input[name="modifier-${CSS.escape(group.sourceId)}"]`)];
      const checked = inputs.filter((input) => input.checked).length;
      for (const input of inputs) {
        if (input.type === 'checkbox' && group.maxSelections > 1) input.disabled = !input.checked && checked >= group.maxSelections;
      }
    }
  }

  detail.addEventListener('change', (event) => {
    const input = event.target.closest('.modifier input');
    if (!input) return;
    detailSelection = selectionFromDetail();
    syncModifierLimits();
    const product = products[activeIndex];
    const error = $('.detail__modifier-error');
    const problems = (product?.modifiers || []).filter((group) => (detailSelection[group.sourceId] || []).length < group.minSelections);
    error.hidden = !problems.length;
    error.textContent = problems.length ? `${t.modifierRequired} (${problems.map((group) => group.label).join(' · ')})` : '';
    updateVariation();
  });

  /* ------------------------------- detail sheet --------------------------- */
  function currentVariation() {
    const product = products[activeIndex];
    const key = $('#detail-variation').value || product?.selectedVariation;
    return product?.variations.find((v) => v.key === key);
  }

  function updateVariation() {
    const product = products[activeIndex];
    if (!product) return;
    const variation = currentVariation();
    const stock = product.type === 'variable' ? variation?.available : product.stock;
    const base = product.type === 'variable' && variation ? (variation.priceMinor ?? product.priceMinor ?? 0) : (product.priceMinor || 0);
    const withAddons = base + selectionDelta(product, detailSelection);
    const label = product.usesCart || product.modifiers.length ? price(withAddons * detailQuantity) : (variation?.price || product.price);
    setText('.detail__price-amount', label);
    $('.detail__compare').hidden = !product.compareAt || product.type === 'variable' || Boolean(product.modifiers.length);
    setText('.detail__compare', product.compareAt);
    const complete = selectionComplete(product, detailSelection);
    const cta = $('.detail__cta');
    if (cta) {
      cta.hidden = !orderingEnabled && !product.externalUrl;
      cta.disabled = (!orderingEnabled && !product.externalUrl) || !product.canBuy || stock === 0 || (product.usesCart && !complete);
      const ctaSpan = cta.querySelector('span');
      if (ctaSpan) ctaSpan.textContent = stock === 0 ? t.soldOut : product.externalUrl ? (product.buttonText || t.external) : product.usesCart ? t.addToOrder : t.order;
    }
    setText('.detail__stock', stock === 0 ? t.soldOut : '');
    const stage = $('.detail__stage');
    const image = variation?.image || product.largeImage || product.image;
    if (image) {
      const img = document.createElement('img');
      img.src = image; img.alt = product.title || ''; img.className = 'detail__photo'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
      stage.replaceChildren(img);
    } else {
      const fallback = document.querySelector(`.item[data-index="${activeIndex}"] .dish-fallback`);
      if (fallback) stage.replaceChildren(fallback.cloneNode(true));
      else stage.replaceChildren();
    }
  }

  function fill(index) {
    activeIndex = index;
    const p = products[index];
    if (!p) return;
    detailQuantity = 1;
    setText('#detail-name', p.title);
    setText('#detail-desc', p.description || p.summary);
    setText('.detail__num', p.num);
    setText('.detail__cat', p.category);
    setText('.detail__ghost', p.num);
    $('.detail__notes').replaceChildren(...p.notes.map((note) => { const li = document.createElement('li'); li.textContent = note; return li; }));
    $('.detail__notes').hidden = !p.notes.length;
    $('[data-stat="prepTime"]').hidden = !p.prepTime;
    $('[data-stat="calories"]').hidden = !p.calories;
    $('.detail__stats').hidden = !p.prepTime && !p.calories;
    setText('[data-field="prepTime"]', p.prepTime);
    setText('[data-field="calories"]', p.calories);
    $('.detail__variation').hidden = p.type !== 'variable';
    const select = $('#detail-variation');
    select.replaceChildren(...p.variations.map((v) => { const option = document.createElement('option'); option.value = v.key; option.textContent = `${v.label} — ${v.price}${v.available === 0 ? ` (${t.soldOut})` : ''}`; return option; }));
    select.value = p.selectedVariation;
    renderModifiers(p);
    $('#detail-qty').hidden = !orderingEnabled || !p.usesCart;
    $('#detail-quantity').textContent = new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : locale).format(detailQuantity);
    $('.detail__modifier-error').hidden = true;
    $('.detail__permalink').href = p.href;
    setText('[role="status"]', '');
    updateVariation();
    const scrollBox = $('.detail__scroll') || $('.detail__body');
    if (scrollBox) scrollBox.scrollTop = 0;
  }

  function openDetail(index, trigger) {
    if (!products[index]) return;
    if (gsap) gsap.killTweensOf(detail.querySelector('.detail__sheet'));
    clearTimeout(closeTimer); closing = false; detail.classList.remove('is-closing');
    detailTrigger = trigger;
    fill(index);
    if (!detail.open) {
      detail.showModal();
      animateDialogIn(detail);
    }
    document.body.classList.add('has-dialog');
    $('.detail__close').focus({ preventScroll: true });
  }

  function closeDetail(immediate = false) {
    if (!detail.open || closing) return;
    if (immediate) {
      if (gsap) gsap.killTweensOf(detail.querySelector('.detail__sheet'));
      detail.close();
      return;
    }
    closing = true;
    if (canAnimate()) {
      animateDialogOut(detail, () => detail.close());
      return;
    }
    detail.classList.add('is-closing');
    closeTimer = setTimeout(() => detail.close(), reduceMotion.matches ? 150 : 280);
  }

  $('.detail__close').addEventListener('click', () => closeDetail());
  detail.addEventListener('cancel', (event) => { event.preventDefault(); closeDetail(); });
  detail.addEventListener('click', (event) => { if (event.target === detail) closeDetail(); });
  detail.addEventListener('close', () => {
    if (detail.open) return;
    closing = false; detail.classList.remove('is-closing');
    const panel = detail.querySelector('.detail__sheet');
    if (gsap && panel) {
      gsap.killTweensOf(panel);
      gsap.set(panel, { clearProps: 'transform,opacity,visibility' });
    }
    if (!checkout.open) document.body.classList.remove('has-dialog');
    if (!checkout.open && detailTrigger?.isConnected) detailTrigger.focus({ preventScroll: true });
  });
  $('#detail-variation').addEventListener('change', updateVariation);
  detail.addEventListener('click', (event) => {
    const step = event.target.closest('#detail-qty [data-step]');
    if (!step) return;
    const maxQty = maxQuantityFor(products[activeIndex], currentVariation()?.key || '');
    detailQuantity = Math.max(1, Math.min(maxQty, detailQuantity + Number(step.dataset.step)));
    $('#detail-quantity').textContent = new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : locale).format(detailQuantity);
    updateVariation();
  });

  document.querySelectorAll('.menu-grid .item').forEach((item) => {
    const index = Number(item.dataset.index);
    item.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openDetail(index, item);
    });
    item.addEventListener('keydown', (event) => {
      if (event.key === ' ') { event.preventDefault(); openDetail(index, item); }
    });
  });

  /* ------------------------------ the checkout ---------------------------- */
  function paymentMethods(methods) {
    const container = document.getElementById('payment-methods');
    const list = Array.isArray(methods) ? methods : [];
    container.closest('fieldset').hidden = !list.length;
    container.replaceChildren(...list.map((method, index) => {
      const label = document.createElement('label');
      const input = document.createElement('input'); input.type = 'radio'; input.name = 'gateway'; input.value = method.id; input.checked = index === 0;
      const text = document.createElement('span'); text.textContent = data.locale === 'fa' ? method.label : method.labelEn || method.label;
      label.append(input, text);
      if (method.mode === 'sandbox') { const badge = document.createElement('small'); badge.textContent = data.locale === 'fa' ? '(آزمایشی)' : '(sandbox)'; label.append(badge); }
      return label;
    }));
  }

  function radio(name, value, labelText, checked) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio'; input.name = name; input.value = value; input.checked = Boolean(checked);
    const text = document.createElement('span'); text.textContent = labelText;
    label.append(input, text);
    return label;
  }

  function renderServiceModes() {
    const fieldset = document.getElementById('checkout-service');
    const container = document.getElementById('service-modes');
    const hasTable = Boolean(data.tableToken);
    fieldset.hidden = false;
    container.replaceChildren(
      radio('serviceMode', 'dine_in', hasTable ? `${t.dineIn} — ${t.tableLabel}` : `${t.dineIn} · ${t.tableHint}`, hasTable),
      radio('serviceMode', 'takeaway', t.takeaway, !hasTable),
    );
    container.querySelectorAll('input[value="dine_in"]').forEach((input) => { input.disabled = !hasTable; });
  }

  function renderPaymentChoices() {
    const fieldset = document.getElementById('checkout-payment-choice');
    const container = document.getElementById('payment-choices');
    const methods = Array.isArray(data.paymentMethods) ? data.paymentMethods : [];
    const online = methods.length > 0;
    fieldset.hidden = false;
    container.replaceChildren(
      radio('paymentChoice', 'counter', t.payAtCounter, true),
      ...(online ? [radio('paymentChoice', 'online', t.payOnline, false)] : []),
    );
    paymentMethods(online ? methods : []);
    document.getElementById('payment-methods').closest('fieldset').hidden = true;
  }

  document.getElementById('payment-choices').addEventListener('change', (event) => {
    if (!event.target.closest('input[name="paymentChoice"]')) return;
    const onlineChosen = Boolean(document.querySelector('#payment-choices input[value="online"]:checked'));
    document.getElementById('payment-methods').closest('fieldset').hidden = !onlineChosen;
  });

  function renderCartSummary() {
    const node = document.getElementById('checkout-price');
    if (node) node.textContent = price(cartTotal());
    const countNode = document.getElementById('checkout-product');
    if (countNode) countNode.textContent = `${new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : locale).format(cartCount())} ${t.itemCount}`;
  }

  function openCart(trigger) {
    if (!orderingEnabled || !cart.size) return;
    cartTrigger = trigger;
    checkoutMode = 'cart';
    form.reset();
    renderCartLines();
    renderCartSummary();
    document.getElementById('checkout-error').hidden = true;
    document.getElementById('checkout-variation-field').hidden = true;
    document.getElementById('checkout-variation').disabled = true;
    document.getElementById('checkout-quantity-field').hidden = true;
    form.elements.quantity.disabled = true;
    form.elements.quantity.required = false;
    document.getElementById('checkout-coupon-field').hidden = true;
    form.elements.couponCode.disabled = true;
    renderServiceModes();
    renderPaymentChoices();
    form.querySelector('[type="submit"]').disabled = data.demo || submitting;
    form.querySelector('[type="submit"]').textContent = data.demo ? t.demoCheckout : t.submit;
    checkout.showModal();
    const scrollBox = checkout.querySelector('.checkout__scroll');
    if (scrollBox) scrollBox.scrollTop = 0;
    animateDialogIn(checkout);
    document.body.classList.add('has-dialog');
    form.elements.name.focus({ preventScroll: true });
  }

  function openCheckout(index, trigger, variationKey) {
    if (!orderingEnabled) return;
    const product = products[index];
    if (!product) return;
    if (cafe && product.usesCart) { openDetail(index, trigger); return; }
    checkoutMode = 'single';
    activeIndex = index; checkoutTrigger = trigger;
    form.reset();
    document.getElementById('cart-lines').hidden = true;
    document.getElementById('checkout-service').hidden = true;
    document.getElementById('checkout-payment-choice').hidden = true;
    document.getElementById('checkout-variation-field').hidden = product.type !== 'variable';
    document.getElementById('checkout-quantity-field').hidden = false;
    form.elements.quantity.disabled = false;
    form.elements.quantity.required = true;
    form.elements.quantity.value = '1';
    form.elements.quantity.max = String(Math.min(99, product.stock ?? 99));
    document.getElementById('checkout-coupon-field').hidden = false;
    form.elements.couponCode.disabled = false;
    document.getElementById('checkout-product').textContent = product.title;
    document.getElementById('checkout-price').textContent = product.price;
    document.getElementById('checkout-error').hidden = true;
    const select = document.getElementById('checkout-variation');
    select.disabled = product.type !== 'variable';
    select.required = product.type === 'variable';
    select.replaceChildren(...product.variations.map((v) => { const option = document.createElement('option'); option.value = v.key; option.textContent = `${v.label} — ${v.price}`; option.disabled = v.available === 0; return option; }));
    select.value = variationKey || product.selectedVariation;
    if (select.selectedOptions[0]?.disabled) select.value = product.variations.find((v) => v.available !== 0)?.key || '';
    const update = () => {
      const v = product.variations.find((row) => row.key === select.value);
      document.getElementById('checkout-price').textContent = v?.price || product.price;
      form.elements.quantity.max = String(Math.max(1, Math.min(99, (product.type === 'variable' ? v?.available : product.stock) ?? 99)));
      if (Number(form.elements.quantity.value) > Number(form.elements.quantity.max)) form.elements.quantity.value = form.elements.quantity.max;
    };
    select.onchange = update; update();
    paymentMethods(data.paymentMethods);
    form.querySelector('[type="submit"]').disabled = data.demo || submitting;
    form.querySelector('[type="submit"]').textContent = data.demo ? t.demoCheckout : t.submit;
    if (detail.open) detail.close();
    checkout.showModal();
    const scrollBox = checkout.querySelector('.checkout__scroll');
    if (scrollBox) scrollBox.scrollTop = 0;
    animateDialogIn(checkout);
    document.body.classList.add('has-dialog');
    form.elements.name.focus({ preventScroll: true });
  }

  document.addEventListener('click', (event) => {
    const buy = event.target.closest('[data-action="cart"], [data-buy-index]');
    if (!buy) return;
    event.preventDefault();
    if (!orderingEnabled) return;
    const index = Number(buy.dataset.index ?? buy.dataset.buyIndex);
    const p = products[index];
    if (!p) return;
    if (cafe && p.usesCart) {
      // If no required modifiers exist, add immediately with smooth feedback; otherwise open detail sheet
      const hasRequired = (p.modifiers || []).some((g) => g.minSelections > 0);
      if (!hasRequired && !(p.modifiers || []).length) {
        if (addToCart(index, 1, {}, p.selectedVariation || '')) {
          buy.classList.add('is-added');
          if (liveStatus) liveStatus.textContent = `${p.title}: ${t.addedBtn}`;
          setTimeout(() => buy.classList.remove('is-added'), 700);
        }
        return;
      }
      openDetail(index, buy);
      return;
    }
    openCheckout(index, buy, buy.dataset.variation);
  });

  $('.detail__cta').addEventListener('click', () => {
    const p = products[activeIndex];
    if (!p) return;
    if (p.externalUrl) { window.location.assign(p.externalUrl); return; }
    if (!orderingEnabled) return;
    if (p.type === 'grouped' && p.grouped[0]) { window.location.assign(p.grouped[0].href); return; }
    if (!cafe || !p.usesCart) { openCheckout(activeIndex, $('.detail__cta'), currentVariation()?.key); return; }
    const selection = selectionFromDetail();
    if (!addToCart(activeIndex, detailQuantity, selection, currentVariation()?.key || '')) return;
    closeDetail(true);
    openCart($('.detail__cta'));
  });

  const productPageVariation = document.getElementById('product-page-variation');
  productPageVariation?.addEventListener('change', () => {
    const p = products[0]; const variation = p?.variations.find((v) => v.key === productPageVariation.value);
    if (variation) {
      document.querySelector('.product-page__price').textContent = variation.price;
      const buy = document.querySelector('[data-buy-index="0"]');
      if (buy) { buy.dataset.variation = variation.key; buy.disabled = variation.available === 0; buy.textContent = variation.available === 0 ? t.soldOut : t.order; }
    }
  });

  function closeCheckout() {
    if (submitting || checkoutClosing || !checkout.open) return;
    checkoutClosing = true;
    animateDialogOut(checkout, () => {
      if (checkout.open) checkout.close();
    });
  }
  checkout.querySelector('.checkout__close').addEventListener('click', closeCheckout);
  checkout.addEventListener('cancel', (event) => { event.preventDefault(); closeCheckout(); });
  checkout.addEventListener('click', (event) => { if (event.target === checkout) closeCheckout(); });
  checkout.addEventListener('close', () => {
    checkoutClosing = false;
    const panel = checkout.querySelector('.checkout__panel');
    if (gsap && panel) {
      gsap.killTweensOf(panel);
      gsap.set(panel, { clearProps: 'transform,opacity,visibility' });
    }
    document.body.classList.remove('has-dialog');
    if (checkoutTrigger?.isConnected) checkoutTrigger.focus({ preventScroll: true });
    else if (cartTrigger?.isConnected) cartTrigger.focus({ preventScroll: true });
  });

  function showError(message) {
    const error = document.getElementById('checkout-error'); error.textContent = message || t.error; error.hidden = false;
  }

  function cartBody() {
    const fields = new FormData(form);
    const text = (name) => String(fields.get(name) || '').trim();
    const serviceMode = text('serviceMode') || 'takeaway';
    const paymentChoice = text('paymentChoice') || 'counter';
    const gateway = text('gateway');
    return {
      items: [...cart.values()].map((line) => ({
        product: line.productId,
        quantity: line.quantity,
        ...(line.variation ? { variation: line.variation } : {}),
        ...(line.modifiers.length ? { modifiers: line.modifiers } : {}),
      })),
      name: text('name'),
      phone: text('phone'),
      company: '',
      checkoutRequestId: pendingRequestId,
      serviceMode,
      ...(serviceMode === 'dine_in' && data.tableToken ? { tableToken: data.tableToken } : {}),
      paymentChoice,
      ...(paymentChoice === 'online' && gateway ? { gateway } : {}),
      locale,
      ...(text('email') ? { email: text('email') } : {}),
      ...(text('note') ? { note: text('note') } : {}),
    };
  }

  function legacyBody(product) {
    const fields = new FormData(form);
    const text = (name) => String(fields.get(name) || '').trim();
    return {
      product: product.id,
      quantity: Number(text('quantity')),
      name: text('name'),
      phone: text('phone'),
      company: '',
      ...(product.type === 'variable' ? { variation: text('variation') } : {}),
      ...(text('couponCode') ? { couponCode: text('couponCode') } : {}),
      ...(text('email') ? { email: text('email') } : {}),
      ...(text('note') ? { note: text('note') } : {}),
      ...(text('gateway') ? { gateway: text('gateway') } : {}),
    };
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting || data.demo || data.showcase || !orderingEnabled || !form.reportValidity()) return;
    const useCart = checkoutMode === 'cart' && cart.size > 0;
    const product = products[activeIndex];
    if (!useCart && !product) return;
    if (useCart) {
      const fields = new FormData(form);
      const serviceMode = String(fields.get('serviceMode') || 'takeaway').trim();
      const paymentChoice = String(fields.get('paymentChoice') || 'counter').trim();
      const signature = [
        serviceMode,
        paymentChoice,
        ...[...cart.values()].map((line) => `${line.key}x${line.quantity}`).sort(),
      ].join(';');
      if (!pendingRequestId || pendingSignature !== signature) {
        pendingRequestId = randomId();
        pendingSignature = signature;
      }
    }
    const body = useCart ? cartBody() : legacyBody(product);
    submitting = true;
    const submit = form.querySelector('[type="submit"]'); submit.disabled = true; submit.textContent = t.sending;
    checkout.querySelector('.checkout__close').disabled = true;
    form.setAttribute('aria-busy', 'true');
    document.getElementById('checkout-error').hidden = true;
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'omit',
      });
      const result = await response.json().catch(() => null);
      if (!response.ok && Array.isArray(result?.methods)) paymentMethods(result.methods);
      const target = result?.redirectUrl || result?.confirmationUrl;
      const accepted = result?.ok === true || (response.status === 503 && result?.pending === true);
      if (accepted && typeof target === 'string' && target) {
        if (useCart) { cart.clear(); renderCart(); resetRequestId(); }
        const url = new URL(target, location.origin);
        const localPath = url.origin === location.origin ? url.pathname.replace(/^\/+/, '/') : null;
        const receiptPath = localPath?.replace(/^\/(fa|en)(?=\/)/, '') || '';
        if (url.origin === location.origin && (receiptPath === '/checkout' || receiptPath.startsWith('/checkout/'))) {
          window.location.assign(url.pathname + url.search); return;
        }
        if (url.origin !== location.origin && url.protocol === 'https:') { window.location.assign(url.href); return; }
        showError(t.error);
      } else if (result?.ok === true) {
        // Honeypot 200 without receipt URL is treated as a failure so the form stays open.
        console.warn('checkout: ok response without a receipt target', typeof result?.message === 'string' ? result.message.slice(0, 120) : '');
        showError(t.error);
      } else {
        const retryAfter = response.status === 429 ? Number.parseInt(response.headers.get('retry-after') || '', 10) : NaN;
        const rateMsg = Number.isFinite(retryAfter) && retryAfter > 0
          ? (data.locale === 'fa' ? `درخواست‌ها زیاد است. لطفاً ${new Intl.NumberFormat('fa-IR').format(retryAfter)} ثانیه صبر کنید.` : `Too many requests. Please wait ${retryAfter} seconds.`)
          : (data.locale === 'fa' ? 'کمی صبر کنید و دوباره تلاش کنید.' : 'Please wait a moment and try again.');
        showError(result?.message || (response.status === 429 ? rateMsg : t.error));
      }
    } catch { showError(t.error); }
    finally {
      submitting = false; submit.disabled = false; submit.textContent = t.submit;
      checkout.querySelector('.checkout__close').disabled = false;
      form.removeAttribute('aria-busy');
    }
  });

  document.querySelectorAll('.cms-form').forEach((cmsForm) => {
    cmsForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (data.demo || data.showcase) {
        cmsForm.querySelector('.form-status').textContent = data.showcase ? (t.showcaseFormDisabled || t.showcaseBanner) : t.demoCheckout;
        return;
      }
      if (!cmsForm.reportValidity()) return;
      const button = cmsForm.querySelector('[type="submit"]');
      if (button.disabled) return;
      button.disabled = true;
      const status = cmsForm.querySelector('.form-status'); status.textContent = t.sending;
      const fields = new FormData(cmsForm);
      const submissionData = [...new Set(fields.keys())].map((field) => ({ field, value: fields.getAll(field).length > 1 ? fields.getAll(field) : fields.get(field) }));
      try {
        const response = await fetch('/api/form-submissions', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ form: cmsForm.dataset.formId, submissionData }),
          credentials: 'omit',
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.message || t.error);
        const confirmation = cmsForm.querySelector('template[data-confirmation]');
        status.replaceChildren(confirmation ? confirmation.content.cloneNode(true) : document.createTextNode(t.formSuccess));
        cmsForm.reset();
        if (cmsForm.dataset.confirmationType === 'redirect' && cmsForm.dataset.redirect) window.location.assign(cmsForm.dataset.redirect);
      } catch (error) { status.textContent = error.message || t.error; }
      finally { button.disabled = false; }
    });
  });
})();
