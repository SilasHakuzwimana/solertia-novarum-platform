// Runs the real server against a disposable database:
//   TEST_DATABASE_URL=postgres://... pnpm test
// The database is ERASED first, so never point this at one you need.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { generateKeyPairSync, verify } from "node:crypto";
import { createServer as createHttpServer, type Server as HttpServer } from "node:http";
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
let pawapay: HttpServer;

/**
 * Stands in for pawaPay: accepts deposits, and reports each as the test decides.
 * Never the real sandbox: tests/pawapay.contract.ts covers that.
 */
const deposits = new Map<string, { body: any; status: string; failureCode?: string; amount?: string }>();
function fakePawapay(): Promise<HttpServer> {
  const server = createHttpServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const send = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (req.headers.authorization !== "Bearer sandbox-test-token") return send(401, { status: "REJECTED" });
    if (req.method === "POST" && req.url === "/v2/deposits") {
      const body = JSON.parse(raw);
      deposits.set(body.depositId, { body, status: "PROCESSING" });
      return send(200, { depositId: body.depositId, status: "ACCEPTED", created: new Date().toISOString() });
    }
    const id = req.url?.match(/^\/v2\/deposits\/([\w-]+)$/)?.[1];
    const d = id && deposits.get(id);
    if (req.method === "GET" && id) {
      if (!d) return send(200, { status: "NOT_FOUND" });
      return send(200, {
        status: "FOUND",
        data: {
          depositId: id,
          status: d.status,
          amount: d.amount ?? `${d.body.amount}.00`,
          currency: "RWF",
          country: "RWA",
          providerTransactionId: d.status === "COMPLETED" ? `MP${id.slice(0, 8)}` : undefined,
          ...(d.failureCode ? { failureReason: { failureCode: d.failureCode, failureMessage: "test" } } : {}),
        },
      });
    }
    send(404, {});
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}
const licenceKeys = generateKeyPairSync("ed25519");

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
  pawapay = await fakePawapay();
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
      PAWAPAY_ENV: "sandbox",
      PAWAPAY_API_TOKEN: "sandbox-test-token",
      PAWAPAY_API_URL: `http://127.0.0.1:${(pawapay.address() as AddressInfo).port}`,
      LICENCE_PRIVATE_KEY: licenceKeys.privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n"),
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
  pawapay?.close();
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

const until = async (check: () => Promise<boolean>, what: string) => {
  for (let i = 0; i < 50; i++) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`timed out waiting for ${what}`);
};
const lastDeposit = async (reference: string) =>
  (
    await db.query(
      "SELECT d.* FROM deposits d JOIN orders o ON o.id = d.order_id WHERE o.reference = $1 ORDER BY d.created_at DESC LIMIT 1",
      [reference],
    )
  ).rows[0];
/** Lets the next status poll ask pawaPay at once, instead of after a few seconds. */
const forgetCheck = (reference: string) =>
  db.query("UPDATE deposits SET checked_at = NOW() - INTERVAL '1 minute' WHERE order_id = (SELECT id FROM orders WHERE reference = $1)", [reference]);

