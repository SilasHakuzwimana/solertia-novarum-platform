import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { AdminService } from "../../api/admin.service";
import {
  CATEGORIES,
  FREE,
  PLATFORMS,
  PRODUCT_STATUSES,
  builtInProduct,
  categoryName,
  platformName,
  platformsOf,
  type Download,
  type PriceModel,
  type ProductDetails,
  type ProductEntry,
  type ProductStatus,
} from "../../site/catalog";
import { PictureField } from "./PictureField";
import { CLEAR, LOAD_FAILED, Status, UNSAVED, danger, input, primary, quiet, type Result } from "./form-kit";

/** As the API gives it: with the version a save must match. */
type Stored = ProductEntry & { version: number };
type Counts = Record<string, Record<string, { recent: number; total: number }>>;
/** A file being edited: its size is typed in megabytes. */
type DraftFile = Download & { sizeText: string };
type Draft = Omit<Stored, "downloads"> & { downloads: DraftFile[] };

const STATUS_LABELS: Record<ProductStatus, string> = {
  development: "In development: visitors can join the waiting list",
  available: "Available: visitors can open, download and ask about it",
  hidden: "Hidden: not shown anywhere on the site",
};
const SHORT_STATUS: Record<ProductStatus, string> = { development: "In development", available: "Available", hidden: "Hidden" };
const FILE_PLATFORMS = PLATFORMS.filter((p) => p.id !== "web");

const newId = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 24);
const toSlug = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
const nameOf = (e: ProductEntry) => builtInProduct(e.slug)?.name ?? e.details?.name ?? "";
const sum = (files: Record<string, { recent: number; total: number }> | undefined, key: "recent" | "total") =>
  Object.values(files ?? {}).reduce((n, f) => n + f[key], 0);

const toDraft = (p: Stored): Draft => ({
  ...p,
  downloads: p.downloads.map((d) => ({ ...d, sizeText: d.size ? String(Math.round(d.size / 1e5) / 10) : "" })),
});
const fromDraft = ({ version: _, downloads, ...p }: Draft): ProductEntry => ({
  ...p,
  downloads: downloads.map(({ sizeText, ...d }) => ({
    ...d,
    size: Number(sizeText) > 0 ? Math.round(Number(sizeText) * 1e6) : null,
  })),
});
const blank = (): Draft => ({
  slug: "",
  status: "development",
  link: "",
  category: "utilities",
  details: { name: "", tagline: "", summary: "", audience: "", features: [], image: null },
  downloads: [],
  notes: "",
  pricing: FREE,
  version: 0,
});
const blankFile = (): DraftFile => ({
  id: newId(),
  platform: "windows",
  label: "",
  url: "",
  version: "",
  size: null,
  sizeText: "",
  sha256: "",
  released: new Date().toLocaleDateString("en-CA"),
  requirements: "",
});

