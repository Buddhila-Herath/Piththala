# 10 - Search engine optimization

Use this guide for public pages intended for discovery. Keep authenticated applications, private records and staging environments protected by access controls. Search visibility cannot be guaranteed.

Use the IDs in review notes. Check an item after verification. Record N/A with a reason for anything outside the project scope.

## Decide what belongs in search

- [ ] **SEO01** Classify routes as public canonical pages, duplicates, temporary pages, removed content or private content. Give each public page a purpose, audience and primary search intent.
- [ ] **SEO02** Use stable readable URLs and crawlable links with descriptive anchor text. Link important pages from navigation or related content. Avoid orphan pages and infinite filter combinations.
- [ ] **SEO03** Choose a preferred URL for equivalent variants. Align canonical links, internal links, redirects and sitemap entries. Keep genuinely different pages independently discoverable.
- [ ] **SEO04** Allow crawlers to read a noindex directive when exclusion depends on it. Robots.txt controls crawling and cannot protect private content. Check production for inherited staging restrictions.

## Content and rendering

- [ ] **SEO05** Write a distinct descriptive title, meaningful main heading and accurate summary. Use headings for structure, descriptive image alternatives and visible text that answers the user's question.
- [ ] **SEO06** Inspect the initial response and rendered page. Verify important content, links and metadata load without requiring a click. Consider server rendering or static generation for critical public content.
- [ ] **SEO07** Use relevant structured data that matches visible information. Validate it against supported search features. Remove outdated price, availability or review values.
- [ ] **SEO08** For translated pages, use distinct URLs, matching language declarations and reciprocal hreflang references. Keep each translation canonical to its appropriate language URL.
- [ ] **SEO09** Maintain parity of mobile and desktop content. Measure field LCP, INP and CLS by page type. Compress images while preserving meaningful details.

## Release and monitoring

- [ ] **SEO10** Generate a sitemap of preferred indexable URLs returning success. Use accurate modification dates. Check broken links, redirect chains, accidental noindex and soft 404 responses.
- [ ] **SEO11** Use permanent redirects for genuinely moved pages. Return 404 or 410 for removed content without a suitable replacement. Preserve relevant query parameters during migrations.
- [ ] **SEO12** Review Search Console indexing, clicks, impressions, click-through rate and landing-page outcomes by query, device and locale. Annotate releases and compare similar periods.

## Example route policy

| Route | Expected behavior | Verification |
| --- | --- | --- |
| /products/brass-lamp | Public, self-canonical | Visible title, product details and valid sitemap entry |
| /products/brass-lamp?source=mail | Equivalent tracking variant | Canonical points to the clean URL |
| /orders/123 | Private | Authentication and ownership enforced, omitted from sitemap |
| /old-lamp | Moved to equivalent product | One permanent redirect to the replacement |

## References

[Google SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) and [canonical URL guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)

## Social previews and search presentation

- [ ] **SEO13** Generate page-specific og:title, og:description, og:url, og:image and og:image:alt for shareable pages. Set the intended card type using twitter:card where applicable. Use absolute public image URLs and keep signed links and private data out of metadata.
- [ ] **SEO14** Inspect the initial HTML and actual preview for each public template and locale. Test image crops, fallback images and stale previews after updates. Check that a shared private route exposes only a generic preview.
- [ ] **SEO15** Review headings and search snippets for clarity. Use a clear main heading and meaningful subheadings. Treat title and description length as editorial guidance. Search engines may truncate or rewrite snippets.

## Review record

| ID | Status | Evidence or exception | Owner | Review date |
| --- | --- | --- | --- | --- |
| SEO01 | Pending | | | |

