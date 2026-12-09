import { escapeHtml as e } from './security.js';
import { formatNumber, toLocaleDigits } from '@eshobe/site-runtime';
import { lexical, hasWhyParsehMarker, truncateLexicalAtMarker } from './lexical.js';
import { imageHtml } from './media.js';
import { linkUrl, relationId, safeUrl } from './routing.js';

const intro = (block) => `${block.heading ? `<h2>${e(block.heading)}</h2>` : ''}${block.intro ? `<p class="cms-intro">${e(block.intro)}</p>` : ''}`;
const columns = (block) => ['2', '3', '4'].includes(String(block.columns)) ? String(block.columns) : '3';
const link = (value, ctx, label) => {
  const href = linkUrl(value, ctx.site, ctx.locale);
  return href ? `<a class="cms-button" href="${e(href)}"${value?.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${e(value?.label || label || ctx.t.details)}</a>` : '';
};

export async function renderBlockWithCut(block, ctx) {
  if (!block) return { html: '', cut: false };
  if (hasWhyParsehMarker(block.heading) || hasWhyParsehMarker(block.intro) || hasWhyParsehMarker(block.title)) {
    return { html: '', cut: true };
  }
  if (!ctx.site.blocks?.includes(block.blockType)) {
    if (block.blockType) console.warn(`Unsupported CMS block: ${block.blockType}`);
    return { html: '', cut: false };
  }
  const b = block;
  let content = '';
  let cut = false;
  switch (b.blockType) {
    case 'content': {
      const cols = [];
      for (const col of b.columns ?? []) {
        const rich = truncateLexicalAtMarker(col.richText);
        if (rich.cut) {
          cut = true;
          if (rich.value) cols.push(`<div class="cms-column cms-column--${e(col.size || 'full')}">${lexical(rich.value, ctx)}</div>`);
          break;
        }
        if (col.enableLink && hasWhyParsehMarker(col.link?.label)) {
          cut = true;
          const bodyHtml = lexical(col.richText, ctx);
          if (bodyHtml) cols.push(`<div class="cms-column cms-column--${e(col.size || 'full')}">${bodyHtml}</div>`);
          break;
        }
        cols.push(`<div class="cms-column cms-column--${e(col.size || 'full')}">${lexical(col.richText, ctx)}${col.enableLink ? link(col.link, ctx) : ''}</div>`);
      }
      if (cols.length) content = `<div class="cms-content-columns">${cols.join('')}</div>`;
      break;
    }
    case 'mediaBlock':
      if (hasWhyParsehMarker(b.caption) || hasWhyParsehMarker(b.media?.alt) || hasWhyParsehMarker(b.media?.caption)) {
        return { html: '', cut: true };
      }
      content = `<figure class="cms-media cms-media--${e(b.size || 'content')}" data-aspect="${e(b.aspect || 'auto')}">${imageHtml(b.media, ctx.site, b.caption)}${b.caption ? `<figcaption>${e(b.caption)}</figcaption>` : ''}</figure>`;
      break;
    case 'cta': {
      const rich = truncateLexicalAtMarker(b.richText);
      if (rich.cut) {
        cut = true;
        if (rich.value) content = `<div class="cms-cta">${lexical(rich.value, ctx)}</div>`;
        break;
      }
      const rawLinks = b.links ?? [];
      const linkCutIdx = rawLinks.findIndex((row) => hasWhyParsehMarker(row?.link?.label));
      const keptLinks = linkCutIdx === -1 ? rawLinks : (cut = true, rawLinks.slice(0, linkCutIdx));
      const richHtml = lexical(b.richText, ctx);
      const actionsHtml = keptLinks.map((row) => link(row.link, ctx)).join('');
      if (!cut || richHtml || actionsHtml) {
        content = `<div class="cms-cta">${richHtml}${actionsHtml || !cut ? `<div class="cms-actions">${actionsHtml}</div>` : ''}</div>`;
      }
      break;
    }
    case 'features': {
      const rawItems = b.items ?? [];
      const cutIdx = rawItems.findIndex((item) => hasWhyParsehMarker(item?.title) || hasWhyParsehMarker(item?.description) || hasWhyParsehMarker(item?.icon?.alt));
      const items = cutIdx === -1 ? rawItems : (cut = true, rawItems.slice(0, cutIdx));
      if (!cut || items.length || b.heading || b.intro) {
        content = intro(b) + (items.length || !cut ? `<div class="cms-grid" data-columns="${columns(b)}">${items.map((item) => `<article class="cms-card">${imageHtml(item.icon, ctx.site, '', { size: 'thumbnail', className: 'cms-icon' })}<h3>${e(item.title)}</h3><p>${e(item.description)}</p></article>`).join('')}</div>` : '');
      }
      break;
    }
    case 'testimonials': {
      const rawItems = b.items ?? [];
      const cutIdx = rawItems.findIndex((item) => hasWhyParsehMarker(item?.quote) || hasWhyParsehMarker(item?.author) || hasWhyParsehMarker(item?.role));
      const items = cutIdx === -1 ? rawItems : (cut = true, rawItems.slice(0, cutIdx));
      if (!cut || items.length || b.heading || b.intro) {
        content = intro(b) + (items.length || !cut ? `<div class="cms-grid" data-columns="${columns(b)}">${items.map((item) => `<figure class="cms-card cms-quote"><blockquote>${e(item.quote)}</blockquote><figcaption>${imageHtml(item.avatar, ctx.site, item.author, { size: 'thumbnail', className: 'cms-avatar' })}<strong>${e(item.author)}</strong><span>${e(item.role)}</span></figcaption></figure>`).join('')}</div>` : '');
      }
      break;
    }
    case 'faq': {
      const rawItems = b.items ?? [];
      const cutIdx = rawItems.findIndex((item) => hasWhyParsehMarker(item?.question) || hasWhyParsehMarker(item?.answer));
      const items = cutIdx === -1 ? rawItems : (cut = true, rawItems.slice(0, cutIdx));
      if (!cut || items.length || b.heading || b.intro) {
        content = intro(b) + (items.length || !cut ? `<div class="cms-faq">${items.map((item) => `<details><summary>${e(item.question)}</summary><p>${e(item.answer)}</p></details>`).join('')}</div>` : '');
      }
      break;
    }
    case 'contact':
      if (hasWhyParsehMarker(b.address) || hasWhyParsehMarker(b.hours) || hasWhyParsehMarker(b.email)) {
        return { html: '', cut: true };
      }
      content = intro(b) + `<address class="cms-contact">${b.address ? `<p>${e(b.address)}</p>` : ''}${(b.phones ?? []).map((phone) => `<a dir="ltr" href="tel:${e(String(phone).replace(/[^\d+]/g, ''))}">${e(toLocaleDigits(String(phone), ctx.locale))}</a>`).join('')}${b.email ? `<a href="mailto:${e(b.email)}">${e(b.email)}</a>` : ''}${b.hours ? `<p>${e(b.hours)}</p>` : ''}</address>`;
      break;
    case 'formBlock': {
      if (b.enableIntro && b.introContent) {
        const rich = truncateLexicalAtMarker(b.introContent);
        if (rich.cut) {
          return { html: rich.value ? `<section class="cms-section" data-block="formBlock">${lexical(rich.value, ctx)}</section>` : '', cut: true };
        }
      }
      const formResult = await renderForm(b, ctx);
      cut = formResult.cut;
      content = formResult.html;
      break;
    }
    case 'productGrid': {
      const rawProducts = await ctx.client.productsForBlock(b, ctx.site, ctx.locale, ctx.settings);
      const cutIdx = rawProducts.findIndex((p) => hasWhyParsehMarker(p?.title) || hasWhyParsehMarker(p?.summary));
      const products = cutIdx === -1 ? rawProducts : (cut = true, rawProducts.slice(0, cutIdx));
      if (!cut || products.length || b.heading || b.intro) {
        content = intro(b) + (products.length || !cut ? ctx.renderProductGrid(products, { showBuyButton: b.showBuyButton !== false }) : '');
      }
      break;
    }
    case 'gallery':
    case 'logos': {
      const rawMedia = b.images ?? b.logos ?? [];
      const cutIdx = rawMedia.findIndex((media) => hasWhyParsehMarker(media?.alt) || hasWhyParsehMarker(media?.caption));
      const mediaList = cutIdx === -1 ? rawMedia : (cut = true, rawMedia.slice(0, cutIdx));
      if (!cut || mediaList.length || b.heading || b.intro) {
        content = intro(b) + (mediaList.length || !cut ? `<div class="cms-grid cms-gallery" data-columns="${columns(b)}">${mediaList.map((media) => imageHtml(media, ctx.site, undefined, { size: 'medium' })).join('')}</div>` : '');
      }
      break;
    }
    case 'team': {
      const rawMembers = b.members ?? [];
      const cutIdx = rawMembers.findIndex((m) => hasWhyParsehMarker(m?.name) || hasWhyParsehMarker(m?.role) || hasWhyParsehMarker(m?.bio));
      const members = cutIdx === -1 ? rawMembers : (cut = true, rawMembers.slice(0, cutIdx));
      if (!cut || members.length || b.heading || b.intro) {
        content = intro(b) + (members.length || !cut ? `<div class="cms-grid" data-columns="${columns(b)}">${members.map((member) => `<article class="cms-card">${imageHtml(member.photo, ctx.site, member.name)}<h3>${e(member.name)}</h3><p class="cms-muted">${e(member.role)}</p><p>${e(member.bio)}</p></article>`).join('')}</div>` : '');
      }
      break;
    }
    case 'pricing': {
      const rawPlans = b.plans ?? [];
      const cutIdx = rawPlans.findIndex((plan) => hasWhyParsehMarker(plan?.name) || hasWhyParsehMarker(plan?.period) || (plan?.features ?? []).some((f) => hasWhyParsehMarker(typeof f === 'string' ? f : f?.text ?? f?.label ?? '')));
      const plans = cutIdx === -1 ? rawPlans : (cut = true, rawPlans.slice(0, cutIdx));
      if (!cut || plans.length || b.heading || b.intro) {
        content = intro(b) + (plans.length || !cut ? `<div class="cms-grid" data-columns="${columns(b)}">${plans.map((plan) => `<article class="cms-card${plan.featured ? ' cms-featured' : ''}"><h3>${e(plan.name)}</h3><p class="cms-plan-price">${e(formatNumber(plan.price ?? 0, ctx.locale))} ${e(plan.unit)}</p><p>${e(plan.period)}</p><ul>${(plan.features ?? []).map((feature) => `<li>${e(typeof feature === 'string' ? feature : feature.text ?? feature.label ?? '')}</li>`).join('')}</ul>${plan.enableLink ? link(plan.link, ctx) : ''}</article>`).join('')}</div>` : '');
      }
      break;
    }
    case 'archive': {
      const rich = truncateLexicalAtMarker(b.introContent);
      if (rich.cut) {
        cut = true;
        content = rich.value ? lexical(rich.value, ctx) : '';
        break;
      }
      let rawDocs;
      if (b.populateBy === 'selection') {
        const ids = (b.selectedDocs ?? []).map((row) => relationId(row.value)).filter(Boolean);
        rawDocs = ids.length ? (await ctx.client.list('posts', { where: { id: { in: ids } }, locale: ctx.locale, limit: ids.length })).docs : [];
      } else {
        const where = b.categories?.length ? { categories: { in: b.categories.map(relationId) } } : {};
        rawDocs = (await ctx.client.list('posts', { where, locale: ctx.locale, limit: Math.min(24, b.limit || 6), sort: '-publishedAt' })).docs;
      }
      const cutIdx = rawDocs.findIndex((doc) => hasWhyParsehMarker(doc?.title) || hasWhyParsehMarker(doc?.meta?.description));
      const docs = cutIdx === -1 ? rawDocs : (cut = true, rawDocs.slice(0, cutIdx));
      const introHtml = lexical(b.introContent, ctx);
      if (!cut || introHtml || docs.length) {
        content = introHtml + (docs.length || !cut ? ctx.renderArticles(docs) : '');
      }
      break;
    }
  }
  return { html: content ? `<section class="cms-section" data-block="${e(b.blockType)}">${content}</section>` : '', cut };
}

