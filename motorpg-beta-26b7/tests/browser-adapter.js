"use strict";
// Loaded only in the generated QA frame, never in the shipped index.html.
// Isolate test storage and capture the actual JSON download Blob. No domain
// mutation helper is exposed: all scenarios operate the application's DOM.
(() => {
  if (!window.name.startsWith("motorpg-qa-")) throw Error("Missing QA storage namespace");
  const database = window.name;
  const originalOpen = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function(name, ...args) {
    return originalOpen.call(this, name === "motorpg-armory-beta" ? database : name, ...args);
  };
  const qa = window.motorpgQA = {
    database, errors: [], downloads: [],
    ready: () => { try { return !!garage && !!mode && !!document.querySelector("#app h1"); } catch { return false; } },
    state: () => structuredClone({mode, garage, fitting, guest}),
    idle: () => saveTask,
    failWrites: () => {
      IDBObjectStore.prototype.put = function() { throw new DOMException("QA quota exceeded", "QuotaExceededError"); };
    }
  };
  addEventListener("error", event => qa.errors.push(event.message));
  addEventListener("unhandledrejection", event => qa.errors.push(String(event.reason)));
  const makeURL = URL.createObjectURL.bind(URL);
  URL.createObjectURL = blob => {
    if (blob.type.includes("json")) {
      const entry = {text: null}; qa.downloads.push(entry);
      blob.text().then(value => entry.text = value);
    }
    return makeURL(blob);
  };
  const anchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function() {
    if (!this.download) return anchorClick.call(this);
  };
})();
