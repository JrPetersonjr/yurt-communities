import * as THREE from "three";
import { buildYurt, IN, APO } from "./yurt.js";

/* ------------------------------------------------------------------ setup */
const $ = (id) => document.getElementById(id);
const canvas = $("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 700);
camera.rotation.order = "YXZ";
const rnd = mulberry(7);
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = (a, b) => a + (b - a) * rnd();
const PAL = { cream: 0xf4efdc, green: 0x0d3a2a, rust: 0xb5502a };

function ctex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const noise = (g, w, h, n, a, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = a; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } g.globalAlpha = 1; };
const grassTex = ctex(256, 256, (g, w, h) => { g.fillStyle = "#5d7d3b"; g.fillRect(0, 0, w, h); noise(g, w, h, 5000, 0.5, ["#4d6e30", "#6e8f45", "#7a9a4e", "#44652b", "#8aa65a"]); }, 470, 470);
const gravelTex = ctex(128, 128, (g, w, h) => { g.fillStyle = "#b3a58b"; g.fillRect(0, 0, w, h); noise(g, w, h, 1800, 0.7, ["#9a8c74", "#c9bba0", "#857a66", "#d8cdb5"]); });
const woodTex = ctex(128, 128, (g, w, h) => { g.fillStyle = "#c19a68"; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = "#98733f"; g.fillRect(0, y, w, 1.5); } noise(g, w, h, 600, 0.25, ["#8a6339", "#b98d58"]); }, 3, 3);
const fabricTex = ctex(256, 128, (g, w, h) => { g.fillStyle = "#f1e7cc"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = "rgba(120,100,60,.25)"; g.fillRect(x, 0, 1.5, h); } noise(g, w, h, 1500, 0.18, ["#d9ccab", "#fff6df"]); }, 1, 1);

/* ------------------------------------------------------------------ sky + light */
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() } },
  vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: "uniform vec3 top,mid,bot,sunCol,sunDir; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h>0. ? mix(mid, top, pow(clamp(h,0.,1.),.6)) : mix(mid, bot, clamp(-h*4.,0.,1.)); float s = max(dot(normalize(vP), normalize(sunDir)),0.); c += sunCol * (pow(s,64.)*.9 + pow(s,6.)*.25); gl_FragColor = vec4(c,1.); }"
}));
scene.add(sky);
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a6a3a, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a0, 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
scene.fog = new THREE.Fog(0xe8d9bd, 70, 330);

const TOD = {
  day: { top: 0x5f9ede, mid: 0xcfe2ea, bot: 0xf7dfb4, fog: 0xe9dcc0, sun: 0xffd9a0, sunI: 2.5, sunDir: [-0.55, 0.42, 0.7], hemiS: 0xbcd4ff, hemiG: 0x5a6a3a, hemiI: 0.95, exp: 1.0 },
  dusk: { top: 0x101a3c, mid: 0x4a3f6c, bot: 0xe08a5c, fog: 0x6c5266, sun: 0xff8040, sunI: 0.55, sunDir: [-0.7, 0.07, 0.7], hemiS: 0x4a5a9a, hemiG: 0x1b1a24, hemiI: 0.55, exp: 1.15 }
};
let tod = 0, todTarget = 0;
const cA = new THREE.Color(), cB = new THREE.Color();
const mixC = (out, a, b, t) => out.set(a).lerp(cB.set(b), t);
const glowers = [];          // {mat, base, k}: emissive materials scaled by dusk
const fires = [];            // flame groups
const fireLights = [];
function applyTod() {
  const a = TOD.day, b = TOD.dusk, t = tod;
  mixC(sky.material.uniforms.top.value, a.top, b.top, t); mixC(sky.material.uniforms.mid.value, a.mid, b.mid, t); mixC(sky.material.uniforms.bot.value, a.bot, b.bot, t);
  mixC(scene.fog.color, a.fog, b.fog, t);
  mixC(sun.color, a.sun, b.sun, t); sun.intensity = a.sunI + (b.sunI - a.sunI) * t;
  mixC(hemi.color, a.hemiS, b.hemiS, t); mixC(hemi.groundColor, a.hemiG, b.hemiG, t); hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * t;
  renderer.toneMappingExposure = a.exp + (b.exp - a.exp) * t;
  const d = new THREE.Vector3().fromArray(a.sunDir).lerp(new THREE.Vector3().fromArray(b.sunDir), t).normalize();
  sky.material.uniforms.sunDir.value.copy(d); sky.material.uniforms.sunCol.value.copy(sun.color).multiplyScalar(0.5);
  sunDirV.copy(d);
  glowers.forEach(g => { g.mat.emissiveIntensity = g.base + g.k * t; });
  smokeMat.uniforms.tint.value.setScalar(1 - 0.55 * t);
}
const sunDirV = new THREE.Vector3(-0.55, 0.42, 0.7).normalize();

/* ------------------------------------------------------------------ layout */
const GATE = [0, 62];
const RC = 10;   // yurt distance from circle center, m
const circles = [
  { id: "C1", c: [0, 0], n: 3, nb: [GATE, [-36, -22], [36, -22]] },
  { id: "C2", c: [-36, -22], n: 4, nb: [[0, 0], [0, -62], [-72, -44]] },
  { id: "C3", c: [36, -22], n: 4, nb: [[0, 0], [0, -62], [72, -44]] },
  { id: "C4", c: [0, -62], n: 4, nb: [[-36, -22], [36, -22]] },
  { id: "C5", c: [-72, -44], n: 4, nb: [[-36, -22], [-100, -62]] },
  { id: "C6", c: [72, -44], n: 4, nb: [[36, -22], [100, -62]] }
];
const angDiff = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
const yurts = [];   // {x,z,yaw,circle,i,phi}
const pathSegs = [];
circles.forEach(ci => {
  const nbAng = ci.nb.map(p => Math.atan2(p[1] - ci.c[1], p[0] - ci.c[0]));
  let best = 0, bestScore = -1;
  for (let k = 0; k < 360; k++) {
    const off = k * Math.PI / 180; let m = 9;
    for (let i = 0; i < ci.n; i++) { const a = off + i * 2 * Math.PI / ci.n; nbAng.forEach(na => { m = Math.min(m, angDiff(a, na)); }); }
    if (m > bestScore) { bestScore = m; best = off; }
  }
  ci.clear = bestScore;
  ci.yurts = [];
  for (let i = 0; i < ci.n; i++) {
    const phi = best + i * 2 * Math.PI / ci.n;
    const x = ci.c[0] + Math.cos(phi) * RC, z = ci.c[1] + Math.sin(phi) * RC;
    const y = { x, z, yaw: Math.atan2(ci.c[0] - x, ci.c[1] - z), circle: ci, i, phi };
    ci.yurts.push(y); yurts.push(y);
  }
  ci.nb.forEach(p => pathSegs.push([ci.c, p]));
});
const cols = [];   // circle colliders {x,z,r}
const boxes = [];  // AABB colliders

