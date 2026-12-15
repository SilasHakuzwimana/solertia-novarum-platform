import { waitUntil } from "@vercel/functions";

/**
 * Work that goes on after the visitor has an answer, such as an email. Vercel pauses the server once
 * it has replied, so it must be told to wait. Elsewhere this only makes sure a failure is logged.
 */
export function background(work: Promise<unknown>) {
  waitUntil(work.catch((err) => console.error("[background]", (err as Error).message)));
}
