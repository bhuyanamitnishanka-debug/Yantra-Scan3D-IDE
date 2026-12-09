import { BracketSpecs, CADSpecs, FlangeSpecs, PRESET_SPECS, RobotSpecs } from "../types/cad";

const COLOR_MAP: Array<[RegExp, string]> = [
  [/\b(gold|amber|yellow|brass)\b/i, "#f59e0b"],
  [/\b(red|crimson|ruby)\b/i, "#ef4444"],
  [/\b(green|emerald|lime)\b/i, "#10b981"],
  [/\b(blue|cobalt|navy)\b/i, "#3b82f6"],
  [/\b(cyan|teal|aqua)\b/i, "#06b6d4"],
  [/\b(orange|copper)\b/i, "#f97316"],
  [/\b(silver|steel|titanium|grey|gray|slate)\b/i, "#94a3b8"],
  [/\b(white|ivory)\b/i, "#e2e8f0"],
  [/\b(black|carbon|obsidian)\b/i, "#334155"],
];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function detectColor(text: string, fallback: string): string {
  for (const [pattern, hex] of COLOR_MAP) {
    if (pattern.test(text)) return hex;
  }
  const hexMatch = text.match(/#[0-9a-fA-F]{6}\b/);
  if (hexMatch) return hexMatch[0];
  return fallback;
}

export function parsePromptLocally(prompt: string, current: CADSpecs): CADSpecs {
  const lower = prompt.trim().toLowerCase();
  if (!lower) {
    return current;
  }

  const wantsFlange = /\b(flange|pipe|ring|collar|disc|disk|bolt)\b/i.test(lower);
  const wantsBracket = /\b(bracket|mount|l-shape|gusset|plate|holder)\b/i.test(lower);
  const wantsRobot = /\b(robot|bot|toy|arm|head|visor|antenna|vasuki)\b/i.test(lower);

  let targetType = current.type;
  if (wantsFlange && !wantsRobot) targetType = "flange";
  else if (wantsBracket && !wantsRobot) targetType = "bracket";
  else if (wantsRobot) targetType = "robot";

  if (targetType === "flange") {
    const base: FlangeSpecs =
      current.type === "flange" ? { ...current } : { ...(PRESET_SPECS.flange as FlangeSpecs) };

    const holesMatch = lower.match(/(\d+)\s*(?:bolt\s*)?(?:hole|holes|bore|bores|bolts)/i);
    const thickMatch = lower.match(/(\d+(?:\.\d+)?)\s*mm\b/i);
    const radiusMatch = lower.match(/(?:radius|r)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
    const diameterMatch = lower.match(/(?:od|diameter|dia)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
    const boreMatch = lower.match(/(?:bore|id|inner)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);

    const outerRadius = radiusMatch
      ? clamp(Number(radiusMatch[1]), 28, 80)
      : diameterMatch
        ? clamp(Number(diameterMatch[1]) / 2, 28, 80)
        : base.outerRadius;

    const innerBore = boreMatch
      ? clamp(Number(boreMatch[1]), 8, Math.max(10, outerRadius - 8))
      : clamp(base.innerBore, 8, Math.max(10, outerRadius - 8));

    return {
      type: "flange",
      outerRadius,
      innerBore,
      thickness: thickMatch ? clamp(Number(thickMatch[1]), 6, 35) : base.thickness,
      boltHoles: holesMatch ? Math.round(clamp(Number(holesMatch[1]), 3, 16)) : base.boltHoles,
      chassisColor: detectColor(lower, base.chassisColor),
      material: lower.includes("nylon")
        ? "Carbon-Nylon PA12"
        : lower.includes("pla")
          ? "PLA+ Dual-Tone"
          : base.material,
    };
  }

  if (targetType === "bracket") {
    const base: BracketSpecs =
      current.type === "bracket" ? { ...current } : { ...(PRESET_SPECS.bracket as BracketSpecs) };

    const thickMatch = lower.match(/(\d+(?:\.\d+)?)\s*mm\b/i);
    const widthMatch = lower.match(/(?:width|w)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
    const heightMatch = lower.match(/(?:height|h)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
    const holeMatch = lower.match(/(?:hole|m)\s*(\d+(?:\.\d+)?)/i);

    return {
      type: "bracket",
      width: widthMatch ? clamp(Number(widthMatch[1]), 35, 100) : base.width,
      height: heightMatch ? clamp(Number(heightMatch[1]), 30, 80) : base.height,
      depth: base.depth,
      thickness: thickMatch ? clamp(Number(thickMatch[1]), 6, 22) : base.thickness,
      holeDiameter: holeMatch ? clamp(Number(holeMatch[1]), 4, 14) : base.holeDiameter,
      chassisColor: detectColor(lower, base.chassisColor),
      material: lower.includes("petg")
        ? "PETG Engineering"
        : lower.includes("pla")
          ? "PLA+ Matte"
          : base.material,
    };
  }

  const base: RobotSpecs =
    current.type === "robot" ? { ...current } : { ...(PRESET_SPECS.robot as RobotSpecs) };

  const angleMatch = lower.match(/(-?\d+)\s*(?:deg|degree|degrees|°)/i);
  const bigHead = /\b(big|large|oversized|giant)\s+head\b/i.test(lower) || /\bbig\b/i.test(lower);
  const smallHead = /\b(small|compact|tiny)\s+head\b/i.test(lower);
  const tallAntenna = /\b(tall|long)\s+antenna\b/i.test(lower);

  let armAngle = base.armAngle;
  if (angleMatch) {
    armAngle = clamp(Number(angleMatch[1]), -20, 135);
  } else if (/\b(raise|wave|up)\b/i.test(lower)) {
    armAngle = 70;
  } else if (/\b(lower|down|rest)\b/i.test(lower)) {
    armAngle = 15;
  }

  return {
    type: "robot",
    headScale: bigHead ? 1.25 : smallHead ? 0.85 : base.headScale,
    armAngle,
    antennaHeight: tallAntenna ? 20 : base.antennaHeight,
    chassisColor: detectColor(lower, base.chassisColor),
    material: lower.includes("petg") ? "PETG Gloss" : base.material,
  };
}

export function getEditorFileName(type: CADSpecs["type"]): string {
  if (type === "flange") return "pipe_flange.cad.js";
  if (type === "bracket") return "mounting_bracket.cad.js";
  return "vasuki_toy_bot.cad.js";
}

export function formatSpecsToCode(specs: CADSpecs, sourceNote: string): string {
  const varName =
    specs.type === "robot"
      ? "robotSpecs"
      : specs.type === "flange"
        ? "flangeSpecs"
        : "bracketSpecs";

  return [
    `// Yantra-Scan3D Parametric Spec · ${sourceNote}`,
    `const ${varName} = ${JSON.stringify(specs, null, 2)};`,
    "",
    `buildCADModel(${varName});`,
  ].join("\n");
}

export function parseCodeToSpecs(
  code: string
): { specs: CADSpecs } | { error: string } {
  const trimmed = code.trim();
  if (!trimmed) {
    return { error: "Editor is empty." };
  }

  const startIdx = trimmed.indexOf("{");
  const endIdx = trimmed.lastIndexOf("}");
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return { error: "Could not locate parametric object { ... } block." };
  }

  let jsonCandidate = trimmed.slice(startIdx, endIdx + 1);
  // Strip trailing commas and normalize unquoted JS object keys cleanly
  jsonCandidate = jsonCandidate
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "")
    .replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":')
    .replace(/'([^']*)'/g, '"$1"')
    .replace(/,\s*([}\]])/g, "$1");

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonCandidate) as Record<string, unknown>;
  } catch {
    return { error: "Syntax error inside parametric specification block." };
  }

  const rawType = String(parsed.type || "robot").toLowerCase();
  if (rawType === "flange") {
    const def = PRESET_SPECS.flange as FlangeSpecs;
    const outerRadius = clamp(Number(parsed.outerRadius ?? def.outerRadius), 28, 80);
    const innerBore = clamp(
      Number(parsed.innerBore ?? def.innerBore),
      8,
      Math.max(10, outerRadius - 6)
    );
    return {
      specs: {
        type: "flange",
        outerRadius,
        innerBore,
        thickness: clamp(Number(parsed.thickness ?? def.thickness), 6, 35),
        boltHoles: Math.round(clamp(Number(parsed.boltHoles ?? def.boltHoles), 3, 16)),
        chassisColor:
          typeof parsed.chassisColor === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.chassisColor)
            ? parsed.chassisColor
            : def.chassisColor,
        material:
          typeof parsed.material === "string" && parsed.material.trim()
            ? parsed.material.trim()
            : def.material,
      },
    };
  }

  if (rawType === "bracket") {
    const def = PRESET_SPECS.bracket as BracketSpecs;
    return {
      specs: {
        type: "bracket",
        width: clamp(Number(parsed.width ?? def.width), 35, 100),
        height: clamp(Number(parsed.height ?? def.height), 30, 80),
        depth: clamp(Number(parsed.depth ?? def.depth), 25, 70),
        thickness: clamp(Number(parsed.thickness ?? def.thickness), 6, 22),
        holeDiameter: clamp(Number(parsed.holeDiameter ?? def.holeDiameter), 4, 14),
        chassisColor:
          typeof parsed.chassisColor === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.chassisColor)
            ? parsed.chassisColor
            : def.chassisColor,
        material:
          typeof parsed.material === "string" && parsed.material.trim()
            ? parsed.material.trim()
            : def.material,
      },
    };
  }

  if (rawType === "robot") {
    const def = PRESET_SPECS.robot as RobotSpecs;
    return {
      specs: {
        type: "robot",
        headScale: clamp(Number(parsed.headScale ?? def.headScale), 0.7, 1.6),
        armAngle: clamp(Number(parsed.armAngle ?? def.armAngle), -20, 135),
        antennaHeight: clamp(Number(parsed.antennaHeight ?? def.antennaHeight), 6, 24),
        chassisColor:
          typeof parsed.chassisColor === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.chassisColor)
            ? parsed.chassisColor
            : def.chassisColor,
        material:
          typeof parsed.material === "string" && parsed.material.trim()
            ? parsed.material.trim()
            : def.material,
      },
    };
  }

  return { error: `Unknown assembly type "${rawType}". Use "robot", "flange", or "bracket".` };
}