/* ------------------------------------------------------------------ ground, paths */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const gravelMat = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1 });
function ribbon(ax, az, bx, bz, w, mat, y = 0.03, h = 0.05) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, L), mat.clone());
  if (mat.map) { m.material.map = mat.map.clone(); m.material.map.repeat.set(w / 3, L / 3); m.material.map.needsUpdate = true; }
  m.position.set((ax + bx) / 2, y, (az + bz) / 2); m.rotation.y = Math.atan2(dx, dz); m.receiveShadow = true; scene.add(m); return m;
}
pathSegs.forEach(([a, b]) => ribbon(a[0], a[1], b[0], b[1], 3.2, gravelMat, 0.03));
ribbon(GATE[0], GATE[1] + 10, GATE[0], GATE[1], 6, gravelMat, 0.025);   // entrance drive
const mesh = (geo, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz; m.castShadow = o.cast !== false; m.receiveShadow = true; (o.parent || scene).add(m); return m; };
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o));
const M = {
  wood: std(0xe6d2b4, { map: woodTex }), dark: std(0x2a2724), stone: std(0x8a867c), rust: std(PAL.rust), green: std(0x2f4a3a), cream: std(PAL.cream),
  metal: std(0x8e969c, { metalness: 0.6, roughness: 0.4 }), white: std(0xf1efe6), soil: std(0x4a3524), leaf: std(0x4f8a3a), pad: std(0xc3bfb4, { roughness: 1 }),
  glass: std(0x9fd0e8, { transparent: true, opacity: 0.55 })
};

/* ------------------------------------------------------------------ yurts */
const yurtGroups = [];
yurts.forEach((y, idx) => {
  const wrap = new THREE.Group(); wrap.position.set(y.x, 0, y.z); wrap.rotation.y = y.yaw; scene.add(wrap);
  const b = buildYurt({ lod: "shell", fabricTex });
  wrap.add(b.group);
  y.wrap = wrap; y.meshes = b.meshes;
  b.meshes.forEach(m => { if (m.userData.mark === "SK" || m.userData.mark === "WN") { if (m.userData.group === "glass") { m.material = m.material.clone(); m.material.emissive = new THREE.Color(0xffa24a); glowers.push({ mat: m.material, base: 0.0, k: 1.6 }); } } });
  // interior furniture (meters, yurt local, door at +z)
  const f = new THREE.Group(); wrap.add(f);
  mesh(new THREE.BoxGeometry(1.0, 0.4, 2.0), M.wood, -1.55, 0.2, 0.3, { parent: f });
  mesh(new THREE.BoxGeometry(0.96, 0.14, 1.9), std(PAL.rust), -1.55, 0.47, 0.3, { parent: f });
  mesh(new THREE.BoxGeometry(0.9, 0.12, 0.4), M.white, -1.55, 0.58, -0.55, { parent: f });
  mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.72, 16), M.wood, 1.35, 0.36, 0.7, { parent: f });
  [[0.8, 0.2], [1.95, 0.4], [1.3, 1.5]].forEach(p => mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 12), M.wood, p[0], 0.2, p[1] + 0.2, { parent: f }));
  mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.02, 24), std(0x7a3b2a), 0, 0.01, 0.3, { parent: f, cast: false });
  const lampM = std(0xffd69a, { emissive: 0xffa24a, emissiveIntensity: 0.3 }); glowers.push({ mat: lampM, base: 0.4, k: 2.2 });
  mesh(new THREE.SphereGeometry(0.12, 12, 8), lampM, 0, 2.5, 0.2, { parent: f, cast: false });
  mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 4), M.dark, 0, 3.0, 0.2, { parent: f, cast: false });
  yurtGroups.push(wrap);
  y.chimney = b.chimneyTop.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), y.yaw).add(new THREE.Vector3(y.x, 0, y.z));
});
const apoM = APO * IN;      // 2.94 m: face distance
const WALL_IN = apoM - 0.25, WALL_OUT = apoM + 0.3;

/* ------------------------------------------------------------------ centers: fire pits, benches, deck */
const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.9, fog: false });
const flameMat2 = new THREE.MeshBasicMaterial({ color: 0xffd45a, transparent: true, opacity: 0.95, fog: false });
circles.forEach((ci, idx) => {
  const [cx, cz] = ci.c;
  const first = idx === 0;
  const disc = mesh(new THREE.CylinderGeometry(first ? 8.5 : 6.5, first ? 8.5 : 6.5, first ? 0.18 : 0.06, 48), first ? M.wood : gravelMat, cx, first ? 0.09 : 0.03, cz, { cast: false });
  // stone ring
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; mesh(new THREE.BoxGeometry(0.4, 0.3, 0.3), M.stone, cx + Math.cos(a) * 0.95, (first ? 0.18 : 0.06) + 0.15, cz + Math.sin(a) * 0.95, { ry: -a }); }
  const base = first ? 0.18 : 0.06;
  const fg = new THREE.Group(); fg.position.set(cx, base, cz); scene.add(fg);
  const f1 = mesh(new THREE.ConeGeometry(0.5, 1.2, 8), flameMat, 0, 0.6, 0, { parent: fg, cast: false });
  const f2 = mesh(new THREE.ConeGeometry(0.28, 0.9, 8), flameMat2, 0, 0.55, 0, { parent: fg, cast: false });
  mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), M.dark, 0, 0.1, 0, { parent: fg, rz: Math.PI / 2 });
  mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), M.dark, 0, 0.1, 0, { parent: fg, rz: Math.PI / 2, ry: 1.2 });
  fires.push({ f1, f2, ph: rnd() * 6 });
  if (first || idx < 4) {
    const L = new THREE.PointLight(0xff8c3a, 0, first ? 28 : 18, 1.6); L.position.set(cx, base + 1.2, cz); scene.add(L); fireLights.push({ L, first });
  }
  // benches
  const nb = first ? 7 : 5;
  for (let i = 0; i < nb; i++) { const a = (i + 0.5) / nb * Math.PI * 2, r = 3.0; const m = mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 10), M.wood, cx + Math.cos(a) * r, base + 0.22, cz + Math.sin(a) * r); m.rotation.order = "YXZ"; m.rotation.set(0, -a - Math.PI / 2, Math.PI / 2); }
  cols.push({ x: cx, z: cz, r: 1.1 });
});

