import * as THREE from "three";
import { loadGLB } from "./glb.js";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
const IN = 0.0254, APO = 115.911;

/* ------------------------------------------------------------------ setup */
const $ = (id) => document.getElementById(id);
const canvas = $("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 700);
camera.rotation.order = "YXZ";
const rnd = mulberry(7);
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = (a, b) => a + (b - a) * rnd();
const PAL = { cream: 0xf4efdc, green: 0x0d3a2a, rust: 0xb5502a };

function ctex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function ntex(src, k = 2.5) {
  const c = src.image, w = c.width, h = c.height, d = c.getContext("2d").getImageData(0, 0, w, h).data;
  const out = document.createElement("canvas"); out.width = w; out.height = h; const og = out.getContext("2d"), o = og.createImageData(w, h);
  const L = (x, y) => { x = (x + w) % w; y = (y + h) % h; const i = (y * w + x) * 4; return (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (L(x + 1, y) - L(x - 1, y)) * k, dy = (L(x, y + 1) - L(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o.data[i] = (-dx / l * 0.5 + 0.5) * 255; o.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; o.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; o.data[i + 3] = 255;
  }
  og.putImageData(o, 0, 0);
  const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.copy(src.repeat); t.anisotropy = 4; return t;
}
const noise = (g, w, h, n, a, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = a; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } g.globalAlpha = 1; };
const grassTex = ctex(256, 256, (g, w, h) => { g.fillStyle = "#55742f"; g.fillRect(0, 0, w, h); noise(g, w, h, 5000, 0.5, ["#4d6e30", "#6e8f45", "#7a9a4e", "#44652b", "#8aa65a"]); }, 470, 470);
const gravelTex = ctex(128, 128, (g, w, h) => { g.fillStyle = "#b3a58b"; g.fillRect(0, 0, w, h); noise(g, w, h, 1800, 0.7, ["#9a8c74", "#c9bba0", "#857a66", "#d8cdb5"]); });
const woodTex = ctex(256, 256, (g, w, h) => { for (let y = 0; y < h; y += 32) { const k = 0.86 + rnd() * 0.22; g.fillStyle = `rgb(${(150 * k) | 0},${(128 * k) | 0},${(100 * k) | 0})`; g.fillRect(0, y, w, 32); for (let q = 0; q < 40; q++) { g.fillStyle = "rgba(70,55,38,.18)"; g.fillRect(rnd() * w, y + rnd() * 32, 20 + rnd() * 90, 1); } g.fillStyle = "rgba(40,30,20,.75)"; g.fillRect(0, y, w, 1.6); g.fillRect((rnd() * w) | 0, y, 1.4, 32); } noise(g, w, h, 900, 0.12, ["#6c5a43", "#a8946f"]); }, 16, 16);
const fabricTex = ctex(256, 128, (g, w, h) => { g.fillStyle = "#f1e7cc"; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 64) { g.fillStyle = "rgba(120,100,60,.25)"; g.fillRect(x, 0, 1.5, h); } noise(g, w, h, 1500, 0.18, ["#d9ccab", "#fff6df"]); }, 1, 1);

/* ------------------------------------------------------------------ sky + light */
const sky = new Sky(); sky.scale.setScalar(400); scene.add(sky);
const envScene = new THREE.Scene(), envSky = new Sky(); envSky.scale.setScalar(400); envScene.add(envSky);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null, envTod = -1;
function skyU(m, d, t) { const u = m.material.uniforms; u.sunPosition.value.copy(d); u.turbidity.value = 3.0 + 7 * t; u.rayleigh.value = 1.1 + 1.6 * t; u.mieCoefficient.value = 0.004 + 0.008 * t; u.mieDirectionalG.value = 0.86; }
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a6a3a, 0.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a0, 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 2.5;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
scene.fog = new THREE.Fog(0xc4d2de, 90, 380);

const TOD = {
  day: { top: 0x5f9ede, mid: 0xcfe2ea, bot: 0xf7dfb4, fog: 0xc4d2de, sun: 0xfff1dc, sunI: 3.2, sunDir: [-0.55, 0.42, 0.7], hemiS: 0xbcd4ff, hemiG: 0x5a6a3a, hemiI: 0.25, exp: 0.5 },
  dusk: { top: 0x101a3c, mid: 0x4a3f6c, bot: 0xe08a5c, fog: 0x6a5668, sun: 0xff8a4a, sunI: 0.9, sunDir: [-0.7, 0.07, 0.7], hemiS: 0x4a5a9a, hemiG: 0x1b1a24, hemiI: 0.2, exp: 0.55 }
};
let tod = 0, todTarget = 0;
const cA = new THREE.Color(), cB = new THREE.Color();
const mixC = (out, a, b, t) => out.set(a).lerp(cB.set(b), t);
const glowers = [];          // {mat, base, k}: emissive materials scaled by dusk
const fires = [];            // flame groups
const fireLights = [];
function applyTod() {
  const a = TOD.day, b = TOD.dusk, t = tod;
  mixC(scene.fog.color, a.fog, b.fog, t);
  mixC(sun.color, a.sun, b.sun, t); sun.intensity = a.sunI + (b.sunI - a.sunI) * t;
  mixC(hemi.color, a.hemiS, b.hemiS, t); mixC(hemi.groundColor, a.hemiG, b.hemiG, t); hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * t;
  renderer.toneMappingExposure = a.exp + (b.exp - a.exp) * t;
  const d = new THREE.Vector3().fromArray(a.sunDir).lerp(new THREE.Vector3().fromArray(b.sunDir), t).normalize();
  skyU(sky, d, t);
  if (Math.abs(t - envTod) > 0.04) { envTod = t; skyU(envSky, d, t); if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0, 0.1, 1000); scene.environment = envRT.texture; scene.environmentIntensity = 0.55 - 0.25 * t; }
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
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ map: grassTex, normalMap: ntex(grassTex, 3), roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const gravelMat = new THREE.MeshStandardMaterial({ map: gravelTex, normalMap: ntex(gravelTex, 4), roughness: 0.95 });
function ribbon(ax, az, bx, bz, w, mat, y = 0.03, h = 0.05) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, L), mat.clone());
  if (mat.map) { m.material.map = mat.map.clone(); m.material.map.repeat.set(w / 3, L / 3); m.material.map.needsUpdate = true; if (mat.normalMap) { m.material.normalMap = mat.normalMap.clone(); m.material.normalMap.repeat.set(w / 3, L / 3); m.material.normalMap.needsUpdate = true; } }
  m.position.set((ax + bx) / 2, y, (az + bz) / 2); m.rotation.y = Math.atan2(dx, dz); m.receiveShadow = true; scene.add(m); return m;
}
pathSegs.forEach(([a, b]) => ribbon(a[0], a[1], b[0], b[1], 3.2, gravelMat, 0.03));
ribbon(GATE[0], GATE[1] + 10, GATE[0], GATE[1], 6, gravelMat, 0.025);   // entrance drive
const mesh = (geo, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz; m.castShadow = o.cast !== false; m.receiveShadow = true; (o.parent || scene).add(m); return m; };
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85 }, o));
const M = {
  wood: std(0xffffff, { map: woodTex, normalMap: ntex(woodTex, 2.2), roughness: 0.8 }), dark: std(0x2a2724), stone: std(0x8a867c), rust: std(PAL.rust), green: std(0x2f4a3a), cream: std(PAL.cream),
  metal: std(0x8e969c, { metalness: 0.6, roughness: 0.4 }), white: std(0xf1efe6), soil: std(0x4a3524), leaf: std(0x4f8a3a), pad: std(0xc3bfb4, { roughness: 1 }),
  glass: std(0x9fd0e8, { transparent: true, opacity: 0.55 })
};

