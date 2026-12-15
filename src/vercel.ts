// The API as one Vercel Function. scripts/vercel.mjs bundles this file; every other host uses server.ts.
import type { IncomingMessage, ServerResponse } from "http";
import { attachDatabasePool } from "@vercel/functions";
import { app } from "./api-app";
import { getDbPool, initDatabase, isDatabaseConnected } from "./services/database.service";

const RETRY_MS = 15_000;
let connecting: Promise<void> | null = null;
let retryAt = 0;

/** Each new instance connects before it answers; a failed connection is tried again later. */
async function ready() {
  if (isDatabaseConnected() || (!connecting && Date.now() < retryAt)) return;
  connecting ??= initDatabase(false).finally(() => {
    connecting = null;
    retryAt = Date.now() + RETRY_MS;
  });
  await connecting;
}

let attached = false;
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!attached) {
    attached = true;
    attachDatabasePool(getDbPool()); // closes idle connections before an instance is paused
  }
  await ready();
  app(req as any, res as any);
}
export { app };
