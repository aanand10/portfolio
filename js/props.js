/* The opener's 3D objects: ball, bank card, pop-up map, switch. opener.js imports this only
   when the opener plays, and draws the result onto its own canvas. The card number is dots only. */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const SERIF = '"Instrument Serif", serif', SANS = '"Inter Tight", sans-serif', MONO = '"JetBrains Mono", monospace';
const VIEW = 3; // world units across the square canvas
const clamp = (v) => Math.min(1, Math.max(0, v)), part = (v, a, b) => clamp((v - a) / (b - a));
const ease = (v) => v * v * (3 - 2 * v), mix = (a, b, t) => a + (b - a) * t;
const back = (v) => 1 + 2.2 * Math.pow(v - 1, 3) + 1.2 * Math.pow(v - 1, 2);

function canvas(w, h, fn) { const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h); return c; }
function capsule(w, h, r = h / 2) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  // no zero-length edges: they leave a seam in the bevel when the ends are full half circles
  const flat = y - r < 1e-6;
  s.moveTo(0, -y); s.lineTo(x - r, -y); // starts mid-edge, so the outline never closes on a doubled corner
  if (flat) { s.absarc(x - r, 0, r, -Math.PI / 2, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, 0, r, Math.PI / 2, Math.PI * 1.5); return s; }
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

/* ---------- card artwork: colour, metal/roughness and relief share one layout ---------- */
const CW = 1536, CH = 968;
function landDots(g, w, h, step) {
  const m = canvas(720, 360, (x) => {
    x.beginPath();
    for (const r of window.WORLD_LAND_RINGS || []) { r.forEach((p, i) => x[i ? "lineTo" : "moveTo"]((p[0] + 180) * 2, (90 - p[1]) * 2)); x.closePath(); }
    x.fill("evenodd");
  }).getContext("2d").getImageData(0, 0, 720, 360).data;
  g.beginPath();
  for (let y = 0; y < h * 0.84; y += step) for (let x = 0; x < w; x += step) {
    if (m[(Math.floor(y / h * 360) * 720 + Math.floor(x / w * 720)) * 4 + 3] > 128) { g.moveTo(x + step * 0.27, y); g.arc(x, y, step * 0.27, 0, 7); }
  }
  g.fill();
}
const CHIP = { x: 130, y: 330, w: 210, h: 162 };
function chipLines(g) {
  const { x, y, w, h } = CHIP;
  g.beginPath(); g.roundRect(x + w * 0.33, y + h * 0.26, w * 0.34, h * 0.48, 16);
  for (const t of [0.33, 0.67]) { g.moveTo(x, y + h * t); g.lineTo(x + w * 0.33, y + h * t); g.moveTo(x + w * 0.67, y + h * t); g.lineTo(x + w, y + h * t); }
  g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h * 0.26); g.moveTo(x + w / 2, y + h * 0.74); g.lineTo(x + w / 2, y + h); g.stroke();
}
function number(g) {
  for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(148 + k * 262 + i * 50, 640, 14, 0, 7); g.fill(); }
  g.font = "500 78px " + MONO; g.textBaseline = "middle"; g.fillText("2026", 920, 643);
}
function lettering(g) {
  g.textBaseline = "alphabetic"; g.font = "500 44px " + MONO; g.fillText("ANAND SURYAWANSHI", 130, 846);
}
const front = () => canvas(CW, CH, (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, "#ff7434"); bg.addColorStop(0.5, "#ff5a1f"); bg.addColorStop(1, "#e2430c");
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(255,225,205,.17)"; g.lineWidth = 2; // engraved wave lines
  for (let k = 0; k < 34; k++) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.62 + k * 15 - 70 * Math.sin(x / 260 + k * 0.09) - k * k * 0.12); g.stroke(); }
  g.save(); g.translate(190, 40); g.fillStyle = "rgba(90,20,0,.3)"; landDots(g, 1500, 750, 15); g.restore();
  g.fillStyle = "#170904"; g.textAlign = "right"; g.textBaseline = "alphabetic"; g.font = "italic 400 250px " + SERIF; g.fillText("as.", w - 105, 232); g.textAlign = "left";
  g.font = "600 42px " + SANS; g.fillText("International", 130, 150);
  const c = g.createLinearGradient(CHIP.x, CHIP.y, CHIP.x + CHIP.w, CHIP.y + CHIP.h); c.addColorStop(0, "#f7e3ae"); c.addColorStop(0.5, "#d3a955"); c.addColorStop(1, "#f0d592");
  g.fillStyle = c; g.beginPath(); g.roundRect(CHIP.x, CHIP.y, CHIP.w, CHIP.h, 30); g.fill(); g.strokeStyle = "#6d4c17"; g.lineWidth = 5; g.stroke(); chipLines(g);
  g.strokeStyle = "#170904"; g.lineWidth = 11; g.lineCap = "round"; // contactless
  for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(372, 411, 28 + k * 25, -0.62, 0.62); g.stroke(); }
  g.fillStyle = "#fff1e6"; number(g); lettering(g);
  g.font = "500 24px " + MONO; g.fillText("VALID", 960, 822); g.fillText("THRU", 960, 850); g.font = "500 44px " + MONO; g.fillText("12/30", 1052, 846);
});
const surface = () => canvas(CW, CH, (g, w, h) => { // green = roughness, blue = metal
  g.fillStyle = "rgb(0,92,0)"; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgb(0,80,150)"; g.beginPath(); g.roundRect(CHIP.x, CHIP.y, CHIP.w, CHIP.h, 30); g.fill();
  g.fillStyle = "rgb(0,80,110)"; number(g); lettering(g);
});
const relief = () => canvas(CW, CH, (g, w, h) => {
  g.fillStyle = "#777"; g.fillRect(0, 0, w, h); g.fillStyle = "#aaa"; g.beginPath(); g.roundRect(CHIP.x, CHIP.y, CHIP.w, CHIP.h, 30); g.fill();
  g.strokeStyle = "#222"; g.lineWidth = 7; chipLines(g); g.filter = "blur(2px)"; g.fillStyle = "#fff"; number(g); lettering(g);
});
const rear = () => canvas(CW, CH, (g, w, h) => {
  g.fillStyle = "#f2490f"; g.fillRect(0, 0, w, h); g.fillStyle = "#15110f"; g.fillRect(0, 95, w, 205);
  g.fillStyle = "#f4efe6"; g.fillRect(110, 390, 930, 130); g.strokeStyle = "#d9cdb8"; g.lineWidth = 3;
  for (let k = 0; k < 13; k++) { g.beginPath(); g.moveTo(110, 400 + k * 10); g.lineTo(1040, 400 + k * 10); g.stroke(); }
  g.fillStyle = "#1a2a6b"; g.font = "italic 400 104px " + SERIF; g.fillText("Anand S.", 150, 488);
  g.fillStyle = "#fff"; g.fillRect(1060, 400, 170, 110); g.fillStyle = "#170904"; g.font = "500 56px " + MONO; g.fillText("•••", 1092, 474);
  g.font = "500 27px " + MONO; ["AUTHORISED SIGNATURE", "NOT A REAL CARD. MADE FOR AN INTRO ANIMATION.", "BENGALURU, INDIA"].forEach((t, i) => g.fillText(t, 110, [370, 640, 684][i]));
  g.font = "italic 400 180px " + SERIF; g.fillText("as.", 1230, 870);
});

