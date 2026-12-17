"""Yurt, part by part, to the parts table (src/bom.js). Run:  blender -b --python cad/yurt_build.py
Writes cad/out/yurt_parts.glb (every part its own node with mark/group), yurt_finished.glb (merged for the walkthrough),
and yurt_check.json (modeled piece counts vs the parts table)."""
import bpy, bmesh, math, json, os, sys
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import *

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
lib.PARTS.clear(); lib.MATS.clear()

# ------------------------------------------------------------------ constants (inches)
R = 120.0
D15 = math.radians(15)
APO = R * math.cos(D15)                 # 115.911 face distance
T15 = math.tan(D15)
WALL_H = 97.125
PITCH = 0.5
TH = math.atan(PITCH)
CT, ST_ = math.cos(TH), math.sin(TH)
RING_R = 24.0
RAF_V = 7.25 / CT                       # vertical depth of a 2x8 on the slope
WO, WI = APO * T15, (APO - 5.5) * T15   # half widths at outer face / inner face of the 5.5 in wall


def yb(r):                              # rafter underside, through the plate top at a face center
    return WALL_H - (r - APO) * PITCH


SX, SZ = -37.8, -49.1                   # stove and chimney, centered in a roof bay (217.5 deg, 62 in from center)
CH_ANG = math.atan2(SX, SZ)
CH_R = math.hypot(SX, SZ)

from mats import M_


def PM(k):
    a = math.radians(30 * k)
    return T(APO * math.sin(a), 0, APO * math.cos(a)) @ Ry(a)


def bx(name, size, M, m, mark, group="wood", bevel=0.04, grain=None, tile=24.0):
    v, f = box_geo(*size)
    if grain is None:
        grain = max(range(3), key=lambda i: size[i])
    return make(name, v, f, M, m, mark, group, bevel=bevel, grain=grain, tile=tile)


def combine(objs, name, mark, group):
    for o in objs:
        lib.unregister(o)
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        bpy.ops.object.join()
    o = objs[0]; o.name = name; o["mark"] = mark; o["group"] = group
    lib.PARTS.append((o, mark, group))
    return o


# ------------------------------------------------------------------ site: gravel, foam, slab, PEX
lathe("GR_gravel", [(0, -12), (156, -12), (156, -6), (0, -6)], 64, M_["gravel"], "GR", "site", tile=60)
lathe("XP_foam", [(0, -6), (144, -6), (144, -4), (0, -4)], 64, M_["foam"], "XP", "site", tile=60)
# slab with a small top chamfer and the front step landing, joined into one piece
slab = lathe("SL_slab", [(0, -4), (144, -4), (144, -0.9), (143.1, 0), (0, 0)], 96, M_["conc"], "SL", "site", tile=48)
step = bx("step", (60, 6, 26), T(0, -3 + 0.0, APO + 0.5 + 13 - 0.6) @ Rx(0), M_["conc"], "SL", "site", bevel=0.25, tile=48)
# step top flush with slab top (y=0): size 6 high centered at y=-3
combine([slab, step], "SL_slab", "SL", "site")

# PEX: counterflow double spiral, 12 in between tubes, starts at the back (-z)
pts = []
pitch, rOut, rIn = 24.0, 134.0, 20.0
turns = (rOut - rIn) / pitch
N = int(turns * 72)
off = math.pi
for i in range(N + 1):
    t = i / N; a = off + t * turns * 2 * math.pi; r = rOut - t * (rOut - rIn)
    pts.append((r * math.sin(a), -2.0, r * math.cos(a)))
for i in range(N, -1, -1):
    t = i / N; a = off + t * turns * 2 * math.pi; r = max(rOut - t * (rOut - rIn) - 12.0, 4.0)
    pts.append((r * math.sin(a), -2.0, r * math.cos(a)))
# leads: out the back to the valve box
sup = [(0, -2, -rOut)] + [(0, -2.0 - 6 * (j / 4), -rOut - 24 - j * 12) for j in range(0, 6)]
ret = [(-12, -2, -(rOut - 12))]
lead_a = [(0, -2, -rOut), (0, -3, -150), (0, -8, -172), (0, -8, -190)]
lead_b = [(0, -2, -(rOut - 12)) if False else (0, -2, -(rOut - 12))]
loop_pts = pts
px = tube("PX_loop", loop_pts, 0.32, M_["pex"], "PX", "site", segs=8)
# leads as separate short tubes combined into the same piece
la = tube("PX_lead_s", [(6, -2, -rOut + 0.5), (6, -3, -150), (6, -8, -172), (6, -8, -192)], 0.32, M_["pex"], "PX", "site", segs=8)
lb = tube("PX_lead_r", [(-6, -2, -(rOut - 12) - 0.0), (-6, -3, -150), (-6, -8, -172), (-6, -8, -192)], 0.32, M_["pexb"], "PX", "site", segs=8)
combine([px, la, lb], "PX_loop", "PX", "site")

# valve box (MF): two ball valves on the supply and return leads
vb = []
vb.append(bx("vb_box", (16, 10, 12), T(0, -8 + 0.0, -200), M_["galv"], "MF", "steel", bevel=0.2))
for s, mm in ((6, "pex"), (-6, "pexb")):
    vb.append(cyl("vb_body", 1.4, 4, (s, -8, -196), M_["brass"], "MF", "steel", axis="z", segs=16))
    vb.append(cyl("vb_stem", 0.35, 3, (s, -6.2, -196), M_["brass"], "MF", "steel", axis="y", segs=10))
    vb.append(bx("vb_handle", (4.5, 0.4, 1.0), T(s, -4.6, -196), M_["pex" if s > 0 else "pexb"], "MF", "steel", bevel=0.1))
