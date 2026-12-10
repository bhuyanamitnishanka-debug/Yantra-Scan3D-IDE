import React, { useEffect, useState } from "react";
import { Check, ExternalLink, Globe, IndianRupee, KeyRound, ShieldCheck, X } from "lucide-react";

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
    normalized.length >= 13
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
      <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-[#101620] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
              Commercial &amp; Workshop Edition
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <h2 id="pro-license-title" className="font-display text-base font-semibold text-white">
                Yantra-Scan3D Pro License
              </h2>
            </div>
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

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="rounded-xl border border-white/10 bg-[#0b1017] p-3.5 text-xs text-slate-300 space-y-2.5">
            <p className="text-slate-400 leading-relaxed">
              Free Open Beta stays free forever. Upgrade for commercial print shops, Fiverr CAD
              fulfillment, and parametric production exports:
            </p>
            <ul className="space-y-1.5 text-slate-300">
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Solid ISO-10303-21 .STEP export (Fusion 360 / SolidWorks)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Commercial manufacturing rights for 3D print shops</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Priority Vasuki-Indicus AI workflows &amp; support</span>
              </li>
            </ul>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
              <span className="text-slate-400">Lifetime Workshop License</span>
              <span className="font-mono font-semibold text-amber-300 tabular-nums">
                $99 USD / ₹4,999 INR
              </span>
            </div>
          </div>

          {/* Dual Checkout Gateways */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href="https://www.lemonsqueezy.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs py-2.5 px-3 min-h-[40px] transition-colors whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>Global Checkout ($99)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <a
                href="https://razorpay.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs py-2.5 px-3 min-h-[40px] transition-colors whitespace-nowrap"
              >
                <IndianRupee className="w-3.5 h-3.5 shrink-0" />
                <span>India UPI / Card (₹4,999)</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
            <p className="text-[11px] text-center text-slate-400">
              Supports automated email &amp; <span className="font-mono text-slate-300">?license=...</span> redirect unlock after checkout.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 pt-3 border-t border-white/10">
            <label className="flex flex-col gap-1.5 text-xs text-slate-300">
              <span>Activate Existing License Key</span>
              <input
                type="text"
                value={inputKey}
                onChange={(e) => {
                  setInputKey(e.target.value);
                  setError(null);
                }}
                placeholder="VASUKI-PRO-2026"
                className="rounded-lg bg-[#0b1017] border border-white/15 px-3 py-2.5 font-mono text-xs text-white uppercase placeholder-slate-500 focus:outline-none focus:border-amber-400"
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
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-4 py-2 min-h-[38px] transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isProUnlocked ? "Update Pro Key" : "Activate Pro"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
