import { FileText, LogOut, RefreshCw } from "lucide-react";
import { ThemeToggle } from "../../site/theme";
import { Emblem } from "../../site/ui";

const button =
  "inline-flex size-11 items-center justify-center gap-2 rounded-lg font-semibold text-white hover:bg-white/15 disabled:opacity-60 sm:w-auto sm:min-w-11 sm:px-3";

export function DashboardHeader({
  username,
  onRefresh,
  onLogout,
  onReports,
  loading = false,
}: {
  username: string;
  onRefresh: () => void;
  onLogout: () => void;
  onReports: () => void;
  loading?: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 bg-deep text-white">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-3 px-4 sm:px-6">
        <Emblem mono className="h-9" />
        <div className="me-auto min-w-0">
          <h1 className="truncate font-display text-lg leading-tight font-bold">Dashboard</h1>
          <p className="truncate text-sm text-white/75">{username}</p>
        </div>
        <button type="button" onClick={onReports} className={button}>
          <FileText className="size-5" aria-hidden="true" />
          <span className="max-sm:sr-only">Reports</span>
        </button>
        <button type="button" onClick={onRefresh} disabled={loading} className={button}>
          <RefreshCw className={`size-5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span className="sr-only">Refresh</span>
        </button>
        <ThemeToggle className={button} />
        <button type="button" onClick={onLogout} className={button}>
          <LogOut className="size-5" aria-hidden="true" />
          <span className="max-sm:sr-only">Sign out</span>
        </button>
      </div>
    </header>
  );
}