combine(vb, "MF_valves", "MF", "steel")

# ------------------------------------------------------------------ walls: 12 panels
DOOR_W, DOOR_H = 38.0, 83.125
WIN_W, WIN_H, WIN_SILL = 29.0, 36.0, 36.0
STUD_H = 92.625
for k in range(12):
    A = PM(k)
    isD, isW = (k == 0), (k in (3, 9))
    # sill plate with miters; cut at the door
    gk_polys, sp_polys = [], []
    if isD:
        hw = DOOR_W / 2
        sp_polys = [[(-WI, -5.5), (-hw, -5.5), (-hw, 0), (-WO, 0)], [(hw, -5.5), (WI, -5.5), (WO, 0), (hw, 0)]]
    else:
        sp_polys = [[(-WI, -5.5), (WI, -5.5), (WO, 0), (-WO, 0)]]
    for i, poly in enumerate(sp_polys):
        prism(f"SP_{k}_{i}", poly, 0.0, 1.5, A, M_["pt"], "SP", "wood", bevel=0.04, grain=0)
        prism(f"GK_{k}_{i}", poly, -0.25, 0.0, A, M_["gasket"], "GK", "wood", bevel=0.0, grain=0)
    # top plates (two layers)
    poly = [(-WI, -5.5), (WI, -5.5), (WO, 0), (-WO, 0)]
    prism(f"TP1_{k}", poly, 94.125, 95.625, A, M_["wood"], "TP", "wood", bevel=0.04)
    prism(f"TP2_{k}", poly, 95.625, 97.125, A, M_["wood"], "TP", "wood", bevel=0.04)
    # studs
    def stud(name, x, y0, y1, mark="WS", m=M_["wood"], depth=5.5):
        bx(name, (1.5, y1 - y0, depth), A @ T(x, (y0 + y1) / 2, -depth / 2), m, mark, "wood")
    # mitered end studs
    for sgn in (-1, 1):
        pe = [(sgn * WI, -5.5), (sgn * WO, 0), (sgn * (WO - 1.5), 0), (sgn * (WI - 1.5), -5.5)]
        prism(f"WS_{k}_end{sgn}", pe, 1.5, 94.125, A, M_["wood"], "WS", "wood", bevel=0.04, grain=1)
    if isD:
        for sgn in (-1, 1):
            stud(f"WS_{k}_king{sgn}", sgn * 21.25, 1.5, 94.125)
            stud(f"JK_{k}_{sgn}", sgn * 19.75, 1.5, 1.5 + 83.125, "JK")
        bx(f"HD_{k}", (41.0, 9.5, 3.5), A @ T(0, 84.625 + 4.75, -2.75), M_["lvl"], "HD", "wood", bevel=0.05, grain=0)
    elif isW:
        for sgn in (-1, 1):
            stud(f"WS_{k}_king{sgn}", sgn * 16.75, 1.5, 94.125)
            stud(f"JK_{k}_{sgn}", sgn * 15.25, 1.5, 72.5, "JK")
        bx(f"WL_{k}", (32.0, 1.5, 5.5), A @ T(0, 34.5 + 0.75, -2.75), M_["wood"], "WL", "wood", grain=0)
        stud(f"CP_{k}_lo", 0, 1.5, 34.5, "CP"); stud(f"CP_{k}_hi", 0, 78.0, 94.125, "CP")
        bx(f"HD_{k}", (32.0, 5.5, 3.5), A @ T(0, 72.5 + 2.75, -2.75), M_["wood"], "HD", "wood", grain=0)
    else:
        for x in (-14.9, 0.0, 14.9):
            stud(f"WS_{k}_{x}", x, 1.5, 94.125)
    # anchors (2 per panel), between studs; door panel: outside the opening
    for x in ((-25.5, 25.5) if isD else (-7.45, 7.45)):
        parts = [cyl("an_stud", 0.25, 6.0, tuple((A @ Vector((x, 1.5 - 4.5 + 3.0 + 0.0, -2.75)))), M_["galv"], "AN", "steel", segs=12),
                 cyl("an_nut", 0.45, 0.4, tuple((A @ Vector((x, 1.5 + 0.2 + 0.0, -2.75)))), M_["galv"], "AN", "steel", segs=6),
                 cyl("an_washer", 0.85, 0.12, tuple((A @ Vector((x, 1.5 + 0.0 + 0.06, -2.75)))), M_["galv"], "AN", "steel", segs=16)]
        combine(parts, f"AN_{k}_{x}", "AN", "steel")

    # openings (cutters) in the panel frame
    cut = []
    if isD:
        cut.append(cutter(tuple(A @ Vector((0, 1.5 + DOOR_H / 2 - 0.0, 0))), (DOOR_W + 0.5, DOOR_H, 40)))
        cut[-1].matrix_world = Matrix.Identity(4)
        lib.bpy.data.objects.remove(cut[-1], do_unlink=True); cut = []
    # Create cutters through a rotated matrix so they follow the panel
    def pc(pos, size):
        v, f = box_geo(*size)
        Mx = A @ T(*pos)
        me = bpy.data.meshes.new("cutter")
        me.from_pydata([tuple(c * IN for c in tb(Mx @ Vector(p))) for p in v], [], f)
        o = bpy.data.objects.new("cutter", me); bpy.context.scene.collection.objects.link(o); return o
    def openings():
        if isD:
            return [pc((0, 1.5 + DOOR_H / 2, -2), (DOOR_W + 0.4, DOOR_H, 30))]
        if isW:
            return [pc((0, WIN_SILL + WIN_H / 2, -2), (WIN_W, WIN_H, 30))]
        return []
    # sheathing, wrap, interior boards, fabric: thin prisms with openings cut
    def sheet(name, z0, z1, y0, y1, m, mark, grp, bev=0.02):
        w0, w1 = (APO + z0) * T15, (APO + z1) * T15
        poly = [(-w0, z0), (w0, z0), (w1, z1), (-w1, z1)]
        o = prism(name, poly, y0, y1, A, m, mark, grp, bevel=bev, grain=1, tile=48)
        if isD or isW:
            boolean_cut(o, openings())
        return o
    sheet(f"WH_{k}", 0.0, 0.4375, 0.0, WALL_H, M_["osb"], "WH", "wood", 0.03)
    sheet(f"WB_{k}", 0.4375, 0.5375, 0.0, WALL_H + 0.5, M_["wrap"], "WB", "membrane", 0.0)
    sheet(f"FB_{k}", 0.6, 0.7, 12.0, WALL_H + 1.0, M_["fabric"], "FB", "fabric", 0.0)
    tg = sheet(f"TG_{k}", -6.25, -5.5, 0.0, WALL_H, M_["pine"], "TG", "trim", 0.0)
    # base band
    bandw0, bandw1 = (APO + 0.9) * T15, APO * T15
    prism(f"TM_band_{k}", [(-bandw1, 0.0), (bandw1, 0.0), (bandw0, 0.9), (-bandw0, 0.9)], 0.0, 12.0, A, M_["cedar"], "TM", "trim", bevel=0.06, grain=0, tile=24)
    # insulation batts in the bays
    def bat(name, x0, x1, y0, y1):
        if x1 - x0 < 0.5 or y1 - y0 < 0.5: return
        bx(name, (x1 - x0, y1 - y0, 5.4), A @ T((x0 + x1) / 2, (y0 + y1) / 2, -2.75), M_["wool"], "IN", "insul", bevel=0.0, tile=24)
    if isD:
        for s in (-1, 1):
            a, b = sorted([s * 22.0, s * 28.1]); bat(f"IN_{k}_{s}", a, b, 1.5, 94.125)
    elif isW:
        for s in (-1, 1):
            a, b = sorted([s * 17.5, s * 28.1]); bat(f"IN_{k}_{s}", a, b, 1.5, 94.125)
            a, b = sorted([s * 0.75, s * 16.0]); bat(f"IN_{k}_lo{s}", a, b, 1.5, 34.5); bat(f"IN_{k}_hi{s}", a, b, 78.0, 94.125)
    else:
        for (a, b) in ((-28.1, -15.65), (-14.15, -0.75), (0.75, 14.15), (15.65, 28.1)):
            bat(f"IN_{k}_{a}", a, b, 1.5, 94.125)