let smokeMat;
async function boot() {
const [YF, SA, NAT] = await Promise.all([loadGLB(window.YURT_FINISHED), loadGLB(window.SITE_ASSETS), loadGLB(window.NATURE)]);
const Yax = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
const mk = (x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.clone().setFromAxisAngle(Yax, yaw), new THREE.Vector3(sx, sy, sz));
const place = {};
const P = (name, x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx) => (place[name] || (place[name] = [])).push(mk(x, y, z, yaw, sx, sy, sz));
const SITE = {}; SA.children.forEach(c => { SITE[c.name] = c; });
const aniso = renderer.capabilities.getMaxAnisotropy();
function prep(root) {
  root.traverse(o => {
    if (!o.isMesh) return; const m = o.material; if (m.__prep) return; m.__prep = 1;
    if (m.map) m.map.anisotropy = Math.min(8, aniso);
    if (/^(pine_needle|oak_leaf|shrub_leaf)/.test(m.name)) { m.alphaTest = 0.5; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide; m.alphaToCoverage = true; m.roughness = 0.8; }
    if (m.name === "window_lit") glowers.push({ mat: m, base: 0.25, k: 1.8 });
    else if (m.name === "glass") { m.emissive = new THREE.Color(0xffa24a); m.depthWrite = false; m.opacity = Math.min(m.opacity, 0.6); glowers.push({ mat: m, base: 0, k: 1.6 }); }
    else if (m.name === "lamp") glowers.push({ mat: m, base: 0.4, k: 2.2 });
  });
}
prep(YF); prep(SA); prep(NAT);
function inst(root, mats, colors) {
  root.updateWorldMatrix(true, true);
  const tmp = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, mats.length);
    mats.forEach((M4, i) => { tmp.multiplyMatrices(M4, o.matrixWorld); im.setMatrixAt(i, tmp); });
    if (colors) colors.forEach((c, i) => im.setColorAt(i, c));
    im.castShadow = !o.material.transparent; im.receiveShadow = true; im.instanceMatrix.needsUpdate = true; scene.add(im);
  });
}
const yurtBox = new THREE.Box3().setFromObject(YF);
const chTop = new THREE.Vector3(-37.8 * IN, yurtBox.max.y + 0.05, -49.1 * IN);
const yurtM = [];
yurts.forEach(y => {
  yurtM.push(mk(y.x, 0, y.z, y.yaw));
  y.chimney = chTop.clone().applyAxisAngle(Yax, y.yaw).add(new THREE.Vector3(y.x, 0, y.z));
});
inst(YF, yurtM);
window.__yurtBox = yurtBox;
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
  P("firepit", cx, first ? 0.18 : 0.06, cz, 0);
  const base = first ? 0.18 : 0.06;
  const fg = new THREE.Group(); fg.position.set(cx, base, cz); scene.add(fg);
  const f1 = mesh(new THREE.ConeGeometry(0.5, 1.2, 8), flameMat, 0, 0.6, 0, { parent: fg, cast: false });
  const f2 = mesh(new THREE.ConeGeometry(0.28, 0.9, 8), flameMat2, 0, 0.55, 0, { parent: fg, cast: false });
  fires.push({ f1, f2, ph: rnd() * 6 });
  if (first || idx < 4) {
    const L = new THREE.PointLight(0xff8c3a, 0, first ? 28 : 18, 1.6); L.position.set(cx, base + 1.2, cz); scene.add(L); fireLights.push({ L, first });
  }
  // benches
  const nb = first ? 7 : 5;
  for (let i = 0; i < nb; i++) { const a = (i + 0.5) / nb * Math.PI * 2, r = 3.0; P("bench", cx + Math.cos(a) * r, base, cz + Math.sin(a) * r, -a - Math.PI / 2); }
  cols.push({ x: cx, z: cz, r: 1.1 });
});

