# Developer guide

How the code is organised and how to change it safely. To put it online, read the [deployment guide](DEPLOYMENT.md).

The code is proprietary: copy or change it only for work authorised by Solertia Novarum Ltd, as the [licence](../LICENSE) explains.

## Set up

Follow the quick start in the [README](../README.md). Two details:

- If the database has no admin, the server creates one from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- Sign-in codes are sent by email, so the dashboard needs working email settings.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev`, `pnpm dev:api` | The site on port 3000 and the API on port 3004 |
| `pnpm lint` | Checks types |
| `pnpm test` | Runs the tests |
| `pnpm build` | Builds the site and writes every page as HTML into `dist/` |
| `pnpm build:vercel` | Does the same, then writes `.vercel/output` for Vercel |
| `pnpm serve` | Runs the server on an existing build |
| `pnpm start` | Builds, then runs the server |
| `pnpm migrate` | Applies database changes by hand |

The API tests run only when `TEST_DATABASE_URL` is set. **They erase that database**, so use an empty one made for testing:

```bash
TEST_DATABASE_URL=postgres://localhost/solertia_test pnpm test
```

## How it fits together

Public pages are React, turned into HTML at build time for each language, then made interactive in the browser. The dashboard is the same app, loaded only at `/admin`. Both talk to one Express API under `/api`.

| Path | Contents |
| --- | --- |
| `src/site/pages/` | Public pages |
| `src/site/content.ts` | Contact details, services, products, programs and FAQ text |
| `src/site/forms.tsx` | Form fields, checks and sending |
| `src/site/checks.ts`, `src/site/phone.ts` | Rules shared by the forms and the server |
| `src/site/pricing.ts` | Plans and currencies; the amounts are set in the dashboard |
| `src/site/catalog.ts`, `src/site/live.ts` | Products and client stories managed in the dashboard, and how pages load them |
| `src/site/meta.ts` | Page titles, descriptions and the list of pages |
| `src/site/locales/` | Translations, one file per language |
| `src/components/` | Admin dashboard |
| `src/api-app.ts` | The API: protections and routes |
| `src/routes/`, `src/controllers/`, `src/services/` | What each route does |
| `server.ts` | Runs the API and pages on one port |
| `src/vercel.ts`, `scripts/vercel.mjs` | Runs the API on Vercel and builds for it |
| `scripts/prerender.mjs` | Writes the HTML pages, sitemap and robots file |
| `db/migrations/` | Database changes, applied in file order |
| `brand/` | Logo and stamp originals, not served publicly |

## API

Everything is JSON. A failed check answers 400 with `error` and, per field, `fields`. Admin routes need the session cookie.

| Route | Access | Use |
| --- | --- | --- |
| `GET /api/health` | Public | Server and database state |
| `POST /api/partnerships`, `/applications`, `/leads` | Public | Project, academy and other forms |
| `GET /api/announcements/active` | Public | The announcement bar |
| `GET /api/site/prices`, `/jobs`, `/social`, `/stories` | Public | Website settings and published client stories |
| `GET /api/site/products`, `/products/:slug` | Public | Product summaries, and one product in full |
| `GET /api/site/products/:slug/download/:file` | Public | Counts a download and redirects to the file |
| `GET /products-sitemap.xml` | Public | Products added in the dashboard, for search engines |
| `GET /api/site/images/:id` | Public | A picture uploaded in the dashboard |
| `POST /api/auth/...` | Public | Sign-in, registration and password reset |
| `GET`, `PUT`, `DELETE /api/{partnerships,applications,leads}/admin/...` | Admin | Read, update and delete enquiries |
| `GET`, `POST /api/inbox/replies` | Admin | Sent emails, and sending one |
| `POST`, `DELETE /api/announcements` | Admin | Change the announcement |
| `POST /api/site/prices`, `/jobs`, `/social`, `/stories` | Admin | Change website settings |
| `GET /api/site/admin/products`, `/admin/stories` | Admin | Everything saved, drafts and hidden products included, with download counts |
| `POST /api/site/admin/products`, `PUT`/`DELETE /api/site/admin/products/:slug` | Admin | Add, change (with `version`) or delete one product |
| `PUT /api/site/admin/products-order` | Admin | The order of the products |
| `POST /api/site/images` | Admin | Store a JPEG, PNG or WebP picture sent as the request body |
| `GET /api/stats/...`, `POST /api/email/send-report` | Admin | Statistics and reports |

## Common changes

**A new page**

1. Add the component in `src/site/pages/` and its route in `src/App.tsx`.
2. Add its title and description to `PAGES` in `src/site/meta.ts`. This also adds it to the sitemap.
3. Translate its sentences.

**Products and client stories**

Products are rows in the `products` table, one per product, saved one at a time with a version check (`src/services/catalog.service.ts`); a stale save answers 409. Umuhanda Prep and Educatum live in `PRODUCTS` in `src/site/content.ts`, so their pages are prerendered and translated; their row holds only what the dashboard changes, and they get one the first time they are changed. Client stories are one document in `site_settings`.

How it stays fast as the catalog grows:

- `GET /api/site/products` gives short summaries for lists; `GET /api/site/products/:slug` gives one product in full. Both may be cached by the host for a minute (`s-maxage=60`), so visits rarely reach the function or the database. Each server instance also keeps the catalog for 30 seconds and forgets it on every save.
- The home page shows the first 4 products and the footer the first 5, so neither grows with the catalog.
- Downloads go through `GET /api/site/products/:slug/download/:file`, which redirects only to addresses saved in the dashboard and adds to one row per file per day in `download_counts`. The files themselves are hosted elsewhere: a serverless function cannot carry large files.
- Uploaded pictures are kept in `site_images`, served with a one-year cache, and deleted a day after nothing uses them.

Products added in the dashboard have no prerendered page: the server answers `/products/<slug>` with `product.html`, a page the build writes for each language, which loads the product from the API, sets a canonical address and `SoftwareApplication` data, and says "not found" when there is no such product. `/products-sitemap.xml` lists them for search engines, and `robots.txt` points to it. To give such a product a translated, prerendered page, move it into `PRODUCTS` with the same slug and translate its text.

Pages that show this data render the code's defaults first, exactly as prerendered, and update once the API answers (`src/site/live.ts`).

A new category or platform is one line in `CATEGORIES` or `PLATFORMS` in `src/site/catalog.ts`, plus the category's name in every language file.

**A form field**

1. Add the field to the form, and the rule to the schema in `src/services/validation.ts`.
2. Add the column in a new migration, and to `toRow` in `src/controllers/submission.controller.ts`.
3. Show it in `src/components/dashboard/Inbox.tsx`.

**The database**

Add a new numbered file to `db/migrations/`. Never change one that has already run. All waiting migrations are applied together or not at all, so avoid statements that cannot run in a transaction, such as `CREATE INDEX CONCURRENTLY`.

**A translation**

English sits in the code, and is the key in every language file:

```json
"Start a project": "Tangira umushinga"
```

- To improve a translation, change only the text on the right. Kinyarwanda is in `rw.json`.
- Keep anything in curly brackets, such as `{name}`, and any tags as they are.
- If you change an English sentence, change its key in every file. `pnpm test` lists what is missing or no longer used.

## Rules that keep it safe

- **Check input on the server.** The forms check email, phone and links first, with the same rules, but anyone can call the API directly.
- **Answer before slow work with `background()`** from `src/services/background.ts`. A promise left on its own may never finish on Vercel.
- **Keep shared state in PostgreSQL**, not in variables. Several copies of the server can run at once.
- **Protect every admin route** with `requireAdmin`.
- **Escape text in emails** with `escapeHtml`.
- **Anything that depends on the browser** (language names, saved settings, the date) waits for `useEffect`, because pages are written in advance.

## Keeping it healthy

- Run `pnpm audit` every month, and `pnpm update` when it reports a problem. Then run the tests.
- Exchange rates come from [ExchangeRate-API](https://www.exchangerate-api.com/docs/free). It is free but requires the credit link under the converter. If it cannot be reached, the last saved rates are used.
- `.env` holds passwords and the company documents (`.docx` and `.pdf` in the project root) hold personal identifiers. Git ignores both. Keep it that way.

## Commits

Use `type(scope): what changed`, for example `feat(forms): check phone numbers by country`. Types in use: `feat`, `fix`, `refactor`, `docs`, `test`, `build` and `chore`. Run `pnpm lint` and `pnpm test` before you commit.