/* ------------------------------------------------------------------ signs */
function sign(x, z, ry, title, body, w = 3.4, h = 1.5, hy = 1.2) {
  const t = ctex(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = "#f4efdc"; g.fillRect(0, 0, W, H); g.strokeStyle = "#b5502a"; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20);
    g.fillStyle = "#0d3a2a"; g.textAlign = "center"; g.font = "bold 46px Georgia, serif"; g.fillText(title, W / 2, H * 0.36);
    g.fillStyle = "#3a4a40"; g.font = "28px Georgia, serif";
    const words = body.split(" "); let line = "", y = H * 0.56; words.forEach(wd => { const t = line + wd + " "; if (g.measureText(t).width > W - 70) { g.fillText(line, W / 2, y); line = wd + " "; y += 34; } else line = t; }); g.fillText(line, W / 2, y);
  });
  const gp = new THREE.Group(); gp.position.set(x, 0, z); gp.rotation.y = ry; scene.add(gp);
  mesh(new THREE.BoxGeometry(w, h, 0.1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), 0, hy + h / 2, 0, { parent: gp });
  [-w / 2 + 0.15, w / 2 - 0.15].forEach(px => mesh(new THREE.BoxGeometry(0.14, hy + h, 0.14), M.wood, px, (hy + h) / 2, -0.05, { parent: gp }));
  return gp;
}

/* ------------------------------------------------------------------ campground */
const camp = { x0: -52, x1: 52, z0: 28, z1: 70 };
// gate
sign(0, 64, Math.PI, "Yurt Communities", "A path to safe shelter", 5.6, 1.6, 2.3);
mesh(new THREE.BoxGeometry(0.4, 4.3, 0.4), M.wood, -3.3, 2.15, 64); mesh(new THREE.BoxGeometry(0.4, 4.3, 0.4), M.wood, 3.3, 2.15, 64);
// bathhouse
function building(x, z, w, d, h, wallMat, roofMat, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  mesh(new THREE.BoxGeometry(w, h, d), wallMat, 0, h / 2, 0, { parent: g });
  const rise = 1.5, half = d / 2 + 0.5; const L = Math.hypot(half, rise), ang = Math.atan2(rise, half);
  [-1, 1].forEach(s => mesh(new THREE.BoxGeometry(w + 0.8, 0.14, L), roofMat, 0, h + rise / 2 + 0.05, s * half / 2, { parent: g, rx: s * ang }));
  mesh(new THREE.BoxGeometry(w, rise, 0.1), wallMat, 0, h + rise / 2, d / 2, { parent: g, cast: false }); mesh(new THREE.BoxGeometry(w, rise, 0.1), wallMat, 0, h + rise / 2, -d / 2, { parent: g, cast: false });
  return g;
}
const bath = building(-18, 46, 9, 5, 3, M.green, M.rust);
const lit = std(0xfff0c8, { emissive: 0xffb860, emissiveIntensity: 0.25 }); glowers.push({ mat: lit, base: 0.25, k: 1.8 });
mesh(new THREE.BoxGeometry(1.0, 2.1, 0.1), M.wood, -2, 1.05, 2.55, { parent: bath }); [-0.5, 2.2].forEach(px => mesh(new THREE.BoxGeometry(1.1, 0.8, 0.1), lit, px + 1.5, 1.7, 2.55, { parent: bath }));
mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 8), M.metal, 3, 3.9, 0, { parent: bath });
boxes.push({ x0: -22.7, x1: -13.3, z0: 43.3, z1: 48.7 });
// eX Construction workshop
const shop = building(-38, 40, 12, 7, 4, std(0x5d6a73), std(0x3b4248));
mesh(new THREE.BoxGeometry(4, 3.2, 0.1), std(0x9aa5ac, { metalness: 0.4 }), 1.5, 1.6, 3.55, { parent: shop });
sign(-38, 45.3, 0, "eX Construction", "The builders behind it. Handyman jobs for residents who want them.", 4.6, 1.5, 0.4);
boxes.push({ x0: -44.3, x1: -31.7, z0: 36.3, z1: 43.7 });
// RV pads
function rv(x, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  mesh(new THREE.BoxGeometry(2.5, 2.7, 8), M.white, 0, 1.75, 0, { parent: g });
  mesh(new THREE.BoxGeometry(2.55, 0.35, 8.02), std(PAL.rust), 0, 1.0, 0, { parent: g });
  mesh(new THREE.BoxGeometry(2.5, 1.3, 2), M.white, 0, 1.2, -4.9, { parent: g });
  [-3, 2.5].forEach(zz => [-1.2, 1.2].forEach(xx => mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), M.dark, xx, 0.45, zz, { parent: g, rz: Math.PI / 2 })));
  [-1, 0.5, 2].forEach(zz => mesh(new THREE.BoxGeometry(0.06, 0.7, 1.0), lit, 1.28, 2.1, zz, { parent: g, cast: false }));
  return g;
}
for (let i = 0; i < 5; i++) {
  const x = 8 + i * 9, z = 52;
  ribbon(x, z - 6, x, z + 6, 6, gravelMat, 0.025);
  // pedestal: power, water, sewer
  mesh(new THREE.BoxGeometry(0.35, 1.0, 0.25), M.metal, x + 3.1, 0.5, z - 3);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), std(0x2d6cb0), x + 3.1, 0.3, z - 2.7);
  if (i < 3) { rv(x, z, Math.PI); boxes.push({ x0: x - 1.4, x1: x + 1.4, z0: z - 4.1, z1: z + 5.6 }); }
  else { // empty pads get a picnic table
    mesh(new THREE.BoxGeometry(2.0, 0.08, 0.8), M.wood, x, 0.8, z); [-0.7, 0.7].forEach(o => mesh(new THREE.BoxGeometry(0.1, 0.8, 0.9), M.wood, x + o, 0.4, z));
  }
}
ribbon(0, 56, 44, 56, 3.4, gravelMat, 0.028);
// well
{
  const wx = -6, wz = 34;
  mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.9, 16), M.stone, wx, 0.45, wz);
  mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 16), std(0x1d3a52, { metalness: 0.2 }), wx, 0.86, wz, { cast: false });
  [-0.95, 0.95].forEach(o => mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), M.wood, wx + o, 1.2, wz));
  [-1, 1].forEach(s => mesh(new THREE.BoxGeometry(1.5, 0.1, 1.5), M.rust, wx + s * 0.0, 2.45, wz + s * 0.5, { rx: s * 0.5 }));
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.1, 6), M.dark, wx, 2.25, wz, { rz: Math.PI / 2 });
  sign(wx + 3.5, wz + 1.5, -0.3, "One well per site", "Sized for the number of yurts.", 3.2, 1.3, 0.5);
  cols.push({ x: wx, z: wz, r: 1.3 });
}
sign(14, 38, 0, "It starts as a campground", "RV and camping stays bring in income that funds what comes next.", 4.4, 1.6, 0.5);

