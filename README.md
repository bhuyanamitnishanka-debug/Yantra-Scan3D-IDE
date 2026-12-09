# Yantra-Scan3D IDE

**Powered by Vasuki-Indicus Core · Bring Your Own Hardware (BYOH) · Open Beta**

> **Core Thesis:** Engineers should be able to move from a hand-drawn concept sketch to a manufactured prototype with dramatically less friction—while preserving the engineering intent, parameters, and print decisions generated along the way.

Yantra-Scan3D IDE is a tablet-, mobile-, and desktop-ready parametric CAD workspace and installable Progressive Web App (PWA) that transforms hand-drawn engineering sketches and natural-language prompts into multi-part 3D assemblies, printability checks, and manufacturing-ready `.STL` and `.STEP` files.

---

## What Works Today (Open Beta)

- **Multi-Modal Sketch Capture (BYOH):**
  - Tap on mobile to capture sketches directly via smartphone rear camera (`capture="environment"`).
  - Drag and drop scanned blueprints, upload image files, or paste scanner-mouse captures (`Ctrl+V`) from clipboard.
  - Switch between three built-in assemblies (`Vasuki-Bot MK1` articulated toy robot, `Cylindrical Pipe Flange`, and `L-Type Mounting Bracket`).
- **Dual Synthesis Engines (Privacy-First + Multimodal AI):**
  - **Local Engine (Offline / Zero Upload):** Deterministic parametric parser runs 100% inside browser memory with automatic offline fallback.
  - **Gemini Vision (Server Proxy):** Extracts millimeter CAD parameters and design rationale from uploaded sketches and prompts via `/api/synthesize` (`@google/genai`), without exposing API keys in browser code.
- **Live Parametric IDE & Quick Tune Controls:**
  - Dark-mode monospace script editor synchronized bidirectionally with tactile Quick Tune sliders and the 3D mesh.
- **Interactive 3D WebGL Viewport (`Three.js`):**
  - Studio PBR lighting, millimeter build-plate grid, wireframe inspection, exploded assembly slider, signed-triangle volume/weight/time telemetry, and live printability advisories (overhang alerts, thin-wall checks, and print-orientation tips).
- **Manufacturing Export & Phone-to-Cafe Workflow:**
  - One-click binary `.STL` export (`Popcorn Mode Auto-Print Dispatch`) compatible with Cura, PrusaSlicer, and Bambu Studio.
  - Built-in **Print Guide** for transferring `.STL` files from a phone to a print shop or fab-lab PC via USB cable, USB OTG flash drive, Quick Share, or WhatsApp Web.
  - **Pro Core Unlock (`.STEP`):** Optional local license unlock (`VASUKI-PRO-2026` for evaluation) adding ASCII `ISO-10303-21` `.STEP` export for Fusion 360, SolidWorks, and FreeCAD.
- **Installable Offline PWA & Print Feedback Log:**
  - Installable on Android, iOS Safari, and Desktop (`vite-plugin-pwa`), working offline after initial load.
  - Local print-outcome logging (`Hardware Setup`, `AI Engine`, `Printer`, `Filament`, `Outcome`, and `Notes`) with JSON export and Markdown report copy.

---

## Strategic Vision: From Sketch-to-STL to the Engineering Operating System

### First Principles: Engineering Is Information Compression
When an engineer draws a sketch on paper, the lines encode far more than geometry—they compress dimensions, material assumptions, tolerances, assembly intent, manufacturing limits, and cost constraints. Traditional CAD tools track geometry, but lose **why** those decisions were made.

Today's physical-product workflow fragments context across disconnected steps:
`Idea → Notebook → Sketch → CAD → Simulation → Review → STL → Printer → Documentation`

Yantra-Scan3D connects that loop inside one workspace:
`Sketch + Prompt → Parametric CAD + Rationale → STL/STEP → Physical Print → Feedback & Failure Log → Next Revision`

