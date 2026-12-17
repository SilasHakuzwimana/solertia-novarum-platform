// Pieces every dashboard form shares, so they look and behave the same.
export const input =
  "mt-1.5 block w-full rounded-lg border border-line-strong bg-page px-3 py-2.5 font-normal text-ink focus:border-azure focus:outline-3 focus:outline-azure/25";
export const quiet =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong px-4 font-semibold text-ink hover:bg-mist disabled:opacity-60";
export const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-deep disabled:opacity-60";
export const danger = "inline-flex min-h-11 items-center gap-2 font-semibold text-red-700 hover:underline";

export type Result = { ok: boolean; text: string };
export const Status = ({ result }: { result: Result }) => (
  <p role="status" className={`text-sm ${result.ok ? "text-jade" : "text-red-700"}`}>
    {result.text}
  </p>
);
export const CLEAR: Result = { ok: true, text: "" };
export const UNSAVED: Result = { ok: true, text: "Not saved yet." };
export const LOAD_FAILED: Result = { ok: false, text: "Could not load what is saved. Refresh before you change anything." };