/* ------------------------------------------------------------------ boiler */
const boilerPos = [0, -26];
{
  const b = building(boilerPos[0], boilerPos[1], 6, 4, 3.4, std(0x8a4a3a), std(0x3b3532));
  mesh(new THREE.CylinderGeometry(0.45, 0.55, 8, 12), std(0x6e6a64), 2, 4, 0, { parent: b });
  mesh(new THREE.BoxGeometry(1.4, 2.4, 0.1), M.wood, -1, 1.2, 2.05, { parent: b });
  mesh(new THREE.BoxGeometry(1.2, 0.9, 0.1), lit, 1.3, 1.9, 2.05, { parent: b });
  boxes.push({ x0: -3.4, x1: 3.4, z0: boilerPos[1] - 2.4, z1: boilerPos[1] + 2.4 });
  sign(-7, -22.5, 0.4, "Built for Michigan winters", "One boiler warms the patios. A wood stove in every yurt.", 4.4, 1.6, 0.5);
  const pipeMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.8, fog: false });
  circles[0].yurts.forEach(y => { const m = ribbon(boilerPos[0], boilerPos[1] + 2.2, y.x, y.z, 0.25, pipeMat, 0.2, 0.04); m.castShadow = false; m.receiveShadow = false; });
}
// shared center sign + yard sign
{ const c = circles[0]; sign(c.c[0] + 0.0, c.c[1] + 12.5, Math.PI, "One circle", "Neighbors who know your name. A circle begins with as few as three yurts.", 4.4, 1.6, 0.5); }
sign(circles[1].c[0] + 7, circles[1].c[1] + 13, Math.PI * 0.85, "Circles of four", "From a first circle, it branches off into circles of four.", 4.2, 1.5, 0.5);

/* ------------------------------------------------------------------ yurt colliders, patios, back yards */
const patioMat = std(0xbdb7a8, { roughness: 1 });
const plantGeo = new THREE.IcosahedronGeometry(0.22, 0);
const plantM = []; const postM = []; const treeSmall = [];
yurts.forEach((y, i) => {
  const u = new THREE.Vector3(Math.cos(y.phi), 0, Math.sin(y.phi));     // outward
  const t = new THREE.Vector3(-u.z, 0, u.x);
  const yc = new THREE.Vector3(y.x, 0, y.z).addScaledVector(u, 10.2);
  y.yard = { c: yc, u, t };
  const W = 9, D = 7;
  // soil patch + beds
  const soil = mesh(new THREE.BoxGeometry(W, 0.04, D), std(0x6f8d46, { roughness: 1 }), yc.x, 0.02, yc.z, { ry: Math.atan2(u.x, u.z), cast: false });
  [-1, 1].forEach(s => {
    const bc = yc.clone().addScaledVector(t, s * 1.9);
    const g = new THREE.Group(); g.position.copy(bc); g.rotation.y = Math.atan2(u.x, u.z); scene.add(g);
    mesh(new THREE.BoxGeometry(1.2, 0.4, 3.6), M.wood, 0, 0.2, 0, { parent: g });
    mesh(new THREE.BoxGeometry(1.0, 0.1, 3.4), M.soil, 0, 0.38, 0, { parent: g, cast: false });
    for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) { const p = new THREE.Vector3(-0.35 + r * 0.35, 0.55, -1.4 + q * 0.56).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(bc); plantM.push(p, 0.7 + rnd() * 0.6, rnd()); }
  });
  // fence posts around the yard
  const corners = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
  for (let k = 0; k < 4; k++) {
    const a = corners[k], b = corners[(k + 1) % 4]; const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6);
    for (let q = 0; q < n; q++) { const lx = a[0] + (b[0] - a[0]) * q / n, lz = a[1] + (b[1] - a[1]) * q / n; const wp = yc.clone().addScaledVector(t, lx).addScaledVector(u, lz); postM.push(wp); }
    const mid = yc.clone().addScaledVector(t, (a[0] + b[0]) / 2).addScaledVector(u, (a[1] + b[1]) / 2);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dirv = new THREE.Vector3().addScaledVector(t, b[0] - a[0]).addScaledVector(u, b[1] - a[1]);
    mesh(new THREE.BoxGeometry(0.06, 0.06, L), M.wood, mid.x, 0.85, mid.z, { ry: Math.atan2(dirv.x, dirv.z), cast: false });
  }
  const tp = yc.clone().addScaledVector(t, -3.2).addScaledVector(u, 2.4); treeSmall.push(tp);
  if (i === 0) sign(yc.x + t.x * 5.6 + u.x * 0.5, yc.z + t.z * 5.6 + u.z * 0.5, Math.atan2(-t.x, -t.z) + Math.PI, "Back yards", "For growing food and enjoying nature.", 3.4, 1.3, 0.4);
});
{ // instanced plants + posts
  const n = plantM.length / 3, im = new THREE.InstancedMesh(plantGeo, std(0x5a9a3e, { roughness: 0.9 }), n); const mtx = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < n; i++) { const p = plantM[i * 3], s = plantM[i * 3 + 1]; mtx.compose(p, new THREE.Quaternion(), new THREE.Vector3(s, s, s)); im.setMatrixAt(i, mtx); col.setHSL(0.25 + rnd() * 0.08, 0.5, 0.3 + rnd() * 0.15); im.setColorAt(i, col); }
  im.castShadow = true; scene.add(im);
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), M.wood, postM.length); postM.forEach((p, i) => { mtx.makeTranslation(p.x, 0.5, p.z); pm.setMatrixAt(i, mtx); }); pm.castShadow = true; scene.add(pm);
}
// patios and wall colliders
yurts.forEach(y => {
  mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.1, 40), patioMat, y.x, 0.05, y.z, { cast: false });
});