# ------------------------------------------------------------------ doors and windows (units set in the openings)
dk = PM(0)
door_parts = []
fw = 4.6   # jamb depth (through wall stud + sheathing)
dz = -2.6
door_parts.append(bx("jamb_l", (1.0, 80.5, fw), dk @ T(-18.25, 1.5 + 40.5, dz), M_["white"], "DR", "wood", bevel=0.03))
door_parts.append(bx("jamb_r", (1.0, 80.5, fw), dk @ T(18.25, 1.5 + 40.5, dz), M_["white"], "DR", "wood", bevel=0.03))
door_parts.append(bx("head", (37.5, 1.0, fw), dk @ T(0, 1.5 + 81.0, dz), M_["white"], "DR", "wood", bevel=0.03))
door_parts.append(bx("threshold", (37.5, 1.2, 6.0), dk @ T(0, 1.5 + 0.6, dz + 0.6), M_["galv"], "DR", "steel", bevel=0.08))
door_parts.append(bx("slab", (35.5, 79.0, 1.75), dk @ T(0, 1.5 + 1.2 + 39.5, -1.2), M_["door"], "DR", "wood", bevel=0.1, grain=1))
for i, (yy, hh) in enumerate(((22.0, 24.0), (58.0, 24.0))):
    door_parts.append(bx(f"panel{i}", (24.0, hh, 0.5), dk @ T(0, 1.5 + 1.2 + yy, -0.25 + 0.5), M_["door"], "DR", "wood", bevel=0.06, grain=1))
door_parts.append(bx("lite_frame", (10.0, 22.0, 0.6), dk @ T(0, 1.5 + 1.2 + 62.0, -0.2), M_["white"], "DR", "wood", bevel=0.06))
door_parts.append(bx("lite", (8.0, 20.0, 0.3), dk @ T(0, 1.5 + 1.2 + 62.0, -0.1), M_["glass"], "DR", "steel", bevel=0.0))
for yy in (12.0, 40.0, 70.0):
    door_parts.append(cyl("hinge", 0.35, 4.0, tuple(dk @ Vector((-17.8, 1.5 + 1.2 + yy, -0.2))), M_["brass"], "DR", "steel", axis="y", segs=12))
