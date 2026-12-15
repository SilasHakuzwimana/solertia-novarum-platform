import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import App from "./App";
import { prefixOf, setLanguage, type Dictionary, type Language } from "./site/i18n";

export { LANGUAGES, directionOf, prefixOf } from "./site/i18n";
export { PAGES, metaFor, structuredData } from "./site/meta";

const dictionaries = import.meta.glob<Dictionary>("./site/locales/*.json", { import: "default" });

/** Everything rendered after this is in the given language. */
export async function loadLanguage(language: Language) {
  setLanguage(language, await dictionaries[`./site/locales/${language}.json`]?.());
}

export const render = (language: Language, url: string) =>
  renderToString(
    <StrictMode>
      <StaticRouter basename={prefixOf(language)} location={prefixOf(language) + url}>
        <App />
      </StaticRouter>
    </StrictMode>,
  );
