"""Trees and shrubs for the site: modeled trunks and limbs, alpha-card foliage with painted leaf textures.
Units are meters (three-space, y up). Run: blender -b --python cad/nature_build.py"""
import bpy, bmesh, math, os, sys, random, json
import numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import tb, _lowpass

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
TMP = os.path.join(OUT, "tex"); os.makedirs(TMP, exist_ok=True)


def to_img(name, path, srgb=True):
    im = bpy.data.images.load(path); im.pack(); im.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
    return im


def bark(name, base, size=512):
    n = _lowpass((size, size), 2.0); m = _lowpass((size, size), 14)
    y, x = np.mgrid[0:size, 0:size] / size
    groove = np.abs(np.sin((x * 24 + m * 6) * math.pi))
    v = (0.45 * groove + 0.35 * n + 0.2 * m)
    col = np.array(base)[None, None, :] * (0.55 + 0.7 * v[..., None])
    arr = (np.clip(col, 0, 1) * 255).astype(np.uint8)
    return lib._img(name, np.clip(col, 0, 1))


MATS = {}


def mat_card(name, img, rough=0.85):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"]); nt.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = rough
    try: m.surface_render_method = "DITHERED"
    except Exception: pass
    m.use_backface_culling = False
    return m


def mat_bark(name, img, rough=0.95):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage"); t.image = img
    nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    ni = lib._normal_img(img, 9.0)
    n2 = nt.nodes.new("ShaderNodeTexImage"); n2.image = ni
    nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(n2.outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rough
    return m


def new_obj(name, verts, faces, uvs, material, smooth_normals=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tb(v) for v in verts], [], faces)
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            uv.data[li].uv = uvs[me.loops[li].vertex_index]
    me.materials.append(material)
    for p in me.polygons: p.use_smooth = True
    me.update()
    if smooth_normals is not None:
        try:
            me.normals_split_custom_set_from_vertices([tb(n) for n in smooth_normals])
        except Exception as e:
            pass
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o


