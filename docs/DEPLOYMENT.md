# Deployment guide

The platform has two parts: the app (pages and API) and a PostgreSQL database. You can run the app on Vercel or as a Docker container. The database is always separate.

## Current production

| | |
| --- | --- |
| Address | <https://solertianovarum.vercel.app> |
| App | Vercel, deployed on every push to `main` |
| Database | PostgreSQL on Neon, project `solertia-novarum-platform-db` |
| Health check | <https://solertianovarum.vercel.app/api/health> |

The Vercel address is the official one until `solertianovarum.com` is secured: see [step 5](#5-connect-the-domain).

## Which host

| | Vercel | Docker host (Render, Railway, a VPS) |
| --- | --- | --- |
| Pages | Served from locations worldwide | Served from one place |
| API and dashboard | Run on demand as one function | Always running |
| Deploys | On every push to GitHub | Depends on the host |
| Report emailed from the dashboard | Up to 4.5 MB of data | Up to 5 MB of data |
| Plan | **Pro**: the free Hobby plan is for [personal or non-commercial use](https://vercel.com/legal/terms) only | Depends on the host |

Both run every feature, including the dashboard.

## Vercel

### 1. Create the database

Vercel does not run PostgreSQL itself. Production uses [Neon](https://neon.com). To set up a new one:

1. Create a project in **AWS Europe Central 1 (Frankfurt)**, the closest region Neon offers to East Africa. The region cannot be changed later.
2. Choose only Postgres. The platform does not use Neon's other services, and does not need the `neon` commands.
3. Open **Connect**, turn on **Connection pooling** and copy the connection string. Its address contains `-pooler`. Pooling matters because Vercel can open many connections at once.

Any other PostgreSQL provider works too, with its own pooled connection string.

### 2. Set the variables

In the Vercel project, open **Settings → Environment Variables** and add these for Production:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The pooled connection string |
| `DATABASE_SSL` | `true` |
| `SITE_URL` | The address visitors use, without a slash at the end: `https://solertianovarum.vercel.app` until the domain is connected |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_USERNAME` | The first admin |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE` | `smtp.gmail.com`, `587`, `false` |
| `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` | The mailbox, its app password and the sender shown |
| `LICENCE_PRIVATE_KEY` | For paid products: the output of `pnpm licence-keypair` |
| `PAWAPAY_ENV`, `PAWAPAY_API_TOKEN` | For MTN and Airtel through pawaPay; see [Mobile money](#mobile-money) |

New values only take effect after a redeploy. For Preview, use a **different database**. Otherwise test deployments change the real one.

### 3. Deploy

Push to GitHub, or run `npx vercel deploy`. [vercel.json](../vercel.json) already holds the build settings, so leave the ones in the dashboard alone. If the project has a **Root Directory**, it must be the repository root.

In **Settings → Functions**, choose **Frankfurt (fra1)**, the same city as the database, then redeploy. One request can query the database several times, so distance between the two slows the site. To see where the API runs:

```bash
curl -sI https://solertianovarum.vercel.app/api/health | grep -i x-vercel-id
```

The second code in the answer is the function's region. It should be `fra1`.

### 4. Check it

1. Open `/api/health`. It must say `"database":"connected"`. This first request also creates the tables and the first admin.
2. Sign in at `/admin`. This proves that email works.
3. Send a message from the contact page and find it in the inbox.
4. Remove `ADMIN_PASSWORD` from the variables and redeploy.

### 5. Connect the domain

Add `solertianovarum.com` under **Settings → Domains**, and create the DNS records it shows at your domain registrar. Once the domain opens the site, change `SITE_URL` to `https://solertianovarum.com` and redeploy: page links, the sitemap and emails all use it.

## Docker

```bash
docker build --build-arg SITE_URL=https://solertianovarum.vercel.app -t solertia-website .
docker run -p 3004:3004 --env-file .env -e NODE_ENV=production solertia-website
```

`SITE_URL` is needed while building, because the pages are written then. Docker keeps quotation marks in an `--env-file`, so write `EMAIL_FROM` without them. Put the container behind a proxy that provides HTTPS: sign-in cookies need it.

## All variables

[env.example](../env.example) is a blank template. Never commit real values.

| Variable | Needed | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `DATABASE_SSL` | Yes | `true` for hosted databases, `false` for a local one |
| `DATABASE_CA` | No | The provider's certificate, so the server can verify the database |
| `SITE_URL` | Yes | Public address, used in links, the sitemap and emails |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_USERNAME` | First start | Creates the first admin when there is none |
| `ADMIN_INVITE_CODE` | No | Opens `/register` to whoever has the code. Remove it afterwards |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE` | For SMTP | Port 587 goes with `false`, port 465 with `true` |
| `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` | For SMTP | Mailbox, password and sender shown |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | For Resend | Used first when the sender is on a domain verified at Resend |
| `NOTIFY_EMAIL` | No | Where new enquiries are announced |
| `EMAIL_SUPPORT` | No | Reply address on emails to visitors |
| `PORT` | No | Port of `server.ts`; 3004 if empty |
| `LICENCE_PRIVATE_KEY` | To sell products | Ed25519 key, from `pnpm licence-keypair`, that signs licence files. Make it once: a new one invalidates every licence file until apps go online |
| `PAWAPAY_ENV` | For pawaPay | `sandbox` or `production` |
| `PAWAPAY_API_TOKEN` | For pawaPay | Token from the dashboard of that environment. Without both, staff confirm mobile money by hand |

## Mobile money

MTN and Airtel payments are collected by pawaPay. Sandbox and production are separate accounts with separate tokens: [dashboard.sandbox.pawapay.io](https://dashboard.sandbox.pawapay.io) and [dashboard.pawapay.io](https://dashboard.pawapay.io).

To go live:

1. Finish testing in the sandbox: `pnpm test:pawapay` passes, and an order from a phone works as the [developer guide](DEVELOPER_GUIDE.md#test-on-a-phone) describes.
2. In the **production** dashboard, set **Callback URLs → Deposits** to `https://solertianovarum.vercel.app/api/orders/pawapay/callback` (the domain, once connected). Leave Checkouts and Refunds empty, and leave **API Security** off: the server does not sign its requests.
3. Create a production API token. Put it in Vercel only, with `PAWAPAY_ENV=production`, never in a local `.env`: with it there, an order on your computer asks a real phone for real money.
4. Set `LICENCE_PRIVATE_KEY` if it is not set yet, and redeploy.
5. Buy the cheapest product with a real MTN number, then with Airtel, and check the keys arrive. Refund yourself from the pawaPay dashboard.

Leave the **IP allowlist** empty: Vercel's addresses change.

## Email

Gmail with an app password works from the first day. Once you own the domain, verify it at Resend and set `RESEND_FROM_EMAIL=info@solertianovarum.com`: mail from your own address looks more professional and is less likely to land in spam. Gmail then stays as the backup.

## Updates and recovery

- **Database changes** are applied automatically by the first request or start after a deploy.
- **To go back** on Vercel, use **Instant Rollback** on the deployment. This does not undo database changes.
- **Back up the database.** Check what your provider keeps on your plan, and export a copy with `pg_dump` every month.

## When something goes wrong

| Problem | Likely cause |
| --- | --- |
| Mobile money orders stay *Awaiting payment* | Check the callback URL in the pawaPay dashboard and the logs for `[pawapay]`. The order page also asks pawaPay itself, so a customer who keeps it open is confirmed anyway. For the others, choose **Check with pawaPay** on the order. |
| Apps say licences are not set up | `LICENCE_PRIVATE_KEY` is missing or not an Ed25519 key. |
| `/api/health` says `unavailable` | Right after the first start on an empty database, wait a few seconds while the tables are created. Otherwise: wrong `DATABASE_URL` or `DATABASE_SSL`, or the template's `host` and `database` placeholders left in. The logs show the reason after `[db]`. |
| The API is slow | The function and the database are in different regions. Check the region as in step 3. On Neon's free plan, the first request after a quiet period also waits for the database to wake. |
| No emails | Wrong SMTP values, or a Resend sender on a domain that is not verified. Look for `[email]` in the logs. |
| "wrong version number" in the logs | `EMAIL_SECURE=true` with port 587. Use `false`. |
| Links or the sitemap show the wrong address | `SITE_URL` was not set while building. Set it and redeploy. |
| `/admin` opens, but nothing loads | The API is not running. Check `/api/health` and the function logs. |
