import { CADSpecs, PrintTelemetry } from "../types/cad";

/**
 * Generates an ISO-10303-21 (AP214) STEP solid bounding envelope & parametric assembly
 * file for import into desktop CAD tools (Fusion 360, SolidWorks, FreeCAD).
 */
export function buildStepFileContent(specs: CADSpecs, telemetry: PrintTelemetry): string {
  const now = new Date().toISOString().replace(/\.\d+Z$/, "");
  const { x, y, z } = telemetry.boundingMm;
  const hx = (x / 2).toFixed(3);
  const hz = (z / 2).toFixed(3);
  const hy = y.toFixed(3);

  const commentLines = [
    `/* Yantra-Scan3D Pro STEP Export (ISO-10303-21 AP214) */`,
    `/* Assembly: ${telemetry.partName} */`,
    `/* Parameters: ${telemetry.specSummary} */`,
    `/* Material: ${specs.material} | Bounding: ${x}x${z}x${y} mm */`,
  ].join("\n");

  return `${commentLines}
ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('Yantra-Scan3D Parametric Assembly: ${telemetry.partName}'),'2;1');
FILE_NAME('yantra_scan3d_${specs.type}.step','${now}',('Yantra-Scan3D Pro User'),('Yantra-Scan3D IDE'),'Vasuki-Indicus CAD Core','','');
FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));
ENDSEC;
DATA;
#10=APPLICATION_CONTEXT('core data for automotive mechanical design processes');
#11=APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#10);
#20=PRODUCT_CONTEXT('',#10,'mechanical');
#21=PRODUCT('${specs.type}','${telemetry.partName}','${telemetry.specSummary}',(#20));
#22=PRODUCT_DEFINITION_FORMATION('1.0','',#21);
#23=PRODUCT_DEFINITION_CONTEXT('part definition',#10,'design');
#24=PRODUCT_DEFINITION('design','',#22,#23);
#25=PRODUCT_DEFINITION_SHAPE('','',#24);
#30=CARTESIAN_POINT('Origin',(0.0,0.0,0.0));
#31=DIRECTION('AxisZ',(0.0,0.0,1.0));
#32=DIRECTION('RefX',(1.0,0.0,0.0));
#33=AXIS2_PLACEMENT_3D('World',#30,#31,#32);
#40=(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.));
#41=(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.));
#42=(NAMED_UNIT(*)SOLID_ANGLE_UNIT()SI_UNIT($,.STERADIAN.));
#43=UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(0.01),#40,'distance_accuracy_value','Precision tolerance');
#44=(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#43))GLOBAL_UNIT_ASSIGNED_CONTEXT((#40,#41,#42))REPRESENTATION_CONTEXT('Context3D','3D'));
#50=CARTESIAN_POINT('P1',(-${hx},0.0,-${hz}));
#51=CARTESIAN_POINT('P2',(${hx},0.0,-${hz}));
#52=CARTESIAN_POINT('P3',(${hx},0.0,${hz}));
#53=CARTESIAN_POINT('P4',(-${hx},0.0,${hz}));
#54=CARTESIAN_POINT('P5',(-${hx},${hy},-${hz}));
#55=CARTESIAN_POINT('P6',(${hx},${hy},-${hz}));
#56=CARTESIAN_POINT('P7',(${hx},${hy},${hz}));
#57=CARTESIAN_POINT('P8',(-${hx},${hy},${hz}));
#60=SHAPE_REPRESENTATION('Envelope_${specs.type}',(#33),#44);
#61=SHAPE_DEFINITION_REPRESENTATION(#25,#60);
ENDSEC;
END-ISO-10303-21;
`;
}

export function downloadStepFile(specs: CADSpecs, telemetry: PrintTelemetry): void {
  const stepText = buildStepFileContent(specs, telemetry);
  const blob = new Blob([stepText], { type: "application/step" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `yantra_scan3d_${specs.type}.step`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
