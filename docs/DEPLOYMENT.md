# Deployment guide

The platform has two parts: the app (pages and API) and a PostgreSQL database. You can run the app on Vercel or as a Docker container. The database is always separate.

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

Vercel does not run PostgreSQL itself. Create a database with a provider such as Neon or Supabase, in a region near your visitors, and copy its **pooled** connection string. Pooling matters because Vercel can open many connections at once.

### 2. Set the variables

In the Vercel project, open **Settings → Environment Variables** and add these for Production:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The pooled connection string |
| `DATABASE_SSL` | `true` |
| `SITE_URL` | `https://solertianovarum.com`, without a slash at the end |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_USERNAME` | The first admin |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE` | `smtp.gmail.com`, `587`, `false` |
| `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` | The mailbox, its app password and the sender shown |

For Preview, use a **different database**. Otherwise test deployments change the real one.

### 3. Deploy

Push to GitHub, or run `npx vercel deploy`. [vercel.json](../vercel.json) already holds the build settings, so leave the ones in the dashboard alone. If the project has a **Root Directory**, it must be the repository root.

In **Settings → Functions**, choose the region closest to the database.

### 4. Check it

1. Open `/api/health`. It must say `"database":"connected"`. This first request also creates the tables and the first admin.
2. Sign in at `/admin`. This proves that email works.
3. Send a message from the contact page and find it in the inbox.
4. Remove `ADMIN_PASSWORD` from the variables and redeploy.

### 5. Connect the domain

Add `solertianovarum.com` under **Settings → Domains**, and create the DNS records it shows at your domain registrar.

## Docker

```bash
docker build --build-arg SITE_URL=https://solertianovarum.com -t solertia-website .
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

## Email

Gmail with an app password works from the first day. Once you own the domain, verify it at Resend and set `RESEND_FROM_EMAIL=info@solertianovarum.com`: mail from your own address looks more professional and is less likely to land in spam. Gmail then stays as the backup.

## Updates and recovery

- **Database changes** are applied automatically by the first request or start after a deploy.
- **To go back** on Vercel, use **Instant Rollback** on the deployment. This does not undo database changes.
- **Back up the database.** Check what your provider keeps on your plan, and export a copy with `pg_dump` every month.

## When something goes wrong

| Problem | Likely cause |
| --- | --- |
| `/api/health` says `unavailable` | Wrong `DATABASE_URL` or `DATABASE_SSL`. The logs show the reason after `[db]`. |
| No emails | Wrong SMTP values, or a Resend sender on a domain that is not verified. Look for `[email]` in the logs. |
| "wrong version number" in the logs | `EMAIL_SECURE=true` with port 587. Use `false`. |
| Links or the sitemap show the wrong address | `SITE_URL` was not set while building. Set it and redeploy. |
| `/admin` opens, but nothing loads | The API is not running. Check `/api/health` and the function logs. |
