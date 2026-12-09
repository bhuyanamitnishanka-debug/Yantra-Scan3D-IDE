import React from "react";
import { Cable, Usb, Share2, WifiOff, X } from "lucide-react";

interface TransferGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TransferGuideModal({ isOpen, onClose }: TransferGuideModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-guide-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#101620] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2 id="transfer-guide-title" className="font-display text-base font-semibold text-white">
              Phone-to-Cafe &amp; Fab-Lab Print Transfer
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Snap a sketch on your phone, export .STL, and print at any workshop PC.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transfer guide"
            className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="rounded-xl border border-white/10 bg-[#0b1017] p-3.5 flex items-start gap-3">
            <Cable className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">1. USB Cable to Print Shop PC</div>
              <p className="text-slate-400 mt-0.5 leading-relaxed">
                Connect phone via USB (File Transfer mode), open Downloads, and drag{" "}
                <span className="font-mono text-cyan-300">yantra_scan3d_*.stl</span> into Cura,
                PrusaSlicer, or Bambu Studio.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b1017] p-3.5 flex items-start gap-3">
            <Usb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">2. USB OTG Flash Drive</div>
              <p className="text-slate-400 mt-0.5 leading-relaxed">
                Plug a flash drive or microSD reader into your phone via OTG adapter and copy the
                exported .STL directly for the lab operator.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b1017] p-3.5 flex items-start gap-3">
            <Share2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">3. Quick Share / AirDrop / WhatsApp Web</div>
              <p className="text-slate-400 mt-0.5 leading-relaxed">
                Send the .STL file directly from your phone Downloads folder to the cafe or lab
                workstation for instant slicing.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0b1017] p-3.5 flex items-start gap-3">
            <WifiOff className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">4. Offline Lab Mode</div>
              <p className="text-slate-400 mt-0.5 leading-relaxed">
                Install this PWA once on your device to edit dimensions, inspect 3D assemblies, and
                export .STL files even with zero workshop Wi-Fi.
              </p>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs px-4 py-2 min-h-[38px] transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
