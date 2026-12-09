// Module blog Digiconseil (identique dans tous les sites) : pré-rendu HTML après « vite build ».
// Lancé par « npm run build » : vite build (client) -> vite build --ssr src/entry-server.tsx -> ce script.
// Pour chaque page du site (liste fournie par src/entry-server.tsx) et chaque article publié, écrit
// dist/<chemin>/index.html avec le HTML déjà rendu, le titre, la meta description, l'URL canonique, les balises
// de partage (Open Graph, Twitter) et le balisage schema.org (Article pour les articles). Écrit aussi
// sitemap.xml et robots.txt. dist/_spa.html garde la coquille vide (repli nginx des adresses inconnues).
// Champs d'une page : path, title, description ; facultatifs : shareDescription (texte de partage), image, imageAlt,
// ld (balisage schema.org propre à la page, par exemple Course pour le bloc formation), sitemap (false : hors
// sitemap et noindex, pages des options : présentes dans tout site, actives seulement avec l'option). Accueil : site().organisation
// (entreprise du site en schema.org, facultatif) ajoutée au balisage de la page.
// SITE_ENV=preview (préprod) : robots.txt « Disallow: / » et <meta name="robots" content="noindex">.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

process.env.NODE_ENV ??= "production";   // React en mode production au pré-rendu (pas d'avertissements de dev)
const racine = process.cwd();
const DIST = path.join(racine, "dist");
const SSR = path.join(racine, "dist-ssr");
const preview = (process.env.SITE_ENV || "production") === "preview";

const entree = fs.readdirSync(SSR).find((f) => /^entry-server\.(m?js)$/.test(f));
if (!entree) throw new Error("dist-ssr/entry-server.js introuvable (étape « vite build --ssr » manquante)");
const serveur = await import(pathToFileURL(path.join(SSR, entree)).href);
const contexte = serveur.prepare ? await serveur.prepare() : undefined;
const site = serveur.site(contexte);
const base = String(site.url || "").replace(/\/+$/, "");
if (!/^https?:\/\//.test(base)) throw new Error(`URL du site invalide pour les adresses canoniques : « ${site.url} »`);
const articles = serveur.articles || [];

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const absolue = (u) => (!u ? "" : /^https?:\/\//.test(u) ? u : base + (u.startsWith("/") ? u : "/" + u));
const url = (p) => base + (p === "/" ? "/" : p);

// « titre | site » s'il tient en 60 caractères, sinon le titre seul (même règle que src/blog/articles.ts).
const titrePage = (t) => ([...`${t} | ${site.name}`].length <= 60 ? `${t} | ${site.name}` : t);
const pages = (serveur.pages(contexte) || []).map((p) => ({ ...p, type: "website" }));
if (articles.length) {
  pages.push({ path: "/blog", title: titrePage("Blog"), description: site.blogDescription || `Les articles de ${site.name}.`, type: "website" });
  for (const a of articles) {
    pages.push({ path: `/blog/${a.slug}`, title: titrePage(a.title), description: a.description, image: a.image,
                 imageAlt: a.imageAlt, type: "article", article: a });
  }
}

const gabarit = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
if (!gabarit.includes('<div id="root"></div>')) throw new Error('dist/index.html : <div id="root"></div> attendu');
// balises remplacées page par page
const nettoye = gabarit
  .replace(/\s*<title>[\s\S]*?<\/title>/i, "")
  .replace(/\s*<meta\s+(name|property)="(description|robots|og:[^"]*|twitter:[^"]*|article:[^"]*)"[^>]*>/gi, "")
  .replace(/\s*<link\s+rel="canonical"[^>]*>/gi, "")
  .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");

function tete(p) {
  const canon = url(p.path);
  const image = absolue(p.image || site.image);
  const t = [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}" />`,
    `<link rel="canonical" href="${esc(canon)}" />`,
    preview || p.sitemap === false ? `<meta name="robots" content="noindex, nofollow" />` : "",
    `<meta property="og:type" content="${p.type}" />`,
    `<meta property="og:site_name" content="${esc(site.name)}" />`,
    `<meta property="og:locale" content="${esc(site.locale || "fr_FR")}" />`,
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.shareDescription || p.description)}" />`,
    `<meta property="og:url" content="${esc(canon)}" />`,
    image ? `<meta property="og:image" content="${esc(image)}" />` : "",
    image && p.imageAlt ? `<meta property="og:image:alt" content="${esc(p.imageAlt)}" />` : "",
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${esc(p.title)}" />`,
    `<meta name="twitter:description" content="${esc(p.shareDescription || p.description)}" />`,
    image ? `<meta name="twitter:image" content="${esc(image)}" />` : "",
  ];
  let ld;
  if (p.article) {
    const a = p.article;
    t.push(`<meta property="article:published_time" content="${a.date}" />`);
    const editeur = { "@type": "Organization", name: site.name, url: base + "/" };
    ld = { "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.description,
           datePublished: a.date, dateModified: a.date, mainEntityOfPage: { "@type": "WebPage", "@id": canon },
           url: canon, inLanguage: "fr-FR", author: editeur, publisher: editeur, ...(image ? { image: [image] } : {}) };
  } else if (p.ld) {
    ld = p.ld;   // balisage fourni par la page (bloc formation : Course)
  } else {
    ld = { "@context": "https://schema.org", "@type": p.path === "/blog" ? "Blog" : "WebPage", name: p.title,
           description: p.description, url: canon, inLanguage: "fr-FR",
           isPartOf: { "@type": "WebSite", name: site.name, url: base + "/" } };
    // accueil : l'entreprise du site (LocalBusiness ou Organization), tirée du contenu seul (src/content/referencement.ts)
    if (p.path === "/" && site.organisation) {
      const { "@context": _, ...page } = ld;
      ld = { "@context": "https://schema.org", "@graph": [{ ...page, about: { "@id": site.organisation["@id"] } }, site.organisation] };
    }
  }
  t.push(`<script type="application/ld+json">${json(ld)}</script>`);
  return t.filter(Boolean).map((l) => "    " + l).join("\n");
}

