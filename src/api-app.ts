// The API and its protections, without a port or pages: server.ts and vercel.ts add those.
import compression from "compression";
import dotenv from "dotenv";
import express from "express";
import type { NextFunction, Request, RequestHandler, Response, Router } from "express";
import helmet from "helmet";

dotenv.config({ quiet: true });

import announcementRoutes from "./routes/announcement.routes";
import applicationRoutes from "./routes/application.routes";
import authRoutes from "./routes/auth.routes";
import emailRoutes from "./routes/email.routes";
import inboxRoutes from "./routes/inbox.routes";
import leadRoutes from "./routes/lead.routes";
import partnershipRoutes from "./routes/partnership.routes";
import { licences, orders } from "./routes/sales.routes";
import siteRoutes from "./routes/site.routes";
import statsRoutes from "./routes/stats.routes";
import { sameSiteOnly } from "./middleware/auth.middleware";
import { apiLimiter } from "./middleware/rate-limit";
import { readCatalog } from "./services/catalog.service";
import { isDatabaseConnected, isDev } from "./services/database.service";

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1); // the host's load balancer; rate limits need the visitor's address

app.use(
  helmet({
    contentSecurityPolicy: isDev()
      ? false
      : {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "blob:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", "data:"],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
            upgradeInsecureRequests: null,
          },
        },
  }),
);
app.use((_req, res, next) => {
  res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  next();
});
app.use(compression());

/** Express 4 does not catch rejected async handlers, so every API route is wrapped once here. */
function catchAsync(router: Router): Router {
  for (const layer of (router as any).stack) {
    for (const item of layer.route?.stack ?? []) {
      const handle: RequestHandler = item.handle;
      item.handle = (req: Request, res: Response, next: NextFunction) =>
        Promise.resolve(handle(req, res, next)).catch(next);
    }
  }
  return router;
}

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    database: isDatabaseConnected() ? "connected" : "unavailable",
    timestamp: new Date().toISOString(),
  });
});

// Products added in the dashboard, which the build could not know. robots.txt points here.
app.get("/products-sitemap.xml", async (req, res, next) => {
  try {
    const site = (process.env.SITE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    const urls = (await readCatalog())
      .filter((p) => p.details && p.status !== "hidden")
      .map((p) => `  <url><loc>${site}/products/${p.slug}</loc></url>`);
    res.set("Cache-Control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
    res.type("application/xml").send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    );
  } catch (err) {
    next(err);
  }
});

app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api", apiLimiter, sameSiteOnly);
app.use("/api/email", catchAsync(emailRoutes)); // parses its own, larger body after auth
app.use(express.json({ limit: "50kb" }));
app.use("/api/auth", catchAsync(authRoutes));
app.use("/api/partnerships", catchAsync(partnershipRoutes));
app.use("/api/applications", catchAsync(applicationRoutes));
app.use("/api/inbox", catchAsync(inboxRoutes));
app.use("/api/leads", catchAsync(leadRoutes));
app.use("/api/orders", catchAsync(orders));
app.use("/api/licences", catchAsync(licences));
app.use("/api/site", catchAsync(siteRoutes));
app.use("/api/stats", catchAsync(statsRoutes));
app.use("/api/announcements", catchAsync(announcementRoutes));
app.use("/api", (_req, res) => {
  res.status(404).json({ success: false, error: "Not found" });
});

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(`[server] ${req.method} ${req.path}:`, err);
  res.status(status).json({
    success: false,
    error: status === 500 ? "Something went wrong. Please try again." : "Invalid request",
  });
});
