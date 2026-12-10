import * as THREE from "three";
import { CADSpecs, PrintTelemetry } from "../types/cad";

const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _ref = new THREE.Vector3();

function fmt(n: number): string {
  const clean = Math.abs(n) < 1e-6 ? 0 : n;
  return clean.toFixed(4);
}

interface ExtractedBody {
  name: string;
  object: THREE.Object3D;
}

function collectExportBodies(root: THREE.Object3D): ExtractedBody[] {
  const bodies: ExtractedBody[] = [];
  for (const child of root.children) {
    if (child.name) {
      bodies.push({ name: child.name, object: child });
    }
  }
  if (bodies.length === 0) {
    bodies.push({ name: root.name || "cad_assembly", object: root });
  }
  return bodies;
}

/**
 * Converts a Three.js Object3D hierarchy into AP214 STEP FACETED_BREP entities,
 * transforming from Three.js Y-up to CAD Z-up: (x, -z, y).
 */
function appendFacetedBrepBody(
  bodyName: string,
  obj: THREE.Object3D,
  nextIdRef: { id: number },
  lines: string[],
  contextId: number,
  worldAxisId: number
): number {
  const alloc = () => {
    const cur = nextIdRef.id;
    nextIdRef.id += 1;
    return cur;
  };

  obj.updateMatrixWorld(true);

  const pointMap = new Map<string, number>();
  const getPointId = (v: THREE.Vector3): number => {
    // Convert Three.js Y-up to CAD Z-up: X -> X, Z -> -Y, Y -> Z
    const cx = v.x;
    const cy = -v.z;
    const cz = v.y;
    const key = `${Math.round(cx * 1000)}_${Math.round(cy * 1000)}_${Math.round(cz * 1000)}`;
    const existing = pointMap.get(key);
    if (existing !== undefined) return existing;
    const pid = alloc();
    lines.push(`#${pid}=CARTESIAN_POINT('',(${fmt(cx)},${fmt(cy)},${fmt(cz)}));`);
    pointMap.set(key, pid);
    return pid;
  };

  const faceIds: number[] = [];

  obj.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.geometry) return;
    const geo = child.geometry as THREE.BufferGeometry;
    const pos = geo.attributes.position;
    if (!pos) return;

    const matrix = child.matrixWorld;
    const index = geo.index;
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      _v0.fromBufferAttribute(pos, i0).applyMatrix4(matrix);
      _v1.fromBufferAttribute(pos, i1).applyMatrix4(matrix);
      _v2.fromBufferAttribute(pos, i2).applyMatrix4(matrix);

      // Compute CAD Z-up triangle normal
      _e1.set(_v1.x - _v0.x, -(_v1.z - _v0.z), _v1.y - _v0.y);
      _e2.set(_v2.x - _v0.x, -(_v2.z - _v0.z), _v2.y - _v0.y);
      _norm.crossVectors(_e1, _e2);
      const lenSq = _norm.lengthSq();
      if (lenSq < 1e-10) continue;
      _norm.divideScalar(Math.sqrt(lenSq));

      // Orthonormal reference direction perpendicular to normal
      if (Math.abs(_norm.z) < 0.9) {
        _ref.set(0, 0, 1).cross(_norm).normalize();
      } else {
        _ref.set(1, 0, 0).cross(_norm).normalize();
      }

      const p0 = getPointId(_v0);
      const p1 = getPointId(_v1);
      const p2 = getPointId(_v2);
      if (p0 === p1 || p1 === p2 || p0 === p2) continue;

      const loopId = alloc();
      const boundId = alloc();
      const normId = alloc();
      const refId = alloc();
      const axId = alloc();
      const planeId = alloc();
      const faceId = alloc();

      lines.push(`#${loopId}=POLY_LOOP('',(#${p0},#${p1},#${p2}));`);
      lines.push(`#${boundId}=FACE_OUTER_BOUND('',#${loopId},.T.);`);
      lines.push(`#${normId}=DIRECTION('',(${fmt(_norm.x)},${fmt(_norm.y)},${fmt(_norm.z)}));`);
      lines.push(`#${refId}=DIRECTION('',(${fmt(_ref.x)},${fmt(_ref.y)},${fmt(_ref.z)}));`);
      lines.push(`#${axId}=AXIS2_PLACEMENT_3D('',#${p0},#${normId},#${refId});`);
      lines.push(`#${planeId}=PLANE('',#${axId});`);
      lines.push(`#${faceId}=ADVANCED_FACE('',(#${boundId}),#${planeId},.T.);`);
      faceIds.push(faceId);
    }
  });

  if (faceIds.length === 0) {
    const emptyShellId = alloc();
    lines.push(`#${emptyShellId}=SHAPE_REPRESENTATION('${bodyName}',(#${worldAxisId}),#${contextId});`);
    return emptyShellId;
  }

  const shellId = alloc();
  const brepId = alloc();
  const shapeRepId = alloc();

  lines.push(`#${shellId}=CLOSED_SHELL('',(${faceIds.map((id) => `#${id}`).join(",")}));`);
  lines.push(`#${brepId}=FACETED_BREP('${bodyName}',#${shellId});`);
  lines.push(
    `#${shapeRepId}=FACETED_BREP_SHAPE_REPRESENTATION('${bodyName}',(#${brepId},#${worldAxisId}),#${contextId});`
  );
  return shapeRepId;
}

