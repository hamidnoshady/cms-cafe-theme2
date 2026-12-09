import { access } from 'node:fs/promises';

const required = [
  'server.js', 'app.js', 'money.js', 'index.html', 'style.css', 'cms.css', 'eshobe.theme.json',
  'src', 'vendor', 'public',
];

const missing = [];
for (const name of required) {
  try {
    await access(name);
  } catch {
    missing.push(name);
  }
}

if (missing.length) {
  console.error(`Build failed: missing production files: ${missing.join(', ')}`);
  process.exit(1);
}

console.log('Build OK: all required SSR production files and assets are present.');
