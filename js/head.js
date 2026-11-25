/* Runs in <head> on every page, before first paint:
   - marks the page as JS-enabled (the landing panes, tabs and typing use it; without JS everything still shows)
   - applies the saved theme and CRT mode so there is no flash of the wrong colors
   - on the 404 page, prints the path that was not found */
(() => {
  const html = document.documentElement;
  html.classList.add("js");
  try {
    const t = localStorage.getItem("theme");
    if (t === "light" || t === "dark") html.dataset.theme = t;
    if (localStorage.getItem("crt") === "1") html.dataset.crt = "";
  } catch {}
  document.addEventListener("DOMContentLoaded", () => {
    const p = document.querySelector("[data-path]");
    if (p) p.textContent = location.pathname;
  });
})();