door_parts.append(cyl("knob_rose", 1.2, 0.5, tuple(dk @ Vector((14.5, 1.5 + 1.2 + 36.0, 0.9))), M_["brass"], "DR", "steel", axis="z", segs=20))
door_parts.append(cyl("knob", 0.9, 2.0, tuple(dk @ Vector((14.5, 1.5 + 1.2 + 36.0, 2.0))), M_["brass"], "DR", "steel", axis="z", segs=20))
door_parts.append(cyl("deadbolt", 0.8, 0.8, tuple(dk @ Vector((14.5, 1.5 + 1.2 + 46.0, 0.9))), M_["brass"], "DR", "steel", axis="z", segs=20))
combine(door_parts, "DR_door", "DR", "wood")

for k in (3, 9):
    Wk = PM(k)
    wp = []
    cy = WIN_SILL + WIN_H / 2
    fw2 = 4.4
    for sgn in (-1, 1):
        wp.append(bx("w_jamb", (0.9, WIN_H, fw2), Wk @ T(sgn * 13.75, cy, -2.5), M_["white"], "WN", "wood", bevel=0.03))
    wp.append(bx("w_head", (28.0, 0.9, fw2), Wk @ T(0, WIN_SILL + WIN_H - 0.45, -2.5), M_["white"], "WN", "wood", bevel=0.03))
    wp.append(bx("w_sill", (28.0, 0.9, fw2 + 1.0), Wk @ T(0, WIN_SILL + 0.45, -2.0), M_["white"], "WN", "wood", bevel=0.03))
    wp.append(bx("w_sash_mid", (0.9, WIN_H - 3, 1.2), Wk @ T(0, cy, -1.5), M_["white"], "WN", "wood", bevel=0.03))
    wp.append(bx("w_glass_l", (12.2, WIN_H - 3, 0.35), Wk @ T(-6.9, cy, -1.5), M_["glass"], "WN", "steel", bevel=0.0))
    wp.append(bx("w_glass_r", (12.2, WIN_H - 3, 0.35), Wk @ T(6.9, cy, -1.5), M_["glass"], "WN", "steel", bevel=0.0))
    wp.append(cyl("w_latch", 0.4, 0.8, tuple(Wk @ Vector((0, cy, -0.5))), M_["brass"], "WN", "steel", axis="z", segs=10))
    combine(wp, f"WN_window_{k}", "WN", "wood")

# casings (trim around the openings, on the fabric)
for k, (cx, cw, ch, y0) in ((0, (0, DOOR_W, DOOR_H + 1.5, 0.0)), (3, (0, WIN_W, WIN_H, WIN_SILL)), (9, (0, WIN_W, WIN_H, WIN_SILL))):
    Wk = PM(k)
    zc = 0.9
    top = y0 + ch + (1.5 if k == 0 else 0) if k != 0 else 1.5 + DOOR_H
    if k == 0:
        yb0, yt0 = 0.0, 1.5 + DOOR_H + 0.2
    else:
        yb0, yt0 = y0, y0 + ch
    wC = cw / 2 + 2.2
    for sgn in (-1, 1):
        bx(f"TM_case_{k}_{sgn}", (3.5, yt0 - yb0 + 3.5, 1.1), Wk @ T(sgn * (cw / 2 + 1.1 + 0.3), (yb0 + yt0) / 2 + 0.2 + (1.75 if k else 0.8), zc), M_["cedar"], "TM", "trim", bevel=0.06, grain=1)
    bx(f"TM_head_{k}", (cw + 7.2, 3.5, 1.1), Wk @ T(0, yt0 + 1.75, zc), M_["cedar"], "TM", "trim", bevel=0.06, grain=0)
    if k:
        bx(f"TM_sill_{k}", (cw + 7.2, 1.5, 2.2), Wk @ T(0, yb0 - 0.75, zc + 0.5), M_["cedar"], "TM", "trim", bevel=0.06, grain=0)

# corner ties (straps across each vertex at the top of the wall, under the wrap)
for k in range(12):
    ang = math.radians(15 + 30 * k)
    pieces = []
    for s in (-1, 1):
        a2 = math.radians(30 * (k + (0 if s < 0 else 1)))
        face = PM(k if s < 0 else (k + 1) % 12)
        # strap lies on the OSB face, 6 in from the vertex along that face
        xs = (WO + 0.3) * (1 if s < 0 else -1)   # vertex end of this face in panel coords
        cx = xs - 3.2 * (1 if s < 0 else -1)
        pieces.append(bx("tt", (6.4, 12.0, 0.125), face @ T(cx, 88.0, 0.4375 + 0.06), M_["galv"], "TT", "steel", bevel=0.02, grain=0))
    combine(pieces, f"TT_{k}", "TT", "steel")

# ------------------------------------------------------------------ eave tension ring (cable, turnbuckles, clamps)
cp = []
Rc = (APO + 0.62) / math.cos(D15)
cab = [(Rc * math.sin(math.radians(15 + 30 * k)), 95.0, Rc * math.cos(math.radians(15 + 30 * k))) for k in range(12)]
cp.append(tube("cable", cab, 0.18, M_["galv"], "TR", "steel", segs=8, closed=True))
for k in (0, 6):  # turnbuckles at the middle of faces 0.. use face centers 3 and 9 (opposite, away from the door)
    pass