### 1. Engineering Memory & "GitHub for Physical Products"
Software teams rely on Git and GitHub for commit history, branches, and decision trails. Hardware teams frequently lose context across prototypes (*"Which hinge revision printed cleanly in February, and why did V2 fail?"*). Connecting sketches, parameters, exports, and real print outcomes creates searchable **Engineering Memory** across revisions (`V1 → V2 → V3`).

### 2. The Hidden Asset: Failure Database
Most tools only save successful models. In manufacturing, **failures carry the highest signal** (`warped`, `cracked`, `weak joint`, `poor tolerance`, `support failure`). Unlike text-only chat AI, **Manufacturing AI** must reason across five physical dimensions:
1. **Geometry**
2. **Material**
3. **Machine**
4. **Process**
5. **Physics**

Logging real print outcomes alongside geometry parameters builds a high-signal dataset bridging digital CAD and physical print reality.

### 3. Explainability & the Engineering Intent Graph
Engineers do not trust black-box geometry. Future iterations pair generated CAD with **Design Reasoning**—capturing the *why* behind every dimension:
- *Example:* `Hole diameter 8 mm selected for M8 fastener (~120 N load); wall thickness increased above 8 mm for PLA layer strength after prior 6 mm revision cracked.`

### 4. Beachhead Markets: Robotics & Technical Education
- **Robotics:** Combines mechanical structure, electronics mounting, rapid iteration, and 3D printing in every build cycle (demonstrated by `Vasuki-Bot MK1`).
- **Technical Education:** Accelerates engineering and mechatronics students from hand sketches to tunable parametric geometry and physical prints—turning months of CAD friction into immediate visual intuition.

### 5. Workflow Advantage & Five-Layer Moat
Just as collaborative workflow unlocked adoption for Figma over heavier legacy editors, smoothing the *sketch-to-printed-part* loop drives real engineering usage—compounding into a five-layer moat:
`Community → Workflow → Validated Print Dataset → Engineering Knowledge Graph → Manufacturing Intelligence`

---

## Product Ladder & Roadmap

### 7-Level Product Ladder
| Level | Capability |
| --- | --- |
| **Level 1** | Sketch Viewer |
| **Level 2** | Sketch → `.STL` |
| **Level 3** | Sketch → Parametric CAD |
| **Level 4** | CAD → Printability Validation |
| **Level 5** | CAD → Manufacturing Guidance |
| **Level 6** | Engineering Knowledge Assistant |
| **Level 7** | Engineering Operating System |

### Three-Layer Strategic Roadmap
1. **Public Layer (Current Open Beta):** Zero-login tablet/mobile PWA, camera/scanner sketch capture, flagship robot & mechanical presets, `.STL` export, Print Guide, and community feedback capture.
2. **Professional Layer:** Parametric CAD revision history, `.STEP` export, automated printability validation, BOM/material guidance, and team collaboration.
3. **Long-Term Layer:** Failure-aware manufacturing dataset, Engineering Intent Graph, domain-tuned manufacturing AI, and full Engineering Operating System.

### Immediate Execution Focus: Evidence Collection
The primary milestone before expanding scope is real-world validation:
1. **50 Real Engineers**
2. **500 Real Sketches**
3. **100 Real Printed Results**

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Three.js (`OrbitControls`, `RoomEnvironment`, `STLExporter`), Lucide Icons
- **PWA & Offline:** `vite-plugin-pwa` (Workbox precaching, Web App Manifest, custom install prompt & iOS Safari guide)
- **Backend:** Express (`server.ts`) serving Vite middleware in development and static builds in production, plus `/api/synthesize` via `@google/genai`

---

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (optional—required only for server-side Gemini Vision synthesis; Local Engine works offline without keys):
   ```bash
   cp .env.example .env
   # Set GEMINI_API_KEY in .env
   ```
3. Start the development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   npm start
   ```