/**
 * Generates a valid ISO-10303-21 (AP214) STEP solid assembly or single-component
 * CAD file using real FACETED_BREP closed shells extracted from Three.js meshes.
 */
export function buildStepFileContent(
  specs: CADSpecs,
  telemetry: PrintTelemetry,
  assemblyRoot?: THREE.Object3D | null,
  singleComponentName?: string
): string {
  const now = new Date().toISOString().replace(/\.\d+Z$/, "");
  const { x, y, z } = telemetry.boundingMm;
  const safeTitle = singleComponentName || telemetry.partName;

  const lines: string[] = [
    `ISO-10303-21;`,
    `HEADER;`,
    `/* Yantra-Scan3D STEP Export (ISO-10303-21 AP214) · Target: ${safeTitle} · ${telemetry.specSummary} · ${specs.material} · ${x}x${z}x${y} mm */`,
    `FILE_DESCRIPTION(('Yantra-Scan3D Parametric CAD: ${safeTitle}'),'2;1');`,
    `FILE_NAME('yantra_scan3d_${specs.type}.step','${now}',('Yantra-Scan3D Engineer'),('Yantra-Scan3D IDE'),'Vasuki-Indicus CAD Core','','');`,
    `FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));`,
    `ENDSEC;`,
    `DATA;`,
    `#10=APPLICATION_CONTEXT('core data for automotive mechanical design processes');`,
    `#11=APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#10);`,
    `#12=PRODUCT_CONTEXT('',#10,'mechanical');`,
    `#30=CARTESIAN_POINT('Origin',(0.0000,0.0000,0.0000));`,
    `#31=DIRECTION('AxisZ',(0.0000,0.0000,1.0000));`,
    `#32=DIRECTION('RefX',(1.0000,0.0000,0.0000));`,
    `#33=AXIS2_PLACEMENT_3D('World',#30,#31,#32);`,
    `#40=(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.));`,
    `#41=(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.));`,
    `#42=(NAMED_UNIT(*)SOLID_ANGLE_UNIT()SI_UNIT($,.STERADIAN.));`,
    `#43=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(0.01),#40,'distance_accuracy_value','Precision tolerance');`,
    `#44=(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#43))GLOBAL_UNIT_ASSIGNED_CONTEXT((#40,#41,#42))REPRESENTATION_CONTEXT('Context3D','3D'));`,
  ];

  const nextIdRef = { id: 100 };

  if (assemblyRoot) {
    const bodies = singleComponentName
      ? collectExportBodies(assemblyRoot).filter((b) => b.name === singleComponentName)
      : collectExportBodies(assemblyRoot);

    bodies.forEach((body) => {
      const prodId = nextIdRef.id++;
      const formId = nextIdRef.id++;
      const ctxId = nextIdRef.id++;
      const defId = nextIdRef.id++;
      const pdsId = nextIdRef.id++;
      const sdrId = nextIdRef.id++;

      lines.push(`#${prodId}=PRODUCT('${body.name}','${body.name}','',(#12));`);
      lines.push(`#${formId}=PRODUCT_DEFINITION_FORMATION('1.0','',#${prodId});`);
      lines.push(`#${ctxId}=PRODUCT_DEFINITION_CONTEXT('part definition',#10,'design');`);
      lines.push(`#${defId}=PRODUCT_DEFINITION('design','',#${formId},#${ctxId});`);
      lines.push(`#${pdsId}=PRODUCT_DEFINITION_SHAPE('','',#${defId});`);

      const repId = appendFacetedBrepBody(body.name, body.object, nextIdRef, lines, 44, 33);
      lines.push(`#${sdrId}=SHAPE_DEFINITION_REPRESENTATION(#${pdsId},#${repId});`);
    });
  } else {
    lines.push(`#21=PRODUCT('${specs.type}','${safeTitle}','${telemetry.specSummary}',(#12));`);
    lines.push(`#22=PRODUCT_DEFINITION_FORMATION('1.0','',#21);`);
    lines.push(`#23=PRODUCT_DEFINITION_CONTEXT('part definition',#10,'design');`);
    lines.push(`#24=PRODUCT_DEFINITION('design','',#22,#23);`);
    lines.push(`#25=PRODUCT_DEFINITION_SHAPE('','',#24);`);
    lines.push(`#60=SHAPE_REPRESENTATION('Envelope_${specs.type}',(#33),#44);`);
    lines.push(`#61=SHAPE_DEFINITION_REPRESENTATION(#25,#60);`);
  }

  lines.push(`ENDSEC;`);
  lines.push(`END-ISO-10303-21;`);
  lines.push("");

  return lines.join("\n");
}

function triggerStepDownload(stepText: string, filename: string): void {
  const blob = new Blob([stepText], { type: "application/step" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadStepFile(
  specs: CADSpecs,
  telemetry: PrintTelemetry,
  assemblyRoot?: THREE.Object3D | null
): void {
  const stepText = buildStepFileContent(specs, telemetry, assemblyRoot);
  triggerStepDownload(stepText, `yantra_scan3d_${specs.type}_assembly.step`);
}

export function downloadComponentStepFile(
  componentId: string,
  specs: CADSpecs,
  telemetry: PrintTelemetry,
  assemblyRoot: THREE.Object3D | null
): void {
  const stepText = buildStepFileContent(specs, telemetry, assemblyRoot, componentId);
  triggerStepDownload(stepText, `${componentId}.step`);
}