/* ------------------------------------------------------------------ trees and flowers (instanced) */
const near = (x, z) => {
  if (x > camp.x0 && x < camp.x1 && z > camp.z0 && z < camp.z1) return true;
  if (x > -12 && x < 12 && z > 20 && z < 90) return true;
  for (const c of circles) if (Math.hypot(x - c.c[0], z - c.c[1]) < 27) return true;
  for (const [a, b] of pathSegs) { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz; let tt = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; tt = Math.max(0, Math.min(1, tt)); if (Math.hypot(x - a[0] - dx * tt, z - a[1] - dz * tt) < 6) return true; }
  if (Math.hypot(x - boilerPos[0], z - boilerPos[1]) < 10) return true;
  return false;
};
const pineT = [], oakT = [];
for (let i = 0; i < 1900 && pineT.length + oakT.length < 1100; i++) {
  const a = rnd() * Math.PI * 2, r = 18 + Math.pow(rnd(), 0.55) * 190; const x = -5 + Math.cos(a) * r * 1.15, z = -25 + Math.sin(a) * r * 0.9;
  if (near(x, z)) continue; (rnd() < 0.6 ? pineT : oakT).push([x, z, 0.7 + rnd() * 0.9]);
}
treeSmall.forEach(p => oakT.push([p.x, p.z, 0.45]));
function instTrees(list, parts) {
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  parts.forEach(pt => {
    const im = new THREE.InstancedMesh(pt.geo, pt.mat, list.length);
    list.forEach((t, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t[0] * 7.3); mtx.compose(new THREE.Vector3(t[0], 0, t[1]), q, new THREE.Vector3(t[2], t[2], t[2])); im.setMatrixAt(i, mtx); if (pt.hsl) { col.setHSL(pt.hsl[0] + ((t[0] * 13 + t[1] * 7) % 10) / 400, pt.hsl[1], pt.hsl[2] + ((t[0] * 5 + t[1] * 3) % 10) / 150); im.setColorAt(i, col); } });
    im.castShadow = true; im.receiveShadow = false; scene.add(im);
  });
}
const tr = (g, y) => { g.translate(0, y, 0); return g; };
instTrees(pineT, [
  { geo: tr(new THREE.CylinderGeometry(0.2, 0.3, 3, 6), 1.5), mat: std(0x5b4030) },
  { geo: tr(new THREE.ConeGeometry(2.2, 5, 8), 4.2), mat: std(0xffffff, { roughness: 1 }), hsl: [0.36, 0.45, 0.2] },
  { geo: tr(new THREE.ConeGeometry(1.6, 4, 8), 7.2), mat: std(0xffffff, { roughness: 1 }), hsl: [0.36, 0.45, 0.22] }
]);
instTrees(oakT, [
  { geo: tr(new THREE.CylinderGeometry(0.25, 0.35, 3.2, 6), 1.6), mat: std(0x6a4a33) },
  { geo: tr(new THREE.IcosahedronGeometry(2.6, 1), 5), mat: std(0xffffff, { roughness: 1 }), hsl: [0.27, 0.5, 0.27] }
]);
{ // wildflowers
  const n = 700, im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), std(0xffffff, { roughness: 1 }), n), mtx = new THREE.Matrix4(), col = new THREE.Color(), cs = [0xffffff, 0xf2d23a, 0xb78ad8, 0xf29a5a];
  let k = 0; for (let i = 0; i < 3000 && k < n; i++) { const x = R(-110, 110), z = R(-110, 75); if (circles.every(c => Math.hypot(x - c.c[0], z - c.c[1]) > 8) && !(x > camp.x0 && x < camp.x1 && z > camp.z0 + 12 && z < camp.z1)) { mtx.makeTranslation(x, 0.12, z); im.setMatrixAt(k, mtx); col.set(cs[(rnd() * cs.length) | 0]); im.setColorAt(k, col); k++; } }
  im.count = k; scene.add(im);
}

/* ------------------------------------------------------------------ smoke */
const smokeSrc = yurts.map(y => y.chimney.clone()); smokeSrc.push(new THREE.Vector3(boilerPos[0] + 2, 8.1, boilerPos[1]));
const PER = 9, NS = smokeSrc.length * PER;
const sPos = new Float32Array(NS * 3), sAge = new Float32Array(NS), sSize = new Float32Array(NS), sAlpha = new Float32Array(NS);
for (let i = 0; i < NS; i++) sAge[i] = rnd();
const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sPos, 3)); sg.setAttribute("aAlpha", new THREE.BufferAttribute(sAlpha, 1)); sg.setAttribute("aSize", new THREE.BufferAttribute(sSize, 1));
const smokeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: "attribute float aAlpha; attribute float aSize; varying float vA; void main(){ vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=aSize*(260./-mv.z); gl_Position=projectionMatrix*mv; }",
  fragmentShader: "uniform vec3 tint; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.2,d)*vA; gl_FragColor=vec4(tint*.92,a); }" });
