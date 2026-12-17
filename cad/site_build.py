"""Site structures for the walkthrough, built part by part (lumber, block, panels, hardware).
Each asset is built at the origin, base on y=0, front facing +z, merged by material into one node named after the asset.
Run: blender -b --python cad/site_build.py"""
import bpy, math, json, os, sys
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import *
from mats import M_

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
os.makedirs(OUT, exist_ok=True)
lib.PARTS.clear()
ASSETS = []


def B(name, size, pos, m, rot=None, bevel=0.05, grain=None, tile=24.0, mark="x", group="wood"):
    v, f = box_geo(*size)
    M = T(*pos) @ (rot if rot is not None else Matrix.Identity(4))
    if grain is None:
        grain = max(range(3), key=lambda i: size[i])
    return make(name, v, f, M, m, mark, group, bevel=bevel, grain=grain, tile=tile)


def C(name, r, h, pos, m, axis="y", segs=20, r2=None, bevel=0.0, cap=True, group="steel"):
    return cyl(name, r, h, pos, m, "x", group, axis=axis, segs=segs, r2=r2, bevel=bevel, cap=cap)


def PR(name, poly, y0, y1, M, m, bevel=0.04, grain=0, tile=24.0):
    return prism(name, poly, y0, y1, M, m, "x", "wood", bevel=bevel, grain=grain, tile=tile)


def begin():
    return len(lib.PARTS)


def finish(name):
    objs = [p[0] for p in lib.PARTS[begin.mark:]] if False else [p[0] for p in lib.PARTS[_start[0]:]]
    for o in objs:
        lib.unregister(o)
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        bpy.ops.object.join()
    o = objs[0]; o.name = name; o["mark"] = name; o["group"] = "asset"
    lib.PARTS.append((o, name, "asset"))
    ASSETS.append(o)
    return o


_start = [0]


def asset(name):
    _start[0] = len(lib.PARTS)

    class Ctx:
        def __enter__(s): return s
        def __exit__(s, *a):
            if a[0] is None:
                finish(name)
    return Ctx()


def gable_roof(w, d, h0, rise, over, m_panel, m_trim, m_rafter=None, rafters=True, ridge_dir="x", m_gable=None, inset=4.0):
    """Gable roof over a w x d plan (ridge along x). Returns nothing; adds rafters, deck, panels, ridge cap."""
    ang = math.atan2(rise, d / 2)
    L = math.hypot(d / 2 + over, rise * (d / 2 + over) / (d / 2))
    for s in (-1, 1):
        # deck + metal panel as slabs on the slope
        Mrot = T(0, h0 + rise / 2 - 0.0, s * (d / 4 + over / 2 - 0.0)) @ Rx(s * ang)
        B(f"roof_deck{s}", (w + 2 * over, 0.625, L), (0, 0, 0), M_["osb"], rot=None, bevel=0.0, tile=48) if False else None
        v, f = box_geo(w + 2 * over, 0.625, L)
        make(f"roof_deck{s}", v, f, Mrot, M_["osb"], "x", "wood", bevel=0.0, grain=0, tile=48)
        v, f = box_geo(w + 2 * over + 1, 0.2, L + 1)
        Mrot2 = T(0, h0 + rise / 2 + 0.45, s * (d / 4 + over / 2)) @ Rx(s * ang) @ T(0, 0.0, 0)
        # lift panel along the slope normal
        nrm = Vector((0, math.cos(ang), s * math.sin(ang)))
        Mrot2 = T(0, h0 + rise / 2, s * (d / 4 + over / 2)) @ T(*(nrm * 0.45)) @ Rx(s * ang)
        make(f"roof_panel{s}", v, f, Mrot2, m_panel, "x", "steel", bevel=0.05, grain=0, tile=36)
        if rafters:
            n = int(w / 24) + 1
            for i in range(n):
                x = -w / 2 + i * (w / (n - 1))
                v, f = box_geo(1.5, 5.5, L)
                Mr = T(x, h0 + rise / 2 - 3.0 * 0.9, s * (d / 4 + over / 2)) @ Rx(s * ang)
                make(f"rafter{s}{i}", v, f, Mr, m_rafter or M_["wood"], "x", "wood", bevel=0.04, grain=2)
        # ribs on the metal
        nr = int((w + 2 * over) / 12)
        for i in range(nr):
            x = -(w + 2 * over) / 2 + 6 + i * 12
            v, f = box_geo(0.9, 0.9, L)
            Mrb = T(0, h0 + rise / 2, s * (d / 4 + over / 2)) @ T(*(nrm * 0.95)) @ T(x, 0, 0) @ Rx(s * ang)
            make(f"rib{s}{i}", v, f, Mrb, m_panel, "x", "steel", bevel=0.0, grain=2)
    zb = d / 2 - inset
    for s_ in (-1, 1):
        xa, xb = s_ * (w / 2 - inset) - 0.5, s_ * (w / 2 - inset) + 0.5
        gv = [(xa, h0, -zb), (xa, h0, zb), (xa, h0 + rise - 1.5, 0), (xb, h0, -zb), (xb, h0, zb), (xb, h0 + rise - 1.5, 0)]
        gf = [(0, 2, 1), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)]
        make("gable_fill", gv, gf, Matrix.Identity(4), m_gable or m_panel, "x", "wood", bevel=0.0, grain=0, tile=48)
    B("ridge_cap", (w + 2 * over + 2, 1.4, 8.0), (0, h0 + rise + 0.75, 0), m_trim, bevel=0.2, group="steel")