/* ---------- street map: a drawn, simplified Bengaluru ---------- */
const MW = 1280, MH = 860;
const ROUTE = [[-20, 830], [380, 640], [640, 430], [1300, 560]]; // the main road
const along = (t) => [0, 1].map((k) => (1 - t) ** 3 * ROUTE[0][k] + 3 * (1 - t) ** 2 * t * ROUTE[1][k] + 3 * (1 - t) * t * t * ROUTE[2][k] + t ** 3 * ROUTE[3][k]);
const streets = () => canvas(MW, MH, (g, w, h) => {
  g.fillStyle = "#efe8d8"; g.fillRect(0, 0, w, h);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.save(); g.translate(w / 2, h / 2); g.rotate(-0.16); g.translate(-w * 0.7, -h * 0.75); // city blocks
  for (let x = 0; x < w * 1.4;) { const bw = 46 + rnd() * 74; for (let y = 0; y < h * 1.5;) { const bh = 34 + rnd() * 62; g.fillStyle = ["#e2d8c3", "#e7dfcd", "#dbd0b9"][Math.floor(rnd() * 3)]; g.fillRect(x, y, bw - 9, bh - 9); y += bh; } x += bw; }
  g.restore();
  g.fillStyle = "#a9c98d"; g.beginPath(); g.moveTo(250, 250); g.lineTo(480, 200); g.lineTo(530, 380); g.lineTo(330, 440); g.fill(); g.beginPath(); g.ellipse(980, 660, 130, 80, 0.3, 0, 7); g.fill();
  g.fillStyle = "#8fc1da"; g.beginPath(); g.ellipse(900, 210, 110, 62, -0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(230, 700, 90, 44, 0.4, 0, 7); g.fill();
  const road = (pts, wd, col) => { for (const [lw, c] of [[wd + 8, "#b9a888"], [wd, col]]) { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = g.lineCap = "round"; g.beginPath(); g.moveTo(pts[0], pts[1]); g.bezierCurveTo(...pts.slice(2)); g.stroke(); } };
  road([-20, 520, 300, 470, 520, 560, 1300, 330], 20, "#fffdf7"); road([420, -20, 500, 300, 600, 420, 560, 900], 20, "#fffdf7"); road([-20, 130, 400, 60, 700, 180, 1300, 60], 15, "#fffdf7"); road([780, -20, 730, 300, 840, 560, 1120, 900], 15, "#fffdf7");
  road([-20, 830, 380, 640, 640, 430, 1300, 560], 28, "#ffc163");
  g.fillStyle = "#3c372e"; g.textAlign = "center"; g.font = "600 74px " + SANS; g.fillText("Bengaluru", 640, 640);
  g.font = "italic 400 38px " + SERIF; g.fillStyle = "#44662f"; g.fillText("Cubbon Park", 396, 330); g.fillStyle = "#2b6480"; g.fillText("Ulsoor Lake", 900, 222);
  g.strokeStyle = "rgba(60,55,46,.2)"; g.lineWidth = 2; for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(k * 160, 0); g.lineTo(k * 160, h); g.stroke(); }
  g.strokeStyle = "#efe8d8"; g.lineWidth = 46; g.strokeRect(0, 0, w, h);
});

