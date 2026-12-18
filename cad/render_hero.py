"""Path-traced stills of the CAD models (Cycles). Assembles circle C1 from the GLBs and renders a named shot.
blender -b --python cad/render_hero.py -- <shot> [scale=1.0] [samples=128]
shots: hero, circle, yard, interior, camp"""
import bpy, math, os, sys, json, random
import numpy as np
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
args = sys.argv[sys.argv.index("--") + 1:]
SHOT = args[0]; SCALE = float(args[1]) if len(args) > 1 else 1.0; SAMPLES = int(args[2]) if len(args) > 2 else 128
L = json.load(open(os.path.join(OUT, "layout.json")))
rnd = random.Random(5)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def tb(x, y, z):  # three (x,y,z) -> blender
    return (x, -z, y)


def load(name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, name))
    new = [o for o in bpy.data.objects if o not in before]
    d = {}
    for o in new:
        if o.type == "MESH":
            d[o.name.split(".")[0]] = o
    for o in new:
        o.hide_render = True; o.hide_viewport = True
    return d


YU = load("yurt_finished.glb"); SI = load("site_assets.glb"); NA = load("nature.glb")
SRC = {**YU, **SI, **NA}
for k, o in list(SRC.items()):
    if k in ("yurt_finished",): continue


def put(name, x, z, yaw=0.0, y=0.0, s=1.0):
    src = SRC[name]
    o = bpy.data.objects.new(name, src.data)
    sc.collection.objects.link(o)
    o.location = tb(x, y, z); o.rotation_euler = (0, 0, yaw); o.scale = (s, s, s)
    return o


# ---------------------------------------------------------------- materials fixes on imported leaf cards
for m in bpy.data.materials:
    if any(m.name.startswith(p) for p in ("pine_needle", "oak_leaf", "shrub_leaf")):
        try: m.surface_render_method = "DITHERED"
        except Exception: pass
        m.use_backface_culling = False


def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; return m


