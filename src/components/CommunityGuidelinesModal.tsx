import React from 'react';
import { ShieldCheck, X, Check, HeartHandshake } from 'lucide-react';

interface CommunityGuidelinesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommunityGuidelinesModal({
  isOpen,
  onClose,
}: CommunityGuidelinesModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden">
        {/* Header */}
        <div className="p-4 bg-[#C85200] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-200" />
            <h3 className="text-sm font-extrabold text-white">Community Guidelines</h3>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-3.5 text-xs text-stone-600 bg-[#FAF9F5]">
          <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-2xl">
            <p className="font-extrabold text-amber-950 text-xs flex items-center gap-1.5 mb-1">
              <HeartHandshake className="h-4 w-4 text-[#C85200]" />
              Core Community Rule
            </p>
            <p className="text-[11px] text-amber-900 leading-relaxed font-semibold">
              “Keep updates recent, respectful, and relevant.”
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="h-5 w-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="h-3 w-3 stroke-[3]" />
              </div>
              <p className="text-[11px] leading-snug">
                <strong>Focus on shopping conditions:</strong> Reports help neighbors gauge freshness, parking availability, and checkout queues.
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="h-5 w-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="h-3 w-3 stroke-[3]" />
              </div>
              <p className="text-[11px] leading-snug">
                <strong>Privacy first:</strong> We never display phone numbers, full residential addresses, or personal identities.
              </p>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="h-5 w-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                <Check className="h-3 w-3 stroke-[3]" />
              </div>
              <p className="text-[11px] leading-snug">
                <strong>Moderated community:</strong> Any inappropriate, outdated, or misleading comment can be reported for immediate review.
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-stone-200 text-center">
            <p className="text-[10px] text-stone-400">
              Sathiye Kade crowdsourced verified shopping support.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-stone-100">
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-[#C85200] hover:bg-[#B04700] text-white rounded-xl text-xs font-bold shadow-xs transition"
          >
            I understand
          </button>
        </div>
      </div>
    </div>
  );
}
