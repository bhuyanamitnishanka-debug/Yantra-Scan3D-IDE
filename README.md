# Yantra-Scan3D IDE

A tablet-, mobile-, and desktop-first parametric CAD workspace for converting engineering sketches and text prompts into interactive 3D assemblies, printable STL models, and design documentation.

**Live application:** https://bhuyanamitnishanka-debug.github.io/Yantra-Scan3D-IDE/

Powered by the Vasuki-Indicus engineering workflow, Yantra-Scan3D combines browser-based geometry, a structured CAD script editor, Three.js visualization, optional multimodal AI synthesis, manufacturing exports, and print-result feedback collection.

## Product Overview

Yantra-Scan3D is designed to reduce the distance between an engineering idea and a physical prototype. It starts with a hand sketch or natural-language requirement, interprets the design intent, generates or adjusts parametric geometry, presents the result in a WebGL viewport, and exports a model for a slicer or CAD application.

The product is not only a geometry viewer. It is an engineering iteration workspace where dimensions, script parameters, visual models, manufacturing guidance, and recorded print outcomes remain connected.

## Live CAD Workspace Features

- **Sketch capture:** Upload an image, drag in a blueprint, paste from the clipboard, or capture a drawing with a mobile rear camera.
- **Parametric design:** Edit dimensions and feature parameters through quick sliders or a synchronized TypeScript-style CAD script editor.
- **Interactive 3D viewport:** Rotate, pan, zoom, inspect meshes, animate exploded multi-part assemblies, toggle wireframe display, and review build-plate alignment.
- **Built-in presets:** Launch directly into the **Pilates Barrel Keychain** (`52 × 30 × 25 mm`, 5-part Non-AMS snap-fit assembly for Bambu Lab A1), **Vasuki-Bot MK1**, **Pipe Flange**, and **Mounting Bracket**.
- **Dual synthesis paths:** Use a local, deterministic parser for private offline operation or connect multimodal Gemini Vision synthesis through the Express `/api/synthesize` endpoint.
- **CAD & 3D Print Export Pack:**
  - **STL export:** Download the complete assembly binary `.STL` or export all color-separated individual component `.STL` files for single-extruder Non-AMS printing.
  - **ISO-10303-21 AP214 `.STEP` export:** Export multi-body assembly `.STEP` and per-component `.STEP` (`FACETED_BREP`) files for FreeCAD, Fusion 360, Onshape, and Bambu Studio.
  - **Editable Native CAD Sources:** Export runnable **FreeCAD (`.FCMacro`)** B-Rep Python macros, **CadQuery / TextoCAD (`.py`)** assembly scripts, **OpenSCAD (`.scad`)** parametric sources, and workbench `.cad.js` scripts.
