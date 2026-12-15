import { useEffect, useState } from "react";
import { t } from "./i18n";

/** Networks the footer can link to. The addresses are set in the dashboard, under "Website". */
export const NETWORKS = [
  { id: "linkedin", name: "LinkedIn", host: "linkedin.com", example: "https://www.linkedin.com/company/your-page" },
  { id: "facebook", name: "Facebook", host: "facebook.com", example: "https://www.facebook.com/your-page" },
  { id: "instagram", name: "Instagram", host: "instagram.com", example: "https://www.instagram.com/your-name" },
  { id: "x", name: "X", host: "x.com", example: "https://x.com/your-name" },
  { id: "youtube", name: "YouTube", host: "youtube.com", example: "https://www.youtube.com/@your-channel" },
  { id: "tiktok", name: "TikTok", host: "tiktok.com", example: "https://www.tiktok.com/@your-name" },
  { id: "github", name: "GitHub", host: "github.com", example: "https://github.com/your-name" },
] as const;
export type Network = (typeof NETWORKS)[number]["id"];
export type SocialLinks = Partial<Record<Network, string>>;

/** A secure address of a page on that network, not just its front page. */
export function isProfile(network: Network, address: string) {
  if (!URL.canParse(address)) return false;
  const { protocol, hostname, pathname, username } = new URL(address);
  const { host } = NETWORKS.find((n) => n.id === network)!;
  return protocol === "https:" && !username && (hostname === host || hostname.endsWith(`.${host}`)) && pathname.length > 1;
}

const FILLED: Partial<Record<Network, string>> = {
  linkedin:
    "M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13Zm1.78 13.02H3.55V9h3.57v11.45Z",
  facebook: "M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14C17.17 2.1 15.94 2 14.64 2 11.93 2 10 3.66 10 6.7v2.8H7v4h3V22h4v-8.5Z",
  x: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  youtube:
    "M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.25 5 12 5 12 5s-6.25 0-7.82.42A2.5 2.5 0 0 0 2.42 7.2C2 8.75 2 12 2 12s0 3.25.42 4.81a2.5 2.5 0 0 0 1.76 1.77C5.75 19 12 19 12 19s6.25 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81ZM10 15V9l5.2 3L10 15Z",
  tiktok:
    "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
  github:
    "M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.5v-1.8c-2.92.63-3.54-1.4-3.54-1.4-.48-1.22-1.17-1.54-1.17-1.54-.95-.65.07-.64.07-.64 1.06.07 1.61 1.08 1.61 1.08.94 1.61 2.46 1.15 3.06.88.1-.68.37-1.15.67-1.41-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.1-.26-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10 10 0 0 1 5.26 0c2-1.36 2.88-1.08 2.88-1.08.58 1.45.22 2.52.11 2.78.67.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.32.72.96.72 1.94v2.9c0 .28.19.61.73.5A10.5 10.5 0 0 0 12 1.5Z",
};

function Icon({ network }: { network: Network }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
      {network === "instagram" ? (
        <g fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.2" cy="6.8" r=".6" fill="currentColor" />
        </g>
      ) : (
        <path d={FILLED[network]} />
      )}
    </svg>
  );
}

/** Shows only the networks that have an address. */
export function SocialIcons() {
  const [links, setLinks] = useState<SocialLinks>({});
  useEffect(() => {
    fetch("/api/site/social")
      .then((r) => r.json())
      .then((r) => setLinks(r.data ?? {}))
      .catch(() => {});
  }, []);
  const shown = NETWORKS.filter((n) => links[n.id]);
  if (!shown.length) return null;
  return (
    <ul aria-label={t("Follow us")} className="mt-5 flex flex-wrap gap-2">
      {shown.map((n) => (
        <li key={n.id}>
          <a
            href={links[n.id]}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={n.name}
            title={n.name}
            className="grid size-11 place-items-center rounded-lg border border-white/30 hover:border-white hover:bg-white/10"
          >
            <Icon network={n.id} />
          </a>
        </li>
      ))}
    </ul>
  );
}
