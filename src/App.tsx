import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Briefcase,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  KeyRound,
  MessageSquare,
  Package,
  WifiOff,
} from "lucide-react";
import {
  CADComponentInfo,
  CADSpecs,
  EngineMode,
  FeedbackEntry,
  PartType,
  PRESET_SPECS,
  PrintTelemetry,
  SketchInputState,
} from "./types/cad";
import {
  formatSpecsToCode,
  getEditorFileName,
  parseCodeToSpecs,
  parsePromptLocally,
} from "./utils/cadParser";
import { downloadOpenScadSource } from "./utils/scadExporter";
import { downloadFreeCadMacro } from "./utils/freecadExporter";
import { downloadCadQuerySource } from "./utils/cadqueryExporter";
import { useOnlineStatus } from "./hooks/useOnlineStatus";
import { CadViewport, CadViewportHandle } from "./components/CadViewport";
import { SketchDropZone } from "./components/SketchDropZone";
import { ParametricEditor } from "./components/ParametricEditor";
import { PromptBar } from "./components/PromptBar";
import { FeedbackModal } from "./components/FeedbackModal";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { ProLicenseModal, isValidProKey } from "./components/ProLicenseModal";
import { TransferGuideModal } from "./components/TransferGuideModal";
import { ExportPackageModal } from "./components/ExportPackageModal";

const FEEDBACK_STORAGE_KEY = "yantra_scan3d_feedback_v1";
const PRO_KEY_STORAGE = "yantra_pro_license_key";
const RESEARCH_OPTIN_STORAGE = "yantra_research_optin_v1";

const INITIAL_SPECS: CADSpecs = PRESET_SPECS.barrel;

const INITIAL_TELEMETRY: PrintTelemetry = {
  partName: "Pilates Barrel Keychain",
  specSummary: "52×30×25 mm · 3 Rungs · 0.20 mm Snap Fit",
  boundingMm: { x: 52, y: 25, z: 30 },
  volumeCm3: 11.4,
  weightGrams: 14,
  estimatedMinutes: 34,
  printAdvisory: "Bambu A1 0.4mm · Non-AMS 5-part snap-fit (0.20mm clearance) · Minimal/zero supports",
};

