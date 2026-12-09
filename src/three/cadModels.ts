import * as THREE from "three";
import { CADSpecs, PrintTelemetry } from "../types/cad";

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
}

export function buildCADAssembly(
  specs: CADSpecs,
  options: { wireframe?: boolean; explode?: number } = {}
): BuiltCADAssembly {
  const wireframe = Boolean(options.wireframe);
  const explode = THREE.MathUtils.clamp(options.explode ?? 0, 0, 1);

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

  if (specs.type === "robot") {
    partName = "Vasuki-Bot MK1";
    specSummary = `Arm Tilt ${Math.round(specs.armAngle)}° · Head ${specs.headScale.toFixed(2)}x · Antenna ${Math.round(specs.antennaHeight)}mm`;
    recommendedTargetY = 30;

    // 1. Grounded Feet (bottom flush at y = 0)
    const footGeo = new THREE.BoxGeometry(12, 6, 19);
    const footL = new THREE.Mesh(footGeo, jointMat);
    footL.position.set(-10 - explode * 5, 3, 2);
    const footR = new THREE.Mesh(footGeo, jointMat);
    footR.position.set(10 + explode * 5, 3, 2);

    // 2. Ankle Collars + Legs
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

    // 3. Pelvis Hip Block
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

    // 4. Beveled Main Torso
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

    // 5. Chest Core Bezel & Emitter
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.0, 14, 28), trimMat);
    coreRing.position.set(0, 38 + explode * 10, 11.1 + explode * 6);
    const coreDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 1.8, 24), accentGlowMat);
    coreDisc.rotation.x = Math.PI / 2;
    coreDisc.position.set(0, 38 + explode * 10, 10.6 + explode * 7);

    // 6. Articulated Shoulder & Arm Assemblies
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

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // 7. Neck Collar & Scaled Head Assembly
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

    group.add(
      footL,
      footR,
      collarL,
      collarR,
      legL,
      legR,
      pelvis,
      torso,
      coreRing,
      coreDisc,
      leftArm,
      rightArm,
      neck,
      headGroup
    );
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
    basePlate.position.y = 0.7;

    // Raised collar boss around bore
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
    bossMesh.position.y = thick + 1.4 + explode * 8;

    group.add(basePlate, bossMesh);
  } else {
    const w = specs.width;
    const h = specs.height;
    const d = specs.depth;
    const t = Math.min(specs.thickness, w * 0.35, h * 0.35);
    const holeR = specs.holeDiameter / 2;

    partName = "L-Type Mounting Bracket";
    specSummary = `${w.toFixed(0)}×${d.toFixed(0)}×${h.toFixed(0)}mm · Wall ${t.toFixed(0)}mm · Ø${specs.holeDiameter}mm Bores`;
    recommendedTargetY = h * 0.45;

    // Horizontal base plate with two mounting holes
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
    basePlate.position.y = 0.6;

    // Vertical flange wall with two mounting holes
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
    wallPlate.position.set(-w / 2 + 0.6 - explode * 5, h / 2 + 0.6, 0);

    // Structural triangular gusset rib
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
    gusset.position.set(-w / 2 + t + 0.6, t + 0.6 + explode * 6, 0);

    group.add(basePlate, wallPlate, gusset);
  }

  // Enable shadows and compute physical telemetry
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
  // Realistic ~35% infill + perimeter shell effective density (~0.62 g/cm3)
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
