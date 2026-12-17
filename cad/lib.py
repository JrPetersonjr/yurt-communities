"""CAD helpers for Blender. Geometry is authored in THREE-space inches (x right, y up, z toward viewer/door),
then converted to Blender (x, -z, y) so the glTF exporter hands three.js the same orientation back.
Every part is a node with custom props: mark (part code from the parts table) and group."""
import bpy, bmesh, math
import numpy as np
from mathutils import Matrix, Vector

IN = 0.0254
PARTS = []          # (obj, mark, group)


def tb(v):
    return (v[0], -v[2], v[1])


# ------------------------------------------------------------------ textures
_rng = np.random.default_rng(11)


def _lowpass(shape, sigma):
    n = _rng.standard_normal(shape)
    fy = np.fft.fftfreq(shape[0])[:, None]
    fx = np.fft.fftfreq(shape[1])[None, :]
    g = np.exp(-(fx * fx + fy * fy) * (sigma ** 2) * 2 * math.pi ** 2)
    out = np.real(np.fft.ifft2(np.fft.fft2(n) * g))
    out -= out.min(); out /= max(out.max(), 1e-9)
    return out


def _img(name, arr):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(arr, 0, 1)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    img.colorspace_settings.name = "sRGB"
    return img


def tex_wood(name, base, dark, grain=26, ring=0.5, size=512):
    y, x = np.mgrid[0:size, 0:size] / size
    n1 = _lowpass((size, size), 18); n2 = _lowpass((size, size), 3)
    # grain runs along u (x): stripes vary in v (y)
    t = np.sin((y * grain + n1 * 9) * 2 * math.pi) * 0.5 + 0.5
    t = t * ring + n2 * (1 - ring) * 0.6
    base = np.array(base); dark = np.array(dark)
    col = base[None, None, :] * (1 - t[..., None]) + dark[None, None, :] * t[..., None]
    col *= (0.93 + 0.1 * _lowpass((size, size), 1.2))[..., None]
    return _img(name, col)


def tex_speckle(name, base, vari, fine=1.0, size=512, blotch=0.12):
    n = _lowpass((size, size), 1.0 * fine); m = _lowpass((size, size), 25)
    col = np.array(base)[None, None, :] * (1 + (n[..., None] - 0.5) * vari) * (1 + (m[..., None] - 0.5) * blotch * 2)
    return _img(name, col)


def tex_osb(name, size=512):
    col = np.zeros((size, size, 3)); base = np.array([0.74, 0.58, 0.36])
    n = _lowpass((size, size), 1.2)
    img = np.ones((size, size)) * 0.5
    for _ in range(900):
        cx, cy = _rng.integers(0, size, 2); w = _rng.integers(18, 70); h = _rng.integers(5, 12); v = 0.25 + _rng.random() * 0.75
        x0, x1 = max(cx - w, 0), min(cx + w, size); y0, y1 = max(cy - h, 0), min(cy + h, size)
        img[y0:y1, x0:x1] = v
    col = base[None, None, :] * (0.65 + img[..., None] * 0.7) * (0.9 + 0.2 * n[..., None])
    return _img(name, col)


def tex_pine_tg(name, size=512):
    base = np.array([0.88, 0.68, 0.42]); dark = np.array([0.62, 0.42, 0.2])
    y, x = np.mgrid[0:size, 0:size] / size
    n1 = _lowpass((size, size), 14); n2 = _lowpass((size, size), 2.5)
    boards = 6
    bi = np.floor(y * boards)
    tone = (np.sin(bi * 12.9898) * 43758.5453) % 1.0
    t = np.sin((y * 60 + n1 * 7) * 2 * math.pi) * 0.5 + 0.5
    t = t * 0.35 + n2 * 0.5
    col = base[None, None, :] * (1 - t[..., None]) + dark[None, None, :] * t[..., None]
    col *= (0.88 + 0.2 * tone)[..., None]
    gy = (y * boards) % 1.0
    groove = np.exp(-((gy - 0.0) ** 2) / 0.00012) + np.exp(-((gy - 1.0) ** 2) / 0.00012)
    col *= (1 - 0.65 * np.clip(groove, 0, 1))[..., None]
    return _img(name, col)


