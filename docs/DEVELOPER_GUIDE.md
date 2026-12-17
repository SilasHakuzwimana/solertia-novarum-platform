# Developer guide

How the code is organised and how to change it safely. To put it online, read the [deployment guide](DEPLOYMENT.md).

The code is proprietary: copy or change it only for work authorised by Solertia Novarum Ltd, as the [licence](../LICENSE) explains.

## Set up

Follow the quick start in the [README](../README.md). Two details:

- If the database has no admin, the server creates one from `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- Sign-in codes are sent by email, so the dashboard needs working email settings.
- `DATABASE_URL` in `.env` must name a real server and database, such as `postgres://solertia:<password>@127.0.0.1:5432/solertia`. The template's `host` and `database` are placeholders: left in, `/api/health` says `unavailable` and nothing can be saved.
- On an empty database the first start creates every table, which takes a few seconds. `/api/health` says `unavailable` until it is done.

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
| `pnpm licence-keypair` | Makes the key pair that signs licence files |
| `pnpm tunnel:api` | Gives the local API a public address for pawaPay sandbox callbacks, and prints the callback URL |
| `pnpm test:pawapay` | Runs our pawaPay client against the real pawaPay sandbox with its test numbers |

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
| `src/site/payment-failures.ts` | What customers read when a mobile money payment fails, per pawaPay failure code |
| `src/routes/sales.routes.ts`, `src/services/sales.service.ts` | Orders, payments, licence keys and activation |
| `src/services/licence.service.ts` | Key format, hashing, and signing licence files |
| `src/services/pawapay.service.ts` | The pawaPay client |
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
| `GET /api/orders/methods` | Public | Ways to pay, and which pawaPay collects |
| `POST /api/orders` | Public | Order a paid product; starts the pawaPay prompt for MTN and Airtel |
| `GET /api/orders/:reference/payment`, `POST /api/orders/:reference/pay` | Public | Where a mobile money payment stands; a new prompt after a failed one |
| `POST /api/orders/pawapay/callback` | pawaPay | A deposit ended. Only a hint: the result is read back from pawaPay |
| `GET /api/licences/public-key`, `POST /api/licences/activate`, `/deactivate` | Apps | Licence activation, see below |
| `GET /api/orders/admin`, `POST /api/orders/admin/:id/paid`, `/cancel` | Admin | Orders, confirming payment by hand, cancelling |
| `POST /api/orders/admin/:id/check` | Admin | Ask pawaPay about the order's latest deposit now; confirms it and returns the keys once if paid |
| `GET /api/licences/admin`, `POST /api/licences/admin/:id/{revoke,restore,extend,reset,replace}`, `DELETE .../devices/:device` | Admin | Licence keys and their devices |
| `GET /api/site/admin/payment`, `POST /api/site/payment` | Admin | Account details customers pay into |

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

## Licences and payments

**Keys** look like `7K3Q9-ABCDE-FGHJK-MNPQR`: 20 characters of Crockford base 32 (100 bits), so they cannot be guessed and survive being read aloud. Only a SHA-256 hash is stored, with the last four characters for staff to search. Typing is forgiving: case, spaces and dashes are ignored, and O and I or L are read as 0 and 1.

**Activation.** An app sends the key once and gets a licence file signed with Ed25519, then works offline:

```http
POST /api/licences/activate
{ "key": "7K3Q9-ABCDE-FGHJK-MNPQR", "product": "guard", "device": "<stable id, 8-64 of A-Z a-z 0-9 . _ : ->", "name": "Aline's laptop" }

200 { "success": true, "data": { "licence": "<payload>.<signature>", "expires": "2027-12-17T…" | null, "seats": 2, "devices": 1 } }
4xx { "success": false, "error": "…", "code": "invalid" | "revoked" | "expired" | "device-limit" | "unavailable" }
```

The payload holds `licence`, `key` (last four), `product`, `device`, `model`, `seats`, `expires`, `issued` and `refresh`. The app embeds the public key (`GET /api/licences/public-key`, or the output of `pnpm licence-keypair`) and checks the file at every start:

```js
import { verify } from "node:crypto";

function readLicence(file, publicKeyPem, deviceId, product) {
  const [body, signature] = file.split(".");
  if (!verify(null, Buffer.from(body), publicKeyPem, Buffer.from(signature, "base64url"))) return null;
  const licence = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  if (licence.product !== product || licence.device !== deviceId) return null;
  if (licence.expires && new Date(licence.expires) < new Date()) return null;
  return licence; // after licence.refresh, activate again when online; keep working if offline
}
```

Activating again on the same device refreshes the file without using a place; `POST /api/licences/deactivate` with the same body frees the place. A cancelled or replaced key stops at the next refresh, within 7 days. Never put the private key in an app.