def stud_wall(x0, z0, length, height, depth, along="x", spacing=16.0, m=None, mark_door=None):
    """Plates and studs of a straight wall from (x0,z0) running along x or z. Returns list of (center along, ...) not needed."""
    m = m or M_["wood"]
    n = int(length / spacing) + 1
    if along == "x":
        B("bplate", (length, 1.5, depth), (x0 + length / 2, 0.75, z0), m, bevel=0.03, grain=0)
        B("tplate1", (length, 1.5, depth), (x0 + length / 2, height - 2.25, z0), m, bevel=0.03, grain=0)
        B("tplate2", (length, 1.5, depth), (x0 + length / 2, height - 0.75, z0), m, bevel=0.03, grain=0)
        for i in range(n):
            x = x0 + 0.75 + i * (length - 1.5) / (n - 1)
            B("stud", (1.5, height - 4.5, depth), (x, 1.5 + (height - 4.5) / 2, z0), m, bevel=0.03, grain=1)
    else:
        B("bplate", (depth, 1.5, length), (x0, 0.75, z0 + length / 2), m, bevel=0.03, grain=2)
        B("tplate1", (depth, 1.5, length), (x0, height - 2.25, z0 + length / 2), m, bevel=0.03, grain=2)
        B("tplate2", (depth, 1.5, length), (x0, height - 0.75, z0 + length / 2), m, bevel=0.03, grain=2)
        for i in range(n):
            z = z0 + 0.75 + i * (length - 1.5) / (n - 1)
            B("stud", (depth, height - 4.5, 1.5), (x0, 1.5 + (height - 4.5) / 2, z), m, bevel=0.03, grain=1)


# ============================================================ bench: timber seat on two post legs
with asset("bench"):
    B("seat", (72, 3.0, 12), (0, 17.5, 0), M_["wood"], bevel=0.25, grain=0)
    for s in (-1, 1):
        B("leg_a", (3.5, 17, 3.5), (s * 26, 8.5, 4), M_["wood"], bevel=0.2, grain=1)
        B("leg_b", (3.5, 17, 3.5), (s * 26, 8.5, -4), M_["wood"], bevel=0.2, grain=1)
        B("cleat", (2.0, 3.5, 12), (s * 26, 14, 0), M_["wood"], bevel=0.1, grain=2)
    B("stretcher", (50, 1.5, 3.5), (0, 8, 0), M_["wood"], bevel=0.1, grain=0)
    for s in (-1, 1):
        for j in (-1, 1):
            C("bolt", 0.5, 0.5, (s * 26, 19.2, j * 3.5), M_["galv"], segs=6)

# ============================================================ fire pit: stone ring, gravel bed, grate
with asset("firepit"):
    n = 12
    for course, (rad, yy) in enumerate(((36.0, 3.5), (36.0, 10.5))):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * course) / n
            B("stone", (13.0, 7.0, 9.0), (rad * math.sin(a), yy, rad * math.cos(a)), M_["stone"], rot=Ry(a + 0.05 * (i % 3)), bevel=1.2, tile=18)
    C("gravel_bed", 31, 3, (0, 1.5, 0), M_["gravel"], segs=36, group="site")
    for i in range(3):
        a = i * 2.094
        C("grate_bar", 0.5, 56, (0, 14, 0), M_["black"], axis="x", segs=8).rotation_euler = (0, 0, 0)