def tex_fabric(name, size=512):
    base = np.array([0.95, 0.91, 0.79])
    y, x = np.mgrid[0:size, 0:size]
    weave = 0.5 + 0.5 * np.sin(x * 2 * math.pi / 4) * np.sin(y * 2 * math.pi / 4)
    n = _lowpass((size, size), 10)
    col = base[None, None, :] * (0.94 + 0.05 * weave[..., None] + 0.05 * n[..., None])
    return _img(name, col)


def tex_gravel(name, size=512):
    n = _lowpass((size, size), 1.1)
    stones = np.zeros((size, size))
    for _ in range(1400):
        cx, cy = _rng.integers(0, size, 2); r = _rng.integers(2, 7); v = 0.3 + _rng.random() * 0.7
        yy, xx = np.ogrid[-r:r + 1, -r:r + 1]; m = (xx * xx + yy * yy) <= r * r
        ys = (cy + np.arange(-r, r + 1)) % size; xs = (cx + np.arange(-r, r + 1)) % size
        sub = stones[np.ix_(ys, xs)]; sub[m] = v; stones[np.ix_(ys, xs)] = sub
    col = np.array([0.62, 0.58, 0.52])[None, None, :] * (0.55 + 0.7 * stones[..., None]) * (0.9 + 0.2 * n[..., None])
    return _img(name, col)


# ------------------------------------------------------------------ materials
MATS = {}