export async function renderBlock(block, ctx) {
  return (await renderBlockWithCut(block, ctx)).html;
}

async function renderForm(block, ctx) {
  const form = typeof block.form === 'object' ? block.form : await ctx.client.byId('forms', block.form, ctx.locale);
  if (!form) return { html: '', cut: false };
  if (hasWhyParsehMarker(form.title)) {
    return { html: block.enableIntro ? lexical(block.introContent, ctx) : '', cut: true };
  }
  const fields = (form.fields ?? []).map((field, index) => {
    const type = field.blockType || field.fieldType;
    if (type === 'message') return `<div class="rich-text">${lexical(field.message, ctx)}</div>`;
    if (['country', 'state', 'upload', 'payment'].includes(type)) return '';
    const id = `form-${e(form.id)}-${index}`;
    const name = e(field.name || `field-${index}`);
    const required = field.required ? ' required' : '';
    const label = e(field.label || field.name || '');
    const placeholder = field.placeholder ? ` placeholder="${e(field.placeholder)}"` : '';
    const value = field.defaultValue != null ? ` value="${e(field.defaultValue)}"` : '';
    let input;
    if (type === 'textarea') input = `<textarea id="${id}" name="${name}" rows="4"${required}${placeholder}>${e(field.defaultValue)}</textarea>`;
    else if (['select', 'radio'].includes(type)) {
      const options = (field.options ?? []).map((o) => ({ value: typeof o === 'string' ? o : o.value, label: typeof o === 'string' ? o : o.label || o.value }));
      input = type === 'radio' ? `<fieldset id="${id}"><legend>${label}</legend>${options.map((o) => `<label><input type="radio" name="${name}" value="${e(o.value)}"${required}${String(field.defaultValue) === String(o.value) ? ' checked' : ''}> ${e(o.label)}</label>`).join('')}</fieldset>` : `<select id="${id}" name="${name}"${required}><option value="">—</option>${options.map((o) => `<option value="${e(o.value)}"${String(field.defaultValue) === String(o.value) ? ' selected' : ''}>${e(o.label)}</option>`).join('')}</select>`;
    } else if (type === 'checkbox') {
      input = `<label><input id="${id}" type="checkbox" name="${name}" value="true"${required}${field.defaultValue ? ' checked' : ''}> ${label}</label>`;
    } else {
      const inputType = ['email', 'number', 'date', 'tel'].includes(type) ? type : 'text';
      input = `<input id="${id}" type="${inputType}" name="${name}"${required}${placeholder}${value}>`;
    }
    return `<div class="cms-field">${['checkbox', 'radio'].includes(type) ? input : `<label for="${id}">${label}${required ? ' *' : ''}</label>${input}`}</div>`;
  }).join('');
  const confirmation = typeof form.confirmationMessage === 'string' ? `<p>${e(form.confirmationMessage)}</p>` : lexical(form.confirmationMessage, ctx);
  const disabled = ctx.showcase || ctx.demo ? ' disabled' : '';
  return {
    html: `${block.enableIntro ? lexical(block.introContent, ctx) : ''}<h2>${e(form.title)}</h2><form class="cms-form" data-form-id="${e(form.id)}" data-confirmation-type="${e(form.confirmationType || 'message')}" data-redirect="${e(linkUrl(form.redirect, ctx.site, ctx.locale) || safeUrl(form.redirect?.url) || '')}"><div class="honeypot" aria-hidden="true"><label>Website<input name="__eshobe_website_check" tabindex="-1" autocomplete="off"></label></div>${fields}<button class="cms-button" type="submit"${disabled}>${e(form.submitButtonLabel || ctx.t.send)}</button><p class="form-status" role="status" aria-live="polite"></p>${confirmation ? `<template data-confirmation>${confirmation}</template>` : ''}</form>`,
    cut: false,
  };
}