def grass_mat():
    m = new_mat("lawn_ground"); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 0.35; n1.inputs["Detail"].default_value = 8
    n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 40; n2.inputs["Detail"].default_value = 6
    ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (0.03, 0.07, 0.008, 1); ramp.color_ramp.elements[1].color = (0.11, 0.2, 0.025, 1)
    mix = nt.nodes.new("ShaderNodeMath"); mix.operation = "MULTIPLY_ADD"; mix.inputs[1].default_value = 0.5; mix.inputs[2].default_value = 0.25
    nt.links.new(tc.outputs["Object"], n1.inputs["Vector"]); nt.links.new(tc.outputs["Object"], n2.inputs["Vector"])
    nt.links.new(n1.outputs["Fac"], mix.inputs[0]); nt.links.new(mix.outputs[0], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.4; nt.links.new(n2.outputs["Fac"], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.95
    return m


def blade_mat():
    m = new_mat("blade"); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    hi = nt.nodes.new("ShaderNodeHairInfo"); ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.035, 0.09, 0.008, 1); ramp.color_ramp.elements[1].color = (0.28, 0.42, 0.06, 1)
    rnd_ = nt.nodes.new("ShaderNodeObjectInfo")
    nt.links.new(hi.outputs["Intercept"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.55
    try: b.inputs["Subsurface Weight"].default_value = 0.0
    except Exception: pass
    return m


def disc(name, r, h, mat, x, z, y0=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=r, depth=h, location=tb(x, y0 + h / 2, z))
    o = bpy.context.active_object; o.name = name; o.data.materials.append(mat)
    # cylinder cap uv -> planks run along the diameter
    return o


def deck_mat():
    m = new_mat("deck"); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); br = nt.nodes.new("ShaderNodeTexBrick")
    br.inputs["Scale"].default_value = 7.0; br.inputs["Mortar Size"].default_value = 0.012; br.inputs["Brick Width"].default_value = 2.0; br.inputs["Row Height"].default_value = 0.16; br.offset = 0.5
    br.inputs["Color1"].default_value = (0.31, 0.24, 0.16, 1); br.inputs["Color2"].default_value = (0.2, 0.15, 0.1, 1); br.inputs["Mortar"].default_value = (0.02, 0.015, 0.01, 1)
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 120; nz.inputs["Detail"].default_value = 4
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 0.35
    nt.links.new(tc.outputs["Object"], br.inputs["Vector"]); nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    nt.links.new(br.outputs["Color"], mx.inputs[6]); nt.links.new(nz.outputs["Color"], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs["Base Color"])
    bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.6; nt.links.new(br.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = 0.7
    return m


def gravel_mat():
    m = new_mat("gravel_ground"); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    g = nt.nodes.new("ShaderNodeNewGeometry")
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 70; nz.inputs["Detail"].default_value = 10
    n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 4
    ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (0.16, 0.13, 0.095, 1); ramp.color_ramp.elements[1].color = (0.55, 0.49, 0.38, 1)
    mx = nt.nodes.new("ShaderNodeMath"); mx.operation = "MULTIPLY_ADD"; mx.inputs[1].default_value = 0.35
    nt.links.new(g.outputs["Position"], nz.inputs["Vector"]); nt.links.new(g.outputs["Position"], n2.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], mx.inputs[0]); nt.links.new(n2.outputs["Fac"], mx.inputs[2]); nt.links.new(mx.outputs[0], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    return m


GRAVEL = gravel_mat(); DECK = deck_mat(); GRASS = grass_mat(); BLADE = blade_mat()

# ---------------------------------------------------------------- ground
bpy.ops.mesh.primitive_plane_add(size=800, location=(0, 0, -0.005))
ground = bpy.context.active_object; ground.data.materials.append(GRASS)

c1 = next(c for c in L["circles"] if c["id"] == "C1"); cx, cz = c1["c"]
Y1 = [y for y in L["yurts"] if y["c"] == "C1"]
sx, sz = {"hero": (Y1[0]["x"], Y1[0]["z"]), "yard": (Y1[0]["x"], Y1[0]["z"])}.get(SHOT, (cx, cz))

# paths (gravel ribbons as boxes) near the subject
for a, b in ([] if True else L["paths"]):
    dx, dz = b[0] - a[0], b[1] - a[1]; ln = math.hypot(dx, dz)
    if min(math.hypot(a[0] - sx, a[1] - sz), math.hypot(b[0] - sx, b[1] - sz)) > 90: continue
    bpy.ops.mesh.primitive_plane_add(size=1, location=tb((a[0] + b[0]) / 2, 0.03, (a[1] + b[1]) / 2))
    o = bpy.context.active_object; o.scale = (ln, 3.2, 1.0); o.rotation_euler = (0, 0, math.atan2(-dz, dx))
    o.data.materials.append(GRAVEL)

# deck + fire pit + benches
disc("deck", 8.5, 0.18, DECK, cx, cz)
put("firepit", cx, cz, 0, y=0.18)
for i in range(7):
    a = (i + 0.5) / 7 * 2 * math.pi
    ob = put("bench", cx + math.cos(a) * 3.0, cz + math.sin(a) * 3.0, y=0.18)
    ob.rotation_euler = (0, 0, -a - math.pi / 2)

# yurts, yards
for y in Y1:
    o = put("yurt_finished", y["x"], y["z"], y["yaw"])
    yx, yz, ux, uz = y["yard"]
    tx, tz = -uz, ux
    for s in (-1, 1):
        bx, bz = yx + tx * s * 1.9, yz + tz * s * 1.9
        ob = put("raisedbed", bx, bz); ob.rotation_euler = (0, 0, math.atan2(-uz, ux))
        for r_ in range(3):
            for q in range(6):
                px = bx + ux * (-0.95 + q * 0.38) + tx * (-0.27 + r_ * 0.27); pz = bz + uz * (-0.95 + q * 0.38) + tz * (-0.27 + r_ * 0.27)
                put("plant", px, pz, rnd.random() * 6.28, y=0.255, s=0.7 + rnd.random() * 0.6)
    W, D = 9, 7
    corners = [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)]
    for k in range(4):
        a, b = corners[k], corners[(k + 1) % 4]
        Ls = math.hypot(b[0] - a[0], b[1] - a[1]); n = math.ceil(Ls / 2.4384)
        dirx = (b[0] - a[0]) / Ls * tx + (b[1] - a[1]) / Ls * ux; dirz = (b[0] - a[0]) / Ls * tz + (b[1] - a[1]) / Ls * uz
        for q in range(n):
            f = (q + 0.5) / n
            mx = yx + tx * (a[0] + (b[0] - a[0]) * f) + ux * (a[1] + (b[1] - a[1]) * f); mz = yz + tz * (a[0] + (b[0] - a[0]) * f) + uz * (a[1] + (b[1] - a[1]) * f)
            of = put("fence", mx, mz); of.rotation_euler = (0, 0, math.atan2(-dirz, dirx))
            of.scale = (Ls / n / 2.4384, 1, 1)

# trees around
for i in range(46):
    a = rnd.random() * 6.28; r = 26 + rnd.random() * 50
    x, z = cx + math.cos(a) * r, cz + math.sin(a) * r * 0.9
    if any(math.hypot(x - yy["x"], z - yy["z"]) < 14 for yy in L["yurts"]): continue
    k = rnd.choice(["pine1", "pine2", "oak1", "oak2"]); s = 0.8 + rnd.random() * 0.5
    put(k, x, z, rnd.random() * 6.28, s=s)

# ---------------------------------------------------------------- lawn hair
nx = 240; side = 56.0
bpy.ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=nx, size=side, location=tb(sx, 0.0, sz))
lawn = bpy.context.active_object; lawn.name = "lawn"
vg = lawn.vertex_groups.new(name="density")
me = lawn.data; wsum = []
paths = L["paths"]


def dist_seg(px, pz, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]; l2 = dx * dx + dz * dz
    t = max(0, min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2)); return math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t)