/** The catalog: a list to find, order and open products, and an editor for one product at a time. */
export function ProductsManager() {
  const [products, setProducts] = useState<Stored[] | null>(null);
  const [counts, setCounts] = useState<Counts>({});
  /** The product open in the editor; `from` is its address when it was opened, null for a new one. */
  const [editing, setEditing] = useState<{ from: string | null; draft: Draft } | null>(null);
  const [find, setFind] = useState("");
  const [orderChanged, setOrderChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(CLEAR);

  const load = () =>
    AdminService.getProducts().then((res) => {
      if (res.status !== 200) return setResult(LOAD_FAILED);
      setProducts(res.data.data.products);
      setCounts(res.data.data.counts);
      setOrderChanged(false);
    });
  useEffect(() => void load(), []);

  const shown = useMemo(() => {
    const words = find.trim().toLowerCase();
    return (products ?? []).filter(
      (p) => !words || `${nameOf(p)} ${p.slug} ${categoryName(p.category)}`.toLowerCase().includes(words),
    );
  }, [products, find]);

  const move = (i: number, by: number) => {
    const next = [...products!];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setProducts(next);
    setOrderChanged(true);
    setResult({ ok: true, text: "The new order is not saved yet." });
  };
  const saveOrder = async () => {
    setBusy(true);
    const res = await AdminService.reorderProducts(products!.map((p) => p.slug));
    setBusy(false);
    if (res.status === 200) {
      setOrderChanged(false);
      setResult({ ok: true, text: "Saved. The site lists products in this order within a minute." });
    } else setResult({ ok: false, text: res.data?.error ?? res.error ?? "Not saved. Try again." });
  };

  if (editing)
    return (
      <ProductEditor
        key={editing.from ?? "new"}
        from={editing.from}
        initial={editing.draft}
        counts={editing.from ? counts[editing.from] : undefined}
        onClose={(message) => {
          setEditing(null);
          if (message) setResult({ ok: true, text: message });
          void load();
        }}
      />
    );

  return (
    <section aria-labelledby="products-title" className="rounded-xl border border-line bg-page p-6 text-ink">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="products-title" className="text-lg font-bold">
            Products
          </h2>
          <p className="max-w-[75ch] text-sm text-body">
            The first 4 appear on the home page and the first 5 in the footer; the products page shows them all, by
            category. Interest arrives in the inbox, under Product interest.
          </p>
        </div>
        <button
          type="button"
          disabled={!products || orderChanged}
          onClick={() => setEditing({ from: null, draft: blank() })}
          className={quiet}
        >
          <Plus className="size-4" aria-hidden="true" /> Add a product
        </button>
      </div>

      {products && products.length > 6 && (
        <label className="mt-5 block max-w-md text-sm font-semibold">
          Find a product
          <span className="relative block">
            <Search className="pointer-events-none absolute start-3 top-1/2 mt-0.75 size-4 -translate-y-1/2 text-body" aria-hidden="true" />
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} className={`${input} ps-9`} />
          </span>
        </label>
      )}

      {products && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead className="border-b border-line text-body">
              <tr>
                <th scope="col" className="py-2 pe-3 font-semibold">
                  Order
                </th>
                <th scope="col" className="py-2 pe-3 font-semibold">
                  Product
                </th>
                <th scope="col" className="py-2 pe-3 font-semibold">
                  Category
                </th>
                <th scope="col" className="py-2 pe-3 font-semibold">
                  Status
                </th>
                <th scope="col" className="py-2 pe-3 font-semibold">
                  Price
                </th>
                <th scope="col" className="py-2 pe-3 font-semibold">
                  Works on
                </th>
                <th scope="col" className="py-2 pe-3 text-right font-semibold">
                  Downloads, 30 days / all
                </th>
                <th scope="col" className="py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => {
                const i = products.indexOf(p);
                const name = nameOf(p);
                return (
                  <tr key={p.slug} className="border-b border-line">
                    <td className="py-2 pe-3">
                      <span className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => move(i, -1)}
                          disabled={i === 0 || Boolean(find)}
                          className={`${quiet} px-2.5`}
                          aria-label={`Move ${name} up`}
                        >
                          <ArrowUp className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(i, 1)}
                          disabled={i === products.length - 1 || Boolean(find)}
                          className={`${quiet} px-2.5`}
                          aria-label={`Move ${name} down`}
                        >
                          <ArrowDown className="size-4" aria-hidden="true" />
                        </button>
                      </span>
                    </td>
                    <td className="py-2 pe-3">
                      <span className="block font-semibold" dir="auto">
                        {name}
                      </span>
                      <span className="text-body">/products/{p.slug}</span>
                    </td>
                    <td className="py-2 pe-3">{categoryName(p.category)}</td>
                    <td className="py-2 pe-3">{SHORT_STATUS[p.status]}</td>
                    <td className="py-2 pe-3 whitespace-nowrap">
                      {p.pricing.model === "free"
                        ? "Free"
                        : `RWF ${p.pricing.price.toLocaleString("en")}${p.pricing.model === "yearly" ? " a year" : ""}`}
                    </td>
                    <td className="py-2 pe-3">{platformsOf(p).map(platformName).join(", ") || "Not set"}</td>
                    <td className="py-2 pe-3 text-right tabular-nums">
                      {sum(counts[p.slug], "recent")} / {sum(counts[p.slug], "total")}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        disabled={orderChanged}
                        onClick={() => setEditing({ from: p.slug, draft: toDraft(p) })}
                        className={quiet}
                      >
                        <Pencil className="size-4" aria-hidden="true" /> Edit<span className="sr-only"> {name}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shown.length === 0 && <p className="mt-4 text-body">No product matches “{find}”.</p>}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-4">
        {orderChanged && (
          <>
            <button type="button" onClick={saveOrder} disabled={busy} className={primary}>
              {busy ? "Saving…" : "Save the order"}
            </button>
            <button type="button" onClick={() => void load()} disabled={busy} className={quiet}>
              Undo
            </button>
          </>
        )}
        <Status result={result} />
      </div>
    </section>
  );
}