/* ------------------------------------------------------------------ signs */
function sign(x, z, ry, title, body, w = 3.4, h = 1.5, hy = 1.2) {
  w *= 0.72; h *= 0.72;
  const t = ctex(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = "#f4efdc"; g.fillRect(0, 0, W, H); g.strokeStyle = "#b5502a"; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, H - 20);
    g.fillStyle = "#0d3a2a"; g.textAlign = "center"; g.font = "bold 46px Georgia, serif"; g.fillText(title, W / 2, H * 0.36);
    g.fillStyle = "#3a4a40"; g.font = "28px Georgia, serif";
    const words = body.split(" "); let line = "", y = H * 0.56; words.forEach(wd => { const t = line + wd + " "; if (g.measureText(t).width > W - 70) { g.fillText(line, W / 2, y); line = wd + " "; y += 34; } else line = t; }); g.fillText(line, W / 2, y);
  });
  const gp = new THREE.Group(); gp.position.set(x, 0, z); gp.rotation.y = ry; scene.add(gp);
  mesh(new THREE.BoxGeometry(w, h, 0.1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }), 0, hy + h / 2, 0, { parent: gp });
  [-w / 2 + 0.15, w / 2 - 0.15].forEach(px => { const wx = x + Math.cos(ry) * px - Math.sin(ry) * 0.09, wz = z - Math.sin(ry) * px - Math.cos(ry) * 0.09; P("signpost", wx, 0, wz, ry, 1, (hy + h) / 2.134, 1); });
  return gp;
}

