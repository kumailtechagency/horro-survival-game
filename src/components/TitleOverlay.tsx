interface TitleOverlayProps {
  onStart: () => void;
}

export function TitleOverlay({ onStart }: TitleOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-12 [@media(max-height:500px)]:py-3.5 [@media(max-height:500px)]:px-7 pointer-events-none"
      style={{
        background:
          'linear-gradient(95deg, rgba(8,14,11,0.86) 0%, rgba(8,14,11,0.52) 42%, rgba(8,14,11,0.06) 72%, rgba(8,14,11,0.12) 100%)',
      }}
    >
      {/* Top quiet dark forest regional caption */}
      <div className="flex items-center gap-3 text-xs [@media(max-height:500px)]:text-[10px] tracking-widest uppercase text-[#9cc2a8] hud-shadow">
        <span>Dark Timber Hollow</span>
        <span aria-hidden="true">/</span>
        <span>Endless Blackwood</span>
        <span aria-hidden="true">/</span>
        <span>Night Watch</span>
      </div>

      {/* Left-third negative-space focal title lockup & Start CTA */}
      <div className="max-w-md pointer-events-auto">
        <svg
          viewBox="0 0 420 124"
          className="w-full max-w-[380px] [@media(max-height:500px)]:max-w-[235px] h-auto mb-5 [@media(max-height:500px)]:mb-2"
          role="img"
          aria-label="Verdant Reach"
        >
          <path
            d="M4 22 C44 10, 88 28, 140 16 C188 6, 232 22, 290 14"
            fill="none"
            stroke="#e5a93c"
            strokeOpacity="0.5"
            strokeWidth="1.5"
          />
          <g transform="translate(4, 34)">
            <polygon points="18,0 36,30 0,30" fill="#4ca66b" />
            <polygon points="32,8 48,30 18,30" fill="#88c5e8" fillOpacity="0.9" />
            <polygon points="18,30 36,30 27,44" fill="#df7d35" />
            <path d="M2 34 Q18 40 38 34" fill="none" stroke="#2dc4b6" strokeWidth="2.5" />
          </g>
          <text
            x="64"
            y="68"
            fill="#f4f7f2"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="800"
            fontSize="56"
            letterSpacing="3"
          >
            VERDANT
          </text>
          <text
            x="66"
            y="112"
            fill="#e5a93c"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize="44"
            letterSpacing="8"
          >
            REACH
          </text>
        </svg>

        <p className="text-sm sm:text-base [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug text-[#d5dfd7] leading-relaxed mb-7 [@media(max-height:500px)]:mb-3.5 max-w-sm hud-shadow">
          Drive your 4x4 Rover across the Timber River Bridge, climb the stairs up to your elevated Tower-House, cook rations, tend the fireplace, claim the hunting rifle, and survive what stirs in the dark woods after Day 1.
        </p>

        <div className="flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-7 py-3.5 [@media(max-height:500px)]:px-5 [@media(max-height:500px)]:py-2.5 [@media(max-height:500px)]:text-sm bg-[#e5a93c] hover:bg-[#f0b951] active:translate-y-[1px] text-[#111813] font-bold text-base tracking-wide rounded-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4f7f2] whitespace-nowrap shrink-0"
          >
            Begin Inspector Duty
          </button>
          <span className="hidden sm:inline [@media(max-height:500px)]:hidden text-xs font-mono text-[#b8cabd] hud-shadow">
            Press Enter or Space
          </span>
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="text-[11px] sm:text-[13px] [@media(max-height:500px)]:text-[10px] font-mono text-[#c8d6cc] tracking-wide hud-shadow">
        WASD Move · E Use / Climb · V 4x4 Rover · C Car Cam · B Binoculars · G Rifle · T Flashlight · L Field Laptop
      </div>
    </div>
  );
}
