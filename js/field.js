/* Hero dot-map: real Natural Earth coastlines (data/world-land.js) sampled into
   a flat point field. Pointer sends ripples through it; scrolling tilts it into
   terrain. One job only — it sits under the hero copy and never blocks it.
   Reduced motion or no WebGL → a static 2D dot map instead. */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const host = document.querySelector("[data-field]");
const RINGS = window.WORLD_LAND_RINGS;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CITIES = [
  { lat: 19.9975, lon: 73.7898 }, // Nashik
  { lat: 19.077, lon: 72.9986 },  // Navi Mumbai
  { lat: 12.9352, lon: 77.6146 }, // Bengaluru (now)
];
const HOME = CITIES[2];
const MAP_W = 6, MAP_H = 3; // world units for 360° × 180°

function landMask(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.beginPath();
  for (const ring of RINGS) {
    ring.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * w, y = ((90 - lat) / 180) * h;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
  }
  ctx.fillStyle = "#fff";
  ctx.fill("evenodd");
  const d = ctx.getImageData(0, 0, w, h).data;
  return (lat, lon) => {
    const x = Math.min(w - 1, Math.floor(((lon + 180) / 360) * w));
    const y = Math.min(h - 1, Math.floor(((90 - lat) / 180) * h));
    return d[(y * w + x) * 4 + 3] > 128;
  };
}

function samplePoints(step) {
  const isLand = landMask(1440, 720);
  const out = [];
  for (let lat = 80; lat >= -56; lat -= step) {
    for (let lon = -180; lon < 180; lon += step) {
      if (isLand(lat, lon)) out.push(lon, lat);
    }
  }
  return out;
}

const toXY = (lon, lat) => [(lon / 180) * (MAP_W / 2), (lat / 90) * (MAP_H / 2)];