function ProductEditor({
  from,
  initial,
  counts,
  onClose,
}: {
  from: string | null;
  initial: Draft;
  counts?: Record<string, { recent: number; total: number }>;
  onClose: (message?: string) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(CLEAR);
  const builtIn = builtInProduct(draft.slug);
  const isNew = from === null;
  const d = draft.details;
  const name = nameOf(draft) || "New product";

  const edit = (part: Partial<Draft>) => {
    setDraft((now) => ({ ...now, ...part }));
    setResult(UNSAVED);
  };
  const editDetails = (part: Partial<ProductDetails>) =>
    edit({
      details: { ...draft.details!, ...part },
      // A new product's address follows its name until it is saved
      ...(isNew && part.name !== undefined ? { slug: toSlug(part.name) } : {}),
    });
  const editFile = (n: number, part: Partial<DraftFile>) =>
    edit({ downloads: draft.downloads.map((f, m) => (m === n ? { ...f, ...part } : f)) });

  const save = async () => {
    setBusy(true);
    const value = fromDraft(draft);
    const res = isNew
      ? await AdminService.createProduct(value)
      : await AdminService.updateProduct(from, value, draft.version);
    setBusy(false);
    if (res.status === 200 || res.status === 201) return onClose(`Saved ${nameOf(value)}. The site shows it within a minute.`);
    setResult({ ok: false, text: res.data?.error ?? res.error ?? "Not saved. Try again." });
  };
  const remove = async () => {
    if (!from || !confirm(`Delete ${name}? Its page stops working, and its download counts are deleted.`)) return;
    setBusy(true);
    const res = await AdminService.deleteProduct(from);
    setBusy(false);
    if (res.status === 200) return onClose(`Deleted ${name}.`);
    setResult({ ok: false, text: res.data?.error ?? res.error ?? "Not deleted. Try again." });
  };

  return (
    <section aria-labelledby="editor-title" className="rounded-xl border border-line bg-page p-6 text-ink">
      <button type="button" onClick={() => onClose()} className="inline-flex min-h-11 items-center gap-2 font-semibold text-azure hover:underline">
        <ArrowLeft className="size-4" aria-hidden="true" /> All products
      </button>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="editor-title" className="text-lg font-bold" dir="auto">
          {name}
        </h2>
        {!isNew && (
          <a href={`/products/${from}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold text-azure hover:underline">
            See its page <ExternalLink className="size-3.5" aria-hidden="true" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </div>
      <p className="text-sm text-body">
        {builtIn
          ? "Its text is part of the site and translated into 8 languages, so a developer changes it. Everything below you can change."
          : "Shown in the language you write it in."}
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <label className="text-sm font-semibold">
          Status
          <select value={draft.status} onChange={(e) => edit({ status: e.target.value as ProductStatus })} className={input}>
            {PRODUCT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Category
          <select value={draft.category} onChange={(e) => edit({ category: e.target.value as Draft["category"] })} className={input}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Link to use it in the browser (optional)
          <input
            type="url"
            value={draft.link}
            maxLength={300}
            placeholder="https://"
            onChange={(e) => edit({ link: e.target.value })}
            className={input}
          />
        </label>
      </div>

      {d && (
        <fieldset className="mt-6 rounded-lg border border-line p-5">
          <legend className="px-1 font-semibold">About the product</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Name
              <input value={d.name} maxLength={80} dir="auto" onChange={(e) => editDetails({ name: e.target.value })} className={input} />
            </label>
            <label className="text-sm font-semibold">
              Address: /products/…
              <input
                value={draft.slug}
                maxLength={60}
                onChange={(e) => edit({ slug: e.target.value.toLowerCase() })}
                aria-describedby="slug-hint"
                className={input}
              />
              <span id="slug-hint" className="mt-1 block font-normal text-body">
                Lowercase letters, numbers and dashes. Changing it later breaks links people saved.
              </span>
            </label>
            <label className="text-sm font-semibold">
              Tagline: one sentence under the name
              <input value={d.tagline} maxLength={150} dir="auto" onChange={(e) => editDetails({ tagline: e.target.value })} className={input} />
            </label>
            <label className="text-sm font-semibold">
              Who it is for
              <input
                value={d.audience}
                maxLength={150}
                dir="auto"
                placeholder="For anyone who shares files between phone and computer"
                onChange={(e) => editDetails({ audience: e.target.value })}
                className={input}
              />
            </label>
          </div>
          <label className="mt-4 block text-sm font-semibold">
            Summary: what it does and the problem it solves
            <textarea rows={3} maxLength={600} dir="auto" value={d.summary} onChange={(e) => editDetails({ summary: e.target.value })} className={input} />
          </label>
          <div className="mt-4">
            <PictureField
              label="Picture"
              hint="A screenshot works best, wider than it is tall. Without one, the site shows the first letter of the name."
              value={d.image}
              describe
              onChange={(image) => editDetails({ image })}
            />
          </div>
          <fieldset className="mt-4 rounded-lg border border-line p-4">
            <legend className="px-1 text-sm font-semibold">What it does (up to 8 features)</legend>
            {d.features.map((f, n) => (
              <div key={n} className="mt-3 grid gap-3 border-b border-line pb-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
                <label className="text-sm font-semibold">
                  Feature
                  <input
                    value={f.title}
                    maxLength={100}
                    dir="auto"
                    onChange={(e) => editDetails({ features: d.features.map((x, m) => (m === n ? { ...x, title: e.target.value } : x)) })}
                    className={input}
                  />
                </label>
                <label className="text-sm font-semibold">
                  In a sentence
                  <input
                    value={f.text}
                    maxLength={400}
                    dir="auto"
                    onChange={(e) => editDetails({ features: d.features.map((x, m) => (m === n ? { ...x, text: e.target.value } : x)) })}
                    className={input}
                  />
                </label>
                <button type="button" onClick={() => editDetails({ features: d.features.filter((_, m) => m !== n) })} className={danger}>
                  <Trash2 className="size-4" aria-hidden="true" /> Remove<span className="sr-only"> {f.title || "this feature"}</span>
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={d.features.length >= 8}
              onClick={() => editDetails({ features: [...d.features, { title: "", text: "" }] })}
              className={`${quiet} mt-3`}
            >
              <Plus className="size-4" aria-hidden="true" /> Add a feature
            </button>
          </fieldset>
        </fieldset>
      )}

      <fieldset className="mt-6 rounded-lg border border-line p-5">
        <legend className="px-1 font-semibold">Price</legend>
        <p className="text-sm text-body">
          A paid product shows its price and an order form once it is available. Each order gets a licence key per copy,
          sent by email after you confirm the payment under Orders.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="text-sm font-semibold">
            Sold as
            <select
              value={draft.pricing.model}
              onChange={(e) => edit({ pricing: { ...draft.pricing, model: e.target.value as PriceModel } })}
              className={input}
            >
              <option value="free">Free</option>
              <option value="one-time">One-time purchase: the key never expires</option>
              <option value="yearly">Yearly licence: renewed each year</option>
            </select>
          </label>
          {draft.pricing.model !== "free" && (
            <>
              <label className="text-sm font-semibold">
                Price per key, in RWF{draft.pricing.model === "yearly" && ", per year"}
                <input
                  type="number"
                  inputMode="numeric"
                  min="100"
                  step="1"
                  value={draft.pricing.price || ""}
                  onChange={(e) => edit({ pricing: { ...draft.pricing, price: Math.max(0, Math.round(Number(e.target.value))) } })}
                  className={input}
                />
              </label>
              <label className="text-sm font-semibold">
                Devices per key
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="1000"
                  step="1"
                  value={draft.pricing.seats}
                  onChange={(e) => edit({ pricing: { ...draft.pricing, seats: Math.max(1, Math.round(Number(e.target.value))) } })}
                  className={input}
                />
              </label>
            </>
          )}
        </div>
      </fieldset>

      <fieldset className="mt-6 rounded-lg border border-line p-5">
        <legend className="px-1 font-semibold">Downloads</legend>
        <p className="text-sm text-body">
          One entry per file or app-store page. Host files where they can be downloaded quickly, such as GitHub Releases or a
          storage bucket, and paste the link. Visitors see the files once the product is available, with their own system
          first. Add the SHA-256 checksum so people can check the file is yours; for an antivirus or any installer, also sign
          it with a code-signing certificate.
        </p>
        {draft.downloads.map((f, n) => {
          const counted = counts?.[f.id];
          return (
            <fieldset key={f.id} className="mt-4 rounded-lg border border-line p-4">
              <legend className="px-1 text-sm font-semibold">
                {platformName(f.platform)}
                {f.version && ` ${f.version}`}
                {counted && ` · ${counted.recent} downloads in 30 days, ${counted.total} in all`}
              </legend>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <label className="text-sm font-semibold">
                  System
                  <select value={f.platform} onChange={(e) => editFile(n, { platform: e.target.value as DraftFile["platform"] })} className={input}>
                    {FILE_PLATFORMS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-semibold">
                  Label (optional)
                  <input value={f.label} maxLength={60} placeholder="64-bit installer" onChange={(e) => editFile(n, { label: e.target.value })} className={input} />
                </label>
                <label className="text-sm font-semibold">
                  Version (optional)
                  <input value={f.version} maxLength={40} placeholder="1.0.0" onChange={(e) => editFile(n, { version: e.target.value })} className={input} />
                </label>
                <label className="text-sm font-semibold">
                  Release date (optional)
                  <input type="date" value={f.released} onChange={(e) => editFile(n, { released: e.target.value })} className={input} />
                </label>
                <label className="text-sm font-semibold sm:col-span-2">
                  Download link
                  <input type="url" value={f.url} maxLength={500} placeholder="https://" onChange={(e) => editFile(n, { url: e.target.value })} className={input} />
                </label>
                <label className="text-sm font-semibold">
                  Size in MB (optional)
                  <input
                    inputMode="decimal"
                    value={f.sizeText}
                    onChange={(e) => editFile(n, { sizeText: e.target.value.replace(",", ".") })}
                    className={input}
                  />
                </label>
                <label className="text-sm font-semibold">
                  Needs (optional)
                  <input
                    value={f.requirements}
                    maxLength={150}
                    placeholder="Windows 10 or later, 64-bit"
                    onChange={(e) => editFile(n, { requirements: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="text-sm font-semibold sm:col-span-2 xl:col-span-3">
                  SHA-256 checksum (optional)
                  <input
                    value={f.sha256}
                    maxLength={64}
                    spellCheck={false}
                    className={`${input} font-mono text-sm`}
                    aria-describedby={`sha-hint-${f.id}`}
                    onChange={(e) => editFile(n, { sha256: e.target.value.trim() })}
                  />
                  <span id={`sha-hint-${f.id}`} className="mt-1 block font-normal text-body">
                    On Windows: <code>certutil -hashfile file.exe SHA256</code>. On macOS or Linux: <code>shasum -a 256 file</code>.
                  </span>
                </label>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => edit({ downloads: draft.downloads.filter((_, m) => m !== n) })}
                    className={danger}
                  >
                    <Trash2 className="size-4" aria-hidden="true" /> Remove file
                    <span className="sr-only"> {platformName(f.platform)} {f.label}</span>
                  </button>
                </div>
              </div>
            </fieldset>
          );
        })}
        <button
          type="button"
          disabled={draft.downloads.length >= 20}
          onClick={() => edit({ downloads: [...draft.downloads, blankFile()] })}
          className={`${quiet} mt-4`}
        >
          <Plus className="size-4" aria-hidden="true" /> Add a file
        </button>
      </fieldset>

      <label className="mt-6 block text-sm font-semibold">
        What's new (optional): changes in the latest version
        <textarea rows={4} maxLength={3000} dir="auto" value={draft.notes} onChange={(e) => edit({ notes: e.target.value })} className={input} />
      </label>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={busy} className={primary}>
          {busy ? "Saving…" : isNew ? "Add the product" : "Save the product"}
        </button>
        <button type="button" onClick={() => onClose()} disabled={busy} className={quiet}>
          Cancel
        </button>
        {!isNew && !builtIn && (
          <button type="button" onClick={remove} disabled={busy} className={danger}>
            <Trash2 className="size-4" aria-hidden="true" /> Delete the product
          </button>
        )}
        <Status result={result} />
      </div>
    </section>
  );
}
