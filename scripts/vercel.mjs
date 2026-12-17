// Turns dist/ and the API into .vercel/output, the format Vercel deploys as it is:
// https://vercel.com/docs/build-output-api
import fs from "fs";
import http from "http";
import path from "path";
import { createRequire } from "module";
import { build } from "esbuild";

process.env.NODE_ENV = "production";
const out = path.resolve(".vercel/output");
const api = path.join(out, "functions/api.func");
const pages = path.join(out, "static");
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync("dist", pages, { recursive: true });

// --- API: one file, plus the migrations and translations it reads ---
await build({
  entryPoints: ["src/vercel.ts"],
  outfile: path.join(api, "index.cjs"),
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  external: ["pg-native"],
  define: { "import.meta.url": "moduleUrl" },
  banner: { js: 'const moduleUrl = require("url").pathToFileURL(__filename).href;' },
  footer: { js: "module.exports = Object.assign(module.exports.default, { app: module.exports.app });" },
  logLevel: "warning",
});
fs.cpSync("db/migrations", path.join(api, "migrations"), { recursive: true });
fs.cpSync("src/site/locales", path.join(api, "src/site/locales"), { recursive: true });
fs.writeFileSync(
  path.join(api, ".vc-config.json"),
  JSON.stringify({ runtime: "nodejs22.x", handler: "index.cjs", launcherType: "Nodejs", maxDuration: 60 }, null, 2),
);

// --- Pages get the same security headers as the API: ask the bundle itself, which also proves it starts ---
const { app } = createRequire(import.meta.url)(path.join(api, "index.cjs"));
const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const reply = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
server.close();
if (!reply.ok) throw new Error(`The API bundle answered ${reply.status}`);
const security = Object.fromEntries(
  [...reply.headers].filter(([name]) =>
    /^(content-security|strict-transport|cross-origin|origin-agent|referrer|permissions|x-(?!ratelimit))/.test(name),
  ),
);
if (!security["content-security-policy"]) throw new Error("Security headers are missing");

// --- Addresses ---
const html = fs.readdirSync(pages, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("/index.html"));
const languages = html.map((f) => path.dirname(f)).filter((d) => fs.existsSync(path.join(pages, d, "404.html")));
const prefixes = languages.filter((d) => d !== ".");
const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*"; // as PRODUCT_PATH in src/site/catalog.ts
fs.writeFileSync(
  path.join(out, "config.json"),
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: "/.*", headers: security, continue: true },
        { src: "/assets/.*", headers: { "cache-control": "public, max-age=31536000, immutable" }, continue: true },
        { src: "^/(.+)/$", status: 308, headers: { Location: "/$1" } },
        { src: "^/api(?:/.*)?$", dest: "/api" },
        { src: "^/products-sitemap\\.xml$", dest: "/api" },
        { src: "^/(?:admin|register|verify-email|login)$", dest: "/app.html" },
        { handle: "filesystem" },
        // Products added in the dashboard have no page of their own: one page loads any of them
        { src: `^/(${prefixes.join("|")})/products/${SLUG}$`, dest: "/$1/product.html" },
        { src: `^/products/${SLUG}$`, dest: "/product.html" },
        { src: `^/(${languages.join("|")})(?:/.*)?$`, dest: "/$1/404.html", status: 404 },
        { src: "/.*", dest: "/404.html", status: 404 },
      ],
      // dist/fr/services/index.html answers at /fr/services
      overrides: Object.fromEntries(html.map((f) => [f, { path: path.dirname(f) }])),
    },
    null,
    2,
  ),
);
console.log(`Vercel output ready: ${html.length + 1} pages and the API`);
process.exit(0);