export function createProps(px) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(px, px, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  camera.position.z = VIEW / 2 / Math.tan(THREE.MathUtils.degToRad(12));

  // a small photo studio to reflect: dark room, softboxes, warm floor
  const studio = new THREE.Scene(); studio.background = new THREE.Color(0x2b2825);
  const lamp = (w, h, x, y, z, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * 0.96), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  lamp(5, 2.2, -2, 5, 3, 7); lamp(1.2, 6, 6, 1, 2, 5); lamp(1, 5, -6, 0, 1, 3); lamp(6, 3, 0, -5, 2, 0.8); lamp(3, 0.5, 1, 2.6, 6, 5);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(studio, 0.03).texture; pm.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(-2, 4, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0008;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 12 }); scene.add(key);

  const tex = (c, color) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const gloss = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.75, ...o });
  const mesh = (g, m, cast = true, get = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = get; return o; };
  const orange = gloss({ color: "#ff5a1f", roughness: 0.4, emissive: "#ff4a10", emissiveIntensity: 0.22 });

  const ball = mesh(new THREE.SphereGeometry(1, 64, 48), orange, false, false);

  /* card, ISO proportions */
  const card = new THREE.Group(), W = 1.62, H = W / 1.586;
  {
    const body = new THREE.ExtrudeGeometry(capsule(W - 0.016, H - 0.016, 0.075), { depth: 0.016, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 4, curveSegments: 20 }); body.translate(0, 0, -0.008);
    card.add(mesh(body, gloss({ color: "#d23c08" }), true, false));
    const face = () => { const g = new THREE.ShapeGeometry(capsule(W - 0.012, H - 0.012, 0.077), 20), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5); return g; };
    const f = mesh(face(), gloss({ map: tex(front(), true), metalnessMap: tex(surface()), roughnessMap: tex(surface()), metalness: 1, roughness: 1, bumpMap: tex(relief()), bumpScale: 2.2, clearcoat: 0.45, envMapIntensity: 0.95, emissive: "#ff4a10", emissiveIntensity: 0.07 }), false, false); f.position.z = 0.0172;
    const b = mesh(face(), gloss({ map: tex(rear(), true) }), false, false); b.rotation.y = Math.PI; b.position.z = -0.0172;
    card.add(f, b);
  }

  /* paper map with a pop-up city */
  const FLAT = 0.1, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Z = new THREE.Vector3();
  let houses, trees, route; const plan = [], grove = [];
  const map = new THREE.Group(), PANELS = 4, PW = 0.5, PD = 1.34;
  const paperGeo = new THREE.PlaneGeometry(1, 1, PANELS, 1).toNonIndexed();
  const paper = mesh(paperGeo, new THREE.MeshStandardMaterial({ map: tex(streets(), true), roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.55 }));
  const cols = Array.from(paperGeo.attributes.position.array).filter((_, i) => i % 3 === 0).map((v) => Math.round((v + 0.5) * PANELS));
  function fold(a) { // a: how steep each panel stands, in radians
    const p = paperGeo.attributes.position; cols.forEach((c, i) => p.setXYZ(i, (c - PANELS / 2) * PW * Math.cos(a), p.getY(i) > 0 ? PD / 2 : -PD / 2, c % 2 ? PW * Math.sin(a) : 0));
    p.needsUpdate = true; paperGeo.computeVertexNormals();
  }
  {
    map.add(paper);
    buildCity();
  }

  /* what pops up out of the paper: buildings, trees, the route */
  function height(px, a) { const c = px / MW * PANELS, f = c - Math.floor(c); return PW * Math.sin(a) * (Math.floor(c) % 2 ? 1 - f : f); }
  function place(px, py, a) { return [(px / MW - 0.5) * PANELS * PW * Math.cos(a), (0.5 - py / MH) * PD, height(px, a)]; }
  function buildCity() {
    const g = paper.material.map.image.getContext("2d"), data = g.getImageData(0, 0, MW, MH).data, end = along(0.6); // tallest around here
    const at = (x, y) => { const i = (Math.round(y) * MW + Math.round(x)) * 4; return [data[i], data[i + 1], data[i + 2]]; };
    // land is beige; anything whiter, greener or bluer is a road, park or lake
    const land = (x, y) => { const [r, gr, b] = at(x, y); return r > 210 && r < 233 && r - b > 18 && r - b < 38 && gr < r; };
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let tries = 0; tries < 5000 && plan.length < 95; tries++) {
      const w = 34 + rnd() * 36, d = 30 + rnd() * 34, x = 70 + rnd() * (MW - 140), y = 70 + rnd() * (MH - 140), far = Math.hypot(x - end[0], (y - end[1]) * 1.1);
      if (Math.abs(x - 640) < 225 && y > 550 && y < 720) continue; // keep the name clear
      if (![[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].every(([i, j]) => land(x + i * w * 0.46, y + j * d * 0.46))) continue;
      if (plan.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 6 && Math.abs(p.y - y) < (p.d + d) / 2 + 6)) continue;
      const tall = Math.exp(-Math.pow(far / 330, 2));
      plan.push({ x, y, w, d, far, h: (0.06 + rnd() * 0.1 + tall * rnd() * 0.42) * (y > 700 && Math.abs(x - 640) < 320 ? 0.2 : y > end[1] ? 0.55 : 1) });
    }
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0, 0.5);
    const windows = tex(canvas(64, 64, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 64, 64); c.fillStyle = "#a3a6ad"; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.fillRect(6 + i * 15, 6 + j * 15, 7, 8); }), true);
    const wall = new THREE.MeshStandardMaterial({ map: windows, roughness: 0.55, envMapIntensity: 1.7 }), roof = new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.6 });
    houses = new THREE.InstancedMesh(box, [wall, wall, wall, wall, roof, roof], plan.length);
    plan.forEach((p, i) => houses.setColorAt(i, new THREE.Color(i % 9 === 4 ? "#ff6a30" : ["#e6dfd2", "#cfc8bb", "#dcd2c0", "#bfc3c6"][i % 4])));
    for (let i = 0; i < 400 && grove.length < 26; i++) { const x = 250 + rnd() * 860, y = 190 + rnd() * 560, [r, gr] = at(x, y); if (gr > r + 20 && gr > 190 && Math.hypot(x - 396, y - 320) > 26) grove.push({ x, y, far: Math.hypot(x - end[0], y - end[1]), s: 0.026 + rnd() * 0.018 }); }
    const crown = new THREE.IcosahedronGeometry(1, 2); crown.translate(0, 0, 1.1);
    trees = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: "#5f9447", roughness: 0.85, envMapIntensity: 0.5 }), grove.length);
    [houses, trees].forEach((o) => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; });
    const pts = []; for (let k = 0; k <= 60; k++) pts.push(new THREE.Vector3(...place(...along(mix(0.03, 0.97, k / 60)), FLAT)).add(new THREE.Vector3(0, 0, 0.016)));
    route = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.017, 10), new THREE.MeshStandardMaterial({ color: "#ff4a0a", emissive: "#ff4a0a", emissiveIntensity: 0.6, roughness: 0.4 }), false, false);
    map.add(houses, trees, route);
  }
  function city(act, a) {
    const grow = (far) => { const t = part(act, 0.24 + far / 900 * 0.2, 0.52 + far / 900 * 0.2); return t ? back(t) : 0; };
    plan.forEach((p, i) => { const g = Math.max(0.0001, grow(p.far)); houses.setMatrixAt(i, M4.compose(V.set(...place(p.x, p.y, a)), Q, Z.set(p.w / MW * PANELS * PW, p.d / MH * PD, p.h * g))); });
    grove.forEach((p, i) => { const g = Math.max(0.0001, grow(p.far)) * p.s; V.set(...place(p.x, p.y, a)); trees.setMatrixAt(i, M4.compose(V, Q, Z.set(g, g, g))); });
    houses.instanceMatrix.needsUpdate = trees.instanceMatrix.needsUpdate = true;
    route.geometry.setDrawRange(0, Math.floor(160 * ease(part(act, 0.36, 0.82))) * 60);
  }

  /* switch */
  const sw = new THREE.Group(), SW = 1.5, SH = 0.8;
  const floor = mesh(new THREE.ShapeGeometry(capsule(SW - 0.1, SH - 0.1), 32), gloss({ color: "#45423d", roughness: 0.75, clearcoat: 0, specularIntensity: 0.3, envMapIntensity: 0.6 }), false), knob = new THREE.Group();
  {
    const ring = capsule(SW, SH); ring.holes.push(capsule(SW - 0.14, SH - 0.14));
    const rim = new THREE.ExtrudeGeometry(ring, { depth: 0.12, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 6, curveSegments: 40 }); rim.translate(0, 0, -0.02);
    sw.add(mesh(rim, gloss({ color: "#a9a49b", roughness: 0.45, envMapIntensity: 0.55 })), floor, knob);
    const kr = 0.29, p = [[0, 0.2], [0.13, 0.202], [0.2, 0.212], [0.24, 0.212], [0.272, 0.196], [kr, 0.16], [kr, 0.03], [0.27, 0.01], [0, 0.01]].map((q) => new THREE.Vector2(Math.max(q[0], 0.0001), q[1]));
    const k = mesh(new THREE.LatheGeometry(new THREE.SplineCurve(p.slice().reverse()).getPoints(60), 72), gloss({ color: "#bdb8af", roughness: 0.35, envMapIntensity: 0.6 })); k.rotation.x = Math.PI / 2; knob.add(k);
  }

  const objects = [card, map, sw];
  scene.add(ball, ...objects);
  const grey = new THREE.Color("#4a4640"), hot = new THREE.Color("#ff4a0a");

  function render(i, m, act, r) {
    objects.forEach((o, k) => { o.visible = k === i && m > 0.2; });
    ball.visible = i < 0 || m < 0.6; ball.scale.setScalar(i < 0 ? 1.45 : mix(r, 0.34, part(m, 0, 0.3)) * (1 - part(m, 0.35, 0.6)) + 0.0001);
    if (i >= 0) objects[i].scale.setScalar(mix(0.25, 1, ease(part(m, 0.2, 1))));
    if (i === 0) { // flicks round once, then drifts so the light slides over it
      const s = 1 - Math.pow(1 - part(act, 0, 0.62), 3);
      card.rotation.set(-0.16 + 0.1 * act, -0.5 + s * Math.PI * 2 + act * 0.22, 0.13 - 0.04 * act); card.position.z = Math.sin(Math.PI * part(act, 0, 0.6)) * 0.35;
    } else if (i === 1) { // the map opens, the city pops up and the route runs through it
      const a = mix(1.35, FLAT, Math.min(1.03, back(part(act, 0, 0.36)))); fold(a); city(act, a);
      map.rotation.set(-0.94, 0, 0.18 - act * 0.14); map.position.set(0, -0.5, 0);
    } else if (i === 2) { // off, then on
      const on = back(part(act, 0.25, 0.62)), c = ease(part(act, 0.3, 0.58));
      sw.rotation.set(-0.42, -0.42 + act * 0.3, 0.08); knob.position.set(mix(-1, 1, on) * 0.345, 0, 0.0); floor.material.color.lerpColors(grey, hot, c);
    }
    renderer.render(scene, camera);
    return renderer.domElement;
  }

  // the ball never changes, so keep one picture of it; then warm up every shader
  const ballPic = canvas(1024, 1024, () => { }); render(-1, 0, 0, 0); ballPic.getContext("2d").drawImage(renderer.domElement, 0, 0, 1024, 1024);
  [0, 1, 2].forEach((i) => render(i, 1, 0.5, 0.1));

  return {
    VIEW, ball: ballPic, ballSpan: VIEW / 1.45 / 2 * 0.985, render,
    dispose() {
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); [o.material].flat().filter(Boolean).forEach((m) => { Object.values(m).forEach((v) => v && v.isTexture && v.dispose()); m.dispose(); }); });
      scene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
