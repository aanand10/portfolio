/* Opener, first visit only. Four words, each with its own scene, roll past; the screen
   floods orange; "as." drops in as a cut-out of the live page; then the view dives through
   the full stop and lands on Bengaluru on the hero map. Everything is drawn on one canvas.
   Amounts are made-up examples. */
(function () {
  "use strict";

  var INK = "#0b0b0a", BONE = "#edece6", SIGNAL = "#ff5a1f", DEEP = "#d9430f", TAU = Math.PI * 2;
  var HOME = [77.6146, 12.9352];
  var SERIF = '"Instrument Serif", serif', SANS = '"Inter Tight", sans-serif', MONO = '"JetBrains Mono", monospace';
  var WORDS = ["payments", "maps", "interfaces", "Bengaluru"];
  var PAY = [["visa", "£80.00"], ["apple-pay", "AED 450.00"], ["google-pay", "S$96.00"], ["mastercard", "€120.00"]];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function part(v, a, b) { return clamp((v - a) / (b - a)); }
  function out(v) { return 1 - Math.pow(1 - v, 3); }
  function mix(a, b, t) { return a + (b - a) * t; }

  function loadLogos() {
    return Promise.all(PAY.map(function (p) {
      return new Promise(function (ok) {
        var im = new Image();
        im.onload = function () { ok(im); }; im.onerror = function () { ok(null); };
        im.src = "https://api.iconify.design/logos/" + p[0] + ".svg?height=64";
      });
    }));
  }

  // the world as dots, drawn once into its own canvas
  function worldMap(w, step, color, d) {
    var c = document.createElement("canvas"), h = w / 2, rings = window.WORLD_LAND_RINGS || [];
    var m = document.createElement("canvas"); m.width = 720; m.height = 360;
    var x = m.getContext("2d", { willReadFrequently: true });
    x.beginPath();
    rings.forEach(function (r) {
      r.forEach(function (p, i) { x[i ? "lineTo" : "moveTo"]((p[0] + 180) * 2, (90 - p[1]) * 2); });
      x.closePath();
    });
    x.fill("evenodd");
    var data = x.getImageData(0, 0, 720, 360).data;
    c.width = w * d; c.height = h * d;
    var g = c.getContext("2d"); g.scale(d, d); g.fillStyle = color; g.beginPath();
    for (var py = step / 2; py < h * 0.82; py += step) for (var px = step / 2; px < w; px += step) {
      if (data[(Math.floor(py / h * 360) * 720 + Math.floor(px / w * 720)) * 4 + 3] > 128) {
        g.moveTo(px + step * 0.24, py); g.arc(px, py, step * 0.24, 0, TAU);
      }
    }
    g.fill();
    return c;
  }

  window.playOpener = function (loader, land, done) {
    var gsap = window.gsap, SKIP = ["pointerdown", "keydown", "wheel", "touchmove"];
    var tl = null, started = false, skipped = false, over = false, logos = [];
    // w: which word is centred · t*: progress inside each word's scene · z: the dive
    var s = { w: -0.75, t0: 0, t1: 0, t2: 0, t3: 0, flood: 0, a: 0, s: 0, dot: 0, deco: 0, z: 0, clock: 0 };

    function hurry() { skipped = true; if (tl) tl.timeScale(5); else start(); }
    function bail() { if (tl) tl.progress(1); } // laid out for the old window size
    function finish() {
      if (over) return;
      over = true;
      SKIP.forEach(function (ev) { window.removeEventListener(ev, hurry); });
      window.removeEventListener("resize", bail);
      done();
    }

    function start() {
      if (started) return;
      started = true;
      var W = loader.clientWidth, H = loader.clientHeight, small = W < 700, d = Math.min(window.devicePixelRatio || 1, 2);
      var cv = loader.querySelector("canvas"), x = cv.getContext("2d");
      cv.width = W * d; cv.height = H * d;
      var pad = small ? 20 : Math.min(48, Math.max(20, W * 0.034)), u = Math.min(W / 1440, H / 810), k0 = small ? 0.8 : Math.max(0.75, u);
      var target = window.fieldHome ? window.fieldHome.at() : { x: W * 0.64, y: H * 0.42 };
      var time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date());

      // word sizes
      var fw = small ? W * 0.21 : Math.min(W * 0.185, H * 0.36);
      var fonts = WORDS.map(function (t, i) {
        var f = i % 2 ? "italic 400 " + fw * 1.25 + "px " + SERIF : "600 " + fw + "px " + SANS;
        x.font = f; x.letterSpacing = i % 2 ? "0px" : -fw * 0.05 + "px";
        var w = x.measureText(t).width, fit = Math.min(1, (W - pad * 2) * 0.96 / w);
        return { f: f, ls: x.letterSpacing, w: w * fit, fit: fit };
      });
      // logo geometry: the full stop is our own circle, so we know exactly where to dive
      var fs = Math.min(W * (small ? 0.76 : 0.62), H * 0.92), logoFont = "italic 400 " + fs + "px " + SERIF;
      x.font = logoFont; x.letterSpacing = "0px";
      var wa = x.measureText("a").width, ws = x.measureText("as").width, R = fs * 0.075;
      var x0 = (W - ws - R * 2.8) / 2, base = H / 2 + fs * 0.19, dx = x0 + ws + R * 1.6, dy = base - R;

      var mapW = small ? W * 2.1 : W * 1.02, mapStep = small ? 7 : 9;
      var worldInk = worldMap(mapW, mapStep, "#4a4741", d), worldDeep = worldMap(mapW, mapStep, DEEP, d);
      var hx = (HOME[0] + 180) / 360 * mapW, hy = (90 - HOME[1]) / 180 * mapW / 2;

      function rr(px, py, w, h, r) { x.beginPath(); x.roundRect(px, py, w, h, r); }
      function mono(t, px, py, align, color, size) {
        x.font = "500 " + (size || 11) + "px " + MONO; x.letterSpacing = "0.6px";
        x.textAlign = align || "left"; x.textBaseline = "middle"; x.fillStyle = color; x.fillText(t, px, py);
      }
      function word(i) {
        var o = fonts[i];
        x.save(); x.scale(o.fit, o.fit); x.font = o.f; x.letterSpacing = o.ls;
        x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = BONE; x.fillText(WORDS[i], 0, 0); x.restore();
      }

      /* ---- one scene per word; origin is the middle of the screen ---- */
      var scenes = [
        function payments(t) { // tiles land around the word, each with its amount
          var P = small ? [[-0.24, -0.25, -9], [0.22, -0.17, 7], [-0.2, 0.17, 6], [0.22, 0.26, -8]]
            : [[-0.31, -0.29, -9], [0.27, -0.31, 7], [-0.24, 0.29, 6], [0.31, 0.28, -8]];
          ["£", "$", "€", "₹"].forEach(function (c, i) {
            var g = part(t, i * 0.06, 0.5 + i * 0.06), a = [-0.42, 0.42, 0.06, -0.06][i] * W, b = [0.1, -0.06, 0.36, -0.36][i] * H;
            x.font = "600 " + (small ? 110 : 250 * k0) + "px " + SANS; x.letterSpacing = "0px"; x.textAlign = "center"; x.textBaseline = "middle";
            x.fillStyle = SIGNAL; x.globalAlpha = 0.2 * g; x.fillText(c, a, b + (1 - out(g)) * 60); x.globalAlpha = 1;
          });
          word(0);
          PAY.forEach(function (p, i) {
            var g = part(t, 0.05 + i * 0.1, 0.5 + i * 0.1); if (g <= 0) return;
            var e = 1 + 2.2 * Math.pow(g - 1, 3) + 1.2 * Math.pow(g - 1, 2), z = small ? 0.78 : 1.15 * k0;
            x.save(); x.translate(P[i][0] * W, P[i][1] * H); x.rotate((P[i][2] + (1 - g) * 40) * Math.PI / 180); x.scale(z * e, z * e);
            rr(-112, -36, 224, 72, 18); x.fillStyle = "#1c1b19"; x.fill(); x.strokeStyle = SIGNAL; x.lineWidth = 1.5; x.stroke();
            rr(-100, -24, 78, 48, 9); x.fillStyle = "#fff"; x.fill();
            var im = logos[i];
            if (im && im.width) { var q = Math.min(54 / im.width, 27 / im.height); x.drawImage(im, -61 - im.width * q / 2, -im.height * q / 2, im.width * q, im.height * q); }
            x.font = "600 20px " + SANS; x.letterSpacing = "-0.4px"; x.textAlign = "left"; x.textBaseline = "middle"; x.fillStyle = BONE; x.fillText(p[1], -8, -9);
            mono(g > 0.95 ? "✓ PAID" : "PAYING", -8, 13, "left", g > 0.95 ? SIGNAL : "#8f8b82", 11);
            x.restore();
          });
        },
        function maps(t) { // cross-hairs hunt across the world and lock on to Bengaluru
          var ox = small ? -hx + W * 0.12 : -mapW / 2, oy = -mapW * 0.235;
          x.drawImage(worldInk, ox, oy, mapW, mapW / 2);
          var e = out(t), cx = mix(-W * 0.42, ox + hx, e), cy = mix(H * 0.3, oy + hy, e), r = mix(90, 26, e);
          word(1);
          x.strokeStyle = SIGNAL; x.lineWidth = 1.5;
          x.beginPath(); x.moveTo(-W / 2, cy); x.lineTo(cx - r, cy); x.moveTo(cx + r, cy); x.lineTo(W / 2, cy);
          x.moveTo(cx, -H / 2); x.lineTo(cx, cy - r); x.moveTo(cx, cy + r); x.lineTo(cx, H / 2); x.stroke();
          x.strokeRect(cx - r, cy - r, r * 2, r * 2);
          x.fillStyle = SIGNAL; x.beginPath(); x.arc(cx, cy, 5, 0, TAU); x.fill();
          var lab = mix(51.5, HOME[1], e).toFixed(2) + "°N " + mix(0.1, HOME[0], e).toFixed(2) + "°E";
          var left = small, lw = 148, lx = left ? cx - r - 10 - lw : cx + r + 10;
          x.fillRect(lx, cy - r, lw, 24); mono(lab, lx + lw / 2, cy - r + 12.5, "center", INK, 12);
        },
        function interfaces(t) { // the word gets selected, and small controls switch on
          word(2);
          var e = out(part(t, 0, 0.6)), w = fonts[2].w + 36, h = fw * fonts[2].fit * 1.25, a = -w / 2, b = -h / 2, cw = w * e, ch = h * e;
          x.strokeStyle = SIGNAL; x.lineWidth = 1.5; x.strokeRect(a, b, cw, ch);
          [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (c) {
            x.fillStyle = INK; x.fillRect(a + c[0] * cw - 5, b + c[1] * ch - 5, 10, 10); x.strokeRect(a + c[0] * cw - 5, b + c[1] * ch - 5, 10, 10);
          });
          x.fillStyle = SIGNAL; x.fillRect(a + cw / 2 - 46, b + ch + 12, 92, 24);
          mono(Math.round(cw) + " × " + Math.round(ch), a + cw / 2, b + ch + 24.5, "center", INK, 12);
          x.save(); x.translate(a + cw + 6, b + ch + 6); x.scale(1.7, 1.7); x.fillStyle = BONE; x.beginPath(); x.moveTo(0, 0); x.lineTo(16, 6); x.lineTo(9, 9); x.lineTo(6, 16); x.fill(); x.restore();
          var z = small ? 0.72 : 1.1 * k0, on = out(part(t, 0.45, 0.75));
          function at(px, py, i, fn) { var g = out(part(t, i * 0.08, 0.4 + i * 0.08)); x.save(); x.translate(px * W, py * H + (1 - g) * 40); x.scale(z, z); x.globalAlpha = g; fn(); x.restore(); }
          at(-0.29, -0.29, 0, function () { // toggle
            rr(-52, -28, 104, 56, 28); x.fillStyle = on > 0.5 ? SIGNAL : "#45423d"; x.fill();
            x.beginPath(); x.arc(mix(-24, 24, on), 0, 21, 0, TAU); x.fillStyle = BONE; x.fill();
          });
          at(0.25, -0.29, 1, function () { // button
            rr(-105, -30, 210, 60, 30); x.fillStyle = on > 0.5 ? SIGNAL : INK; x.fill(); x.strokeStyle = SIGNAL; x.lineWidth = 1.5; x.stroke();
            x.font = "600 21px " + SANS; x.letterSpacing = "-0.3px"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = on > 0.5 ? INK : BONE; x.fillText(on > 0.5 ? "Paid ✓" : "Pay now", 0, 1);
          });
          at(small ? -0.2 : -0.25, 0.31, 2, function () { // slider
            x.fillStyle = "#45423d"; rr(-130, -4, 260, 8, 4); x.fill(); x.fillStyle = SIGNAL; rr(-130, -4, 260 * mix(0.15, 0.78, on), 8, 4); x.fill();
            x.beginPath(); x.arc(-130 + 260 * mix(0.15, 0.78, on), 0, 15, 0, TAU); x.fillStyle = BONE; x.fill();
          });
          at(0.29, 0.29, 3, function () { // code
            ["<Checkout", "  method=\"any\"", "  country=\"any\" />"].forEach(function (l, i) { mono(l.slice(0, Math.round(l.length * part(t, 0.2 + i * 0.15, 0.5 + i * 0.15))), -90, (i - 1) * 24, "left", i ? SIGNAL : BONE, 17); });
          });
        },
        function bengaluru(t) { // everything converges on one point
          var i, M = Math.max(W, H);
          for (i = 0; i < 7; i++) {
            var q = (i / 7 + s.clock * 0.22) % 1;
            x.globalAlpha = (1 - q) * 0.8 * clamp(t * 3); x.strokeStyle = SIGNAL; x.lineWidth = 1.5; x.beginPath(); x.arc(0, 0, q * M * 0.62, 0, TAU); x.stroke();
          }
          for (i = 0; i < 18; i++) {
            var an = i / 18 * TAU + 0.17, e = part(t, (i % 6) * 0.06, 0.65 + (i % 6) * 0.06), r1 = mix(M * 0.72, fw * 0.9, out(e)), r2 = Math.min(M * 0.72, r1 + M * 0.13 * (1 - e) + 14);
            x.globalAlpha = 1; x.strokeStyle = i % 3 ? BONE : SIGNAL; x.lineWidth = 2.5; x.beginPath();
            x.moveTo(Math.cos(an) * r1 * 1.5, Math.sin(an) * r1); x.lineTo(Math.cos(an) * r2 * 1.5, Math.sin(an) * r2); x.stroke();
          }
          x.globalAlpha = 1; word(3);
          x.fillStyle = INK; [-0.95, 0.98].forEach(function (y) { x.fillRect(-88, y * fw - 13, 176, 26); });
          x.globalAlpha = part(t, 0.2, 0.5); mono("12.94°N 77.61°E", 0, -fw * 0.95, "center", SIGNAL, small ? 12 : 15); mono(time + " IST", 0, fw * 0.98, "center", BONE, small ? 12 : 15);
          x.globalAlpha = 1;
        }
      ];

      function hud() { // frame around the word scenes
        var n = Math.max(0, Math.min(3, Math.round(s.w)));
        x.globalAlpha = clamp((s.w + 0.75) * 2);
        mono("0" + (n + 1) + " / 04", pad, 34, "left", BONE);
        if (!small) mono("ANAND SURYAWANSHI", pad, H - 32, "left", "#8f8b82");
        mono("SENIOR FRONTEND ENGINEER", small ? pad : W - pad, H - 32, small ? "left" : "right", "#8f8b82");
        for (var i = 0; i < 41; i++) { // ruler that scrolls with the words
          var y = ((i * 24 - s.w * H * 0.5) % 984 + 984) % 984 - 40, big = i % 5 === 0;
          x.fillStyle = big ? SIGNAL : "#45423d"; if (y > 70 && y < H - 60) x.fillRect(W - (big ? 18 : 10), y, big ? 18 : 10, 1.5);
        }
        x.globalAlpha = 1;
      }

      function orange() { // logo screen: map, type guides, echoes, then the cut-out itself
        var k = Math.pow(Math.hypot(W, H) * 1.35 / R, s.z), m = clamp(s.z * 1.5), e = m * m * (3 - 2 * m), cx = mix(dx, target.x, e), cy = mix(dy, target.y, e);
        var dive = 1 - part(s.z, 0.05, 0.4), g = s.deco;
        x.save(); x.beginPath(); x.rect(0, H * (1 - s.flood), W, H); x.clip();
        x.fillStyle = SIGNAL; x.fillRect(0, 0, W, H);
        x.save(); x.globalAlpha = 0.75 * dive; x.translate(cx, cy); x.scale(mix(1, 1.8, s.z), mix(1, 1.8, s.z)); x.translate(-cx, -cy); x.drawImage(worldDeep, small ? -W * 0.9 : -W * 0.01, H / 2 - mapW * 0.235, mapW, mapW / 2); x.restore();
        if (s.flood < 1) { x.restore(); return; }
        x.save(); x.translate(cx, cy); x.rotate(-0.55 * s.z * s.z); x.scale(k, k); x.translate(-dx, -dy);
        if (g > 0 && s.z < 0.45) { // type guides
          x.strokeStyle = INK; x.lineWidth = 1 / k; x.globalAlpha = 0.55 * dive;
          [["baseline", base], ["x-height", base - fs * 0.445]].forEach(function (l, i) {
            x.beginPath(); x.moveTo(-W * (1 - g), l[1]); x.lineTo(W * g * 1.5, l[1]); x.stroke();
            if (!small) { x.globalAlpha = dive * g; mono(l[0], pad, l[1] - 12, "left", INK, 12); x.globalAlpha = 0.55 * dive; }
          });
          x.font = logoFont; x.letterSpacing = "0px"; x.textAlign = "left"; x.textBaseline = "alphabetic"; // echoes of the letters
          for (var n = 5; n > 0; n--) { x.globalAlpha = (0.75 - n * 0.12) * dive; x.strokeStyle = INK; x.lineWidth = 1.3 / k; x.strokeText("as", x0 - n * g * fs * 0.034, base - n * g * fs * 0.026); }
        }
        if (g > 0) { // rings round the full stop: the tunnel you fly through
          x.globalAlpha = 1; x.save(); x.translate(dx, dy);
          var ring, j;
          for (ring = 0; ring < 5; ring++) {
            var rr0 = R * (1.35 + ring * 0.62) * mix(0.7, 1, g), cnt = [48, 24, 72, 12, 90][ring];
            if (rr0 * k > Math.hypot(W, H) * 1.4) continue;
            x.save(); x.rotate((ring % 2 ? -1 : 1) * (s.clock * 0.35 + s.z * 1.5)); x.globalAlpha = g * [1, 0.9, 0.7, 0.8, 0.45][ring];
            x.strokeStyle = ring === 3 ? BONE : INK; x.lineWidth = R * [0.13, 0.035, 0.09, 0.05, 0.05][ring]; x.beginPath();
            if (ring === 1) x.arc(0, 0, rr0, 0, TAU * g);
            else for (j = 0; j < cnt; j++) { var b0 = j / cnt * TAU, b1 = b0 + TAU / cnt * (ring === 3 ? 0.7 : 0.32); x.moveTo(Math.cos(b0) * rr0, Math.sin(b0) * rr0); x.arc(0, 0, rr0, b0, b1); }
            x.stroke(); x.restore();
          }
          x.restore();
        }
        // cut-outs: the live page shows through
        x.globalAlpha = 1; x.globalCompositeOperation = "destination-out"; x.font = logoFont; x.letterSpacing = "0px"; x.textAlign = "left"; x.textBaseline = "alphabetic"; x.fillStyle = "#000";
        if (s.z < 0.7) { if (s.a > 0) x.fillText("a", x0, base + (1 - s.a) * H); if (s.s > 0) x.fillText("s", x0 + wa, base + (1 - s.s) * H); }
        if (s.dot > 0) { x.beginPath(); x.arc(dx, dy - (1 - s.dot) * H, R, 0, TAU); x.fill(); }
        x.restore();
        x.globalCompositeOperation = "source-atop"; // stay on the orange, off the cut-outs
        if (s.z > 0.12) { // speed lines
          x.strokeStyle = INK; x.lineCap = "round";
          for (var q = 0; q < 44; q++) {
            var an = q * 2.399, f = (q * 0.618 + s.z * 3.2) % 1, far = Math.hypot(W, H), r0 = Math.max(R * k * 1.05, far * 0.12) + f * far, len = far * 0.12 * s.z * (0.4 + f);
            x.globalAlpha = part(s.z, 0.12, 0.4) * 0.5; x.lineWidth = 1 + f * 4; x.beginPath();
            x.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); x.lineTo(cx + Math.cos(an) * (r0 + len), cy + Math.sin(an) * (r0 + len)); x.stroke();
          }
        }
        x.globalAlpha = g; // read-outs
        mono("ALT " + Math.round(12000 * Math.pow(1 - s.z, 3)).toLocaleString("en-US") + " KM", pad, 34, "left", INK, 12);
        mono(s.z > 0 ? "DESTINATION: BENGALURU" : "ANAND SURYAWANSHI", pad, H - 32, "left", INK, 12);
        x.restore();
      }

      function draw() {
        x.setTransform(d, 0, 0, d, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, W, H);
        if (s.flood < 1) {
          x.fillStyle = INK; x.fillRect(0, 0, W, H);
          for (var i = 0; i < 4; i++) {
            var off = i - s.w; if (Math.abs(off) >= 1) continue;
            x.save(); x.beginPath(); x.rect(0, off * H, W, H); x.clip(); x.translate(W / 2, H / 2 + off * H); scenes[i](s["t" + i]); x.restore();
          }
          hud();
        }
        x.globalAlpha = 1;
        if (s.flood > 0) orange();
      }

      loader.classList.add("is-on");
      tl = gsap.timeline({ id: "opener", onUpdate: draw });
      tl.to(s, { clock: 6, duration: 6, ease: "none" }, 0).to(s, { w: 0, duration: 0.45, ease: "expo.out" }, 0);
      [0, 0.72, 1.44, 2.16].forEach(function (at, i) {
        if (i) tl.to(s, { w: i, duration: 0.4, ease: "expo.inOut" }, at - 0.12);
        var v = { duration: 0.72, ease: "none" }; v["t" + i] = 1; tl.to(s, v, at + 0.04);
      });
      tl.to(s, { flood: 1, duration: 0.5, ease: "expo.inOut" }, 2.95)
        .add(function () { loader.classList.add("is-orange"); }, 3.35)
        .to(s, { a: 1, duration: 0.5, ease: "back.out(1.4)" }, 3.36)
        .to(s, { s: 1, duration: 0.5, ease: "back.out(1.4)" }, 3.45)
        .to(s, { dot: 1, duration: 0.6, ease: "bounce.out" }, 3.55)
        .to(s, { deco: 1, duration: 0.7, ease: "power3.out" }, 3.75)
        .to(s, { z: 1, duration: 1.35, ease: "power2.in" }, 4.55)
        .add(function () { loader.classList.remove("is-orange"); land(); if (window.fieldHome) window.fieldHome.pulse(); }, 5.55)
        .add(finish, 5.92);
      if (skipped) tl.timeScale(5);
    }

    SKIP.forEach(function (ev) { window.addEventListener(ev, hurry, { passive: true }); });
    window.addEventListener("resize", bail);
    // begin once the map, fonts and logos are in, but never wait longer than 2s
    var fonts = document.fonts ? Promise.all(["italic 40px " + SERIF, "600 40px " + SANS, "500 12px " + MONO].map(function (f) { return document.fonts.load(f); })).catch(function () { }) : null;
    var map = new Promise(function (ok) { window.fieldReady ? ok() : window.addEventListener("field:ready", ok, { once: true }); });
    var pics = loadLogos().then(function (l) { logos = l; });
    Promise.all([map, fonts, pics]).then(start);
    setTimeout(start, 2000);
  };
})();
