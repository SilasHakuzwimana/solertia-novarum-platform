# Solertia Novarum website

The public website and admin dashboard of Solertia Novarum Ltd: software services, the Umuhanda Prep and Educatum products, and the training academy with its courses and internships.

**Live site:** <https://solertianovarum.vercel.app>

## Manuals

| Read this | To |
| --- | --- |
| [User guide](docs/USER_GUIDE.md) | Answer enquiries, update the site, and sell products from the dashboard |
| [Developer guide](docs/DEVELOPER_GUIDE.md) | Run, change and test the code |
| [Deployment guide](docs/DEPLOYMENT.md) | Put the site online, on Vercel or with Docker |

## What it does

**Public site**

- Eight languages: English, Kinyarwanda, French, Kiswahili, Spanish, Portuguese, Arabic and Chinese
- Light and dark themes
- Services, products, academy, internships, careers and pricing in 12 currencies
- Forms for projects, academy applications, product interest, jobs and messages
- A Java level check that suggests a starting level
- Products by category, with downloads and client stories
- Paid products: orders paid by MTN or Airtel mobile money through pawaPay, or by bank transfer, with licence keys that apps activate online and then use offline

**Admin dashboard (`/admin`)**

- Sign-in with a password and an emailed code
- One inbox for every enquiry, with replies by email
- Prices, job openings, social links and announcements
- Products, client stories, orders and licence keys
- Statistics, and reports as PDF, Excel, CSV or Word

## Quick start

You need Node.js 22, pnpm and PostgreSQL 16 or later.

```bash
git clone https://github.com/SilasHakuzwimana/solertia-novarum-platform.git
cd solertia-novarum-platform
pnpm install
cp env.example .env    # then fill it in; use DATABASE_SSL=false for a local database
```

Then start two terminals:

```bash
pnpm dev:api    # API on http://localhost:3004
pnpm dev        # site on http://localhost:3000
```

The server creates the database tables when it starts. To try the site and payments from a phone, follow [Test on a phone](docs/DEVELOPER_GUIDE.md#test-on-a-phone).

## Built with

React, Vite, Tailwind CSS, Express, PostgreSQL and TypeScript.

## Licence

This is proprietary software, not open source. You may not copy, modify, distribute or run it without written permission from Solertia Novarum Ltd. To ask for permission, write to info.solertianovarum@gmail.com. Read the full [licence](LICENSE).

## Contact

info.solertianovarum@gmail.com · +250 783 749 019
Bigaga, Bushenyi, Mareba, Bugesera, Eastern Province, Rwanda

Copyright © 2026 Solertia Novarum Ltd. All rights reserved.
