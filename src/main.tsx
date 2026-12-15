import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { directionOf, languageOf, prefixOf, setLanguage, type Dictionary } from "./site/i18n";
import "./index.css";

const dictionaries = import.meta.glob<Dictionary>("./site/locales/*.json", { import: "default" });

async function start() {
  const language = languageOf(window.location.pathname);
  // English is the text in the code, so it has no file to load
  setLanguage(language, await dictionaries[`./site/locales/${language}.json`]?.());
  document.documentElement.lang = language;
  document.documentElement.dir = directionOf(language);

  const root = document.getElementById("root")!;
  const app = (
    <StrictMode>
      <BrowserRouter basename={prefixOf(language)}>
        <App />
      </BrowserRouter>
    </StrictMode>
  );
  // Public pages arrive prerendered; staff pages and development start empty.
  if (root.firstElementChild) hydrateRoot(root, app);
  else createRoot(root).render(app);
}

void start();