/* ---------- static fallback (reduced motion / no WebGL) ---------- */
function drawPoster() {
  const c = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = host.clientWidth, h = host.clientHeight;
  c.width = w * dpr; c.height = h * dpr;
  const ctx = c.getContext("2d");
  ctx.scale(dpr, dpr);
  const mobile = w < 900;
  const pts = samplePoints(mobile ? 0.8 : 1.2);
  const scale = (mobile ? 3.4 : 1.4) * w / 360; // px per degree
  const cx = w * (mobile ? 0.5 : 0.64) - (HOME.lon + 180) * scale;
  const cy = h * (mobile ? 0.4 : 0.37) - (90 - HOME.lat) * scale;
  for (let i = 0; i < pts.length; i += 2) {
    const x = cx + (pts[i] + 180) * scale, y = cy + (90 - pts[i + 1]) * scale;
    if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
    const d = Math.hypot(pts[i] - HOME.lon, pts[i + 1] - HOME.lat);
    const g = Math.exp(-d / 9) * (0.5 + 0.5 * Math.cos(d * 0.55));
    ctx.fillStyle = g > 0.5 || d < 3 ? "#ff5a1f" : "#edece6";
    ctx.globalAlpha = Math.min(1, 0.16 + g * 0.75);
    ctx.beginPath(); ctx.arc(x, y, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  c.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  host.appendChild(c);
  host.classList.add("is-live");
}

/* ---------- WebGL field ---------- */
// Opener: the same points wrapped onto a globe. uGlobe 1 = globe, 0 = flat map.
const GLOBE = /* glsl */ `
  uniform float uGlobe, uSpin, uRad, uHomeLon;
  uniform vec2 uCenter;
  // map units → point on a unit sphere, turned so Bengaluru faces the viewer at uSpin 0
  vec3 onSphere(vec2 m) {
    float a = (m.x * 1.0471976) - uHomeLon + uSpin, b = m.y * 1.0471976;
    vec3 s = vec3(cos(b) * sin(a), sin(b), cos(b) * cos(a));
    float t = 0.22;
    return vec3(s.x, s.y * cos(t) - s.z * sin(t), s.y * sin(t) + s.z * cos(t));
  }`;
const VERT = GLOBE + /* glsl */ `
  uniform float uWave, uStep;
  uniform float uTime, uHover, uLift, uSize, uPR, uHit, uDim;
  uniform vec2 uMouse, uHome;
  attribute float aRand;
  varying float vGlow, vAlpha, vHome;
  void main() {
    vec3 p = position;
    float d = distance(p.xy, uMouse);
    float ripple = sin(d * 26.0 - uTime * 3.2) * exp(-d * 4.5) * uHover;
    float terrain = sin(p.x * 2.1 + uTime * 0.25) * cos(p.y * 3.3 - uTime * 0.2) + sin(p.x * 5.3 + p.y * 4.1) * 0.35;
    p.z += ripple * 0.09 + terrain * 0.2 * uLift + aRand * 0.05 * uLift;
    vGlow = smoothstep(0.3, 0.0, d) * uHover;
    float h = distance(p.xy, uHome);
    vHome = smoothstep(0.16 + uHit * 0.12, 0.0, h) * (0.35 + 0.35 * sin(uTime * 2.0 - h * 55.0) + uHit * 0.9);
    vAlpha = (0.2 + aRand * 0.26) * uDim + vGlow * 0.6 + vHome * 0.5;
    float size = 1.0 + vGlow * 0.7;
    if (uGlobe > 0.0) {
      // flatten from Bengaluru outwards
      float g = 1.0 - smoothstep(0.0, 1.0, (1.0 - uGlobe) * 1.6 - min(h * 0.2, 0.6));
      vec3 s = onSphere(position.xy);
      vec3 ball = vec3(uCenter + s.xy * uRad, s.z * uRad);
      p = mix(p, ball, g);
      p.z += sin(g * 3.14159) * uRad * 0.35;
      // the globe uses every other row and column; the rest fade in as it unfolds
      vec2 cell = floor(vec2(position.x * 60.0 + 180.0, 80.0 - position.y * 60.0) / uStep + 0.5);
      float keep = (1.0 - step(0.5, mod(cell.x, 2.0))) * (1.0 - step(0.5, mod(cell.y, 2.0)));
      float front = smoothstep(-0.05, 0.45, s.z);
      float lit = mix(0.05, 0.85, front) * (0.55 + 0.45 * smoothstep(-0.9, 0.6, s.y - s.x * 0.6));
      vHome *= mix(1.0, front, g);
      vGlow *= 1.0 - g;
      vAlpha = mix(vAlpha, lit * keep + vHome * 0.5 * keep, g);
      size *= mix(1.0, 0.95, g);
    }
    float ring = smoothstep(0.2, 0.0, abs(h - uWave * 4.2)) * step(0.001, uWave) * (1.0 - uWave);
    vHome += ring; vAlpha += ring * 0.7 * (vAlpha > 0.03 ? 1.0 : 0.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPR * size / -mv.z;
  }`;
const FRAG = /* glsl */ `
  uniform vec3 uBone, uSignal;
  uniform float uClip; uniform vec4 uRect; // opener: only draw inside the selection frame
  varying float vGlow, vAlpha, vHome;
  void main() {
    if (uClip > 0.5 && (any(lessThan(gl_FragCoord.xy, uRect.xy)) || any(greaterThan(gl_FragCoord.xy, uRect.zw)))) discard;
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
    vec3 col = mix(uBone, uSignal, clamp(vGlow * 1.4 + vHome, 0.0, 1.0));
    gl_FragColor = vec4(col, clamp(vAlpha, 0.0, 1.0));
  }`;

function startGL() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 0, 4);
  const group = new THREE.Group();
  scene.add(group);

  // land points: finer grid on phones, where the map is zoomed in
  const small = host.clientWidth < 900;
  const raw = samplePoints(small ? 0.8 : 0.7);
  const n = raw.length / 2;
  const pos = new Float32Array(n * 3), rnd = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y] = toXY(raw[i * 2], raw[i * 2 + 1]);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = 0;
    rnd[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aRand", new THREE.BufferAttribute(rnd, 1));
  const [hx, hy] = toXY(HOME.lon, HOME.lat);
  const uniforms = {
    uTime: { value: 0 }, uHover: { value: 0.4 }, uLift: { value: 0 }, uHit: { value: 0 }, uDim: { value: 1 },
    uSize: { value: 8 }, uPR: { value: 1 },
    uGlobe: { value: 0 }, uSpin: { value: 0 }, uClip: { value: 0 }, uRect: { value: new THREE.Vector4() }, uWave: { value: 0 }, uRad: { value: 0.4 },
    uStep: { value: small ? 0.8 : 0.7 }, uHomeLon: { value: THREE.MathUtils.degToRad(HOME.lon) }, uCenter: { value: new THREE.Vector2() },
    uMouse: { value: new THREE.Vector2(hx, hy) }, uHome: { value: new THREE.Vector2(hx, hy) },
    uBone: { value: new THREE.Color("#edece6") }, uSignal: { value: new THREE.Color("#ff5a1f") },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false });
  const land3 = new THREE.Points(geo, mat);
  land3.frustumCulled = false; // the shader moves points far from their buffer positions
  group.add(land3);

  // journey path: Nashik → Navi Mumbai → Bengaluru, lifted slightly
  const pathPts = [];
  for (let s = 0; s < CITIES.length - 1; s++) {
    const [ax, ay] = toXY(CITIES[s].lon, CITIES[s].lat), [bx, by] = toXY(CITIES[s + 1].lon, CITIES[s + 1].lat);
    for (let t = 0; t <= 1.0001; t += 0.05) pathPts.push(new THREE.Vector3(ax + (bx - ax) * t, ay + (by - ay) * t, Math.sin(Math.PI * t) * 0.06));
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(pathPts);
  const lineMat = new THREE.LineBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.9 });
  group.add(new THREE.Line(lineGeo, lineMat));

  // city markers: two past stops, and Bengaluru pulsing as "now"
  const cityPos = new Float32Array(CITIES.length * 3), cityNow = new Float32Array(CITIES.length);
  CITIES.forEach((c, i) => { const [x, y] = toXY(c.lon, c.lat); cityPos.set([x, y, 0.01], i * 3); cityNow[i] = i === CITIES.length - 1 ? 1 : 0; });
  const cityGeo = new THREE.BufferGeometry();
  cityGeo.setAttribute("position", new THREE.BufferAttribute(cityPos, 3));
  cityGeo.setAttribute("aNow", new THREE.BufferAttribute(cityNow, 1));
  const cityMat = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uSize: uniforms.uSize, uPR: uniforms.uPR, uSignal: uniforms.uSignal },
    vertexShader: `uniform float uTime, uSize, uPR; attribute float aNow; varying float vNow;
      void main(){ vNow = aNow; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPR * (aNow > 0.5 ? 9.0 : 3.2) / -mv.z; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSignal; varying float vNow;
      void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        float core = smoothstep(vNow > 0.5 ? 0.3 : 1.0, vNow > 0.5 ? 0.2 : 0.7, d);
        float ring = vNow * smoothstep(0.08, 0.0, abs(d - fract(uTime * 0.6))) * (1.0 - fract(uTime * 0.6));
        gl_FragColor = vec4(uSignal, max(core, ring)); }`,
    transparent: true, depthWrite: false,
  });
  group.add(new THREE.Points(cityGeo, cityMat));

  // opener state, driven by the timeline in site.js
  let intro = null, routes = null, wires = null;
  if (document.documentElement.classList.contains("has-loader")) {
    const FROM = [[-0.13, 51.51], [55.27, 25.2], [103.82, 1.35], [114.17, 22.32], [28.05, -26.2]], STEPS = 48;
    const v3 = (lo, la) => { const a = lo * Math.PI / 180, b = la * Math.PI / 180; return new THREE.Vector3(Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)); };
    const end = v3(HOME.lon, HOME.lat), rp = [], rt = [];
    for (const [lo, la] of FROM) {
      const s = v3(lo, la), w = s.angleTo(end);
      const at = (t) => {
        const q = s.clone().multiplyScalar(Math.sin((1 - t) * w) / Math.sin(w)).addScaledVector(end, Math.sin(t * w) / Math.sin(w));
        const [x, y] = toXY(Math.atan2(q.y, q.x) * 180 / Math.PI, Math.asin(Math.min(1, q.z)) * 180 / Math.PI);
        rp.push(x, y, 1 + Math.sin(Math.PI * t) * w * 0.22); rt.push(t);
      };
      for (let k = 0; k < STEPS; k++) { at(k / STEPS); at((k + 1) / STEPS); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rp), 3));
    g.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(rt), 1));
    const { uGlobe, uSpin, uRad, uHomeLon, uCenter } = uniforms;
    const uSignal = { value: new THREE.Color("#ff5a1f").convertLinearToSRGB() }; // same orange as the page
    const m = new THREE.ShaderMaterial({
      uniforms: { uGlobe, uSpin, uRad, uHomeLon, uCenter, uSignal, uHead: { value: 0 } },
      vertexShader: GLOBE + `attribute float aT; varying float vT, vZ;
        void main() { vT = aT; vec3 s = onSphere(position.xy) * position.z; vZ = s.z;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(vec3(uCenter, 0.0) + s * uRad, 1.0); }`,
      fragmentShader: `uniform float uHead, uGlobe; uniform vec3 uSignal; varying float vT, vZ;
        void main() { if (vT > uHead) discard;
          float a = (0.4 + 0.6 * smoothstep(uHead - 0.35, uHead, vT)) * smoothstep(-0.05, 0.15, vZ) * smoothstep(0.75, 1.0, uGlobe);
          gl_FragColor = vec4(uSignal, a); }`,
      transparent: true, depthWrite: false,
    });
    routes = new THREE.LineSegments(g, m); routes.frustumCulled = false;
    group.add(routes);

    // wireframe globe: a line every 15 degrees, cut away where the frame has passed
    const wp = [], wt = [];
    const seg = (a, b, c, d) => { wp.push(...toXY(a, b), 0, ...toXY(c, d), 0); wt.push((a + 180) / 360, (c + 180) / 360); };
    for (let lo = -180; lo < 180; lo += 15) for (let la = -90; la < 90; la += 3) seg(lo, la, lo, la + 3);
    for (let la = -75; la <= 75; la += 15) for (let lo = -180; lo < 180; lo += 3) seg(lo, la, lo + 3, la);
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(wp), 3));
    wg.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(wt), 1));
    const wm = new THREE.ShaderMaterial({
      uniforms: { uGlobe, uSpin, uRad, uHomeLon, uCenter, uSignal, uRect: uniforms.uRect, uHead: { value: 0 } },
      vertexShader: GLOBE + `attribute float aT; varying float vT, vZ;
        void main() { vT = aT; vec3 s = onSphere(position.xy); vZ = s.z;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(vec3(uCenter, 0.0) + s * uRad, 1.0); }`,
      fragmentShader: `uniform float uHead; uniform vec3 uSignal; uniform vec4 uRect; varying float vT, vZ;
        void main() {
          if (vT > uHead || (all(greaterThan(gl_FragCoord.xy, uRect.xy)) && all(lessThan(gl_FragCoord.xy, uRect.zw)))) discard;
          gl_FragColor = vec4(uSignal, mix(0.1, 0.75, smoothstep(-0.05, 0.3, vZ))); }`,
      transparent: true, depthWrite: false,
    });
    wires = new THREE.LineSegments(wg, wm); wires.frustumCulled = false;
    group.add(wires);
    intro = {
      wire: 0, rect: { x: 0, y: 0, w: 0, h: 0 }, spin: -3.2, route: 0, wave: 0, globe: 1,
      // where the globe sits on screen, in CSS pixels
      box() {
        const h = host.clientHeight, px = h / (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
        const r = uniforms.uRad.value * px * 1.1, b = group.userData.base, c = uniforms.uCenter.value;
        return { x: host.clientWidth / 2 + (b.x + c.x) * px - r, y: h / 2 - (b.y + c.y) * px - r, w: r * 2, h: r * 2 };
      },
      hit() { uniforms.uHit.value = 1; },
      done() {
        intro = null; uniforms.uGlobe.value = 0; uniforms.uWave.value = 0; uniforms.uClip.value = 0;
        if (routes) { group.remove(routes); g.dispose(); m.dispose(); routes = null; group.remove(wires); wg.dispose(); wm.dispose(); wires = null; }
        extras(true);
      },
    };
  }
  // the journey line and city markers belong to the flat map only
  function extras(show) { group.children.forEach((c) => { if (c !== land3 && c !== routes && c !== wires) c.visible = show && !c.userData.idle; }); }

  // pointer → plane coords in the group's local space
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3(), inv = new THREE.Matrix4();
  const target = { x: hx, y: hy, hover: 0.4 };
  let pointerDirty = false, lastEvt = null;
  function onMove(e) { lastEvt = e; pointerDirty = true; target.hover = 1; }
  function onLeave() { target.x = hx; target.y = hy; target.hover = 0.4; }
  const hero = host.closest(".hero") || host;
  hero.addEventListener("pointermove", onMove, { passive: true });
  hero.addEventListener("pointerdown", onMove, { passive: true });
  hero.addEventListener("pointerleave", onLeave);
  window.addEventListener("blur", onLeave);

  function resolvePointer() {
    if (!pointerDirty || !lastEvt) return;
    pointerDirty = false;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((lastEvt.clientX - r.left) / r.width) * 2 - 1, -((lastEvt.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    inv.copy(group.matrixWorld).invert();
    ray.ray.applyMatrix4(inv);
    if (ray.ray.intersectPlane(plane, hit)) { target.x = hit.x; target.y = hit.y; }
  }

  // layout: put Bengaluru right-of-centre on desktop, centred-high on phones
  let mobile = false;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    mobile = w < 900;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    uniforms.uPR.value = renderer.getPixelRatio();
    camera.aspect = w / h;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (mobile) {
      // Phones: fit India into the empty band between the top bar and the copy,
      // leaving a reserved slot for one payment card just above the copy.
      const content = hero.querySelector(".hero__content");
      const ct = content ? content.offsetTop : h * 0.55;
      const top = 96, bottom = ct - 64;
      dock = { top: ct - 58, ok: bottom - top > 150 };
      const free = Math.max(120, bottom - top);
      const want = (0.5 * h) / (free * 0.9); // ~0.5 world units of India fill the band
      camera.position.z = Math.min(2.2, Math.max(1.1, want / (2 * tanH)));
      const visH = 2 * camera.position.z * tanH;
      const frac = (top + free / 2) / h;
      group.userData.base = { x: 0.02 * visH * camera.aspect - hx, y: (0.5 - frac) * visH - hy + 0.04 };
      uniforms.uDim.value = 0.7;
    } else {
      camera.position.z = 2.2;
      const visH = 2 * camera.position.z * tanH, visW = visH * camera.aspect;
      group.userData.base = { x: 0.16 * visW - hx, y: 0.06 * visH - hy };
      uniforms.uDim.value = 1;
    }
    uniforms.uSize.value = (mobile ? 2.2 : 2.6) * camera.position.z;
    const viewH = 2 * camera.position.z * tanH, viewW = viewH * camera.aspect;
    // the opener's globe sits where the map will be, clear of the top bar
    const room = mobile ? (dock.top - 96) / h : 0.62;
    uniforms.uRad.value = Math.min(viewH * room * 0.42, viewW * 0.36);
    uniforms.uCenter.value.set(hx, hy + (mobile ? -0.04 : viewH * 0.04));
    camera.updateProjectionMatrix();
  }
  let dock = { top: 0, ok: false };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);
  resize();

  // scroll progress (tilt into terrain)
  let prog = 0, progT = 0;
  let st = null;
  if (window.ScrollTrigger) {
    st = window.ScrollTrigger.create({ trigger: hero, start: "top top", end: "bottom top", onUpdate: (s) => { progT = s.progress; } });
  }

  // ---------- simulated cross-border payments landing in Bengaluru ----------
  // Illustrative only: amounts and cities are examples, not real transactions.
  const PAYMENTS = [
    { lat: 51.51, lon: -0.13, amt: "£80.00", cur: "GBP", m: "visa" },
    { lat: 25.2, lon: 55.27, amt: "AED 450.00", cur: "AED", m: "apple-pay" },
    { lat: 1.35, lon: 103.82, amt: "S$96.00", cur: "SGD", m: "google-pay" },
    { lat: 40.71, lon: -74.0, amt: "$249.00", cur: "USD", m: "apple-pay" },
    { lat: 50.11, lon: 8.68, amt: "€120.00", cur: "EUR", m: "mastercard" },
    { lat: 22.32, lon: 114.17, amt: "HK$680.00", cur: "HKD", m: "visa" },
    { lat: 37.77, lon: -122.42, amt: "$59.00", cur: "USD", m: "google-pay" },
    { lat: -33.87, lon: 151.21, amt: "A$150.00", cur: "AUD", m: "mastercard" },
  ];
  const METHOD = { "apple-pay": "Apple Pay", "google-pay": "Google Pay", visa: "Visa", mastercard: "Mastercard" };
  const FLY = 2.4, GAP = 1.8, SEG = 110;
  const home3 = new THREE.Vector3(hx, hy, 0.01);
  const bez = (a, c, b, t, out) => out.set(
    (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
    (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
    (1 - t) * (1 - t) * a.z + 2 * (1 - t) * t * c.z + t * t * b.z);
  // arcs are drawn as a trail of dots, matching the map
  const ARC_VERT = `uniform float uHead, uSize, uPR; attribute float aT; varying float vA;
    void main(){ float on = step(aT, uHead);
      float tail = smoothstep(uHead - 0.4, uHead, aT) * on;
      vA = tail + on * 0.12 * step(uHead, 1.05);
      vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * uPR * (0.7 + tail * 0.9) / -mv.z; }`;
  const ARC_FRAG = `uniform vec3 uSignal; varying float vA;
    void main(){ if (vA < 0.01 || length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vec4(uSignal, vA); }`;
  const arcs = PAYMENTS.map((p) => {
    const [ox, oy] = toXY(p.lon, p.lat);
    const a = new THREE.Vector3(ox, oy, 0.01);
    const dist = a.distanceTo(home3);
    // bow each arc sideways (always toward the north), plus a little lift toward the camera
    const dx = hx - ox, dy = hy - oy, len = Math.hypot(dx, dy) || 1;
    let px = -dy / len, py = dx / len; if (py < 0) { px = -px; py = -py; }
    const bow = Math.min(0.9, dist * 0.28);
    const c = new THREE.Vector3((ox + hx) / 2 + px * bow, (oy + hy) / 2 + py * bow, Math.min(0.25, dist * 0.08));
    const pts = new Float32Array((SEG + 1) * 3), ts = new Float32Array(SEG + 1), v = new THREE.Vector3();
    for (let i = 0; i <= SEG; i++) { bez(a, c, home3, i / SEG, v); pts.set([v.x, v.y, v.z], i * 3); ts[i] = i / SEG; }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    g.setAttribute("aT", new THREE.BufferAttribute(ts, 1));
    const mt = new THREE.ShaderMaterial({ vertexShader: ARC_VERT, fragmentShader: ARC_FRAG, transparent: true, depthWrite: false,
      uniforms: { uHead: { value: -1 }, uSignal: uniforms.uSignal, uSize: uniforms.uSize, uPR: uniforms.uPR } });
    const line = new THREE.Points(g, mt); line.visible = false; line.userData.idle = true; line.frustumCulled = false; group.add(line);
    return { p, a, c, g, mt, line, start: 0, live: false, landed: false, chip: null };
  });
  // the travelling "packet" at the head of each arc
  const headPos = new Float32Array(arcs.length * 3), headOn = new Float32Array(arcs.length);
  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute("position", new THREE.BufferAttribute(headPos, 3));
  headGeo.setAttribute("aOn", new THREE.BufferAttribute(headOn, 1));
  const headMat = new THREE.ShaderMaterial({
    uniforms: { uSize: uniforms.uSize, uPR: uniforms.uPR, uSignal: uniforms.uSignal },
    vertexShader: `uniform float uSize, uPR; attribute float aOn; varying float vOn;
      void main(){ vOn = aOn; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * uPR * 3.4 * aOn / -mv.z; }`,
    fragmentShader: `uniform vec3 uSignal; varying float vOn; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vOn < 0.01) discard;
      gl_FragColor = vec4(mix(vec3(1.0), uSignal, smoothstep(0.0, 0.5, d)), smoothstep(1.0, 0.3, d)); }`,
    transparent: true, depthWrite: false,
  });
  const headPts = new THREE.Points(headGeo, headMat); headPts.frustumCulled = false; group.add(headPts);

  const layer = document.createElement("div");
  layer.className = "pay-layer";
  host.appendChild(layer);
  let payClock = 0, nextAt = 0.8, payIdx = 0, lastDock = null;
  const proj = new THREE.Vector3();

  function placeChip(chip, arc) {
    const w = host.clientWidth, h = host.clientHeight;
    if (mobile) {
      chip.style.left = "var(--pad)";
      chip.style.top = dock.top + "px";
      if (lastDock && lastDock !== chip && lastDock.isConnected) {
        const old = lastDock; old.classList.add("is-out"); setTimeout(() => old.remove(), 300);
        chip.style.transitionDelay = "0.22s";
      }
      lastDock = chip;
      return;
    }
    proj.copy(arc.a).applyMatrix4(group.matrixWorld).project(camera);
    let x = (proj.x + 1) / 2 * w, y = (1 - proj.y) / 2 * h;
    const half = chip.offsetWidth / 2 + 20;
    x = Math.max(half, Math.min(w - half, x));
    y = Math.max(200, Math.min(h * 0.5, y));
    chip.style.left = x + "px"; chip.style.top = y + "px";
  }

  function launch(arc) {
    arc.start = payClock; arc.live = true; arc.landed = false; arc.line.visible = true;
    if (mobile && !dock.ok) { arc.chip = null; return; }
    const chip = document.createElement("div");
    // set before insertion, or the first layout read makes it slide in from the desktop position
    chip.className = mobile ? "pay-chip pay-chip--dock" : "pay-chip";
    chip.innerHTML = '<img src="https://api.iconify.design/logos/' + arc.p.m + '.svg" alt="" width="40" height="18">' +
      '<span class="pay-amt">' + arc.p.amt + '</span><span class="pay-cur">' + arc.p.cur + ' → INR</span><span class="pay-st">' + METHOD[arc.p.m] + '</span>';
    layer.appendChild(chip);
    placeChip(chip, arc);
    requestAnimationFrame(() => chip.classList.add("is-on"));
    arc.chip = chip;
  }

  function land(arc) {
    arc.landed = true;
    uniforms.uHit.value = 1;
    const chip = arc.chip; if (!chip) return;
    chip.classList.add("is-done");
    chip.querySelector(".pay-st").textContent = "✓ Paid";
    setTimeout(() => chip.classList.remove("is-on"), 1300);
    setTimeout(() => chip.remove(), 1900);
    arc.chip = null;
  }

  function stepPayments(dt) {
    payClock += dt;
    uniforms.uHit.value *= Math.exp(-dt * 2.2);
    if (payClock >= nextAt && prog < 0.35) {
      const arc = arcs[payIdx++ % arcs.length];
      if (!arc.live) launch(arc);
      nextAt = payClock + GAP;
    }
    arcs.forEach((arc, i) => {
      if (!arc.live) { headOn[i] = 0; return; }
      const t = (payClock - arc.start) / FLY;
      const e = t < 1 ? 1 - Math.pow(1 - t, 2.2) : t; // ease-out flight
      arc.mt.uniforms.uHead.value = e;
      if (t < 1) { bez(arc.a, arc.c, home3, e, proj); headPos.set([proj.x, proj.y, proj.z], i * 3); headOn[i] = 1; }
      else headOn[i] = 0;
      if (t >= 1 && !arc.landed) land(arc);
      if (t >= 1.4) { arc.live = false; arc.line.visible = false; arc.mt.uniforms.uHead.value = -1; }
    });
    headGeo.attributes.position.needsUpdate = true;
    headGeo.attributes.aOn.needsUpdate = true;
    layer.style.opacity = String(Math.max(0, 1 - prog * 4));
  }

  // run only while visible
  let visible = true, raf = 0, last = performance.now();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); }, { threshold: 0 });
  io.observe(host);
  const onVis = () => schedule();
  document.addEventListener("visibilitychange", onVis);
  function schedule() {
    if (visible && !document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    uniforms.uTime.value += dt;
    resolvePointer();
    const k = 1 - Math.pow(0.001, dt);
    const m = uniforms.uMouse.value;
    m.x += (target.x - m.x) * k * 1.4; m.y += (target.y - m.y) * k * 1.4;
    uniforms.uHover.value += (target.hover - uniforms.uHover.value) * k;
    prog += (progT - prog) * k;
    uniforms.uLift.value = prog;
    const b = group.userData.base || { x: 0, y: 0 };
    group.rotation.x = -prog * 0.95;
    group.position.set(b.x, b.y + prog * (mobile ? 0.15 : 0.35), -prog * 0.6);
    group.updateMatrixWorld();
    if (intro) {
      uniforms.uGlobe.value = Math.max(0.0001, intro.globe); uniforms.uSpin.value = intro.spin;
      uniforms.uWave.value = intro.wave;
      const r = intro.rect, pr = uniforms.uPR.value, H = host.clientHeight;
      uniforms.uClip.value = r ? 1 : 0;
      if (r) uniforms.uRect.value.set(r.x * pr, (H - r.y - r.h) * pr, (r.x + r.w) * pr, (H - r.y) * pr);
      wires.material.uniforms.uHead.value = intro.wire;
      wires.visible = !!r;
      routes.material.uniforms.uHead.value = intro.route;
      uniforms.uHit.value *= Math.exp(-dt * 1.6);
    } else stepPayments(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  // context loss → static poster
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault(); dispose(); drawPoster();
  }, { once: true });

  function dispose() {
    cancelAnimationFrame(raf); raf = 0;
    ro.disconnect(); io.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    hero.removeEventListener("pointermove", onMove);
    hero.removeEventListener("pointerdown", onMove);
    hero.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("blur", onLeave);
    if (st) st.kill();
    geo.dispose(); mat.dispose(); lineGeo.dispose(); lineMat.dispose(); cityGeo.dispose(); cityMat.dispose();
    arcs.forEach((a) => { a.g.dispose(); a.mt.dispose(); });
    headGeo.dispose(); headMat.dispose();
    layer.remove();
    renderer.dispose();
    renderer.domElement.remove();
    host.classList.remove("is-live");
  }
  window.addEventListener("pagehide", dispose, { once: true });

  host.classList.add("is-live");
  if (intro) { extras(false); window.fieldIntro = intro; }
  schedule();
}

if (host && RINGS && RINGS.length) {
  let ok = false;
  if (!reduce) {
    try {
      const t = document.createElement("canvas");
      ok = !!(t.getContext("webgl2") || t.getContext("webgl"));
    } catch (e) { ok = false; }
  }
  try { ok ? startGL() : drawPoster(); } catch (e) { console.warn("[field] falling back to static map", e); drawPoster(); }
}
window.dispatchEvent(new Event("field:ready"));