**Orders** take their price from the product, never from the request. Bank transfers are confirmed by staff. MTN and Airtel go through [pawaPay](https://docs.pawapay.io/v2) when `PAWAPAY_ENV` and `PAWAPAY_API_TOKEN` are set:

1. `POST /api/orders` stores the order and asks pawaPay for a deposit (`POST /v2/deposits`) with an id we choose first, so a lost answer can be looked up. Each try is a row in `deposits`.
2. The customer approves on their phone. The order page asks `GET /api/orders/:reference/payment` every 3 seconds; the server asks pawaPay (`GET /v2/deposits/:id`) at most every 4 seconds.
3. pawaPay calls `/api/orders/pawapay/callback`. The body is not trusted: the server reads the deposit back with its own token.
4. When pawaPay says `COMPLETED` for the exact amount in RWF, the order is confirmed in one transaction and the keys are emailed. Whichever of the callback and the page gets there first sends them; the other finds the order already paid. Any other amount leaves the deposit `IN_RECONCILIATION` for staff.

**Testing pawaPay.** `pnpm test` uses a stand-in for pawaPay. `pnpm test:pawapay` uses the real sandbox and pawaPay's test numbers; it needs `PAWAPAY_ENV=sandbox` and a token from [the sandbox dashboard](https://dashboard.sandbox.pawapay.io), and refuses any other environment. The sandbox differs from pawaPay's documentation in two places, which the tests record: 250783456019 fails with `WALLET_LIMIT_REACHED`, and a malformed number is refused with `INVALID_PAYER_FORMAT`. To try it from a phone, see [Test on a phone](#test-on-a-phone).

When pawaPay adds a failure code, give it a message in `src/site/payment-failures.ts` in all four languages; customers otherwise see a general message.

## Test on a phone

A Cloudflare quick tunnel gives the server on your computer a temporary public `https://` address. A phone opens the site through it over Wi-Fi or mobile data, and pawaPay's sandbox can send its callbacks to it. It also avoids WSL hiding your computer from the local network. It needs [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) and no Cloudflare account.

1. Check `.env`: `PAWAPAY_ENV=sandbox`, a token from the **sandbox** dashboard, and a working `DATABASE_URL`. `pnpm tunnel:api` refuses to start with `PAWAPAY_ENV=production`.
2. In one terminal, build and run the site and API together on port 3004:

   ```bash
   pnpm build && pnpm serve
   ```

   Wait until `http://localhost:3004/api/health` says `"database": "connected"`.
3. In a second terminal:

   ```bash
   pnpm tunnel:api
   ```

   It prints the callback URL, such as `https://some-random-words.trycloudflare.com/api/orders/pawapay/callback`. The site is the same address without the path.
4. Paste the callback URL into the [sandbox dashboard](https://dashboard.sandbox.pawapay.io) under **Callback URLs → Deposits**, and save.
5. Make a paid product: in the dashboard at `http://localhost:3004/admin`, under **Products**, set a price of at least 100 RWF and the status *Available*.
6. On the phone, open the tunnel address, go to the product and choose **Buy**. Use your own email, so the key reaches you, and one of [pawaPay's test numbers](https://docs.pawapay.io/v2/docs/test_numbers) as the mobile money number:

   | Number | Result |
   | --- | --- |
   | MTN `0783456789`, Airtel `0733456789` | Paid; the key arrives by email |
   | MTN `0783456039`, Airtel `0733456039` | Declined; the page offers to send the request again |
   | Airtel `0733456049` | Not enough money |
   | MTN `0783456019` | Wallet limit reached |
   | MTN `0783456029` | No account with this network |
   | MTN `0783456129`, Airtel `0733456129` | Never finishes; the page keeps waiting |

   The sandbox never sends a PIN prompt to a real phone. A real prompt needs pawaPay production and real money: test that on the deployed site, as the [deployment guide](DEPLOYMENT.md#mobile-money) explains.
7. Press Ctrl+C in both terminals when you are done. Anyone with the address reaches your computer while the tunnel runs.

Things to know about the tunnel:

- **The address changes every run.** Paste the new callback URL into the sandbox dashboard each time. Without a callback, a payment still completes while the order page is open, because the page asks pawaPay itself every few seconds. A customer who closes the page first is confirmed when a callback arrives, or when staff choose **Check with pawaPay** on the order.
- **A new address can take a minute to work**, while Cloudflare's DNS learns it. "Server not found" right after starting is normal.
- **502 Bad Gateway** means the tunnel works but nothing answers on port 3004: start or restart `pnpm serve`.
- **Run one tunnel.** Each `pnpm tunnel:api` makes a separate address. A second one is not needed, and only the address in the sandbox dashboard gets callbacks.
- **The server reads `.env` only when it starts.** After changing it, stop the server with Ctrl+C and start it again. The tunnel can keep running.
- **To see cloudflared's own messages**, run `DEBUG=1 pnpm tunnel:api`.

## Rules that keep it safe

- **Check input on the server.** The forms check email, phone and links first, with the same rules, but anyone can call the API directly.
- **Answer before slow work with `background()`** from `src/services/background.ts`. A promise left on its own may never finish on Vercel.
- **Keep shared state in PostgreSQL**, not in variables. Several copies of the server can run at once.
- **Protect every admin route** with `requireAdmin`.
- **Release nothing on a callback alone.** Read the result back from the provider, and check the amount.
- **Escape text in emails** with `escapeHtml`.
- **Anything that depends on the browser** (language names, saved settings, the date) waits for `useEffect`, because pages are written in advance.

## Keeping it healthy

- Run `pnpm audit` every month, and `pnpm update` when it reports a problem. Then run the tests.
- Exchange rates come from [ExchangeRate-API](https://www.exchangerate-api.com/docs/free). It is free but requires the credit link under the converter. If it cannot be reached, the last saved rates are used.
- `.env` holds passwords and the company documents (`.docx` and `.pdf` in the project root) hold personal identifiers. Git ignores both. Keep it that way.

## Commits

Use `type(scope): what changed`, for example `feat(forms): check phone numbers by country`. Types in use: `feat`, `fix`, `refactor`, `docs`, `test`, `build` and `chore`. Run `pnpm lint` and `pnpm test` before you commit.