/* ------------------------------------------------------------------ campground */
const camp = { x0: -52, x1: 52, z0: 28, z1: 70 };
// gate
sign(0, 64, Math.PI, "Yurt Communities", "A path to safe shelter", 5.6, 1.6, 2.3);
P("gatepost", -2.6, 0, 64); P("gatepost", 2.6, 0, 64);
P("bathhouse", -18, 0, 46);
boxes.push({ x0: -22.7, x1: -13.3, z0: 43.3, z1: 48.7 });
P("workshop", -38, 0, 40);
sign(-38, 45.3, 0, "eX Construction", "The builders behind it. Handyman jobs for residents who want them.", 4.6, 1.5, 0.4);
boxes.push({ x0: -44.3, x1: -31.7, z0: 36.3, z1: 43.7 });
for (let i = 0; i < 5; i++) {
  const x = 8 + i * 9, z = 52;
  ribbon(x, z - 6, x, z + 6, 6, gravelMat, 0.025);
  P("pedestal", x + 3.1, 0, z - 3);
  if (i < 3) { P("rv", x, 0, z, Math.PI); boxes.push({ x0: x - 1.4, x1: x + 1.4, z0: z - 4.6, z1: z + 4.3 }); }
  else P("picnic", x, 0, z, 0);
}
ribbon(0, 56, 44, 56, 3.4, gravelMat, 0.028);
{ const wx = -6, wz = 34; P("well", wx, 0, wz); sign(wx + 3.5, wz + 1.5, -0.3, "One well per site", "Sized for the number of yurts.", 3.2, 1.3, 0.5); cols.push({ x: wx, z: wz, r: 1.4 }); }
sign(14, 38, 0, "It starts as a campground", "RV and camping stays bring in income that funds what comes next.", 4.4, 1.6, 0.5);

/* ------------------------------------------------------------------ boiler */
const boilerPos = [0, -26];
{
  P("boiler", boilerPos[0], 0, boilerPos[1]);
  boxes.push({ x0: -3.2, x1: 3.2, z0: boilerPos[1] - 2.3, z1: boilerPos[1] + 2.3 });
  sign(-7, -22.5, 0.4, "Built for Michigan winters", "One boiler warms the patios. A wood stove in every yurt.", 4.4, 1.6, 0.5);
  const pipeMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.8, fog: false });
  circles[0].yurts.forEach(y => { const m = ribbon(boilerPos[0], boilerPos[1] + 2.4, y.x, y.z, 0.25, pipeMat, 0.2, 0.04); m.castShadow = false; m.receiveShadow = false; });
}
// shared center sign + yard sign
{ const c = circles[0]; sign(c.c[0] + 0.0, c.c[1] + 12.5, Math.PI, "One circle", "Neighbors who know your name. A circle begins with as few as three yurts.", 4.4, 1.6, 0.5); }
sign(circles[1].c[0] + 7, circles[1].c[1] + 13, Math.PI * 0.85, "Circles of four", "From a first circle, it branches off into circles of four.", 4.2, 1.5, 0.5);

