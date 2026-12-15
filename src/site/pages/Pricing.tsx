import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { currentLanguage, rich, t } from "../i18n";
import { CURRENCIES, PLAN_GROUPS, PRICE_FAQS, convert, money, type Currency, type Rates } from "../pricing";
import { Checks, ClosingCall, Faq, PageHeader } from "../ui";

interface Prices {
  prices: Record<string, number>;
  rates: Rates | null;
  date: string | null;
}
const NONE: Prices = { prices: {}, rates: null, date: null };
const isCurrency = (v: unknown): v is Currency => CURRENCIES.includes(v as Currency);

function currencyName(code: Currency) {
  try {
    return new Intl.DisplayNames([currentLanguage()], { type: "currency" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function CurrencyOptions() {
  // Browsers and the build server may spell names differently, so names wait for the browser
  const [named, setNamed] = useState(false);
  useEffect(() => setNamed(true), []);
  return CURRENCIES.map((c) => {
    const name = named ? currencyName(c) : c;
    return (
      <option key={c} value={c}>
        {name === c ? c : `${c} · ${name}`}
      </option>
    );
  });
}

function Converter({ rates, date }: { rates: Rates; date: string }) {
  const [amount, setAmount] = useState("100");
  const [from, setFrom] = useState<Currency>("USD");
  const lang = currentLanguage();
  const value = Math.min(Math.max(Number(amount) || 0, 0), 1e12);
  return (
    <section id="converter" className="border-y border-line bg-mist">
      <div className="wrap grid gap-x-14 gap-y-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <h2 className="h2">{t("Currency converter")}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <label className="font-semibold">
              {t("Amount")}
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="field mt-1.5 font-normal"
              />
            </label>
            <label className="font-semibold">
              {t("Currency")}
              <select
                value={from}
                onChange={(e) => setFrom(e.target.value as Currency)}
                className="field mt-1.5 font-normal"
              >
                <CurrencyOptions />
              </select>
            </label>
          </div>
          <p className="mt-5 text-sm text-body">
            {rich(
              "Rates from {date}, as a guide. Your bank may use a different rate. <a>Rates by Exchange Rate API</a>",
              {
                a: (text) => (
                  <a className="link" href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
                    {text}
                  </a>
                ),
              },
              { date: new Date(date).toLocaleDateString(lang, { dateStyle: "long" }) },
            )}
          </p>
        </div>
        <dl className="grid self-start rounded-xl border border-line bg-page px-5 sm:grid-cols-2 sm:gap-x-10">
          {CURRENCIES.filter((c) => c !== from).map((c) => (
            <div key={c} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
              <dt className="min-w-0 text-body">{currencyName(c)}</dt>
              <dd className="text-end font-semibold tabular-nums">
                <bdi>{money(convert(value, from, c, rates), c, lang)}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function PricingPage() {
  const [data, setData] = useState<Prices | null>(null);
  const [currency, setCurrency] = useState<Currency>("RWF");

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("currency");
    } catch {
      /* storage is blocked; the default works */
    }
    const inRwanda = Intl.DateTimeFormat().resolvedOptions().timeZone === "Africa/Kigali";
    setCurrency(isCurrency(saved) ? saved : inRwanda ? "RWF" : "USD");
    fetch("/api/site/prices")
      .then((r) => r.json())
      .then((r) => setData(r.data ?? NONE))
      .catch(() => setData(NONE));
  }, []);

  const choose = (c: Currency) => {
    setCurrency(c);
    try {
      localStorage.setItem("currency", c);
    } catch {
      /* kept for this visit only */
    }
  };

  const shown: Currency = data?.rates ? currency : "RWF";
  const price = (id: string) => {
    const amount = data?.prices[id];
    if (amount === undefined) return null;
    if (amount === 0) return t("Free");
    const text = money(
      data?.rates ? convert(amount, "RWF", shown, data.rates) : amount,
      shown,
      currentLanguage(),
    );
    return shown === "RWF" ? text : `≈ ${text}`;
  };

  return (
    <>
      <PageHeader
        title="Clear prices, agreed in writing"
        intro="See where each service starts, in your own currency. You approve the final price before any work begins."
      />

      <div className="wrap py-14 sm:py-20">
        {data?.rates && (
          <label className="flex flex-wrap items-center gap-3 font-semibold">
            {t("Show prices in")}
            <select
              value={currency}
              onChange={(e) => choose(e.target.value as Currency)}
              className="field w-auto! max-w-full font-normal"
            >
              <CurrencyOptions />
            </select>
          </label>
        )}
        {PLAN_GROUPS.map((group) => (
          <section key={group.title} className="mt-12 first:mt-0">
            <h2 className="h2">{t(group.title)}</h2>
            <ul className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {group.plans.map((plan) => {
                const amount = price(plan.id);
                return (
                  <li key={plan.id} className="flex flex-col rounded-xl border border-line p-6">
                    <h3 className="h3">{t(plan.name)}</h3>
                    <p className="mt-2 text-body">{t(plan.text)}</p>
                    {/* Hidden, not removed, until prices arrive, so nothing jumps */}
                    <div className={`mt-5 mb-6 min-h-16 ${data ? "" : "invisible"}`}>
                      {amount ? (
                        <>
                          {data?.prices[plan.id] !== 0 && <p className="text-sm text-body">{t("From")}</p>}
                          <p className="font-display text-2xl font-bold tabular-nums">
                            <bdi>{amount}</bdi>
                          </p>
                          <p className="text-sm text-body">{t(plan.unit)}</p>
                        </>
                      ) : (
                        <p className="font-display text-2xl font-bold">{t("Price on request")}</p>
                      )}
                    </div>
                    <Checks items={plan.includes} />
                    <div className="mt-auto pt-7">
                      <Link to={plan.to} className="btn-quiet w-full">
                        {t(plan.action)}
                        <span className="sr-only">: {t(plan.name)}</span>
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="mt-10 max-w-[64ch] text-body">
          {rich("<a>Educatum and Umuhanda Prep</a> are still in development. We will publish their prices when they open.", {
            a: (text) => (
              <Link to="/products" className="link">
                {text}
              </Link>
            ),
          })}
        </p>
      </div>

      {data?.rates && data.date && <Converter rates={data.rates} date={data.date} />}

      <section className="wrap grid gap-x-14 gap-y-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="h2">{t("Questions about price")}</h2>
        <Faq items={PRICE_FAQS} />
      </section>
      <ClosingCall />
    </>
  );
}
