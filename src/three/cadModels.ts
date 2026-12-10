import * as THREE from "three";
import { BarrelSpecs, CADComponentInfo, CADSpecs, PrintTelemetry } from "../types/cad";

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _cross = new THREE.Vector3();

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const radius = Math.min(r, hw * 0.45, hh * 0.45);
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);
  return shape;
}

function addRectHole(pathParent: THREE.Shape, cx: number, cy: number, w: number, h: number): void {
  const hw = w / 2;
  const hh = h / 2;
  const hole = new THREE.Path();
  hole.moveTo(cx - hw, cy - hh);
  hole.lineTo(cx - hw, cy + hh);
  hole.lineTo(cx + hw, cy + hh);
  hole.lineTo(cx + hw, cy - hh);
  hole.closePath();
  pathParent.holes.push(hole);
}

function computeGeometryVolumeMm3(geometry: THREE.BufferGeometry, worldScale: THREE.Vector3): number {
  const pos = geometry.attributes.position;
  if (!pos) return 0;

  let volume = 0;
  const index = geometry.index;
  const sx = Math.abs(worldScale.x);
  const sy = Math.abs(worldScale.y);
  const sz = Math.abs(worldScale.z);

  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      _vA.fromBufferAttribute(pos, index.getX(i));
      _vB.fromBufferAttribute(pos, index.getX(i + 1));
      _vC.fromBufferAttribute(pos, index.getX(i + 2));
      _cross.crossVectors(_vB, _vC);
      volume += _vA.dot(_cross) / 6;
    }
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      _vA.fromBufferAttribute(pos, i);
      _vB.fromBufferAttribute(pos, i + 1);
      _vC.fromBufferAttribute(pos, i + 2);
      _cross.crossVectors(_vB, _vC);
      volume += _vA.dot(_cross) / 6;
    }
  }

  return Math.abs(volume) * sx * sy * sz;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      if (obj.geometry) geometries.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => materials.add(m));
      } else if (obj.material) {
        materials.add(obj.material);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export interface BuiltCADAssembly {
  group: THREE.Group;
  telemetry: PrintTelemetry;
  recommendedTargetY: number;
  components: CADComponentInfo[];
}

function buildPilatesBarrelAssembly(
  specs: BarrelSpecs,
  wireframe: boolean,
  explode: number
): {
  group: THREE.Group;
  partName: string;
  specSummary: string;
  recommendedTargetY: number;
  printAdvisory: string;
  components: CADComponentInfo[];
} {
  const L = specs.length; // 52 mm
  const W = specs.width; // 30 mm
  const H = specs.height; // 25 mm
  const baseH = specs.baseHeight; // 3.8 mm
  const padT = specs.padThickness; // 3.0 mm
  const clr = specs.snapClearance; // 0.2 mm
  const keyD = specs.keyholeDiameter; // 4.2 mm
  const rungCount = Math.round(THREE.MathUtils.clamp(specs.rungCount, 2, 4));

  const caramelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(specs.chassisColor || "#b4692e"),
    metalness: 0.08,
    roughness: 0.52,
    wireframe,
  });

  const caramelAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(specs.chassisColor || "#b4692e").offsetHSL(0, 0.03, 0.06),
    metalness: 0.06,
    roughness: 0.45,
    wireframe,
  });

  const blackPadMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(specs.padColor || "#181b20"),
    metalness: 0.06,
    roughness: 0.72,
    wireframe,
  });

  const root = new THREE.Group();
  root.name = "yantra_barrel_assembly";

  // Geometry coordinates aligned so exact outer envelope = L x W x H (52 x 30 x 25 mm)
  const keyX = -L / 2 + 4.4; // -21.6 mm on 52 mm frame
  const barrelRadius = Math.min(14.5, (L - 18) * 0.43); // 14.3 mm
  const barrelCenterX = -L / 2 + 8.8 + barrelRadius; // -26 + 8.8 + 14.3 = -2.9 mm
  const barrelCenterY = H - padT - barrelRadius; // 25 - 3 - 14.3 = 7.7 mm

  const supportDepth = 6.4; // along X (19.6 to 26.0)
  const supportThickness = 4.8; // along Z
  const supportCenterX = L / 2 - supportDepth / 2; // +22.8 mm
  const supportTopY = H - 0.6; // 24.4 mm
  const supportZOffset = W / 2 - supportThickness / 2; // ±12.6 mm

  const barrelPinPositions: Array<[number, number]> = [
    [barrelCenterX - 7.5, -W * 0.25],
    [barrelCenterX - 7.5, W * 0.25],
    [barrelCenterX + 6.5, -W * 0.25],
    [barrelCenterX + 6.5, W * 0.25],
  ];

  // =========================================================================
  // 1. CARAMEL RECTANGULAR BASE + REINFORCED KEYCHAIN HOLE + FEMALE SOCKETS
  // =========================================================================
  const baseGroup = new THREE.Group();
  baseGroup.name = "01_caramel_base_frame";

  const bottomSkinH = 1.6;
  const upperDeckH = baseH - bottomSkinH;

  // Bottom solid deck (with reinforced keychain through-hole)
  const bottomShape = createRoundedRectShape(L, W, 2.2);
  const keyHoleBottom = new THREE.Path();
  keyHoleBottom.absarc(keyX, 0, keyD / 2, 0, Math.PI * 2, true);
  bottomShape.holes.push(keyHoleBottom);

  const bottomGeo = new THREE.ExtrudeGeometry(bottomShape, {
    depth: bottomSkinH,
    bevelEnabled: false,
    curveSegments: 28,
  });
  bottomGeo.rotateX(-Math.PI / 2);
  const bottomMesh = new THREE.Mesh(bottomGeo, caramelMat);
  bottomGroupAlign(bottomMesh);

  // Upper socket deck (carries blind female snap-fit pockets + keychain hole)
  const upperShape = createRoundedRectShape(L, W, 2.2);
  const keyHoleUpper = new THREE.Path();
  keyHoleUpper.absarc(keyX, 0, keyD / 2, 0, Math.PI * 2, true);
  upperShape.holes.push(keyHoleUpper);

  for (const [px, pz] of barrelPinPositions) {
    // Note: rotateX(-PI/2) maps shape +Y to world -Z
    addRectHole(upperShape, px, -pz, 4.6, 3.2);
  }
  addRectHole(upperShape, supportCenterX, -supportZOffset, 4.8, 3.4);
  addRectHole(upperShape, supportCenterX, supportZOffset, 4.8, 3.4);

  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: upperDeckH,
    bevelEnabled: false,
    curveSegments: 28,
  });
  upperGeo.rotateX(-Math.PI / 2);
  const upperMesh = new THREE.Mesh(upperGeo, caramelMat);
  upperMesh.position.y = bottomSkinH;

  // Reinforced keychain collar boss around Ø4.2mm hole
  const collarShape = new THREE.Shape();
  collarShape.absarc(keyX, 0, keyD / 2 + 1.9, 0, Math.PI * 2, false);
  const collarHole = new THREE.Path();
  collarHole.absarc(keyX, 0, keyD / 2, 0, Math.PI * 2, true);
  collarShape.holes.push(collarHole);
  const collarGeo = new THREE.ExtrudeGeometry(collarShape, {
    depth: 1.1,
    bevelEnabled: false,
    curveSegments: 28,
  });
  collarGeo.rotateX(-Math.PI / 2);
  const collarMesh = new THREE.Mesh(collarGeo, caramelAccentMat);
  collarMesh.position.y = baseH;

  baseGroup.add(bottomMesh, upperMesh, collarMesh);

  // =========================================================================
  // 2. CURVED SEMICYLINDRICAL CARAMEL BARREL BODY + MALE PINS + TOP SLOTS
  // =========================================================================
  const barrelGroup = new THREE.Group();
  barrelGroup.name = "02_caramel_barrel_body";
  barrelGroup.position.set(-explode * 4, explode * 10, 0);

  // Build barrel in 3 Z-bands so center Z-band carries female top snap pockets
  const buildBarrelSection = (zStart: number, zEnd: number, withTopNotches: boolean) => {
    const profile = new THREE.Shape();
    const xLeft = barrelCenterX - barrelRadius;
    const xRight = barrelCenterX + barrelRadius;
    profile.moveTo(xLeft, baseH);
    profile.lineTo(xRight, baseH);
    profile.lineTo(xRight, barrelCenterY);

    const segs = 44;
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI;
      const deg = (ang * 180) / Math.PI;
      let r = barrelRadius;
      if (withTopNotches && ((deg >= 48 && deg <= 60) || (deg >= 120 && deg <= 132))) {
        r = barrelRadius - 1.9;
      }
      const px = barrelCenterX + Math.cos(ang) * r;
      const py = barrelCenterY + Math.sin(ang) * r;
      profile.lineTo(px, py);
    }
    profile.lineTo(xLeft, baseH);
    profile.closePath();

    const lenZ = zEnd - zStart;
    const geo = new THREE.ExtrudeGeometry(profile, {
      depth: lenZ,
      bevelEnabled: false,
    });
    geo.translate(0, 0, zStart);
    return new THREE.Mesh(geo, caramelMat);
  };

  const notchHalfZ = 6.5;
  const barrelSideA = buildBarrelSection(-W / 2, -notchHalfZ, false);
  const barrelCenterBand = buildBarrelSection(-notchHalfZ, notchHalfZ, true);
  const barrelSideB = buildBarrelSection(notchHalfZ, W / 2, false);
  barrelGroup.add(barrelSideA, barrelCenterBand, barrelSideB);

  // 4 tapered male snap-fit alignment pins protruding downward from barrel bottom
  const pinW = 4.6 - clr * 2;
  const pinD = 3.2 - clr * 2;
  const pinH = 2.0;
  const pinGeo = new THREE.BoxGeometry(pinW, pinH, pinD);
  for (const [px, pz] of barrelPinPositions) {
    const pinMesh = new THREE.Mesh(pinGeo, caramelAccentMat);
    pinMesh.position.set(px, baseH - pinH / 2, pz);
    barrelGroup.add(pinMesh);
  }

  // =========================================================================
  // 3. SEPARATE BLACK CURVED TOP SURFACE (NON-AMS + UNDERSIDE SNAP RIBS)
  // =========================================================================
  const padGroup = new THREE.Group();
  padGroup.name = "03_black_top_pad";
  padGroup.position.set(-explode * 4, explode * 22, 0);

  const padStartAng = THREE.MathUtils.degToRad(16);
  const padEndAng = THREE.MathUtils.degToRad(164);
  const rIn = barrelRadius;
  const rOut = barrelRadius + padT; // 14.3 + 3.0 = 17.3 -> 7.7 + 17.3 = 25.0 mm EXACT

  const padShape = new THREE.Shape();
  const arcSteps = 40;
  for (let i = 0; i <= arcSteps; i++) {
    const a = padStartAng + (i / arcSteps) * (padEndAng - padStartAng);
    const px = barrelCenterX + Math.cos(a) * rOut;
    const py = barrelCenterY + Math.sin(a) * rOut;
    if (i === 0) padShape.moveTo(px, py);
    else padShape.lineTo(px, py);
  }
  for (let i = arcSteps; i >= 0; i--) {
    const a = padStartAng + (i / arcSteps) * (padEndAng - padStartAng);
    const px = barrelCenterX + Math.cos(a) * rIn;
    const py = barrelCenterY + Math.sin(a) * rIn;
    padShape.lineTo(px, py);
  }
  padShape.closePath();

  const padGeo = new THREE.ExtrudeGeometry(padShape, {
    depth: W,
    bevelEnabled: false,
  });
  padGeo.translate(0, 0, -W / 2);
  const padMesh = new THREE.Mesh(padGeo, blackPadMat);
  padGroup.add(padMesh);

  // Two male snap-fit locking ribs on underside of black pad
  const ribWidthZ = (notchHalfZ - clr) * 2;
  for (const ribDeg of [54, 126]) {
    const a0 = THREE.MathUtils.degToRad(ribDeg - (4.6 - clr * 4));
    const a1 = THREE.MathUtils.degToRad(ribDeg + (4.6 - clr * 4));
    const ribShape = new THREE.Shape();
    const ribIn = barrelRadius - 1.75;
    const ribOut = barrelRadius + 0.1;
    ribShape.moveTo(barrelCenterX + Math.cos(a0) * ribOut, barrelCenterY + Math.sin(a0) * ribOut);
    ribShape.lineTo(barrelCenterX + Math.cos(a1) * ribOut, barrelCenterY + Math.sin(a1) * ribOut);
    ribShape.lineTo(barrelCenterX + Math.cos(a1) * ribIn, barrelCenterY + Math.sin(a1) * ribIn);
    ribShape.lineTo(barrelCenterX + Math.cos(a0) * ribIn, barrelCenterY + Math.sin(a0) * ribIn);
    ribShape.closePath();
    const ribGeo = new THREE.ExtrudeGeometry(ribShape, {
      depth: ribWidthZ,
      bevelEnabled: false,
    });
    ribGeo.translate(0, 0, -ribWidthZ / 2);
    padGroup.add(new THREE.Mesh(ribGeo, blackPadMat));
  }

  // =========================================================================
  // 4. TWO CARAMEL FRONT VERTICAL SUPPORTS + MALE BASE TENONS + RUNG SOCKETS
  // =========================================================================
  const supportsGroup = new THREE.Group();
  supportsGroup.name = "04_caramel_front_supports";
  supportsGroup.position.set(explode * 10, explode * 7, 0);

  const supportStraightH = supportTopY - baseH - supportDepth / 2;
  const supportShape = new THREE.Shape();
  const hsx = supportDepth / 2;
  supportShape.moveTo(-hsx, baseH);
  supportShape.lineTo(hsx, baseH);
  supportShape.lineTo(hsx, baseH + supportStraightH);
  supportShape.absarc(0, baseH + supportStraightH, hsx, 0, Math.PI, false);
  supportShape.lineTo(-hsx, baseH);
  supportShape.closePath();

  const tenonW = 4.8 - clr * 2;
  const tenonD = 3.4 - clr * 2;
  const tenonH = 2.0;
  const tenonGeo = new THREE.BoxGeometry(tenonW, tenonH, tenonD);

  const rungMinY = baseH + 4.8; // 8.6 mm
  const rungMaxY = supportTopY - 4.0; // 20.4 mm
  const rungYs: number[] = [];
  for (let i = 0; i < rungCount; i++) {
    const t = rungCount === 1 ? 0.5 : i / (rungCount - 1);
    rungYs.push(rungMinY + t * (rungMaxY - rungMinY));
  }

  for (const side of [-1, 1] as const) {
    const singleSupport = new THREE.Group();
    const zPos = side * (supportZOffset + explode * 3.5);
    singleSupport.position.set(supportCenterX, 0, zPos);

    const postGeo = new THREE.ExtrudeGeometry(supportShape, {
      depth: supportThickness,
      bevelEnabled: false,
      curveSegments: 24,
    });
    postGeo.translate(0, 0, -supportThickness / 2);
    const postMesh = new THREE.Mesh(postGeo, caramelMat);

    // Male snap tenon underneath post
    const tenonMesh = new THREE.Mesh(tenonGeo, caramelAccentMat);
    tenonMesh.position.set(0, baseH - tenonH / 2, 0);

    singleSupport.add(postMesh, tenonMesh);

    // Inward female socket collars for ladder rungs
    for (const ry of rungYs) {
      const collarRing = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 2.1, 0.7, 18),
        caramelAccentMat
      );
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.set(0, ry, -side * (supportThickness / 2 + 0.15));
      singleSupport.add(collarRing);
    }

    supportsGroup.add(singleSupport);
  }

  // =========================================================================
  // 5. HORIZONTAL CONNECTING LADDER BARS + STEPPED MALE SNAP PINS
  // =========================================================================
  const barsGroup = new THREE.Group();
  barsGroup.name = "05_caramel_ladder_bars";
  barsGroup.position.set(explode * 20, explode * 7, 0);

  const innerClearZ = (W / 2 - supportThickness) * 2; // 30 - 9.6 = 20.4 mm
  const barMainLen = innerClearZ;
  const pinProtrude = 2.1;
  const barGeo = new THREE.CylinderGeometry(1.6, 1.6, barMainLen, 20);
  const barPinGeo = new THREE.CylinderGeometry(1.15 - clr * 0.4, 1.15 - clr * 0.4, barMainLen + pinProtrude * 2, 18);

  for (const ry of rungYs) {
    const mainBar = new THREE.Mesh(barGeo, caramelAccentMat);
    mainBar.rotation.x = Math.PI / 2;
    mainBar.position.set(supportCenterX, ry, 0);

    const pinShaft = new THREE.Mesh(barPinGeo, caramelMat);
    pinShaft.rotation.x = Math.PI / 2;
    pinShaft.position.set(supportCenterX, ry, 0);

    barsGroup.add(mainBar, pinShaft);
  }

  root.add(baseGroup, barrelGroup, padGroup, supportsGroup, barsGroup);

  const components: CADComponentInfo[] = [
    {
      id: "01_caramel_base_frame",
      name: "01 Base + Keychain Loop",
      colorTag: "Caramel",
      colorHex: specs.chassisColor,
      printNote: "Print flat on bed · 0% support · Ø4.2mm reinforced hole",
    },
    {
      id: "02_caramel_barrel_body",
      name: "02 Semicylindrical Body",
      colorTag: "Caramel",
      colorHex: specs.chassisColor,
      printNote: "Print on side face (Z) for zero supports & strong arch",
    },
    {
      id: "03_black_top_pad",
      name: "03 Black Curved Top Pad",
      colorTag: "Black",
      colorHex: specs.padColor,
      printNote: "Print separately in black PLA/PETG on side edge (Non-AMS)",
    },
    {
      id: "04_caramel_front_supports",
      name: "04 Front Vertical Supports (×2)",
      colorTag: "Caramel",
      colorHex: specs.chassisColor,
      printNote: "Print flat on outer side · 0.2mm snap clearance",
    },
    {
      id: "05_caramel_ladder_bars",
      name: `05 Ladder Connecting Bars (×${rungCount})`,
      colorTag: "Caramel",
      colorHex: specs.chassisColor,
      printNote: "Print horizontally or upright with brim · Press-fit pins",
    },
  ];

  return {
    group: root,
    partName: "Pilates Barrel Keychain",
    specSummary: `${L}×${W}×${H} mm · ${rungCount} Rungs · ${clr.toFixed(2)}mm Snap Fit · Ø${keyD.toFixed(1)}mm Ring`,
    recommendedTargetY: H * 0.48,
    printAdvisory: `Bambu A1 0.4mm · Non-AMS 5-part snap-fit (${clr.toFixed(2)}mm clearance) · Minimal/zero supports`,
    components,
  };
}

