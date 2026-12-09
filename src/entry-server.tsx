// Pré-rendu (propre au site) : utilisé par scripts/blog/prerender.mjs (module commun du modèle de site, identique
// dans tous les sites) après « vite build --ssr src/entry-server.tsx ». Fournit : site() (nom, URL, image de partage,
// entreprise en schema.org), pages() (pages à pré-rendre), render(), articles. Titres et descriptions : src/data/seo.json.
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import App from "./App";
import seo from "./data/seo.json";

export const articles: unknown[] = [];

export function site() {
  return { name: seo.nom, url: seo.siteUrl, image: seo.image, organisation: seo.organisation };
}

export function pages() {
  const liste = Object.entries(seo.pages as Record<string, { title: string; description: string }>).map(([path, p]) => ({ path, ...p }));
  return liste;
}

export function render(url: string) {
  void url;   // une seule adresse : la page d'accueil
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
