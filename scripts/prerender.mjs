// Turns the built app into one finished HTML file per public page, plus sitemap and robots.
import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import dotenv from "dotenv";

dotenv.config({ quiet: true });
const SITE = (process.env.SITE_URL || "https://solertianovarum.com").replace(/\/$/, "");
const dist = path.resolve("dist");
const ssr = path.resolve("dist-ssr");
const { render, loadLanguage, metaFor, structuredData, PAGES, LANGUAGES, prefixOf, directionOf } = await import(
  pathToFileURL(path.join(ssr, "entry-server.js")).href
);

const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Fonts used above the fold, so text does not jump when they arrive
const fonts = fs
  .readdirSync(path.join(dist, "assets"))
  .filter((f) => /^(figtree|bricolage-grotesque)-latin-wght-normal.*\.woff2$/.test(f))
  .map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`);

// "/fr" for the French home page, never "/fr/"
const address = (lang, url) => SITE + (prefixOf(lang) + url).replace(/(.)\/$/, "$1");
const alternates = (url) => [
  ...LANGUAGES.map((l) => [l.code, address(l.code, url)]),
  ["x-default", address("en", url)],
];

/**
 * index: a page search engines should list. shell: a page that fills itself in the browser,
 * so it names no address of its own and does not forbid listing what it becomes.
 */
function page(language, url, { index = true, shell = false } = {}) {
  const meta = metaFor(shell ? "/products" : url);
  const canonical = address(language.code, url);
  const head = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    ...(language.code === "ar" || language.code === "zh" ? [] : fonts),
    ...(shell
      ? []
      : index
      ? [
          `<link rel="canonical" href="${canonical}" />`,
          ...alternates(url).map(([l, href]) => `<link rel="alternate" hreflang="${l}" href="${href}" />`),
          `<meta property="og:type" content="website" />`,
          `<meta property="og:site_name" content="Solertia Novarum" />`,
          `<meta property="og:locale" content="${language.og}" />`,
          `<meta property="og:title" content="${esc(meta.title)}" />`,
          `<meta property="og:description" content="${esc(meta.description)}" />`,
          `<meta property="og:url" content="${canonical}" />`,
          `<meta property="og:image" content="${SITE}/og.png" />`,
          `<meta property="og:image:width" content="1200" />`,
          `<meta property="og:image:height" content="630" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
          ...structuredData(url, SITE).map(
            (d) => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, "\\u003c")}</script>`,
          ),
        ]
      : [`<meta name="robots" content="noindex" />`]),
  ].join("\n    ");
  // Replacement functions, because "$" in page text is special in replacement strings
  return template
    .replace('<html lang="en">', `<html lang="${language.code}" dir="${directionOf(language.code)}">`)
    .replace(/<title>[\s\S]*?<\/title>/, () => head)
    .replace('<div id="root"></div>', () => `<div id="root">${render(language.code, url)}</div>`);
}

const write = (file, html) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
};
for (const language of LANGUAGES) {
  await loadLanguage(language.code);
  const folder = path.join(dist, prefixOf(language.code));
  for (const url of Object.keys(PAGES)) write(path.join(folder, url, "index.html"), page(language, url));
  write(path.join(folder, "404.html"), page(language, "/404", { index: false }));
  // Products added in the dashboard: the server answers /products/<slug> with this when no page was built
  write(path.join(folder, "product.html"), page(language, "/products/_", { shell: true }));
}
fs.writeFileSync(
  path.join(dist, "app.html"),
  template.replace(
    /<title>[\s\S]*?<\/title>/,
    '<title>Admin | Solertia Novarum</title>\n    <meta name="robots" content="noindex" />',
  ),
);
const sitemap = Object.keys(PAGES).flatMap((url) => {
  const links = alternates(url)
    .map(([l, href]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${href}"/>`)
    .join("");
  return LANGUAGES.map((l) => `  <url><loc>${address(l.code, url)}</loc>${links}</url>`);
});
fs.writeFileSync(
  path.join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemap.join("\n")}\n</urlset>\n`,
);
fs.writeFileSync(
  path.join(dist, "robots.txt"),
  `User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\nSitemap: ${SITE}/products-sitemap.xml\n`,
);
fs.rmSync(ssr, { recursive: true });
console.log(`Prerendered ${Object.keys(PAGES).length} pages in ${LANGUAGES.length} languages for ${SITE}`);
