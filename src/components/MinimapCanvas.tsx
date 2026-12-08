import { useEffect, useRef } from 'react';
import { AnimalRecord, BeaconState } from '../game/types';
import {
  BIOME_ACCENTS,
  LANDMARKS,
  SECURITY_CAMERAS,
  WATER_LEVEL,
  WORLD_RADIUS,
  groundHeightAt,
  terrainColorAt,
} from '../game/worldMath';

interface MinimapCanvasProps {
  size: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  roverX: number;
  roverZ: number;
  beacons: BeaconState[];
  discoveredLocations?: string[];
  animals?: AnimalRecord[];
  waypoint: { x: number; z: number; name: string } | null;
  interactive?: boolean;
  onMapClick?: (worldX: number, worldZ: number) => void;
}

let cachedTerrainBitmap: HTMLCanvasElement | null = null;

function getTerrainBitmap(): HTMLCanvasElement {
  if (cachedTerrainBitmap) return cachedTerrainBitmap;
  const res = 220;
  const off = document.createElement('canvas');
  off.width = res;
  off.height = res;
  const ctx = off.getContext('2d')!;
  const img = ctx.createImageData(res, res);
  const span = WORLD_RADIUS * 2.15;

  for (let py = 0; py < res; py++) {
    const wz = ((py / (res - 1)) - 0.5) * span;
    for (let px = 0; px < res; px++) {
      const wx = ((px / (res - 1)) - 0.5) * span;
      const h = groundHeightAt(wx, wz);
      const idx = (py * res + px) * 4;
      if (h < WATER_LEVEL) {
        const depth = Math.min(1, (WATER_LEVEL - h) / 4.2);
        img.data[idx] = Math.round(20 - depth * 10);
        img.data[idx + 1] = Math.round(118 - depth * 40);
        img.data[idx + 2] = Math.round(132 - depth * 32);
        img.data[idx + 3] = 255;
      } else {
        const [r, g, b] = terrainColorAt(wx, wz);
        const contour = Math.abs((h % 4) - 2) > 1.84 ? 0.84 : 1.0;
        const shade = (0.76 + Math.min(0.32, h * 0.015)) * contour;
        img.data[idx] = Math.min(255, Math.round(r * 255 * shade));
        img.data[idx + 1] = Math.min(255, Math.round(g * 255 * shade));
        img.data[idx + 2] = Math.min(255, Math.round(b * 255 * shade));
        img.data[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  cachedTerrainBitmap = off;
  return off;
}

export function MinimapCanvas({
  size,
  playerX,
  playerZ,
  playerYaw,
  roverX,
  roverZ,
  beacons,
  discoveredLocations = [],
  animals = [],
  waypoint,
  interactive = false,
  onMapClick,
}: MinimapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const span = WORLD_RADIUS * 2.15;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const toPx = (val: number) => ((val / span) + 0.5) * size;
    const base = getTerrainBitmap();

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(base, 0, 0, size, size);

    // Subtle dark topographic grid
    ctx.strokeStyle = 'rgba(10, 18, 14, 0.22)';
    ctx.lineWidth = 1;
    const step = size / 4;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
      ctx.stroke();
    }

    // Wildlife dots (subtle white/emerald markers when interactive or nearby)
    if (interactive && animals.length > 0) {
      for (const a of animals) {
        const ax = toPx(a.x);
        const az = toPx(a.z);
        ctx.beginPath();
        ctx.arc(ax, az, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = a.inspected ? '#63f59b' : '#f2ede0';
        ctx.fill();
      }
    }

    // Security CCTV Camera dots (blue-cyan squares on interactive map)
    if (interactive) {
      for (const cam of SECURITY_CAMERAS) {
        const cx = toPx(cam.x);
        const cz = toPx(cam.z);
        ctx.fillStyle = '#0a120d';
        ctx.fillRect(cx - 4, cz - 4, 8, 8);
        ctx.fillStyle = '#56c2ff';
        ctx.fillRect(cx - 2.5, cz - 2.5, 5, 5);
      }
    }

    // Special & Hidden Locations (Lookout Tower, Harbor, Discovered Cave & Buildings)
    for (const lm of LANDMARKS) {
      if (lm.isBeacon) continue;
      const isDiscovered = !lm.isHidden || discoveredLocations.includes(lm.id);
      if (lm.isHidden && !isDiscovered && !interactive) continue;

      const lx = toPx(lm.x);
      const lz = toPx(lm.z);
      ctx.save();
      ctx.translate(lx, lz);
      if (lm.isHidden && !isDiscovered) {
        // Mystery "?" badge on full Field Laptop map
        ctx.fillStyle = 'rgba(16, 24, 19, 0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e5a93c';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 0.5);
      } else {
        // Diamond marker for Lookout Tower / Harbor / Discovered Cave & Buildings
        ctx.rotate(Math.PI / 4);
        const sz = interactive ? 5.5 : 4;
        ctx.fillStyle = lm.category === 'cave' ? '#4ae8d8' : lm.category === 'outpost' ? '#f5be4f' : '#e0a96d';
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
        ctx.strokeStyle = '#0c130f';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
      }
      ctx.restore();
    }

    // Waypoint route dashed line + Pin marker
    const px = toPx(playerX);
    const pz = toPx(playerZ);
    if (waypoint) {
      const wx = toPx(waypoint.x);
      const wz = toPx(waypoint.z);
      ctx.strokeStyle = '#f5be4f';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px, pz);
      ctx.lineTo(wx, wz);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(wx, wz, interactive ? 7 : 5.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#f5be4f';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(wx, wz, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f5be4f';
      ctx.fill();
    }

    // 4x4 Ranger Rover marker
    const rx = toPx(roverX);
    const rz = toPx(roverZ);
    ctx.fillStyle = '#141a16';
    ctx.fillRect(rx - 4.5, rz - 4.5, 9, 9);
    ctx.fillStyle = '#e5a93c';
    ctx.fillRect(rx - 3, rz - 3, 6, 6);

    // Biome Telemetry Beacons
    for (const b of beacons) {
      const bx = toPx(b.x);
      const bz = toPx(b.z);
      ctx.beginPath();
      ctx.arc(bx, bz, interactive ? 6 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = b.scanned ? '#5ef296' : BIOME_ACCENTS[b.biome];
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#0c130f';
      ctx.stroke();
    }

    // Player directional chevron
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-playerYaw);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.2, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.2, 5.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#0a120d';
    ctx.stroke();
    ctx.restore();
  }, [size, playerX, playerZ, playerYaw, roverX, roverZ, beacons, discoveredLocations, animals, waypoint, interactive, span]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onMapClick || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const nz = (e.clientY - rect.top) / rect.height - 0.5;
    onMapClick(nx * span, nz * span);
  };

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      onClick={handleClick}
      aria-label={interactive ? 'Interactive four-biome map — click anywhere to drop a pin' : 'Terrain radar minimap'}
      className={`block ${interactive ? 'cursor-crosshair rounded border border-[#32463a]' : 'rounded-sm cursor-pointer'}`}
    />
  );
}