const smoke = new THREE.Points(sg, smokeMat); smoke.frustumCulled = false; scene.add(smoke);
function updateSmoke(dt, tt) {
  for (let i = 0; i < NS; i++) {
    sAge[i] += dt / 5.5; if (sAge[i] > 1) sAge[i] -= 1;
    const s = smokeSrc[(i / PER) | 0], a = sAge[i], big = (i / PER | 0) === smokeSrc.length - 1;
    const rise = a * (big ? 9 : 5.5);
    sPos[i * 3] = s.x + a * 3.4 + Math.sin(tt * 0.6 + i) * 0.25 * a; sPos[i * 3 + 1] = s.y + rise; sPos[i * 3 + 2] = s.z + Math.cos(tt * 0.5 + i) * 0.2 * a;
    sSize[i] = (big ? 1.5 : 0.7) + a * (big ? 5 : 2.6); sAlpha[i] = Math.sin(a * Math.PI) * (big ? 0.28 : 0.3);
  }
  sg.attributes.position.needsUpdate = true; sg.attributes.aAlpha.needsUpdate = true; sg.attributes.aSize.needsUpdate = true;
}

/* ------------------------------------------------------------------ player */
const player = { p: new THREE.Vector3(0, 1.65, 70), yaw: 0, pitch: 0 };
const keys = {}; let locked = false, started = false;
const mode = { tour: false, orbit: false };
function resolve(p) {
  for (const c of cols) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + 0.45; if (d < m && d > 1e-4) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } }
  for (const b of boxes) { const m = 0.45; if (p.x > b.x0 - m && p.x < b.x1 + m && p.z > b.z0 - m && p.z < b.z1 + m) { const l = p.x - (b.x0 - m), r = (b.x1 + m) - p.x, t = p.z - (b.z0 - m), bo = (b.z1 + m) - p.z, mn = Math.min(l, r, t, bo); if (mn === l) p.x = b.x0 - m; else if (mn === r) p.x = b.x1 + m; else if (mn === t) p.z = b.z0 - m; else p.z = b.z1 + m; } }
  for (const y of yurts) {
    const dx = p.x - y.x, dz = p.z - y.z, d = Math.hypot(dx, dz);
    if (d > WALL_IN - 0.2 && d < WALL_OUT + 0.45) {
      const ang = Math.atan2(dx, dz); const door = angDiff(ang, y.yaw + 0 * Math.PI);
      const doorDir = y.yaw; // door local +z points along (sin yaw, cos yaw)
      const inDoor = angDiff(ang, doorDir) < 0.17;
      if (!inDoor) { const inside = d < apoM; const target = inside ? WALL_IN - 0.2 : WALL_OUT + 0.45; p.x = y.x + dx / d * target; p.z = y.z + dz / d * target; }
    }
  }
  const lim = 175; p.x = Math.max(-lim, Math.min(lim, p.x)); p.z = Math.max(-150, Math.min(110, p.z));
}
function nearestYurtInside() { let best = null, bd = 1e9; for (const y of yurts) { const d = Math.hypot(camera.position.x - y.x, camera.position.z - y.z); if (d < bd) { bd = d; best = y; } } return { y: best, d: bd }; }
const interior = new THREE.PointLight(0xffc27a, 0, 7, 1.5); scene.add(interior);

