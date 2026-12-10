import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface SynthesizeBody {
  prompt?: string;
  imageDataUrl?: string | null;
  currentType?: string;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

async function createServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post("/api/synthesize", async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          "Gemini Vision requires GEMINI_API_KEY in Settings > Secrets. Switch to Local Browser Engine for 100% offline synthesis.",
      });
      return;
    }

    const body = (req.body || {}) as SynthesizeBody;
    const promptText = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const imageDataUrl = typeof body.imageDataUrl === "string" ? body.imageDataUrl : null;
    const currentType = typeof body.currentType === "string" ? body.currentType : "barrel";

    if (!promptText && !imageDataUrl) {
      res.status(400).json({ error: "Provide an engineering prompt or a sketch image." });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (imageDataUrl) {
        const parsed = parseDataUrl(imageDataUrl);
        if (!parsed) {
          res.status(400).json({ error: "Invalid sketch image data format." });
          return;
        }
        parts.push({
          inlineData: {
            mimeType: parsed.mimeType,
            data: parsed.data,
          },
        });
      }

      parts.push({
        text: [
          `Analyze the engineering sketch (if provided) and prompt: "${promptText || "Analyze scanned sketch and infer parametric CAD specs"}".`,
          `Current active assembly type: ${currentType}.`,
          `Choose the closest parametric assembly type among "barrel", "robot", "flange", or "bracket" and return realistic millimeter CAD dimensions.`,
        ].join(" "),
      });

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts },
        config: {
          systemInstruction:
            "You are a mechanical CAD parameter extractor. Convert engineering sketches and natural-language prompts into structured JSON parameters for one of four parametric generators: barrel (miniature Pilates barrel keychain with separate base, curved barrel, black top pad, front supports, and horizontal rungs), robot (articulated toy robot), flange (cylindrical pipe flange with bolt circle), or bracket (L-type mounting bracket with gusset and mounting bores). Always output valid JSON matching the schema with realistic 3D-printable dimensions in millimeters.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                description: 'Must be one of "barrel", "robot", "flange", or "bracket".',
              },
              rationale: {
                type: Type.STRING,
                description: "Short 1-sentence engineering summary of extracted dimensions.",
              },
              chassisColor: {
                type: Type.STRING,
                description: "6-digit hex color such as #b4692e or #06b6d4.",
              },
              padColor: {
                type: Type.STRING,
                description: "6-digit hex color for barrel separate top cushion such as #181b20.",
              },
              material: {
                type: Type.STRING,
                description: 'Recommended filament such as "PLA / PETG (Non-AMS)", "PLA+ Dual-Tone", "PETG Engineering", or "Carbon-Nylon PA12".',
              },
              length: {
                type: Type.NUMBER,
                description: "Barrel assembled length in mm (40 to 80, default 52).",
              },
              baseHeight: {
                type: Type.NUMBER,
                description: "Barrel rectangular base thickness in mm (2.5 to 6.0, default 3.8).",
              },
              padThickness: {
                type: Type.NUMBER,
                description: "Barrel separate top pad thickness in mm (2.0 to 5.0, default 3.0).",
              },
              rungCount: {
                type: Type.INTEGER,
                description: "Barrel front ladder horizontal rung count (2 to 4, default 3).",
              },
              snapClearance: {
                type: Type.NUMBER,
                description: "FDM snap-fit mechanical clearance in mm (0.10 to 0.40, default 0.20).",
              },
              keyholeDiameter: {
                type: Type.NUMBER,
                description: "Barrel reinforced keychain attachment hole diameter in mm (3.0 to 6.5, default 4.2).",
              },
              headScale: {
                type: Type.NUMBER,
                description: "Robot head scale multiplier (0.7 to 1.6).",
              },
              armAngle: {
                type: Type.NUMBER,
                description: "Robot arm raise angle in degrees (-20 to 135).",
              },
              antennaHeight: {
                type: Type.NUMBER,
                description: "Robot antenna height in mm (6 to 24).",
              },
              outerRadius: {
                type: Type.NUMBER,
                description: "Flange outer radius in mm (28 to 80).",
              },
              innerBore: {
                type: Type.NUMBER,
                description: "Flange inner bore radius in mm (8 to 40).",
              },
              thickness: {
                type: Type.NUMBER,
                description: "Flange or bracket wall thickness in mm (6 to 35).",
              },
              boltHoles: {
                type: Type.INTEGER,
                description: "Flange bolt circle hole count (3 to 16).",
              },
              width: {
                type: Type.NUMBER,
                description: "Bracket width (35 to 100) or Barrel assembled width (22 to 50, default 30) in mm.",
              },
              height: {
                type: Type.NUMBER,
                description: "Bracket leg height (30 to 80) or Barrel assembled height (18 to 45, default 25) in mm.",
              },
              depth: {
                type: Type.NUMBER,
                description: "Bracket depth in mm (25 to 70).",
              },
              holeDiameter: {
                type: Type.NUMBER,
                description: "Bracket mounting bore diameter in mm (4 to 14).",
              },
            },
            required: ["type", "rationale"],
          },
        },
      });

      const rawText = (response.text ?? "{}").trim();
      const parsedJson = JSON.parse(rawText) as Record<string, unknown>;
      const rawType = String(parsedJson.type || currentType).toLowerCase();
      const resolvedType =
        rawType === "barrel" || rawType === "flange" || rawType === "bracket" || rawType === "robot"
          ? rawType
          : "barrel";

      let specs;
      if (resolvedType === "barrel") {
        specs = {
          type: "barrel",
          length: clampNumber(parsedJson.length, 40, 80, 52),
          width: clampNumber(parsedJson.width, 22, 50, 30),
          height: clampNumber(parsedJson.height, 18, 45, 25),
          baseHeight: clampNumber(parsedJson.baseHeight, 2.5, 6.0, 3.8),
          padThickness: clampNumber(parsedJson.padThickness, 2.0, 5.0, 3.0),
          rungCount: Math.round(clampNumber(parsedJson.rungCount, 2, 4, 3)),
          snapClearance: clampNumber(parsedJson.snapClearance, 0.1, 0.4, 0.2),
          keyholeDiameter: clampNumber(parsedJson.keyholeDiameter, 3.0, 6.5, 4.2),
          chassisColor: normalizeHexColor(parsedJson.chassisColor, "#b4692e"),
          padColor: normalizeHexColor(parsedJson.padColor, "#181b20"),
          material:
            typeof parsedJson.material === "string" && parsedJson.material.trim()
              ? parsedJson.material.trim()
              : "PLA / PETG (Non-AMS)",
        };
      } else if (resolvedType === "flange") {
        const outerRadius = clampNumber(parsedJson.outerRadius, 28, 80, 46);
        const innerBore = clampNumber(parsedJson.innerBore, 8, Math.max(10, outerRadius - 10), 16);
        specs = {
          type: "flange",
          outerRadius,
          innerBore,
          thickness: clampNumber(parsedJson.thickness, 6, 35, 14),
          boltHoles: Math.round(clampNumber(parsedJson.boltHoles, 3, 16, 8)),
          chassisColor: normalizeHexColor(parsedJson.chassisColor, "#38bdf8"),
          material:
            typeof parsedJson.material === "string" && parsedJson.material.trim()
              ? parsedJson.material.trim()
              : "PETG Engineering",
        };
      } else if (resolvedType === "bracket") {
        specs = {
          type: "bracket",
          width: clampNumber(parsedJson.width, 35, 100, 62),
          height: clampNumber(parsedJson.height, 30, 80, 46),
          depth: clampNumber(parsedJson.depth, 25, 70, 40),
          thickness: clampNumber(parsedJson.thickness, 6, 22, 12),
          holeDiameter: clampNumber(parsedJson.holeDiameter, 4, 14, 6),
          chassisColor: normalizeHexColor(parsedJson.chassisColor, "#64748b"),
          material:
            typeof parsedJson.material === "string" && parsedJson.material.trim()
              ? parsedJson.material.trim()
              : "Carbon-Nylon PA12",
        };
      } else {
        specs = {
          type: "robot",
          headScale: clampNumber(parsedJson.headScale, 0.7, 1.6, 1.0),
          armAngle: clampNumber(parsedJson.armAngle, -20, 135, 45),
          antennaHeight: clampNumber(parsedJson.antennaHeight, 6, 24, 14),
          chassisColor: normalizeHexColor(parsedJson.chassisColor, "#06b6d4"),
          material:
            typeof parsedJson.material === "string" && parsedJson.material.trim()
              ? parsedJson.material.trim()
              : "PLA+ Dual-Tone",
        };
      }

      res.json({
        specs,
        rationale:
          typeof parsedJson.rationale === "string"
            ? parsedJson.rationale
            : "Extracted parametric CAD specifications via Gemini Vision.",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to synthesize sketch with Gemini.";
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR !== "true",
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Application build not found.");
      }
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Yantra-Scan3D server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Server failed to start:", err);
  process.exit(1);
});
