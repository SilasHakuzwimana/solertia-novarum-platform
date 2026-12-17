import fs from "fs";
import path from "path";
import express from "express";
import { app } from "./src/api-app";
import { initDatabase, isDev } from "./src/services/database.service";
import { PRODUCT_PATH } from "./src/site/catalog";
import { languageOf, prefixOf } from "./src/site/i18n";

const PORT = Number(process.env.PORT) || 3004;

function servePages() {
  const dist = path.join(process.cwd(), "dist");
  app.use(
    "/assets",
    express.static(path.join(dist, "assets"), { immutable: true, maxAge: "1y", index: false }),
  );
  app.use(express.static(dist, { index: false, redirect: false, maxAge: "1d" }));

  // Every public page is prerendered to dist/<path>/index.html at build time.
  app.get("*", (req, res) => {
    const clean = path.posix.normalize(req.path).replace(/\/+$/, "");
    if (clean !== req.path.replace(/^\/$/, "")) return res.redirect(301, clean || "/");
    res.set("Cache-Control", "no-cache");
    if (["/admin", "/register", "/verify-email", "/login"].includes(clean))
      return res.sendFile(path.join(dist, "app.html"));
    const page = path.join(dist, clean, "index.html");
    if (page.startsWith(dist) && fs.existsSync(page)) return res.sendFile(page);
    // A product added in the dashboard: the page loads its text, or says it was not found
    const prefix = prefixOf(languageOf(clean));
    if (PRODUCT_PATH.test(clean.slice(prefix.length))) return res.sendFile(path.join(dist, prefix, "product.html"));
    res.status(404).sendFile(path.join(dist, prefixOf(languageOf(clean)), "404.html"));
  });
}

async function start() {
  void initDatabase();
  if (isDev()) {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    servePages();
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[server] http://localhost:${PORT} (${isDev() ? "development" : "production"})`);
  });
}

void start();