// Coquille vide (adresses sans page pré-rendue : 404, pages des options) : titre et description de l'accueil,
// noindex en préprod ; ni canonique ni og:url (l'adresse servie n'est pas connue ici).
const accueil = pages.find((p) => p.path === "/") || { title: site.name, description: "" };
fs.writeFileSync(path.join(DIST, "_spa.html"), nettoye.replace("</head>", [
  `<title>${esc(accueil.title)}</title>`,
  `<meta name="description" content="${esc(accueil.description)}" />`,
  preview ? `<meta name="robots" content="noindex, nofollow" />` : "",
].filter(Boolean).map((l) => "    " + l).join("\n") + "\n  </head>"));

let n = 0;
for (const p of pages) {
  const r = await serveur.render(p.path, contexte);
  const html = typeof r === "string" ? r : r.html;
  const donnees = typeof r === "object" && r.data !== undefined ? `<script>window.__PRERENDER_DATA__=${json(r.data)}</script>\n    ` : "";
  const page = nettoye
    .replace("</head>", tete(p) + "\n  </head>")
    .replace('<div id="root"></div>', `<div id="root">${html}</div>`)
    .replace(/(\s*)<script type="module"/, `$1${donnees}<script type="module"`);
  const cible = p.path === "/" ? path.join(DIST, "index.html") : path.join(DIST, p.path.replace(/^\//, ""), "index.html");
  fs.mkdirSync(path.dirname(cible), { recursive: true });
  fs.writeFileSync(cible, page);
  n++;
}

const lignes = pages.filter((p) => p.sitemap !== false).map((p) => `  <url><loc>${esc(url(p.path))}</loc>${p.article ? `<lastmod>${p.article.date}</lastmod>` : ""}</url>`);
fs.writeFileSync(path.join(DIST, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lignes.join("\n")}\n</urlset>\n`);
fs.writeFileSync(path.join(DIST, "robots.txt"), preview
  ? `# Préprod : rien n'est indexé.\nUser-agent: *\nDisallow: /\n`
  : `User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);
fs.rmSync(SSR, { recursive: true, force: true });
console.log(`pré-rendu : ${n} page(s) dont ${articles.length} article(s), sitemap.xml et robots.txt (${preview ? "préprod, noindex" : "prod"})`);
