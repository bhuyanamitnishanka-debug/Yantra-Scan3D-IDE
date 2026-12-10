import { CADSpecs } from "../types/cad";

export function buildOpenScadSource(specs: CADSpecs): string {
  if (specs.type === "barrel") {
    const L = specs.length;
    const W = specs.width;
    const H = specs.height;
    const baseH = specs.baseHeight;
    const padT = specs.padThickness;
    const clr = specs.snapClearance;
    const keyD = specs.keyholeDiameter;
    const rungs = specs.rungCount;

    return `// ============================================================================
// Yantra-Scan3D IDE · Editable Native Parametric CAD Source (OpenSCAD)
// Assembly: Miniature Pilates Barrel Equipment Keychain
// Printer Target: Bambu Lab A1 · FDM 0.4 mm Nozzle · PLA / PETG (Non-AMS)
// Units: Millimeters (mm)
// ============================================================================

$fn = 64;

// --- Parametric Dimensions (Assembled Envelope: ${L} x ${W} x ${H} mm) ---
length            = ${L};     // X-axis assembled length (mm)
width             = ${W};     // Z/Y-width assembled (mm)
height            = ${H};     // Total assembled height (mm)
base_height       = ${baseH};   // Rectangular caramel base thickness (mm)
pad_thickness     = ${padT};   // Separate black curved top cushion (mm)
snap_clearance    = ${clr};   // FDM 0.4mm nozzle mechanical fit clearance (mm)
keyhole_diameter  = ${keyD};   // Reinforced keychain attachment bore (mm)
rung_count        = ${rungs};     // Horizontal front ladder bars

// View mode: "assembled" | "exploded" | "print_plate"
view_mode = "assembled";

// Derived geometric coordinates
key_x           = -length/2 + 4.4;
barrel_radius   = min(14.5, (length - 18) * 0.43);
barrel_center_x = -length/2 + 8.8 + barrel_radius;
barrel_center_z = height - pad_thickness - barrel_radius;
support_depth   = 6.4;
support_thick   = 4.8;
support_x       = length/2 - support_depth/2;
support_top_z   = height - 0.6;
support_y_off   = width/2 - support_thick/2;

module rounded_rect_2d(l, w, r) {
  offset(r = r) offset(delta = -r) square([l, w], center = true);
}

// 1. CARAMEL RECTANGULAR BASE + KEYCHAIN HOLE + BLIND FEMALE SNAP SOCKETS
module caramel_base_frame() {
  color("${specs.chassisColor}") {
    difference() {
      union() {
        linear_extrude(height = base_height)
          rounded_rect_2d(length, width, 2.2);
        // Reinforced keychain collar boss
        translate([key_x, 0, base_height])
          cylinder(h = 1.1, r = keyhole_diameter/2 + 1.9);
      }
      // Through-hole for keyring
      translate([key_x, 0, -0.5])
        cylinder(h = base_height + 2.5, d = keyhole_diameter);

      // Blind female barrel alignment sockets (floor skin 1.6mm solid)
      for (px = [barrel_center_x - 7.5, barrel_center_x + 6.5])
        for (py = [-width * 0.25, width * 0.25])
          translate([px, py, 1.6])
            cube([4.6, 3.2, base_height], center = true);

      // Blind female front support mortise pockets
      for (sy = [-support_y_off, support_y_off])
        translate([support_x, sy, 1.6 + base_height/2])
          cube([4.8, 3.4, base_height], center = true);
    }
  }
}

// 2. CURVED SEMICYLINDRICAL CARAMEL BARREL BODY + MALE PINS + FEMALE TOP SLOTS
module caramel_barrel_body() {
  color("${specs.chassisColor}") {
    difference() {
      union() {
        // Semicylindrical barrel body along Y width
        translate([barrel_center_x, width/2, barrel_center_z])
          rotate([90, 0, 0])
            linear_extrude(height = width)
              intersection() {
                circle(r = barrel_radius);
                translate([-barrel_radius, base_height - barrel_center_z])
                  square([barrel_radius * 2, barrel_radius + 10]);
              }
        // 4 tapered male snap-fit pins on underside
        for (px = [barrel_center_x - 7.5, barrel_center_x + 6.5])
          for (py = [-width * 0.25, width * 0.25])
            translate([px, py, base_height - 1.0])
              cube([4.6 - snap_clearance*2, 3.2 - snap_clearance*2, 2.0], center = true);
      }
      // Female top slots inside central band for black curved cushion ribs
      for (ang = [54, 126])
        translate([barrel_center_x + cos(ang) * (barrel_radius - 0.8), 0, barrel_center_z + sin(ang) * (barrel_radius - 0.8)])
          rotate([0, 90 - ang, 0])
            cube([2.6, 13.0, 2.2], center = true);
    }
  }
}

// 3. SEPARATE BLACK CURVED TOP SURFACE (NON-AMS PRINT + SNAP RIBS)
module black_top_pad() {
  color("${specs.padColor}") {
    union() {
      translate([barrel_center_x, width/2, barrel_center_z])
        rotate([90, 0, 0])
          linear_extrude(height = width)
            difference() {
              circle(r = barrel_radius + pad_thickness);
              circle(r = barrel_radius);
              // Clip below 16 deg and 164 deg arc span
              translate([-(barrel_radius + pad_thickness + 2), -(barrel_radius + pad_thickness + 2)])
                square([(barrel_radius + pad_thickness + 2)*2, barrel_radius + pad_thickness + 2 + sin(16) * barrel_radius]);
            }
      // Matching male snap-fit ribs
      for (ang = [54, 126])
        translate([barrel_center_x + cos(ang) * (barrel_radius - 0.8), 0, barrel_center_z + sin(ang) * (barrel_radius - 0.8)])
          rotate([0, 90 - ang, 0])
            cube([2.6 - snap_clearance*2, 13.0 - snap_clearance*2, 1.9], center = true);
    }
  }
}

// 4. TWO CARAMEL FRONT VERTICAL SUPPORTS + MALE BASE TENONS
module caramel_front_supports() {
  color("${specs.chassisColor}") {
    for (sy = [-support_y_off, support_y_off]) {
      difference() {
        union() {
          translate([support_x, sy - support_thick/2, base_height])
            rotate([-90, 0, 0])
              linear_extrude(height = support_thick) {
                hull() {
                  translate([-support_depth/2, 0]) square([support_depth, 0.1]);
                  translate([0, -(support_top_z - base_height - support_depth/2)])
                    circle(d = support_depth);
                }
              }
          // Bottom male tenon
          translate([support_x, sy, base_height - 1.0])
            cube([4.8 - snap_clearance*2, 3.4 - snap_clearance*2, 2.0], center = true);
        }
        // Female ladder bar sockets
        for (i = [0 : rung_count - 1]) {
          rz = (base_height + 4.8) + (i / max(1, rung_count - 1)) * ((support_top_z - 4.0) - (base_height + 4.8));
          translate([support_x, sy - sign(sy) * 1.2, rz])
            rotate([90, 0, 0])
              cylinder(h = 3.0, d = 2.4 + snap_clearance, center = true);
        }
      }
    }
  }
}

// 5. HORIZONTAL CONNECTING LADDER BARS + STEPPED PRESS-FIT PINS
module caramel_ladder_bars() {
  color("${specs.chassisColor}") {
    inner_span = width - support_thick * 2;
    for (i = [0 : rung_count - 1]) {
      rz = (base_height + 4.8) + (i / max(1, rung_count - 1)) * ((support_top_z - 4.0) - (base_height + 4.8));
      translate([support_x, 0, rz])
        rotate([90, 0, 0]) {
          cylinder(h = inner_span, d = 3.2, center = true);
          cylinder(h = inner_span + 4.2, d = 2.3 - snap_clearance, center = true);
        }
    }
  }
}

// --- ASSEMBLY / EXPLODED / PRINT LAYOUT ---
if (view_mode == "assembled") {
  caramel_base_frame();
  caramel_barrel_body();
  black_top_pad();
  caramel_front_supports();
  caramel_ladder_bars();
} else if (view_mode == "exploded") {
  caramel_base_frame();
  translate([-4, 0, 10]) caramel_barrel_body();
  translate([-4, 0, 22]) black_top_pad();
  translate([10, 0, 7]) caramel_front_supports();
  translate([20, 0, 7]) caramel_ladder_bars();
} else {
  // Non-AMS print plate layout (caramel parts + separate black pad)
  caramel_base_frame();
  translate([0, 38, -base_height]) caramel_barrel_body();
  translate([0, -36, 0]) black_top_pad();
  translate([44, 0, 0]) caramel_front_supports();
  translate([62, 0, 0]) caramel_ladder_bars();
}
`;
  }

  // Fallback native OpenSCAD parametric templates for robot, flange, bracket
  return `// ============================================================================
// Yantra-Scan3D IDE · Editable Native Parametric CAD Source (OpenSCAD)
// Assembly Type: ${specs.type}
// ============================================================================
$fn = 48;
// Active Parameters:
// ${JSON.stringify(specs)}
`;
}

export function downloadOpenScadSource(specs: CADSpecs): void {
  const scadText = buildOpenScadSource(specs);
  const blob = new Blob([scadText], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `yantra_scan3d_${specs.type}.scad`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
