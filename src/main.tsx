import type React from "react";
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

// Page pré-rendue : React reprend le HTML existant ; adresse inconnue (_spa.html, vide) : rendu normal (comme le modèle).
const racine = document.getElementById("root")!;
const rendre = (app: React.ReactNode) => (racine.hasChildNodes() ? hydrateRoot(racine, app) : createRoot(racine).render(app));

rendre(
  <StrictMode>
    <App />
  </StrictMode>
);