# ============================================================ raised bed 3 x 8 ft: two courses of 2x6 cedar, 4x4 corners, soil
with asset("raisedbed"):
    Lh, Wh = 96.0, 36.0
    for yy in (2.75, 8.25):
        for s in (-1, 1):
            B("board_l", (Lh, 5.5, 1.5), (0, yy, s * (Wh / 2 - 0.75)), M_["cedar"], bevel=0.1, grain=0)
            B("board_e", (1.5, 5.5, Wh - 3.0), (s * (Lh / 2 - 0.75), yy, 0), M_["cedar"], bevel=0.1, grain=2)
    for sx in (-1, 1):
        for sz in (-1, 1):
            B("post", (3.5, 12, 3.5), (sx * (Lh / 2 - 1.75), 6, sz * (Wh / 2 - 1.75)), M_["cedar"], bevel=0.15, grain=1)
    B("soil", (Lh - 3.0, 10.0, Wh - 3.0), (0, 5.2, 0), M_["soil"], bevel=0.0, tile=36)
    B("cap_l", (Lh + 1.0, 1.0, 3.5), (0, 12.5, Wh / 2 + 0.25), M_["cedar"], bevel=0.1, grain=0) if False else None

# ============================================================ plant: stake, stem, leaves, fruit (tomato-like)
with asset("plant"):
    C("stake", 0.5, 30, (0, 15, 0), M_["wood"], segs=6, group="wood")
    C("stem", 0.35, 18, (0, 9, 0), M_["green"], segs=6, group="plant")
    rng = [(0, 6, 0.0), (1, 11, 1.2), (2, 15, 2.4), (3, 9, 3.6), (4, 13, 4.8), (5, 18, 6.0)]
    for i, yy, a in rng:
        for s in (-1, 1):
            lv, lf = [], []
            leaf = [(0, 0, 0), (3.2, 0.6, 1.4), (6.5, 0.4, 0.0), (3.2, 0.6, -1.4)]
            M2 = T(0.0, yy, 0.0) @ Ry(a + (0 if s > 0 else math.pi)) @ Rz(0.35)
            make("leaf", [(0, 0, 0), (3.2, 0.5, 1.5), (7.0, 0.7, 0.0), (3.2, 0.5, -1.5), (3.2, -0.2, 0)], [(0, 1, 2, 3), (0, 3, 2, 1)], M2, M_["green"], "x", "plant", bevel=0.0, grain=0, tile=8, solid=False)
    for (fx, fy, fz) in ((2.2, 10, 0.5), (-1.8, 8.5, 1.8), (0.5, 13.5, -2.1)):
        cyl("fruit", 1.1, 2.2, (fx, fy, fz), M_["fruit"], "x", "plant", segs=10, r2=0.9)

# ============================================================ picnic table
with asset("picnic"):
    for i in range(5):
        B("top", (72, 1.5, 3.5), (0, 29.5, -7.2 + i * 3.6), M_["wood"], bevel=0.1, grain=0)
    for s in (-1, 1):
        for i in range(2):
            B("seat", (72, 1.5, 3.5), (0, 17.5, s * 15.0 + (i - 0.5) * 3.6), M_["wood"], bevel=0.1, grain=0)
        B("leg_a", (3.5, 30, 1.5), (s * 26, 14.5, 14), M_["wood"], rot=Rx(0.25 * s), bevel=0.1, grain=1) if False else None
    for s in (-1, 1):
        for t in (-1, 1):
            B("leg", (1.5, 31, 3.5), (s * 26, 14.5, t * 9.0), M_["wood"], rot=Rx(t * 0.28), bevel=0.1, grain=1)
        B("brace", (1.5, 3.5, 40), (s * 26, 14, 0), M_["wood"], bevel=0.1, grain=2)

# ============================================================ fence section: 2 posts, 2 rails, 16 pickets
with asset("fence"):
    Lf = 96.0
    for s in (-1, 1):
        B("post", (3.5, 46, 3.5), (s * Lf / 2, 23, 0), M_["cedar"], bevel=0.15, grain=1)
        B("post_cap", (5.5, 1.0, 5.5), (s * Lf / 2, 46.5, 0), M_["cedar"], bevel=0.15, grain=0)
    for yy in (12.0, 30.0):
        B("rail", (Lf, 3.5, 1.5), (0, yy, -2.5), M_["cedar"], bevel=0.1, grain=0)
    n = 16
    for i in range(n):
        x = -Lf / 2 + 3.0 + i * (Lf - 6.0) / (n - 1)
        PR("picket", [(-1.75, 0.375), (1.75, 0.375), (1.75, -0.375), (-1.75, -0.375)], 3.0, 36.0, T(x, 0, 0.0), M_["cedar"], bevel=0.05, grain=1)

# ============================================================ sign post (4x4, cap, bracket)
with asset("signpost"):
    B("post", (3.5, 84, 3.5), (0, 42, 0), M_["wood"], bevel=0.15, grain=1)
    B("cap", (5.0, 1.2, 5.0), (0, 84.6, 0), M_["wood"], bevel=0.15, grain=0)
    C("bolt", 0.5, 1.0, (0, 70, 2.2), M_["galv"], axis="z", segs=6)
    C("bolt", 0.5, 1.0, (0, 56, 2.2), M_["galv"], axis="z", segs=6)