for k in (4, 10):
    Fk = PM(k) @ T(0, 95.0, 0.62)
    cp.append(cyl("tb_body", 0.55, 8.0, tuple(Fk @ Vector((0, 0, 0))), M_["galv"], "TR", "steel", axis="x", segs=12).copy() if False else cyl("tb_body", 0.55, 8.0, tuple(Fk @ Vector((0, 0, 0))), M_["galv"], "TR", "steel", axis="x", segs=12))
    for s in (-1, 1):
        cp.append(cyl("tb_eye", 0.3, 2.0, tuple(Fk @ Vector((s * 4.9, 0, 0))), M_["galv"], "TR", "steel", axis="x", segs=8))
for k in (4, 10):
    for s in (-1, 1):
        for j in (0, 1):
            Fk = PM(k) @ T(s * (8.0 + j * 2.6), 95.0, 0.62)
            cp.append(bx("clamp", (1.6, 1.1, 0.9), Fk, M_["galv"], "TR", "steel", bevel=0.1, grain=0))
combine(cp, "TR_cable", "TR", "steel")

# ------------------------------------------------------------------ roof
def rpt(r, beta, y, w=0.0):
    return (r * math.sin(beta) + w * math.cos(beta), y, r * math.cos(beta) - w * math.sin(beta))


def r_out(beta):
    d = (beta + math.radians(15)) % math.radians(30) - math.radians(15)
    return APO / math.cos(d)


RAF_TAIL = 130.0
for j in range(24):
    b = math.radians(15 * j)
    ro = r_out(b)
    yb_ = lambda r: yb(r)
    prof = [(RING_R, yb(RING_R)), (APO, WALL_H), (ro, WALL_H), (ro, yb(ro)), (RAF_TAIL, yb(RAF_TAIL)), (RAF_TAIL, yb(RAF_TAIL) + RAF_V), (RING_R, yb(RING_R) + RAF_V)]
    # drop duplicate points when the seat has zero length
    clean = [prof[0]]
    for p in prof[1:]:
        if abs(p[0] - clean[-1][0]) > 1e-6 or abs(p[1] - clean[-1][1]) > 1e-6:
            clean.append(p)
    n = len(clean)
    v = [rpt(p[0], b, p[1], -0.75) for p in clean] + [rpt(p[0], b, p[1], 0.75) for p in clean]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    for i in range(n):
        f.append((i, (i + 1) % n, n + (i + 1) % n, n + i))
    make(f"RF_{j}", v, f, None, M_["wood"], "RF", "wood", bevel=0.04, grain=0)
    # rafter ties: one at the plate, one at the ring
    for (r_, ang_) in ((ro - 3.0, 0), (RING_R + 5.0, 0)):
        yy = yb(r_) + RAF_V + 0.07 if r_ > 100 else yb(r_) + RAF_V + 0.07
        t = bx("rt", (3.0, 0.14, 5.0), T(*rpt(r_, b, yy, 0.0)) @ Ry(b) @ Rx(TH), M_["galv"], "RT", "steel", bevel=0.02, grain=2)

# compression ring: 3 layers of 12 sectors, staggered 10 deg
rv, rf = [], []
for layer in range(3):
    y0 = yb(RING_R) + layer * 1.5
    for s in range(12):
        a0 = math.radians(30 * s + 10 * layer + 0.15); a1 = math.radians(30 * (s + 1) + 10 * layer - 0.15)
        base = len(rv)
        for rr in (18.0, 24.0):
            for a in (a0, a1):
                for yy in (y0, y0 + 1.5):
                    rv.append((rr * math.sin(a), yy, rr * math.cos(a)))
        # corners index: (rr,a,yy) -> base + rr_i*4 + a_i*2 + y_i
        def I(ri, ai, yi): return base + ri * 4 + ai * 2 + yi
        rf += [(I(0, 0, 0), I(1, 0, 0), I(1, 1, 0), I(0, 1, 0)), (I(0, 0, 1), I(0, 1, 1), I(1, 1, 1), I(1, 0, 1)),
               (I(0, 0, 0), I(0, 0, 1), I(1, 0, 1), I(1, 0, 0)), (I(0, 1, 0), I(1, 1, 0), I(1, 1, 1), I(0, 1, 1)),
               (I(0, 0, 0), I(0, 1, 0), I(0, 1, 1), I(0, 0, 1)), (I(1, 0, 0), I(1, 0, 1), I(1, 1, 1), I(1, 1, 0))]
# the faces above are per-sector solids; auto-flip is per object, so verify orientation sector by sector
fixed = []
for si in range(0, len(rf), 6):
    grp = rf[si:si + 6]
    vol = 0.0
    for fc in grp:
        for i in range(1, len(fc) - 1):
            vol += Vector(rv[fc[0]]).dot(Vector(rv[fc[i]]).cross(Vector(rv[fc[i + 1]])))
    fixed += [tuple(reversed(fc)) for fc in grp] if vol < 0 else grp
make("CR_ring", rv, fixed, None, M_["wood"], "CR", "wood", bevel=0.0, grain=0, solid=False)


def top_pt(r, beta, w=0.0, off=0.0):
    """point on the plane `off` inches (perpendicular) above the rafter top surface"""
    y = yb(r) + RAF_V + off / CT
    rr = r + off * ST_
    return rpt(rr, beta, y, w)


def under_pt(r, beta, w=0.0, off=0.0):
    """point `off` inches below the rafter underside"""
    return rpt(r - off * ST_, beta, yb(r) - off / CT, w)


