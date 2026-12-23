/* Yasmeen Ahmed — portfolio
   1. mobile menu (with focus trap)
   2. section tracking for the nav (aria-current)
   3. sticky header state + scroll reveal
   4. graduation gallery lightbox (with focus trap and neighbour preload)
   5. contact slots
*/
(function () {
  "use strict";

  var body = document.body;
  var toggle = document.querySelector(".nav-toggle");
  var menu = document.getElementById("mobile-menu");
  var mq = window.matchMedia("(max-width: 900px)");

  var FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

  function focusables(root) {
    return Array.prototype.filter.call(root.querySelectorAll(FOCUSABLE), function (el) {
      return el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement;
    });
  }

  /* keep Tab inside an open overlay */
  function trapTab(event, first, last) {
    if (event.key !== "Tab" || !first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------- mobile menu ---------- */

  function openMenu() {
    if (!menu || !toggle) return;
    menu.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close menu");
    body.classList.add("is-locked");
    requestAnimationFrame(function () {
      menu.classList.add("is-open");
      // only now is the overlay visible, so the link can take focus
      var first = menu.querySelector(".mobile-menu__link");
      if (first) first.focus({ preventScroll: true });
    });
  }

  function closeMenu(restoreFocus) {
    if (!menu || !toggle) return;
    menu.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open menu");
    body.classList.remove("is-locked");
    window.setTimeout(function () {
      if (!menu.classList.contains("is-open")) menu.hidden = true;
    }, 460);
    if (restoreFocus) toggle.focus({ preventScroll: true });
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      if (toggle.getAttribute("aria-expanded") === "true") closeMenu(false);
      else openMenu();
    });
  }

  if (menu) {
    menu.addEventListener("click", function (event) {
      if (event.target.closest("a")) closeMenu(false);
    });
    document.addEventListener("keydown", function (event) {
      if (!menu.classList.contains("is-open")) return;
      var items = focusables(menu);
      if (!items.length) return;
      var first = toggle || items[0];
      var last = items[items.length - 1];
      if (document.activeElement === toggle && event.shiftKey) {
        event.preventDefault();
        last.focus();
        return;
      }
      trapTab(event, first, last);
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && menu && menu.classList.contains("is-open")) {
      closeMenu(true);
    }
  });

  function handleBreakpoint() {
    if (!mq.matches && menu && menu.classList.contains("is-open")) closeMenu(false);
  }
  if (mq.addEventListener) mq.addEventListener("change", handleBreakpoint);
  else if (mq.addListener) mq.addListener(handleBreakpoint);

  /* ---------- section tracking ----------
     The nav link of the section you are reading carries aria-current="page";
     the stylesheet turns that into the gold rule. */

  var navLinks = Array.prototype.slice.call(
    document.querySelectorAll(".nav__link[href^='#'], .mobile-menu__link[href^='#']")
  );

  var sections = navLinks
    .map(function (link) {
      var id = link.getAttribute("href");
      var el = id && id.length > 1 ? document.querySelector(id) : null;
      return el ? { id: id, el: el } : null;
    })
    .filter(function (s, i, all) {
      return s && all.map(function (x) { return x && x.id; }).indexOf(s.id) === i;
    });

  var activeId = null;

  function setActive(id) {
    if (id === activeId) return;
    activeId = id;
    navLinks.forEach(function (link) {
      if (link.getAttribute("href") === id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  var ticking = false;
  function updateActive() {
    ticking = false;
    if (!sections.length) return;
    var probe = window.scrollY + Math.max(120, window.innerHeight * 0.32);
    var current = sections[0].id;
    for (var i = 0; i < sections.length; i++) {
      var top = sections[i].el.getBoundingClientRect().top + window.scrollY;
      if (top <= probe) current = sections[i].id;
    }
    var doc = document.documentElement;
    if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
      current = sections[sections.length - 1].id;
    }
    setActive(current);
  }

  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateActive);
  }

  updateActive();
  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", requestUpdate);

  /* anchors: smooth scroll, and mark the target straight away */
  document.addEventListener("click", function (event) {
    var link = event.target.closest('a[href^="#"]');
    if (!link) return;
    var id = link.getAttribute("href");
    if (!id || id === "#") return;
    var target = document.querySelector(id);
    if (!target) {
      event.preventDefault();
      return;
    }
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    event.preventDefault();
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    if (history.replaceState) history.replaceState(null, "", id);
    if (link.classList.contains("nav__link") || link.classList.contains("mobile-menu__link")) setActive(id);
    else requestUpdate();
  });
})();

/* ---------- sticky header + scroll reveal ---------- */
(function () {
  "use strict";

  var header = document.getElementById("site-header");
  function onScroll() {
    if (!header) return;
    if (window.scrollY > 40) header.classList.add("is-stuck");
    else header.classList.remove("is-stuck");
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  var items = document.querySelectorAll(".reveal");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function showAll() {
    for (var i = 0; i < items.length; i++) items[i].classList.add("is-in");
  }

  if (reduce || !("IntersectionObserver" in window)) {
    showAll();
    return;
  }

  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
  );

  for (var i = 0; i < items.length; i++) io.observe(items[i]);
})();

/* ---------- graduation gallery lightbox ---------- */
(function () {
  "use strict";

  var box = document.getElementById("lightbox");
  if (!box) return;

  var tiles = Array.prototype.slice.call(document.querySelectorAll("#graduation [data-full]"));
  var stage = document.getElementById("lightbox-stage");
  var capEl = document.getElementById("lightbox-cap");
  var idxEl = document.getElementById("lightbox-index");
  var closeBtn = box.querySelector(".lightbox__close");
  var lastFocus = null;
  var index = 0;
  var cache = {};

  function focusables(root) {
    return Array.prototype.filter.call(
      root.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      function (el) { return el.offsetWidth > 0 || el.offsetHeight > 0; }
    );
  }

  function trapTab(event, first, last) {
    if (event.key !== "Tab" || !first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function labelOf(tile) {
    return (tile.getAttribute("data-cap") || "").replace(/^\d+\s*[—–-]\s*/, "");
  }

  function preload(i) {
    var tile = tiles[(i + tiles.length) % tiles.length];
    if (!tile) return;
    var src = tile.getAttribute("data-full");
    if (!src || cache[src]) return;
    cache[src] = new Image();
    cache[src].src = src;
  }

  function render() {
    var tile = tiles[index];
    if (!tile) return;
    capEl.textContent = tile.getAttribute("data-cap") || "";
    idxEl.textContent = pad(index + 1) + " / " + pad(tiles.length);
    var src = tile.getAttribute("data-full");
    var old = stage.querySelector("img");
    if (old) old.remove();
    var plate = stage.querySelector(".plate");
    if (src) {
      if (plate) plate.style.display = "none";
      var img = document.createElement("img");
      img.src = src;
      img.alt = labelOf(tile);
      img.decoding = "async";
      img.draggable = false;
      stage.appendChild(img);
      preload(index + 1);
      preload(index - 1);
    } else if (plate) {
      plate.style.display = "";
    }
  }

  function open(i) {
    index = i;
    lastFocus = document.activeElement && document.activeElement !== document.body
      ? document.activeElement
      : tiles[i];
    render();
    box.hidden = false;
    requestAnimationFrame(function () {
      box.classList.add("is-open");
    });
    document.body.classList.add("is-locked");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function close() {
    box.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    window.setTimeout(function () {
      if (!box.classList.contains("is-open")) box.hidden = true;
    }, 340);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function step(dir) {
    index = (index + dir + tiles.length) % tiles.length;
    render();
  }

  tiles.forEach(function (tile, i) {
    tile.addEventListener("click", function () {
      open(i);
    });
  });

  if (closeBtn) closeBtn.addEventListener("click", close);
  box.addEventListener("click", function (e) {
    if (e.target === box || e.target === stage) close();
  });
  Array.prototype.forEach.call(box.querySelectorAll(".lightbox__arrow"), function (btn) {
    btn.addEventListener("click", function () {
      step(parseInt(btn.getAttribute("data-dir"), 10));
    });
  });

  document.addEventListener("keydown", function (e) {
    if (box.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "Tab") {
      var items = focusables(box);
      if (items.length) trapTab(e, items[0], items[items.length - 1]);
    }
  });
})();

/* ---------------------------------------------------------
   Contact — the slots stay inert until real details exist.
   Put the address in data-email on #contact-mailto, and each
   profile URL in data-href on its .soc__item, and they go live.
   --------------------------------------------------------- */
(function () {
  var mail = document.getElementById("contact-mailto");
  var copyBtn = document.getElementById("contact-copy");
  var mailText = document.getElementById("contact-mailto-text");

  if (mail) {
    var email = (mail.getAttribute("data-email") || "").trim();
    if (email) {
      if (mailText) mailText.textContent = email;
      mail.setAttribute("href", "mailto:" + email);
      mail.classList.add("is-live");
      if (copyBtn) {
        copyBtn.disabled = false;
        copyBtn.addEventListener("click", function () {
          var label = copyBtn.textContent;
          var done = function () {
            copyBtn.textContent = "Copied";
            setTimeout(function () { copyBtn.textContent = label; }, 1600);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(email).then(done, function () {});
          }
        });
      }
    }
  }

  Array.prototype.forEach.call(document.querySelectorAll(".soc__item[data-href]"), function (a) {
    var href = (a.getAttribute("data-href") || "").trim();
    if (!href) return;
    a.setAttribute("href", href);
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
    a.removeAttribute("aria-disabled");
    a.removeAttribute("tabindex");
  });
})();