# ============================================================ gate post 8x8 with cap and base plate
with asset("gatepost"):
    B("post", (7.5, 168, 7.5), (0, 84, 0), M_["wood"], bevel=0.3, grain=1)
    B("cap", (10.0, 3.0, 10.0), (0, 169.5, 0), M_["wood"], bevel=0.3, grain=0)
    B("cap2", (7.0, 2.0, 7.0), (0, 172.5, 0), M_["wood"], bevel=0.3, grain=0)
    B("base", (11, 1.0, 11), (0, 0.5, 0), M_["galv"], bevel=0.1, group="steel")
    for sx in (-1, 1):
        for sz in (-1, 1):
            C("anchor_bolt", 0.5, 1.2, (sx * 4.2, 1.5, sz * 4.2), M_["galv"], segs=6)

# ============================================================ well: stone ring, timber frame, cedar roof, windlass, bucket
with asset("well"):
    n = 14
    for c in range(4):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * (c % 2)) / n
            B("stone", (15.0, 9.0, 10.0), (30.0 * math.sin(a), 4.5 + c * 9.0, 30.0 * math.cos(a)), M_["stone"], rot=Ry(a), bevel=1.4, tile=18)
    C("water", 25.0, 1.0, (0, 20.0, 0), M_["water"], segs=32, group="glass")
    for s in (-1, 1):
        B("frame_post", (5.5, 76, 5.5), (s * 34, 36 + 4, 0), M_["wood"], bevel=0.2, grain=1)
    B("beam", (80, 5.5, 5.5), (0, 80, 0), M_["wood"], bevel=0.2, grain=0)
    for s in (-1, 1):
        B("brace", (3.5, 24, 3.5), (s * 26, 68, 0), M_["wood"], rot=Rz(s * 0.8), bevel=0.15, grain=1)
    ang = math.atan2(24, 40)
    for s in (-1, 1):
        for i in range(8):
            B("shingle_row", (96, 0.6, 5.5), (0, 0, 0), M_["cedar"], bevel=0.05, grain=0) if False else None
        B("roof_slab", (92, 1.2, 62), (0, 96, s * 20), M_["cedar"], rot=Rx(-s * 0.5), bevel=0.2, grain=0, tile=12)
    B("ridge", (94, 2.0, 5), (0, 108, 0), M_["wood"], bevel=0.2, grain=0)
    C("windlass", 3.0, 62, (0, 70, 0), M_["wood"], axis="x", segs=14, group="wood")
    C("crank_arm", 0.5, 14, (33, 76, 0), M_["black"], axis="y", segs=8)
    C("crank_handle", 0.7, 6, (33, 83, 3), M_["wood"], axis="z", segs=8, group="wood")
    C("rope", 0.35, 45, (0, 46, 3.2), M_["linen"], segs=6, group="wood")
    C("bucket", 4.5, 8, (0, 24, 3.2), M_["wood"], segs=14, r2=3.8, group="wood")
    C("bucket_band", 4.7, 0.6, (0, 26, 3.2), M_["galv"], segs=14)

# ============================================================ utility pedestal for RV sites
with asset("pedestal"):
    B("post", (4, 40, 4), (0, 20, 0), M_["wood"], bevel=0.15, grain=1)
    B("box", (12, 22, 8), (0, 42, 0), M_["galv"], bevel=0.4, group="steel")
    for s in (-1, 1):
        C("outlet", 1.6, 0.6, (s * 3, 46, 4.2), M_["black"], axis="z", segs=14)
    C("breaker", 1.4, 0.6, (0, 38, 4.2), M_["black"], axis="z", segs=10)
    C("spigot_pipe", 0.55, 14, (7, 14, 0), M_["brass"], segs=10)
    C("spigot", 0.5, 4, (7, 21.5, 2), M_["brass"], axis="z", segs=10)
    C("spigot_handle", 0.4, 3, (7, 24, 0), M_["pexb"], axis="x", segs=8, group="steel")
    C("sewer_riser", 3.0, 4, (-12, 2.0, 0), M_["pt"], segs=18) if False else None
    C("sewer_cap", 3.2, 1.2, (-12, 4.2, 0), M_["pex"], segs=18)
    C("sewer_pipe", 2.6, 4, (-12, 2.0, 0), M_["white"], segs=18)

