/* Opener, first visit only: one orange dot, one continuous shot.
   It writes three words, turning into a card, a map pin and a switch along the way, ends up
   as the full stop in "as.", then grows over the screen and opens onto Bengaluru on the map. */
(function () {
  "use strict";

  var INK = "#0b0b0a", BONE = "#edece6", SIGNAL = "#ff5a1f", TAU = Math.PI * 2;
  var SERIF = '"Instrument Serif", serif', SANS = '"Inter Tight", sans-serif';
  var WORDS = ["payments", "maps", "interfaces", "as"];

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function part(v, a, b) { return clamp((v - a) / (b - a)); }
  function ease(v) { return v * v * (3 - 2 * v); }
  function mix(a, b, t) { return a + (b - a) * t; }

  window.playOpener = function (loader, land, done) {
    var gsap = window.gsap, SKIP = ["pointerdown", "keydown", "wheel", "touchmove"];
    var tl = null, started = false, skipped = false, over = false;
    // hop: loading dot → start of the line · i: word · x: how much is written
    // up: dot has jumped and changed shape · act: the shape does its thing · z: the dive
    var s = { hop: 0, i: 0, x: 0, up: 0, act: 0, z: 0 };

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
      var W = loader.clientWidth, H = loader.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2);
      var cv = loader.querySelector("canvas"), x = cv.getContext("2d"), far = Math.hypot(W, H);
      cv.width = W * d; cv.height = H * d;
      var pad = Math.min(48, Math.max(20, W * 0.034)), base = H * 0.64;
      var target = window.fieldHome ? window.fieldHome.at() : { x: W * 0.64, y: H * 0.42 };

      // every word is set as large as the screen allows, on the same left edge and baseline
      var set = WORDS.map(function (t, i) {
        var serif = i % 2 === 1, css = function (f) { return serif ? "italic 400 " + f + "px " + SERIF : "600 " + f + "px " + SANS; };
        x.font = css(100); x.letterSpacing = serif ? "0px" : "-4px";
        var w = x.measureText(t).width, f = Math.min((W - pad * 2) / (w + 24) * 100, H * (serif ? 0.62 : 0.46));
        var r = f * (serif ? 0.07 : 0.085);
        w = w * f / 100;
        return { t: t, font: css(f), ls: serif ? "0px" : -f * 0.04 + "px", w: w, f: f, r: r, x: pad + w + r * (serif ? 1.5 : 1.2), top: base - f * (serif ? 0.46 : 0.56) };
      });
      var S = Math.min(H * 0.2, W * 0.34); // height of the shapes the dot turns into
      var last = pad, squash = 0;

      function box(cx, cy, w, h, r) { x.beginPath(); x.roundRect(cx - w / 2, cy - h / 2, w, h, Math.min(r, w / 2, h / 2)); }

      // the dot, `m` of the way to being word i's shape
      function shape(i, px, py, r, m, act) {
        x.fillStyle = SIGNAL;
        if (i === 0) { // card: spins once, then it's paid
          var turn = Math.cos(ease(part(act, 0, 0.6)) * TAU), w = mix(r * 2, S * 1.5, m) * Math.max(0.04, Math.abs(turn)), h = mix(r * 2, S * 0.95, m);
          x.save(); x.translate(px, py); x.rotate(-0.14 * m);
          box(0, 0, w, h, mix(r, S * 0.12, m)); x.fill();
          x.globalAlpha = part(m, 0.7, 1); x.fillStyle = INK;
          var tick = part(act, 0.6, 0.85);
          if (turn < 0) x.fillRect(-w / 2, -h * 0.32, w, h * 0.2);
          else if (!tick) { box(-w * 0.3, 0, w * 0.17, h * 0.22, 4); x.fill(); }
          else {
            var a = Math.min(1, tick * 2.5), b = part(tick, 0.4, 1), q = S * 0.28;
            x.strokeStyle = INK; x.lineWidth = S * 0.115; x.lineCap = x.lineJoin = "round"; x.beginPath(); x.moveTo(-q, 0); x.lineTo(-q + q * 0.7 * a, q * 0.7 * a);
            if (b) x.lineTo(-q * 0.3 + q * 1.4 * b, q * 0.7 - q * 1.4 * b);
            x.stroke();
          }
          x.restore();
        } else if (i === 1) { // map pin: drops point-first and sends out a ripple
          var R = mix(r, S * 0.32, m), tip = R + S * 0.42 * m;
          var hit = part(act, 0.25, 1);
          if (hit > 0 && hit < 1) for (var n = 0; n < 2; n++) {
            var e = part(hit, n * 0.25, 1); x.globalAlpha = 1 - e; x.strokeStyle = SIGNAL; x.lineWidth = 3;
            x.beginPath(); x.ellipse(px, py + S * 0.74, S * 1.1 * e, S * 0.34 * e, 0, 0, TAU); x.stroke();
          }
          x.globalAlpha = 1; py -= Math.sin(Math.PI * part(act, 0, 0.25)) * S * 0.35;
          x.beginPath(); x.arc(px, py, R, Math.PI * 0.85, Math.PI * 0.15); x.quadraticCurveTo(px + R * 0.5, py + R * 0.95, px, py + tip); x.quadraticCurveTo(px - R * 0.5, py + R * 0.95, px + Math.cos(Math.PI * 0.85) * R, py + Math.sin(Math.PI * 0.85) * R); x.fill();
          x.fillStyle = INK; x.beginPath(); x.arc(px, py, R * 0.38 * m, 0, TAU); x.fill();
        } else if (i === 2) { // switch: off, then on
          var on = ease(part(act, 0.25, 0.6)), pw = mix(r * 2, S * 1.35, m), ph = mix(r * 2, S * 0.72, m);
          box(px, py, pw, ph, ph); x.fill();
          x.globalAlpha = part(m, 0.6, 1) * (1 - on); x.fillStyle = "#45423d"; x.fill(); x.globalAlpha = 1;
          x.fillStyle = BONE; x.beginPath(); x.arc(px + mix(-1, 1, on) * (pw - ph) / 2, py, ph * 0.38 * part(m, 0.3, 1), 0, TAU); x.fill();
        } else { // plain full stop; it stretches when it moves fast
          x.beginPath(); x.ellipse(px, py, r * (1 + squash), r * (1 - squash * 0.45), 0, 0, TAU); x.fill();
        }
      }

      function draw() {
        x.setTransform(d, 0, 0, d, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
        x.fillStyle = INK; x.fillRect(0, 0, W, H);
        var i = Math.min(3, Math.floor(s.i + 0.001)), o = set[i], r = o.r;
        var px = mix(pad + r, o.x, s.x), py = base - r;

        if (s.x > 0) { // the word exists only behind the dot
          x.save(); x.beginPath(); x.rect(0, 0, s.x >= 1 ? W : px, H); x.clip();
          x.font = o.font; x.letterSpacing = o.ls; x.textAlign = "left"; x.textBaseline = "alphabetic"; x.fillStyle = BONE; x.fillText(o.t, pad, base); x.restore();
        }
        if (s.hop < 1) {
          r = mix(7, r, s.hop); px = mix(W / 2, px, s.hop); py = mix(H / 2, py, s.hop) - Math.sin(Math.PI * s.hop) * H * 0.16;
        }
        squash = mix(squash, Math.min(0.9, Math.abs(px - last) / (r * 5)), 0.6); last = px;

        if (s.z > 0) { // the full stop takes over, then opens
          var go = ease(part(s.z, 0, 0.55)), cx = mix(px, target.x, go), cy = mix(py, target.y, go);
          x.fillStyle = SIGNAL; x.beginPath(); x.arc(cx, cy, r * Math.pow(far * 1.1 / r, part(s.z, 0, 0.55)), 0, TAU); x.fill();
          var q = part(s.z, 0.45, 1), hole = far * 1.15 * q * q * q;
          if (q > 0) {
            x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(cx, cy, hole, 0, TAU); x.fill(); x.globalCompositeOperation = "source-over";
            x.strokeStyle = SIGNAL; x.globalAlpha = 1 - q; [0.78, 0.6].forEach(function (k, n) { x.lineWidth = hole * (0.07 - n * 0.04); x.beginPath(); x.arc(cx, cy, hole * k, 0, TAU); x.stroke(); });
          }
          return;
        }
        if (s.up > 0) { // jump above the end of the word and change shape
          var ux = Math.min(W - pad - S * 0.85, o.x - S * 0.6), uy = o.top - S * (i === 1 ? 0.84 : 0.68), m = ease(s.up);
          shape(i, mix(px, ux, m), mix(py, uy, m) - Math.sin(Math.PI * s.up) * S * 0.35, r, m, s.act);
        } else shape(3, px, py, r, 0, 0);
      }

      loader.classList.add("is-on");
      tl = gsap.timeline({ id: "opener", onUpdate: draw });
      tl.to(s, { hop: 1, duration: 0.45, ease: "power2.inOut" }, 0);
      var t = 0.42;
      WORDS.forEach(function (w, i) {
        tl.set(s, { i: i, act: 0 }, t).to(s, { x: 1, duration: 0.34, ease: "power3.inOut" }, t);
        t += 0.32;
        if (i === 3) return;
        tl.to(s, { up: 1, duration: 0.24, ease: "power2.out" }, t).to(s, { act: 1, duration: 0.5, ease: "none" }, t + 0.14)
          .to(s, { up: 0, duration: 0.2, ease: "power2.in" }, t + 0.66)
          .to(s, { x: 0, duration: 0.22, ease: "power3.inOut" }, t + 0.8);
        t += 1.0;
      });
      t += 0.22;
      tl.to(s, { z: 1, duration: 1.15, ease: "none" }, t)
        .add(function () { loader.classList.add("is-orange"); }, t + 0.46)
        .add(function () { loader.classList.remove("is-orange"); land(); if (window.fieldHome) window.fieldHome.pulse(); }, t + 0.85)
        .add(finish, t + 1.15);
      draw();
      if (skipped) tl.timeScale(5);
    }

    SKIP.forEach(function (ev) { window.addEventListener(ev, hurry, { passive: true }); });
    window.addEventListener("resize", bail);
    // begin once the map and fonts are in, but never wait longer than 2s
    var fonts = document.fonts ? Promise.all(["italic 40px " + SERIF, "600 40px " + SANS].map(function (f) { return document.fonts.load(f); })).catch(function () { }) : null;
    var map = new Promise(function (ok) { window.fieldReady ? ok() : window.addEventListener("field:ready", ok, { once: true }); });
    Promise.all([map, fonts]).then(start);
    setTimeout(start, 2000);
  };
})();
