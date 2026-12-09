import { formatPrice, formatNumber, formatDate, toLocaleDigits } from '@eshobe/site-runtime';
import { escapeHtml as e, verifyReceipt } from './security.js';
import { UUID, relationId } from './routing.js';

export async function renderReceipt(ctx, orderId, params) {
  const { site, client, config, t, locale } = ctx;
  if (!orderId || !UUID.test(orderId) || !verifyReceipt(config.receiptSecret, site.id, orderId, params.get('r'))) return null;
  // Signature verification happens BEFORE the credentialed order read.
  let result;
  try {
    result = await client.list('orders', { where: { id: { equals: orderId }, site: { equals: site.id } }, locale, depth: 0, limit: 1 }, { cache: false });
  } catch { return null; }
  const order = result.docs[0];
  if (!order || String(relationId(order.site)) !== String(site.id)) return null;
  const money = (value) => formatPrice(Number(value ?? 0), order.currency, locale);
  const items = order.items?.length ? order.items : [{ productTitle: order.productTitle, quantity: order.quantity, unitPrice: order.unitPrice, total: order.total ?? order.subtotal }];
  const row = (label, value, cls = '') => `<div class="receipt-row ${cls}"><dt>${e(label)}</dt><dd>${e(value)}</dd></div>`;
  let instructions = '';
  if (order.status !== 'paid') {
    try {
      const store = await client.list('store', { locale, limit: 1 }, { cache: false });
      instructions = store.docs[0]?.paymentInstructions || '';
    } catch { /* Payment instructions are optional */ }
  }
  const status = t[order.status] || order.status;
  // Two-axis state: payment status AND café fulfilment.
  // Never render tableToken on the receipt — only `cafe.tableLabel` if staff supplied one.
  const cafe = order.cafe && typeof order.cafe === 'object' ? order.cafe : null;
  const fulfilment = typeof cafe?.fulfillment === 'string' ? cafe.fulfillment : null;
  const paymentProvider = order.payment?.provider || cafe?.paymentChoice || '';
  const isCounterPayment = paymentProvider === 'counter';
  const paymentChoiceLabel = isCounterPayment
    ? t.payAtCounter
    : cafe?.paymentChoice === 'online' ? t.payOnline : null;
  const fulfilmentLabel = {
    awaiting_approval: t.fulfilAwaiting,
    accepted: t.fulfilAccepted,
    preparing: t.fulfilPreparing,
    ready: t.fulfilReady,
    served: t.fulfilServed,
    rejected: t.fulfilRejected,
    cancelled: t.fulfilCancelled,
  }[fulfilment] || null;
  const serviceLabel = cafe?.serviceMode === 'dine_in'
    ? `${t.dineIn}${cafe.tableLabel ? ` — ${cafe.tableLabel}` : ''}`
    : cafe?.serviceMode === 'takeaway' ? t.takeaway : null;
  const cafeNote = fulfilment === 'rejected' ? t.rejectedNote
    : fulfilment === 'cancelled' ? t.cancelledNote
    : fulfilment === 'awaiting_approval' ? t.awaitingNote
    : order.status === 'paid' ? t.paidNote
    : isCounterPayment ? t.counterNote : t.pendingNote;
  const rejectionReason = fulfilment === 'rejected' && typeof cafe?.fulfillmentReason === 'string'
    ? cafe.fulfillmentReason.trim()
    : '';
  const isActiveFulfilment = ['awaiting_approval', 'accepted', 'preparing', 'ready'].includes(fulfilment || '');

  const renderItemModifiers = (item) => {
    const mods = Array.isArray(item.modifiers) ? item.modifiers : [];
    if (!mods.length) return '';
    const labels = mods.flatMap((m) => {
      if (!m || typeof m !== 'object') return [];
      const fromOptions = (m.options ?? m.selectedOptions ?? [])
        .map((o) => (typeof o === 'string' ? o : (o?.label || o?.name)))
        .filter(Boolean);
      if (fromOptions.length) return fromOptions;
      if (Array.isArray(m.optionLabels)) return m.optionLabels.filter(Boolean);
      if (typeof m.label === 'string' && m.label) return [m.label];
      return [];
    });
    return labels.length ? `<small class="receipt-line__mods">${e(labels.join(' · '))}</small>` : '';
  };

  const body = `<article class="receipt">
    <div class="receipt__badges">
      <div class="receipt__status" data-status="${e(order.status)}"${fulfilment ? ` data-fulfilment="${e(fulfilment)}"` : ''}>${e(status)}</div>
      ${fulfilmentLabel ? `<div class="receipt__fulfilment receipt__fulfilment--${e(fulfilment)}">${e(fulfilmentLabel)}</div>` : ''}
    </div>
    <p class="receipt__lead">${e(cafeNote)}</p>
    ${rejectionReason ? `<p class="receipt-reason" data-rejection-reason>${e(t.rejectionReason)}: ${e(rejectionReason)}</p>` : ''}
    ${params.get('m') === 'failed' ? `<p class="notice notice--error">${e(t.failedPayment)}</p>` : ''}
    <dl class="receipt-meta">
      ${row(t.reference, toLocaleDigits(String(order.reference || order.id), locale))}
      ${row(t.status, status)}
      ${fulfilmentLabel ? row(t.fulfillment, fulfilmentLabel) : ''}
      ${serviceLabel ? row(t.serviceMode, serviceLabel) : ''}
      ${paymentChoiceLabel ? row(t.payment, paymentChoiceLabel) : ''}
      ${order.createdAt ? row(ctx.locale === 'fa' ? 'تاریخ' : 'Date', formatDate(order.createdAt, locale)) : ''}
      ${row(t.name, order.buyer?.name)}
      ${row(t.phone, toLocaleDigits(order.buyer?.phone || '', locale))}
    </dl>
    <div class="receipt-lines">
      ${items.map((item) => `<div class="receipt-line">
        <div>
          <strong>${e(item.productTitle)}</strong>
          ${item.variationLabel ? `<small>${e(item.variationLabel)}</small>` : ''}
          ${renderItemModifiers(item)}
          <small>${e(t.quantity)}: ${e(formatNumber(item.quantity, locale))} · ${e(money(item.unitPrice))}</small>
        </div>
        <strong>${e(money(item.total ?? item.subtotal))}</strong>
      </div>`).join('')}
    </div>
    <dl class="receipt-totals">
      ${row(t.subtotal, money(order.subtotal))}
      ${Number(order.discountTotal) ? row(`${t.discount}${order.coupons?.length ? ` (${order.coupons.map((c) => c.code).join(', ')})` : ''}`, `−${money(order.discountTotal)}`) : ''}
      ${Number(order.shippingTotal) ? row(t.shipping, money(order.shippingTotal)) : ''}
      ${Number(order.taxTotal) ? row(t.tax, money(order.taxTotal)) : ''}
      ${(order.fees ?? []).map((fee) => row(fee.label || fee.name || t.fees, money(fee.total))).join('')}
      ${row(t.total, money(order.total), 'receipt-total')}
    </dl>
    ${isActiveFulfilment ? `<div class="cms-actions"><a class="cms-button receipt__refresh" href="">${e(t.refreshStatus)}</a></div>` : ''}
    ${order.status !== 'paid' && !isCounterPayment && instructions && fulfilment !== 'rejected' && fulfilment !== 'cancelled' ? `<section class="receipt-instructions"><h2>${e(t.instructions)}</h2><p>${e(instructions)}</p></section>` : ''}
    ${order.buyer?.note ? `<section class="receipt-instructions"><h2>${e(t.note)}</h2><p>${e(order.buyer.note)}</p></section>` : ''}
  </article>`;
  return { body, title: t.receipt };
}
