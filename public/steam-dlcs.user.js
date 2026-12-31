// ==UserScript==
// @name         shelf: Steam DLCs
// @namespace    https://github.com/nathaliaop/shelf
// @description  Tells shelf which DLCs you have, from the Steam account open in this browser. The list goes to shelf in this browser and nowhere else.
// @match        https://shelf-journal.vercel.app/*
// @match        https://store.steampowered.com/*
// @version      1.0
// @updateURL    https://shelf-journal.vercel.app/steam-dlcs.user.js
// @downloadURL  https://shelf-journal.vercel.app/steam-dlcs.user.js
// @run-at       document-idle
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      store.steampowered.com
// ==/UserScript==

(() => {
  "use strict";
  const PAGE = "https://store.steampowered.com/dynamicstore/userdata";
  const HOUR = 60 * 60 * 1000;

  /** Only the numbers of the apps, in the shape Steam gives them. Null when nobody is signed in, and the list from before stays. */
  const ownedIn = (text) => {
    try {
      const { rgOwnedApps } = JSON.parse(text);
      return rgOwnedApps?.length ? JSON.stringify({ rgOwnedApps }) : null;
    } catch {
      return null;
    }
  };

  // In the store: every page you open there keeps the list fresh.
  if (location.hostname === "store.steampowered.com") {
    fetch(PAGE, { credentials: "include", cache: "no-store" })
      .then((r) => r.text())
      .then((text) => {
        const owned = ownedIn(text);
        if (owned) GM_setValue("owned", owned);
      })
      .catch(() => {});
    return;
  }

  // In shelf: hand over the list when it is not the one from last time.
  const give = () => {
    const owned = GM_getValue("owned", "");
    if (!owned || owned === GM_getValue("given", "")) return;
    localStorage.setItem("shelf:steam-page", owned);
    GM_setValue("given", owned);
  };
  give();
  if (Date.now() - GM_getValue("askedAt", 0) < HOUR) return;
  GM_setValue("askedAt", Date.now());
  GM_xmlhttpRequest({
    method: "GET",
    url: PAGE,
    headers: { "Cache-Control": "no-cache" },
    timeout: 20000,
    onload: ({ status, responseText }) => {
      const owned = status === 200 ? ownedIn(responseText) : null;
      if (!owned) return;
      GM_setValue("owned", owned);
      give();
    },
  });
})();
