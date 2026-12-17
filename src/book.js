import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loadGLB, meshesOf } from "./glb.js";
const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.05 }, o));
import { PARTS, STEPS } from "./bom.js";

const NAMES = {}; PARTS.forEach(p => NAMES[p[0]] = p[1]);
const stage = document.getElementById("stage"), vmsg = document.getElementById("vmsg"), vinfo = document.getElementById("vinfo");

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
catch (e) { vmsg.textContent = "This device could not start 3D. The steps below are complete without it."; throw e; }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
stage.insertBefore(renderer.domElement, vinfo);

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f94, 0.55));
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.7;
const sun = new THREE.DirectionalLight(0xffffff, 0.85); sun.position.set(3, 5, 4); scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.35); fill.position.set(-4, 2, -3); scene.add(fill);

const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.12;
controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };

let shot = null;
try { shot = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); shot.setPixelRatio(1); } catch (e) { shot = null; }
const shotCam = new THREE.PerspectiveCamera(30, 3 / 2, 0.01, 200);


const HI = std(0xe0621a, { emissive: 0x3a1400, metalness: 0.15 });
const CTX = std(0xb9c0c5, { metalness: 0.05, roughness: 0.8, transparent: true, opacity: 0.5, depthWrite: false });
const EDGE = new THREE.LineBasicMaterial({ color: 0x1b2228, transparent: true, opacity: 0.45 });

const mk = (list) => { const s = new Set(list); return (o) => s.has(o.userData.mark); };
let picked = null, dir = "iso";

function apply(show, hi) {
  meshes.forEach(o => {
    o.visible = !!show(o);
    o.material = hi ? (hi(o) ? HI : CTX) : o.userData.base;
    if (o.userData.edges) o.userData.edges.visible = !hi || hi(o);
  });
}
const DIRS = { iso: new THREE.Vector3(1.0, 0.72, 1.15).normalize(), side: new THREE.Vector3(0.0001, 0.08, 1).normalize(), top: new THREE.Vector3(0.0001, 1, 0.02).normalize() };
function boxOf(pred) { const b = new THREE.Box3(); meshes.forEach(o => { if (o.visible && (!pred || pred(o))) b.expandByObject(o); }); return b; }
function fit(cam, box, d, zoom, aspect) {
  const c = box.getCenter(new THREE.Vector3()), r = box.getBoundingSphere(new THREE.Sphere()).radius || 1;
  const fov = cam.fov * Math.PI / 180, fovMin = aspect < 1 ? 2 * Math.atan(Math.tan(fov / 2) * aspect) : fov;
  const dist = r / Math.sin(fovMin / 2) * 1.02 / (zoom || 1);
  cam.position.copy(c).add(DIRS[d].clone().multiplyScalar(dist));
  cam.near = dist / 100; cam.far = dist * 10; cam.lookAt(c); cam.updateProjectionMatrix();
  return c;
}
const liveShow = (o) => o.userData.mark !== "GR";
const live = () => apply(liveShow, picked);
function refit() { const c = fit(camera, boxOf(), dir, 1, stage.clientWidth / stage.clientHeight); controls.target.copy(c); controls.update(); }

const cutPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
function snapshot(step, w, h) {
  if (!shot) return null;
  apply(mk(step.marks), mk(step.hi));
  shot.setSize(w, h, false); shotCam.aspect = w / h;
  fit(shotCam, boxOf(), "iso", step.zoom || 1, w / h);
  shot.clippingPlanes = step.cut ? [cutPlane] : [];
  shot.render(scene, shotCam);
  const url = shot.domElement.toDataURL("image/png");
  live();
  return url;
}
function makeImages() {
  let j = 0;
  (function next() {
    if (j >= STEPS.length) { window.__bookReady = true; return; }
    const s = STEPS[j], url = snapshot(s, 900, 600), box = document.getElementById("pic-" + j);
    if (url && box) { box.textContent = ""; const im = document.createElement("img"); im.src = url; im.alt = "Step " + s.n + ": " + s.title; box.appendChild(im); }
    j++; requestAnimationFrame(next);
  })();
}
function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
window.addEventListener("resize", resize);

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
renderer.domElement.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener("pointerup", e => {
  if (!down || Math.abs(e.clientX - down[0]) + Math.abs(e.clientY - down[1]) > 6) return;
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(meshes.filter(m => m.visible), false);
  vinfo.textContent = "";
  if (!hits.length) { picked = null; live(); return; }
  const m = hits[0].object.userData.mark;
  picked = mk([m]); live();
  const s = document.createElement("span"); s.textContent = m + "  " + (NAMES[m] || m); vinfo.appendChild(s);
});
document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => { dir = b.getAttribute("data-view"); refit(); }));
function zoomBy(f) { const off = camera.position.clone().sub(controls.target).multiplyScalar(f); camera.position.copy(controls.target).add(off); controls.update(); }
document.getElementById("v-zin").addEventListener("click", () => zoomBy(0.8));
document.getElementById("v-zout").addEventListener("click", () => zoomBy(1.25));
const cutBtn = document.getElementById("v-cut");
let cut = false;
cutBtn.addEventListener("click", () => { cut = !cut; renderer.clippingPlanes = cut ? [cutPlane] : []; cutBtn.textContent = cut ? "Whole yurt" : "Cut open"; });

let meshes = [];
function start(root) {
  scene.add(root); scene.updateMatrixWorld(true);
  meshes = meshesOf(root).filter(m => m.userData.mark);
  meshes.forEach(m => {
    m.userData.base = m.material;
    if (m.material && m.material.transparent === false && ["wood", "steel", "stove"].includes(m.userData.group) && m.geometry.attributes.position.count < 600) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 35), EDGE); m.add(e); m.userData.edges = e;
    }
  });
  vmsg.remove(); resize(); live(); refit();
  loop(); requestAnimationFrame(makeImages);
  window.__book = { camera, controls, renderer, apply, live, meshes };
}
function loop() { controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); }
loadGLB(window.YURT_PARTS).then(start).catch(e => { vmsg.textContent = "The model could not be read. The steps below are complete without it."; console.error(e); });
