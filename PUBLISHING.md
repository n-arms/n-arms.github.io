# Publishing

## New post

1. Add `src/content/blog/<slug>.md` with frontmatter:
   ```md
   ---
   title: "Post title"
   seoKeywords: "Cortex-M0+ Assembly Summing"  # optional, appended to tab/Google title
   description: "One-liner (shown on /blog only)"
   pubDate: 2026-10-19
   tags: ["embedded"]  # optional
   draft: true          # optional, hides the post
   ---
   ```
2. Archive sorts newest-first automatically; homepage shows the latest 3.
3. Preview with `npm run dev`, verify with `npm run build`.

## Sitemap

`npm run build` writes one flat sitemap (see `integrations/sitemap.mjs`) from the
built `index.html` pages, at two paths: `dist/sitemap.xml` and
`dist/sitemaps/sitemap.xml` (identical content). The canonical one is
`/sitemaps/sitemap.xml`; `/sitemap.xml` is kept for backwards compatibility.
`robots.txt` points at `/sitemaps/sitemap.xml`. Submit
`https://n-arms.github.io/sitemaps/sitemap.xml` in Search Console / Bing
Webmaster Tools.

**Deploy before you submit — and verify the live file first.** On 2026-11-03 the
flat `sitemap.xml` was submitted to Search Console the same hour it was pushed
to `gh-pages`; Google's first fetch landed during GitHub Pages propagation,
got the custom 404 page, and the record stuck at "Sitemap could not be read /
Last read 11/3/26 / 0 discovered" for the next seven weeks — even though the
live file was a valid 200 `application/xml` within minutes and never changed.
So: deploy, wait until `curl -sI https://n-arms.github.io/sitemaps/sitemap.xml` shows
200 + `content-type: application/xml` *and* the body shows the new URLs/`lastmod`,
only then remove any stale submission in GSC (⋮ → Remove sitemap) and resubmit
`sitemaps/sitemap.xml`. Follow with URL Inspection → Request Indexing on the homepage
(then the post). Note the mechanisms are separate: resubmission is what resets
the stuck sitemap record, while Request Indexing gets the page itself crawled
promptly — and since the homepage links to `/blog/` and the post, that crawl
discovers the whole site through internal links even if sitemap processing
lags. (Any crawl also re-reads `robots.txt` and its `Sitemap:` line, but that
alone doesn't guarantee the sitemap row updates.)

## IndexNow (Bing, Yandex, Seznam, Naver)

`public/231e748d66b67c1ebb92e1c75c82a481.txt` is the IndexNow key: the filename
and its single-line contents must match the `key` in `scripts/indexnow.mjs`.
Don't delete or edit one without the other.

After every deploy:

```sh
npm run index
```

It reads `dist/sitemap.xml`, checks the key file is live, then POSTs all URLs to
`api.indexnow.org`. `200`/`202` means accepted. This is how pages get re-crawled
while GSC's sitemap pipeline is misbehaving.

## Code blocks

- ARM/Thumb assembly: ` ```armasm ` fences. Shiki ships no ARM grammar, so this
  repo defines one in `grammars/armasm.tmLanguage.json`, registered under
  `markdown.shikiConfig.langs` in `astro.config.mjs` (additive — bundled
  languages like `c` still work).
- Everything else: standard Shiki fences (`c`, `rust`, …).
- Diffs of assembly: ` ```asmdiff ` fences. Same highlighting as `armasm`
  (`asmdiff` is an alias of that grammar), plus a per-line transformer in
  `astro.config.mjs` that tags lines `diff-add`/`diff-del`/`diff-ctx` from the
  leading `+`/`-`. Colours live in `BaseLayout.astro`; context lines fade via
  opacity. Indent with a single tab and put the marker at column 0 followed by
  three spaces (`+ \t` style gutters work too) so content lines up at column 4.
- Mnemonic rendering uncolored? Add it to the `instruction` alternation in the grammar.

## Colour

The site is black on white; the one exception is lane colours in the summing
post. Coloured spans need real HTML (tags inside backtick spans render
literally), so those lines use `<p class="simd"><code>…<span class="lane-N">`
with `lane-0`…`lane-3` meaning least-to-most significant byte, styled in
`BaseLayout.astro`. Escape `_` as `\_` when it appears inside *inline* HTML
(otherwise `0x0102_0102` becomes emphasis); raw HTML **blocks** (a line starting
with `<p>`) are exempt.

## Math

No LaTeX support. Use inline HTML: `<em>…</em>` for math, `<sup>`/`<sub>` for
exponents/indices, unicode operators (`≤ × ⌊⌋`).

## Deploy

```sh
git add <files> && git commit -m "..." && git push origin main
npm run build
git worktree add /tmp/ghpages gh-pages
rm -rf /tmp/ghpages/_astro && cp -r dist/. /tmp/ghpages/
cd /tmp/ghpages && git rm -q --cached sitemap-index.xml sitemap-0.xml 2>/dev/null; rm -f sitemap-index.xml sitemap-0.xml
git add -A && git commit -m "Deploy: ..." && git push origin gh-pages
cd - && git worktree remove --force /tmp/ghpages
```

Only built files are overwritten, so legacy files on `gh-pages` (`Resume.pdf`, …) survive.
`cp` never deletes, which is why the retired `sitemap-index.xml` / `sitemap-0.xml`
are removed explicitly — a stale sitemap pointing at dead URLs is worse than none.

Do not delete `google1967e332c6949426.html` from `gh-pages`: it is the Google
Search Console verification file. It also lives in `public/`, so it ships on
every deploy — keep both in sync if it is ever replaced.