# ============================================================ bathhouse 9 x 5 m-ish: framed, sheathed, sided, metal roof, door, windows
with asset("bathhouse"):
    W, D, H = 360.0, 180.0, 108.0   # 30 x 15 ft, 9 ft walls
    t = 5.5
    B("slab", (W + 8, 4.0, D + 8), (0, -2.0, 0), M_["conc"], bevel=0.3, grain=0, tile=48)
    for z in (-D / 2 + t / 2, D / 2 - t / 2):
        stud_wall(-W / 2, z, W, H, t, "x", 16.0)
    for x in (-W / 2 + t / 2, W / 2 - t / 2):
        stud_wall(x, -D / 2 + t, D - 2 * t, H, t, "z", 16.0)
    # sheathing, siding (battens), wrap
    B("sheath_f", (W, H, 0.4375), (0, H / 2, D / 2 + 0.22), M_["osb"], bevel=0.02, tile=48)
    B("sheath_b", (W, H, 0.4375), (0, H / 2, -D / 2 - 0.22), M_["osb"], bevel=0.02, tile=48)
    B("sheath_l", (0.4375, H, D), (-W / 2 - 0.22, H / 2, 0), M_["osb"], bevel=0.02, tile=48)
    B("sheath_r", (0.4375, H, D), (W / 2 + 0.22, H / 2, 0), M_["osb"], bevel=0.02, tile=48)
    sidew = 12.0
    # board-and-batten siding on all four faces
    for face in range(4):
        ln = W if face < 2 else D
        n = int(ln / sidew)
        for i in range(n):
            u = -ln / 2 + sidew / 2 + i * sidew
            if face == 0: pos, sz = (u, H / 2, D / 2 + 0.7), (sidew - 0.4, H - 6, 0.7)
            elif face == 1: pos, sz = (u, H / 2, -D / 2 - 0.7), (sidew - 0.4, H - 6, 0.7)
            elif face == 2: pos, sz = (-W / 2 - 0.7, H / 2, u), (0.7, H - 6, sidew - 0.4)
            else: pos, sz = (W / 2 + 0.7, H / 2, u), (0.7, H - 6, sidew - 0.4)
            B("siding", sz, pos, M_["siding"], bevel=0.05, grain=1, mark="x", group="finish")
            if i % 1 == 0:
                if face == 0: pos2, sz2 = (u + sidew / 2, H / 2, D / 2 + 1.3), (1.5, H - 6, 0.6)
                elif face == 1: pos2, sz2 = (u + sidew / 2, H / 2, -D / 2 - 1.3), (1.5, H - 6, 0.6)
                elif face == 2: pos2, sz2 = (-W / 2 - 1.3, H / 2, u + sidew / 2), (0.6, H - 6, 1.5)
                else: pos2, sz2 = (W / 2 + 1.3, H / 2, u + sidew / 2), (0.6, H - 6, 1.5)
                if abs(pos2[0]) < W / 2 + 2 and abs(pos2[2]) < D / 2 + 2:
                    B("batten", sz2, pos2, M_["white"], bevel=0.04, grain=1)
    # trim, doors, windows on the front
    B("skirt", (W + 3, 6, 1.0), (0, 3, D / 2 + 1.5), M_["cedar"], bevel=0.1, grain=0)
    for dx, tag in ((-110.0, "men"), (110.0, "women")):
        B("door_frame", (40, 84, 2.5), (dx, 42 + 2, D / 2 + 1.6), M_["white"], bevel=0.1, grain=1)
        B("door", (36, 80, 1.75), (dx, 42 + 2, D / 2 + 2.3), M_["door"], bevel=0.12, grain=1)
        B("door_panel", (24, 56, 0.5), (dx, 42 + 6, D / 2 + 3.3), M_["door"], bevel=0.08, grain=1)
        C("knob", 1.0, 2.5, (dx + 14, 40, D / 2 + 4.0), M_["brass"], axis="z", segs=14)
        B("header", (46, 4, 2.0), (dx, 88, D / 2 + 2.8), M_["white"], bevel=0.1, grain=0)
        B("lantern_arm", (1, 1, 7), (dx + 30, 90, D / 2 + 5.5), M_["black"], bevel=0.05, group="steel")
        C("lantern", 3.0, 6, (dx + 30, 86, D / 2 + 8.5), M_["window_lit"], segs=10, group="glass")
    for wx in (-30.0, 30.0, 190.0 - 360 / 2 * 0 + 0):
        pass
    for wx in (0.0,):
        B("win_frame", (30, 40, 2.5), (wx, 66, D / 2 + 1.6), M_["white"], bevel=0.1, grain=1)
        B("win_glass", (26, 36, 0.4), (wx, 66, D / 2 + 2.9), M_["window_lit"], bevel=0.0, group="glass")
        B("win_mullion", (1.2, 36, 0.7), (wx, 66, D / 2 + 3.2), M_["white"], bevel=0.03, grain=1)
        B("win_sill", (34, 1.5, 3.5), (wx, 45, D / 2 + 3.0), M_["white"], bevel=0.1, grain=0)
    # roof: ridge along x, 4:12
    gable_roof(W + 8, D + 8, H, (D / 2) * (4 / 12) + 0, 14.0, M_["metal_roof"], M_["metal_roof"], m_gable=M_["siding"])
    # gable end fill (triangles) in siding
    rise = (D / 2) * (4 / 12)
    for s in (-1, 1):
        PR("gable_fill", [(-D / 2 - 4, 0), (D / 2 + 4, 0), (0, rise)], 0, 0.9, T(s * (W / 2 + 4.5), H, 0) @ Ry(math.pi / 2) @ Rx(math.pi / 2), M_["siding"], bevel=0.05) if False else None
    # vent stack and fascia
    C("vent_pipe", 2.0, 30, (80, H + 50, -20), M_["galv"], segs=14)
    C("vent_cap", 3.2, 1.5, (80, H + 66, -20), M_["galv"], segs=14)

