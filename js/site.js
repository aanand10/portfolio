/* Portfolio interactions: GSAP + ScrollTrigger choreography, Lenis smooth scroll
   (the only scroll engine), and small UI behaviours. Everything here is additive:
   the page is complete without it, and reduced-motion users get final states. */
(function () {
  "use strict";

  var doc = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  var lenis = null;
  var cleanups = [];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function on(el, ev, fn, opt) { el.addEventListener(ev, fn, opt); cleanups.push(function () { el.removeEventListener(ev, fn, opt); }); }

  /* ---------------- dates: live tenure + local time ---------------- */
  function monthsSince(y, m) {
    var n = new Date();
    return Math.max(1, (n.getFullYear() - y) * 12 + (n.getMonth() + 1 - m) + 1);
  }
  function fmtMonths(m) {
    var y = Math.floor(m / 12), r = m % 12, out = [];
    if (y) out.push(y + (y > 1 ? " yrs" : " yr"));
    if (r) out.push(r + (r > 1 ? " mos" : " mo"));
    return out.join(" ") || "1 mo";
  }
  (function liveTenure() {
    var sr = monthsSince(2026, 10);
    var t = $("[data-tenure-text]"); if (t) t.textContent = fmtMonths(sr);
    var bar = $("[data-tenure-sr]"); if (bar) bar.style.flex = String(Math.min(sr, 36));
    // the live step on the staircase grows with time (axis runs Apr 2021 → Apr 2027)
    var step = $("[data-live-step]");
    if (step) step.style.setProperty("--w", Math.min(100 - 91.7, (sr / 72) * 100).toFixed(2));
  })();

  var clockFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
  function tick() {
    var t = clockFmt.format(new Date());
    $$("[data-clock]").forEach(function (el) { el.textContent = t; });
    var h = parseInt(t.slice(0, 2), 10);
    $$("[data-status]").forEach(function (el) { el.textContent = h < 7 ? "probably asleep" : "IST"; });
  }
  tick();
  var clockTimer = setInterval(tick, 20000);
  cleanups.push(function () { clearInterval(clockTimer); });

  /* ---------------- copy email ---------------- */
  $$("[data-copy]").forEach(function (btn) {
    var toast = $("[data-toast]"), timer;
    on(btn, "click", function () {
      var text = btn.getAttribute("data-copy");
      var done = function (ok) {
        if (!toast) return;
        toast.textContent = ok ? "Copied — talk soon" : "Couldn't copy, use the link";
        toast.classList.add("is-on");
        clearTimeout(timer);
        timer = setTimeout(function () { toast.classList.remove("is-on"); }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  });

  /* ---------------- menu (mobile) ---------------- */
  (function menu() {
    var btn = $("[data-menu-toggle]"), panel = $("#menu");
    if (!btn || !panel) return;
    var open = false;
    function set(next, focusBack) {
      open = next;
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      doc.classList.toggle("is-menu-open", open);
      if (open) {
        panel.hidden = false;
        requestAnimationFrame(function () { requestAnimationFrame(function () { panel.classList.add("is-open"); }); });
        if (lenis) lenis.stop();
        var first = $("a", panel); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 50);
      } else {
        panel.classList.remove("is-open");
        if (lenis) lenis.start();
        setTimeout(function () { if (!open) panel.hidden = true; }, reduce ? 0 : 700);
        if (focusBack) btn.focus();
      }
    }
    on(btn, "click", function () { set(!open, false); });
    on(document, "keydown", function (e) { if (open && e.key === "Escape") set(false, true); });
    $$("[data-menu-link]").forEach(function (a) { on(a, "click", function () { set(false, false); }); });
    on(window, "resize", function () { if (open && window.innerWidth > 900) set(false, false); });
  })();

  /* ---------------- magnetic buttons ---------------- */
  if (fine && !reduce) {
    $$("[data-magnetic]").forEach(function (el) {
      on(el, "pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.3).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * 0.4).toFixed(1) + "px)";
      });
      on(el, "pointerleave", function () { el.style.transform = ""; });
    });
  }

  /* ---------------- split text into words (accessible) ---------------- */
  function splitWords(el) {
    if (el.querySelector("a, button")) return [];
    var label = el.textContent.replace(/\s+/g, " ").trim();
    var vis = document.createElement("span");
    vis.className = "split-vis";
    vis.setAttribute("aria-hidden", "true");
    var words = [];
    function walk(src, dest) {
      Array.prototype.forEach.call(src.childNodes, function (n) {
        if (n.nodeType === 3) {
          n.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { dest.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span"); w.className = "w";
            var wi = document.createElement("span"); wi.className = "wi"; wi.textContent = part;
            w.appendChild(wi); dest.appendChild(w); words.push(wi);
          });
        } else if (n.nodeType === 1) {
          var shell = n.cloneNode(false); dest.appendChild(shell); walk(n, shell);
        }
      });
    }
    walk(el, vis);
    var sr = document.createElement("span"); sr.className = "sr-only"; sr.textContent = label;
    el.textContent = "";
    el.appendChild(sr); el.appendChild(vis);
    return words;
  }

  if (!hasGsap || reduce) {
    finishLoader(true);
    $$("[data-roll]").forEach(function (el) { el.classList.add("is-in"); });
    return;
  }

  /* ================= motion (GSAP) ================= */
  gsap.registerPlugin(ST);

  // Lenis: the single smooth-scroll engine, driven by GSAP's ticker
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    doc.classList.add("lenis");
    lenis.on("scroll", ST.update);
    var raf = function (t) { lenis.raf(t * 1000); };
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    cleanups.push(function () { gsap.ticker.remove(raf); lenis.destroy(); });
    $$('a[href^="#"]').forEach(function (a) {
      on(a, "click", function (e) {
        var id = a.getAttribute("href");
        if (id.length < 2) return;
        var target = id === "#top" ? 0 : $(id);
        if (target === null) return;
        e.preventDefault();
        lenis.scrollTo(target, { duration: 1.4, easing: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; } });
        if (id === "#main") $("#main").focus({ preventScroll: true });
      });
    });
  }

  /* opener → hero intro */
  function heroIn() {
    gsap.timeline()
      .from(".hero__word", { yPercent: 150, duration: 1.2, ease: "expo.out", stagger: 0.12 })
      .from("[data-hero-fade]", { y: 24, autoAlpha: 0, duration: 0.9, ease: "power3.out", stagger: 0.08 }, 0.35)
      .from(".hero__meta, .nav", { autoAlpha: 0, duration: 0.8, ease: "power2.out" }, 0.5);
  }

  function finishLoader(skip) {
    try { sessionStorage.setItem("as-seen", "1"); } catch (e) { }
    var loader = $(".loader");
    if (skip || !doc.classList.contains("has-loader") || !loader) {
      doc.classList.remove("has-loader");
      if (!skip) heroIn();
      return;
    }
    if (lenis) lenis.stop();
    window.scrollTo(0, 0);

    var SKIP = ["pointerdown", "keydown", "wheel", "touchmove"];
    var tl = null, started = false, skipped = false, revealed = false, built = [];
    var eyebrow = $(".hero__content .eyebrow");

    function add(cls, html) {
      var el = document.createElement("div"); el.className = cls; el.innerHTML = html || "";
      loader.appendChild(el); return el;
    }
    // a wireframe stand-in for a real element, sitting exactly on top of it
    function wire(el, asText) {
      var r = el.getBoundingClientRect(), w = add(asText ? "wire" : "wire wire--box");
      if (asText) {
        var cs = getComputedStyle(el);
        ["fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight", "padding"].forEach(function (k) { w.style[k] = cs[k]; });
        w.textContent = el.textContent;
      } else w.style.borderRadius = getComputedStyle(el).borderRadius;
      w.style.left = r.left + "px"; w.style.top = r.top + "px"; w.style.width = r.width + "px"; w.style.height = r.height + "px";
      return { el: w, x: r.left, y: r.top, w: r.width, h: r.height };
    }
    function hand(name) {
      return add("hand hand--" + name, '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M2 2l16 6-7 3-3 7z"/></svg><span><em>' + name + "</em></span>");
    }
    // drag a selection over box b: finished inside the frame, wireframe outside it
    function drag(at, dur, who, b, paint) {
      var f = add("sel", "<i></i><i></i><i></i><i></i><b></b>"), tag = f.lastChild, o = { p: 0 };
      var ex = gsap.parseEase("power2.inOut"), ey = gsap.parseEase("power3.inOut");
      function draw() {
        var w = b.w * ex(o.p), h = b.h * ey(o.p);
        f.style.transform = "translate(" + b.x + "px," + b.y + "px)";
        f.style.width = w + "px"; f.style.height = h + "px";
        tag.textContent = Math.round(w) + " × " + Math.round(h);
        gsap.set(who, { x: b.x + w, y: b.y + h });
        paint(w, h);
      }
      tl.to(who, { x: b.x, y: b.y, autoAlpha: 1, duration: 0.25, ease: "power2.inOut" }, at - 0.25)
        .set(f, { visibility: "visible" }, at)
        .to(o, { p: 1, duration: dur, ease: "none", onUpdate: draw }, at);
      return { el: f, tag: tag };
    }
    // clip the real element to the frame, and its wireframe to everything else
    function painter(el, b, wires) {
      built.push(el);
      el.style.clipPath = "inset(0 100% 100% 0)";
      return function (w, h) {
        var r = b.pad;
        el.style.clipPath = "inset(" + -r + "px " + (b.w - r - w) + "px " + (b.h - r - h) + "px " + -r + "px)";
        wires.forEach(function (k) {
          var x = Math.max(0, b.x + w - k.x), y = Math.max(0, b.y + h - k.y);
          k.el.style.clipPath = "polygon(evenodd, -9px -9px, 200% -9px, 200% 200%, -9px 200%, -9px -9px, -9px -9px, " + x + "px -9px, " + x + "px " + y + "px, -9px " + y + "px, -9px -9px)";
        });
      };
    }
    function grow(el, pad) {
      var r = el.getBoundingClientRect();
      return { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2, pad: pad };
    }

    function reveal() {
      if (revealed) return;
      revealed = true;
      built.forEach(function (el) { el.style.clipPath = ""; });
      doc.classList.remove("has-loader", "is-building");
      if (lenis) lenis.start();
      SKIP.forEach(function (ev) { window.removeEventListener(ev, hurry); });
      window.removeEventListener("resize", bail);
      gsap.fromTo([".hero__meta", ".nav", eyebrow], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, ease: "power2.out", clearProps: "opacity,visibility" });
    }
    function hurry() { skipped = true; if (tl) tl.timeScale(5); else start(); }
    function bail() { if (tl) tl.progress(1); } // the frames were measured for the old size

    function start() {
      if (started) return;
      started = true;
      var f = window.fieldIntro; // set by field.js once the WebGL map is ready
      var design = hand("design"), code = hand("code");
      gsap.set(design, { x: innerWidth * 0.9, y: innerHeight * 0.2 });
      gsap.set(code, { x: innerWidth * 0.3, y: innerHeight * 0.95 });
      tl = gsap.timeline({ id: "opener" });

      // text side: name, line, buttons
      var words = $$(".hero__word"), lede = $(".hero__lede"), ctas = $(".hero__ctas");
      var jobs = words.map(function (w) { return [w, Math.max(6, parseFloat(getComputedStyle(w).fontSize) * 0.17), [wire(w, true)], 0.55]; });
      jobs.push([lede, 6, [wire(lede)], 0.35], [ctas, 6, $$(".btn", ctas).map(function (b) { return wire(b); }), 0.35]);
      var wires = jobs.reduce(function (all, j) { return all.concat(j[2]); }, []).map(function (k) { return k.el; });
      tl.from(wires, { autoAlpha: 0, duration: 0.5, stagger: 0.08, ease: "power1.out" }, 0);
      var at = 1.05;
      jobs.forEach(function (j) {
        var b = grow(j[0], j[1]);
        var box = drag(at, j[3], code, b, painter(j[0], b, j[2]));
        tl.to(box.el, { autoAlpha: 0, duration: 0.2 }, at + j[3] + 0.15);
        at += j[3] + 0.22;
      });
      eyebrow.style.visibility = "hidden";
      doc.classList.add("is-building");

      var end = at + 0.1;
      if (f) { // map side: wire globe → dots → payments land → it unfolds into the map
        var g = f.box();
        f.rect = { x: g.x, y: g.y, w: 0, h: 0 };
        var globe = drag(1.0, 0.9, design, g, function (w, h) { f.rect.w = w; f.rect.h = h; });
        globe.el.classList.add("sel--top");
        tl.to(f, { wire: 1, duration: 0.9, ease: "power2.inOut" }, 0)
          .to(f, { spin: 0, duration: 2.5, ease: "power2.out" }, 0)
          .add(function () { f.rect = null; }, 1.95)
          .to(f, { route: 1, duration: 0.7, ease: "power2.in" }, 1.95)
          .add(function () { f.hit(); globe.tag.textContent = "✓ Paid"; }, 2.65)
          .to(f, { wave: 1, duration: 1.7, ease: "power2.out" }, 2.65)
          .to(globe.el, { autoAlpha: 0, duration: 0.3 }, 3.05)
          .to(f, { globe: 0, duration: 1.5, ease: "power2.inOut" }, 3.05);
      }
      tl.to(design, { x: "+=120", y: "-=80", autoAlpha: 0, duration: 0.5, ease: "power2.in" }, 2.1)
        .to(code, { x: "+=90", y: "+=60", autoAlpha: 0, duration: 0.4, ease: "power2.in" }, end - 0.1)
        .add(reveal, end + 0.3)
        .add(function () { if (f) f.done(); });
      if (skipped) tl.timeScale(5);
    }

    SKIP.forEach(function (ev) { window.addEventListener(ev, hurry, { passive: true }); });
    window.addEventListener("resize", bail);
    // begin once the map and the fonts are in, but never wait longer than 2s
    var mapReady = new Promise(function (ok) { window.fieldIntro ? ok() : window.addEventListener("field:ready", ok, { once: true }); });
    Promise.all([mapReady, document.fonts ? document.fonts.ready : null]).then(start);
    setTimeout(start, 2000);
  }
  finishLoader(false);

  /* headings: word-by-word rise */
  $$("[data-split]").forEach(function (el) {
    var words = splitWords(el);
    if (!words.length) return;
    gsap.from(words, {
      yPercent: 150, duration: 1, ease: "expo.out", stagger: 0.05,
      scrollTrigger: { trigger: el, start: "top 85%", once: true }
    });
  });

  /* scroll-lit paragraph */
  $$("[data-lit]").forEach(function (el) {
    var words = splitWords(el);
    gsap.fromTo(words, { opacity: 0.16 }, {
      opacity: 1, ease: "none", stagger: 0.1,
      scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: 0.5 }
    });
  });
  /* the portrait fills with colour in step with the paragraph */
  var portrait = $(".about__aside img");
  if (portrait) {
    gsap.fromTo(portrait, { filter: "grayscale(1) saturate(1) contrast(1) brightness(0.9)" }, {
      filter: "grayscale(0) saturate(1.25) contrast(1.08) brightness(1.06)", ease: "none",
      scrollTrigger: { trigger: "[data-lit]", start: "top 80%", end: "bottom 45%", scrub: 0.5 }
    });
  }

  /* reveals: each block eases in as it arrives, neighbours slightly staggered */
  $$("[data-reveal]").forEach(function (el) {
    gsap.from(el, { y: 28, autoAlpha: 0, duration: 1.1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } });
  });
  var items = $$(".facts > div, .row, .earlier__list li, .stack__grid > div, .links li");
  gsap.set(items, { y: 24, opacity: 0 }); // opacity only, so links stay reachable by keyboard
  ST.batch(items, {
    start: "top 92%", once: true,
    onEnter: function (batch) {
      gsap.to(batch, { y: 0, opacity: 1, duration: 1, ease: "expo.out", stagger: 0.07, clearProps: "transform,opacity" });
    }
  });

  /* experience rows open and close smoothly instead of snapping */
  $$(".row").forEach(function (row) {
    var body = $(".row__body", row), parts = $$(".row__lead, .row__cols > div, .chips", body), tl = null;
    on($("summary", row), "click", function (e) {
      e.preventDefault();
      var opening = !row.open || row.classList.contains("is-closing");
      var from = row.open ? body.offsetHeight : 0;
      if (tl) tl.kill();
      gsap.set(body, { clearProps: "height,paddingBottom,overflow" });
      row.open = true;
      row.classList.toggle("is-closing", !opening);
      var full = body.offsetHeight, pad = parseFloat(getComputedStyle(body).paddingBottom);
      tl = gsap.timeline({
        onComplete: function () {
          tl = null;
          if (!opening) { row.open = false; row.classList.remove("is-closing"); }
          gsap.set([body].concat(parts), { clearProps: "all" });
          ST.refresh();
        }
      });
      gsap.set(body, { overflow: "hidden" });
      tl.fromTo(body, { height: from, paddingBottom: Math.min(pad, from) }, { height: opening ? full : 0, paddingBottom: opening ? pad : 0, duration: opening ? 0.7 : 0.5, ease: "power3.inOut" }, 0);
      if (opening) tl.fromTo(parts, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "power3.out", stagger: 0.06 }, 0.2);
      else tl.to(parts, { opacity: 0, duration: 0.25, ease: "power1.out" }, 0);
    });
  });

  /* staircase draws itself, done once it is fully on screen (desktop); mobile list just fades in */
  var mm = gsap.matchMedia();
  cleanups.push(function () { mm.revert(); });
  mm.add("(min-width: 901px)", function () {
      var steps = $$(".step");
      var tl = gsap.timeline({ scrollTrigger: { trigger: "[data-stairs]", start: "top 92%", end: "bottom bottom", scrub: 0.4 } });
      steps.forEach(function (s, i) {
        var line = $(".step__line", s), bits = $$(".step__notes, .step__meta, .step__pulse", s);
        tl.from(s, { autoAlpha: 0, duration: 0.15 })
          .from(line, { scaleX: 0, duration: 1, ease: "none" }, "<")
          .from(bits, { autoAlpha: 0, y: 12, duration: 0.5, stagger: 0.1 }, "<0.3");
      });
      tl.from(".stairs__axis", { autoAlpha: 0, duration: 0.5 }, 0);
  });
  mm.add("(max-width: 900px)", function () {
    gsap.from(".step", { x: -20, autoAlpha: 0, duration: 0.8, stagger: 0.12, ease: "power3.out", scrollTrigger: { trigger: "[data-stairs]", start: "top 80%", once: true } });
  });

  /* title roll + tenure bar */
  $$("[data-roll]").forEach(function (el) {
    el.classList.add("is-armed");
    ST.create({ trigger: el, start: "top 80%", once: true, onEnter: function () { el.classList.add("is-in"); } });
  });
  gsap.from(".tenure__bar span", { scaleX: 0, duration: 1.1, ease: "expo.out", stagger: 0.2, scrollTrigger: { trigger: "[data-tenure]", start: "top 85%", once: true } });

  /* contact: orange panel wipes away as the finale arrives */
  gsap.fromTo("[data-wipe]", { scaleY: 1 }, { scaleY: 0, ease: "power2.inOut", scrollTrigger: { trigger: ".contact", start: "top 95%", end: "top 35%", scrub: 0.5 } });

  /* mobile pill: section label */
  var pill = $("[data-pill]"), pillLabel = $("[data-pill-label]");
  if (pill) {
    $$("[data-section]").forEach(function (sec, i, all) {
      ST.create({
        trigger: sec, start: "top 55%", end: "bottom 55%",
        onToggle: function (self) {
          if (!self.isActive) return;
          pillLabel.textContent = String(i + 1).padStart(2, "0") + " / " + String(all.length).padStart(2, "0") + " · " + sec.getAttribute("data-section");
          pill.classList.toggle("is-on", i > 0 && i < all.length - 1);
        }
      });
    });
  }

  /* map-marker cursor: exact dot, trailing ring, short label where it helps (mouse only) */
  (function cursor() {
    if (!fine || window.matchMedia("(forced-colors: active)").matches) return;
    var el = document.createElement("div");
    el.className = "cursor"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<div class="cursor__ring"><i></i></div><div class="cursor__dot"><i></i><span class="cursor__tag mono"></span></div>';
    document.body.appendChild(el);
    var ring = $(".cursor__ring", el), dot = $(".cursor__dot", el), tag = $(".cursor__tag", el);
    var dx = gsap.quickSetter(dot, "x", "px"), dy = gsap.quickSetter(dot, "y", "px");
    var rx = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3" }), ry = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3" });
    var shown = false, under = null;

    function label(t) {
      var row = t.closest(".row summary");
      if (row) { row = row.parentNode; return row.open && !row.classList.contains("is-closing") ? "Close" : "Open"; }
      if (t.closest(".links a")) return t.closest("[aria-labelledby='writing-title'] .lists__col:first-child") ? "Read" : "Visit";
      return "";
    }
    function update() {
      var hit = under && under.closest("a, button, summary");
      var text = hit ? label(under) : "";
      el.classList.toggle("is-link", !!hit);
      el.classList.toggle("is-btn", !!(hit && hit.matches(".btn")));
      el.classList.toggle("has-tag", !!text);
      if (text) tag.textContent = text; // keep the old word while the tag fades out
    }
    function hide() { shown = false; el.classList.remove("is-on", "is-down"); doc.classList.remove("has-cursor"); }

    on(window, "pointermove", function (e) {
      if (e.pointerType !== "mouse") { hide(); return; }
      dx(e.clientX); dy(e.clientY);
      el.classList.toggle("is-edge", e.clientX > window.innerWidth - 110);
      if (!shown) {
        shown = true; rx(e.clientX, e.clientX); ry(e.clientY, e.clientY); // start in place, no fly-in
        el.classList.add("is-on"); doc.classList.add("has-cursor");
      } else { rx(e.clientX); ry(e.clientY); }
    }, { passive: true });
    on(document, "pointerover", function (e) { under = e.target; update(); });
    on(document, "click", function () { setTimeout(update, 0); });
    on(window, "pointerdown", function () { el.classList.add("is-down"); });
    on(window, "pointerup", function () { el.classList.remove("is-down"); });
    on(doc, "mouseleave", hide);
    on(window, "blur", hide);
    cleanups.push(function () { hide(); el.remove(); });
  })();

  /* re-measure once fonts and images settle */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
  on(window, "load", function () { ST.refresh(); });

  on(window, "pagehide", function () {
    cleanups.forEach(function (fn) { try { fn(); } catch (e) { } });
    ST.getAll().forEach(function (t) { t.kill(); });
  });
})();
