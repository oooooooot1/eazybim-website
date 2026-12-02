/* eazyBIM — الوضع الليلي + لمعة الخلفية الزجاجية (v3) */
(function () {
  var d = document.documentElement;

  /* ---------- الوضع النهاري / الليلي ---------- */
  var btn = document.getElementById("themeBtn");
  function isDark() { return d.getAttribute("data-theme") === "dark"; }
  function syncLogos() {
    var dark = isDark();
    document.querySelectorAll("img[data-logo]").forEach(function (im) {
      im.src = dark ? "assets/logo-full-dark.png" : "assets/logo-full.png";
    });
    if (btn) {
      var t = dark ? "الوضع النهاري" : "الوضع الليلي";
      btn.setAttribute("aria-label", t); btn.title = t;
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#06121f" : "#f6f9fc");
  }
  syncLogos();
  if (btn) btn.addEventListener("click", function () {
    d.classList.add("theme-anim");
    if (isDark()) d.removeAttribute("data-theme"); else d.setAttribute("data-theme", "dark");
    try { localStorage.setItem("eazybim-theme", isDark() ? "dark" : "light"); } catch (e) {}
    syncLogos();
    setTimeout(function () { d.classList.remove("theme-anim"); }, 600);
  });

  /* ---------- لمعة الزجاج تتبع الماوس ---------- */
  var bg = document.querySelector(".page-bg");
  if (!bg) return;
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    bg.style.setProperty("--mx", e.clientX + "px");
    bg.style.setProperty("--my", e.clientY + "px");
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", function () { bg.style.setProperty("--mx", "-999px"); });
})();