for v in me.vertices:
    wx = sx + v.co.x; wz = sz - v.co.y
    w = 1.0
    if any(math.hypot(wx - yy["x"], wz - yy["z"]) < 4.4 for yy in L["yurts"]): w = 0
    if math.hypot(wx - cx, wz - cz) < 9.0: w = 0
    if any(dist_seg(wx, wz, a, b) < 2.0 for a, b in paths): w = 0
    vg.add([v.index], w, "REPLACE")
bpy.ops.object.particle_system_add()
ps = lawn.particle_systems[0]; st = ps.settings
st.type = "HAIR"; st.count = 650000; st.hair_length = 0.22; st.render_type = "PATH"; st.use_advanced_hair = True
st.child_type = "NONE"; lawn.show_instancer_for_render = False; ps.vertex_group_density = "density"
try:
    st.root_radius = 0.9; st.tip_radius = 0.05; st.radius_scale = 0.012
except Exception as e:
    print("radius", e)
st.display_step = 1; st.render_step = 2
try: st.hair_step = 3
except Exception: pass
lawn.data.materials.append(BLADE)
try: st.material = len(lawn.data.materials)
except Exception: pass
try:
    st.normal_factor = 0.0; st.brownian_factor = 0.05; st.use_emit_random = True
except Exception: pass
sc.cycles_curves.shape = "THICK" if hasattr(sc, "cycles_curves") else None

# ---------------------------------------------------------------- world
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = nt.nodes["Background"]; sk = nt.nodes.new("ShaderNodeTexSky"); sk.sky_type = "MULTIPLE_SCATTERING"
dusk = SHOT in ("circle", "interior_dusk")
sk.sun_elevation = math.radians(5.0 if dusk else 24.0); sk.sun_rotation = math.radians(210); sk.air_density = 1.0; sk.sun_size = math.radians(0.6); sk.sun_disc = False
bg.inputs["Strength"].default_value = 0.28
sa = math.radians(5.0 if dusk else 28.0)
bpy.ops.object.light_add(type="SUN"); sun = bpy.context.active_object
sun.data.energy = 2.0 if dusk else 7.0; sun.data.angle = math.radians(0.6); sun.data.color = (1, 0.55, 0.3) if dusk else (1, 0.93, 0.82)
sun.rotation_euler = (math.pi / 2 - sa, 0, math.radians(30))
nt.links.new(sk.outputs["Color"], bg.inputs["Color"])

# ---------------------------------------------------------------- fire + lamp lights at dusk
if dusk:
    for k in range(3):
        bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=0.35 - 0.09 * k, depth=1.2 - 0.25 * k, location=tb(cx, 0.18 + 0.7 - 0.1 * k, cz))
        f = bpy.context.active_object; fm = new_mat(f"flame{k}"); b = fm.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (1, 0.4, 0.05, 1); b.inputs["Emission Color"].default_value = (1, 0.45 + 0.15 * k, 0.1, 1); b.inputs["Emission Strength"].default_value = 1.6
        b.inputs["Alpha"].default_value = 0.9 - 0.2 * k; f.data.materials.append(fm); bpy.ops.object.shade_smooth()
    bpy.ops.object.light_add(type="POINT", location=tb(cx, 0.9, cz)); li = bpy.context.active_object; li.data.energy = 2500; li.data.color = (1, 0.5, 0.2); li.data.shadow_soft_size = 0.3
    for y in Y1:   # lamp glow inside windows: warm point per yurt
        bpy.ops.object.light_add(type="POINT", location=tb(y["x"], 2.2, y["z"])); l2 = bpy.context.active_object; l2.data.energy = 400; l2.data.color = (1, 0.65, 0.35)

