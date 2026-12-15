import { Moon, Sun } from "lucide-react";
import { t } from "./i18n";

/** public/theme.js applies the saved theme on load; this changes and saves it. */
export function ThemeToggle({
  className = "grid size-12 place-items-center rounded-lg border border-line hover:bg-mist",
}: {
  className?: string;
}) {
  const toggle = () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Storage can be blocked; the choice then lasts for this page only
    }
  };
  // Both icons and labels are in the HTML, because the theme is unknown while prerendering
  return (
    <button type="button" onClick={toggle} className={className}>
      <span className="dark:hidden">
        <Moon className="size-5" aria-hidden="true" />
        <span className="sr-only">{t("Use dark theme")}</span>
      </span>
      <span className="hidden dark:inline">
        <Sun className="size-5" aria-hidden="true" />
        <span className="sr-only">{t("Use light theme")}</span>
      </span>
    </button>
  );
}
