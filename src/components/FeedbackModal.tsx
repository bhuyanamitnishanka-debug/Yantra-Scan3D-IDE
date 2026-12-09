import React, { useEffect, useState } from "react";
import { X, Download, Check, Copy, Trash2 } from "lucide-react";
import { EngineMode, FeedbackEntry, PartType, PrintTelemetry } from "../types/cad";

interface FeedbackModalProps {
  isOpen: boolean;
  partType: PartType;
  engineMode: EngineMode;
  telemetry: PrintTelemetry;
  entries: FeedbackEntry[];
  onClose: () => void;
  onSubmitEntry: (entry: Omit<FeedbackEntry, "id" | "createdAt">) => void;
  onClearEntries: () => void;
}

const PRINTER_OPTIONS = [
  "Bambu Lab X1 / P1S / A1",
  "Prusa MK4 / MINI",
  "Creality Ender 3 / K1",
  "Anycubic Kobra",
  "Voron / Custom Klipper",
  "Other Desktop FDM",
];

const FILAMENT_OPTIONS = ["PLA+", "PETG", "Carbon-Nylon PA12", "ABS / ASA", "TPU", "Resin"];

const HARDWARE_OPTIONS = [
  "Smartphone Camera",
  "Tablet + Scanner-Mouse",
  "Desktop Browser",
  "Phone -> Cyber Cafe / Lab PC",
];

const ENGINE_OPTIONS = ["Local Engine (Offline)", "Gemini Vision (Server Proxy)"];

export function FeedbackModal({
  isOpen,
  partType,
  engineMode,
  telemetry,
  entries,
  onClose,
  onSubmitEntry,
  onClearEntries,
}: FeedbackModalProps) {
  const [printerBrand, setPrinterBrand] = useState(PRINTER_OPTIONS[0]);
  const [filamentType, setFilamentType] = useState(FILAMENT_OPTIONS[0]);
  const [hardwareSetup, setHardwareSetup] = useState(HARDWARE_OPTIONS[0]);
  const [engineUsed, setEngineUsed] = useState(
    engineMode === "gemini" ? ENGINE_OPTIONS[1] : ENGINE_OPTIONS[0]
  );
  const [outcome, setOutcome] = useState<FeedbackEntry["outcome"]>("success");
  const [notes, setNotes] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setEngineUsed(engineMode === "gemini" ? ENGINE_OPTIONS[1] : ENGINE_OPTIONS[0]);
  }, [engineMode]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitEntry({
      partType,
      partName: telemetry.partName,
      specsSummary: telemetry.specSummary,
      printerBrand,
      filamentType,
      hardwareSetup,
      engineUsed,
      outcome,
      notes: notes.trim() || "Printed directly from exported STL.",
    });
    setNotes("");
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(entries, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "yantra_scan3d_print_reports.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyMarkdown = async () => {
    const markdown = [
      `### Yantra-Scan3D Beta Print Report`,
      `- **Assembly**: ${telemetry.partName} (${telemetry.specSummary})`,
      `- **Dimensions**: ${telemetry.boundingMm.x}x${telemetry.boundingMm.z}x${telemetry.boundingMm.y} mm · ${telemetry.weightGrams} g`,
      `- **Hardware Setup**: ${hardwareSetup}`,
      `- **AI Engine**: ${engineUsed}`,
      `- **Printer**: ${printerBrand}`,
      `- **Filament**: ${filamentType}`,
      `- **Outcome**: ${outcome}`,
      `- **Notes**: ${notes.trim() || "Tested STL export in slicer / printer."}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#101620] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 id="feedback-modal-title" className="font-display text-base font-semibold text-white">
              Engineering Beta Print Report
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Log your slicer or 3D print test results for {telemetry.partName}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback modal"
            className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div className="rounded-xl border border-white/10 bg-[#0b1017] px-3.5 py-2.5 text-xs">
            <div className="font-medium text-white">{telemetry.partName}</div>
            <div className="font-mono text-[11px] text-cyan-300 mt-0.5 tabular-nums">
              {telemetry.specSummary} · {telemetry.weightGrams} g
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                <span>Hardware Setup</span>
                <select
                  value={hardwareSetup}
                  onChange={(e) => setHardwareSetup(e.target.value)}
                  className="rounded-lg bg-[#0b1017] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  {HARDWARE_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                <span>AI Engine</span>
                <select
                  value={engineUsed}
                  onChange={(e) => setEngineUsed(e.target.value)}
                  className="rounded-lg bg-[#0b1017] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  {ENGINE_OPTIONS.map((eng) => (
                    <option key={eng} value={eng}>
                      {eng}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                <span>3D Printer Model</span>
                <select
                  value={printerBrand}
                  onChange={(e) => setPrinterBrand(e.target.value)}
                  className="rounded-lg bg-[#0b1017] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  {PRINTER_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                <span>Filament / Resin</span>
                <select
                  value={filamentType}
                  onChange={(e) => setFilamentType(e.target.value)}
                  className="rounded-lg bg-[#0b1017] border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  {FILAMENT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-slate-300 block">Print or Slicer Outcome</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["success", "Clean Print"],
                    ["partial", "Needs Tolerance Tweaks"],
                    ["failed", "Mesh / Print Issue"],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setOutcome(val)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      outcome === val
                        ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                        : "border-white/10 bg-[#0b1017] text-slate-300 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5 text-xs text-slate-300">
              <span>Dimensional & Tolerance Feedback</span>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share bolt clearance fit, joint stiffness, layer height, or feature requests..."
                className="rounded-lg bg-[#0b1017] border border-white/15 p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 resize-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 transition-colors whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied Report" : "Copy Markdown Report"}</span>
              </button>

              <button
                type="submit"
                className="rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs px-4 py-2 transition-colors whitespace-nowrap"
              >
                Save Print Log Locally
              </button>
            </div>
          </form>

          {entries.length > 0 && (
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-200">
                  Saved Local Print Reports ({entries.length})
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearEntries}
                    className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-red-300 whitespace-nowrap"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {entries.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-white/10 bg-[#0b1017] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-white">
                        {item.partName} · {item.printerBrand}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          item.outcome === "success"
                            ? "text-emerald-400"
                            : item.outcome === "partial"
                              ? "text-amber-300"
                              : "text-red-400"
                        }`}
                      >
                        {item.outcome === "success"
                          ? "Clean Print"
                          : item.outcome === "partial"
                            ? "Needs Tweaks"
                            : "Issue"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {item.filamentType}
                      {item.hardwareSetup ? ` · ${item.hardwareSetup}` : ""} · {item.notes}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
