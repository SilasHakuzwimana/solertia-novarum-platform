// Runs the real server against a disposable database:
//   TEST_DATABASE_URL=postgres://... pnpm test
// The database is ERASED first, so never point this at one you need.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type AddressInfo, type Server } from "node:net";
import { after, before, test } from "node:test";
import pg from "pg";

const url = process.env.TEST_DATABASE_URL;
const port = 47310;
const base = `http://127.0.0.1:${port}`;
const EMAIL = "admin@example.com";
const PASSWORD = "Correct-Horse-1";
const skip = url ? false : "set TEST_DATABASE_URL to run";

let server: ChildProcess;
let db: pg.Pool;
let mail: Server;

/** Accepts and discards email, so the tests need no mail account and never send real mail. */
function fakeMailServer(): Promise<Server> {
  const smtp = createServer((socket) => {
    let inBody = false;
    let buffer = "";
    socket.on("error", () => {});
    socket.write("220 test\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split("\r\n");
      buffer = lines.pop()!;
      for (const line of lines) {
        if (inBody) {
          if (line !== ".") continue;
          inBody = false;
          socket.write("250 ok\r\n");
        } else if (/^DATA/i.test(line)) {
          inBody = true;
          socket.write("354 go\r\n");
        } else if (/^EHLO/i.test(line)) socket.write("250-test\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH/i.test(line)) socket.write("235 ok\r\n");
        else if (/^QUIT/i.test(line)) socket.end("221 bye\r\n");
        else socket.write("250 ok\r\n");
      }
    });
  });
  return new Promise((resolve) => smtp.listen(0, "127.0.0.1", () => resolve(smtp)));
}