- **FreeCAD & TextoCAD integration:** Direct links and workflow helpers for opening `.STEP` / `.FCMacro` in [FreeCAD](https://www.freecad.org/download/) or running CadQuery assemblies in [TextoCAD](https://textocad.com/) (`https://textocad.com/api/mcp`).
- **Printability guidance:** Review signed-triangle mesh volume, bounding box dimensions in millimeters, estimated weight and print time, and FDM clearance advisories.
- **Print feedback:** Record printer, filament, hardware setup, AI engine, outcome, and notes; export or copy a Markdown report.
- **Installable PWA:** Install the application on Android, iOS Safari, or desktop and continue working after initial installation with offline assets.
- **Mobile workflow:** Transfer exported STL files through USB, USB OTG, Quick Share, or WhatsApp Web.

## Engineering Workflow

```text
Sketch or Prompt
      |
      v
Image/Text Interpretation
      |
      v
Parametric Dimensions + Design Rationale
      |
      v
Interactive Three.js Geometry
      |
      v
Tuning, Inspection, and Printability Checks
      |
      v
STL / STEP / FreeCAD (.FCMacro) / CadQuery (.py) / OpenSCAD (.scad) Export
      |
      v
Physical Print + Outcome Logging
      |
      v
Revision and Repeat
```

## Architecture

### Frontend

- React 19
- TypeScript
- Vite
- Tailwind CSS
- Three.js
- Lucide React icons
- Vite PWA and Workbox

### AI and Synthesis

- A browser-side local synthesis engine provides deterministic, zero-upload fallback behavior.
- An Express API accepts multimodal synthesis requests and can call Google Gemini through `@google/genai`.
- API keys remain server-side and are not distributed in the static GitHub Pages bundle.

### Manufacturing & CAD Interoperability

- Signed-triangle volume calculation and exact millimeter bounding-box reporting support estimated PLA/PETG weight and print duration.
- Binary `.STL` output supports both complete assemblies and individual color-separated solid bodies for Non-AMS FDM printing (e.g., Bambu Lab A1 with a 0.4 mm nozzle and configurable snap-fit clearance).
- ASCII ISO-10303-21 AP214 `.STEP` export converts Three.js Y-up meshes into CAD Z-up `FACETED_BREP` closed shells for both complete multi-body assemblies and single components.
- Editable native source exporters generate runnable FreeCAD B-Rep Python macros (`.FCMacro`), CadQuery / TextoCAD assemblies (`.py`), OpenSCAD scripts (`.scad`), and workbench `.cad.js` specs.
- Print feedback is stored locally and can be exported as Markdown for review or reporting.

### Deployment

- GitHub Actions builds the Vite application.
- GitHub Pages serves the production PWA.
- The Vite base path is selected for `/Yantra-Scan3D-IDE/` when the `GITHUB_PAGES` environment variable is enabled.
- PWA resources, manifest metadata, icons, and Workbox caching are generated during the build.

## Repository Structure

```text
.
├── src/
│   ├── components/       # Workbench UI, Three.js viewport, CAD Pack & modals
│   ├── three/            # Parametric 3D assembly builders (barrel, robot, flange, bracket)
│   ├── utils/            # Parsers and STL / STEP / FreeCAD / CadQuery / OpenSCAD exporters
│   └── types/            # Shared CAD specs, component metadata, and telemetry types
├── public/               # Static PWA assets, icons, and investor one-pager
├── server.ts             # Express server and Gemini Vision /api/synthesize proxy
├── vite.config.ts        # Vite, PWA, and GitHub Pages configuration
├── index.html            # Application entry document
├── package.json          # Scripts and dependencies
└── .github/workflows/    # GitHub Actions build and Pages deployment
```

## Local Development

### Requirements

- Node.js 22 or later
- npm

### Install

```bash
npm install --legacy-peer-deps
```

### Environment Variables

The local synthesis engine works without an API key. For Gemini Vision synthesis, configure the server-side variable:

```bash
GEMINI_API_KEY=your_api_key
```

GitHub Pages builds should set:

```bash
GITHUB_PAGES=true
```

Optional donation endpoint configuration:

```bash
VITE_VASUKI_DONATION_ENDPOINT=https://example.com/donate
```

Do not commit API keys or `.env` files.

### Start the Development Server

```bash
npm run dev
```

The application is typically available on port `3000`.

### Available Scripts

```bash
npm run dev       # Start the development application
npm run build     # Create the production build in dist/
npm run preview   # Preview the production build locally
npm run lint      # Run the TypeScript type checker
npm start         # Start the Express server entry point
npm run clean     # Remove generated build/server artifacts
```

## Building for GitHub Pages

```bash
GITHUB_PAGES=true npm run build
```

The build result is written to `dist/`. The GitHub Actions workflow also uploads this directory as the Pages artifact and deploys it to GitHub Pages.

## CAD Developer Notes

### Geometry and Parameters

Keep geometry-generation logic deterministic and separate from presentation code where possible. Changes to dimensions should update:

1. The CAD script or parameter model.
2. Quick Tune controls.
3. The generated Three.js mesh.
4. Exported STL data.
5. Related volume, weight, and print-time estimates.

### File and Mesh Safety

- Validate dimensions and units before mesh construction.
- Reject negative dimensions, invalid booleans, NaN values, and unsupported model types.
- Apply a controlled scale to convert CAD units such as millimeters into Three.js scene units.
- Verify exported triangle counts and mesh volume after adding new primitives or Boolean operations.

### AI Integration

AI-assisted geometry is untrusted until it passes local validation. Production features should verify:

- Required parameters exist.
- Units are explicit and consistent.
- Generated geometry is finite and manifold when possible.
- The result matches the submitted sketch or prompt.
- Missing data falls back to safe local defaults.

### PWA and Static Hosting

- Use repository-relative or Vite base-aware asset URLs for GitHub Pages.
- Test both `/` and `/Yantra-Scan3D-IDE/` URL paths.
- Update the PWA manifest and Workbox configuration when public asset paths change.
- Verify that service-worker updates do not serve stale JavaScript after releases.

## Current Scope

Yantra-Scan3D is an open-beta engineering workspace, not a replacement for a full professional solid-modeling kernel. Complex assemblies, exact B-rep tolerance modeling, generative optimization, CAM toolpaths, and certified STEP workflows require dedicated implementation and validation beyond the current browser-focused prototype.

## Product Roadmap

1. **Revision history:** Save named design revisions and compare geometry, parameters, and rationale.
2. **Manufacturing validation:** Add stronger mesh checks, dimensional tolerances, minimum-wall validation, and material-aware rules.
3. **STEP and standards:** Improve STEP compatibility and tracked manufacturing metadata.
4. **Failure dataset:** Correlate print parameters, geometry revisions, materials, printers, and physical outcomes.
5. **Engineering knowledge graph:** Preserve design decisions and link sketches, reasons, changes, failures, and verified success.
6. **Team collaboration:** Add shared projects, review workflows, issue tracking, and role-based access.

## Contributing

1. Create a feature branch from `main`.
2. Keep geometry logic modular and testable.
3. Update the README and UI documentation for developer-facing or workflow changes.
4. Run `npm run lint` and `npm run build` before opening a pull request.
5. Test desktop, tablet, and mobile layouts, as well as PWA installation and offline behavior.

## Security

Never expose Gemini or other provider API keys in browser JavaScript, GitHub Pages environment variables, or committed files. Keep privileged credentials on the Express server or in GitHub Actions secrets.