test("paid products are ordered, paid by mobile money or by hand, and their keys activate apps", { skip }, async () => {
  const token = await signIn();
  const details = (name: string) => ({
    name,
    tagline: "Keeps viruses out.",
    summary: "Scans every file you open and blocks known threats.",
    audience: "For offices and schools",
    features: [],
    image: null,
  });
  const guard = { slug: "guard", status: "available", category: "security", details: details("Guard"), pricing: { model: "yearly", price: 25000, seats: 2 } };
  const kit = { slug: "pdf-kit", status: "available", category: "productivity", details: details("PDF Kit"), pricing: { model: "one-time", price: 10000, seats: 1 } };
  assert.equal((await call("/api/site/admin/products", { value: guard }, { token })).status, 201);
  assert.equal((await call("/api/site/admin/products", { value: kit }, { token })).status, 201);
  const free = { ...guard, slug: "free-thing", pricing: { model: "one-time", price: 0, seats: 1 } };
  assert.equal((await call("/api/site/admin/products", { value: free }, { token })).status, 400, "a paid product needs a price");

  // Mobile money goes through pawaPay; bank transfer only once staff give account details
  const methods = async () => (await call("/api/orders/methods")).data.data;
  assert.deepEqual(await methods(), [{ id: "mtn-momo", automatic: true }, { id: "airtel-money", automatic: true }]);
  const buyer = { product: "guard", fullName: "Aline Uwase", email: "aline@example.com", phone: "0783456789", phoneCountry: "RW", locale: "rw" };
  assert.ok((await call("/api/orders", { ...buyer, method: "bank" })).data.fields.method);
  assert.equal((await call("/api/site/payment", { value: { bank: "Bank of Kigali 00040-0000000-00" } })).status, 401);
  assert.equal((await call("/api/site/payment", { value: { bank: "Bank of Kigali 00040-0000000-00" } }, { token })).status, 200);
  assert.deepEqual((await methods()).at(-1), { id: "bank", automatic: false });
  assert.equal((await call("/api/orders", { ...buyer, product: "swift-files", method: "bank" })).status, 400, "free products are not sold");

  // pawaPay: the phone is required and must be Rwandan
  assert.ok((await call("/api/orders", { ...buyer, phone: "", method: "mtn-momo" })).data.fields.phone);
  assert.ok((await call("/api/orders", { ...buyer, phone: "0712 345678", phoneCountry: "KE", method: "mtn-momo" })).data.fields.phone);

  // The price comes from the product, whatever the visitor sends
  const momo = await call("/api/orders", { ...buyer, method: "mtn-momo", quantity: 2, amount: 1, unit_price: 1 });
  assert.equal(momo.status, 201, JSON.stringify(momo.data));
  assert.equal(momo.data.data.amount, 50000);
  assert.equal(momo.data.data.automatic, true);
  assert.deepEqual(momo.data.data.deposit, { status: "ACCEPTED", failureCode: null });
  const reference = momo.data.data.reference;
  const sent = deposits.get((await lastDeposit(reference)).id)!.body;
  assert.equal(sent.amount, "50000");
  assert.equal(sent.currency, "RWF");
  assert.deepEqual(sent.payer, { type: "MMO", accountDetails: { phoneNumber: "250783456789", provider: "MTN_MOMO_RWA" } });
  assert.match(sent.customerMessage, /^[a-zA-Z0-9 ]{4,22}$/);

  // Still waiting on the phone
  await forgetCheck(reference);
  const waiting = (await call(`/api/orders/${reference}/payment`)).data.data;
  assert.deepEqual(waiting, { status: "awaiting-payment", deposit: { status: "PROCESSING", failureCode: null } });
  assert.equal((await call(`/api/orders/${reference}/pay`, {})).status, 409, "no second prompt while one is open");

  // A callback is only a hint: the server asks pawaPay itself
  const depositId = (await lastDeposit(reference)).id;
  assert.equal((await call("/api/orders/pawapay/callback", { depositId, status: "COMPLETED" })).status, 200);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal((await db.query("SELECT status FROM orders WHERE reference = $1", [reference])).rows[0].status, "awaiting-payment");

  deposits.get(depositId)!.status = "COMPLETED";
  assert.equal((await call("/api/orders/pawapay/callback", { depositId })).status, 200);
  await until(async () => (await db.query("SELECT status FROM orders WHERE reference = $1", [reference])).rows[0].status === "paid", "the order to be paid");
  const paid = (await db.query("SELECT * FROM orders WHERE reference = $1", [reference])).rows[0];
  assert.equal(paid.confirmed_by, "pawaPay");
  assert.equal(paid.payment_reference, `MP${depositId.slice(0, 8)}`);
  assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM licences WHERE order_id = $1", [paid.id])).rows[0].n, 2);
  // pawaPay retries callbacks; a second one issues nothing more
  assert.equal((await call("/api/orders/pawapay/callback", { depositId })).status, 200);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM licences WHERE order_id = $1", [paid.id])).rows[0].n, 2);
  assert.equal((await call(`/api/orders/${reference}/payment`)).data.data.status, "paid");

  // A customer who closed the page, with no callback: staff ask pawaPay from the dashboard
  const quiet = (await call("/api/orders", { ...buyer, method: "mtn-momo" })).data.data;
  const quietId = (await db.query("SELECT id FROM orders WHERE reference = $1", [quiet.reference])).rows[0].id;
  assert.equal((await call(`/api/orders/admin/${quietId}/check`, {})).status, 401);
  const notYet = (await call(`/api/orders/admin/${quietId}/check`, {}, { token })).data.data;
  assert.deepEqual([notYet.paid, notYet.deposit.status], [false, "PROCESSING"]);
  deposits.get((await lastDeposit(quiet.reference)).id)!.status = "COMPLETED";
  const found = (await call(`/api/orders/admin/${quietId}/check`, {}, { token })).data.data;
  assert.equal(found.paid, true);
  assert.equal(found.keys.length, 1);
  assert.equal((await db.query("SELECT status FROM orders WHERE id = $1", [quietId])).rows[0].status, "paid");
  const twice = (await call(`/api/orders/admin/${quietId}/check`, {}, { token })).data.data;
  assert.deepEqual([twice.paid, twice.keys], [false, []], "keys are issued once");

  // A declined prompt can be sent again
  const declined = (await call("/api/orders", { ...buyer, phone: "0783456039", method: "mtn-momo" })).data.data;
  const first = (await lastDeposit(declined.reference)).id;
  Object.assign(deposits.get(first)!, { status: "FAILED", failureCode: "PAYMENT_NOT_APPROVED" });
  await forgetCheck(declined.reference);
  assert.deepEqual((await call(`/api/orders/${declined.reference}/payment`)).data.data.deposit, {
    status: "FAILED",
    failureCode: "PAYMENT_NOT_APPROVED",
  });
  const again = await call(`/api/orders/${declined.reference}/pay`, {});
  assert.equal(again.status, 200);
  assert.notEqual((await lastDeposit(declined.reference)).id, first);

  // Money that does not match the order never releases keys
  const short = (await call("/api/orders", { ...buyer, phone: "0733456789", method: "airtel-money" })).data.data;
  const shortId = (await lastDeposit(short.reference)).id;
  assert.equal(deposits.get(shortId)!.body.payer.accountDetails.provider, "AIRTEL_RWA");
  Object.assign(deposits.get(shortId)!, { status: "COMPLETED", amount: "100.00" });
  await forgetCheck(short.reference);
  const checked = (await call(`/api/orders/${short.reference}/payment`)).data.data;
  assert.equal(checked.status, "awaiting-payment");
  assert.equal(checked.deposit.status, "IN_RECONCILIATION");

  // Bank transfer: staff confirm by hand and see the keys once
  const bank = await call("/api/orders", { ...buyer, method: "bank" });
  assert.equal(bank.status, 201);
  assert.equal(bank.data.data.payTo, "Bank of Kigali 00040-0000000-00");
  assert.equal((await call("/api/orders/admin")).status, 401);
  const listed = (await call("/api/orders/admin?status=awaiting-payment", undefined, { token })).data.data.orders;
  const order = listed.find((o: any) => o.reference === bank.data.data.reference);
  assert.ok(order);
  assert.equal((await call(`/api/orders/admin/${order.id}/paid`, { paymentReference: "" }, { token })).status, 400);
  const confirmed = await call(`/api/orders/admin/${order.id}/paid`, { paymentReference: "FT26351XYZ" }, { token });
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.data));
  const [key] = confirmed.data.data.keys;
  assert.match(key, /^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){3}$/);
  assert.equal((await call(`/api/orders/admin/${order.id}/paid`, { paymentReference: "FT26351XYZ" }, { token })).status, 409);
  const stored = JSON.stringify((await db.query("SELECT * FROM licences")).rows);
  assert.ok(!stored.includes(key.replace(/-/g, "")) && !stored.includes(key), "keys are stored only as hashes");

  // Apps activate, within the device limit, and can check the file offline
  const publicKey = await (await fetch(`${base}/api/licences/public-key`)).text();
  const activate = (device: string, k = key, product = "guard") =>
    call("/api/licences/activate", { key: k, product, device, name: `PC ${device}` });
  const one = await activate("device-0001");
  assert.equal(one.status, 200, JSON.stringify(one.data));
  const [body, signature] = one.data.data.licence.split(".");
  assert.ok(verify(null, Buffer.from(body), publicKey, Buffer.from(signature, "base64url")));
  const payload = JSON.parse(Buffer.from(body, "base64url").toString());
  assert.equal(payload.product, "guard");
  assert.equal(payload.device, "device-0001");
  assert.equal(payload.model, "yearly");
  assert.equal(payload.seats, 2);
  assert.equal((await activate("device-0002", ` ${key.toLowerCase().replace(/-/g, " ")} `)).data.data.devices, 2);
  const full = await activate("device-0003");
  assert.equal(full.status, 409);
  assert.equal(full.data.code, "device-limit");
  assert.equal((await activate("device-0001")).status, 200, "a device already counted refreshes");
  assert.equal((await activate("device-0001", key, "pdf-kit")).data.code, "invalid");
  assert.equal((await call("/api/licences/deactivate", { key, product: "guard", device: "device-0002" })).status, 200);
  assert.equal((await activate("device-0003")).status, 200);

  // Staff manage keys
  const hint = key.slice(-4);
  const [licence] = (await call(`/api/licences/admin?q=${hint}`, undefined, { token })).data.data.licences;
  assert.equal(licence.devices.length, 2);
  assert.equal((await call(`/api/licences/admin/${licence.id}/devices/device-0003`, undefined, { token, method: "DELETE" })).status, 200);
  assert.equal((await call(`/api/licences/admin/${licence.id}/reset`, {}, { token })).status, 200);
  assert.equal((await call(`/api/licences/admin?q=${hint}`, undefined, { token })).data.data.licences[0].devices.length, 0);
  assert.equal((await call(`/api/licences/admin/${licence.id}/revoke`, {}, { token })).status, 200);
  assert.equal((await activate("device-0001")).data.code, "revoked");
  assert.equal((await call(`/api/licences/admin/${licence.id}/restore`, {}, { token })).status, 200);

  // Renewal by order adds a year to the same key
  assert.ok((await call("/api/orders", { ...buyer, method: "bank", renew: key, quantity: 2 })).data.fields.quantity);
  assert.ok((await call("/api/orders", { ...buyer, method: "bank", renew: "AAAAA-AAAAA-AAAAA-AAAAA" })).data.fields.renew);
  const renewal = (await call("/api/orders", { ...buyer, method: "bank", renew: key })).data.data;
  const renewalId = (await db.query("SELECT id FROM orders WHERE reference = $1", [renewal.reference])).rows[0].id;
  const before = new Date(licence.expires_at).getTime();
  const renewed = (await call(`/api/orders/admin/${renewalId}/paid`, { paymentReference: "FT26352ABC" }, { token })).data.data;
  assert.deepEqual(renewed.keys, []);
  assert.ok(new Date(renewed.renewed.expires).getTime() - before > 360 * 86_400_000);

  // A lost key is replaced; the old one stops working
  const replaced = (await call(`/api/licences/admin/${licence.id}/replace`, {}, { token })).data.data;
  assert.notEqual(replaced.key, key);
  assert.equal((await activate("device-0001")).data.code, "invalid");
  assert.equal((await activate("device-0001", replaced.key)).status, 200);

  // Expired keys stop activating
  await db.query("UPDATE licences SET expires_at = NOW() - INTERVAL '1 day' WHERE id = $1", [licence.id]);
  assert.equal((await activate("device-0001", replaced.key)).data.code, "expired");

  // One-time keys never expire, and cannot be renewed
  const kitOrder = (await call("/api/orders", { ...buyer, product: "pdf-kit", method: "bank" })).data.data;
  const kitId = (await db.query("SELECT id FROM orders WHERE reference = $1", [kitOrder.reference])).rows[0].id;
  const [kitKey] = (await call(`/api/orders/admin/${kitId}/paid`, { paymentReference: "FT26353DEF" }, { token })).data.data.keys;
  const kitFile = (await activate("device-0001", kitKey, "pdf-kit")).data.data;
  assert.equal(kitFile.expires, null);
  assert.ok((await call("/api/orders", { ...buyer, product: "pdf-kit", method: "bank", renew: kitKey })).data.fields.renew);

  // Cancelling, only while unpaid
  const dropped = (await call("/api/orders", { ...buyer, method: "bank" })).data.data;
  const droppedId = (await db.query("SELECT id FROM orders WHERE reference = $1", [dropped.reference])).rows[0].id;
  assert.equal((await call(`/api/orders/admin/${droppedId}/cancel`, {}, { token })).status, 200);
  assert.equal((await call(`/api/orders/admin/${droppedId}/paid`, { paymentReference: "FT1234" }, { token })).status, 409);
  assert.equal((await call(`/api/orders/admin/${droppedId}/cancel`, {}, { token })).status, 409);
  // These orders count against the hourly form limit the next tests also use
  await db.query("DELETE FROM rate_limits WHERE key LIKE 'form:%'");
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
