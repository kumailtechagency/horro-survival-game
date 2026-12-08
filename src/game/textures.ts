import * as THREE from 'three';

export interface ProceduralTextures {
  // Photorealistic generated seamless PBR material tiles
  forestGroundMap: THREE.Texture;
  barkMap: THREE.Texture;
  cliffRockMap: THREE.Texture;
  // Procedural bump, roughness & micro-relief maps
  terrainBumpMap: THREE.CanvasTexture;
  barkBumpMap: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodPlankBumpMap: THREE.CanvasTexture;
  rockBumpMap: THREE.CanvasTexture;
  barrelMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  laptopScreenMap: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  // Photorealistic alpha-cutout botanical foliage, grass, ferns & atmospheric textures
  grassTuftMap: THREE.CanvasTexture;
  fernFrondMap: THREE.CanvasTexture;
  pineBranchMap: THREE.CanvasTexture;
  alpineBranchMap: THREE.CanvasTexture;
  leafClusterMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  cloudPuffMap: THREE.CanvasTexture;
  sunGlowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function loadSeamlessTile(
  loader: THREE.TextureLoader,
  url: string,
  aniso: number,
  repeatX: number,
  repeatY: number,
): THREE.Texture {
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const loader = new THREE.TextureLoader();

  // 1. Load 3 photorealistic seamless PBR textures generated via generate_image
  const forestGroundMap = loadSeamlessTile(
    loader,
    '/src/assets/images/tex_forest_ground_1796568745130.jpg',
    aniso,
    92,
    92,
  );
  const barkMap = loadSeamlessTile(
    loader,
    '/src/assets/images/tex_tree_bark_1796568746109.jpg',
    aniso,
    2,
    5,
  );
  const cliffRockMap = loadSeamlessTile(
    loader,
    '/src/assets/images/tex_cliff_rock_1796568745771.jpg',
    aniso,
    2,
    2,
  );

  // 2. Terrain micro-relief bump map
  const [tbC, tbCtx] = makeCanvas(256);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 97) % 256;
    const y = (i * 193) % 256;
    const v = 76 + ((i * 41) % 108);
    tbCtx.fillStyle = `rgb(${v},${v},${v})`;
    tbCtx.fillRect(x, y, 3, 2);
  }
  const terrainBumpMap = configureTex(tbC, aniso, false, 84, 84);

  // 3. Tree bark furrow bump map
  const [bkbC, bkbCtx] = makeCanvas(256);
  bkbCtx.fillStyle = '#787878';
  bkbCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 3) {
    const shade = ((x * 37) % 52) - 26;
    const bv = 128 + shade * 2;
    bkbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bkbCtx.fillRect(x, 0, 2, 256);
  }
  for (let i = 0; i < 480; i++) {
    const x = (i * 61) % 256;
    const y = (i * 113) % 256;
    bkbCtx.fillStyle = i % 3 === 0 ? '#242424' : '#d0d0d0';
    bkbCtx.fillRect(x, y, 2, 16 + (i % 38));
  }
  const barkBumpMap = configureTex(bkbC, aniso, false, 2, 5);

  // 4. Weathered Timber Plank texture (for lookout cabin, pier, crates)
  const [wpC, wpCtx] = makeCanvas(256);
  const [wpbC, wpbCtx] = makeCanvas(256);
  wpCtx.fillStyle = '#6f4e32';
  wpCtx.fillRect(0, 0, 256, 256);
  wpbCtx.fillStyle = '#909090';
  wpbCtx.fillRect(0, 0, 256, 256);
  const plankCount = 8;
  const ph = 256 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const py = p * ph;
    const tint = ((p * 23) % 24) - 12;
    wpCtx.fillStyle = `rgb(${112 + tint}, ${80 + Math.floor(tint * 0.8)}, ${52 + Math.floor(tint * 0.6)})`;
    wpCtx.fillRect(0, py + 1, 256, ph - 2);
    for (let g = 0; g < 16; g++) {
      wpCtx.fillStyle = g % 2 === 0 ? 'rgba(42,27,15,0.22)' : 'rgba(155,118,80,0.14)';
      wpCtx.fillRect(0, py + 2 + ((g * 7) % (ph - 4)), 256, 1.5);
    }
    wpCtx.fillStyle = '#2d1e12';
    wpCtx.fillRect(0, py, 256, 2);
    wpbCtx.fillStyle = '#1c1c1c';
    wpbCtx.fillRect(0, py, 256, 2);
  }
  const woodPlankMap = configureTex(wpC, aniso, true, 2, 2);
  const woodPlankBumpMap = configureTex(wpbC, aniso, false, 2, 2);

  // 5. Rock strata bump map
  const [rkC, rkCtx] = makeCanvas(256);
  rkCtx.fillStyle = '#808080';
  rkCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.14) * 32 + Math.cos(y * 0.37) * 18;
    const v = Math.max(20, Math.min(235, Math.round(128 + wave)));
    rkCtx.fillStyle = `rgb(${v},${v},${v})`;
    rkCtx.fillRect(0, y, 256, 2);
  }
  const rockBumpMap = configureTex(rkC, aniso, false, 2, 2);

  // 6. Supply Crate Texture
  const [crC, crCtx] = makeCanvas(256);
  crCtx.fillStyle = '#7e5a37';
  crCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 28) {
    crCtx.fillStyle = y % 56 === 0 ? '#725030' : '#89633e';
    crCtx.fillRect(0, y, 256, 26);
    crCtx.fillStyle = '#3b2817';
    crCtx.fillRect(0, y + 26, 256, 2);
  }
  crCtx.strokeStyle = '#624326';
  crCtx.lineWidth = 22;
  crCtx.beginPath();
  crCtx.moveTo(22, 22);
  crCtx.lineTo(234, 234);
  crCtx.stroke();
  crCtx.strokeStyle = '#573a20';
  crCtx.lineWidth = 26;
  crCtx.strokeRect(13, 13, 230, 230);
  const crateMap = configureTex(crC, aniso, true, 1, 1);

  // 7. Steel Expedition Barrel Texture
  const [brC, brCtx] = makeCanvas(256);
  brCtx.fillStyle = '#294c42';
  brCtx.fillRect(0, 0, 256, 256);
  brCtx.fillStyle = '#1b342d';
  brCtx.fillRect(0, 74, 256, 12);
  brCtx.fillRect(0, 170, 256, 12);
  brCtx.fillStyle = '#c88624';
  brCtx.fillRect(0, 108, 256, 40);
  brCtx.fillStyle = '#161f1b';
  for (let x = -32; x < 288; x += 32) {
    brCtx.beginPath();
    brCtx.moveTo(x, 108);
    brCtx.lineTo(x + 14, 108);
    brCtx.lineTo(x + 2, 148);
    brCtx.lineTo(x - 12, 148);
    brCtx.closePath();
    brCtx.fill();
  }
  const barrelMap = configureTex(brC, aniso, true, 1, 1);

  // 8. Soft Radial Contact Shadow Map
  const [csC, csCtx] = makeCanvas(128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(6, 10, 8, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 10, 8, 0.34)');
  grad.addColorStop(1, 'rgba(6, 10, 8, 0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csC);
  contactShadowMap.needsUpdate = true;

  // 9. Rugged Field Laptop Screen Texture
  const [lpC, lpCtx] = makeCanvas(512);
  lpCtx.fillStyle = '#0c1511';
  lpCtx.fillRect(0, 0, 512, 512);
  lpCtx.strokeStyle = 'rgba(76, 166, 107, 0.28)';
  lpCtx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 32) {
    lpCtx.beginPath();
    lpCtx.moveTo(i, 0);
    lpCtx.lineTo(i, 512);
    lpCtx.stroke();
    lpCtx.beginPath();
    lpCtx.moveTo(0, i);
    lpCtx.lineTo(512, i);
    lpCtx.stroke();
  }
  lpCtx.strokeStyle = '#e5a93c';
  lpCtx.lineWidth = 3;
  lpCtx.beginPath();
  lpCtx.arc(256, 256, 48, 0, Math.PI * 2);
  lpCtx.stroke();
  lpCtx.fillStyle = '#e5a93c';
  lpCtx.font = 'bold 26px monospace';
  lpCtx.fillText('VERDANT FIELD OS', 28, 46);
  lpCtx.fillStyle = '#8ad4a2';
  lpCtx.font = '18px monospace';
  lpCtx.fillText('LIVE WEATHER & TOPOGRAPHY', 28, 76);
  const laptopScreenMap = configureTex(lpC, aniso, true, 1, 1);

  // 10. Water Ripple Normal Map
  const [wnC, wnCtx] = makeCanvas(256);
  wnCtx.fillStyle = '#8080ff';
  wnCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 4) {
      const a = Math.sin((x / 256) * Math.PI * 8 + Math.cos((y / 256) * Math.PI * 6) * 1.6);
      const b = Math.cos((y / 256) * Math.PI * 10 + (x / 256) * Math.PI * 4);
      const r = Math.round(128 + a * 38);
      const g = Math.round(128 + b * 38);
      wnCtx.fillStyle = `rgb(${r},${g},246)`;
      wnCtx.fillRect(x, y, 4, 2);
    }
  }
  const waterNormalMap = configureTex(wnC, aniso, false, 44, 44);

  // =========================================================================
  // PHOTOREALISTIC BOTANICAL ALPHA-CUTOUT FOLIAGE, GRASS & ATMOSPHERE MAPS
  // =========================================================================

  // 11. Realistic Dense Multi-Blade Wild Jungle Grass Tuft with Seed Plumes (512x512 alpha-cutout)
  const [grC, grCtx] = makeCanvas(512);
  grCtx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 68; i++) {
    const t = i / 67;
    const baseX = 36 + t * 440 + Math.sin(i * 19.3) * 16;
    const height = 225 + ((i * 79) % 268);
    const lean = (i % 2 === 0 ? 1 : -1) * (28 + ((i * 31) % 92)) + (t - 0.5) * 95;
    const tipX = baseX + lean;
    const tipY = 512 - height;
    const width = 10 + (i % 8);

    const bladeGrad = grCtx.createLinearGradient(baseX, 512, tipX, tipY);
    const hueShift = ((i * 13) % 24) - 12;
    bladeGrad.addColorStop(0, `rgb(${22 + Math.floor(hueShift * 0.4)}, ${40 + hueShift}, ${15})`);
    bladeGrad.addColorStop(0.45, `rgb(${58 + hueShift}, ${96 + hueShift}, ${32})`);
    bladeGrad.addColorStop(1, `rgb(${132 + hueShift}, ${166 + hueShift}, ${66})`);

    grCtx.fillStyle = bladeGrad;
    grCtx.beginPath();
    grCtx.moveTo(baseX - width * 0.58, 512);
    grCtx.quadraticCurveTo(baseX + lean * 0.36 - width * 0.26, 512 - height * 0.54, tipX, tipY);
    grCtx.quadraticCurveTo(baseX + lean * 0.36 + width * 0.36, 512 - height * 0.54, baseX + width * 0.58, 512);
    grCtx.closePath();
    grCtx.fill();

    // Subtle golden wild grass seed heads on tallest blades
    if (height > 410 && i % 4 === 0) {
      grCtx.fillStyle = 'rgba(205, 192, 118, 0.85)';
      grCtx.beginPath();
      grCtx.ellipse(tipX, tipY + 12, 4.5, 14, lean * 0.004, 0, Math.PI * 2);
      grCtx.fill();
    }
  }
  const grassTuftMap = configureTex(grC, aniso, true, 1, 1, true);

  // 12. Realistic Woodland Fern Frond (512x512 alpha-cutout)
  const [fnC, fnCtx] = makeCanvas(512);
  fnCtx.clearRect(0, 0, 512, 512);
  // Central arched stem
  fnCtx.strokeStyle = '#365224';
  fnCtx.lineWidth = 6;
  fnCtx.beginPath();
  fnCtx.moveTo(256, 512);
  fnCtx.quadraticCurveTo(252, 260, 264, 24);
  fnCtx.stroke();
  // Paired serrated pinnae leaflets
  for (let i = 0; i < 20; i++) {
    const f = i / 19;
    const y = 470 - f * 420;
    const span = Math.sin(f * Math.PI * 0.92 + 0.14) * 185;
    for (const side of [-1, 1]) {
      const g = fnCtx.createLinearGradient(256, y, 256 + side * span, y - 34);
      g.addColorStop(0, '#2e4d20');
      g.addColorStop(0.6, '#4c7530');
      g.addColorStop(1, '#7ca34b');
      fnCtx.fillStyle = g;
      fnCtx.beginPath();
      fnCtx.moveTo(256, y);
      fnCtx.quadraticCurveTo(256 + side * span * 0.55, y - 28, 256 + side * span, y - 22);
      fnCtx.quadraticCurveTo(256 + side * span * 0.5, y + 6, 256, y + 12);
      fnCtx.closePath();
      fnCtx.fill();
    }
  }
  const fernFrondMap = configureTex(fnC, aniso, true, 1, 1, true);

  // 13. Realistic Conifer / Giant Redwood Bough Plume (512x512 alpha-cutout)
  const [pbC, pbCtx] = makeCanvas(512);
  pbCtx.clearRect(0, 0, 512, 512);
  const drawTwig = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    thickness: number,
    needles: number,
    snowFrost = false,
  ) => {
    ctx.strokeStyle = '#3b281a';
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    const angle = Math.atan2(y1 - y0, x1 - x0);
    for (let n = 0; n < needles; n++) {
      const t = n / needles;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      const len = (28 + (1 - t * 0.42) * 38) * (0.82 + ((n * 19) % 10) * 0.042);
      for (const side of [-1, 1]) {
        const na = angle + side * (0.62 + ((n * 7) % 10) * 0.042);
        const shade = ((n * 29) % 36) - 18;
        if (snowFrost && n % 3 === 0) {
          ctx.strokeStyle = `rgb(${215 + Math.floor(shade * 0.5)}, ${228 + Math.floor(shade * 0.5)}, ${238})`;
        } else if (snowFrost) {
          ctx.strokeStyle = `rgb(${68 + shade}, ${106 + shade}, ${92 + Math.floor(shade * 0.6)})`;
        } else {
          ctx.strokeStyle = `rgb(${78 + shade}, ${124 + shade}, ${66 + Math.floor(shade * 0.6)})`;
        }
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(na) * len, sy + Math.sin(na) * len);
        ctx.stroke();
      }
    }
  };

  drawTwig(pbCtx, 256, 502, 256, 26, 13, 68, false);
  const branchSpecs: [number, number, number, number][] = [
    [256, 455, 68, 360],
    [256, 455, 444, 360],
    [256, 390, 46, 285],
    [256, 390, 466, 285],
    [256, 325, 58, 210],
    [256, 325, 454, 210],
    [256, 255, 84, 145],
    [256, 255, 428, 145],
    [256, 190, 118, 92],
    [256, 190, 394, 92],
    [256, 125, 162, 48],
    [256, 125, 350, 48],
  ];
  for (const [x0, y0, x1, y1] of branchSpecs) {
    drawTwig(pbCtx, x0, y0, x1, y1, 6.5, 38, false);
  }
  const pineBranchMap = configureTex(pbC, aniso, true, 1, 1, true);

  // 13b. Dedicated Snow-Crowned Alpine Spruce Bough (512x512 alpha-cutout with frost crystals)
  const [abC, abCtx] = makeCanvas(512);
  abCtx.clearRect(0, 0, 512, 512);
  drawTwig(abCtx, 256, 502, 256, 26, 13, 68, true);
  for (const [x0, y0, x1, y1] of branchSpecs) {
    drawTwig(abCtx, x0, y0, x1, y1, 6.5, 38, true);
  }
  const alpineBranchMap = configureTex(abC, aniso, true, 1, 1, true);

  // 14. Realistic Broadleaf Oak / Autumn Maple Leaf Cluster (512x512 alpha-cutout)
  const [lcC, lcCtx] = makeCanvas(512);
  lcCtx.clearRect(0, 0, 512, 512);
  lcCtx.strokeStyle = '#3b291b';
  lcCtx.lineWidth = 7;
  lcCtx.lineCap = 'round';
  lcCtx.beginPath();
  lcCtx.moveTo(256, 475);
  lcCtx.lineTo(256, 120);
  lcCtx.moveTo(256, 365);
  lcCtx.lineTo(110, 225);
  lcCtx.moveTo(256, 330);
  lcCtx.lineTo(402, 200);
  lcCtx.moveTo(256, 235);
  lcCtx.lineTo(145, 125);
  lcCtx.moveTo(256, 220);
  lcCtx.lineTo(368, 118);
  lcCtx.stroke();

  // Paint 175 lush overlapping botanical leaves with realistic serrated/lobed edges & veins
  for (let i = 0; i < 175; i++) {
    const a = i * 2.39996;
    const r = Math.sqrt(i / 175) * 212;
    const cx = 256 + Math.cos(a) * r + Math.sin(i * 7.1) * 14;
    const cy = 246 + Math.sin(a) * r * 0.92 + Math.cos(i * 5.3) * 14;
    const rot = a + ((i % 7) - 3) * 0.32;
    const lw = 24 + (i % 18);
    const lh = 36 + ((i * 3) % 24);

    // Rich spherical ambient occlusion: deep inner shadow -> sunlit rim leaves
    const ao = 0.56 + (r / 215) * 0.44;
    const v = Math.round((156 + ((i * 23) % 62)) * ao);

    lcCtx.save();
    lcCtx.translate(cx, cy);
    lcCtx.rotate(rot);
    lcCtx.fillStyle = `rgb(${v}, ${Math.min(255, v + 8)}, ${Math.max(0, v - 14)})`;
    lcCtx.beginPath();
    lcCtx.moveTo(0, -lh * 0.62);
    lcCtx.bezierCurveTo(lw * 0.92, -lh * 0.28, lw * 0.82, lh * 0.36, 0, lh * 0.58);
    lcCtx.bezierCurveTo(-lw * 0.82, lh * 0.36, -lw * 0.92, -lh * 0.28, 0, -lh * 0.62);
    lcCtx.closePath();
    lcCtx.fill();

    // Specular leaf highlight & midrib vein
    lcCtx.strokeStyle = 'rgba(28, 24, 18, 0.28)';
    lcCtx.lineWidth = 1.6;
    lcCtx.beginPath();
    lcCtx.moveTo(0, -lh * 0.46);
    lcCtx.lineTo(0, lh * 0.46);
    lcCtx.stroke();
    lcCtx.restore();
  }
  const leafClusterMap = configureTex(lcC, aniso, true, 1, 1, true);

  // 15. Realistic Feathered Tropical Coconut Palm Frond (512x512 alpha-cutout)
  const [pfC, pfCtx] = makeCanvas(512);
  pfCtx.clearRect(0, 0, 512, 512);
  // Woody golden-green rachis stem
  const stemGrad = pfCtx.createLinearGradient(256, 510, 256, 16);
  stemGrad.addColorStop(0, '#5a5029');
  stemGrad.addColorStop(0.4, '#5e7331');
  stemGrad.addColorStop(1, '#7a9c3e');
  pfCtx.strokeStyle = stemGrad;
  pfCtx.lineWidth = 10;
  pfCtx.lineCap = 'round';
  pfCtx.beginPath();
  pfCtx.moveTo(256, 506);
  pfCtx.lineTo(256, 18);
  pfCtx.stroke();

  for (let i = 0; i < 46; i++) {
    const f = i / 45;
    const y = 486 - f * 452;
    const len = Math.sin(f * Math.PI * 0.93 + 0.1) * 232;
    for (const side of [-1, 1]) {
      const g = pfCtx.createLinearGradient(256, y, 256 + side * len, y - 34);
      g.addColorStop(0, '#2a521d');
      g.addColorStop(0.55, '#4b7e2f');
      g.addColorStop(1, '#87b54c');
      pfCtx.fillStyle = g;
      pfCtx.beginPath();
      pfCtx.moveTo(256, y);
      pfCtx.quadraticCurveTo(256 + side * len * 0.56, y - 24, 256 + side * len, y - 6);
      pfCtx.quadraticCurveTo(256 + side * len * 0.52, y - 1, 256, y + 7.5);
      pfCtx.closePath();
      pfCtx.fill();
    }
  }
  const palmFrondMap = configureTex(pfC, aniso, true, 1, 1, true);

  // 16. Soft Volumetric Cumulus Cloud Puff Texture (512x512 alpha-blended)
  const [clC, clCtx] = makeCanvas(512);
  clCtx.clearRect(0, 0, 512, 512);
  const puffs: [number, number, number, number][] = [
    [256, 275, 130, 0.55],
    [175, 295, 102, 0.48],
    [338, 292, 108, 0.48],
    [215, 225, 96, 0.52],
    [298, 232, 92, 0.5],
    [122, 325, 76, 0.36],
    [388, 322, 78, 0.36],
    [258, 190, 74, 0.42],
  ];
  for (const [px, py, r, a] of puffs) {
    const cg = clCtx.createRadialGradient(px, py - r * 0.2, r * 0.1, px, py, r);
    cg.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    cg.addColorStop(0.55, `rgba(238, 244, 252, ${a * 0.65})`);
    cg.addColorStop(1, 'rgba(220, 232, 245, 0)');
    clCtx.fillStyle = cg;
    clCtx.beginPath();
    clCtx.arc(px, py, r, 0, Math.PI * 2);
    clCtx.fill();
  }
  const cloudPuffMap = configureTex(clC, aniso, true, 1, 1, true);

  // 17. Glowing Solar Disc + Corona Halo Texture
  const [sgC, sgCtx] = makeCanvas(256);
  const sg = sgCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
  sg.addColorStop(0, 'rgba(255, 255, 248, 1)');
  sg.addColorStop(0.16, 'rgba(255, 244, 210, 0.96)');
  sg.addColorStop(0.35, 'rgba(255, 214, 140, 0.42)');
  sg.addColorStop(0.68, 'rgba(255, 185, 105, 0.10)');
  sg.addColorStop(1, 'rgba(255, 185, 105, 0)');
  sgCtx.fillStyle = sg;
  sgCtx.fillRect(0, 0, 256, 256);
  const sunGlowMap = configureTex(sgC, aniso, true, 1, 1, true);

  return {
    forestGroundMap,
    barkMap,
    cliffRockMap,
    terrainBumpMap,
    barkBumpMap,
    woodPlankMap,
    woodPlankBumpMap,
    rockBumpMap,
    barrelMap,
    crateMap,
    contactShadowMap,
    laptopScreenMap,
    waterNormalMap,
    grassTuftMap,
    fernFrondMap,
    pineBranchMap,
    alpineBranchMap,
    leafClusterMap,
    palmFrondMap,
    cloudPuffMap,
    sunGlowMap,
    dispose: () => {
      forestGroundMap.dispose();
      barkMap.dispose();
      cliffRockMap.dispose();
      terrainBumpMap.dispose();
      barkBumpMap.dispose();
      woodPlankMap.dispose();
      woodPlankBumpMap.dispose();
      rockBumpMap.dispose();
      barrelMap.dispose();
      crateMap.dispose();
      contactShadowMap.dispose();
      laptopScreenMap.dispose();
      waterNormalMap.dispose();
      grassTuftMap.dispose();
      fernFrondMap.dispose();
      pineBranchMap.dispose();
      alpineBranchMap.dispose();
      leafClusterMap.dispose();
      palmFrondMap.dispose();
      cloudPuffMap.dispose();
      sunGlowMap.dispose();
    },
  };
}