function loadSavedFeedback(): FeedbackEntry[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedProKey(): string {
  try {
    return localStorage.getItem(PRO_KEY_STORAGE) || "";
  } catch {
    return "";
  }
}

export default function App() {
  const viewportRef = useRef<CadViewportHandle | null>(null);
  const isOnline = useOnlineStatus();

  const [specs, setSpecs] = useState<CADSpecs>(INITIAL_SPECS);
  const [codeText, setCodeText] = useState<string>(() =>
    formatSpecsToCode(INITIAL_SPECS, "Pilates Barrel Keychain · Bambu Lab A1 (52×30×25 mm)")
  );
  const [syntaxError, setSyntaxError] = useState<string | null>(null);
  const [showQuickSliders, setShowQuickSliders] = useState(true);

  const [engineMode, setEngineMode] = useState<EngineMode>("local");
  const [sketch, setSketch] = useState<SketchInputState>({
    dataUrl: null,
    label: "Preset: pilates_barrel_keychain_v1.png",
    source: "preset",
  });

  const [telemetry, setTelemetry] = useState<PrintTelemetry>(INITIAL_TELEMETRY);
  const [components, setComponents] = useState<CADComponentInfo[]>([]);
  const [prompt, setPrompt] = useState("");
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackEntries, setFeedbackEntries] = useState<FeedbackEntry[]>(loadSavedFeedback);

  const [proModalOpen, setProModalOpen] = useState(false);
  const [proKey, setProKey] = useState<string>(loadSavedProKey);
  const isProUnlocked = isValidProKey(proKey);

  const [donateResearch, setDonateResearch] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [exportPackOpen, setExportPackOpen] = useState(false);

  // Check for automated post-payment ?license=VASUKI-PRO-XXXX URL redirect
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlLicense = (params.get("license") || "").trim().toUpperCase();
      if (urlLicense && isValidProKey(urlLicense)) {
        localStorage.setItem(PRO_KEY_STORAGE, urlLicense);
        setProKey(urlLicense);
        window.history.replaceState({}, document.title, window.location.pathname);
        setStatusMessage("Payment verified · Yantra-Scan3D Pro License activated.");
      }
    } catch {
      // Ignore URL parsing errors
    }
  }, []);

  // Automatic fallback to Local Engine when offline
  useEffect(() => {
    if (!isOnline && engineMode === "gemini") {
      setEngineMode("local");
      setStatusMessage("Offline detected · Switched automatically to Local Engine.");
    }
  }, [isOnline, engineMode]);

  const applySpecs = useCallback((nextSpecs: CADSpecs, sourceNote: string) => {
    setSpecs(nextSpecs);
    setCodeText(formatSpecsToCode(nextSpecs, sourceNote));
    setSyntaxError(null);
  }, []);

  const synthesizeWithSpecs = useCallback(
    async (promptText: string, imageDataUrl: string | null, activeMode: EngineMode, activeSpecs: CADSpecs) => {
      setErrorMessage(null);
      setStatusMessage(null);

      const effectiveMode: EngineMode = !isOnline ? "local" : activeMode;

      if (effectiveMode === "local") {
        const nextSpecs = parsePromptLocally(promptText, activeSpecs);
        applySpecs(
          nextSpecs,
          promptText ? `Local Synthesis: "${promptText}"` : "Local Browser Engine"
        );
        setStatusMessage("Updated parametrically in local browser memory.");
        return;
      }

      setIsSynthesizing(true);
      try {
        const res = await fetch("/api/synthesize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: promptText,
            imageDataUrl,
            currentType: activeSpecs.type,
          }),
        });

        const data = (await res.json()) as {
          specs?: CADSpecs;
          rationale?: string;
          error?: string;
        };

        if (!res.ok || !data.specs) {
          throw new Error(data.error || "Sketch synthesis failed.");
        }

        applySpecs(data.specs, data.rationale || "Gemini Vision Synthesis");
        setStatusMessage(data.rationale || "Extracted CAD parameters via Gemini Vision.");
        if (donateResearch) {
          try {
            const existing = JSON.parse(localStorage.getItem(RESEARCH_OPTIN_STORAGE) || "[]");
            const nextList = Array.isArray(existing) ? existing : [];
            nextList.unshift({
              prompt: promptText,
              specs: data.specs,
              hasSketch: Boolean(imageDataUrl),
              createdAt: new Date().toISOString(),
            });
            localStorage.setItem(RESEARCH_OPTIN_STORAGE, JSON.stringify(nextList.slice(0, 25)));
          } catch {
            // Ignore quota issues
          }
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unable to contact Gemini Vision API.";
        setErrorMessage(message);
      } finally {
        setIsSynthesizing(false);
      }
    },
    [applySpecs, donateResearch, isOnline]
  );

  const handleSelectPreset = (type: PartType) => {
    const preset = PRESET_SPECS[type];
    const presetNames: Record<PartType, string> = {
      barrel: "Preset: pilates_barrel_keychain_v1.png",
      robot: "Preset: manual_toy_robot_v1.png",
      flange: "Preset: manual_pipe_flange.png",
      bracket: "Preset: manual_mounting_bracket.png",
    };
    setSketch({
      dataUrl: null,
      label: presetNames[type],
      source: "preset",
    });
    setErrorMessage(null);
    setStatusMessage(null);
    applySpecs(preset, presetNames[type]);
  };

  const handleImageFile = useCallback(
    (file: File, source: "upload" | "paste") => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = typeof ev.target?.result === "string" ? ev.target.result : null;
        if (!result) return;
        const label =
          source === "paste"
            ? "Pasted Scanner Image"
            : `Captured Sketch: ${file.name}`;
        setSketch({ dataUrl: result, label, source });

        if (engineMode === "gemini" && isOnline) {
          void synthesizeWithSpecs(prompt, result, "gemini", specs);
        } else {
          setStatusMessage("Sketch loaded locally. Describe dimensions below or switch to Gemini Vision.");
          setErrorMessage(null);
        }
      };
      reader.readAsDataURL(file);
    },
    [engineMode, isOnline, prompt, specs, synthesizeWithSpecs]
  );

  // Global Ctrl+V / Clipboard image paste support for scanner-mouse captures
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            handleImageFile(blob, "paste");
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleImageFile]);

  const handleCodeChange = (nextCode: string) => {
    setCodeText(nextCode);
    const parsed = parseCodeToSpecs(nextCode);
    if ("error" in parsed) {
      setSyntaxError(parsed.error);
    } else {
      setSyntaxError(null);
      setSpecs(parsed.specs);
    }
  };

  const handleRunCode = () => {
    const parsed = parseCodeToSpecs(codeText);
    if ("error" in parsed) {
      setSyntaxError(parsed.error);
      return;
    }
    setSyntaxError(null);
    setSpecs(parsed.specs);
    setStatusMessage("Compiled parametric script to 3D mesh.");
  };

  const handleQuickSpecsChange = (nextSpecs: CADSpecs) => {
    applySpecs(nextSpecs, "Quick Tune Controls");
  };

  const handleAddFeedback = (entry: Omit<FeedbackEntry, "id" | "createdAt">) => {
    const nextItem: FeedbackEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    const updated = [nextItem, ...feedbackEntries];
    setFeedbackEntries(updated);
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleClearFeedback = () => {
    setFeedbackEntries([]);
    try {
      localStorage.removeItem(FEEDBACK_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleActivatePro = (key: string) => {
    setProKey(key);
    try {
      localStorage.setItem(PRO_KEY_STORAGE, key);
    } catch {
      // Ignore
    }
    setStatusMessage("Pro Core unlocked. ISO-10303-21 .STEP export is now active.");
  };

  const handleDeactivatePro = () => {
    setProKey("");
    try {
      localStorage.removeItem(PRO_KEY_STORAGE);
    } catch {
      // Ignore
    }
    setStatusMessage("Pro License cleared.");
  };

  const handleExportSTEP = () => {
    viewportRef.current?.exportAssemblySTEP();
    setStatusMessage("Exported ISO-10303-21 multi-body .STEP CAD assembly.");
  };

  const handleExportCadJs = () => {
    const blob = new Blob([codeText], { type: "text/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = getEditorFileName(specs.type);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage(`Exported editable script (${getEditorFileName(specs.type)}).`);
  };

  return (
    <div className="min-h-screen w-full bg-[#070a0f] text-slate-100 flex flex-col items-center justify-center px-2.5 py-3 sm:p-5 overflow-x-hidden">
      {/* Centered Tablet-Interface CAD Builder Box */}
      <div className="w-full max-w-6xl rounded-[24px] sm:rounded-[28px] bg-[#18202b] p-2 sm:p-3.5 border border-white/12 shadow-[0_28px_80px_-20px_rgba(0,0,0,0.9)] flex flex-col">
        {/* Tablet Top Hardware Bezel */}
        <div className="h-6 flex items-center justify-center gap-2.5 mb-1.5 px-3">
          <span className="w-2 h-2 rounded-full bg-[#090d14] border border-white/15 shrink-0" aria-hidden="true" />
          <span className="w-10 h-1 rounded-full bg-white/15 shrink-0" aria-hidden="true" />
          <span className="text-[11px] text-slate-400 tracking-wide truncate">
            Open Beta · Bring Your Own Hardware · Zero Login
          </span>
          {!isOnline && (
            <span className="flex items-center gap-1 text-[11px] text-amber-300 font-medium whitespace-nowrap shrink-0">
              <WifiOff className="w-3 h-3" />
              <span>Offline Mode</span>
            </span>
          )}
        </div>

        {/* Tablet Inner Screen */}
        <div className="w-full min-h-[680px] lg:h-[74vh] lg:min-h-[560px] lg:max-h-[840px] rounded-[16px] sm:rounded-[18px] bg-[#0a0f17] border border-white/10 flex flex-col overflow-hidden">
          {/* App Header Inside Tablet */}
          <header className="min-h-14 bg-[#111722] border-b border-white/10 px-3 sm:px-4 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center font-display font-bold text-xs text-cyan-300 shrink-0">
                Y3D
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-sm sm:text-base font-semibold text-white truncate">
                  Yantra-Scan3D IDE
                </h1>
                <p className="text-[11px] text-slate-400 truncate hidden md:block">
                  Vasuki-Indicus Core · Sketch-to-STL Parametric Workbench
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Segmented Synthesis Engine Toggle */}
              <div
                className="flex items-center p-0.5 rounded-lg bg-[#090d14] border border-white/10"
                role="group"
                aria-label="Synthesis engine mode"
              >
                <button
                  type="button"
                  onClick={() => {
                    setEngineMode("local");
                    setErrorMessage(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    engineMode === "local"
                      ? "bg-[#192231] text-cyan-300"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Local Engine
                </button>
                <button
                  type="button"
                  disabled={!isOnline}
                  title={!isOnline ? "Gemini Vision requires internet connectivity" : undefined}
                  onClick={() => {
                    if (!isOnline) return;
                    setEngineMode("gemini");
                    setErrorMessage(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                    engineMode === "gemini"
                      ? "bg-[#192231] text-cyan-300"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Gemini Vision
                </button>
              </div>

              <a
                href="https://www.udemy.com/topic/engineering-drawing/"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#161e2b] hover:bg-[#1c2636] px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-cyan-300" />
                <span>Learn Drawing</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>

              <a
                href="https://www.fiverr.com/amitnishanka93"
                target="_blank"
                rel="noopener noreferrer"
                title="Hire PRIME-ARCHITECT (@amitnishanka93) on Fiverr for custom Sketch-to-3D CAD & STL conversions"
                className="hidden md:flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-emerald-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Briefcase className="w-3.5 h-3.5 text-emerald-400" />
                <span>PRIME-ARCHITECT</span>
                <ExternalLink className="w-3 h-3 text-emerald-300" />
              </a>

              <PWAInstallButton />

              <button
                type="button"
                onClick={() => setProModalOpen(true)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 min-h-[36px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isProUnlocked
                    ? "border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                    : "border-white/12 bg-[#161e2b] hover:bg-[#1c2636] text-slate-200"
                }`}
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                <span>{isProUnlocked ? "Pro Active" : "Pro License"}</span>
              </button>

              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#161e2b] hover:bg-[#1c2636] px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5 text-slate-300" />
                <span>
                  Feedback{feedbackEntries.length > 0 ? ` (${feedbackEntries.length})` : ""}
                </span>
              </button>

              {isProUnlocked && (
                <button
                  type="button"
                  onClick={handleExportSTEP}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 px-2.5 py-1.5 min-h-[36px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>Download .STEP</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setExportPackOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1.5 min-h-[36px] text-xs font-semibold text-amber-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Package className="w-3.5 h-3.5 text-amber-300" />
                <span>CAD Pack</span>
              </button>

              <button
                type="button"
                onClick={() => viewportRef.current?.exportSTL(true)}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 px-3 py-1.5 min-h-[36px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .STL</span>
              </button>
            </div>
          </header>

          {/* Split CAD Workspace (50/50 on desktop & landscape tablets, stacked on mobile) */}
          <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0 overflow-y-auto lg:overflow-hidden">
            {/* Left Pane: Scanner-Mouse Drop Zone + Parametric Code Editor */}
            <section className="flex flex-col min-h-[340px] lg:min-h-0 border-b lg:border-b-0 lg:border-r border-white/10">
              <SketchDropZone
                activeType={specs.type}
                sketch={sketch}
                engineMode={engineMode}
                donateResearch={donateResearch}
                onToggleDonateResearch={setDonateResearch}
                onSelectPreset={handleSelectPreset}
                onImageFile={handleImageFile}
              />
              <ParametricEditor
                specs={specs}
                codeText={codeText}
                syntaxError={syntaxError}
                showQuickSliders={showQuickSliders}
                onToggleQuickSliders={() => setShowQuickSliders((v) => !v)}
                onCodeChange={handleCodeChange}
                onRunCode={handleRunCode}
                onQuickSpecsChange={handleQuickSpecsChange}
              />
            </section>

            {/* Right Pane: Interactive 3D CAD Viewport & Popcorn Mode Dispatch */}
            <section className="flex flex-col min-h-[360px] lg:min-h-0">
              <CadViewport
                ref={viewportRef}
                specs={specs}
                telemetry={telemetry}
                onTelemetryChange={setTelemetry}
                onComponentsChange={setComponents}
                onAfterPrintDispatch={() =>
                  setStatusMessage("STL exported. Log your slicer or print test in Feedback.")
                }
                onOpenTransferGuide={() => setTransferOpen(true)}
                onOpenExportPack={() => setExportPackOpen(true)}
              />
            </section>
          </main>
        </div>

        {/* Tablet Bottom Home Indicator */}
        <div className="h-3.5 flex items-center justify-center mt-1.5">
          <div className="w-28 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
      </div>

      {/* Docked Engineering Prompt Bar Beneath the Tablet Box */}
      <PromptBar
        prompt={prompt}
        engineMode={engineMode}
        isSynthesizing={isSynthesizing}
        statusMessage={statusMessage}
        errorMessage={errorMessage}
        onPromptChange={setPrompt}
        onSubmit={(overridePrompt) => {
          const textToRun = overridePrompt ?? prompt;
          void synthesizeWithSpecs(textToRun, sketch.dataUrl, engineMode, specs);
        }}
      />

      {/* PRIME-ARCHITECT Fiverr Studio & Investor Executive Summary Strip */}
      <div className="w-full max-w-6xl mt-2.5 rounded-2xl border border-white/10 bg-[#101620] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center font-display font-bold text-[11px] text-emerald-300 shrink-0">
            P
          </div>
          <p className="text-slate-300 truncate">
            <strong className="text-white">PRIME-ARCHITECT</strong>{" "}
            <span className="text-emerald-400 font-mono">(@amitnishanka93)</span> · Custom
            Sketch-to-3D CAD &amp; .STL/.STEP Service{" "}
            <span className="text-slate-400 hidden lg:inline">
              · EN/HI Text Messages (Mon–Fri, 11 AM–6 PM IST)
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/investor-one-pager.html"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#161e2b] hover:bg-[#1c2636] px-3 py-1.5 text-[11px] font-medium text-slate-200 transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-cyan-300" />
            <span>Investor One-Pager</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </a>

          <a
            href="https://www.fiverr.com/amitnishanka93"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Order Custom CAD on Fiverr</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Engineering Beta Feedback & Print Report Modal */}
      <FeedbackModal
        isOpen={feedbackOpen}
        partType={specs.type}
        engineMode={engineMode}
        telemetry={telemetry}
        entries={feedbackEntries}
        onClose={() => setFeedbackOpen(false)}
        onSubmitEntry={handleAddFeedback}
        onClearEntries={handleClearFeedback}
      />

      {/* Pro Core License & .STEP Unlock Modal */}
      <ProLicenseModal
        isOpen={proModalOpen}
        isProUnlocked={isProUnlocked}
        licenseKey={proKey}
        onClose={() => setProModalOpen(false)}
        onActivate={handleActivatePro}
        onDeactivate={handleDeactivatePro}
      />

      {/* Phone-to-Cafe / Fab-Lab .STL Transfer Guide */}
      <TransferGuideModal
        isOpen={transferOpen}
        onClose={() => setTransferOpen(false)}
      />

      {/* Multi-Body CAD & 3D Print Export Package (.STL, .STEP, .scad, .cad.js) */}
      <ExportPackageModal
        isOpen={exportPackOpen}
        specs={specs}
        telemetry={telemetry}
        components={components}
        onClose={() => setExportPackOpen(false)}
        onExportAssemblySTL={() => {
          viewportRef.current?.exportSTL(true);
          setStatusMessage("Exported complete assembled .STL file.");
        }}
        onExportComponentSTL={(componentId) => {
          viewportRef.current?.exportComponentSTL(componentId);
          setStatusMessage(`Exported ${componentId}.stl.`);
        }}
        onExportAllComponentSTLs={() => {
          viewportRef.current?.exportAllComponentSTLs();
          setStatusMessage(`Exporting ${components.length} color-separated .STL files.`);
        }}
        onExportAssemblySTEP={handleExportSTEP}
        onExportComponentSTEP={(componentId) => {
          viewportRef.current?.exportComponentSTEP(componentId);
          setStatusMessage(`Exported ${componentId}.step.`);
        }}
        onExportFreeCAD={() => {
          downloadFreeCadMacro(specs);
          setStatusMessage(`Exported FreeCAD parametric macro (yantra_scan3d_${specs.type}.FCMacro).`);
        }}
        onExportCadQuery={() => {
          downloadCadQuerySource(specs);
          setStatusMessage(`Exported CadQuery / TextoCAD source (yantra_scan3d_${specs.type}_cadquery.py).`);
        }}
        onExportSCAD={() => {
          downloadOpenScadSource(specs);
          setStatusMessage(`Exported native OpenSCAD source (yantra_scan3d_${specs.type}.scad).`);
        }}
        onExportCadJs={handleExportCadJs}
      />
    </div>
  );
}