/* ------------------------------------------------------------------ yurt colliders, patios, back yards */
const patioMat = std(0xbdb7a8, { roughness: 1 });
const treeSmall = [];
const rotTo = (v) => Math.atan2(-v.z, v.x);   // yaw that turns local +x onto world direction v
yurts.forEach((y, i) => {
  const u = new THREE.Vector3(Math.cos(y.phi), 0, Math.sin(y.phi));     // outward
  const t = new THREE.Vector3(-u.z, 0, u.x);
  const yc = new THREE.Vector3(y.x, 0, y.z).addScaledVector(u, 10.2);
  y.yard = { c: yc, u, t };
  const W = 9, D = 7;
  mesh(new THREE.BoxGeometry(W, 0.04, D), std(0x6f8d46, { roughness: 1 }), yc.x, 0.02, yc.z, { ry: Math.atan2(u.x, u.z), cast: false });
  [-1, 1].forEach(s => {
    const bc = yc.clone().addScaledVector(t, s * 1.9);
    P("raisedbed", bc.x, 0, bc.z, rotTo(u));
    for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) {
      const pp = bc.clone().addScaledVector(u, -0.95 + q * 0.38).addScaledVector(t, -0.27 + r * 0.27);
      P("plant", pp.x, 0.255, pp.z, rnd() * 6.28, 0.7 + rnd() * 0.6);
    }
  });
  const corners = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
  for (let k = 0; k < 4; k++) {
    const a = corners[k], b = corners[(k + 1) % 4];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 2.4384);
    const dir = new THREE.Vector3().addScaledVector(t, (b[0] - a[0]) / L).addScaledVector(u, (b[1] - a[1]) / L);
    for (let q = 0; q < n; q++) {
      const f = (q + 0.5) / n;
      const mp = yc.clone().addScaledVector(t, a[0] + (b[0] - a[0]) * f).addScaledVector(u, a[1] + (b[1] - a[1]) * f);
      P("fence", mp.x, 0, mp.z, rotTo(dir), L / n / 2.4384, 1, 1);
    }
  }
  const tp = yc.clone().addScaledVector(t, -3.2).addScaledVector(u, 2.4); treeSmall.push(tp);
  if (i === 0) sign(yc.x + t.x * 5.6 + u.x * 0.5, yc.z + t.z * 5.6 + u.z * 0.5, Math.atan2(-t.x, -t.z) + Math.PI, "Back yards", "For growing food and enjoying nature.", 3.4, 1.3, 0.4);
});
yurts.forEach(y => { mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.04, 40), patioMat, y.x, 0.02, y.z, { cast: false }); });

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
const NT = {}; NAT.children.forEach(c => { NT[c.name] = c; });
{
  const byTree = { pine1: [], pine2: [], oak1: [], oak2: [], shrub1: [] }, cols = { pine1: [], pine2: [], oak1: [], oak2: [], shrub1: [] };
  const add = (k, x, z, s, tint) => { byTree[k].push(mk(x, 0, z, rnd() * 6.28, s)); cols[k].push(tint); };
  pineT.forEach(t => { const c = new THREE.Color().setHSL(0.30 + rnd() * 0.06, 0.12, 0.62 + rnd() * 0.3); add(rnd() < 0.5 ? "pine1" : "pine2", t[0], t[1], 0.6 + (t[2] - 0.7) * 0.5, c); });
  oakT.forEach(t => { const c = new THREE.Color().setHSL(0.24 + rnd() * 0.08, 0.15, 0.7 + rnd() * 0.3); add(rnd() < 0.5 ? "oak1" : "oak2", t[0], t[1], 0.7 + (t[2] - 0.7) * 0.5, c); });
  treeSmall.forEach(p => add("shrub1", p.x, p.z, 1.2, new THREE.Color(1, 1, 1)));
  Object.keys(byTree).forEach(k => byTree[k].length && inst(NT[k], byTree[k], cols[k]));
}
{ // wildflowers
  const n = 700, im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), std(0xffffff, { roughness: 1 }), n), mtx = new THREE.Matrix4(), col = new THREE.Color(), cs = [0xffffff, 0xf2d23a, 0xb78ad8, 0xf29a5a];
  let k = 0; for (let i = 0; i < 3000 && k < n; i++) { const x = R(-110, 110), z = R(-110, 75); if (circles.every(c => Math.hypot(x - c.c[0], z - c.c[1]) > 8) && !(x > camp.x0 && x < camp.x1 && z > camp.z0 + 12 && z < camp.z1)) { mtx.makeTranslation(x, 0.12, z); im.setMatrixAt(k, mtx); col.set(cs[(rnd() * cs.length) | 0]); im.setColorAt(k, col); k++; } }
  im.count = k; scene.add(im);
}

