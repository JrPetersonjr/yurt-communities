import * as THREE from "three";

// Yurt model in inches, scaled to meters at the end. Door faces +z, origin at slab center, top of slab y=0.
export const IN = 0.0254;
export const R = 120;                 // corner radius (to wall centerline), 20 ft across corners
export const APO = R * Math.cos(Math.PI / 12);   // 115.9 face distance
export const SIDE = 2 * R * Math.sin(Math.PI / 12);  // 62.1
export const WALL_H = 97.125;
export const PITCH = 0.5;             // 6:12
export const RING_R = 24;
const TH = Math.atan(PITCH);

const wallY = (r) => WALL_H - (r - R) * PITCH;   // roof underside height at radius r

export const COL = {
  wood: 0xd2a56b, osb: 0xc79a5a, steel: 0x8c969e, pex: 0xd9661f, slab: 0xb9b5aa, foam: 0x9fc4e8, gravel: 0x8d8a82,
  glass: 0x9fd0e8, insul: 0xf0d96a, membrane: 0x2f3438, fabric: 0xf1e7cc, trim: 0x8a5a33, pine: 0xe0b872,
  stove: 0x1d1f21, door: 0x6b4a2b, pad: 0x6e6a64
};

export function std(c, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.05 }, o)); }

export function buildYurt(opts = {}) {
  const lod = opts.lod || "full";           // "full" for the book, "shell" for the walkthrough
  const g = new THREE.Group();
  const meshes = [];
  const add = (geo, mat, mark, group, x = 0, y = 0, z = 0, parent = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.userData.mark = mark; m.userData.group = group;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); meshes.push(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const M = {
    wood: std(COL.wood), osb: std(COL.osb), steel: std(COL.steel, { metalness: 0.6, roughness: 0.4 }), pex: std(COL.pex, { roughness: 0.4 }),
    slab: std(COL.slab, { roughness: 0.95 }), foam: std(COL.foam), gravel: std(COL.gravel, { roughness: 1 }),
    glass: std(COL.glass, { transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.1 }),
    insul: std(COL.insul, { roughness: 1 }), membrane: std(COL.membrane, { roughness: 0.8 }),
    fabric: std(COL.fabric, { roughness: 0.92, side: THREE.DoubleSide, map: opts.fabricTex || null }),
    trim: std(COL.trim), pine: std(COL.pine, { side: THREE.DoubleSide }), stove: std(COL.stove, { roughness: 0.5, metalness: 0.4 }),
    door: std(COL.door), pad: std(COL.pad, { roughness: 1 })
  };
  const lathe = (pts, segs, rotY) => { const geo = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), segs); if (rotY) geo.rotateY(rotY); return geo; };

  // ---------- site (slab, foam, gravel, PEX)
  add(new THREE.CylinderGeometry(144, 144, 4, 64), M.slab, "SL", "site", 0, -2, 0);
  add(new THREE.CylinderGeometry(144, 144, 2, 64), M.foam, "XP", "site", 0, -5, 0);
  if (lod === "full") add(new THREE.CylinderGeometry(156, 156, 6, 64), M.gravel, "GR", "site", 0, -9, 0);
  if (lod === "full") {
    // counterflow double spiral, 24 in pitch each way, offset 12 in = 12 in between tubes
    const pts = [];
    const pitch = 24, rOut = 136, rIn = 20;
    const turns = (rOut - rIn) / pitch;
    const N = Math.round(turns * 80);
    for (let i = 0; i <= N; i++) { const t = i / N, a = t * turns * 2 * Math.PI, r = rOut - t * (rOut - rIn); pts.push(new THREE.Vector3(r * Math.sin(a), -2, r * Math.cos(a))); }
    for (let i = N; i >= 0; i--) { const t = i / N, a = t * turns * 2 * Math.PI, r = rOut - t * (rOut - rIn) - 12; pts.push(new THREE.Vector3(Math.max(r, 2) * Math.sin(a), -2, Math.max(r, 2) * Math.cos(a))); }
    const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.1);
    add(new THREE.TubeGeometry(curve, pts.length * 2, 0.4, 6, false), M.pex, "PX", "site");
  }

  // ---------- walls
  if (lod === "full") {
    const studH = 92.625;
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      const p = new THREE.Group(); p.position.set(APO * Math.sin(a), 0, APO * Math.cos(a)); p.rotation.y = a; g.add(p);
      const isDoor = k === 0, isWin = (k === 3 || k === 9);
      const xs = [];
      for (let i = 0; i < 5; i++) xs.push(-SIDE / 2 + 0.75 + i * (SIDE - 1.5) / 4);
      let studX = xs.slice();
      if (isDoor) studX = [xs[0], -21.25, 21.25, xs[4]];
      if (isWin) studX = [xs[0], xs[1], xs[3], xs[4]];
      studX.forEach(x => add(box(1.5, studH, 5.5), M.wood, "WS", "wood", x, 1.5 + studH / 2, -2.75, p));
      add(box(SIDE, 1.5, 5.5), M.wood, "SP", "wood", 0, 0.75, -2.75, p);
      add(box(SIDE, 1.5, 5.5), M.wood, "TP", "wood", 0, 94.125 + 0.75, -2.75, p);
      add(box(SIDE, 1.5, 5.5), M.wood, "TP", "wood", 0, 94.125 + 2.25, -2.75, p);
      if (isDoor) {
        [-19.75, 19.75].forEach(x => add(box(1.5, 81.5, 5.5), M.wood, "JK", "wood", x, 1.5 + 81.5 / 2, -2.75, p));
        add(box(42, 7.25, 3.5), M.wood, "HD", "wood", 0, 1.5 + 81.5 + 3.6, -2.75, p);
      }
      if (isWin) {
        add(box(34, 3, 5.5), M.wood, "HD", "wood", 0, 36 + 36 + 1.5 + 1.5, -2.75, p);
        add(box(1.5, 34 - 3, 5.5), M.wood, "CP", "wood", 0, 1.5 + 17, -2.75, p);
        add(box(1.5, 94.125 - 75 - 1, 5.5), M.wood, "CP", "wood", 0, 75 + 9, -2.75, p);
      }
      if (!isDoor && !isWin) { /* plain panel */ }
      // sheathing (skip the openings)
      add(box(SIDE, WALL_H, 0.4375), M.osb, "WH", "wood", 0, WALL_H / 2, 0.22, p);
      // insulation filling the bays
      add(box(SIDE - 3, studH, 5.4), M.insul, "IN", "insul", 0, 1.5 + studH / 2, -2.8, p).visible = true;
      // interior pine
      add(box(SIDE - 0.2, WALL_H, 0.75), M.pine, "TG", "trim", 0, WALL_H / 2, -5.9, p);
    }
    // house wrap
    add(lathe([[R + 0.8, 0], [R + 0.8, WALL_H]], 12, Math.PI / 12), M.membrane, "WB", "membrane", 0, 0, 0).material = std(0x2f3438, { roughness: 0.8, side: THREE.DoubleSide });
  }

  // fabric walls + base band (also used by the walkthrough)
  const rWall = (APO + 0.4 + 0.6) / Math.cos(Math.PI / 12);
  add(lathe([[rWall, 12], [rWall, WALL_H + 1]], 12, Math.PI / 12), M.fabric, "FB", "fabric", 0, 0, 0);
  add(lathe([[rWall + 0.3, 0], [rWall + 0.3, 12], [rWall - 0.4, 12]], 12, Math.PI / 12), M.trim, "TM", "trim", 0, 0, 0);

  {
    [0, 3, 9].forEach(k => {
      const a = k * Math.PI / 6;
      const p = new THREE.Group(); p.position.set((APO + 1.2) * Math.sin(a), 0, (APO + 1.2) * Math.cos(a)); p.rotation.y = a; g.add(p);
      if (k === 0) {
        add(box(42, 84, 1.5), M.trim, "DR", "wood", 0, 1.5 + 42, 0, p);
        add(box(36, 80, 2.5), M.door, "DR", "wood", 0, 1.5 + 40, 0.4, p);
        add(box(1.4, 1.4, 4), M.steel, "DR", "steel", 12, 1.5 + 38, 1.2, p);
        add(box(60, 3, 24), M.slab, "SL", "site", 0, 1.5, 14, p);   // front step
      } else {
        add(box(34, 42, 1.5), M.trim, "WN", "wood", 0, 36 + 18 + 1.5, 0, p);
        add(box(28, 36, 2), M.glass, "WN", "glass", 0, 36 + 18 + 1.5, 0.4, p);
      }
    });
  }

  // ---------- roof
  const reA = 130, reB = RING_R + 2;
  const t0 = 7.25 + 0.3125;                // rafter depth + deck half
  const tc = Math.cos(TH), ts = Math.sin(TH);
  const roofPt = (r, off) => [r + off * ts, wallY(r) + off * tc];
  const dk = [roofPt(reA, t0), roofPt(reB, t0)];
  add(lathe(dk, 24), std(COL.osb, { side: THREE.DoubleSide }), "RD", "wood");
  const fab = [roofPt(reA, t0 + 1.5), roofPt(reB, t0 + 1.5)];
  add(lathe(fab, 24), M.fabric, "FB", "fabric");
  if (lod === "full") {
    const mem = [roofPt(reA, t0 + 0.7), roofPt(reB, t0 + 0.7)];
    add(lathe(mem, 24), std(0x2f3438, { roughness: 0.8, side: THREE.DoubleSide }), "WB", "membrane");
    const und = [roofPt(reA - 8, 0.2), roofPt(reB, 0.2)];
    add(lathe(und, 24), M.pine, "TG", "trim");
    // roof bay insulation as a thin shell between rafters and underside
    add(lathe([roofPt(reA - 10, 1.0), roofPt(reB, 1.0)].map(([a, b]) => [a, b + 2.5]), 24), M.insul, "IN", "insul");
  }
  // eave fascia
  add(lathe([[reA + 1.2, wallY(reA) - 1 + 7.25 + 2], [reA + 1.2, wallY(reA) - 8 + 7.25], [reA - 0.8, wallY(reA) - 8 + 7.25]], 24), M.trim, "TM", "trim");

  if (lod === "full") {
    // rafters
    const L = Math.hypot(reA - RING_R, (reA - RING_R) * PITCH);
    const rm = (reA + RING_R) / 2;
    for (let j = 0; j < 24; j++) {
      const b = j * Math.PI / 12;
      const grp = new THREE.Group(); grp.rotation.y = b; g.add(grp);
      const ym = wallY(rm) + 3.625 * tc, rr = rm + 3.625 * ts;
      const m = add(box(1.5, 7.25, L), M.wood, "RF", "wood", 0, ym, rr, grp);
      m.rotation.x = TH;
      // ties at each end
      [reA - 8, RING_R + 6].forEach(r => { const t = add(box(3, 1, 4), M.steel, "RT", "steel", 0, wallY(r) + 7.25 * tc + 0.6, r + 7.25 * ts, grp); t.rotation.x = TH; });
    }
    // compression ring
    add(lathe([[18, 0], [24, 0], [24, 4.5], [18, 4.5]], 36), M.wood, "CR", "wood", 0, wallY(RING_R) + 0.5, 0);
    // tension cable
    const tor = add(new THREE.TorusGeometry(rWall + 1.2, 0.35, 8, 96), M.steel, "TR", "steel", 0, WALL_H - 2, 0); tor.rotation.x = Math.PI / 2;
    [0.3, 0.3 + Math.PI].forEach(a => add(box(6, 2, 2), M.steel, "TR", "steel", (rWall + 1.5) * Math.sin(a), WALL_H - 2, (rWall + 1.5) * Math.cos(a)));
  }

  // skylight curb + dome
  const topY = wallY(RING_R) + 5;
  add(lathe([[18, 0], [20, 0], [20, 6], [18, 6]], 36), M.trim, "SK", "glass", 0, topY, 0);
  const dome = add(new THREE.SphereGeometry(19, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.glass, "SK", "glass", 0, topY + 6, 0);
  dome.scale.y = 0.5; dome.castShadow = false;
  // chimney (visible in both lods) and stove
  const sx = -30, sz = -50;
  const rr = Math.hypot(sx, sz);
  const roofY = wallY(rr) + t0 + 1.5;
  const topCh = 192;
  add(new THREE.CylinderGeometry(4.2, 4.2, topCh - 30, 16), M.stove, "CH", "stove", sx, 30 + (topCh - 30) / 2, sz);
  add(new THREE.CylinderGeometry(6, 6, 3, 16), M.steel, "CH", "stove", sx, topCh + 1.5, sz);
  const fl = add(new THREE.ConeGeometry(9, 8, 16, 1, true), M.steel, "CH", "stove", sx, roofY + 4, sz);
  add(box(20, 30, 14), M.stove, "ST", "stove", sx, 15, sz);
  add(box(40, 1.2, 40), M.pad, "HP", "stove", sx, 0.6, sz);
  if (lod === "shell") {
    // simple pine interior for the walkthrough
    add(lathe([[(APO - 5.5) / Math.cos(Math.PI / 12), 0], [(APO - 5.5) / Math.cos(Math.PI / 12), WALL_H]], 12, Math.PI / 12), M.pine, "TG", "trim");
    add(lathe([roofPt(reA - 8, 0.2), roofPt(reB, 0.2)], 24), M.pine, "TG", "trim");
  }
  if (lod === "full") {
    // alarms on the wall
    const q = new THREE.Group(); q.position.set(0, 0, 0); g.add(q);
    [-1, 1].forEach(s => add(new THREE.CylinderGeometry(3, 3, 1.2, 14), std(0xffffff), "AL", "stove", s * 8, 84, -APO + 6.5).rotation.x = Math.PI / 2);
    // door set-in details (frame visible from outside)
  }
  g.scale.setScalar(IN);
  return { group: g, meshes, chimneyTop: new THREE.Vector3(sx * IN, topCh * IN, sz * IN) };
}