def gore(name, r0, r1, g, o0, o1, m, mark, grp, frame="top", gap=0.06, tile=48.0):
    """Trapezoid plate between rafter centers g and g+1, from perpendicular offset o0 to o1."""
    b0, b1 = math.radians(15 * g), math.radians(15 * (g + 1))
    fn = top_pt if frame == "top" else under_pt
    pts = []
    for off in (o0, o1):
        for (r, b) in ((r0, b0), (r1, b0), (r1, b1), (r0, b1)):
            pts.append(fn(r, b, 0.0, off))
    # pull the side edges in by `gap`
    c = Vector((0, 0, 0))
    def shrink(p, i):
        return p
    v = pts
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return make(name, v, f, None, m, mark, grp, bevel=0.0, grain=1, tile=tile)


def chimney_cut(o, r=6.0, h=40):
    c = bpy.data.objects.new("c", bpy.data.meshes.new("c"))
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=r * IN, radius2=r * IN, depth=h * IN)
    bm.to_mesh(c.data); bm.free(); bpy.context.scene.collection.objects.link(c)
    # vertical cylinder at the chimney plan position, blender coords
    c.location = (SX * IN, -SZ * IN, 150 * IN)
    boolean_cut(o, [c])


RING_OUT = 22.0
for g in range(24):
    cutme = (g == int(round((math.degrees(CH_ANG) % 360 - 7.5) / 15)) % 24)
    d = gore(f"RD_{g}", RING_OUT, 130.0, g, 0.0, 0.625, M_["ply"], "RD", "wood")
    w = gore(f"WB_roof_{g}", RING_OUT, 130.0, g, 0.65, 0.75, M_["iw"], "WB", "membrane", tile=96)
    fb = gore(f"FB_roof_{g}", RING_OUT, 131.0, g, 0.85, 0.95, M_["fabric"], "FB", "fabric", tile=48)
    t = gore(f"TG_roof_{g}", 25.0, 126.0, g, 0.0, 0.75, M_["pine"], "TG", "trim", frame="under", tile=48)
    # insulation between the rafters
    b0, b1 = math.radians(15 * g), math.radians(15 * g + 15)
    bm_ = b0 + (b1 - b0) / 2
    iv = []
    for r in (26.0, 128.0):
        hw = r * math.tan(math.radians(7.5)) * 0.97 - 0.75 - 0.2
        for sgn in (-1, 1):
            for yy in (yb(r) + 0.2, yb(r) + RAF_V - 0.2):
                iv.append(rpt(r, bm_, yy, sgn * hw))
    # order: (r26,-,lo) (r26,-,hi) (r26,+,lo) (r26,+,hi) (r128,...)
    f = [(0, 2, 6, 4), (1, 5, 7, 3), (0, 4, 5, 1), (2, 3, 7, 6), (0, 1, 3, 2), (4, 6, 7, 5)]
    ins = make(f"IN_roof_{g}", iv, f, None, M_["wool"], "IN", "insul", bevel=0.0, grain=1)
    if cutme:
        for o in (d, w, fb, t, ins):
            chimney_cut(o, 6.0 if o is not ins else 5.0)

# eave fascia, drip edge
fas = lathe("TM_fascia", [(RAF_TAIL + 1.6, yb(RAF_TAIL) - 1.0), (RAF_TAIL + 1.6, yb(RAF_TAIL) + RAF_V + 2.0), (RAF_TAIL + 0.6, yb(RAF_TAIL) + RAF_V + 2.0)], 48, M_["cedar"], "TM", "trim", tile=48)
# skylight curb and dome
curb = []
for (r_in, r_out_, y0, y1) in ((18.0, 22.0, yb(RING_R) + 4.5, yb(RING_R) + 13.0),):
    cv, cf = [], []
    seg = 36
    for s in range(seg):
        a = 2 * math.pi * s / seg
        for rr, yy in ((r_in, y0), (r_out_, y0), (r_out_, y1), (r_in, y1)):
            cv.append((rr * math.sin(a), yy, rr * math.cos(a)))
    for s in range(seg):
        s2 = (s + 1) % seg
        for i in range(4):
            j = (i + 1) % 4
            cf.append((s * 4 + i, s2 * 4 + i, s2 * 4 + j, s * 4 + j))
    curb.append(make("curb", cv, cf, None, M_["pt"], "SK", "wood", grain=0, smooth=False, solid=False))
dome_y = yb(RING_R) + 13.0
dv, df = [], []
nseg, nrings = 36, 8
for ri in range(nrings + 1):
    ph = (math.pi / 2) * ri / nrings
    for s in range(nseg):
        a = 2 * math.pi * s / nseg
        dv.append((19.5 * math.cos(ph) * math.sin(a), dome_y + 0.4 + 9.0 * math.sin(ph), 19.5 * math.cos(ph) * math.cos(a)))
for ri in range(nrings):
    for s in range(nseg):
        s2 = (s + 1) % nseg
        df.append((ri * nseg + s, ri * nseg + s2, (ri + 1) * nseg + s2, (ri + 1) * nseg + s))
curb.append(make("dome", dv, df, None, M_["acrylic"], "SK", "glass", smooth=True, solid=False))
curb.append(lathe("flange", [(19.5, dome_y), (22.8, dome_y), (22.8, dome_y + 0.6), (19.5, dome_y + 0.6)], 36, M_["galv"], "SK", "steel"))
combine(curb, "SK_skylight", "SK", "glass")