/* ------------------------------------------------------------------ tour */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const c1 = circles[0], y0 = c1.yurts[0];
const door = (y, dist, h = 1.7) => V(y.x + Math.sin(y.yaw) * dist, h, y.z + Math.cos(y.yaw) * dist);
const yd = door(y0, 14), yIn = door(y0, 1.3), yDeep = door(y0, -2.0);
const yard0 = y0.yard;
const K = [
  { p: V(0, 1.7, 72), t: V(0, 3, 40), dur: 0, hold: 8, cap: ["The idea", "Shelter, then neighbors, then home.", "Too many people lack safe shelter, and too many are alone. Everyone deserves a warm, safe place to sleep, and neighbors who know their name."] },
  { p: V(2, 1.8, 40), t: V(16, 1.8, 55), dur: 9, hold: 6, cap: ["01 · Campground", "It starts as a campground", "The first site opens as a campground and RV park, with a bathhouse. RV sites hook up to well water, septic and electric. Camping and RV stays bring in income that funds what comes next."] },
  { p: V(-12, 1.8, 41), t: V(-38, 2.5, 40), dur: 6, hold: 4.5, cap: ["For those who want it", "Work", "Residents with handyman experience can pick up work through eX Construction, the building business behind the project. Shelter, and a way to earn."] },
  { p: V(-3, 1.8, 30), t: V(-6, 1.0, 34), dur: 6, hold: 4, cap: ["01 · Site", "One well per site", "Sized for the number of yurts."] },
  { p: V(0, 1.7, 24), t: V(y0.x, 2.4, y0.z), dur: 7, hold: 1, cap: null },
  { p: yd, t: V(y0.x, 2.5, y0.z), dur: 6, hold: 6, cap: ["One yurt", "A warm, safe place to sleep.", "Winter-ready: framed walls, a radiant patio, a wood stove, and a skylight."] },
  { p: yIn, t: yDeep.clone().setY(1.4), dur: 4, hold: 5, cap: ["Inside", "A wood stove in every yurt.", "Each home keeps its own fire. Warm in a Michigan winter."] },
  { p: V(c1.c[0], 1.7, c1.c[1] + 7.5), t: V(c1.c[0], 1.0, c1.c[1]), dur: 7, hold: 7, cap: ["One circle", "Neighbors who know your name.", "A shared center with a gathering space and a fire, where neighbors come to know each other. A circle begins with as few as three yurts."] },
  { p: V(yard0.c.x + yard0.u.x * 5, 2.2, yard0.c.z + yard0.u.z * 5), t: V(yard0.c.x, 0.6, yard0.c.z), dur: 8, hold: 6, cap: ["Life in a circle", "Back yards for growing food.", "Each home has a back yard for growing food and enjoying nature."] },
  { p: V(8, 2.2, -14), t: V(boilerPos[0], 2.5, boilerPos[1]), dur: 8, hold: 6, cap: ["Built for Michigan winters", "One boiler. A wood stove in every yurt.", "One boiler warms the patios that the yurts sit on. Each home keeps its own fire. One well per site."] },
  { p: V(-22, 4.5, -4), t: V(circles[1].c[0], 1.5, circles[1].c[1]), dur: 8, hold: 7, cap: ["How it grows", "Circles of four.", "A site begins with three yurts around a shared center. From there it branches off into circles of four."] },
  { p: V(0, 80, 78), t: V(0, 0, -45), dur: 12, hold: 10, cap: ["A village", "One yurt. One circle. One village.", "Circle by circle, clusters around shared centers grow into a village: a community to call home."] }
];
const posC = new THREE.CatmullRomCurve3(K.map(k => k.p), false, "centripetal"), tgtC = new THREE.CatmullRomCurve3(K.map(k => k.t), false, "centripetal");
const tour = { t: 0, total: 0, seg: [] };
{ let acc = 0; K.forEach((k, i) => { tour.seg.push({ start: acc, move: k.dur, hold: k.hold }); acc += k.dur + k.hold; }); tour.total = acc; }
const smooth = (x) => x * x * (3 - 2 * x);
function tourAt(time) {
  let i = 0; for (; i < K.length; i++) { const s = tour.seg[i]; if (time < s.start + s.move + s.hold) break; }
  if (i >= K.length) return { done: true, i: K.length - 1, u: 1 };
  const s = tour.seg[i], local = time - s.start; let u = i;
  if (i > 0) { const f = Math.min(1, local / Math.max(s.move, 0.001)); u = (i - 1) + smooth(f); }
  return { done: false, i, u, moving: i > 0 && local < s.move };
}
const capEl = $("cap"), capK = $("capk"), capT = $("capt"), capB = $("capb"), prog = $("prog");
let lastCap = null;
function showCap(cap) { if (cap === lastCap) return; lastCap = cap; if (!cap) { capEl.classList.remove("on"); return; } capK.textContent = cap[0]; capT.textContent = cap[1]; capB.textContent = cap[2]; capEl.classList.add("on"); }
function startTour() { mode.tour = true; mode.orbit = false; tour.t = 0; $("tour").textContent = "Stop tour"; document.body.classList.add("touring"); startPlay(); }
function stopTour(drop) {
  if (!mode.tour) return; mode.tour = false; $("tour").textContent = "Guided tour"; document.body.classList.remove("touring"); prog.style.width = "0"; showCap(null);
  if (drop) { player.p.set(0, 1.65, 66); player.yaw = 0; player.pitch = 0; }
  else { const e = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ"); player.yaw = e.y; player.pitch = e.x; player.p.set(camera.position.x, 1.65, camera.position.z); }
}
function orbitStart() { stopTour(false); mode.orbit = true; startPlay(); showCap(["A village", "From above", "Drag or press any movement key to come back down."]); }

/* ------------------------------------------------------------------ input */
function startPlay() { started = true; $("intro").style.display = "none"; }
$("go").addEventListener("click", () => { startPlay(); canvas.requestPointerLock?.(); });
canvas.addEventListener("click", () => { if (started && !mode.tour && !mode.orbit && !locked) canvas.requestPointerLock?.(); });
let lockAt = 0;
document.addEventListener("pointerlockchange", () => { locked = document.pointerLockElement === canvas; lockAt = performance.now(); });
let drag = null;
canvas.addEventListener("pointerdown", e => { if (e.pointerType === "touch") return; drag = { x: e.clientX, y: e.clientY }; });
addEventListener("pointerup", () => { drag = null; });
addEventListener("pointermove", e => {
  if (e.pointerType === "touch") return;
  let dx = 0, dy = 0;
  if (locked) { if (performance.now() - lockAt < 150 || Math.abs(e.movementX) > 180 || Math.abs(e.movementY) > 180) return; dx = e.movementX; dy = e.movementY; } else if (drag) { dx = e.clientX - drag.x; dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; } else return;
  if (mode.tour) return;
  if (mode.orbit) { orbitA -= dx * 0.005; return; }
  player.yaw -= dx * 0.0024; player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - dy * 0.0024));
});
const MOVE = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  keys[e.code] = true;
  if (MOVE.has(e.code)) { if (mode.tour) stopTour(false); if (mode.orbit) { mode.orbit = false; showCap(null); player.p.set(0, 1.65, 64); player.yaw = 0; player.pitch = 0; } }
  if (e.code === "KeyT") mode.tour ? stopTour(false) : startTour();
  if (e.code === "KeyN") todTarget = todTarget ? 0 : 1;
  if (e.code === "KeyH") document.body.classList.toggle("nohud");
  if (/^Digit[1-6]$/.test(e.code)) goStage(+e.code.slice(5));
});
addEventListener("keyup", e => { keys[e.code] = false; });
$("tour").addEventListener("click", () => mode.tour ? stopTour(false) : startTour());
$("dusk").addEventListener("click", () => { todTarget = todTarget ? 0 : 1; $("dusk").textContent = todTarget ? "Daytime" : "Dusk"; });
document.querySelectorAll("[data-stage]").forEach(b => b.addEventListener("click", () => goStage(+b.dataset.stage)));
function teleport(x, z, yaw, pitch = 0, y = 1.65) { stopTour(false); mode.orbit = false; showCap(null); player.p.set(x, y, z); player.yaw = yaw; player.pitch = pitch; startPlay(); }
const faceYaw = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]));
function goStage(n) {
  startPlay();
  if (n === 1) teleport(0, 68, 0, 0);
  if (n === 2) { const d = door(y0, 9); teleport(d.x, d.z, faceYaw([d.x, d.z], [y0.x, y0.z]), 0.05); showCap(["One yurt", "A warm, safe place to sleep.", "Walk in through the door."]); }
  if (n === 3) teleport(c1.c[0], c1.c[1] + 7.5, 0, -0.05);
  if (n === 4) { const p = V(yard0.c.x + yard0.u.x * 4.5, 0, yard0.c.z + yard0.u.z * 4.5); teleport(p.x, p.z, faceYaw([p.x, p.z], [yard0.c.x, yard0.c.z]), -0.25); }
  if (n === 5) teleport(8, -14, faceYaw([8, -14], boilerPos), 0.05);
  if (n === 6) orbitStart();
}
// touch: left half = move stick, right half = look
const touch = { move: null, look: null, mx: 0, mz: 0 };
canvas.addEventListener("touchstart", e => { for (const t of e.changedTouches) { if (t.clientX < innerWidth / 2 && !touch.move) touch.move = { id: t.identifier, x: t.clientX, y: t.clientY }; else if (!touch.look) touch.look = { id: t.identifier, x: t.clientX, y: t.clientY }; } if (!started) startPlay(); if (mode.tour) stopTour(false); e.preventDefault(); }, { passive: false });
canvas.addEventListener("touchmove", e => { for (const t of e.changedTouches) { if (touch.move && t.identifier === touch.move.id) { touch.mx = Math.max(-1, Math.min(1, (t.clientX - touch.move.x) / 60)); touch.mz = Math.max(-1, Math.min(1, (t.clientY - touch.move.y) / 60)); } else if (touch.look && t.identifier === touch.look.id) { player.yaw -= (t.clientX - touch.look.x) * 0.005; player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - (t.clientY - touch.look.y) * 0.005)); touch.look.x = t.clientX; touch.look.y = t.clientY; } } e.preventDefault(); }, { passive: false });
canvas.addEventListener("touchend", e => { for (const t of e.changedTouches) { if (touch.move && t.identifier === touch.move.id) { touch.move = null; touch.mx = touch.mz = 0; } if (touch.look && t.identifier === touch.look.id) touch.look = null; } });

