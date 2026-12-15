// Runs before the page is drawn, so a dark page never flashes white.
// Uses the visitor's saved choice, or else their device setting.
(function () {
  var system = matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    var saved = null;
    try {
      saved = localStorage.getItem("theme");
    } catch (e) {}
    document.documentElement.dataset.theme = saved || (system.matches ? "dark" : "light");
  }
  apply();
  system.addEventListener("change", apply);
  addEventListener("storage", apply);
})();
