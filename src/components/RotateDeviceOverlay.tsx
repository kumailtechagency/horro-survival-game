interface RotateDeviceOverlayProps {
  onRequestLandscape: () => void;
  onContinuePortrait: () => void;
}

export function RotateDeviceOverlay({
  onRequestLandscape,
  onContinuePortrait,
}: RotateDeviceOverlayProps) {
  return (
    <div
      data-testid="rotate-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 py-8 text-center pointer-events-auto"
      style={{ backgroundColor: 'rgba(8, 14, 10, 0.99)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Rotate phone to landscape mode"
    >
      {/* Animated Smartphone Rotation Graphic */}
      <div className="relative w-28 h-28 flex items-center justify-center mb-6">
        <div
          className="w-24 h-24 rounded-full border border-[#e5a93c]/30 flex items-center justify-center"
          style={{ backgroundColor: 'rgba(229, 169, 60, 0.08)' }}
        >
          <svg
            viewBox="0 0 64 64"
            className="w-16 h-16 text-[#e5a93c] animate-rotate-phone"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="19" y="8" width="26" height="48" rx="4" />
            <line x1="29" y1="49" x2="35" y2="49" />
            <path d="M10 28 A22 22 0 0 1 24 10" stroke="#66e596" strokeWidth="2.2" />
            <polyline points="20,7 25,10 21,14" stroke="#66e596" strokeWidth="2.2" />
          </svg>
        </div>
      </div>

      <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#66e596] mb-2">
        Landscape Mode · Horizontal View
      </span>

      <h2 className="font-display text-3xl font-extrabold uppercase tracking-wider text-[#f4f7f2] mb-2">
        Rotate Your Phone Sideways
      </h2>

      <p className="text-sm text-[#c7d6cb] max-w-xs leading-relaxed mb-2">
        Turn your smartphone horizontally (like a racing game) for full widescreen 3D view, dual-thumb controls, and side minimap.
      </p>

      <p dir="rtl" className="text-sm text-[#e5a93c] max-w-xs leading-relaxed mb-7">
        فون کو آڑا گھمائیں تاکہ گیم فل اسکرین لینڈ اسکیپ میں چلے
      </p>

      <button
        type="button"
        onClick={onRequestLandscape}
        className="w-full max-w-[260px] py-3.5 px-5 bg-[#e5a93c] hover:bg-[#f0b951] active:scale-[0.98] text-[#111813] font-bold text-sm uppercase tracking-wider rounded-sm transition-transform cursor-pointer mb-3"
      >
        Switch to Landscape Fullscreen
      </button>

      <button
        type="button"
        onClick={onContinuePortrait}
        className="text-xs font-mono text-[#8ea596] hover:text-[#dce6df] underline underline-offset-4 cursor-pointer py-1"
      >
        Continue in portrait anyway
      </button>
    </div>
  );
}
