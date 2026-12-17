// What the team manages in the dashboard: the products the site shows, and what clients say.
// Shared by the site, the dashboard and the API, so it holds no React and no database code.
import { PRODUCTS, type Product } from "./content";

/** Hidden products leave every list, and their page shows "not found". */
export const PRODUCT_STATUSES = ["development", "available", "hidden"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

/** Kinds of product. Names are translated; a new one needs a line here and its translations. */
export const CATEGORIES = [
  { id: "education", name: "Education" },
  { id: "security", name: "Security" },
  { id: "utilities", name: "Utilities" },
  { id: "productivity", name: "Productivity" },
  { id: "media", name: "Media" },
  { id: "business", name: "Business" },
  { id: "communication", name: "Communication" },
  { id: "developer-tools", name: "Developer tools" },
] as const;
export type Category = (typeof CATEGORIES)[number]["id"];
export const categoryName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? "";

/** Where a product runs. "web" means its link opens in the browser. */
export const PLATFORMS = [
  { id: "windows", name: "Windows" },
  { id: "macos", name: "macOS" },
  { id: "linux", name: "Linux" },
  { id: "android", name: "Android" },
  { id: "ios", name: "iOS" },
  { id: "web", name: "Web" },
] as const;
export type Platform = (typeof PLATFORMS)[number]["id"];
export const platformName = (id: string) => PLATFORMS.find((p) => p.id === id)?.name ?? id;

/** How a product is sold. Prices are in Rwandan francs and shown converted to the visitor's currency. */
export const PRICE_MODELS = ["free", "one-time", "yearly"] as const;
export type PriceModel = (typeof PRICE_MODELS)[number];
export interface Pricing {
  model: PriceModel;
  /** Per licence key, in RWF. 0 when free. */
  price: number;
  /** Devices one key may be activated on. */
  seats: number;
}
export const FREE: Pricing = { model: "free", price: 0, seats: 1 };
export const isPaid = (p: Pricing | undefined): p is Pricing & { model: "one-time" | "yearly" } =>
  Boolean(p && p.model !== "free" && p.price > 0);

/** Ways to pay. The account details are set in the dashboard; only methods with details are offered. */
export const PAYMENT_METHODS = [
  { id: "mtn-momo", name: "MTN Mobile Money" },
  { id: "airtel-money", name: "Airtel Money" },
  { id: "bank", name: "Bank transfer" },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["id"];
/** Where to send money, per method: such as "Pay code 123456, Solertia Novarum Ltd". */
export type PaymentDetails = Partial<Record<PaymentMethod, string>>;

export interface Picture {
  /** An uploaded picture, /api/site/images/<id>, or one shipped with the site, /img/<file>. */
  src: string;
  width: number;
  height: number;
  /** What the picture shows, for people who cannot see it. Empty when the text beside it says it all. */
  alt: string;
}

/** Text of a product added in the dashboard. Products written in content.ts keep theirs there, translated. */
export interface ProductDetails {
  name: string;
  tagline: string;
  summary: string;
  audience: string;
  features: { title: string; text: string }[];
  image: Picture | null;
}

/** One file, or one app-store page, for one platform. */
export interface Download {
  id: string;
  platform: Exclude<Platform, "web">;
  /** Such as "64-bit installer" or "Google Play". May be empty. */
  label: string;
  /** Where the file is hosted. Visitors reach it through /api/site/products/<slug>/download/<id>, which counts. */
  url: string;
  version: string;
  /** Bytes, or null when unknown. */
  size: number | null;
  /** Lowercase hex, so people can check the file they received is the one we published. May be empty. */
  sha256: string;
  /** YYYY-MM-DD, or empty. */
  released: string;
  /** Such as "Windows 10 or later, 64-bit". May be empty. */
  requirements: string;
}
/** A download as visitors see it: the address stays on the server, behind the counting redirect. */
export type PublicDownload = Omit<Download, "url">;

/** One product as stored. */
export interface ProductEntry {
  slug: string;
  status: ProductStatus;
  /** Where people use the product in the browser, or empty. */
  link: string;
  category: Category;
  /** Absent for products written in content.ts. */
  details?: ProductDetails;
  downloads: Download[];
  /** "What's new": changes in the latest version. May be empty. */
  notes: string;
  pricing: Pricing;
}

/** What lists need: no features, downloads or notes, so the list stays small however many products there are. */
export interface ProductSummary {
  slug: string;
  status: ProductStatus;
  link: string;
  category: Category;
  platforms: Platform[];
  pricing: Pricing;
  details?: Omit<ProductDetails, "features">;
}

/** What a product page needs. */
export interface ProductPublic extends Omit<ProductEntry, "downloads"> {
  downloads: PublicDownload[];
}

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** "/products/<slug>", the address of one product. */
export const PRODUCT_PATH = /^\/products\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export const builtInProduct = (slug: string): Product | undefined => PRODUCTS.find((p) => p.slug === slug);

/** How a product written in content.ts starts, before anyone changes it in the dashboard. */
export const defaultEntry = (p: Product): ProductEntry => ({
  slug: p.slug,
  status: "development",
  link: "",
  category: p.category,
  downloads: [],
  notes: "",
  pricing: FREE,
});

/**
 * Every product in order: the stored ones first, then any product from content.ts not stored yet.
 * A stored product that is neither in content.ts nor has text of its own is dropped.
 */
export function catalogEntries<E extends { slug: string; details?: unknown }>(stored: E[], fill: (p: Product) => E): E[] {
  const kept = stored.filter((e) => builtInProduct(e.slug) || e.details);
  const missing = PRODUCTS.filter((p) => !kept.some((e) => e.slug === p.slug)).map(fill);
  return [...kept, ...missing];
}

export const platformsOf = (e: { link: string; downloads: { platform: string }[] }): Platform[] => [
  ...PLATFORMS.map((p) => p.id).filter((id) => e.downloads.some((d) => d.platform === id)),
  ...(e.link ? (["web"] as const) : []),
];

export function summarize(e: ProductEntry): ProductSummary {
  if (e.status === "hidden")
    return { slug: e.slug, status: e.status, link: "", category: e.category, platforms: [], pricing: FREE };
  const summary: ProductSummary = {
    slug: e.slug,
    status: e.status,
    link: e.link,
    category: e.category,
    platforms: platformsOf(e),
    pricing: e.pricing ?? FREE,
  };
  if (e.details) {
    const { features: _, ...short } = e.details;
    summary.details = short;
  }
  return summary;
}

export const toPublic = (e: ProductEntry): ProductPublic => ({
  ...e,
  downloads: e.downloads.map(({ url: _, ...shown }) => shown),
});

/** A product the site shows, whichever place its text comes from. */
export interface Listing extends ProductDetails {
  slug: string;
  status: Exclude<ProductStatus, "hidden">;
  link: string;
  category: Category;
  platforms: Platform[];
  pricing: Pricing;
  /** Only once the product's own page has loaded them. */
  downloads: PublicDownload[];
  notes: string;
  /** Set when the text is in content.ts, so it goes through t(); dashboard text is shown as written. */
  builtIn?: Product;
}

export function toListing(e: ProductSummary | ProductPublic): Listing | null {
  if (e.status === "hidden") return null;
  const full = "downloads" in e;
  const builtIn = builtInProduct(e.slug);
  const base = {
    slug: e.slug,
    status: e.status,
    link: e.link,
    category: e.category,
    platforms: full ? platformsOf(e) : e.platforms,
    pricing: e.pricing ?? FREE,
    downloads: full ? e.downloads : [],
    notes: full ? e.notes : "",
  };
  if (builtIn) {
    const { name, tagline, summary, audience, features, image } = builtIn;
    return { ...base, builtIn, name, tagline, summary, audience, features, image };
  }
  if (!e.details) return null;
  return { ...base, features: [], ...e.details };
}

const defaultSummary = (p: Product) => summarize(defaultEntry(p));

/** The products visitors see, in order. Without an answer from the API yet, those in content.ts. */
export const listings = (stored?: ProductSummary[] | null) =>
  catalogEntries(stored ?? [], defaultSummary).flatMap((e) => toListing(e) ?? []);

/** A product visitors can see, or null when it is unknown or hidden. */
export const findListing = (stored: ProductSummary[] | null | undefined, slug: string) =>
  listings(stored).find((l) => l.slug === slug) ?? null;

/** A client's words about working with us, with the story behind them if there is one. */
export interface Story {
  id: string;
  quote: string;
  name: string;
  role: string;
  organization: string;
  photo: Picture | null;
  /** The service area it belongs to, so its page can show it, or empty. */
  service: string;
  published: boolean;
  /** The case study. It shows when it has a title and a result. */
  title: string;
  challenge: string;
  solution: string;
  outcome: string;
}
export type PublicStory = Omit<Story, "published">;

export const hasCaseStudy = (s: Pick<Story, "title" | "outcome">) => Boolean(s.title && s.outcome);

/** "12.4 MB" in the visitor's language. */
export const fileSize = (bytes: number, lang: string) =>
  new Intl.NumberFormat(lang, {
    style: "unit",
    unit: bytes >= 1e9 ? "gigabyte" : "megabyte",
    maximumFractionDigits: 1,
  }).format(bytes / (bytes >= 1e9 ? 1e9 : 1e6));
