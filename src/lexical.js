import { escapeHtml as e } from './security.js';
import { safeUrl, documentPath } from './routing.js';
import { imageHtml } from './media.js';

export function normalizeFa(value) {
  if (typeof value !== 'string' || !value) return '';
  return value
    .normalize('NFC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ةۀە]/g, 'ه')
    .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
    .replace(/[\s\u200c\u200d\u00a0]+/g, ' ')
    .trim();
}

const WHY_PARSEH_RE = /(?:^|[^\p{L}\p{M}])چرا(?:\s+[\p{L}\p{M}]{1,20}){0,3}\s*پارسه(?![\p{L}\p{M}])/u;

export function hasWhyParsehMarker(value) {
  return WHY_PARSEH_RE.test(normalizeFa(value));
}

export function lexicalNodeText(node) {
  if (!node || typeof node !== 'object') return '';
  if (typeof node.text === 'string') return node.text;
  if (node.type === 'linebreak') return ' ';
  if (node.type === 'upload') {
    const media = node.value ?? node.media;
    return [node.caption, media?.alt, media?.caption].filter(Boolean).join(' ');
  }
  if (node.type === 'block') {
    const b = node.fields ?? {};
    const parts = [b.caption, b.heading, b.media?.alt, b.media?.caption, ...(b.images ?? []).flatMap((m) => [m?.alt, m?.caption])];
    if (b.content) parts.push(lexicalNodeText(b.content));
    return parts.filter(Boolean).join(' ');
  }
  const root = node.root ?? node;
  const children = root.children ?? [];
  const sep = ['root', 'list'].includes(root.type) ? ' ' : '';
  return children.map(lexicalNodeText).join(sep);
}

export function truncateLexicalAtMarker(value) {
  if (!value || typeof value !== 'object') return { value, cut: false };
  const root = value.root ?? value;
  const children = Array.isArray(root.children) ? root.children : null;
  if (!children) return { value, cut: false };
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (child?.type === 'list' && Array.isArray(child.children)) {
      const itemIdx = child.children.findIndex((li) => hasWhyParsehMarker(lexicalNodeText(li)));
      if (itemIdx !== -1) {
        const keptItems = child.children.slice(0, itemIdx);
        const kept = keptItems.length ? [...children.slice(0, i), { ...child, children: keptItems }] : children.slice(0, i);
        if (!kept.length) return { value: null, cut: true };
        const nextRoot = { ...root, children: kept };
        return { value: value.root ? { ...value, root: nextRoot } : nextRoot, cut: true };
      }
    }
    if (hasWhyParsehMarker(lexicalNodeText(child))) {
      const kept = children.slice(0, i);
      if (!kept.length) return { value: null, cut: true };
      const nextRoot = { ...root, children: kept };
      return { value: value.root ? { ...value, root: nextRoot } : nextRoot, cut: true };
    }
  }
  return { value, cut: false };
}

export function plainText(node) {
  if (!node || typeof node !== 'object') return '';
  if (typeof node.text === 'string') return node.text;
  const root = node.root ?? node;
  const children = root.children ?? [];
  return children.map(plainText).join(['paragraph', 'heading', 'quote', 'listitem'].includes(root.type) ? '\n' : '').trim();
}

export function lexical(value, context, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 40) return '';
  const node = value.root ?? value;
  const children = () => (node.children ?? []).map((child) => lexical(child, context, depth + 1)).join('');
  const dir = ['rtl', 'ltr'].includes(node.direction) ? node.direction : context.locale === 'fa' ? 'rtl' : 'ltr';
  const direction = ` dir="${dir}"`;
  switch (node.type) {
    case 'root': return `<div class="rich-text"${direction}>${children()}</div>`;
    case 'text': {
      let text = e(node.text);
      const format = Number(node.format) || 0;
      if (format & 1) text = `<strong>${text}</strong>`;
      if (format & 2) text = `<em>${text}</em>`;
      if (format & 8) text = `<u>${text}</u>`;
      if (format & 16) text = `<s>${text}</s>`;
      if (format & 32) text = `<code>${text}</code>`;
      if (format & 64) text = `<sub>${text}</sub>`;
      if (format & 128) text = `<sup>${text}</sup>`;
      return text;
    }
    case 'paragraph': return `<p${direction}>${children() || '<br>'}</p>`;
    case 'heading': {
      const tag = /^h[1-4]$/.test(node.tag) ? node.tag : 'h2';
      return `<${tag}${direction}>${children()}</${tag}>`;
    }
    case 'quote': return `<blockquote${direction}>${children()}</blockquote>`;
    case 'list': return `<${node.tag === 'ol' ? 'ol' : 'ul'}${direction}>${children()}</${node.tag === 'ol' ? 'ol' : 'ul'}>`;
    case 'listitem': return `<li${direction}>${children()}</li>`;
    case 'linebreak': return '<br>';
    case 'horizontalrule': return '<hr>';
    case 'link':
    case 'autolink': {
      const fields = node.fields ?? node;
      const url = fields.url ?? documentReference(fields.doc ?? fields.reference, context);
      const href = safeUrl(url);
      return href ? `<a href="${e(href)}"${fields.newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}>${children()}</a>` : children();
    }
    case 'upload': {
      const media = node.value ?? node.media;
      return media && typeof media === 'object' ? `<figure>${imageHtml(media, context.site, node.caption || media.alt)}${node.caption ? `<figcaption>${e(node.caption)}</figcaption>` : ''}</figure>` : '';
    }
    case 'block': {
      const block = node.fields ?? {};
      if (block.blockType === 'mediaBlock') return `<figure>${imageHtml(block.media, context.site, block.caption)}</figure>`;
      if (block.blockType === 'mediaGrid') return `<div class="cms-media-grid">${(block.images ?? []).map((media) => imageHtml(media, context.site)).join('')}</div>`;
      if (block.blockType === 'banner') return `<aside class="cms-banner">${lexical(block.content, context, depth + 1)}</aside>`;
      return '';
    }
    default: return children();
  }
}

function documentReference(ref, { site, locale }) {
  const doc = typeof ref?.value === 'object' ? ref.value : ref;
  if (!doc?.slug || doc._status === 'draft') return null;
  return documentPath(site, locale, doc, ref?.relationTo === 'posts' ? '/posts' : '');
}
