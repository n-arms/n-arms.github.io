#!/usr/bin/env node
// Pushes every URL in dist/sitemap.xml to IndexNow, so Bing / Yandex / Seznam /
// Naver re-crawl without waiting on a sitemap fetch or a Search Console record.
//
// Run AFTER a deploy (`npm run build`, then the gh-pages step): the key file has
// to be live before the first submission or the endpoint answers 403.
//
//   npm run index

import { readFile } from 'node:fs/promises';

const ENDPOINT = 'https://api.indexnow.org/indexnow';
const host = 'n-arms.github.io';
// Must match both the filename in public/ and the file's contents.
const key = '231e748d66b67c1ebb92e1c75c82a481';
const keyLocation = `https://${host}/${key}.txt`;

const sitemapPath = new URL('../dist/sitemap.xml', import.meta.url);
const urlList = [...(await readFile(sitemapPath, 'utf-8')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  ([, loc]) => loc
);

if (urlList.length === 0) {
  console.error('No <loc> entries in dist/sitemap.xml — run `npm run build` first.');
  process.exit(1);
}

// Verify the key is deployed; otherwise every submission is rejected with 403.
const keyResponse = await fetch(keyLocation, { cache: 'no-store' });
const keyBody = (await keyResponse.text()).trim();
if (!keyResponse.ok || keyBody !== key) {
  console.error(
    `Key file not live yet at ${keyLocation} (HTTP ${keyResponse.status}). Deploy, then retry.`
  );
  process.exit(1);
}

console.log(`Submitting ${urlList.length} URL(s) to IndexNow:`);
for (const url of urlList) console.log(`  ${url}`);

const response = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation, urlList }),
});

// 200 = accepted, 202 = accepted but key still being validated.
console.log(`\nIndexNow responded: HTTP ${response.status} ${response.statusText}`);
if (!response.ok && response.status !== 202) {
  console.error(await response.text());
  process.exit(1);
}