/* ------------------------------------------------------------------ minimap */
const mm = $("mm"), mg = mm.getContext("2d"), MX0 = -115, MX1 = 115, MZ0 = -110, MZ1 = 78;
const mmx = (x) => (x - MX0) / (MX1 - MX0) * mm.width, mmz = (z) => (z - MZ0) / (MZ1 - MZ0) * mm.height;
function drawMap() {
  mg.clearRect(0, 0, mm.width, mm.height); mg.fillStyle = "rgba(13,58,42,.82)"; mg.fillRect(0, 0, mm.width, mm.height);
  mg.strokeStyle = "rgba(244,239,220,.35)"; mg.lineWidth = 3; pathSegs.forEach(([a, b]) => { mg.beginPath(); mg.moveTo(mmx(a[0]), mmz(a[1])); mg.lineTo(mmx(b[0]), mmz(b[1])); mg.stroke(); });
  mg.fillStyle = "rgba(244,239,220,.5)"; mg.fillRect(mmx(-22.7), mmz(43.3), 10, 6); for (let i = 0; i < 3; i++) mg.fillRect(mmx(8 + i * 9) - 3, mmz(48), 6, 12);
  mg.fillStyle = "#ff9a2a"; circles.forEach(c => { mg.beginPath(); mg.arc(mmx(c.c[0]), mmz(c.c[1]), 3, 0, 7); mg.fill(); });
  mg.fillStyle = "#f4efdc"; yurts.forEach(y => { mg.beginPath(); mg.arc(mmx(y.x), mmz(y.z), 4, 0, 7); mg.fill(); });
  const px = mmx(camera.position.x), pz = mmz(camera.position.z), e = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
  mg.save(); mg.translate(px, pz); mg.rotate(-e.y); mg.fillStyle = "#ff5a2a"; mg.beginPath(); mg.moveTo(0, -8); mg.lineTo(5, 6); mg.lineTo(-5, 6); mg.closePath(); mg.fill(); mg.restore();
}

/* ------------------------------------------------------------------ loop */
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener("resize", resize); resize();
let orbitA = 0.4, last = performance.now(), T = 0;
const fwd = new THREE.Vector3(), rgt = new THREE.Vector3();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
  todTarget !== tod && (tod += Math.sign(todTarget - tod) * Math.min(Math.abs(todTarget - tod), dt * 0.5), applyTod());
  if (mode.tour) {
    tour.t += dt; const s = tourAt(tour.t);
    if (s.done) { stopTour(true); } else {
      const f = s.u / (K.length - 1);
      camera.position.copy(posC.getPoint(Math.min(1, f))); const tg = tgtC.getPoint(Math.min(1, f)); camera.lookAt(tg);
      const cap = K[s.i].cap; if (cap || !s.moving) showCap(cap || lastCap); else showCap(lastCap);
      prog.style.width = (tour.t / tour.total * 100) + "%";
    }
  } else if (mode.orbit) {
    orbitA += dt * 0.06; const r = 95; camera.position.set(Math.sin(orbitA) * r, 62, -35 + Math.cos(orbitA) * r); camera.lookAt(0, 0, -38);
  } else if (started) {
    const run = keys.ShiftLeft || keys.ShiftRight, sp = (run ? 6.5 : 3.4) * dt;
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - touch.mz, r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.mx;
    const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
    fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); rgt.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    player.p.addScaledVector(fwd, f * sp).addScaledVector(rgt, r * sp); resolve(player.p);
    camera.position.copy(player.p); if (!keys.Space) camera.position.y = 1.65 + Math.sin(T * 9) * 0.015 * (Math.abs(f) + Math.abs(r) > 0 ? 1 : 0);
    camera.rotation.set(player.pitch, player.yaw, 0);
  }
  if (!started) { camera.position.set(Math.sin(T * 0.05) * 30, 14, 40); camera.lookAt(0, 3, -20); }
  // lights follow
  sun.position.copy(camera.position).addScaledVector(sunDirV, 90); sun.target.position.copy(camera.position);
  sky.position.copy(camera.position);
  fires.forEach(f => { const k = 0.85 + Math.sin(T * 11 + f.ph) * 0.12 + Math.sin(T * 23 + f.ph * 2) * 0.08; f.f1.scale.set(k, 0.9 + k * 0.2, k); f.f2.scale.set(k * 0.9, 1 + Math.sin(T * 17 + f.ph) * 0.25, k * 0.9); });
  fireLights.forEach(o => { o.L.intensity = (o.first ? 22 : 10) * (0.5 + tod * 1.4) * (0.9 + Math.sin(T * 13) * 0.08 + Math.sin(T * 31) * 0.05); });
  const ny = nearestYurtInside(); const inside = ny.d < apoM - 0.3 && ny.y;
  if (inside) { interior.position.set(ny.y.x, 2.3, ny.y.z); interior.intensity = 16 + tod * 10; } else interior.intensity = Math.max(0, interior.intensity - 30 * dt);
  updateSmoke(dt, T);
  renderer.render(scene, camera); drawMap();
  requestAnimationFrame(frame);
}
applyTod(); resize();
requestAnimationFrame(frame);
window.__walk = { teleport, goStage, startTour, stopTour, setDusk: (v) => { todTarget = tod = v ? 1 : 0; applyTod(); }, yurts, circles, camera, player, mode, tour, K, renderer, scene, tourSeek: (t) => { mode.tour = true; started = true; $("intro").style.display = "none"; tour.t = t; }, clear: circles.map(c => [c.id, Math.round(c.clear * 180 / Math.PI)]) };