/* ------------------------------------------------------------------ grass blades (GPU placed around the player, masked) */
const GB = { x0: -135, z0: -130, w: 270, h: 245 };
const maskC = document.createElement("canvas"); maskC.width = maskC.height = 512; const mg2 = maskC.getContext("2d");
{
  const X = (x) => (x - GB.x0) / GB.w * 512, Z = (z) => (z - GB.z0) / GB.h * 512, S = 512 / GB.w;
  mg2.fillStyle = "#b0b0b0"; mg2.fillRect(0, 0, 512, 512);
  mg2.fillStyle = "#505050"; circles.forEach(c => { mg2.beginPath(); mg2.arc(X(c.c[0]), Z(c.c[1]), 24 * S, 0, 7); mg2.fill(); });
  yurts.forEach(y => { mg2.fillStyle = "#505050"; mg2.beginPath(); mg2.arc(X(y.x), Z(y.z), 9 * S, 0, 7); mg2.fill(); if (y.yard) { mg2.fillStyle = "#606060"; mg2.beginPath(); mg2.arc(X(y.yard.c.x), Z(y.yard.c.z), 6.5 * S, 0, 7); mg2.fill(); } });
  mg2.strokeStyle = "#000"; mg2.lineCap = "round"; mg2.lineWidth = 4.4 * S; pathSegs.forEach(([a, b]) => { mg2.beginPath(); mg2.moveTo(X(a[0]), Z(a[1])); mg2.lineTo(X(b[0]), Z(b[1])); mg2.stroke(); });
  mg2.lineWidth = 7 * S; mg2.beginPath(); mg2.moveTo(X(GATE[0]), Z(GATE[1] + 10)); mg2.lineTo(X(GATE[0]), Z(GATE[1])); mg2.stroke();
  mg2.fillStyle = "#404040"; mg2.fillRect(X(camp.x0), Z(camp.z0), (camp.x1 - camp.x0) * S, (camp.z1 - camp.z0) * S);
  mg2.fillStyle = "#000"; mg2.beginPath(); mg2.arc(X(boilerPos[0]), Z(boilerPos[1]), 5.5 * S, 0, 7); mg2.fill();
  mg2.fillStyle = "#000"; circles.forEach(c => { mg2.beginPath(); mg2.arc(X(c.c[0]), Z(c.c[1]), 7 * S, 0, 7); mg2.fill(); });
}
const maskTex = new THREE.CanvasTexture(maskC); maskTex.minFilter = THREE.LinearFilter; maskTex.generateMipmaps = false;
const GSIDE = 360, GCELL = 0.2;
const gBlade = new THREE.PlaneGeometry(1, 1, 1, 3); gBlade.translate(0, 0.5, 0);
const gGeo = new THREE.InstancedBufferGeometry(); gGeo.index = gBlade.index; gGeo.attributes = gBlade.attributes; gGeo.instanceCount = GSIDE * GSIDE;
const gU = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uMask: { value: maskTex }, uBounds: { value: new THREE.Vector4(GB.x0, GB.z0, GB.w, GB.h) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() }, uFogN: { value: 90 }, uFogF: { value: 380 } };
const grassMat = new THREE.ShaderMaterial({ uniforms: gU, side: THREE.DoubleSide,
  vertexShader: `uniform float uTime; uniform vec3 uCam; uniform sampler2D uMask; uniform vec4 uBounds; varying vec3 vCol; varying float vD;
float h11(float n){ return fract(sin(n)*43758.5453123); }
void main(){
  float id = float(gl_InstanceID); float side = ${GSIDE}.; float cell = ${GCELL};
  vec2 base = (floor(uCam.xz/cell) + vec2(mod(id, side), floor(id/side)) - side*0.5) * cell;
  vec3 r = vec3(h11(base.x*12.9898+base.y*78.233), h11(base.x*39.346+base.y*11.135), h11(base.x*73.156+base.y*52.235));
  vec2 p = base + (r.xy-0.5)*cell*1.3;
  vec2 uv = (p - uBounds.xy)/uBounds.zw;
  float m = (uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) ? 0.7 : texture2D(uMask, uv).r;
  float d = distance(p, uCam.xz); float fade = smoothstep(52., 26., d);
  float hgt = (0.14 + 0.34*r.z) * (m*m*1.9) * fade;
  if (hgt < 0.03) { gl_Position = vec4(2.,2.,2.,1.); return; }
  float t = position.y; float yaw = r.x*6.2831; vec2 rt = vec2(cos(yaw), sin(yaw));
  float w = 0.05*(1.-t*0.8)*(0.7+r.y*0.7);
  float wind = sin(uTime*1.7 + p.x*0.45 + p.y*0.31)*0.5 + sin(uTime*2.9 + p.y*0.9)*0.2;
  vec2 lean = (vec2(-rt.y, rt.x)*(r.y-0.5)*0.5 + vec2(0.09,0.04)*wind) * t*t*hgt;
  vec3 wp = vec3(p.x, 0., p.y) + vec3(rt.x, 0., rt.y)*position.x*w + vec3(lean.x, t*hgt*(1.-0.18*t), lean.y);
  vD = length(wp - uCam);
  vec3 cb = mix(vec3(0.13,0.22,0.06), vec3(0.46,0.6,0.2), t); vec3 cy = mix(cb, vec3(0.5,0.48,0.2), r.y*r.y*0.6);
  vCol = pow(cy*(0.7+0.6*r.x), vec3(2.2)) * (0.62 + 0.38*t);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`,
  fragmentShader: `uniform vec3 uSunCol; uniform vec3 uAmb; uniform vec3 uFogC; uniform float uFogN; uniform float uFogF; varying vec3 vCol; varying float vD;
void main(){
  vec3 c = vCol * (uAmb + uSunCol*0.75);
  float f = smoothstep(uFogN, uFogF, vD); c = mix(c, uFogC, f);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
grassMat.toneMapped = true;
const grass = new THREE.Mesh(gGeo, grassMat); grass.frustumCulled = false; scene.add(grass);
const grassTick = (tt) => { gU.uTime.value = tt; gU.uCam.value.copy(camera.position); gU.uSunCol.value.copy(sun.color).multiplyScalar(Math.min(1, sun.intensity / 3.2) * 1.0); gU.uAmb.value.copy(hemi.color).lerp(hemi.groundColor, 0.4).multiplyScalar(0.55 - 0.3 * tod); gU.uFogC.value.copy(scene.fog.color); };

/* ------------------------------------------------------------------ smoke */
Object.entries(place).forEach(([n, m]) => inst(SITE[n], m));
const smokeSrc = yurts.map(y => y.chimney.clone()); smokeSrc.push(new THREE.Vector3(boilerPos[0] + 2.03, 6.2, boilerPos[1] - 0.76));
const PER = 9, NS = smokeSrc.length * PER;
const sPos = new Float32Array(NS * 3), sAge = new Float32Array(NS), sSize = new Float32Array(NS), sAlpha = new Float32Array(NS);
for (let i = 0; i < NS; i++) sAge[i] = rnd();
const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sPos, 3)); sg.setAttribute("aAlpha", new THREE.BufferAttribute(sAlpha, 1)); sg.setAttribute("aSize", new THREE.BufferAttribute(sSize, 1));
smokeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color(1, 1, 1) } },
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
  if (e.code === "KeyQ") post.on = !post.on;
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
const post = { on: !/[?&]post=0/.test(location.search) };
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, 4, 4); gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); gtao.blendIntensity = 0.9; composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.22, 0.7, 0.92); composer.addPass(bloom);
composer.addPass(new OutputPass());
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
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
    const run = keys.ShiftLeft || keys.ShiftRight, sp = (run ? 4.2 : 1.7) * dt;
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
  updateSmoke(dt, T); grassTick(T);
  post.on ? composer.render() : renderer.render(scene, camera); drawMap();
  requestAnimationFrame(frame);
}
applyTod(); resize();
requestAnimationFrame(frame);
window.__walk = { pathSegs, boilerPos, camp, teleport, goStage, startTour, stopTour, setDusk: (v) => { todTarget = tod = v ? 1 : 0; applyTod(); }, yurts, circles, camera, player, mode, tour, K, renderer, scene, tourSeek: (t) => { mode.tour = true; started = true; $("intro").style.display = "none"; tour.t = t; }, clear: circles.map(c => [c.id, Math.round(c.clear * 180 / Math.PI)]) };
}
boot();
