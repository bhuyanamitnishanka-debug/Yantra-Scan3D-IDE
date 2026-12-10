import React from "react";
import { Search, Sparkles, Loader2 } from "lucide-react";
import { EngineMode } from "../types/cad";

interface PromptBarProps {
  prompt: string;
  engineMode: EngineMode;
  isSynthesizing: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onPromptChange: (value: string) => void;
  onSubmit: (overridePrompt?: string) => void;
}

const QUICK_PROMPTS = [
  "Pilates barrel keychain 52x30x25mm with 3 rungs",
  "Gold robot, raise arms 75 degrees, big head",
  "Pipe flange 18mm thick with 8 bolt holes",
];

export function PromptBar({
  prompt,
  engineMode,
  isSynthesizing,
  statusMessage,
  errorMessage,
  onPromptChange,
  onSubmit,
}: PromptBarProps) {
  return (
    <div className="w-full max-w-6xl mt-3.5 space-y-2">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="bg-[#121822] border border-white/12 focus-within:border-cyan-400/70 rounded-2xl p-2 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2 transition-colors"
      >
        <div className="flex items-center gap-2.5 flex-1 px-2.5">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            type="text"
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="Describe engineering changes (e.g. 'Pilates barrel 52x30x25mm, 4 rungs' or '16mm flange 8 holes')..."
            aria-label="Engineering CAD prompt"
            className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none py-1.5"
          />
        </div>

        <button
          type="submit"
          disabled={isSynthesizing}
          className="flex items-center justify-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-cyan-300"
        >
          {isSynthesizing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{isSynthesizing ? "Synthesizing..." : "Synthesize CAD"}</span>
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400">Try prompt:</span>
          {QUICK_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                onPromptChange(sample);
                onSubmit(sample);
              }}
              className="text-slate-300 hover:text-cyan-300 underline decoration-white/15 underline-offset-4 transition-colors whitespace-nowrap"
            >
              {sample}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-slate-400">
          <a
            href="https://www.udemy.com/topic/engineering-drawing/"
            target="_blank"
            rel="noopener noreferrer"
            className="sm:hidden text-cyan-300 hover:text-cyan-200 underline underline-offset-4 whitespace-nowrap"
          >
            Learn Drawing ↗
          </a>
          {errorMessage ? (
            <span className="text-red-400">{errorMessage}</span>
          ) : statusMessage ? (
            <span className="text-cyan-300">{statusMessage}</span>
          ) : engineMode === "local" ? (
            <span>Local Browser Execution · Zero Data Upload</span>
          ) : (
            <span>Gemini Vision Active · Server-Side Multimodal Extraction</span>
          )}
        </div>
      </div>
    </div>
  );
}
