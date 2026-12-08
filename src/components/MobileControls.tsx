import { useEffect, useRef, useState } from 'react';

interface MobileControlsProps {
  drivingRover: boolean;
  flashlightOn: boolean;
  hasContextPrompt: boolean;
  hasRifle: boolean;
  rifleEquipped: boolean;
  binocularsActive: boolean;
  onMove: (forward: number, right: number, sprint: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: () => void;
  onInteract: () => void;
  onFlashlight: () => void;
  onToggleRover: () => void;
  onCycleRoverCamera: () => void;
  onToggleBinoculars: () => void;
  onToggleRifle: () => void;
  onFireRifle: () => void;
  onBlast: () => void;
}

export function MobileControls({
  drivingRover,
  hasContextPrompt,
  hasRifle,
  rifleEquipped,
  binocularsActive,
  onMove,
  onLook,
  onJump,
  onInteract,
  onToggleRover,
  onCycleRoverCamera,
  onToggleBinoculars,
  onToggleRifle,
  onFireRifle,
  onBlast,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  // Racing-style multi-touch pedal & steering state when driving 4x4 Rover
  const driveStateRef = useRef({ left: false, right: false, gas: false, brake: false });
  const [driveUi, setDriveUi] = useState({ left: false, right: false, gas: false, brake: false });

  // Reset touch inputs cleanly whenever switching between on-foot and 4x4 Rover mode
  useEffect(() => {
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    driveStateRef.current = { left: false, right: false, gas: false, brake: false };
    setDriveUi({ left: false, right: false, gas: false, brake: false });
    onMove(0, 0, false);
  }, [drivingRover]);

  const maxRadius = 42;

  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    const right = dx / maxRadius;
    const forward = -dy / maxRadius;
    const sprint = dist > maxRadius * 0.85;
    onMove(forward, right, sprint);
  };

  const resetJoystick = () => {
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0, false);
  };