# ------------------------------------------------------------------ stove, chimney, hearth, alarms
Pst = Vector((SX, 0, SZ))
yaw_st = CH_ANG
stv = []
stv.append(bx("hearth_cement", (40, 0.6, 40), T(SX, 0.3, SZ) @ Ry(0), M_["tile"], "HP", "stove", bevel=0.1, tile=24))
hp = bx("hearth_tile", (38, 0.5, 38), T(SX, 0.85, SZ), M_["tile"], "HP", "stove", bevel=0.1, tile=12)
combine([lib.PARTS[-2][0], hp], "HP_pad", "HP", "stove")
SY0 = 1.1
stp = []
stp.append(bx("stove_body", (20, 18, 14), T(SX, SY0 + 6.0 + 9.0, SZ), M_["black"], "ST", "stove", bevel=0.3))
stp.append(bx("stove_top", (21.5, 0.8, 15.5), T(SX, SY0 + 6.0 + 18.4, SZ), M_["black"], "ST", "stove", bevel=0.2))
stp.append(bx("stove_base", (19, 1.0, 13), T(SX, SY0 + 5.5, SZ), M_["black"], "ST", "stove", bevel=0.2))
for dx in (-8.5, 8.5):
    for dz_ in (-5.5, 5.5):
        stp.append(cyl("leg", 0.7, 6.0, (SX + dx, SY0 + 2.8, SZ + dz_), M_["black"], "ST", "stove", segs=10))
stp.append(bx("door_frame", (11, 9, 0.5), T(SX, SY0 + 6.0 + 9.0, SZ + 7.1), M_["black"], "ST", "stove", bevel=0.1))
stp.append(bx("door_glass", (8.6, 6.6, 0.2), T(SX, SY0 + 6.0 + 9.0, SZ + 7.4), M_["glass"], "ST", "steel", bevel=0.0))
stp.append(cyl("handle", 0.3, 4.0, (SX + 5.8, SY0 + 6.0 + 9.0, SZ + 7.8), M_["brass"], "ST", "stove", axis="y", segs=8))
stp.append(cyl("flue_collar", 3.2, 2.5, (SX, SY0 + 6.0 + 19.0 + 1.25, SZ), M_["black"], "ST", "stove", segs=24))
combine(stp, "ST_stove", "ST", "stove")
base_y = SY0 + 6.0 + 19.0
# chimney: stovepipe, class A sections with bands, roof support box, flashing, storm collar, cap
ch = []
ch.append(cyl("pipe_single", 3.0, 26.0, (SX, base_y + 13.0, SZ), M_["black"], "CH", "stove", segs=24))
roof_y = yb(CH_R) + RAF_V + 1.0 / CT
ceil_y = yb(CH_R) - 0.75 / CT
ch.append(cyl("ceiling_collar", 5.2, 1.2, (SX, ceil_y - 0.1, SZ), M_["galv"], "CH", "stove", segs=24))
ch.append(cyl("pipe_a", 4.0, roof_y + 6 - (base_y + 26.0), (SX, (base_y + 26.0 + roof_y + 6) / 2, SZ), M_["galv"], "CH", "stove", segs=24))
top_y = 192.0
ch.append(cyl("pipe_b", 4.0, top_y - (roof_y + 6), (SX, (top_y + roof_y + 6) / 2, SZ), M_["galv"], "CH", "stove", segs=24))
for yy in (base_y + 26.0, roof_y + 6, 150.0, 175.0, top_y - 2):
    ch.append(cyl("band", 4.3, 1.2, (SX, yy, SZ), M_["galv"], "CH", "stove", segs=24))
ch.append(cyl("flashing", 5.0, 6.0, (SX, roof_y + 2.0, SZ), M_["galv"], "CH", "stove", segs=24, r2=11.0, cap=False))
ch.append(cyl("storm_collar", 4.6, 1.5, (SX, roof_y + 8.5, SZ), M_["black"], "CH", "stove", segs=24))
ch.append(cyl("cap_base", 4.4, 3.0, (SX, top_y + 1.5, SZ), M_["galv"], "CH", "stove", segs=24))
ch.append(cyl("cap_cone", 6.0, 3.0, (SX, top_y + 4.5, SZ), M_["galv"], "CH", "stove", segs=24, r2=0.6))
combine(ch, "CH_chimney", "CH", "stove")
for i, (ax, az) in enumerate(((-45.0, -APO + 4.0), (45.0, -APO + 4.0))):
    pa = [cyl("alarm", 2.8, 1.1, (ax, 84.0, az + 0.0), M_["white"], "AL", "stove", axis="z", segs=24),
          cyl("alarm_led", 0.25, 0.3, (ax + 1.4, 84.0, az + 0.7), M_["fork"], "AL", "stove", axis="z", segs=8)]
    combine(pa, f"AL_{i}", "AL", "stove")

# ------------------------------------------------------------------ furnishings (group FU; not in the kit)
fu = []
def bedpiece(name, size, pos, m, rot=None, bev=0.1):
    return bx(name, size, T(*pos) @ (rot if rot is not None else Matrix.Identity(4)), m, "FU", "furniture", bevel=bev)
