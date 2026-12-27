// Emits a single flat `sitemap.xml` (no `sitemap-index.xml` + `sitemap-0.xml`
// pair). Two reasons we don't use `@astrojs/sitemap` here:
//
//   1. That integration always writes an index + chunked children, even for a
//      3-URL site. Every extra layer is another thing Search Console has to
//      fetch and parse, and an index whose child can't be read reports the
//      whole submission as broken.
//   2. `sitemap.xml` is the filename every crawler probes by default, and it
//      gives GSC a URL it has never fetched before -- useful when a sitemap
//      record is stuck in a bad state.
//
// Entry list comes from the built HTML on disk, so it can't drift from what
// actually deployed (dynamic routes like `/blog/[slug]/` are included for free).

import { mkdir, readdir, stat, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HTML = '.html';

/**
 * Recursively collect page paths from the build output, as site-absolute URLs.
 * Only `index.html` files count: that keeps asset-ish HTML (the Search Console
 * verification stub, 404) out of the sitemap, while dynamic routes like
 * `/blog/[slug]/` are still picked up because they build to `<slug>/index.html`.
 *
 * Each entry carries the built file's mtime as its `lastmod`, so a redeploy
 * produces a genuinely changed sitemap (new etag/last-modified), not a
 * byte-identical file Google already failed to read once. Note Google mostly
 * ignores `lastmod` for crawl scheduling; the point is the changed file plus
 * a valid, honest date per URL.
 */
async function collectPages(dir, base = '/') {
  const entries = await readdir(dir, { withFileTypes: true });
  const found = [];

  for (const entry of entries) {
    const abs = path.join(dir, entry.name);
    const url = path.posix.join(base, entry.name);

    if (entry.isDirectory()) {
      found.push(...(await collectPages(abs, `${url}/`)));
    } else if (entry.name === `index${HTML}`) {
      found.push({ url, lastmod: (await stat(abs)).mtime });
    }
  }

  return found;
}

const escapeXml = (str) =>
  str.replace(
    /[<>&'"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]
  );

/** `/index.html` -> `/`, `/blog/index.html` -> `/blog/` */
function toPublicPath(filePath) {
  return filePath === '/index.html' ? '/' : filePath.slice(0, -'index.html'.length);
}

export default function flatSitemap({ site }) {
  return {
    name: 'flat-sitemap',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const dist = fileURLToPath(dir);

        const pages = (await collectPages(dist))
          .map(({ url, lastmod }) => ({ path: toPublicPath(url), lastmod }))
          // 404 is served for every unknown URL; it must not be advertised.
          .filter((page) => page.path !== '/404/')
          .sort((a, b) => a.path.localeCompare(b.path));

        const body = pages
          .map(
            (page) =>
              `\n  <url><loc>${escapeXml(new URL(page.path, site).href)}</loc>` +
              `<lastmod>${page.lastmod.toISOString().slice(0, 10)}</lastmod></url>`
          )
          .join('');

        const xml =
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          body +
          '\n</urlset>\n';

        // The canonical sitemap lives at /sitemaps/sitemap.xml. Search Console's
        // per-URL sitemap record for /sitemap.xml got stuck on failed fetches
        // (2026-11-03 and 2026-12-23), so the fresh path gives Google a clean
        // record. Keep /sitemap.xml as an identical copy for backwards compat.
        const sitemapFiles = ['sitemap.xml', 'sitemaps/sitemap.xml'];
        for (const file of sitemapFiles) {
          const out = path.join(dist, file);
          await mkdir(path.dirname(out), { recursive: true });
          await writeFile(out, xml, 'utf-8');
        }

        // Remove the index/chunk pair left behind by @astrojs/sitemap so a stale
        // copy can't linger on the deploy branch.
        for (const stale of ['sitemap-index.xml', 'sitemap-0.xml']) {
          await rm(path.join(dist, stale), { force: true });
        }

        logger.info(
          `sitemap created with ${pages.length} URLs at ${sitemapFiles.join(' and ')}`
        );
      },
    },
  };
}
