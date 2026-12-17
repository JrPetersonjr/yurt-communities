"""Shared textures and materials for the CAD scripts."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import *

# ------------------------------------------------------------------ materials
Tw = tex_wood("t_spruce", (0.86, 0.70, 0.45), (0.60, 0.43, 0.24), grain=24)
Tpt = tex_wood("t_pt", (0.70, 0.68, 0.45), (0.46, 0.47, 0.27), grain=24)
Tlvl = tex_wood("t_lvl", (0.90, 0.77, 0.54), (0.74, 0.58, 0.36), grain=70, ring=0.25)
Tply = tex_wood("t_ply", (0.86, 0.69, 0.45), (0.68, 0.50, 0.28), grain=44, ring=0.35)
Tcedar = tex_wood("t_cedar", (0.74, 0.44, 0.27), (0.52, 0.28, 0.16), grain=18)
Tdoor = tex_wood("t_door", (0.50, 0.30, 0.16), (0.32, 0.18, 0.09), grain=16)
Tosb = tex_osb("t_osb")
Tpine = tex_pine_tg("t_pine")
Tfab = tex_fabric("t_fabric")
Tconc = tex_speckle("t_concrete", (0.66, 0.65, 0.62), 0.35, fine=1.0)
Tgrav = tex_gravel("t_gravel")
Tsoil = tex_speckle("t_soil", (0.25, 0.17, 0.11), 0.5)
Tstone = tex_speckle("t_stone", (0.55, 0.53, 0.48), 0.6, fine=1.4)

M_ = {
    "wood": mat("wood", tex=Tw, rough=0.8), "pt": mat("pt_wood", tex=Tpt, rough=0.85), "lvl": mat("lvl", tex=Tlvl, rough=0.7),
    "ply": mat("plywood", tex=Tply, rough=0.75), "osb": mat("osb", tex=Tosb, rough=0.9), "cedar": mat("cedar", tex=Tcedar, rough=0.7),
    "pine": mat("pine_tg", tex=Tpine, rough=0.55), "door": mat("door_wood", tex=Tdoor, rough=0.5),
    "fabric": mat("fabric", tex=Tfab, rough=0.95), "conc": mat("concrete", tex=Tconc, rough=0.95), "gravel": mat("gravel", tex=Tgrav, rough=1.0),
    "foam": mat("xps", color=(0.45, 0.72, 0.9), rough=0.9), "wool": mat("mineral_wool", color=(0.86, 0.78, 0.42), rough=1.0),
    "wrap": mat("housewrap", color=(0.86, 0.88, 0.9), rough=0.8), "iw": mat("ice_water", color=(0.07, 0.07, 0.08), rough=0.6),
    "galv": mat("galvanized", color=(0.66, 0.68, 0.71), metal=0.85, rough=0.42), "black": mat("stove_black", color=(0.045, 0.045, 0.05), metal=0.55, rough=0.5),
    "pex": mat("pex_orange", color=(0.95, 0.38, 0.1), rough=0.35), "pexb": mat("pex_blue", color=(0.15, 0.4, 0.85), rough=0.35),
    "brass": mat("brass", color=(0.8, 0.6, 0.25), metal=0.9, rough=0.35), "glass": mat("glass", color=(0.72, 0.86, 0.95), alpha=0.28, rough=0.05, metal=0.0),
    "acrylic": mat("acrylic", color=(0.8, 0.9, 0.97), alpha=0.32, rough=0.05), "rubber": mat("rubber", color=(0.03, 0.03, 0.035), rough=0.9),
    "tile": mat("tile", color=(0.38, 0.36, 0.34), rough=0.55), "white": mat("white_paint", color=(0.93, 0.92, 0.88), rough=0.5),
    "gasket": mat("gasket", color=(0.05, 0.05, 0.06), rough=1.0), "steel": mat("steel", color=(0.5, 0.52, 0.55), metal=0.9, rough=0.4),
    "blanket": mat("blanket", color=(0.71, 0.31, 0.16), rough=1.0), "linen": mat("linen", color=(0.93, 0.9, 0.82), rough=1.0),
    "rug": mat("rug", color=(0.42, 0.2, 0.14), rough=1.0), "lamp": mat("lamp", color=(1.0, 0.85, 0.55), emit=(1.0, 0.7, 0.35), emit_strength=2.0, rough=0.6),
    "soil": mat("soil", tex=Tsoil, rough=1.0), "stone": mat("stone", tex=Tstone, rough=0.95), "green": mat("leaf", color=(0.25, 0.5, 0.18), rough=0.9),
    "fork": mat("alarm_led", color=(0.8, 0.1, 0.1), emit=(1, 0.1, 0.1), emit_strength=1.0),
}



M_["stucco"] = mat("block", tex=tex_speckle("t_block", (0.62, 0.6, 0.56), 0.45, fine=0.8), rough=0.95)
M_["metal_roof"] = mat("metal_roof", color=(0.45, 0.2, 0.12), metal=0.7, rough=0.45)
M_["metal_wall"] = mat("metal_wall", color=(0.52, 0.56, 0.6), metal=0.7, rough=0.5)
M_["siding"] = mat("siding_green", color=(0.17, 0.3, 0.23), rough=0.7)
M_["rv_body"] = mat("rv_body", color=(0.93, 0.92, 0.88), rough=0.35)
M_["rv_stripe"] = mat("rv_stripe", color=(0.71, 0.31, 0.16), rough=0.4)
M_["tire"] = mat("tire", color=(0.04, 0.04, 0.045), rough=0.9)
M_["red_brick"] = mat("brick", color=(0.5, 0.25, 0.18), rough=0.95)
M_["window_lit"] = mat("window_lit", color=(1.0, 0.9, 0.65), emit=(1.0, 0.65, 0.3), emit_strength=1.5, rough=0.3)
M_["water"] = mat("water", color=(0.1, 0.25, 0.35), metal=0.1, rough=0.1)
M_["flower_w"] = mat("flower_white", color=(0.95, 0.95, 0.9), rough=0.8)
M_["fruit"] = mat("fruit_red", color=(0.8, 0.12, 0.08), rough=0.5)
M_["post_cap"] = mat("post_cap", color=(0.3, 0.3, 0.32), metal=0.6, rough=0.5)