BX0, BZ0 = 52.0, -40.0   # bed center (+x side, back)
fu += [bedpiece("bed_post", (3, 20, 3), (BX0 + s1 * 19, 10, BZ0 + s2 * 38), M_["wood"]) for s1 in (-1, 1) for s2 in (-1, 1)]
fu += [bedpiece("bed_rail_l", (2, 6, 78), (BX0 + s1 * 19, 12, BZ0), M_["wood"]) for s1 in (-1, 1)]
fu += [bedpiece("bed_rail_e", (36, 6, 2), (BX0, 12, BZ0 + s2 * 38), M_["wood"]) for s2 in (-1, 1)]
fu += [bedpiece("bed_slat", (36, 0.8, 3), (BX0, 9.5, BZ0 - 34 + 6 * i), M_["wood"], bev=0.05) for i in range(12)]
fu += [bedpiece("mattress", (36, 8, 76), (BX0, 15.0, BZ0), M_["linen"], bev=1.0)]
fu += [bedpiece("blanket", (37, 1.2, 50), (BX0, 19.4, BZ0 + 12), M_["blanket"], bev=0.5)]
fu += [bedpiece("pillow", (22, 4, 12), (BX0, 20.5, BZ0 - 30), M_["linen"], bev=1.6)]
combine(fu, "FU_bed", "FU", "furniture")
TX, TZ = 44.0, 28.0
ft = [cyl("table_top", 16.0, 1.5, (TX, 29.0, TZ), M_["wood"], "FU", "furniture", segs=32, bevel=0.1)]
ft += [cyl("table_leg", 1.4, 28.0, (TX + 9 * math.cos(a), 14.0, TZ + 9 * math.sin(a)), M_["wood"], "FU", "furniture", segs=12) for a in (0.3, 0.3 + 2.094, 0.3 + 4.188)]
combine(ft, "FU_table", "FU", "furniture")
for i, (sx_, sz_) in enumerate(((TX - 24, TZ + 4), (TX + 4, TZ + 26), (TX + 14, TZ - 22))):
    st = [cyl("stool_top", 7.0, 1.4, (sx_, 17.5, sz_), M_["wood"], "FU", "furniture", segs=24, bevel=0.1)]
    st += [cyl("stool_leg", 0.9, 17.0, (sx_ + 4.2 * math.cos(a), 8.5, sz_ + 4.2 * math.sin(a)), M_["wood"], "FU", "furniture", segs=10) for a in (0.5, 0.5 + 2.094, 0.5 + 4.188)]
    combine(st, f"FU_stool_{i}", "FU", "furniture")
lathe("FU_rug", [(0, 1.15), (40, 1.15), (40.2, 1.45), (0, 1.45)], 48, M_["rug"], "FU", "furniture", tile=40)
lm = [cyl("lamp_cord", 0.12, 32.0, (0, 160.0 - 0.0, 22), M_["black"], "FU", "furniture", segs=6),
      cyl("lamp_shade", 4.5, 5.0, (0, 143.0, 22), M_["lamp"], "FU", "furniture", segs=20, r2=2.2)]
combine(lm, "FU_lamp", "FU", "furniture")

# ------------------------------------------------------------------ piece counts vs the parts table
EXPECT = {"GR": 1, "XP": 1, "SL": 1, "PX": 1, "MF": 1, "SP": 13, "GK": 13, "AN": 24, "WS": 57, "JK": 6, "CP": 4, "HD": 3, "WL": 2, "TP": 24,
          "TT": 12, "TR": 1, "RF": 24, "RT": 48, "CR": 1, "SK": 1, "RD": 24, "WH": 12, "DR": 1, "WN": 2, "ST": 1, "CH": 1, "HP": 1, "AL": 2,
          "FB": 36}
counts = {}
for o, mk, gp in lib.PARTS:
    counts[mk] = counts.get(mk, 0) + 1
check = {k: {"expected": v, "modeled": counts.get(k, 0), "ok": counts.get(k, 0) == v} for k, v in EXPECT.items()}
extra = {k: v for k, v in counts.items() if k not in EXPECT}
tri = sum(len(o.data.polygons) for o, _, _ in lib.PARTS)
json.dump({"counts": check, "other": extra, "faces": tri, "parts": len(lib.PARTS)}, open(os.path.join(OUT, "yurt_check.json"), "w"), indent=1)
print("CHECK", json.dumps({k: (v["expected"], v["modeled"]) for k, v in check.items() if not v["ok"]}), "other", extra, "parts", len(lib.PARTS), "faces", tri)


# ------------------------------------------------------------------ export
def export(path, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_extras=True,
                              export_image_format="JPEG", export_jpeg_quality=82, export_apply=False,
                              export_materials="EXPORT", export_cameras=False, export_lights=False)


part_objs = [o for o, _, _ in lib.PARTS]
export(os.path.join(OUT, "yurt_parts.glb"), part_objs)

# finished: copies of the visible/inside parts merged by material
FINISHED = {"SL", "FB", "TM", "DR", "WN", "SK", "TG", "ST", "CH", "HP", "AL", "FU", "PX_none"}
dups = []
for o, mk, gp in lib.PARTS:
    if mk in FINISHED:
        d = o.copy(); d.data = o.data.copy(); bpy.context.scene.collection.objects.link(d); dups.append(d)
with bpy.context.temp_override(active_object=dups[0], selected_editable_objects=dups, selected_objects=dups):
    bpy.ops.object.join()
fin = dups[0]; fin.name = "yurt_finished"; fin["mark"] = "FINISHED"
# strip the mark props the copies carried: the merged node is one asset
export(os.path.join(OUT, "yurt_finished.glb"), [fin])
print("DONE", os.path.getsize(os.path.join(OUT, "yurt_parts.glb")), os.path.getsize(os.path.join(OUT, "yurt_finished.glb")))