  const setDriveKey = (key: 'left' | 'right' | 'gas' | 'brake', pressed: boolean) => {
    const next = { ...driveStateRef.current, [key]: pressed };
    driveStateRef.current = next;
    setDriveUi(next);
    const forward = (next.gas ? 1 : 0) - (next.brake ? 1 : 0);
    const right = (next.right ? 1 : 0) - (next.left ? 1 : 0);
    onMove(forward, right, false);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Right-half invisible touch surface for smooth drag-to-look */}
      <div
        aria-label="Touch look pad"
        className="fixed top-12 bottom-28 right-0 w-1/2 pointer-events-auto"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== null && lookPointerId.current !== e.pointerId) return;
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          onLook(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={() => {
          lookPointerId.current = null;
        }}
      />

      {drivingRover ? (
        <>
          {/* Racing-Style Bottom-Left Steering Pads (Left / Right) */}
          <div
            data-testid="racing-steer-controls"
            className="fixed bottom-4 left-5 flex items-center gap-3 pointer-events-auto"
            style={{ paddingLeft: 'env(safe-area-inset-left)' }}
          >
            <button
              type="button"
              tabIndex={-1}
              aria-label="Steer Left"
              style={{
                touchAction: 'none',
                backgroundColor: driveUi.left ? '#e5a93c' : 'rgba(13, 22, 17, 0.78)',
                color: driveUi.left ? '#101712' : '#eef2ec',
                border: '2px solid rgba(229, 169, 60, 0.65)',
              }}
              className="w-16 h-16 rounded-md flex items-center justify-center font-bold text-xl cursor-pointer active:scale-95"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDriveKey('left', true);
              }}
              onPointerUp={() => setDriveKey('left', false)}
              onPointerCancel={() => setDriveKey('left', false)}
            >
              ◀
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Steer Right"
              style={{
                touchAction: 'none',
                backgroundColor: driveUi.right ? '#e5a93c' : 'rgba(13, 22, 17, 0.78)',
                color: driveUi.right ? '#101712' : '#eef2ec',
                border: '2px solid rgba(229, 169, 60, 0.65)',
              }}
              className="w-16 h-16 rounded-md flex items-center justify-center font-bold text-xl cursor-pointer active:scale-95"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDriveKey('right', true);
              }}
              onPointerUp={() => setDriveKey('right', false)}
              onPointerCancel={() => setDriveKey('right', false)}
            >
              ▶
            </button>
          </div>

          {/* Racing-Style Bottom-Right Pedals (Brake/Reverse + Gas) & Exit 4x4 */}
          <div
            data-testid="racing-pedal-controls"
            className="fixed bottom-4 right-5 flex flex-col items-end gap-2 pointer-events-auto"
            style={{ paddingRight: 'env(safe-area-inset-right)' }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCycleRoverCamera();
                }}
                className="h-8 px-3 rounded-sm text-[11px] font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                style={{
                  backgroundColor: 'rgba(13, 22, 17, 0.88)',
                  color: '#eef2ec',
                  border: '1px solid rgba(102, 210, 142, 0.65)',
                }}
              >
                Cam
              </button>
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleRover();
                }}
                className="h-8 px-3 rounded-sm text-[11px] font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                style={{
                  backgroundColor: '#4ca66b',
                  color: '#0c150f',
                  border: '1px solid rgba(110, 220, 150, 0.7)',
                }}
              >
                Exit 4x4
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Brake or Reverse"
                style={{
                  touchAction: 'none',
                  backgroundColor: driveUi.brake ? '#e05a4f' : 'rgba(26, 16, 15, 0.82)',
                  color: '#f4f7f2',
                  border: '2px solid rgba(224, 90, 79, 0.78)',
                }}
                className="w-16 h-14 rounded-md text-[11px] font-extrabold uppercase tracking-wider cursor-pointer active:scale-95"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDriveKey('brake', true);
                }}
                onPointerUp={() => setDriveKey('brake', false)}
                onPointerCancel={() => setDriveKey('brake', false)}
              >
                Brake
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Accelerate Gas"
                style={{
                  touchAction: 'none',
                  backgroundColor: driveUi.gas ? '#4ca66b' : 'rgba(13, 28, 19, 0.84)',
                  color: driveUi.gas ? '#0c150f' : '#eef2ec',
                  border: '2px solid rgba(102, 229, 150, 0.78)',
                }}
                className="w-16 h-20 rounded-md text-xs font-extrabold uppercase tracking-wider cursor-pointer active:scale-95"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDriveKey('gas', true);
                }}
                onPointerUp={() => setDriveKey('gas', false)}
                onPointerCancel={() => setDriveKey('gas', false)}
              >
                Gas
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Bottom-Left Analog Virtual Joystick (On Foot) */}
          <div
            ref={padRef}
            aria-label="Movement joystick"
            className="fixed bottom-4 left-5 w-24 h-24 rounded-full flex items-center justify-center pointer-events-auto"
            style={{
              touchAction: 'none',
              marginLeft: 'env(safe-area-inset-left)',
              backgroundColor: 'rgba(12, 20, 15, 0.56)',
              border: '2px solid rgba(229, 169, 60, 0.52)',
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              joyPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPointerId.current !== e.pointerId) return;
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joyPointerId.current === e.pointerId) resetJoystick();
            }}
            onPointerCancel={resetJoystick}
          >
            <div
              className="w-10 h-10 rounded-full transition-transform duration-75"
              style={{
                transform: `translate(${knob.x}px, ${knob.y}px)`,
                backgroundColor: knob.active ? '#e5a93c' : 'rgba(238, 242, 236, 0.78)',
                border: '2px solid #0e1611',
              }}
            />
          </div>

          {/* Bottom-Right Touch Action Cluster (On Foot) */}
          <div
            className="fixed bottom-4 right-5 flex flex-col items-end gap-2 pointer-events-auto"
            style={{ paddingRight: 'env(safe-area-inset-right)' }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleBinoculars();
                }}
                className="h-8 px-2.5 rounded-sm text-[11px] font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                style={{
                  backgroundColor: binocularsActive ? '#56c2ff' : 'rgba(13, 22, 17, 0.86)',
                  color: binocularsActive ? '#0a141a' : '#e4eee7',
                  border: '1px solid rgba(86, 194, 255, 0.5)',
                }}
              >
                Binocs
              </button>

              {hasRifle && (
                <button
                  type="button"
                  tabIndex={-1}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (rifleEquipped) onFireRifle();
                    else onToggleRifle();
                  }}
                  className="h-8 px-2.5 rounded-sm text-[11px] font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                  style={{
                    backgroundColor: rifleEquipped ? '#d97834' : 'rgba(13, 22, 17, 0.86)',
                    color: rifleEquipped ? '#111612' : '#e4eee7',
                    border: '1px solid rgba(217, 120, 52, 0.6)',
                  }}
                >
                  {rifleEquipped ? 'Fire' : 'Rifle'}
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleRover();
                }}
                className="h-8 px-3 rounded-sm text-[11px] font-bold uppercase tracking-wider cursor-pointer active:scale-95"
                style={{
                  backgroundColor: 'rgba(13, 22, 17, 0.86)',
                  color: '#e4eee7',
                  border: '1px solid rgba(110, 148, 124, 0.5)',
                }}
              >
                4x4
              </button>

              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onBlast();
                }}
                className="h-8 px-3 rounded-sm text-[11px] font-bold uppercase tracking-wider text-[#e4eee7] cursor-pointer active:scale-95"
                style={{
                  backgroundColor: 'rgba(13, 22, 17, 0.86)',
                  border: '1px solid rgba(110, 148, 124, 0.5)',
                }}
              >
                Blast
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteract();
                }}
                className="w-14 h-14 rounded-full text-xs font-extrabold uppercase tracking-wide cursor-pointer active:scale-95"
                style={{
                  backgroundColor: hasContextPrompt ? '#e5a93c' : 'rgba(20, 32, 25, 0.88)',
                  color: hasContextPrompt ? '#101712' : '#eef2ec',
                  border: '2px solid rgba(229, 169, 60, 0.78)',
                }}
              >
                Use
              </button>

              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className="w-14 h-14 rounded-full text-xs font-extrabold uppercase tracking-wide text-[#eef2ec] cursor-pointer active:scale-95"
                style={{
                  backgroundColor: 'rgba(16, 26, 20, 0.88)',
                  border: '2px solid rgba(164, 194, 175, 0.55)',
                }}
              >
                Jump
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