# ============================================================ workshop (eX Construction): steel building, roll-up door, man door
with asset("workshop"):
    W, D, H = 480.0, 276.0, 144.0   # 40 x 23 ft, 12 ft eave
    B("slab", (W + 8, 6.0, D + 8), (0, -3.0, 0), M_["conc"], bevel=0.4, grain=0, tile=48)
    # steel columns and girts hidden behind the panels
    for i in range(7):
        x = -W / 2 + 3 + i * (W - 6) / 6
        for z in (-D / 2 + 3, D / 2 - 3):
            B("column", (6, H, 4), (x, H / 2, z), M_["galv"], bevel=0.2, grain=1, group="steel")
    for yy in (24, 60, 96, 132):
        B("girt_f", (W, 3, 3), (0, yy, D / 2 - 1.5), M_["galv"], bevel=0.1, group="steel")
        B("girt_b", (W, 3, 3), (0, yy, -D / 2 + 1.5), M_["galv"], bevel=0.1, group="steel")
    # ribbed wall panels: 36 in wide with ribs
    npan = int(W / 36)
    for face in (1, -1):
        for i in range(npan):
            x = -W / 2 + 18 + i * 36.0
            B("panel", (35.6, H - 4, 0.6), (x, H / 2, face * (D / 2 + 0.4)), M_["metal_wall"], bevel=0.0, grain=1, group="steel")
            for rb in (-12, 0, 12):
                B("rib", (1.4, H - 4, 1.0), (x + rb, H / 2, face * (D / 2 + 1.0)), M_["metal_wall"], bevel=0.0, grain=1, group="steel")
    for face in (1, -1):
        npd = int(D / 36)
        for i in range(npd):
            z = -D / 2 + 18 + i * 36.0
            B("panel_e", (0.6, H - 4, 35.6), (face * (W / 2 + 0.4), H / 2, z), M_["metal_wall"], bevel=0.0, grain=1, group="steel")
            for rb in (-12, 0, 12):
                B("rib_e", (1.0, H - 4, 1.4), (face * (W / 2 + 1.0), H / 2, z + rb), M_["metal_wall"], bevel=0.0, grain=1, group="steel")
    # overhead door: 12 sections
    for i in range(10):
        B("od_section", (120, 11.5, 2.0), (-90, 6.0 + i * 11.9, D / 2 + 2.0), M_["white"], bevel=0.15, grain=0)
    B("od_frame_l", (3, 122, 2.5), (-90 - 62, 61, D / 2 + 2.0), M_["galv"], bevel=0.1, group="steel")
    B("od_frame_r", (3, 122, 2.5), (-90 + 62, 61, D / 2 + 2.0), M_["galv"], bevel=0.1, group="steel")
    B("od_frame_t", (126, 3, 2.5), (-90, 123, D / 2 + 2.0), M_["galv"], bevel=0.1, group="steel")
    B("man_frame", (42, 84, 2.5), (80, 42, D / 2 + 1.8), M_["white"], bevel=0.1, grain=1)
    B("man_door", (36, 80, 1.75), (80, 40, D / 2 + 2.6), M_["door"], bevel=0.1, grain=1)
    C("man_knob", 1.0, 2.5, (94, 38, D / 2 + 4.5), M_["brass"], axis="z", segs=12)
    for wx in (160.0, 215.0):
        B("w_frame", (36, 30, 2.5), (wx, 84, D / 2 + 1.8), M_["white"], bevel=0.1, grain=1)
        B("w_glass", (30, 24, 0.4), (wx, 84, D / 2 + 3.1), M_["glass"], bevel=0.0, group="glass")
    gable_roof(W + 6, D + 6, H, (D / 2) * (3 / 12), 12.0, M_["metal_wall"], M_["metal_wall"], rafters=False, inset=3.0)
    B("light", (14, 6, 6), (-90, 130, D / 2 + 8), M_["galv"], bevel=0.3, group="steel")
    B("light_lens", (12, 2, 5), (-90, 126, D / 2 + 9), M_["window_lit"], bevel=0.1, group="glass")

