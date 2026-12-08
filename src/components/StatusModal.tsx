import { HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export function StatusModal({ hud, onResume, onRestart, onReturnTitle }: StatusModalProps) {
  const isVictory = hud.phase === 'gameover';
  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = hud.elapsedSeconds % 60;
  const timeStr = `${mins}:${String(secs).padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(7, 11, 9, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isVictory ? 'Expedition Complete' : 'Game Paused'}
    >
      <div className="w-full max-w-md bg-[#131b16] border border-[#32463a] rounded-md p-6 shadow-2xl">
        <div className="text-xs font-mono uppercase tracking-widest text-[#e5a93c] mb-1">
          {isVictory ? 'Four-Biome Survey Complete' : 'Expedition Paused'}
        </div>
        <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-[#f4f7f2] mb-5">
          {isVictory ? 'Verdant Reach Mapped' : 'Paused'}
        </h2>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="p-3 bg-[#0e1511] border border-[#233228] rounded-sm">
            <div className="text-[11px] font-mono uppercase text-[#8da394]">Beacons</div>
            <div className="font-display text-2xl font-bold text-[#eef2ec] tabular-nums mt-0.5">
              {hud.scannedCount}/{hud.beacons.length}
            </div>
          </div>
          <div className="p-3 bg-[#0e1511] border border-[#233228] rounded-sm">
            <div className="text-[11px] font-mono uppercase text-[#8da394]">Distance</div>
            <div className="font-display text-2xl font-bold text-[#eef2ec] tabular-nums mt-0.5">
              {hud.distanceTraveled}m
            </div>
          </div>
          <div className="p-3 bg-[#0e1511] border border-[#233228] rounded-sm">
            <div className="text-[11px] font-mono uppercase text-[#8da394]">Time</div>
            <div className="font-display text-2xl font-bold text-[#eef2ec] tabular-nums mt-0.5">
              {timeStr}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start={isVictory ? 'true' : undefined}
            onClick={onResume}
            className="w-full py-3 bg-[#e5a93c] hover:bg-[#f0b951] text-[#111813] font-bold text-sm rounded-sm transition-colors cursor-pointer"
          >
            {isVictory ? 'Continue Free Roam' : 'Resume'}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 bg-[#1e2c23] hover:bg-[#2a3d31] text-[#eef2ec] font-semibold text-sm rounded-sm transition-colors cursor-pointer"
          >
            Restart Expedition
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 bg-transparent hover:bg-[#1a251e] text-[#a5b9ac] font-medium text-sm rounded-sm transition-colors cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}