def tube_geo(pts, radii, segs=8, v_tile=1.0):
    verts, faces, uvs = [], [], []
    nP = len(pts)
    for i, (p, rad) in enumerate(zip(pts, radii)):
        p = Vector(p)
        t = (Vector(pts[min(i + 1, nP - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        a = Vector((1, 0, 0)) if abs(t.x) < 0.9 else Vector((0, 0, 1))
        u = t.cross(a).normalized(); w = t.cross(u).normalized()
        for k in range(segs + 1):
            th = 2 * math.pi * k / segs
            verts.append(tuple(p + (u * math.cos(th) + w * math.sin(th)) * rad))
            uvs.append((k / segs, i / (nP - 1) * v_tile))
    for i in range(nP - 1):
        for k in range(segs):
            a = i * (segs + 1) + k; b = a + 1; c = a + segs + 1; d = c + 1
            faces.append((a, c, d, b))
    return verts, faces, uvs


def merge(parts):
    verts, faces, uvs = [], [], []
    for v, f, u in parts:
        o = len(verts); verts += v; uvs += u; faces += [tuple(i + o for i in fc) for fc in f]
    return verts, faces, uvs


def card(origin, axis, up, length, width, root_u=0.0):
    """Quad whose long edge runs along `axis` from origin; texture x along length."""
    o = Vector(origin); a = Vector(axis).normalized(); u = Vector(up).normalized()
    s = u.cross(a).normalized() * (width / 2)
    v = [tuple(o - s), tuple(o + a * length - s), tuple(o + a * length + s), tuple(o + s)]
    return v, [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)]


def pine(seed, H=11.0):
    r = random.Random(seed)
    barkm = mat_bark(f"pine_bark{seed}", bark(f"pine_bark{seed}", (0.34, 0.25, 0.18)))
    needle = mat_card(f"pine_needle{seed}", to_img(f"pine_card{seed}", os.path.join(TMP, f"pine_card{seed}.png")))
    n = 36
    ys = np.linspace(0, H, n)
    rad = [0.28 * (1 - y / H) ** 0.9 + 0.025 for y in ys]
    tp = [(r.uniform(-0.04, 0.04) * y / H, y, r.uniform(-0.04, 0.04) * y / H) for y in ys]
    trunk = new_obj("trunk", *merge([tube_geo(tp, rad, 9, v_tile=6.0)]), barkm)
    cv = []
    whorls = 30
    for wi in range(whorls):
        h = 1.7 + (H - 2.0) * (wi / (whorls - 1)) ** 0.95
        rel = (h - 1.7) / (H - 1.7)
        L = 2.5 * (1 - rel) ** 0.9 + 0.45
        nb = 6 if rel < 0.7 else 4
        off = r.uniform(0, 2 * math.pi)
        for bi in range(nb):
            ang = off + bi * 2 * math.pi / nb + r.uniform(-0.2, 0.2)
            droop = -0.32 + 0.45 * rel
            ax = (math.cos(ang) * math.cos(droop), math.sin(droop), math.sin(ang) * math.cos(droop))
            up = (0, 1, 0)
            cv.append(card((0, h, 0), ax, up, L, L * 0.9))
            # crossed card for volume, tilted 55 deg around the branch axis
            axv = Vector(ax); tw = Vector((0, 1, 0)).cross(axv).normalized()
            up2 = (Vector((0, 1, 0)) * math.cos(0.95) + tw * math.sin(0.95))
            cv.append(card((0, h, 0), ax, up2, L * 0.95, L * 0.8))
    top = card((0, H - 0.9, 0), (0.0, 1.0, 0.0), (1, 0, 0), 1.3, 0.55)
    cv.append(top); cv.append(card((0, H - 0.9, 0), (0.0, 1.0, 0.0), (0, 0, 1), 1.3, 0.55))
    leaves = new_obj("needles", *merge(cv), needle)
    return trunk, leaves


def oak(seed, H=7.5):
    r = random.Random(seed)
    barkm = mat_bark(f"oak_bark{seed}", bark(f"oak_bark{seed}", (0.38, 0.32, 0.26)))
    leafm = mat_card(f"oak_leaf{seed}", to_img(f"oak_card{seed}", os.path.join(TMP, f"oak_card{seed}.png")))
    parts = []
    trunk_h = 2.4
    ys = np.linspace(0, trunk_h, 10)
    parts.append(tube_geo([(math.sin(y * 1.3 + seed) * 0.05, y, 0) for y in ys], [0.33 - 0.05 * y / trunk_h for y in ys], 10, 2.0))
    tips = []
    for i in range(5):
        ang = i * 2 * math.pi / 5 + r.uniform(-0.3, 0.3)
        lean = r.uniform(0.35, 0.6)
        start = Vector((0, trunk_h - 0.15, 0))
        pts = []; rds = []
        L = r.uniform(2.6, 3.4)
        for k in range(8):
            f = k / 7
            p = start + Vector((math.cos(ang) * lean * L * f * 1.0, L * f * 0.9 - 0.25 * f * f, math.sin(ang) * lean * L * f * 1.0))
            pts.append(tuple(p)); rds.append(0.22 * (1 - f) + 0.03)
        parts.append(tube_geo(pts, rds, 7, 1.5)); tips.append(pts)
        # secondary twigs
        for j in range(3):
            base = Vector(pts[r.randint(3, 6)]); a2 = ang + r.uniform(-1.0, 1.0)
            q = [tuple(base + Vector((math.cos(a2) * 0.5 * t, 0.5 * t, math.sin(a2) * 0.5 * t))) for t in np.linspace(0, 1.4, 4)]
            parts.append(tube_geo(q, [0.07, 0.05, 0.035, 0.02], 5, 1.0)); tips.append(q)
    trunk = new_obj("trunk", *merge(parts), barkm)
    cv, nrm = [], []
    centre = Vector((0, trunk_h + 2.2, 0))
    for t in tips:
        for pt in t[-3:]:
            for c in range(12):
                p = Vector(pt) + Vector((r.uniform(-0.9, 0.9), r.uniform(-0.3, 0.9), r.uniform(-0.9, 0.9)))
                sz = r.uniform(1.7, 2.7)
                a = Vector((r.uniform(-1, 1), r.uniform(-0.2, 0.6), r.uniform(-1, 1))).normalized()
                up = Vector((0, 1, 0)).cross(a).cross(a)
                if up.length < 0.1: up = Vector((1, 0, 0))
                cv.append(card(tuple(p - a * sz * 0.5), tuple(a), tuple(up.normalized()), sz, sz))
    verts, faces, uvs = merge(cv)
    nrm = [(Vector(v) - centre).normalized() for v in verts]
    leaves = new_obj("leaves", verts, faces, uvs, leafm, smooth_normals=[tuple(n) for n in nrm])
    return trunk, leaves


def shrub(seed):
    r = random.Random(seed)
    leafm = mat_card(f"shrub_leaf{seed}", to_img(f"oak_card{seed+10}", os.path.join(TMP, f"oak_card{seed+10}.png")))
    cv = []
    for i in range(34):
        a = r.uniform(0, 2 * math.pi); rr = r.uniform(0.0, 0.55)
        p = Vector((math.cos(a) * rr, r.uniform(0.15, 0.7), math.sin(a) * rr))
        d = Vector((r.uniform(-1, 1), r.uniform(0.1, 0.8), r.uniform(-1, 1))).normalized()
        up = Vector((0, 1, 0)).cross(d).cross(d)
        if up.length < 0.1: up = Vector((1, 0, 0))
        cv.append(card(tuple(p - d * 0.3), tuple(d), tuple(up.normalized()), 0.6, 0.6))
    v, f, u = merge(cv)
    return (new_obj("leaves", v, f, u, leafm, smooth_normals=[tuple((Vector(x) - Vector((0, 0.3, 0))).normalized()) for x in v]),)


def join(objs, name):
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o["mark"] = name; o["group"] = "tree"
    return o


made = []
for i in (1, 2):
    bpy.ops.object.select_all(action="DESELECT"); made.append(join(list(pine(i)), f"pine{i}"))
for i in (1, 2):
    bpy.ops.object.select_all(action="DESELECT"); made.append(join(list(oak(i)), f"oak{i}"))
bpy.ops.object.select_all(action="DESELECT"); made.append(join(list(shrub(3)), "shrub1"))

bpy.ops.object.select_all(action="DESELECT")
for o in made: o.select_set(True)
bpy.context.view_layer.objects.active = made[0]
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "nature.glb"), export_format="GLB", use_selection=True, export_yup=True, export_extras=True,
                          export_image_format="AUTO", export_apply=False, export_materials="EXPORT")
print("NATURE", {o.name: len(o.data.polygons) for o in made}, os.path.getsize(os.path.join(OUT, "nature.glb")))
