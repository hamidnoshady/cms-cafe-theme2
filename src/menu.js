/**
 * Café menu rules, mirrored from the CMS (`src/lib/cafe-menu.ts`).
 *
 * The preview in this theme is never authoritative: checkout re-reads every
 * product and re-validates availability and modifiers. These helpers exist so
 * the rendered menu and the cart agree with what checkout will accept.
 */

export const MAX_MENU_SELECTIONS = 999;

export const TABLE_TOKEN_PATTERN = /^[A-Za-z0-9._~:/+-]{8,512}$/;
export const isTableToken = (value) => typeof value === 'string' && TABLE_TOKEN_PATTERN.test(value);

export const MENU_LIMIT_MAX = 100;

const asInt = (value) => (Number.isSafeInteger(value) ? value : null);

/** Returns true if an active required modifier group cannot be satisfied (e.g. all options retired or empty). */
export function hasUnorderableRequiredGroup(product) {
  for (const raw of product?.modifierGroups ?? []) {
    if (!raw || typeof raw !== 'object' || raw.active === false) continue;
    const min = asInt(raw.minSelections) ?? 0;
    if (min <= 0) continue;
    const activeCount = (raw.options ?? [])
      .filter((option) => option && typeof option === 'object' && option.active !== false)
      .filter((option) => typeof option.sourceId === 'string' && option.sourceId && typeof option.label === 'string' && option.label)
      .filter((option) => Number.isSafeInteger(option.priceDelta)).length;
    if (activeCount < min) return true;
  }
  return false;
}

/** `available` | `sold_out` | `unavailable`, matching CMS `src/lib/cafe-menu.ts`. */
export function menuState(product) {
  if (!product || typeof product !== 'object') return 'unavailable';
  if (product.menuAvailability === 'sold_out') return 'sold_out';
  if (product.menuAvailability && product.menuAvailability !== 'available') return 'unavailable';
  if (product.trackInventory) {
    const inventory = asInt(product.inventory);
    if (inventory === null || inventory < 0) return 'unavailable';
    if (inventory === 0) return 'sold_out';
  }
  if (hasUnorderableRequiredGroup(product)) return 'unavailable';
  return 'available';
}

export function menuSort(items) {
  return [...items].sort((a, b) => {
    const byOrder = (a.menuOrder ?? 0) - (b.menuOrder ?? 0);
    if (byOrder) return byOrder;
    const left = String(a.menuSourceId ?? a.sourceId ?? a.id ?? '');
    const right = String(b.menuSourceId ?? b.sourceId ?? b.id ?? '');
    return left < right ? -1 : left > right ? 1 : 0;
  });
}

export function categoryOf(product) {
  const terms = (product?.terms ?? []).filter((term) => typeof term === 'object' && term);
  const menuTerm = terms.find((term) => term.menuSourceSystem) ?? terms[0];
  if (!menuTerm) return { name: '', order: 0, id: '' };
  return { name: menuTerm.name || '', order: asInt(menuTerm.menuOrder) ?? 0, id: String(menuTerm.id ?? '') };
}

export function menuGroupsFor(products) {
  return [...products].sort((a, b) => {
    const left = categoryOf(a);
    const right = categoryOf(b);
    if (left.order !== right.order) return left.order - right.order;
    if (left.name !== right.name) return left.name.localeCompare(right.name, 'fa');
    const byItemOrder = (a.menuOrder ?? 0) - (b.menuOrder ?? 0);
    if (byItemOrder) return byItemOrder;
    return String(a.menuSourceId ?? a.id ?? '').localeCompare(String(b.menuSourceId ?? b.id ?? ''));
  });
}

export function activeModifierGroups(product) {
  const groups = [];
  for (const raw of product?.modifierGroups ?? []) {
    if (!raw || typeof raw !== 'object' || raw.active === false) continue;
    if (typeof raw.sourceId !== 'string' || !raw.sourceId) continue;
    const options = (raw.options ?? [])
      .filter((option) => option && typeof option === 'object' && option.active !== false)
      .filter((option) => typeof option.sourceId === 'string' && option.sourceId && typeof option.label === 'string' && option.label)
      .filter((option) => Number.isSafeInteger(option.priceDelta))
      .sort((a, b) => (a.menuOrder ?? 0) - (b.menuOrder ?? 0) || String(a.sourceId).localeCompare(String(b.sourceId)));
    if (!options.length) continue;
    if (typeof raw.label !== 'string' || !raw.label) continue;
    const max = Math.min(Math.max(asInt(raw.maxSelections) ?? 1, 1), options.length, MAX_MENU_SELECTIONS);
    const min = Math.min(Math.max(asInt(raw.minSelections) ?? 0, 0), max);
    groups.push({
      sourceId: raw.sourceId,
      label: raw.label,
      minSelections: min,
      maxSelections: max,
      menuOrder: asInt(raw.menuOrder) ?? 0,
      options: options.map((option) => ({
        sourceId: option.sourceId,
        label: option.label,
        priceDelta: option.priceDelta,
        menuOrder: asInt(option.menuOrder) ?? 0,
      })),
    });
  }
  return groups.sort((a, b) => a.menuOrder - b.menuOrder || a.sourceId.localeCompare(b.sourceId));
}

export function needsCart(product) {
  return Boolean(product?.menuSourceSystem) || activeModifierGroups(product).length > 0;
}

export function selectionDelta(groups, selection) {
  let delta = 0;
  for (const group of groups) {
    const chosen = selection?.[group.sourceId];
    const ids = Array.isArray(chosen) ? chosen : [];
    for (const id of ids) {
      const option = group.options.find((candidate) => candidate.sourceId === id);
      if (option) delta += option.priceDelta;
    }
  }
  return delta;
}

export function selectionProblems(groups, selection) {
  const problems = [];
  for (const group of groups) {
    const chosen = selection?.[group.sourceId];
    const count = Array.isArray(chosen) ? chosen.length : 0;
    if (count < group.minSelections) problems.push({ group, kind: 'min' });
    else if (count > group.maxSelections) problems.push({ group, kind: 'max' });
  }
  return problems;
}