# ============================================================ boiler house: block walls, steel door, louvers, flue stack, gas line
with asset("boiler"):
    W, D, H = 240.0, 168.0, 132.0
    B("slab", (W + 12, 6, D + 12), (0, -3, 0), M_["conc"], bevel=0.3, grain=0, tile=48)
    # CMU courses: 8 x 16 blocks, laid in running bond
    rows = int(H / 8)
    for face in range(4):
        ln = W if face < 2 else D
        nb = int(ln / 16)
        for r_ in range(rows):
            off = 8.0 if r_ % 2 else 0.0
            for i in range(nb):
                u = -ln / 2 + 8 + i * 16 + (off if (i * 16 + off + 16 <= ln) else 0.0)
                if off and i == nb - 1: continue
                y = 4 + r_ * 8
                if face == 0: B("cmu", (15.6, 7.6, 7.6), (u, y, D / 2 - 3.8), M_["stucco"], bevel=0.25, grain=0, tile=16)
                elif face == 1: B("cmu", (15.6, 7.6, 7.6), (u, y, -D / 2 + 3.8), M_["stucco"], bevel=0.25, grain=0, tile=16)
                elif face == 2: B("cmu", (7.6, 7.6, 15.6), (-W / 2 + 3.8, y, u), M_["stucco"], bevel=0.25, grain=2, tile=16)
                else: B("cmu", (7.6, 7.6, 15.6), (W / 2 - 3.8, y, u), M_["stucco"], bevel=0.25, grain=2, tile=16)
    B("door_frame", (44, 86, 3), (-60, 43, D / 2 + 0.5), M_["galv"], bevel=0.1, grain=1, group="steel")
    B("door", (38, 82, 2), (-60, 42, D / 2 + 1.4), M_["black"], bevel=0.15, grain=1, group="steel")
    C("handle", 0.7, 5, (-46, 40, D / 2 + 3.4), M_["galv"], axis="y", segs=8)
    for i in range(8):
        B("louver", (30, 1.0, 3.5), (60, 70 + i * 3.8, D / 2 + 1.5), M_["galv"], bevel=0.05, rot=Rx(-0.5), group="steel")
    B("louver_frame", (34, 36, 1.5), (60, 84, D / 2 + 0.8), M_["galv"], bevel=0.1, group="steel")
    # gable roof ridge along x, 3:12, standing seam
    gable_roof(W + 8, D + 8, H, (D / 2) * (3 / 12), 10.0, M_["black"], M_["black"], rafters=True, m_gable=M_["stucco"])
    # flue stack, collar, rain cap; gas line and meter on the side
    C("stack", 8.0, 96, (80, H + 56, -30), M_["galv"], segs=24)
    C("stack_band", 8.5, 2, (80, H + 30, -30), M_["galv"], segs=24)
    C("stack_band", 8.5, 2, (80, H + 70, -30), M_["galv"], segs=24)
    C("stack_cap", 12.0, 3.0, (80, H + 106, -30), M_["galv"], segs=24, r2=1.0)
    C("gas_pipe", 1.0, 70, (-W / 2 - 6, 40, 20), M_["black"], segs=10)
    B("gas_meter", (14, 18, 8), (-W / 2 - 10, 60, 20), M_["galv"], bevel=0.5, group="steel")
    B("gas_valve", (6, 3, 3), (-W / 2 - 6, 72, 20), M_["brass"], bevel=0.2, group="steel")
    # pipe stub to the slab loop
    C("supply_pipe", 2.0, 60, (0, -6, D / 2 + 30), M_["pex"], axis="z", segs=12)
    C("return_pipe", 2.0, 60, (14, -6, D / 2 + 30), M_["pexb"], axis="z", segs=12)

