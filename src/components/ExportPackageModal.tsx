import React, { useState } from "react";
import { Check, Copy, Download, ExternalLink, FileCode2, Layers, Package, X } from "lucide-react";
import { CADComponentInfo, CADSpecs, PrintTelemetry } from "../types/cad";
import { buildCadQuerySource } from "../utils/cadqueryExporter";

interface ExportPackageModalProps {
  isOpen: boolean;
  specs: CADSpecs;
  telemetry: PrintTelemetry;
  components: CADComponentInfo[];
  onClose: () => void;
  onExportAssemblySTL: () => void;
  onExportComponentSTL: (componentId: string) => void;
  onExportAllComponentSTLs: () => void;
  onExportAssemblySTEP: () => void;
  onExportComponentSTEP: (componentId: string) => void;
  onExportFreeCAD: () => void;
  onExportCadQuery: () => void;
  onExportSCAD: () => void;
  onExportCadJs: () => void;
}

export function ExportPackageModal({
  isOpen,
  specs,
  telemetry,
  components,
  onClose,
  onExportAssemblySTL,
  onExportComponentSTL,
  onExportAllComponentSTLs,
  onExportAssemblySTEP,
  onExportComponentSTEP,
  onExportFreeCAD,
  onExportCadQuery,
  onExportSCAD,
  onExportCadJs,
}: ExportPackageModalProps) {
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [copiedCadQuery, setCopiedCadQuery] = useState(false);

  if (!isOpen) return null;

  const mcpCommand = "claude mcp add --transport http textocad https://textocad.com/api/mcp";
  const handleCopyMcp = () => {
    void navigator.clipboard?.writeText(mcpCommand);
    setCopiedMcp(true);
    window.setTimeout(() => setCopiedMcp(false), 1800);
  };

  const handleCopyCadQuery = () => {
    void navigator.clipboard?.writeText(buildCadQuerySource(specs));
    setCopiedCadQuery(true);
    window.setTimeout(() => setCopiedCadQuery(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-pack-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#101620] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Package className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 id="export-pack-title" className="font-display text-base font-semibold text-white truncate">
                CAD &amp; 3D Print Export Pack — {telemetry.partName}
              </h2>
              <p className="text-xs text-slate-400 font-mono truncate">
                {telemetry.boundingMm.x}×{telemetry.boundingMm.z}×{telemetry.boundingMm.y} mm · {specs.material}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export pack modal"
            className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Complete Assembly & Editable CAD Sources */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-200">
                Complete Assembly &amp; Native CAD Sources
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="https://textocad.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:text-violet-200 underline underline-offset-4"
                >
                  <span>Open TextoCAD</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href="https://www.freecad.org/download/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-sky-200 underline underline-offset-4"
                >
                  <span>Download FreeCAD</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportAssemblySTL}
                className="flex items-center justify-between gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 px-3.5 py-2.5 text-xs font-semibold text-cyan-200 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-cyan-300" />
                  <span>Complete Assembly .STL</span>
                </span>
                <span className="font-mono text-[10px] text-cyan-300">Binary Mesh</span>
              </button>

              <button
                type="button"
                onClick={onExportAssemblySTEP}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-3.5 py-2.5 text-xs font-semibold text-amber-200 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-300" />
                  <span>Complete Assembly .STEP</span>
                </span>
                <span className="font-mono text-[10px] text-amber-300">AP214 Multi-Body</span>
              </button>

              <button
                type="button"
                onClick={onExportFreeCAD}
                className="flex items-center justify-between gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 px-3.5 py-2.5 text-xs font-semibold text-sky-200 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-sky-300" />
                  <span>Native FreeCAD (.FCMacro)</span>
                </span>
                <span className="font-mono text-[10px] text-sky-300">B-Rep Python</span>
              </button>

              <button
                type="button"
                onClick={onExportCadQuery}
                className="flex items-center justify-between gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 hover:bg-violet-500/25 px-3.5 py-2.5 text-xs font-semibold text-violet-200 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-violet-300" />
                  <span>CadQuery / TextoCAD (.py)</span>
                </span>
                <span className="font-mono text-[10px] text-violet-300">B-Rep Assembly</span>
              </button>

              <button
                type="button"
                onClick={onExportSCAD}
                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 hover:bg-emerald-500/25 px-3.5 py-2.5 text-xs font-semibold text-emerald-200 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-emerald-300" />
                  <span>Native OpenSCAD (.scad)</span>
                </span>
                <span className="font-mono text-[10px] text-emerald-300">Parametric Solid</span>
              </button>

              <button
                type="button"
                onClick={onExportCadJs}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#161e2b] hover:bg-[#1e293b] px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-slate-300" />
                  <span>IDE Script (.cad.js)</span>
                </span>
                <span className="font-mono text-[10px] text-slate-400">Workbench Source</span>
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0b1017] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <div className="min-w-0">
                <span>FreeCAD: open </span>
                <span className="font-mono text-slate-200">.STEP</span>
                <span> / </span>
                <span className="font-mono text-slate-200">.FCMacro</span>
                <span> · TextoCAD MCP: </span>
                <code className="font-mono text-violet-300 break-all">{mcpCommand}</code>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyCadQuery}
                  className="flex items-center gap-1 rounded-lg border border-violet-500/35 bg-violet-500/15 hover:bg-violet-500/25 px-2.5 py-1 text-[11px] font-medium text-violet-200 transition-colors shrink-0"
                >
                  {copiedCadQuery ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-violet-300" />}
                  <span>{copiedCadQuery ? "Copied .py" : "Copy CadQuery"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyMcp}
                  className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#161e2b] hover:bg-[#1e293b] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors shrink-0"
                >
                  {copiedMcp ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-300" />}
                  <span>{copiedMcp ? "Copied" : "Copy MCP"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Individual Color-Separated Components */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-200">
                  Individual Solid Components ({components.length}) — Non-AMS Color Separation
                </div>
                <p className="text-[11px] text-slate-400">
                  Export each solid body separately by filament color for Bambu Lab A1 slicing.
                </p>
              </div>
              <button
                type="button"
                onClick={onExportAllComponentSTLs}
                className="flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-[11px] px-3 py-1.5 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download All Component .STLs</span>
              </button>
            </div>

            <div className="space-y-2">
              {components.map((comp) => (
                <div
                  key={comp.id}
                  className="rounded-xl border border-white/10 bg-[#0b1017] px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-sm border border-white/25 shrink-0"
                      style={{ backgroundColor: comp.colorHex }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">
                        {comp.name}{" "}
                        <span className="text-[11px] font-normal text-slate-400">
                          · {comp.colorTag}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{comp.printNote}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportComponentSTL(comp.id)}
                      className="rounded-lg border border-cyan-500/35 bg-cyan-500/15 hover:bg-cyan-500/25 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 transition-colors whitespace-nowrap"
                    >
                      .STL
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportComponentSTEP(comp.id)}
                      className="rounded-lg border border-amber-500/35 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 transition-colors whitespace-nowrap"
                    >
                      .STEP
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
