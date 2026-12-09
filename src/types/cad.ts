export type PartType = "robot" | "flange" | "bracket";

export type EngineMode = "local" | "gemini";

export interface RobotSpecs {
  type: "robot";
  headScale: number;
  armAngle: number;
  antennaHeight: number;
  chassisColor: string;
  material: string;
}

export interface FlangeSpecs {
  type: "flange";
  outerRadius: number;
  innerBore: number;
  thickness: number;
  boltHoles: number;
  chassisColor: string;
  material: string;
}

export interface BracketSpecs {
  type: "bracket";
  width: number;
  height: number;
  depth: number;
  thickness: number;
  holeDiameter: number;
  chassisColor: string;
  material: string;
}

export type CADSpecs = RobotSpecs | FlangeSpecs | BracketSpecs;

export interface SketchInputState {
  dataUrl: string | null;
  label: string;
  source: "preset" | "upload" | "paste";
}

export interface PrintTelemetry {
  partName: string;
  specSummary: string;
  boundingMm: { x: number; y: number; z: number };
  volumeCm3: number;
  weightGrams: number;
  estimatedMinutes: number;
  printAdvisory: string;
}

export interface FeedbackEntry {
  id: string;
  createdAt: string;
  partType: PartType;
  partName: string;
  specsSummary: string;
  printerBrand: string;
  filamentType: string;
  hardwareSetup: string;
  engineUsed: string;
  outcome: "success" | "partial" | "failed";
  notes: string;
}

export const PRESET_SPECS: Record<PartType, CADSpecs> = {
  robot: {
    type: "robot",
    headScale: 1.0,
    armAngle: 25,
    antennaHeight: 12,
    chassisColor: "#06b6d4",
    material: "PLA+ Dual-Tone",
  },
  flange: {
    type: "flange",
    outerRadius: 45,
    innerBore: 16,
    thickness: 12,
    boltHoles: 6,
    chassisColor: "#38bdf8",
    material: "PETG Engineering",
  },
  bracket: {
    type: "bracket",
    width: 60,
    height: 45,
    depth: 40,
    thickness: 10,
    holeDiameter: 6,
    chassisColor: "#64748b",
    material: "Carbon-Nylon PA12",
  },
};
