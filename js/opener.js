/* Opener, first visit only: one orange dot, one continuous shot.
   It writes three words, turning into a card, a pop-up map and a phone along the way (real 3D
   objects, rendered by props.js), ends up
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
    var tl = null, props = null, kit = null, started = false, skipped = false, over = false;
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
      done(); // hand the page over first, so a 3D error can never hold it back
      if (props) try { props.dispose(); } catch (e) { console.warn("[opener] 3D cleanup failed", e); }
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
      var S = Math.min(H * 0.27, W * 0.42); // height of the shapes the dot turns into
      var last = pad, squash = 0;

      try { if (kit) props = kit.createProps(Math.min(1400, Math.round(S * 3 * d))); } catch (e) { console.warn("[opener] no 3D, the dot stays a dot", e); }

      function ball(px, py, r) { // stretches when it moves fast
        var w = r * (1 + squash), h = r * (1 - squash * 0.45);
        if (props) { var k = props.ballSpan; x.drawImage(props.ball, px - w * k, py - h * k, w * k * 2, h * k * 2); return; }
        x.fillStyle = SIGNAL; x.beginPath(); x.ellipse(px, py, w, h, 0, 0, TAU); x.fill();
      }
      // the 3D object, with its shadow falling on the letters behind it
      function object(i, px, py, r, m, act) {
        if (!props) return ball(px, py, r);
        var size = S * props.VIEW, pic;
        try { pic = props.render(i, m, act, r / S); } catch (e) { console.warn("[opener] 3D failed, the dot stays a dot", e); props = null; return ball(px, py, r); }
        x.save(); x.shadowColor = "rgba(11,11,10," + 0.6 * m + ")"; x.shadowBlur = S * 0.22 * d; x.shadowOffsetX = S * 0.05 * d; x.shadowOffsetY = S * 0.16 * d;
        x.drawImage(pic, px - size / 2, py - size / 2, size, size); x.restore();
        if (i === 0) paid(px + S * 0.5, py + S * 0.56, part(act, 0.6, 0.8) * part(m, 0.5, 1));
      }
      function paid(px, py, v) {
        if (v <= 0) return;
        var k = S / 210 * (1 + 2.2 * Math.pow(v - 1, 3) + 1.2 * Math.pow(v - 1, 2));
        x.save(); x.translate(px, py); x.scale(k, k); x.shadowColor = "rgba(11,11,10,.45)"; x.shadowBlur = 24 * d; x.shadowOffsetY = 8 * d;
        x.fillStyle = "#fff"; x.beginPath(); x.roundRect(-66, -27, 132, 54, 27); x.fill(); x.shadowColor = "transparent";
        x.fillStyle = "#12a150"; x.beginPath(); x.arc(-38, 0, 17, 0, TAU); x.fill();
        x.strokeStyle = "#fff"; x.lineWidth = 4; x.lineCap = x.lineJoin = "round"; x.beginPath(); x.moveTo(-45, 0.5); x.lineTo(-40, 6); x.lineTo(-31, -5); x.stroke();
        x.font = "600 27px " + SANS; x.letterSpacing = "-0.5px"; x.textAlign = "left"; x.textBaseline = "middle"; x.fillStyle = INK; x.fillText("Paid", -12, 1.5); x.restore();
      }

      function word(o) {
        x.font = o.font; x.letterSpacing = o.ls; x.textAlign = "left"; x.textBaseline = "alphabetic"; x.fillStyle = BONE; x.fillText(o.t, pad, base);
      }

      function draw() {
        x.setTransform(d, 0, 0, d, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
        x.fillStyle = INK; x.fillRect(0, 0, W, H);
        var i = Math.min(3, Math.floor(s.i + 0.001)), o = set[i], r = o.r;
        var px = mix(pad + r, o.x, s.x), py = base - r;

        if (s.x > 0 && !s.z) { // the word exists only behind the dot
          x.save(); x.beginPath(); x.rect(0, 0, s.x >= 1 ? W : px, H); x.clip();
          word(o); x.restore();
        }
        if (s.hop < 1) {
          r = mix(7, r, s.hop); px = mix(W / 2, px, s.hop); py = mix(H / 2, py, s.hop) - Math.sin(Math.PI * s.hop) * H * 0.16;
        }
        squash = mix(squash, Math.min(0.9, Math.abs(px - last) / (r * 5)), 0.6); last = px;

        if (s.z > 0) { // push in on the full stop: the letters and the dot grow together, as one picture
          var t = part(s.z, 0, 0.6), k = Math.pow(far * 1.1 / r, Math.pow(t, 1.7)), go = ease(t), cx = mix(px, target.x, go), cy = mix(py, target.y, go);
          if (t < 1) {
            x.save(); x.translate(cx, cy); x.scale(k, k); x.translate(-px, -py); word(o); x.restore();
            ball(cx, cy, r * k);
          }
          // the ball's shading melts into plain orange as it gets close
          x.globalAlpha = ease(part(t, 0.15, 0.7)); x.fillStyle = SIGNAL; x.beginPath(); x.arc(cx, cy, r * k, 0, TAU); x.fill(); x.globalAlpha = 1;
          var q = part(s.z, 0.5, 1), hole = far * 1.15 * q * q * q;
          if (q > 0) {
            x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(cx, cy, hole, 0, TAU); x.fill(); x.globalCompositeOperation = "source-over";
            x.strokeStyle = SIGNAL; x.globalAlpha = 1 - q; [0.78, 0.6].forEach(function (k, n) { x.lineWidth = hole * (0.07 - n * 0.04); x.beginPath(); x.arc(cx, cy, hole * k, 0, TAU); x.stroke(); });
          }
          return;
        }
        if (s.up > 0) { // jump above the end of the word and change shape
          var ux = Math.min(W - pad - S * (i === 1 ? 1 : 0.88), o.x + S * (i === 1 ? 0.62 : -0.55)), uy = o.top - S * [0.42, W < 700 ? 0.98 : 0.32, W < 700 ? 0.95 : 0.6][i], m = ease(s.up);
          object(i, mix(px, ux, m), mix(py, uy, m) - Math.sin(Math.PI * s.up) * S * 0.35, r, m, s.act);
        } else ball(px, py, r);
      }

      loader.classList.add("is-on");
      tl = gsap.timeline({ id: "opener", paused: true, onUpdate: draw });
      tl.to(s, { hop: 1, duration: 0.45, ease: "power2.inOut" }, 0);
      var t = 0.42;
      WORDS.forEach(function (w, i) {
        tl.set(s, { i: i, act: 0 }, t).to(s, { x: 1, duration: 0.34, ease: "power3.inOut" }, t);
        t += 0.32;
        if (i === 3) return;
        var hold = [0.85, 1.15, 1.35][i]; // how long each object performs
        tl.to(s, { up: 1, duration: 0.24, ease: "power2.out" }, t).to(s, { act: 1, duration: hold, ease: "none" }, t + 0.14)
          .to(s, { up: 0, duration: 0.2, ease: "power2.in" }, t + hold + 0.15)
          .to(s, { x: 0, duration: 0.22, ease: "power3.inOut" }, t + hold + 0.29);
        t += hold + 0.49;
      });
      t += 0.22;
      tl.to(s, { z: 1, duration: 1.55, ease: "none" }, t)
        .add(function () { loader.classList.add("is-orange"); }, t + 0.78)
        .add(function () { loader.classList.remove("is-orange"); land(); if (window.fieldHome) window.fieldHome.pulse(); }, t + 1.17)
        .add(finish, t + 1.55);
      draw();
      if (skipped) tl.timeScale(5);
      // building the 3D objects blocks for a moment: start the clock after it, not during it
      requestAnimationFrame(function () { requestAnimationFrame(function () { if (!over) tl.play(); }); });
    }

    SKIP.forEach(function (ev) { window.addEventListener(ev, hurry, { passive: true }); });
    window.addEventListener("resize", bail);
    // begin once the map and fonts are in, but never wait longer than 2.5s
    var fonts = document.fonts ? Promise.all(["italic 40px " + SERIF, "600 40px " + SANS, "500 12px \"JetBrains Mono\""].map(function (f) { return document.fonts.load(f); })).catch(function () { }) : null;
    var map = new Promise(function (ok) { window.fieldReady ? ok() : window.addEventListener("field:ready", ok, { once: true }); });
    var three = import("./props.js").then(function (k) { kit = k; }).catch(function () { });
    Promise.all([map, fonts, three]).then(start);
    setTimeout(start, 2500);
  };
})();
