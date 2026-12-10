import React, { useRef, useState } from "react";
import { Lock, Camera, Cpu, CircleDot, CornerDownRight } from "lucide-react";
import { EngineMode, PartType, SketchInputState } from "../types/cad";

interface SketchDropZoneProps {
  activeType: PartType;
  sketch: SketchInputState;
  engineMode: EngineMode;
  donateResearch: boolean;
  onToggleDonateResearch: (next: boolean) => void;
  onSelectPreset: (type: PartType) => void;
  onImageFile: (file: File, source: "upload" | "paste") => void;
}

function PresetBlueprintGlyph({ type }: { type: PartType }) {
  if (type === "barrel") {
    return (
      <svg viewBox="0 0 40 40" className="w-8 h-8 text-amber-400" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M8 29h24v4H8z" />
        <path d="M11 29v-5a9 9 0 0 1 18 0v5" />
        <path d="M12.5 18a9 9 0 0 1 15 0" stroke="#94a3b8" strokeWidth="2.2" />
        <path d="M30 29V11M34 29V11M30 16h4M30 22h4" />
        <circle cx="6" cy="31" r="1.5" />
      </svg>
    );
  }
  if (type === "flange") {
    return (
      <svg viewBox="0 0 40 40" className="w-8 h-8 text-cyan-400" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="20" cy="20" r="14" />
        <circle cx="20" cy="20" r="5" />
        <circle cx="20" cy="9.5" r="1.5" fill="currentColor" />
        <circle cx="20" cy="30.5" r="1.5" fill="currentColor" />
        <circle cx="9.5" cy="20" r="1.5" fill="currentColor" />
        <circle cx="30.5" cy="20" r="1.5" fill="currentColor" />
      </svg>
    );
  }
  if (type === "bracket") {
    return (
      <svg viewBox="0 0 40 40" className="w-8 h-8 text-slate-300" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M10 8v22h22v-5H15V8h-5Z" />
        <path d="M15 25l9-9" strokeDasharray="2 2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" className="w-8 h-8 text-cyan-400" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="12" y="8" width="16" height="10" rx="2" />
      <line x1="20" y1="8" x2="20" y2="4" />
      <rect x="10" y="20" width="20" height="12" rx="2" />
      <line x1="15" y1="13" x2="25" y2="13" strokeWidth="2" />
    </svg>
  );
}

export function SketchDropZone({
  activeType,
  sketch,
  engineMode,
  donateResearch,
  onToggleDonateResearch,
  onSelectPreset,
  onImageFile,
}: SketchDropZoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = () => {
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      onImageFile(file, "upload");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImageFile(file, "upload");
      e.target.value = "";
    }
  };

  return (
    <div className="p-3 border-b border-white/10 bg-[#10161f] shrink-0">
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed p-2.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
          dragActive
            ? "border-cyan-400 bg-cyan-500/10"
            : "border-white/15 bg-[#0b1017] hover:border-cyan-400/60"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-[#141c27] border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
              {sketch.dataUrl ? (
                <img
                  src={sketch.dataUrl}
                  alt={sketch.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <PresetBlueprintGlyph type={activeType} />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white truncate">
                <Camera className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="truncate">Tap to Snap Sketch, Drop Image, or Paste (Ctrl+V)</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {sketch.label} ·{" "}
                <span className={engineMode === "local" ? "text-emerald-400" : "text-cyan-300"}>
                  <Lock className="inline w-3 h-3 mr-0.5 -mt-0.5" />
                  {engineMode === "local"
                    ? "100% Client-Side Privacy"
                    : "Gemini Vision Sketch Analysis"}
                </span>
              </div>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onSelectPreset("barrel")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeType === "barrel"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                  : "bg-[#151d28] text-slate-300 hover:text-white border border-white/10"
              }`}
            >
              <span>Pilates Barrel</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectPreset("robot")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeType === "robot"
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                  : "bg-[#151d28] text-slate-300 hover:text-white border border-white/10"
              }`}
            >
              <Cpu className="w-3 h-3" />
              <span>Toy Robot</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectPreset("flange")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeType === "flange"
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                  : "bg-[#151d28] text-slate-300 hover:text-white border border-white/10"
              }`}
            >
              <CircleDot className="w-3 h-3" />
              <span>Pipe Flange</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectPreset("bracket")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeType === "bracket"
                  ? "bg-slate-500/25 text-white border border-slate-400/40"
                  : "bg-[#151d28] text-slate-300 hover:text-white border border-white/10"
              }`}
            >
              <CornerDownRight className="w-3 h-3" />
              <span>Bracket</span>
            </button>
          </div>
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]"
        >
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={donateResearch}
              onChange={(e) => onToggleDonateResearch(e.target.checked)}
              className="accent-cyan-400 rounded cursor-pointer"
            />
            <span>Opt-in: Save anonymized sketch + CAD specs for Vasuki-Indicus training</span>
          </label>
          <span className={donateResearch ? "text-cyan-300 font-medium" : "text-slate-400"}>
            {donateResearch ? "Opt-In Queued Locally" : "Private · Local Only"}
          </span>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}