# ============================================================ RV: body, cab, windows, wheels, awning, AC unit, jacks
with asset("rv"):
    L, Wd, Hb = 288.0, 96.0, 84.0    # 24 ft x 8 ft box
    B("floor", (Wd, 8, L), (0, 34, 0), M_["galv"], bevel=0.5, grain=2, group="steel")
    B("body", (Wd, Hb, L), (0, 34 + 4 + Hb / 2, 0), M_["rv_body"], bevel=5.0, grain=2, tile=96, group="steel")
    B("stripe", (Wd + 0.4, 10, L + 0.4), (0, 54, 0), M_["rv_stripe"], bevel=0.3, grain=2, group="steel")
    B("stripe2", (Wd + 0.4, 4, L + 0.4), (0, 66, 0), M_["rv_stripe"], bevel=0.3, grain=2, group="steel")
    B("cab", (Wd - 4, 56, 56), (0, 34 + 4 + 28 + 6, L / 2 + 28), M_["rv_body"], bevel=6.0, grain=2, group="steel")
    B("windshield", (Wd - 14, 26, 1.0), (0, 80, L / 2 + 56), M_["glass"], bevel=0.0, group="glass", rot=Rx(0.25))
    for z in (-70.0, 0.0, 70.0):
        for s in (-1, 1):
            B("rv_window", (1.0, 24, 40), (s * (Wd / 2 + 0.5), 96, z), M_["glass"], bevel=0.0, group="glass")
            B("rv_window_frame", (1.2, 28, 44), (s * (Wd / 2 + 0.3), 96, z), M_["white"], bevel=0.3, group="steel")
    B("entry_door", (1.5, 66, 28), (Wd / 2 + 0.6, 34 + 4 + 33, -110), M_["rv_body"], bevel=0.6, group="steel")
    B("entry_window", (1.0, 22, 14), (Wd / 2 + 1.2, 112, -110), M_["glass"], bevel=0.0, group="glass")
    B("entry_step", (14, 3, 26), (Wd / 2 + 8, 14, -110), M_["galv"], bevel=0.3, group="steel")
    B("awning_arm", (1.5, 1.5, 72), (Wd / 2 + 4, 126, 0), M_["galv"], bevel=0.1, grain=2, group="steel")
    B("awning", (78, 0.6, 130), (Wd / 2 + 38, 124 - 5, 0), M_["rv_stripe"], bevel=0.1, rot=Rz(-0.18), grain=2, group="steel")
    B("ac_unit", (34, 12, 28), (0, 34 + 4 + Hb + 6, -40), M_["white"], bevel=2.0, group="steel")
    C("ac_fan", 11, 1.0, (0, 34 + 4 + Hb + 12.4, -40), M_["black"], segs=18)
    C("vent_hood", 6, 3, (0, 34 + 4 + Hb + 1.5, 60), M_["white"], segs=16)
    for s in (-1, 1):
        for z in (-58.0, -36.0):   # tandem axle
            C("tire", 17, 9, (s * (Wd / 2 - 2), 17, z), M_["tire"], axis="x", segs=24, group="steel")
            C("rim", 9, 9.4, (s * (Wd / 2 - 2), 17, z), M_["galv"], axis="x", segs=16, group="steel")
        C("front_tire", 18, 10, (s * (Wd / 2 - 8), 18, L / 2 + 30), M_["tire"], axis="x", segs=24, group="steel")
        C("front_rim", 10, 10.4, (s * (Wd / 2 - 8), 18, L / 2 + 30), M_["galv"], axis="x", segs=16, group="steel")
        C("stab_jack", 1.5, 22, (s * (Wd / 2 - 6), 18, -L / 2 + 12), M_["galv"], segs=8)
        B("stab_foot", (8, 1.0, 8), (s * (Wd / 2 - 6), 6.5, -L / 2 + 12), M_["galv"], bevel=0.2, group="steel")
    B("bumper", (Wd + 2, 8, 6), (0, 30, -L / 2 - 2), M_["galv"], bevel=0.4, group="steel")
    B("taillight", (6, 6, 1.0), (Wd / 2 - 8, 52, -L / 2 - 0.6), M_["fruit"], bevel=0.2, group="glass") if False else None
    B("ladder", (2, 2, 2), (0, 0, 0), M_["galv"], bevel=0.0, group="steel") if False else None
    for yy in (40.0, 60.0, 80.0, 100.0, 120.0):
        B("ladder_rung", (24, 1.0, 1.0), (0, yy, -L / 2 - 4), M_["galv"], bevel=0.1, group="steel")
    for s in (-1, 1):
        B("ladder_rail", (1.5, 90, 1.5), (s * 12, 80, -L / 2 - 4), M_["galv"], bevel=0.1, group="steel", grain=1)

# ------------------------------------------------------------------ export
objs = ASSETS
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "site_assets.glb"), export_format="GLB", use_selection=True, export_yup=True,
                          export_extras=True, export_image_format="JPEG", export_jpeg_quality=80, export_apply=False,
                          export_materials="EXPORT", export_cameras=False, export_lights=False)
info = {o.name: {"faces": len(o.data.polygons), "mats": len(o.data.materials)} for o in objs}
json.dump(info, open(os.path.join(OUT, "site_check.json"), "w"), indent=1)
print("SITE", json.dumps(info), os.path.getsize(os.path.join(OUT, "site_assets.glb")))
