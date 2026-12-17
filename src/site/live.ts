import { useSyncExternalStore } from "react";
import type { ProductPublic, ProductSummary, PublicStory } from "./catalog";

/** What the site has heard from the API so far. Never changed in place, so React sees each answer. */
export interface Remote<T> {
  data: T | null;
  /** True once the answer arrived, or the request failed. */
  done: boolean;
  /** The API said there is no such thing (404), as opposed to not answering. */
  missing: boolean;
}
const WAITING: Remote<any> = { data: null, done: false, missing: false };

/**
 * One request per page load, shared by every component that asks.
 * Prerendered pages are built without it, so hydration starts from WAITING as they were.
 */
function remote<T>(path: string) {
  let state: Remote<T> = WAITING;
  let started = false;
  const listeners = new Set<() => void>();
  const settle = (next: Remote<T>) => {
    state = next;
    listeners.forEach((l) => l());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (!started) {
      started = true;
      fetch(path)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((r) => settle({ data: r.data, done: true, missing: false }))
        .catch((status) => settle({ data: null, done: true, missing: status === 404 }));
    }
    return () => void listeners.delete(listener);
  };
  return () =>
    useSyncExternalStore(
      subscribe,
      () => state,
      (): Remote<T> => WAITING,
    );
}

/** Every product in order, in short: enough for lists, however long the catalog grows. */
export const useSavedProducts = remote<ProductSummary[]>("/api/site/products");

const products = new Map<string, () => Remote<ProductPublic>>();
/** One product in full, with its downloads. Asked for only on its own page. */
export function useProductDetails(slug: string) {
  if (!products.has(slug)) products.set(slug, remote<ProductPublic>(`/api/site/products/${encodeURIComponent(slug)}`));
  return products.get(slug)!();
}
/** Published client stories. */
export const useStories = remote<PublicStory[]>("/api/site/stories");