async function call(path: string, body?: unknown, opts: { token?: string; method?: string; from?: string } = {}) {
  const res = await fetch(base + path, {
    method: opts.method ?? (body ? "POST" : "GET"),
    headers: {
      "Content-Type": "application/json",
      ...(opts.from ? { "Sec-Fetch-Site": opts.from } : {}),
      ...(opts.token ? { Cookie: opts.token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const cookie = res.headers.get("set-cookie") ?? "";
  return { status: res.status, cookie, data: (await res.json().catch(() => null)) as any };
}
const code = async (type: string) =>
  (await db.query("SELECT otp_code FROM admin_otp WHERE email = $1 AND type = $2", [EMAIL, type]))
    .rows[0]?.otp_code as string;

async function signIn(password = PASSWORD) {
  const login = await call("/api/auth/login", { email: EMAIL, password });
  assert.equal(login.status, 200, JSON.stringify(login.data));
  const done = await call("/api/auth/verify-otp", {
    email: EMAIL,
    otp: await code("login"),
    loginToken: login.data.loginToken,
  });
  assert.equal(done.status, 200, JSON.stringify(done.data));
  assert.match(done.cookie, /HttpOnly; SameSite=Strict/);
  assert.equal(done.data.token, undefined);
  return done.cookie.split(";")[0];
}

before(async () => {
  if (!url) return;
  db = new pg.Pool({ connectionString: url });
  await db.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  mail = await fakeMailServer();
  server = spawn("npx", ["tsx", "server.ts"], {
    detached: true,
    stdio: process.env.DEBUG ? "inherit" : "ignore",
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      DATABASE_URL: url,
      DATABASE_SSL: "false",
      ADMIN_EMAIL: EMAIL,
      ADMIN_PASSWORD: PASSWORD,
      ADMIN_INVITE_CODE: "let-me-in",
      EMAIL_HOST: "127.0.0.1",
      EMAIL_PORT: String((mail.address() as AddressInfo).port),
      EMAIL_SECURE: "false",
      EMAIL_USER: "test",
      EMAIL_PASS: "test",
      RESEND_API_KEY: "",
      RATES_URL: `data:application/json,${encodeURIComponent(JSON.stringify({ time_last_update_unix: 1797292951, rates: { RWF: 1460, USD: 1, EUR: 0.85, GBP: 0.75, KES: 129, UGX: 3600, TZS: 2450, ZAR: 17, CAD: 1.4, CHF: 0.8, AED: 3.67, CNY: 7.1 } }))}`,
    },
  });
  for (let i = 0; i < 100; i++) {
    const health = await call("/api/health").catch(() => null);
    if (health?.data?.database === "connected") return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("server did not start");
});
after(async () => {
  if (server?.pid) process.kill(-server.pid);
  mail?.close();
  await db?.end();
});

test("visitors cannot read, change or delete records, or send mail", { skip }, async () => {
  for (const r of ["partnerships", "applications", "leads"]) {
    assert.equal((await call(`/api/${r}`)).status, 404);
    assert.equal((await call(`/api/${r}/1`)).status, 404);
    assert.equal((await call(`/api/${r}/1`, undefined, { method: "DELETE" })).status, 404);
    assert.equal((await call(`/api/${r}/admin/all`)).status, 401);
  }
  assert.equal((await call("/api/stats/date-range?startDate=2020-01-01&endDate=2030-01-01")).status, 401);
  assert.equal((await call("/api/inbox/replies", { to: "a@b.co", subject: "x", message: "y" })).status, 401);
  assert.equal((await call("/api/announcements", { text: "hacked" })).status, 401);
});

test("forms save, and bad input is explained per field", { skip }, async () => {
  const bad = await call("/api/partnerships", { companyName: "A", email: "nope" });
  assert.equal(bad.status, 400);
  assert.ok(bad.data.fields.email && bad.data.fields.projectScope);

  const sent = [
    ["partnerships", { companyName: "GS Mareba", contactName: "Aline", email: "a@example.com", phone: "+250 788 000 000", projectScope: "Attendance system please", selectedServices: ["iot", "custom-software"] }],
    ["applications", { fullName: "Jean Test", email: "j@example.com", trackId: "fullstack-java", placement: "Online level check: Foundation" }],
    ["leads", { kind: "product", product: "educatum", fullName: "Head Teacher", email: "h@example.com", organization: "GS Test" }],
    ["leads", { kind: "contact", fullName: "Visitor", email: "v@example.com", subject: "Partnership", message: "Hello there", locale: "rw" }],
  ] as const;
  for (const [path, body] of sent) assert.equal((await call(`/api/${path}`, body)).status, 201);

  // The hidden field marks a bot: accepted politely, stored nowhere
  await call("/api/leads", { fullName: "Bot", email: "b@example.com", message: "spam spam", website: "x" });
  const { rows } = await db.query("SELECT count(*)::int AS n FROM leads");
  assert.equal(rows[0].n, 2);
  const locales = await db.query("SELECT locale FROM leads ORDER BY id");
  assert.deepEqual(locales.rows.map((r) => r.locale), ["en", "rw"]);
});

test("admin signs in, works through records and signs out", { skip }, async () => {
  const token = await signIn();
  assert.equal((await call("/api/auth/check", undefined, { token })).status, 200);

  const list = await call("/api/partnerships/admin/all", undefined, { token });
  assert.deepEqual(list.data.data[0].selected_services, ["iot", "custom-software"]);
  const path = `/api/partnerships/admin/${list.data.data[0].id}`;
  const saved = await call(path, { status: "in-review", notes: "Called" }, { token, method: "PUT" });
  assert.equal(saved.data.data.status, "in-review");
  assert.equal((await call(path, { status: "bogus" }, { token, method: "PUT" })).status, 400);

  // A reply goes out, is kept, and moves the enquiry on
  const lead = (await call("/api/leads/admin/all", undefined, { token })).data.data[0];
  const reply = { resource: "leads", recordId: lead.id, subject: "Your question", message: "Yes, we can." };
  assert.equal((await call("/api/inbox/replies", reply, { token })).status, 200);
  assert.equal((await call("/api/inbox/replies", { ...reply, recordId: 9999 }, { token })).status, 404);
  assert.equal((await call("/api/inbox/replies", { subject: "x", message: "y" }, { token })).status, 400);
  const [kept] = (await call("/api/inbox/replies", undefined, { token })).data.data;
  assert.deepEqual([kept.to_email, kept.record_id, kept.sent_by], [lead.email, lead.id, EMAIL]);
  const answered = (await call("/api/leads/admin/all", undefined, { token })).data.data;
  assert.equal(answered.find((l: any) => l.id === lead.id).status, "in-review");

  const stats = await call("/api/stats/admin", undefined, { token });
  assert.equal(stats.data.data.total.leads, 2);
  assert.equal(stats.data.data.pending, 2);

  assert.equal((await call("/api/site/prices", { value: {} })).status, 401);
  assert.equal((await call("/api/site/admin/jobs")).status, 401);
  assert.equal((await call("/api/site/prices", { value: { website: -5 } }, { token })).status, 400);
  assert.equal((await call("/api/site/prices", { value: { nothing: 5 } }, { token })).status, 400);
  assert.equal((await call("/api/site/prices", { value: { website: 600000, course: 0 } }, { token })).status, 200);
  const priced = (await call("/api/site/prices")).data.data;
  assert.deepEqual(priced.prices, { website: 600000, course: 0 });
  assert.equal(priced.rates.RWF, 1460);
  const job = { title: "Trainer", type: "Part-time", place: "Bugesera", description: "Teach Java to small groups." };
  const jobs = [{ ...job, closes: "2099-01-31" }, { ...job, title: "Old job", closes: "2020-01-31" }];
  assert.equal((await call("/api/site/jobs", { value: [{ ...job, closes: "" }] }, { token })).status, 400);
  assert.equal((await call("/api/site/jobs", { value: jobs }, { token })).status, 200);
  assert.deepEqual((await call("/api/site/jobs")).data.data.map((j: any) => j.title), ["Trainer"]);
  assert.equal((await call("/api/site/admin/jobs", undefined, { token })).data.data.length, 2);
  const links = { linkedin: "https://www.linkedin.com/company/solertia", x: "" };
  assert.equal((await call("/api/site/social", { value: links })).status, 401);
  for (const bad of ["javascript:alert(1)", "http://www.linkedin.com/company/a", "https://linkedin.com.evil.example/a", "https://linkedin.com/"])
    assert.ok((await call("/api/site/social", { value: { linkedin: bad } }, { token })).data.fields.linkedin, bad);
  assert.equal((await call("/api/site/social", { value: links }, { token })).status, 200);
  assert.deepEqual((await call("/api/site/social")).data.data, { linkedin: links.linkedin });
  const applicant = { kind: "career", fullName: "Keza", email: "keza@example.com", subject: "Trainer", message: "I teach Java." };
  assert.equal((await call("/api/leads", { ...applicant, link: "javascript:alert(1)" })).status, 400);
  assert.equal((await call("/api/leads", { ...applicant, link: "https://example.com/cv" })).status, 201);

  const translations = { fr: "Inscriptions ouvertes", xx: "Unknown language", rw: " " };
  await call("/api/announcements", { text: "Intake is open", translations }, { token });
  const live = (await call("/api/announcements/active")).data.data;
  assert.equal(live.text, "Intake is open");
  assert.deepEqual(live.translations, { fr: "Inscriptions ouvertes" });

  assert.equal((await call(path, undefined, { token, method: "DELETE" })).status, 200);
  await call("/api/auth/logout", {}, { token });
  assert.equal((await call("/api/auth/check", undefined, { token })).status, 401);
});

test("products and client stories are managed in the dashboard", { skip }, async () => {
  const token = await signIn();
  const file = {
    id: "win64abcd",
    platform: "windows",
    label: "64-bit installer",
    url: "https://downloads.example.com/swift/1.2.0/swift-setup.exe",
    version: "1.2.0",
    size: 48_200_000,
    sha256: "a".repeat(64),
  };
  const swift = {
    slug: "swift-files",
    status: "available",
    category: "utilities",
    details: {
      name: "Swift Files",
      tagline: "Move files between phone and computer.",
      summary: "Send photos and documents across your own Wi-Fi, without cables or internet.",
      audience: "For anyone with a phone and a computer",
      features: [{ title: "No internet", text: "Works on your own network." }],
      image: null,
    },
    downloads: [file],
  };
  assert.equal((await call("/api/site/admin/products", { value: swift })).status, 401);
  assert.equal((await call("/api/site/admin/products")).status, 401);

  // Each product is saved on its own; nobody overwrites a change they have not seen
  assert.equal((await call("/api/site/admin/products", { value: swift }, { token })).status, 201);
  assert.equal((await call("/api/site/admin/products", { value: swift }, { token })).status, 409);
  const educatum = { slug: "educatum", status: "available", link: "https://educatum.example", category: "education" };
  const put = (slug: string, value: object, version: number) =>
    call(`/api/site/admin/products/${slug}`, { value, version }, { token, method: "PUT" });
  assert.equal((await put("educatum", educatum, 0)).data.data.version, 1);
  assert.equal((await put("educatum", { ...educatum, link: "" }, 0)).status, 409);
  assert.equal((await put("umuhanda-prep", { slug: "umuhanda-prep", status: "hidden", category: "education" }, 0)).status, 200);
  const order = { slugs: ["swift-files", "educatum", "umuhanda-prep"] };
  assert.equal((await call("/api/site/admin/products-order", order, { token, method: "PUT" })).status, 200);

  const list = await fetch(`${base}/api/site/products`);
  assert.match(list.headers.get("cache-control") ?? "", /s-maxage=60/, "the host may cache what visitors read");
  const shown = (await list.json()).data;
  assert.deepEqual(
    shown.map((p: any) => [p.slug, p.status, p.platforms]),
    [["swift-files", "available", ["windows"]], ["educatum", "available", ["web"]], ["umuhanda-prep", "hidden", []]],
  );
  assert.equal(shown[0].details.features, undefined, "lists leave out what only the product page needs");
  const page = (await call("/api/site/products/swift-files")).data.data;
  assert.equal(page.downloads[0].url, undefined, "file addresses stay behind the counting link");
  assert.equal((await call("/api/site/products/umuhanda-prep")).status, 404);
  assert.match(await (await fetch(`${base}/products-sitemap.xml`)).text(), /\/products\/swift-files</);

  // Downloads go through a redirect that counts people, not robots
  const download = (agent: string, method = "GET") =>
    fetch(`${base}/api/site/products/swift-files/download/${file.id}`, { method, redirect: "manual", headers: { "User-Agent": agent } });
  const sent = await download("Mozilla/5.0 (Windows NT 10.0; Win64; x64)");
  assert.equal(sent.status, 302);
  assert.equal(sent.headers.get("location"), file.url);
  await download("Googlebot/2.1");
  await download("Mozilla/5.0", "HEAD");
  assert.equal((await fetch(`${base}/api/site/products/swift-files/download/nope`, { redirect: "manual" })).status, 404);
  let counted;
  for (let i = 0; i < 20 && !counted; i++) {
    counted = (await call("/api/site/admin/products", undefined, { token })).data.data.counts["swift-files"]?.[file.id];
    if (!counted) await new Promise((r) => setTimeout(r, 100));
  }
  assert.deepEqual(counted, { recent: 1, total: 1 });

  // Interest only in products visitors can see, named in the inbox
  const person = { kind: "product", fullName: "Jean Bosco", email: "jean@example.com" };
  assert.equal((await call("/api/leads", { ...person, product: "umuhanda-prep" })).status, 400);
  assert.equal((await call("/api/leads", { ...person, product: "no-such-thing" })).status, 400);
  assert.equal((await call("/api/leads", { ...person, product: "swift-files" })).status, 201);
  const lead = (await db.query("SELECT product, subject FROM leads WHERE email = $1", [person.email])).rows[0];
  assert.deepEqual(lead, { product: "swift-files", subject: "Swift Files" });

  // A new address keeps the counts; products from the code can only be hidden
  assert.equal((await put("swift-files", { ...swift, slug: "swift-share" }, 1)).status, 200);
  const renamed = (await call("/api/site/admin/products", undefined, { token })).data.data;
  assert.equal(renamed.counts["swift-share"][file.id].total, 1);
  assert.equal((await put("swift-share", { ...swift, slug: "educatum" }, 2)).status, 409);
  assert.equal((await call("/api/site/admin/products/educatum", undefined, { token, method: "DELETE" })).status, 404);
  assert.equal((await call("/api/site/admin/products/swift-share", undefined, { token, method: "DELETE" })).status, 200);
  assert.equal((await call("/api/site/products/swift-share")).status, 404);

  // Pictures: only real ones, only from staff, kept by the browser for good
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  );
  const upload = (body: Buffer, type: string, cookie?: string) =>
    fetch(`${base}/api/site/images`, { method: "POST", headers: { "Content-Type": type, ...(cookie ? { Cookie: cookie } : {}) }, body });
  assert.equal((await upload(png, "image/png")).status, 401);
  assert.equal((await upload(Buffer.from("<svg onload=alert(1)>"), "image/png", token)).status, 400);
  const stored = await upload(png, "image/png", token);
  assert.equal(stored.status, 201);
  const { src } = (await stored.json()).data;
  const image = await fetch(base + src);
  assert.equal(image.headers.get("content-type"), "image/png");
  assert.match(image.headers.get("cache-control") ?? "", /immutable/);
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
  assert.equal((await fetch(`${base}/api/site/images/999999`)).status, 404);

  const story = { id: "abcd1234", quote: "They finished on time and trained our staff.", name: "Aline", published: true };
  const draft = { ...story, id: "draft1", photo: { src, width: 1, height: 1, alt: "" }, published: false };
  assert.equal((await call("/api/site/stories", { value: [story] })).status, 401);
  assert.equal((await call("/api/site/stories", { value: [story, draft] }, { token })).status, 200);
  assert.deepEqual((await call("/api/site/stories")).data.data.map((s: any) => s.id), ["abcd1234"]);
  assert.equal((await call("/api/site/admin/stories", undefined, { token })).data.data.length, 2);
});

test("input is cleaned, and answers outside our lists are refused", { skip }, async () => {
  const base = { fullName: "Aline\u202E\u0000  Uwase", email: "clean@example.com", subject: "My own subject" };
  const lead = (extra: object) => call("/api/leads", { ...base, message: "Hello there", ...extra });
  const lastLead = async () => (await db.query("SELECT * FROM leads ORDER BY id DESC LIMIT 1")).rows[0];

  assert.equal((await lead({ phone: "0788 123 456", phoneCountry: "RW", message: "One\r\nTwo" })).status, 201);
  let row = await lastLead();
  assert.deepEqual([row.full_name, row.phone, row.subject, row.message], ["Aline Uwase", "+250 788 123 456", "My own subject", "One\nTwo"]);
  assert.equal((await lead({ phone: "07400 123456", phoneCountry: "GB" })).status, 201);
  assert.equal((await lastLead()).phone, "+44 7400 123456");
  assert.ok((await lead({ phone: "12", phoneCountry: "GB" })).data.fields.phone);
  assert.ok((await lead({ phone: "0788 123 456<script>" })).data.fields.phone);
  for (const email of ["", "plain", "a@b", "a..b@example.com", ".a@example.com", "a b@example.com", "a@-example.com", "a@example.com, b@example.com"])
    assert.ok((await lead({ email })).data.fields?.email, `accepted ${email}`);
  for (const [phone, phoneCountry] of [["abc", "RW"], ["0712 345678", "RW"], ["+250 78", "RW"], ["0788 123 456", "GB"]])
    assert.ok((await lead({ phone, phoneCountry })).data.fields?.phone, `accepted ${phone} in ${phoneCountry}`);
  assert.equal((await call("/api/auth/forgot-password", { email: "a@b" })).status, 400);
  assert.ok((await lead({ subject: "" })).data.fields.subject);
  assert.ok((await lead({ subject: "Visit https://spam.example" })).data.fields.subject);
  assert.ok((await lead({ message: "x".repeat(5001) })).data.fields.message);
  assert.equal((await lead({ message: "x\r\n".repeat(2499) + "xy" })).status, 201); // 5,000 as the form counts them
  assert.equal((await lead({ fullName: { $ne: 1 } })).status, 400);
  assert.equal((await lead({ message: "'); DROP TABLE leads; --" })).status, 201);
  assert.equal((await lastLead()).message, "'); DROP TABLE leads; --");

  const application = { fullName: "Jean", email: "j@example.com", trackId: "made-up" };
  assert.ok((await call("/api/applications", application)).data.fields.trackId);
  const request = { companyName: "GS", contactName: "Jo", email: "a@example.com", projectScope: "A longer text" };
  assert.ok((await call("/api/partnerships", { ...request, budgetRange: "made up" })).data.fields.budgetRange);
  assert.equal((await call("/api/leads", { ...base, message: "Forged" }, { from: "cross-site" })).status, 403);
});

test("the password step cannot be skipped", { skip }, async () => {
  assert.equal((await call("/api/auth/resend-otp", { email: EMAIL })).status, 401);
  const forged = Buffer.from(`${EMAIL}-${Date.now()}`).toString("base64");
  await call("/api/auth/login", { email: EMAIL, password: PASSWORD });
  const otp = await code("login");
  assert.equal((await call("/api/auth/verify-otp", { email: EMAIL, otp, loginToken: forged })).status, 401);
});

test("a code dies after five wrong tries", { skip }, async () => {
  const login = await call("/api/auth/login", { email: EMAIL, password: PASSWORD });
  const otp = await code("login");
  const wrong = otp === "111111" ? "222222" : "111111";
  const attempt = (o: string) =>
    call("/api/auth/verify-otp", { email: EMAIL, otp: o, loginToken: login.data.loginToken });
  for (let i = 0; i < 5; i++) assert.equal((await attempt(wrong)).status, 401);
  assert.equal((await attempt(otp)).status, 401);
});

test("creating an admin needs the invite code", { skip }, async () => {
  const body = { username: "Mallory", email: "m@example.com", password: "Abcdefg1", confirmPassword: "Abcdefg1" };
  assert.equal((await call("/api/auth/register", body)).status, 403);
  assert.equal((await call("/api/auth/register", { ...body, inviteCode: "guess" })).status, 403);
  assert.equal((await call("/api/auth/register", { ...body, inviteCode: "let-me-in" })).status, 201);
});

test("password reset hides unknown accounts and ends old sessions", { skip }, async () => {
  const token = await signIn();
  const unknown = await call("/api/auth/forgot-password", { email: "nobody@example.com" });
  const known = await call("/api/auth/forgot-password", { email: EMAIL });
  assert.equal(unknown.status, known.status);
  assert.equal(unknown.data.message, known.data.message);

  await new Promise((r) => setTimeout(r, 300));
  const next = "New-Password-2";
  const reset = await call("/api/auth/reset-password", {
    email: EMAIL,
    otp: await code("password_reset"),
    resetToken: known.data.resetToken,
    newPassword: next,
    confirmPassword: next,
  });
  assert.equal(reset.status, 200, JSON.stringify(reset.data));
  assert.equal((await call("/api/auth/check", undefined, { token })).status, 401);
  assert.ok(await signIn(next));
});
