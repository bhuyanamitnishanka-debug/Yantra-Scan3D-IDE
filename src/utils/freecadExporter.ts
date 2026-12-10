import { CADSpecs } from "../types/cad";

function hexToRgbTuple(hex: string, fallback: [number, number, number]): string {
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `(${fallback[0].toFixed(3)}, ${fallback[1].toFixed(3)}, ${fallback[2].toFixed(3)})`;
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return `(${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)})`;
}

export function buildFreeCadMacro(specs: CADSpecs): string {
  if (specs.type === "barrel") {
    const L = specs.length;
    const W = specs.width;
    const H = specs.height;
    const baseH = specs.baseHeight;
    const padT = specs.padThickness;
    const clr = specs.snapClearance;
    const keyD = specs.keyholeDiameter;
    const rungs = specs.rungCount;
    const caramelRgb = hexToRgbTuple(specs.chassisColor, [0.706, 0.412, 0.18]);
    const padRgb = hexToRgbTuple(specs.padColor, [0.094, 0.106, 0.125]);

    return `# -*- coding: utf-8 -*-
# ==============================================================================
# Yantra-Scan3D IDE · Editable Native FreeCAD Parametric Macro (.FCMacro)
# Assembly: Miniature Pilates Barrel Equipment Keychain
# Download FreeCAD: https://www.freecad.org/download/
# Target: Bambu Lab A1 · FDM 0.4 mm Nozzle · PLA / PETG (Non-AMS)
# Units: Millimeters (mm)
#
# HOW TO RUN IN FREECAD:
#   Macro -> Macros... -> Select this .FCMacro file -> Execute
#   Creates 5 separate editable B-Rep solid bodies in the model tree.
# ==============================================================================

import math
import FreeCAD as App
import Part

DOC_NAME = "Pilates_Barrel_Keychain"
if DOC_NAME in App.listDocuments():
    App.closeDocument(DOC_NAME)
doc = App.newDocument(DOC_NAME)

# --- Parametric Dimensions (Exact Assembled Envelope: ${L} x ${W} x ${H} mm) ---
LENGTH           = ${L}     # X-axis length (mm)
WIDTH            = ${W}     # Y-axis width (mm)
HEIGHT           = ${H}     # Z-axis height (mm)
BASE_HEIGHT      = ${baseH}    # Rectangular caramel base thickness (mm)
PAD_THICKNESS    = ${padT}    # Separate black top cushion thickness (mm)
SNAP_CLEARANCE   = ${clr}    # FDM 0.4mm nozzle snap-fit clearance (mm)
KEYHOLE_DIAMETER = ${keyD}    # Reinforced keychain attachment hole (mm)
RUNG_COUNT       = ${rungs}      # Horizontal front ladder bars

# Set True for exploded view inside FreeCAD viewport
EXPLODED_VIEW = False

CARAMEL_RGB = ${caramelRgb}
BLACK_RGB   = ${padRgb}

# Derived coordinates (CAD Z-up)
key_x           = -LENGTH / 2.0 + 4.4
barrel_radius   = min(14.5, (LENGTH - 18.0) * 0.43)
barrel_center_x = -LENGTH / 2.0 + 8.8 + barrel_radius
barrel_center_z = HEIGHT - PAD_THICKNESS - barrel_radius
support_depth   = 6.4
support_thick   = 4.8
support_x       = LENGTH / 2.0 - support_depth / 2.0
support_top_z   = HEIGHT - 0.6
support_y_off   = WIDTH / 2.0 - support_thick / 2.0

def add_body(name, shape, rgb):
    obj = doc.addObject("Part::Feature", name)
    obj.Shape = shape
    if App.GuiUp and hasattr(obj, "ViewObject"):
        obj.ViewObject.ShapeColor = rgb
    return obj

def make_rounded_plate(length, width, height, radius=2.2):
    hw = length / 2.0
    hy = width / 2.0
    r = min(radius, hw * 0.45, hy * 0.45)
    pts = [
        App.Vector(-hw + r, -hy, 0),
        App.Vector(hw - r, -hy, 0),
        App.Vector(hw, -hy + r, 0),
        App.Vector(hw, hy - r, 0),
        App.Vector(hw - r, hy, 0),
        App.Vector(-hw + r, hy, 0),
        App.Vector(-hw, hy - r, 0),
        App.Vector(-hw, -hy + r, 0),
    ]
    wire = Part.makePolygon(pts + [pts[0]])
    face = Part.Face(wire)
    solid = face.extrude(App.Vector(0, 0, height))
    # Fillet vertical edges for smooth rounded corners
    v_edges = [e for e in solid.Edges if abs(e.Vertexes[0].Point.z - e.Vertexes[1].Point.z) > height * 0.8]
    if v_edges:
        try:
            solid = solid.makeFillet(r * 0.85, v_edges)
        except Exception:
            pass
    return solid

# ==============================================================================
# 1. CARAMEL RECTANGULAR BASE + KEYCHAIN COLLAR + BLIND SNAP SOCKETS
# ==============================================================================
base_solid = make_rounded_plate(LENGTH, WIDTH, BASE_HEIGHT, 2.2)
collar = Part.makeCylinder(
    KEYHOLE_DIAMETER / 2.0 + 1.9,
    1.1,
    App.Vector(key_x, 0, BASE_HEIGHT),
    App.Vector(0, 0, 1),
)
base_solid = base_solid.fuse(collar)

# Keychain through-hole
keyhole_cut = Part.makeCylinder(
    KEYHOLE_DIAMETER / 2.0,
    BASE_HEIGHT + 3.0,
    App.Vector(key_x, 0, -0.5),
    App.Vector(0, 0, 1),
)
base_solid = base_solid.cut(keyhole_cut)

# Blind female snap-fit sockets for barrel & front supports
barrel_pins = [
    (barrel_center_x - 7.5, -WIDTH * 0.25),
    (barrel_center_x - 7.5,  WIDTH * 0.25),
    (barrel_center_x + 6.5, -WIDTH * 0.25),
    (barrel_center_x + 6.5,  WIDTH * 0.25),
]
for px, py in barrel_pins:
    pocket = Part.makeBox(4.6, 3.2, 2.2, App.Vector(px - 2.3, py - 1.6, BASE_HEIGHT - 2.2))
    base_solid = base_solid.cut(pocket)

for side in (-1.0, 1.0):
    spocket = Part.makeBox(
        4.8, 3.4, 2.2,
        App.Vector(support_x - 2.4, side * support_y_off - 1.7, BASE_HEIGHT - 2.2),
    )
    base_solid = base_solid.cut(spocket)

add_body("01_caramel_base_frame", base_solid, CARAMEL_RGB)

# ==============================================================================
# 2. CURVED SEMICYLINDRICAL CARAMEL BARREL BODY + MALE PINS + TOP KEYWAYS
# ==============================================================================
x_left = barrel_center_x - barrel_radius
x_right = barrel_center_x + barrel_radius
arc_pts = [App.Vector(x_left, -WIDTH / 2.0, BASE_HEIGHT), App.Vector(x_right, -WIDTH / 2.0, BASE_HEIGHT)]
segs = 48
for i in range(segs + 1):
    ang = math.pi * i / segs
    arc_pts.append(App.Vector(
        barrel_center_x + math.cos(ang) * barrel_radius,
        -WIDTH / 2.0,
        barrel_center_z + math.sin(ang) * barrel_radius,
    ))
arc_pts.append(arc_pts[0])
barrel_face = Part.Face(Part.makePolygon(arc_pts))
barrel_solid = barrel_face.extrude(App.Vector(0, WIDTH, 0))

# Central top female keyway notches for black pad locking ribs
notch_len = 13.0
for deg in (54.0, 126.0):
    rad = math.radians(deg)
    nx = barrel_center_x + math.cos(rad) * (barrel_radius - 0.9)
    nz = barrel_center_z + math.sin(rad) * (barrel_radius - 0.9)
    slot = Part.makeBox(2.6, notch_len, 2.6, App.Vector(nx - 1.3, -notch_len / 2.0, nz - 1.3))
    barrel_solid = barrel_solid.cut(slot)

# 4 male snap-fit alignment pins
pin_w = 4.6 - SNAP_CLEARANCE * 2.0
pin_d = 3.2 - SNAP_CLEARANCE * 2.0
for px, py in barrel_pins:
    pin = Part.makeBox(pin_w, pin_d, 2.0, App.Vector(px - pin_w / 2.0, py - pin_d / 2.0, BASE_HEIGHT - 2.0))
    barrel_solid = barrel_solid.fuse(pin)

if EXPLODED_VIEW:
    barrel_solid.translate(App.Vector(-4.0, 0, 10.0))
add_body("02_caramel_barrel_body", barrel_solid, CARAMEL_RGB)

# ==============================================================================
# 3. SEPARATE BLACK CURVED TOP PAD + UNDERSIDE SNAP RIBS (NON-AMS)
# ==============================================================================
r_in = barrel_radius
r_out = barrel_radius + PAD_THICKNESS
a_start = math.radians(16.0)
a_end = math.radians(164.0)
pad_pts = []
steps = 44
for i in range(steps + 1):
    a = a_start + (a_end - a_start) * (i / steps)
    pad_pts.append(App.Vector(barrel_center_x + math.cos(a) * r_out, -WIDTH / 2.0, barrel_center_z + math.sin(a) * r_out))
for i in range(steps, -1, -1):
    a = a_start + (a_end - a_start) * (i / steps)
    pad_pts.append(App.Vector(barrel_center_x + math.cos(a) * r_in, -WIDTH / 2.0, barrel_center_z + math.sin(a) * r_in))
pad_pts.append(pad_pts[0])
pad_solid = Part.Face(Part.makePolygon(pad_pts)).extrude(App.Vector(0, WIDTH, 0))

rib_len = notch_len - SNAP_CLEARANCE * 2.0
for deg in (54.0, 126.0):
    rad = math.radians(deg)
    rx = barrel_center_x + math.cos(rad) * (barrel_radius - 0.8)
    rz = barrel_center_z + math.sin(rad) * (barrel_radius - 0.8)
    rib = Part.makeBox(2.4 - SNAP_CLEARANCE * 2.0, rib_len, 2.0, App.Vector(rx - 1.0, -rib_len / 2.0, rz - 1.0))
    pad_solid = pad_solid.fuse(rib)

if EXPLODED_VIEW:
    pad_solid.translate(App.Vector(-4.0, 0, 22.0))
add_body("03_black_top_pad", pad_solid, BLACK_RGB)

# ==============================================================================
# 4. TWO CARAMEL FRONT VERTICAL SUPPORTS + TENONS + RUNG SOCKETS
# ==============================================================================
rung_min_z = BASE_HEIGHT + 4.8
rung_max_z = support_top_z - 4.0
rung_zs = [
    rung_min_z + (0.5 if RUNG_COUNT == 1 else i / (RUNG_COUNT - 1)) * (rung_max_z - rung_min_z)
    for i in range(RUNG_COUNT)
]

support_compounds = []
tenon_w = 4.8 - SNAP_CLEARANCE * 2.0
tenon_d = 3.4 - SNAP_CLEARANCE * 2.0
post_r = support_depth / 2.0
straight_h = support_top_z - BASE_HEIGHT - post_r

for side in (-1.0, 1.0):
    yc = side * (support_y_off + (3.5 if EXPLODED_VIEW else 0.0))
    post = Part.makeBox(
        support_depth, support_thick, straight_h,
        App.Vector(support_x - post_r, yc - support_thick / 2.0, BASE_HEIGHT),
    )
    cap = Part.makeCylinder(
        post_r, support_thick,
        App.Vector(support_x, yc - support_thick / 2.0, BASE_HEIGHT + straight_h),
        App.Vector(0, 1, 0),
    )
    tenon = Part.makeBox(
        tenon_w, tenon_d, 2.0,
        App.Vector(support_x - tenon_w / 2.0, yc - tenon_d / 2.0, BASE_HEIGHT - 2.0),
    )
    one_post = post.fuse(cap).fuse(tenon)
    for rz in rung_zs:
        sock = Part.makeCylinder(
            1.15, 2.2,
            App.Vector(support_x, yc - side * (support_thick / 2.0 + 0.1), rz),
            App.Vector(0, side, 0),
        )
        one_post = one_post.cut(sock)
    support_compounds.append(one_post)

supports_solid = Part.makeCompound(support_compounds)
if EXPLODED_VIEW:
    supports_solid.translate(App.Vector(10.0, 0, 7.0))
add_body("04_caramel_front_supports", supports_solid, CARAMEL_RGB)

# ==============================================================================
# 5. HORIZONTAL CONNECTING LADDER BARS + STEPPED MALE PRESS-FIT PINS
# ==============================================================================
inner_span = WIDTH - support_thick * 2.0
bar_solids = []
for rz in rung_zs:
    bar = Part.makeCylinder(
        1.6, inner_span,
        App.Vector(support_x, -inner_span / 2.0, rz),
        App.Vector(0, 1, 0),
    )
    pins = Part.makeCylinder(
        1.15 - SNAP_CLEARANCE * 0.5, inner_span + 4.2,
        App.Vector(support_x, -(inner_span + 4.2) / 2.0, rz),
        App.Vector(0, 1, 0),
    )
    bar_solids.append(bar.fuse(pins))

bars_solid = Part.makeCompound(bar_solids)
if EXPLODED_VIEW:
    bars_solid.translate(App.Vector(20.0, 0, 7.0))
add_body("05_caramel_ladder_bars", bars_solid, CARAMEL_RGB)

doc.recompute()
if App.GuiUp:
    import FreeCADGui as Gui
    Gui.SendMsgToActiveView("ViewFit")
    Gui.activeDocument().activeView().viewAxometric()
`;
  }

  return `# -*- coding: utf-8 -*-
# ==============================================================================
# Yantra-Scan3D IDE · FreeCAD Parametric Reference Macro (.FCMacro)
# Assembly Type: ${specs.type}
# Download FreeCAD: https://www.freecad.org/download/
# Parameters: ${JSON.stringify(specs)}
# ==============================================================================

import FreeCAD as App
import Part

doc = App.newDocument("Yantra_Scan3D_${specs.type}")
# Active parametric JSON specification:
SPECS = ${JSON.stringify(specs, null, 2)}
doc.recompute()
`;
}

export function downloadFreeCadMacro(specs: CADSpecs): void {
  const macroText = buildFreeCadMacro(specs);
  const blob = new Blob([macroText], { type: "text/x-python;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `yantra_scan3d_${specs.type}.FCMacro`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