for m in bpy.data.materials:
    if m.name in ("window_lit", "lamp") and m.use_nodes:
        b = m.node_tree.nodes.get("Principled BSDF")
        if b: b.inputs["Emission Strength"].default_value = 6.0 if dusk else 0.8
    if m.name == "glass" and m.use_nodes:
        b = m.node_tree.nodes.get("Principled BSDF")
        if b:
            b.inputs["Roughness"].default_value = 0.05
            try: b.inputs["Transmission Weight"].default_value = 0.9; b.inputs["Alpha"].default_value = 1.0
            except Exception: pass

if SHOT == "interior":
    for (lx, ly, lz, e) in ((0, 2.35, 0.2, 260), (-1.2, 1.2, 1.4, 90), (1.4, 1.9, -0.6, 60)):
        ca, sa_ = math.cos(Y1[0]["yaw"]), math.sin(Y1[0]["yaw"])
        wx = Y1[0]["x"] + lx * ca + lz * sa_; wz = Y1[0]["z"] - lx * sa_ + lz * ca
        bpy.ops.object.light_add(type="POINT", location=tb(wx, ly, wz)); pl = bpy.context.active_object
        pl.data.energy = e; pl.data.color = (1, 0.72, 0.42); pl.data.shadow_soft_size = 0.15
# ---------------------------------------------------------------- camera
y0 = Y1[0]
def look(cam_pos, target, lens=30):
    bpy.ops.object.camera_add(location=tb(*cam_pos)); cam = bpy.context.active_object
    d = Vector(tb(*target)) - Vector(tb(*cam_pos))
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens; cam.data.sensor_width = 36
    sc.camera = cam
    return cam


door = lambda y, dist, h: (y["x"] + math.sin(y["yaw"]) * dist, h, y["z"] + math.cos(y["yaw"]) * dist)
if SHOT == "hero":
    ya = y0["yaw"] + 0.62
    cam = look((y0["x"] + math.sin(ya) * 12.5, 1.6, y0["z"] + math.cos(ya) * 12.5), (y0["x"], 2.0, y0["z"]), 30)
elif SHOT == "circle":
    cam = look((cx, 1.65, cz + 8.2), (cx, 1.7, cz - 4), 24)
elif SHOT == "yard":
    yx, yz, ux, uz = y0["yard"]
    cam = look((yx + ux * 5.2, 1.5, yz + uz * 5.2), (yx, 1.0, yz), 26)
elif SHOT == "interior":
    p = door(y0, 1.5, 1.55); t = door(y0, -2.4, 1.0)
    cam = look(p, t, 18)
else:
    cam = look((cx, 1.65, cz + 8.2), (cx, 1.7, cz - 4), 24)

# sun azimuth relative to camera: light from camera-left, 50 deg around
tgt = Vector(sc.camera.matrix_world.translation)
fw = sc.camera.matrix_world.to_quaternion() @ Vector((0, 0, -1))
phi_cam = math.atan2(-fw.y, -fw.x)
phi_sun = phi_cam + 0.95
sun.rotation_euler = (math.pi / 2 - sa, 0, math.atan2(math.cos(phi_sun), -math.sin(phi_sun)))

# ---------------------------------------------------------------- render settings
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
try: sc.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception: pass
sc.cycles.max_bounces = 8; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 4; sc.cycles.transparent_max_bounces = 16
sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.02
sc.render.resolution_x = int(1920 * SCALE); sc.render.resolution_y = int(1080 * SCALE); sc.render.resolution_percentage = 100
sc.render.threads_mode = "AUTO"
sc.view_settings.view_transform = "AgX"
try: sc.view_settings.look = "AgX - Punchy"
except Exception: pass
sc.view_settings.exposure = 0.0 if not dusk else 0.6
sc.render.image_settings.file_format = "JPEG"; sc.render.image_settings.quality = 92
sc.render.filepath = os.path.join(OUT, f"render_{SHOT}.jpg")
bpy.ops.render.render(write_still=True)
print("RENDERED", sc.render.filepath)
