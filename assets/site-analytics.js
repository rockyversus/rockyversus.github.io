/* Optional statistics for the public editorial pages of rockyversus.github.io.
   This file is local; the Yandex tag must never load without opt-in. */
(() => {
  "use strict";
  const ID = 116402803;
  const KEY = "site-analytics-consent-v1";
  const ORIGIN = "https://rockyversus.github.io";
  if (location.origin !== ORIGIN) return;
  const path = location.pathname.replace(/\/index\.html$/, "/");
  const publicPage = path === "/" || path === "/webtoons/" ||
    path === "/gogol.html" || path === "/gogol-en.html" ||
    /^\/kiselev\/(?:en\/)?(?:interactive\/)?$/.test(path) ||
    path === "/moto/" ||
    (/^\/moto\/[a-z0-9-]+\/$/.test(path) && !/^\/moto\/(?:armory|search)\/$/.test(path));
  if (!publicPage) return;
  // Do not run the tag on unexpected URL parameters (e.g. shared-state or
  // user-entered data). Normal campaign/search attribution parameters are allowed.
  const permitted = new Set(["utm_source","utm_medium","utm_campaign","utm_content","utm_term","ysclid","gclid","_ym_debug"]);
  const input = new URL(location.href);
  if ([...input.searchParams.keys()].some(k => !permitted.has(k))) return;
  let status = null;
  try { status = localStorage.getItem(KEY); } catch (_) { /* current-page choice still works */ }
  if (status !== "yes" && status !== "no") status = null;
  let started = false;
  const en = document.documentElement.lang.toLowerCase().startsWith("en");
  const t = en ? {
    heading:"Optional website statistics",
    text:"Help improve this site by allowing Yandex Metrica to count visits and PDF-link clicks. It uses cookies. No session recordings or advertising tracking.",
    allow:"Allow", deny:"Decline", settings:"Privacy choices", more:"Privacy notice"
  } : {
    heading:"Необязательная статистика",
    text:"Разрешите Яндекс Метрике считать посещения и нажатия на ссылки PDF, чтобы улучшать сайт. Используются cookie. Без записи сеансов и рекламного отслеживания.",
    allow:"Разрешить", deny:"Отказаться", settings:"Настройки конфиденциальности", more:"О конфиденциальности"
  };
  // Only the public route and bounded, non-personal campaign labels are reported
  // explicitly; do not pass raw fragment, search terms, or arbitrary query strings.
  function analyticsURL() {
    const url = new URL(path, ORIGIN);
    for (const name of ["utm_source","utm_medium","utm_campaign"]) {
      const value = input.searchParams.get(name);
      if (value && /^[a-z0-9_-]{1,60}$/i.test(value)) url.searchParams.set(name, value);
    }
    return url.href;
  }
  function referrer() {
    try {
      const source = new URL(document.referrer);
      return source.origin === ORIGIN ? source.origin + source.pathname : source.origin + "/";
    } catch (_) { return ""; }
  }
  function start() {
    if (started || status !== "yes") return;
    started = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://mc.yandex.ru/metrika/tag.js?id=" + ID;
    document.head.appendChild(script);
    window.ym(ID, "init", {
      ssr:true, url:analyticsURL(), referrer:referrer(), sendTitle:false,
      webvisor:false, clickmap:false, trackLinks:false, accurateTrackBounce:true,
      ecommerce:false
    });
    // "PDF link clicked" is a proxy for interest, not a completed download/read.
    if (path.startsWith("/kiselev/")) {
      document.addEventListener("click", event => {
        if (status !== "yes" || !event.isTrusted) return;
        const link = event.target instanceof Element && event.target.closest("a[href]");
        if (!link) return;
        let pdf;
        try { pdf = new URL(link.href); } catch (_) { return; }
        if (pdf.origin === ORIGIN && /^\/kiselev\/assets\/[a-z0-9_-]+\.pdf$/i.test(pdf.pathname)) {
          window.ym(ID, "file", pdf.origin + pdf.pathname, {referer: analyticsURL()});
        }
      }, true);
    }
  }
  function clearMetricaStorage() {
    try {
      for (const storage of [localStorage, sessionStorage]) {
        for (const key of Object.keys(storage)) if (key.startsWith("_ym_")) storage.removeItem(key);
      }
      for (const pair of document.cookie.split(";")) {
        const key = pair.trim().split("=")[0];
        if (key.startsWith("_ym_")) {
          document.cookie = key + "=; Max-Age=0; path=/; SameSite=Lax; Secure";
          document.cookie = key + "=; Max-Age=0; path=/; domain=" + location.hostname + "; SameSite=Lax; Secure";
        }
      }
    } catch (_) { /* storage can be blocked */ }
  }
  function save(value) {
    status = value;
    try { localStorage.setItem(KEY, value); } catch (_) {}
    if (value === "yes") start();
    else if (started) { clearMetricaStorage(); location.reload(); }
  }
  function mount() {
    if (document.getElementById("site-analytics-banner")) return;
    const style = document.createElement("style");
    style.textContent = `
      #site-analytics-banner, #site-analytics-settings {box-sizing:border-box;color:#181f29;background:#fff;border:1px solid #555;font:15px/1.45 system-ui,sans-serif;z-index:2147483000;box-shadow:0 3px 15px #0003}
      #site-analytics-banner {position:fixed;inset:auto 12px 12px 12px;max-width:490px;padding:14px;border-radius:10px;}
      #site-analytics-banner[hidden], #site-analytics-settings[hidden]{display:none!important}
      #site-analytics-banner h2{font:600 16px/1.3 system-ui,sans-serif;margin:0 0 5px;color:inherit}
      #site-analytics-banner p{font:inherit;color:inherit;margin:0 0 9px}
      #site-analytics-banner a{color:#144d91;text-decoration:underline;font-size:14px}
      #site-analytics-banner .site-analytics-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
      #site-analytics-banner button, #site-analytics-settings{cursor:pointer;font:600 14px/1.4 system-ui,sans-serif;border-radius:7px;border:1px solid #555;background:#fff;color:#18222d;padding:8px 14px;min-height:40px}
      #site-analytics-banner button{flex:1}
      #site-analytics-settings {position:fixed;bottom:12px;left:12px;max-width:calc(100% - 24px);box-shadow:none;padding:6px 9px;min-height:34px;font-size:12px}
      #site-analytics-banner button:focus-visible,#site-analytics-settings:focus-visible,#site-analytics-banner a:focus-visible{outline:3px solid #1c6db4;outline-offset:2px}
    `;
    document.head.appendChild(style);
    const banner = document.createElement("aside");
    banner.id = "site-analytics-banner";
    banner.setAttribute("aria-labelledby","site-analytics-heading");
    banner.innerHTML = '<h2 id="site-analytics-heading"></h2><p></p><a href="/privacy.html"></a><div class="site-analytics-actions"><button type="button" data-choice="no"></button><button type="button" data-choice="yes"></button></div>';
    banner.querySelector("h2").textContent = t.heading;
    banner.querySelector("p").textContent = t.text;
    banner.querySelector("a").textContent = t.more;
    banner.querySelector('[data-choice="yes"]').textContent = t.allow;
    banner.querySelector('[data-choice="no"]').textContent = t.deny;
    const prefs = document.createElement("button");
    prefs.id = "site-analytics-settings"; prefs.type = "button"; prefs.textContent = t.settings;
    prefs.setAttribute("aria-controls",banner.id);
    function render(open = status === null) {
      banner.hidden = !open;
      prefs.hidden = open;
      prefs.setAttribute("aria-expanded",String(open));
    }
    banner.addEventListener("click", event => {
      const choice = event.target.closest("button[data-choice]");
      if (choice) { save(choice.dataset.choice); render(false); prefs.focus(); }
    });
    prefs.addEventListener("click", () => { render(true); banner.querySelector("button").focus(); });
    window.addEventListener("storage", event => {
      if (event.key !== KEY) return;
      if (event.newValue === "yes") { status = "yes"; start(); render(false); }
      else {
        status = event.newValue === "no" ? "no" : null;
        if (started) { clearMetricaStorage(); location.reload(); }
        else render();
      }
    });
    document.body.append(banner,prefs);
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",mount,{once:true});
  else mount();
  if (status === "yes") start();
})();
