import React from "react";
import { Play, SlidersHorizontal, Code2 } from "lucide-react";
import { CADSpecs } from "../types/cad";
import { getEditorFileName } from "../utils/cadParser";

interface ParametricEditorProps {
  specs: CADSpecs;
  codeText: string;
  syntaxError: string | null;
  showQuickSliders: boolean;
  onToggleQuickSliders: () => void;
  onCodeChange: (nextCode: string) => void;
  onRunCode: () => void;
  onQuickSpecsChange: (nextSpecs: CADSpecs) => void;
}

export function ParametricEditor({
  specs,
  codeText,
  syntaxError,
  showQuickSliders,
  onToggleQuickSliders,
  onCodeChange,
  onRunCode,
  onQuickSpecsChange,
}: ParametricEditorProps) {
  const fileName = getEditorFileName(specs.type);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#080c12]">
      {/* Editor Toolbar */}
      <div className="h-9 px-3 border-b border-white/10 bg-[#111722] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Code2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="font-mono text-xs text-slate-200 truncate">{fileName}</span>
          <span className="hidden sm:inline text-[11px] text-slate-500">·</span>
          <span className="hidden sm:inline text-[11px] text-emerald-400 whitespace-nowrap">
            Live Parametric Sync
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleQuickSliders}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showQuickSliders
                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/35"
                : "text-slate-300 hover:text-white border border-white/10"
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Quick Tune</span>
          </button>

          <button
            type="button"
            onClick={onRunCode}
            className="flex items-center gap-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3 h-3" />
            <span>Run Code</span>
          </button>
        </div>
      </div>

      {/* Optional Quick Tune Parameter Strip */}
      {showQuickSliders && (
        <div className="px-3 py-2.5 border-b border-white/10 bg-[#0d131c] grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
          {specs.type === "barrel" && (
            <>
              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Length</span>
                  <span className="font-mono text-amber-300">{specs.length}mm</span>
                </span>
                <input
                  type="range"
                  min={44}
                  max={68}
                  value={specs.length}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, length: Number(e.target.value) })
                  }
                  className="accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Width</span>
                  <span className="font-mono text-amber-300">{specs.width}mm</span>
                </span>
                <input
                  type="range"
                  min={24}
                  max={42}
                  value={specs.width}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, width: Number(e.target.value) })
                  }
                  className="accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Height</span>
                  <span className="font-mono text-amber-300">{specs.height}mm</span>
                </span>
                <input
                  type="range"
                  min={20}
                  max={36}
                  value={specs.height}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, height: Number(e.target.value) })
                  }
                  className="accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Snap Fit</span>
                  <span className="font-mono text-cyan-300">{specs.snapClearance.toFixed(2)}mm</span>
                </span>
                <input
                  type="range"
                  min={10}
                  max={35}
                  value={Math.round(specs.snapClearance * 100)}
                  onChange={(e) =>
                    onQuickSpecsChange({
                      ...specs,
                      snapClearance: Number(e.target.value) / 100,
                    })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Ladder Bars</span>
                  <span className="font-mono text-cyan-300">{specs.rungCount}</span>
                </span>
                <input
                  type="range"
                  min={2}
                  max={4}
                  value={specs.rungCount}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, rungCount: Number(e.target.value) })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Keyhole Ø</span>
                  <span className="font-mono text-cyan-300">{specs.keyholeDiameter.toFixed(1)}mm</span>
                </span>
                <input
                  type="range"
                  min={30}
                  max={60}
                  value={Math.round(specs.keyholeDiameter * 10)}
                  onChange={(e) =>
                    onQuickSpecsChange({
                      ...specs,
                      keyholeDiameter: Number(e.target.value) / 10,
                    })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>
            </>
          )}

          {specs.type === "robot" && (
            <>
              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Arm Angle</span>
                  <span className="font-mono text-cyan-300">{Math.round(specs.armAngle)}°</span>
                </span>
                <input
                  type="range"
                  min={-20}
                  max={135}
                  value={specs.armAngle}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, armAngle: Number(e.target.value) })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Head Scale</span>
                  <span className="font-mono text-cyan-300">{specs.headScale.toFixed(2)}x</span>
                </span>
                <input
                  type="range"
                  min={70}
                  max={150}
                  value={Math.round(specs.headScale * 100)}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, headScale: Number(e.target.value) / 100 })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Antenna</span>
                  <span className="font-mono text-cyan-300">{Math.round(specs.antennaHeight)}mm</span>
                </span>
                <input
                  type="range"
                  min={6}
                  max={24}
                  value={specs.antennaHeight}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, antennaHeight: Number(e.target.value) })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>
            </>
          )}

          {specs.type === "flange" && (
            <>
              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Outer Radius</span>
                  <span className="font-mono text-cyan-300">{Math.round(specs.outerRadius)}mm</span>
                </span>
                <input
                  type="range"
                  min={30}
                  max={78}
                  value={specs.outerRadius}
                  onChange={(e) => {
                    const nextOut = Number(e.target.value);
                    onQuickSpecsChange({
                      ...specs,
                      outerRadius: nextOut,
                      innerBore: Math.min(specs.innerBore, nextOut - 8),
                    });
                  }}
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Thickness</span>
                  <span className="font-mono text-cyan-300">{Math.round(specs.thickness)}mm</span>
                </span>
                <input
                  type="range"
                  min={6}
                  max={32}
                  value={specs.thickness}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, thickness: Number(e.target.value) })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Bolt Holes</span>
                  <span className="font-mono text-cyan-300">{specs.boltHoles}</span>
                </span>
                <input
                  type="range"
                  min={3}
                  max={16}
                  value={specs.boltHoles}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, boltHoles: Number(e.target.value) })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>
            </>
          )}

          {specs.type === "bracket" && (
            <>
              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Width</span>
                  <span className="font-mono text-cyan-300">{Math.round(specs.width)}mm</span>
                </span>
                <input
                  type="range"
                  min={40}
                  max={95}
                  value={specs.width}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, width: Number(e.target.value) })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Wall Thickness</span>
                  <span className="font-mono text-cyan-300">{Math.round(specs.thickness)}mm</span>
                </span>
                <input
                  type="range"
                  min={6}
                  max={20}
                  value={specs.thickness}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, thickness: Number(e.target.value) })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                <span className="flex justify-between tabular-nums">
                  <span>Height</span>
                  <span className="font-mono text-cyan-300">{Math.round(specs.height)}mm</span>
                </span>
                <input
                  type="range"
                  min={32}
                  max={75}
                  value={specs.height}
                  onChange={(e) =>
                    onQuickSpecsChange({ ...specs, height: Number(e.target.value) })
                  }
                  className="accent-cyan-400 cursor-pointer"
                />
              </label>
            </>
          )}
        </div>
      )}

      {/* Monospace Parametric Code Textarea */}
      <textarea
        value={codeText}
        onChange={(e) => onCodeChange(e.target.value)}
        spellCheck={false}
        aria-label="Parametric CAD code editor"
        className="flex-1 w-full min-h-0 bg-[#080c12] text-cyan-100 font-mono text-xs p-3.5 focus:outline-none resize-none leading-relaxed"
      />

      {syntaxError && (
        <div className="px-3 py-1.5 bg-red-950/70 border-t border-red-500/30 text-[11px] text-red-300 font-mono">
          {syntaxError}
        </div>
      )}
    </div>
  );
}
