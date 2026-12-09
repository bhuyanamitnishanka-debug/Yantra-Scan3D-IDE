import React, { useEffect, useState } from "react";
import { Check, KeyRound, ShieldCheck, X } from "lucide-react";

interface ProLicenseModalProps {
  isOpen: boolean;
  isProUnlocked: boolean;
  licenseKey: string;
  onClose: () => void;
  onActivate: (key: string) => void;
  onDeactivate: () => void;
}

export function isValidProKey(rawKey: string): boolean {
  const normalized = rawKey.trim().toUpperCase();
  return (
    (normalized.startsWith("VASUKI-PRO-") || normalized.startsWith("YANTRA-PRO-")) &&
    normalized.length >= 15
  );
}

export function ProLicenseModal({
  isOpen,
  isProUnlocked,
  licenseKey,
  onClose,
  onActivate,
  onDeactivate,
}: ProLicenseModalProps) {
  const [inputKey, setInputKey] = useState(licenseKey);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setInputKey(licenseKey);
      setError(null);
    }
  }, [isOpen, licenseKey]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputKey.trim().toUpperCase();
    if (!isValidProKey(cleaned)) {
      setError("Enter a valid Pro key starting with VASUKI-PRO- or YANTRA-PRO- (e.g. VASUKI-PRO-2026).");
      return;
    }
    setError(null);
    onActivate(cleaned);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-license-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#101620] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-amber-400" />
            <h2 id="pro-license-title" className="font-display text-base font-semibold text-white">
              Yantra-Scan3D Pro Core
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro license modal"
            className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-white/10 bg-[#0b1017] p-3.5 text-xs text-slate-300 space-y-2">
            <div className="font-semibold text-white">Open-Core Promise</div>
            <p className="text-slate-400 leading-relaxed">
              Sketch capture, Local Engine, Gemini Vision synthesis, and universal .STL export remain
              100% free in Open Beta. Pro unlocks commercial print-shop workflows:
            </p>
            <ul className="space-y-1 text-slate-300">
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Solid ISO-10303-21 .STEP CAD export for Fusion 360 &amp; SolidWorks</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Commercial fab-lab &amp; batch production clearance</span>
              </li>
            </ul>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="flex flex-col gap-1.5 text-xs text-slate-300">
              <span>Pro License Key (stored locally in browser)</span>
              <input
                type="text"
                value={inputKey}
                onChange={(e) => {
                  setInputKey(e.target.value);
                  setError(null);
                }}
                placeholder="VASUKI-PRO-2026"
                className="rounded-lg bg-[#0b1017] border border-white/15 px-3 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </label>

            {error && <p className="text-[11px] text-red-400">{error}</p>}

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>Evaluation key:</span>
              <button
                type="button"
                onClick={() => {
                  setInputKey("VASUKI-PRO-2026");
                  setError(null);
                }}
                className="font-mono text-amber-300 hover:text-amber-200 underline underline-offset-2"
              >
                Use VASUKI-PRO-2026
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {isProUnlocked && (
                <button
                  type="button"
                  onClick={() => {
                    onDeactivate();
                    setInputKey("");
                    onClose();
                  }}
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-300 hover:text-red-300 hover:border-red-400/40 transition-colors"
                >
                  Deactivate
                </button>
              )}
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs px-4 py-2 min-h-[38px] transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isProUnlocked ? "Update Pro Key" : "Unlock .STEP Export"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