function bottomGroupAlign(mesh: THREE.Mesh): void {
  mesh.position.y = 0;
}

export function buildCADAssembly(
  specs: CADSpecs,
  options: { wireframe?: boolean; explode?: number } = {}
): BuiltCADAssembly {
  const wireframe = Boolean(options.wireframe);
  const explode = THREE.MathUtils.clamp(options.explode ?? 0, 0, 1);

  if (specs.type === "barrel") {
    const built = buildPilatesBarrelAssembly(specs, wireframe, explode);
    built.group.updateMatrixWorld(true);
    let totalVolumeMm3 = 0;
    built.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const worldScale = new THREE.Vector3();
        child.getWorldScale(worldScale);
        totalVolumeMm3 += computeGeometryVolumeMm3(child.geometry, worldScale);
      }
    });

    _box.setFromObject(built.group);
    _box.getSize(_size);

    const volumeCm3 = Math.max(1, totalVolumeMm3 / 1000);
    const weightGrams = Math.max(3, Math.round(volumeCm3 * 0.72));
    const estimatedMinutes = Math.max(14, Math.round(volumeCm3 * 1.9));

    return {
      group: built.group,
      recommendedTargetY: built.recommendedTargetY,
      components: built.components,
      telemetry: {
        partName: built.partName,
        specSummary: built.specSummary,
        boundingMm: {
          x: Math.round(_size.x),
          y: Math.round(_size.y),
          z: Math.round(_size.z),
        },
        volumeCm3: Number(volumeCm3.toFixed(1)),
        weightGrams,
        estimatedMinutes,
        printAdvisory: built.printAdvisory,
      },
    };
  }

  const group = new THREE.Group();
  group.name = `yantra_${specs.type}`;

  const primaryColor = new THREE.Color(specs.chassisColor || "#06b6d4");

  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    metalness: 0.25,
    roughness: 0.34,
    wireframe,
  });

  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.28,
    wireframe,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.22,
    wireframe,
  });

  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.15,
    wireframe,
  });

  let partName = "";
  let specSummary = "";
  let recommendedTargetY = 28;
  let components: CADComponentInfo[] = [];

  if (specs.type === "robot") {
    partName = "Vasuki-Bot MK1";
    specSummary = `Arm Tilt ${Math.round(specs.armAngle)}° · Head ${specs.headScale.toFixed(2)}x · Antenna ${Math.round(specs.antennaHeight)}mm`;
    recommendedTargetY = 30;

    const lowerBodyGroup = new THREE.Group();
    lowerBodyGroup.name = "01_legs_and_pelvis";

    const footGeo = new THREE.BoxGeometry(12, 6, 19);
    const footL = new THREE.Mesh(footGeo, jointMat);
    footL.position.set(-10 - explode * 5, 3, 2);
    const footR = new THREE.Mesh(footGeo, jointMat);
    footR.position.set(10 + explode * 5, 3, 2);

    const collarGeo = new THREE.CylinderGeometry(5.2, 5.2, 2.5, 20);
    const collarL = new THREE.Mesh(collarGeo, trimMat);
    collarL.position.set(-10 - explode * 5, 7.25 + explode * 2, 0);
    const collarR = new THREE.Mesh(collarGeo, trimMat);
    collarR.position.set(10 + explode * 5, 7.25 + explode * 2, 0);

    const legGeo = new THREE.CylinderGeometry(4.1, 4.7, 13, 24);
    const legL = new THREE.Mesh(legGeo, primaryMat);
    legL.position.set(-10 - explode * 5, 14.5 + explode * 4, 0);
    const legR = new THREE.Mesh(legGeo, primaryMat);
    legR.position.set(10 + explode * 5, 14.5 + explode * 4, 0);

    const pelvisShape = createRoundedRectShape(26, 16, 3);
    const pelvisGeo = new THREE.ExtrudeGeometry(pelvisShape, {
      depth: 6,
      bevelEnabled: true,
      bevelThickness: 0.8,
      bevelSize: 0.8,
      bevelSegments: 2,
    });
    pelvisGeo.rotateX(-Math.PI / 2);
    const pelvis = new THREE.Mesh(pelvisGeo, jointMat);
    pelvis.position.set(0, 20.5 + explode * 6, 0);
    lowerBodyGroup.add(footL, footR, collarL, collarR, legL, legR, pelvis);

    const torsoGroup = new THREE.Group();
    torsoGroup.name = "02_torso_and_core";
    const torsoShape = createRoundedRectShape(29, 19, 3.5);
    const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
      depth: 23,
      bevelEnabled: true,
      bevelThickness: 1.2,
      bevelSize: 1.2,
      bevelSegments: 3,
    });
    torsoGeo.rotateX(-Math.PI / 2);
    const torso = new THREE.Mesh(torsoGeo, primaryMat);
    torso.position.set(0, 26 + explode * 10, 0);

    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.0, 14, 28), trimMat);
    coreRing.position.set(0, 38 + explode * 10, 11.1 + explode * 6);
    const coreDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 1.8, 24), accentGlowMat);
    coreDisc.rotation.x = Math.PI / 2;
    coreDisc.position.set(0, 38 + explode * 10, 10.6 + explode * 7);
    torsoGroup.add(torso, coreRing, coreDisc);

    const armsGroup = new THREE.Group();
    armsGroup.name = "03_articulated_arms";
    const armAngleRad = THREE.MathUtils.degToRad(specs.armAngle);
    const buildArm = (side: -1 | 1) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * (19 + explode * 10), 43.5 + explode * 10, 0);

      const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(4.6, 20, 20), jointMat);
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.8, 17, 20), primaryMat);
      upperArm.position.set(0, -9.5, 0);

      const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.6, 20), trimMat);
      wristCuff.position.set(0, -18.5, 0);

      const handPad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.2, 5.2), jointMat);
      handPad.position.set(0, -21.5, 0);

      armPivot.add(shoulderBall, upperArm, wristCuff, handPad);
      armPivot.rotation.x = -armAngleRad;
      return armPivot;
    };
    armsGroup.add(buildArm(-1), buildArm(1));

    const headAssembly = new THREE.Group();
    headAssembly.name = "04_head_and_visor";
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 4, 20), jointMat);
    neck.position.set(0, 50.5 + explode * 14, 0);

    const hScale = specs.headScale;
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 52.5 + explode * 18, 0);
    headGroup.scale.setScalar(hScale);

    const headShape = createRoundedRectShape(23, 18, 3);
    const headGeo = new THREE.ExtrudeGeometry(headShape, {
      depth: 16,
      bevelEnabled: true,
      bevelThickness: 1.0,
      bevelSize: 1.0,
      bevelSegments: 2,
    });
    headGeo.rotateX(-Math.PI / 2);
    const headBox = new THREE.Mesh(headGeo, primaryMat);
    headBox.position.set(0, 1, 0);

    const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(19, 7.2, 2), jointMat);
    visorFrame.position.set(0, 9.5, 9.6);
    const visorBar = new THREE.Mesh(new THREE.BoxGeometry(16.6, 4.6, 1.4), accentGlowMat);
    visorBar.position.set(0, 9.5, 10.3);

    const earL = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 2.2, 18), trimMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-12.5, 9, 0);
    const earR = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 2.2, 18), trimMat);
    earR.rotation.z = Math.PI / 2;
    earR.position.set(12.5, 9, 0);

    const antH = specs.antennaHeight;
    const antBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 2, 16), jointMat);
    antBase.position.set(0, 18.5, 0);
    const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, antH, 14), trimMat);
    antMast.position.set(0, 19.5 + antH / 2, 0);
    const antTip = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 16), accentGlowMat);
    antTip.position.set(0, 19.5 + antH, 0);

    headGroup.add(headBox, visorFrame, visorBar, earL, earR, antBase, antMast, antTip);
    headAssembly.add(neck, headGroup);

    group.add(lowerBodyGroup, torsoGroup, armsGroup, headAssembly);
    components = [
      { id: "01_legs_and_pelvis", name: "01 Legs & Pelvis", colorTag: "Primary", colorHex: specs.chassisColor, printNote: "Print upright with brim" },
      { id: "02_torso_and_core", name: "02 Torso & Core", colorTag: "Primary", colorHex: specs.chassisColor, printNote: "0.2mm layer height" },
      { id: "03_articulated_arms", name: "03 Articulated Arms (×2)", colorTag: "Primary", colorHex: specs.chassisColor, printNote: "Supports needed if armAngle > 45°" },
      { id: "04_head_and_visor", name: "04 Head & Visor", colorTag: "Primary", colorHex: specs.chassisColor, printNote: "Print upright" },
    ];
  } else if (specs.type === "flange") {
    const rOut = specs.outerRadius;
    const rIn = Math.min(specs.innerBore, rOut - 6);
    const thick = specs.thickness;
    const holes = specs.boltHoles;

    partName = "Cylindrical Pipe Flange";
    specSummary = `OD ${(rOut * 2).toFixed(0)}mm · Bore ${(rIn * 2).toFixed(0)}mm · ${thick.toFixed(0)}mm (${holes}× M6)`;
    recommendedTargetY = thick * 0.6;

    const flangeShape = new THREE.Shape();
    flangeShape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
    const centerHole = new THREE.Path();
    centerHole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
    flangeShape.holes.push(centerHole);

    const boltCircleRadius = rIn + (rOut - rIn) * 0.56;
    const holeRadius = THREE.MathUtils.clamp((rOut - rIn) * 0.14, 2.5, 4.5);
    for (let i = 0; i < holes; i++) {
      const angle = (i / holes) * Math.PI * 2;
      const bHole = new THREE.Path();
      bHole.absarc(
        Math.cos(angle) * boltCircleRadius,
        Math.sin(angle) * boltCircleRadius,
        holeRadius,
        0,
        Math.PI * 2,
        true
      );
      flangeShape.holes.push(bHole);
    }

    const baseGeo = new THREE.ExtrudeGeometry(flangeShape, {
      depth: thick,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.7,
      bevelThickness: 0.7,
      curveSegments: 48,
    });
    baseGeo.rotateX(-Math.PI / 2);
    const basePlate = new THREE.Mesh(baseGeo, primaryMat);
    basePlate.name = "01_flange_plate";
    basePlate.position.y = 0.7;

    const bossRadius = Math.min(rIn + (rOut - rIn) * 0.34, boltCircleRadius - holeRadius - 2);
    const bossShape = new THREE.Shape();
    bossShape.absarc(0, 0, bossRadius, 0, Math.PI * 2, false);
    const bossHole = new THREE.Path();
    bossHole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
    bossShape.holes.push(bossHole);

    const bossHeight = Math.max(4, thick * 0.45);
    const bossGeo = new THREE.ExtrudeGeometry(bossShape, {
      depth: bossHeight,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.5,
      bevelThickness: 0.5,
      curveSegments: 40,
    });
    bossGeo.rotateX(-Math.PI / 2);
    const bossMesh = new THREE.Mesh(bossGeo, trimMat);
    bossMesh.name = "02_collar_boss";
    bossMesh.position.y = thick + 1.4 + explode * 8;

    group.add(basePlate, bossMesh);
    components = [
      { id: "01_flange_plate", name: "01 Bolt-Circle Flange Plate", colorTag: "PETG", colorHex: specs.chassisColor, printNote: "Flat on bed, zero supports" },
      { id: "02_collar_boss", name: "02 Raised Bore Collar", colorTag: "Trim", colorHex: "#94a3b8", printNote: "Concentric press fit" },
    ];
  } else {
    const w = specs.width;
    const h = specs.height;
    const d = specs.depth;
    const t = Math.min(specs.thickness, w * 0.35, h * 0.35);
    const holeR = specs.holeDiameter / 2;

    partName = "L-Type Mounting Bracket";
    specSummary = `${w.toFixed(0)}×${d.toFixed(0)}×${h.toFixed(0)}mm · Wall ${t.toFixed(0)}mm · Ø${specs.holeDiameter}mm Bores`;
    recommendedTargetY = h * 0.45;

    const baseShape = createRoundedRectShape(w, d, 3);
    const holeOffsetX = w * 0.18;
    const holeOffsetZ = d * 0.25;
    for (const zSign of [-1, 1]) {
      const hPath = new THREE.Path();
      hPath.absarc(holeOffsetX, zSign * holeOffsetZ, holeR, 0, Math.PI * 2, true);
      baseShape.holes.push(hPath);
    }
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: t,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.6,
      bevelThickness: 0.6,
    });
    baseGeo.rotateX(-Math.PI / 2);
    const basePlate = new THREE.Mesh(baseGeo, primaryMat);
    basePlate.name = "01_horizontal_base";
    basePlate.position.y = 0.6;

    const wallShape = createRoundedRectShape(h, d, 3);
    for (const zSign of [-1, 1]) {
      const wHole = new THREE.Path();
      wHole.absarc(h * 0.18, zSign * holeOffsetZ, holeR, 0, Math.PI * 2, true);
      wallShape.holes.push(wHole);
    }
    const wallGeo = new THREE.ExtrudeGeometry(wallShape, {
      depth: t,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.6,
      bevelThickness: 0.6,
    });
    wallGeo.rotateY(Math.PI / 2);
    const wallPlate = new THREE.Mesh(wallGeo, primaryMat);
    wallPlate.name = "02_vertical_wall";
    wallPlate.position.set(-w / 2 + 0.6 - explode * 5, h / 2 + 0.6, 0);

    const gussetShape = new THREE.Shape();
    const ribSpanX = Math.max(12, w - t - 10);
    const ribSpanY = Math.max(12, h - t - 8);
    gussetShape.moveTo(0, 0);
    gussetShape.lineTo(ribSpanX, 0);
    gussetShape.lineTo(0, ribSpanY);
    gussetShape.closePath();

    const gussetThickness = Math.max(4, t * 0.55);
    const gussetGeo = new THREE.ExtrudeGeometry(gussetShape, {
      depth: gussetThickness,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.4,
      bevelThickness: 0.4,
    });
    gussetGeo.translate(0, 0, -gussetThickness / 2);
    const gusset = new THREE.Mesh(gussetGeo, trimMat);
    gusset.name = "03_gusset_rib";
    gusset.position.set(-w / 2 + t + 0.6, t + 0.6 + explode * 6, 0);

    group.add(basePlate, wallPlate, gusset);
    components = [
      { id: "01_horizontal_base", name: "01 Base Flange Plate", colorTag: "Nylon", colorHex: specs.chassisColor, printNote: "Print on side profile" },
      { id: "02_vertical_wall", name: "02 Vertical Mounting Wall", colorTag: "Nylon", colorHex: specs.chassisColor, printNote: "4 perimeters min" },
      { id: "03_gusset_rib", name: "03 Triangular Gusset Rib", colorTag: "Trim", colorHex: "#94a3b8", printNote: "Reinforces 90° corner" },
    ];
  }

  group.updateMatrixWorld(true);
  let totalVolumeMm3 = 0;

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      const worldScale = new THREE.Vector3();
      child.getWorldScale(worldScale);
      totalVolumeMm3 += computeGeometryVolumeMm3(child.geometry, worldScale);
    }
  });

  _box.setFromObject(group);
  _box.getSize(_size);

  const volumeCm3 = Math.max(1, totalVolumeMm3 / 1000);
  const weightGrams = Math.max(4, Math.round(volumeCm3 * 0.62));
  const estimatedMinutes = Math.max(12, Math.round(volumeCm3 * 1.45));

  let printAdvisory = "Print flat on build plate · 0.2mm layer height recommended";
  if (specs.type === "robot") {
    printAdvisory =
      Math.abs(specs.armAngle) > 45
        ? "Overhang alert: Enable tree supports for raised arms (>45°)"
        : "Print upright with brim · 0.2mm layer height recommended";
  } else if (specs.type === "flange") {
    printAdvisory =
      specs.thickness < 8
        ? "Thin-wall check: Thickness < 8mm; use >=4 perimeters for bolt torque"
        : "Self-supporting flat print · Zero supports required";
  } else {
    printAdvisory =
      specs.thickness < 8
        ? "Thin-wall check: Wall < 8mm; print on side profile for layer strength"
        : "Print on side profile so gusset ribs take shear across layers";
  }

  return {
    group,
    recommendedTargetY,
    components,
    telemetry: {
      partName,
      specSummary,
      boundingMm: {
        x: Math.round(_size.x),
        y: Math.round(_size.y),
        z: Math.round(_size.z),
      },
      volumeCm3: Number(volumeCm3.toFixed(1)),
      weightGrams,
      estimatedMinutes,
      printAdvisory,
    },
  };
}
