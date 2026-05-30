/* ============================================================
   aware — screen router + PWA glue
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- Journey map (screen: journey) ----------------
     Node coordinates are taken from the Figma artboard (760:321),
     with the vertical band normalised (designTop − 230). The winding
     connector and circle fills are regenerated natively (SVG + CSS)
     since the Figma exports are raster + temporary. */
  const JOURNEY = [
    { label: "Prologue",                     x: 45,   y: 237, tone: "light", target: "prologue" },
    { label: "Early Life Hormones",          x: 188,  y: 31,  tone: "mid",   target: "early-life" },
    { label: "Adulthood Hormones",           x: 309,  y: 253, tone: "mid",   target: "adulthood" },
    { label: "Hormonal Replacement Therapy", x: 444,  y: 74,  tone: "mid",   target: "hrt" },
    { label: "Alcohol",                      x: 581,  y: 284, tone: "deep",  target: "alcohol" },
    { label: "Hereditary",                   x: 744,  y: 15,  tone: "deep",  target: "hereditary" },
    { label: "Lumps",                        x: 899,  y: 334, tone: "light", target: "lumps" },
    { label: "Size & Shape",                 x: 1030, y: 74,  tone: "mid",   target: "size-shape" },
    { label: "Nipple Discharge & Rashes",    x: 1206, y: 313, tone: "light", target: "nipple" },
    { label: "Mammography",                  x: 1331, y: 55,  tone: "mid",   target: "mammography" },
    { label: "Self-examination",             x: 1471, y: 293, tone: "light", target: "self-exam" },
    { label: "Epilogue",                     x: 1600, y: 47,  tone: "light", target: "epilogue" }
  ];

  function buildJourney() {
    const canvas = document.getElementById("journeyCanvas");
    if (!canvas || canvas.dataset.built) return;
    canvas.dataset.built = "1";

    const PAD = 20, SZ = 116, H = SZ / 2;
    const pts = JOURNEY.map((n) => [n.x + PAD + H, n.y + H]);

    // Smooth connector through node centres (Catmull-Rom → cubic bezier)
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C ${c1x} ${c1y} ${c2x} ${c2y} ${p2[0]} ${p2[1]}`;
    }
    const svg = document.getElementById("journeyPath");
    if (svg) svg.innerHTML = `<path d="${d}" />`;

    // Circle nodes
    JOURNEY.forEach((n) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `j-node j-node--${n.tone}`;
      b.style.left = (n.x + PAD) + "px";
      b.style.top = n.y + "px";
      b.textContent = n.label;
      b.setAttribute("data-nav", n.target);
      b.setAttribute("aria-label", "Learn more: " + n.label);
      canvas.appendChild(b);
    });
  }

  function enableHorizontalScroll() {
    const sc = document.getElementById("journeyScroll");
    if (!sc || sc.dataset.scrollBound) return;
    sc.dataset.scrollBound = "1";

    // Vertical mouse-wheel / trackpad → horizontal scroll
    sc.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        sc.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    }, { passive: false });

    // Click-and-drag to pan (mouse only; touch scrolls natively)
    let down = false, startX = 0, startLeft = 0, moved = 0;

    sc.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = 0;
      startX = e.clientX;
      startLeft = sc.scrollLeft;
      sc.classList.add("is-dragging");
    });

    window.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      sc.scrollLeft = startLeft - dx;
    });

    window.addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      sc.classList.remove("is-dragging");
      // If the pointer actually moved, swallow the click so we don't
      // navigate into a circle the user was just dragging past.
      if (moved > 6) {
        const swallow = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
          window.removeEventListener("click", swallow, true);
        };
        window.addEventListener("click", swallow, true);
        setTimeout(() => window.removeEventListener("click", swallow, true), 0);
      }
    });
  }

  const NAV_ICONS = {
    prev: '<button class="botnav__prev" type="button" data-nav="prev" aria-label="Previous"><svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>',
    home: '<button class="botnav__home" type="button" data-nav="journey" aria-label="Back to journey map"><svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M3 11.2 12 4l9 7.2M5.5 9.6V20h13V9.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>',
    next: '<button class="botnav__next" type="button" data-nav="next" aria-label="Next"><svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M9 5l7 7-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
  };
  function buildNavBars() {
    document.querySelectorAll("[data-navbar]").forEach((sec) => {
      if (sec.querySelector(".botnav")) return;
      const nav = document.createElement("nav");
      nav.className = "botnav";
      nav.setAttribute("aria-label", "Journey navigation");
      nav.innerHTML = sec.dataset.navbar.trim().split(/\s+/)
        .map((k) => NAV_ICONS[k] || "").join("");
      sec.appendChild(nav);
    });
  }

  function buildSteppers() {
    document.querySelectorAll(".stepper").forEach((s) => {
      if (s.dataset.built) return;
      s.dataset.built = "1";
      const total = parseInt(s.dataset.total || String(JOURNEY.length), 10);
      const active = parseInt(s.dataset.step || "0", 10);
      for (let i = 0; i < total; i++) {
        const dot = document.createElement("span");
        dot.className = "stepper__dot" + (i === active ? " is-active" : "");
        s.appendChild(dot);
      }
    });
  }

  const screensEl = document.getElementById("screens");

  /* Build the ordered list of screens from the DOM.
     New screens added to index.html are picked up automatically,
     in document order, so "next" always advances the journey. */
  function getOrder() {
    return Array.from(screensEl.querySelectorAll(".screen"))
      .map((el) => el.dataset.screen);
  }

  function screenEl(id) {
    return screensEl.querySelector(`.screen[data-screen="${id}"]`);
  }

  function currentId() {
    const el = screensEl.querySelector(".screen.is-active");
    return el ? el.dataset.screen : null;
  }

  let animating = false;

  function show(id, { push = true } = {}) {
    const next = screenEl(id);
    if (!next || animating) return;
    const current = screensEl.querySelector(".screen.is-active");
    if (current === next) return;

    animating = true;

    if (current) {
      current.classList.remove("is-active");
      current.classList.add("is-leaving");
      const done = () => {
        current.classList.remove("is-leaving");
        current.removeEventListener("transitionend", done);
      };
      current.addEventListener("transitionend", done);
    }

    // reset scroll and reveal
    next.scrollTop = 0;
    requestAnimationFrame(() => {
      next.classList.add("is-active");
      window.setTimeout(() => { animating = false; }, 60);
    });

    if (push) {
      history.pushState({ screen: id }, "", "#" + id);
    }
    document.title = "aware";
  }

  function go(target) {
    const order = getOrder();
    if (target === "next") {
      const i = order.indexOf(currentId());
      if (i > -1 && i < order.length - 1) show(order[i + 1]);
    } else if (target === "prev") {
      const i = order.indexOf(currentId());
      if (i > 0) show(order[i - 1]);
    } else if (target === "back") {
      history.back();
    } else if (target === "restart") {
      show(order[0]);
    } else if (order.includes(target)) {
      show(target);
    }
  }

  /* Delegate clicks from any [data-nav] control */
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-nav]");
    if (!trigger) return;
    e.preventDefault();
    go(trigger.dataset.nav);
  });

  /* Browser / device back button */
  window.addEventListener("popstate", (e) => {
    const id = (e.state && e.state.screen) || (location.hash || "").slice(1) || getOrder()[0];
    show(id, { push: false });
  });

  /* Initial screen from the URL hash, else the first screen */
  document.addEventListener("DOMContentLoaded", () => {
    buildJourney();
    enableHorizontalScroll();
    buildSteppers();
    buildNavBars();
    const order = getOrder();
    const start = (location.hash || "").slice(1);
    const id = order.includes(start) ? start : order[0];
    show(id, { push: false });
    history.replaceState({ screen: id }, "", "#" + id);
  });

  /* ---------------- PWA: Add to Home Screen ---------------- */
  const banner = document.getElementById("a2hs");
  const bannerMsg = document.getElementById("a2hsMsg");
  const bannerCta = document.getElementById("a2hsCta");
  const bannerClose = document.getElementById("a2hsClose");

  const DISMISS_KEY = "aware:a2hs-dismissed";
  let deferredPrompt = null;

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches ||
           window.matchMedia("(display-mode: fullscreen)").matches ||
           window.navigator.standalone === true;
  }
  function isiOS() {
    const ua = window.navigator.userAgent;
    const iOSDevice = /iphone|ipad|ipod/i.test(ua) ||
      // iPadOS reports as Mac; detect touch to disambiguate
      (/macintosh/i.test(ua) && "ontouchend" in document);
    return iOSDevice;
  }
  function dismissed() {
    try { return localStorage.getItem(DISMISS_KEY) === "1"; } catch (e) { return false; }
  }
  function rememberDismissed() {
    try { localStorage.setItem(DISMISS_KEY, "1"); } catch (e) { /* ignore */ }
  }

  function showBanner() {
    if (!banner || isStandalone() || dismissed()) return;
    banner.hidden = false;
  }

  if (bannerClose) {
    bannerClose.addEventListener("click", () => {
      banner.hidden = true;
      rememberDismissed();
    });
  }

  // Android / Chromium: capture the install event and offer a one-tap install
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (bannerCta) {
      bannerCta.hidden = false;
      if (bannerMsg) bannerMsg.textContent = "Install for quick, full-screen access — even offline.";
    }
    showBanner();
  });

  if (bannerCta) {
    bannerCta.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      deferredPrompt = null;
      banner.hidden = true;
      if (outcome === "accepted") rememberDismissed();
    });
  }

  window.addEventListener("appinstalled", () => {
    if (banner) banner.hidden = true;
    rememberDismissed();
    deferredPrompt = null;
  });

  // iOS Safari: no install API — show the Share → Add to Home Screen instructions.
  window.addEventListener("DOMContentLoaded", () => {
    if (isStandalone()) return;
    if (isiOS() && bannerMsg) {
      bannerCta && (bannerCta.hidden = true);
      bannerMsg.innerHTML =
        'Tap the Share icon ' +
        '<span class="ios-share" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none">' +
        '<path d="M12 3v12M12 3 8 7M12 3l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M6 11H5v9h14v-9h-1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
        ' then <strong>Add to Home Screen</strong>.';
      // Give the page a moment to settle before inviting.
      setTimeout(showBanner, 1500);
    }
    // On Chromium, beforeinstallprompt handles showing the banner.
    // As a fallback for other browsers that are not standalone and not iOS,
    // show a gentle hint after a delay if no install event arrived.
    setTimeout(() => {
      if (!deferredPrompt && !isiOS()) return; // Chromium will have shown it; non-iOS without event stays hidden
    }, 3000);
  });

  /* ---------------- PWA: service worker ---------------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((err) => {
        console.warn("SW registration failed:", err);
      });
    });
  }
})();