def _normal_img(img, strength):
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
    g = a @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
    g = (g + np.roll(g, 1, 0) + np.roll(g, -1, 0) + np.roll(g, 1, 1) + np.roll(g, -1, 1)) / 5.0
    dx = (np.roll(g, -1, 1) - np.roll(g, 1, 1)) * strength
    dy = (np.roll(g, -1, 0) - np.roll(g, 1, 0)) * strength
    n = np.stack([-dx, -dy, np.ones_like(g)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = n * 0.5 + 0.5
    ni = bpy.data.images.new(img.name + "_n", w, h, alpha=False)
    ni.pixels.foreach_set(rgba.ravel()); ni.pack(); ni.colorspace_settings.name = "Non-Color"
    return ni


def mat(name, color=None, tex=None, metal=0.0, rough=0.7, alpha=None, emit=None, emit_strength=0.0, double=True, bump=6.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes["Principled BSDF"]
    if tex is not None:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = tex; t.interpolation = "Linear"
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        if color is not None:   # tint multiplies the texture
            mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
            mix.inputs[0].default_value = 1.0
            nt.links.new(t.outputs["Color"], mix.inputs[6]); mix.inputs[7].default_value = (*color, 1)
            nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        if bump:
            ni = _normal_img(tex, bump)
            nt_ = nt.nodes.new("ShaderNodeTexImage"); nt_.image = ni; nt_.interpolation = "Linear"
            nm = nt.nodes.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 1.0
            nt.links.new(nt_.outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    elif color is not None:
        bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if alpha is not None:
        bsdf.inputs["Alpha"].default_value = alpha
        try: m.surface_render_method = "BLENDED"
        except Exception: pass
        try: m.blend_method = "BLEND"
        except Exception: pass
    if emit is not None:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    m.use_backface_culling = not double
    MATS[name] = m
    return m


# ------------------------------------------------------------------ mesh building
def _uv_axes(n, grain):
    a = max(range(3), key=lambda i: abs(n[i]))   # dominant normal axis dropped
    others = [i for i in range(3) if i != a]
    if grain in others:
        others.remove(grain); others.insert(0, grain)   # u along grain
    return others


def make(name, verts, faces, M=None, material=None, mark=None, group="wood", bevel=0.0, grain=0, tile=24.0, smooth=False, solid=True):
    """verts: local three-space inches. faces: lists of vertex ids (outward CCW). M: 4x4 Matrix in three-space inches."""
    if M is None:
        M = Matrix.Identity(4)
    V = [Vector(v) for v in verts]
    if solid:
        vol = 0.0
        for fc in faces:
            for i in range(1, len(fc) - 1):
                vol += V[fc[0]].dot(V[fc[i]].cross(V[fc[i + 1]]))
        if vol < 0:
            faces = [tuple(reversed(fc)) for fc in faces]
    me = bpy.data.meshes.new(name)
    wv = [M @ v for v in V]
    me.from_pydata([tuple(c * IN for c in tb(w)) for w in wv], [], faces)
    me.update()
    # per-corner UVs from local coords
    uv = me.uv_layers.new(name="UV0")
    for poly in me.polygons:
        ids = list(poly.vertices)
        p0, p1, p2 = V[ids[0]], V[ids[1]], V[ids[2]]
        nrm = (p1 - p0).cross(p2 - p0)
        ax = _uv_axes(nrm if nrm.length > 0 else Vector((0, 1, 0)), grain)
        for li, vi in zip(poly.loop_indices, ids):
            uv.data[li].uv = (V[vi][ax[0]] / tile, V[vi][ax[1]] / tile)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    if material is not None:
        obj.data.materials.append(material)
    if bevel > 0:
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel * IN, segments=1, affect="EDGES", profile=0.5)
        bm.to_mesh(me); bm.free()
        # bevel drops uv coverage on new faces; reproject quickly
        _reproject(obj, grain, tile, M)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    obj["mark"] = mark or name
    obj["group"] = group
    PARTS.append((obj, mark or name, group))
    return obj


def _reproject(obj, grain, tile, M):
    me = obj.data
    uv = me.uv_layers.active
    Mi = M.inverted()
    for poly in me.polygons:
        n = poly.normal
        ax = _uv_axes((Mi.to_3x3() @ Vector((n.x, n.z, -n.y))), grain)   # blender->three normal
        for li, vi in zip(poly.loop_indices, poly.vertices):
            b = me.vertices[vi].co / IN
            t = Vector((b.x, b.z, -b.y))      # blender -> three
            l = Mi @ t
            uv.data[li].uv = (l[ax[0]] / tile, l[ax[1]] / tile)


def box_geo(w, h, d):
    x, y, z = w / 2, h / 2, d / 2
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (3, 7, 6, 2), (0, 4, 7, 3), (1, 2, 6, 5)]
    return v, f


def box(name, size, pos, mat_, mark=None, group="wood", rot=None, bevel=0.04, grain=None, tile=24.0):
    """size (w,h,d) in three axes; pos = center. rot: Matrix (3x3 or 4x4) about the center."""
    v, f = box_geo(*size)
    M = Matrix.Translation(Vector(pos))
    if rot is not None:
        M = M @ (rot.to_4x4() if rot.col_size == 3 else rot)
    if grain is None:
        grain = max(range(3), key=lambda i: size[i])
    return make(name, v, f, M, mat_, mark, group, bevel=bevel, grain=grain, tile=tile)


def prism(name, poly, y0, y1, M, mat_, mark, group="wood", bevel=0.03, grain=0, tile=24.0):
    """Extrude a plan polygon (list of (x,z), CCW seen from above) between heights y0..y1."""
    n = len(poly)
    v = [(p[0], y0, p[1]) for p in poly] + [(p[0], y1, p[1]) for p in poly]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        f.append((i, n + i, n + j, j))
    # winding check: ensure top face points +y
    return make(name, v, [tuple(x) for x in f], M, mat_, mark, group, bevel=bevel, grain=grain, tile=tile)


def extrude_profile(name, prof, w, M, mat_, mark, group="wood", bevel=0.03, grain=0, tile=24.0):
    """Extrude a 2D profile in (s,d) across width w (local z axis, centered). Profile CCW. Local x=s, y=d."""
    n = len(prof)
    v = [(p[0], p[1], -w / 2) for p in prof] + [(p[0], p[1], w / 2) for p in prof]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        f.append((i, j, n + j, n + i))
    return make(name, v, [tuple(x) for x in f], M, mat_, mark, group, bevel=bevel, grain=grain, tile=tile)


def cyl(name, r, h, pos, mat_, mark=None, group="steel", axis="y", segs=24, r2=None, bevel=0.0, cap=True, tile=24.0):
    r2 = r if r2 is None else r2
    v = []; f = []
    for k in range(segs):
        a = 2 * math.pi * k / segs
        v.append((r * math.cos(a), -h / 2, r * math.sin(a)))
    for k in range(segs):
        a = 2 * math.pi * k / segs
        v.append((r2 * math.cos(a), h / 2, r2 * math.sin(a)))
    for k in range(segs):
        j = (k + 1) % segs
        f.append((k, j, segs + j, segs + k))
    if cap:
        f.append(tuple(range(segs))[::-1]); f.append(tuple(range(segs, 2 * segs)))
    M = Matrix.Translation(Vector(pos))
    if axis == "x": M = M @ Matrix.Rotation(math.pi / 2, 4, "Z")
    if axis == "z": M = M @ Matrix.Rotation(math.pi / 2, 4, "X")
    return make(name, v, f, M, mat_, mark, group, bevel=bevel, grain=1, tile=tile, smooth=True)


def tube(name, pts, r, mat_, mark, group="steel", segs=8, closed=False, tile=24.0):
    """Sweep a circle along a polyline (three-space inches)."""
    P = [Vector(p) for p in pts]
    n = len(P)
    rings = []
    prev_n = None
    for i, p in enumerate(P):
        if closed:
            t = (P[(i + 1) % n] - P[(i - 1) % n]).normalized()
        elif i == 0: t = (P[1] - P[0]).normalized()
        elif i == n - 1: t = (P[-1] - P[-2]).normalized()
        else: t = (P[i + 1] - P[i - 1]).normalized()
        up = Vector((0, 1, 0)) if abs(t.y) < 0.95 else Vector((1, 0, 0))
        a = t.cross(up).normalized(); b = t.cross(a).normalized()
        rings.append([p + (a * math.cos(2 * math.pi * k / segs) + b * math.sin(2 * math.pi * k / segs)) * r for k in range(segs)])
    v = [tuple(c) for ring in rings for c in ring]
    f = []
    last = n if closed else n - 1
    for i in range(last):
        j = (i + 1) % n
        for k in range(segs):
            k2 = (k + 1) % segs
            f.append((i * segs + k, j * segs + k, j * segs + k2, i * segs + k2))
    if not closed:
        f.append(tuple(range(segs))[::-1]); f.append(tuple(range((n - 1) * segs, n * segs)))
    return make(name, v, f, None, mat_, mark, group, grain=0, tile=tile, smooth=True)


def lathe(name, prof, segs, mat_, mark, group="fabric", M=None, rot0=0.0, tile=60.0, closed_cap=False):
    """Revolve [(r, y), ...] about y. Faces wind outward for profiles listed bottom to top with r growing outward."""
    n = len(prof)
    v = []; f = []
    for k in range(segs):
        a = rot0 + 2 * math.pi * k / segs
        for (r, y) in prof:
            v.append((r * math.sin(a), y, r * math.cos(a)))
    for k in range(segs):
        k2 = (k + 1) % segs
        for i in range(n - 1):
            f.append((k * n + i, k2 * n + i, k2 * n + i + 1, k * n + i + 1))
    return make(name, v, f, M, mat_, mark, group, grain=1, tile=tile, smooth=False, solid=False)


def boolean_cut(obj, cutters, delete=True):
    for c in cutters:
        md = obj.modifiers.new("cut", "BOOLEAN"); md.operation = "DIFFERENCE"; md.object = c; md.solver = "EXACT"
    bpy.context.view_layer.objects.active = obj
    for md in list(obj.modifiers):
        with bpy.context.temp_override(object=obj, active_object=obj):
            bpy.ops.object.modifier_apply(modifier=md.name)
    if delete:
        for c in cutters:
            bpy.data.objects.remove(c, do_unlink=True)


def cutter(pos, size, rot=None):
    v, f = box_geo(*size)
    M = Matrix.Translation(Vector(pos))
    if rot is not None:
        M = M @ (rot.to_4x4() if rot.col_size == 3 else rot)
    me = bpy.data.meshes.new("cutter")
    me.from_pydata([tuple(c * IN for c in tb(M @ Vector(p))) for p in v], [], f)
    o = bpy.data.objects.new("cutter", me)
    bpy.context.scene.collection.objects.link(o)
    return o


def unregister(obj):
    global PARTS
    PARTS[:] = [p for p in PARTS if p[0] != obj]


def Ry(a):
    return Matrix.Rotation(a, 4, "Y")


def Rx(a):
    return Matrix.Rotation(a, 4, "X")


def Rz(a):
    return Matrix.Rotation(a, 4, "Z")


def T(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))
