import { CADSpecs } from "../types/cad";

export function buildCadQuerySource(specs: CADSpecs): string {
  if (specs.type === "barrel") {
    const L = specs.length;
    const W = specs.width;
    const H = specs.height;
    const baseH = specs.baseHeight;
    const padT = specs.padThickness;
    const clr = specs.snapClearance;
    const keyD = specs.keyholeDiameter;
    const rungs = specs.rungCount;

    return `# ==============================================================================
# Yantra-Scan3D IDE · Parametric CadQuery Assembly (.py)
# Compatible with TextoCAD MCP (https://textocad.com/api/mcp) & CQ-Editor
# Target: Bambu Lab A1 · FDM 0.4 mm Nozzle · PLA / PETG (Non-AMS)
# Units: Millimeters (mm)
# ==============================================================================

import math
import cadquery as cq

# --- Exact Assembled Dimensions: ${L} x ${W} x ${H} mm ---
LENGTH = ${L}
WIDTH = ${W}
HEIGHT = ${H}
BASE_HEIGHT = ${baseH}
PAD_THICKNESS = ${padT}
SNAP_CLEARANCE = ${clr}
KEYHOLE_DIAMETER = ${keyD}
RUNG_COUNT = ${rungs}

key_x = -LENGTH / 2.0 + 4.4
barrel_radius = min(14.5, (LENGTH - 18.0) * 0.43)
barrel_center_x = -LENGTH / 2.0 + 8.8 + barrel_radius
barrel_center_z = HEIGHT - PAD_THICKNESS - barrel_radius
support_depth = 6.4
support_thick = 4.8
support_x = LENGTH / 2.0 - support_depth / 2.0
support_top_z = HEIGHT - 0.6
support_y_off = WIDTH / 2.0 - support_thick / 2.0

# 1. Caramel Rectangular Base + Reinforced Keychain Collar + Female Sockets
base_frame = (
    cq.Workplane("XY")
    .rect(LENGTH, WIDTH)
    .extrude(BASE_HEIGHT)
    .edges("|Z")
    .fillet(2.2)
    .faces(">Z")
    .workplane()
    .center(key_x, 0)
    .circle(KEYHOLE_DIAMETER / 2.0 + 1.9)
    .extrude(1.1)
    .faces("<Z")
    .workplane()
    .center(key_x, 0)
    .hole(KEYHOLE_DIAMETER)
)

barrel_pins = [
    (barrel_center_x - 7.5, -WIDTH * 0.25),
    (barrel_center_x - 7.5, WIDTH * 0.25),
    (barrel_center_x + 6.5, -WIDTH * 0.25),
    (barrel_center_x + 6.5, WIDTH * 0.25),
]
for px, py in barrel_pins:
    base_frame = base_frame.cut(
        cq.Workplane("XY")
        .center(px, py)
        .rect(4.6, 3.2)
        .extrude(2.2)
        .translate((0, 0, BASE_HEIGHT - 2.2))
    )

for side in (-1.0, 1.0):
    base_frame = base_frame.cut(
        cq.Workplane("XY")
        .center(support_x, side * support_y_off)
        .rect(4.8, 3.4)
        .extrude(2.2)
        .translate((0, 0, BASE_HEIGHT - 2.2))
    )

# 2. Curved Semicylindrical Caramel Barrel Body + Male Pins + Top Keyways
barrel_body = (
    cq.Workplane("XZ")
    .center(barrel_center_x, barrel_center_z)
    .moveTo(-barrel_radius, BASE_HEIGHT - barrel_center_z)
    .lineTo(barrel_radius, BASE_HEIGHT - barrel_center_z)
    .lineTo(barrel_radius, 0)
    .threePointArc((0, barrel_radius), (-barrel_radius, 0))
    .close()
    .extrude(WIDTH / 2.0, both=True)
)

pin_w = 4.6 - SNAP_CLEARANCE * 2.0
pin_d = 3.2 - SNAP_CLEARANCE * 2.0
for px, py in barrel_pins:
    barrel_body = barrel_body.union(
        cq.Workplane("XY")
        .center(px, py)
        .rect(pin_w, pin_d)
        .extrude(2.0)
        .translate((0, 0, BASE_HEIGHT - 2.0))
    )

for deg in (54.0, 126.0):
    rad = math.radians(deg)
    nx = barrel_center_x + math.cos(rad) * (barrel_radius - 0.9)
    nz = barrel_center_z + math.sin(rad) * (barrel_radius - 0.9)
    barrel_body = barrel_body.cut(
        cq.Workplane("XY").center(nx, 0).rect(2.6, 13.0).extrude(2.6).translate((0, 0, nz - 1.3))
    )

# 3. Separate Black Curved Top Pad + Underside Snap Ribs
r_in = barrel_radius
r_out = barrel_radius + PAD_THICKNESS
a0, a1 = math.radians(16.0), math.radians(164.0)
amid = (a0 + a1) / 2.0
top_pad = (
    cq.Workplane("XZ")
    .moveTo(barrel_center_x + math.cos(a0) * r_out, barrel_center_z + math.sin(a0) * r_out)
    .threePointArc(
        (barrel_center_x + math.cos(amid) * r_out, barrel_center_z + math.sin(amid) * r_out),
        (barrel_center_x + math.cos(a1) * r_out, barrel_center_z + math.sin(a1) * r_out),
    )
    .lineTo(barrel_center_x + math.cos(a1) * r_in, barrel_center_z + math.sin(a1) * r_in)
    .threePointArc(
        (barrel_center_x + math.cos(amid) * r_in, barrel_center_z + math.sin(amid) * r_in),
        (barrel_center_x + math.cos(a0) * r_in, barrel_center_z + math.sin(a0) * r_in),
    )
    .close()
    .extrude(WIDTH / 2.0, both=True)
)

rib_len = 13.0 - SNAP_CLEARANCE * 2.0
for deg in (54.0, 126.0):
    rad = math.radians(deg)
    rx = barrel_center_x + math.cos(rad) * (barrel_radius - 0.8)
    rz = barrel_center_z + math.sin(rad) * (barrel_radius - 0.8)
    top_pad = top_pad.union(
        cq.Workplane("XY")
        .center(rx, 0)
        .rect(2.4 - SNAP_CLEARANCE * 2.0, rib_len)
        .extrude(2.0)
        .translate((0, 0, rz - 1.0))
    )

# 4. Two Caramel Front Vertical Supports + Male Tenons
post_r = support_depth / 2.0
straight_h = support_top_z - BASE_HEIGHT - post_r
supports = []
for side in (-1.0, 1.0):
    yc = side * support_y_off
    post = (
        cq.Workplane("XZ")
        .center(support_x, BASE_HEIGHT)
        .moveTo(-post_r, 0)
        .lineTo(post_r, 0)
        .lineTo(post_r, straight_h)
        .threePointArc((0, straight_h + post_r), (-post_r, straight_h))
        .close()
        .extrude(support_thick / 2.0, both=True)
        .translate((0, yc, 0))
    )
    tenon = (
        cq.Workplane("XY")
        .center(support_x, yc)
        .rect(4.8 - SNAP_CLEARANCE * 2.0, 3.4 - SNAP_CLEARANCE * 2.0)
        .extrude(2.0)
        .translate((0, 0, BASE_HEIGHT - 2.0))
    )
    supports.append(post.union(tenon))
front_supports = supports[0].union(supports[1])

# 5. Horizontal Connecting Ladder Bars + Press-Fit Pins
inner_span = WIDTH - support_thick * 2.0
rung_min_z = BASE_HEIGHT + 4.8
rung_max_z = support_top_z - 4.0
ladder_bars = None
for i in range(RUNG_COUNT):
    t = 0.5 if RUNG_COUNT == 1 else i / (RUNG_COUNT - 1)
    rz = rung_min_z + t * (rung_max_z - rung_min_z)
    rung = (
        cq.Workplane("XZ")
        .center(support_x, rz)
        .circle(1.6)
        .extrude(inner_span / 2.0, both=True)
        .union(
            cq.Workplane("XZ")
            .center(support_x, rz)
            .circle(1.15 - SNAP_CLEARANCE * 0.5)
            .extrude((inner_span + 4.2) / 2.0, both=True)
        )
    )
    ladder_bars = rung if ladder_bars is None else ladder_bars.union(rung)

# Assemble named multi-body STEP / exportable parts
assy = (
    cq.Assembly(name="Pilates_Barrel_Keychain")
    .add(base_frame, name="01_caramel_base_frame", color=cq.Color("${specs.chassisColor}"))
    .add(barrel_body, name="02_caramel_barrel_body", color=cq.Color("${specs.chassisColor}"))
    .add(top_pad, name="03_black_top_pad", color=cq.Color("${specs.padColor}"))
    .add(front_supports, name="04_caramel_front_supports", color=cq.Color("${specs.chassisColor}"))
    .add(ladder_bars, name="05_caramel_ladder_bars", color=cq.Color("${specs.chassisColor}"))
)

if __name__ == "__main__":
    assy.save("pilates_barrel_keychain.step")
`;
  }

  return `# ==============================================================================
# Yantra-Scan3D IDE · Parametric CadQuery Script (.py)
# Compatible with TextoCAD MCP (https://textocad.com/api/mcp)
# Assembly Type: ${specs.type}
# ==============================================================================

import cadquery as cq

SPECS = ${JSON.stringify(specs, null, 2)}
`;
}

export function downloadCadQuerySource(specs: CADSpecs): void {
  const pyText = buildCadQuerySource(specs);
  const blob = new Blob([pyText], { type: "text/x-python;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `yantra_scan3d_${specs.type}_cadquery.py`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
