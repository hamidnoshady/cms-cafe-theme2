import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

/**
 * Cache-busting token for the static files this theme serves directly.
 * GSAP is served from its production npm dependency so it stays local to the theme
 * (and works with the storefront's strict same-origin Content Security Policy).
 */
const FILES = [
  ['style.css', '../style.css'],
  ['cms.css', '../cms.css'],
  ['money.js', '../money.js'],
  ['gsap.min.js', '../node_modules/gsap/dist/gsap.min.js'],
  ['app.js', '../app.js'],
];

const contents = await Promise.all(
  FILES.map(([, source]) => readFile(new URL(source, import.meta.url))),
);

export const assetVersion = createHash('sha256')
  .update(Buffer.concat(contents))
  .digest('hex')
  .slice(0, 10);

export const asset = (file) => `/${file}?v=${assetVersion}`;

export const staticFilesList = FILES.map(([file]) => file);
