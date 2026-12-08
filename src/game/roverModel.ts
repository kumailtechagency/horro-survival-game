import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { RoverVisualRig } from './models';

/**
 * Generates high-resolution procedural textures exclusively for the 4x4 Expedition Ranger Rover:
 * - Aggressive chevron mud-terrain tire tread + bump map
 * - Branded off-road tire sidewall with white lettering
 * - Tactical side-door livery ("WILDLIFE INSPECTOR // UNIT 04")
 * - Stamped park service license plate ("VRP • 04X")
 * - Illuminated dashboard instrument cluster & GPS nav display
 */
function createRoverTextures() {
  const mkCanvas = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return { c, ctx: c.getContext('2d')! };
  };

  // 1. Mud-Terrain Tire Tread Albedo & Bump
  const tread = mkCanvas(256, 512);
  const tctx = tread.ctx;
  tctx.fillStyle = '#181a19';
  tctx.fillRect(0, 0, 256, 512);
  const bump = mkCanvas(256, 512);
  const bctx = bump.ctx;
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, 256, 512);

  // Subtle rubber grain
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 256;
    const y = (i * 197) % 512;
    tctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.14)';
    tctx.fillRect(x, y, 2, 2);
  }

  // Deep staggered off-road chevron lug blocks
  const rows = 16;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    // Left & right massive shoulder lugs
    for (const [lx, skew] of [
      [10, 10],
      [184, -10],
    ] as const) {
      tctx.fillStyle = '#252927';
      bctx.fillStyle = '#e8e8e8';
      for (const target of [tctx, bctx]) {
        target.beginPath();
        target.moveTo(lx, y0 + 4);
        target.lineTo(lx + 62, y0 + 4 + skew);
        target.lineTo(lx + 62, y0 + rowH - 6 + skew);
        target.lineTo(lx, y0 + rowH - 6);
        target.closePath();
        target.fill();
      }
      // Lug siping cuts
      tctx.strokeStyle = '#0e100f';
      tctx.lineWidth = 2;
      tctx.beginPath();
      tctx.moveTo(lx + 10, y0 + rowH * 0.5);
      tctx.lineTo(lx + 52, y0 + rowH * 0.5 + skew * 0.6);
      tctx.stroke();
    }

    // Center alternating interlocking mud lugs
    const offset = r % 2 === 0 ? 0 : rowH * 0.45;
    for (const cx of [84, 132]) {
      tctx.fillStyle = '#222624';
      bctx.fillStyle = '#dcdcdc';
      for (const target of [tctx, bctx]) {
        target.fillRect(cx, (y0 + offset) % 512, 38, rowH * 0.66);
      }
    }
  }

  const tireTreadMap = new THREE.CanvasTexture(tread.c);
  tireTreadMap.wrapS = THREE.RepeatWrapping;
  tireTreadMap.wrapT = THREE.RepeatWrapping;
  tireTreadMap.repeat.set(1, 3);
  tireTreadMap.colorSpace = THREE.SRGBColorSpace;

  const tireBumpMap = new THREE.CanvasTexture(bump.c);
  tireBumpMap.wrapS = THREE.RepeatWrapping;
  tireBumpMap.wrapT = THREE.RepeatWrapping;
  tireBumpMap.repeat.set(1, 3);

  // 2. Off-Road Tire Sidewall with White Lettering
  const side = mkCanvas(512, 512);
  const sctx = side.ctx;
  sctx.fillStyle = '#171918';
  sctx.fillRect(0, 0, 512, 512);

  // Concentric rubber sidewall ribs
  sctx.strokeStyle = '#252927';
  sctx.lineWidth = 6;
  sctx.beginPath();
  sctx.arc(256, 256, 224, 0, Math.PI * 2);
  sctx.stroke();
  sctx.lineWidth = 3;
  sctx.beginPath();
  sctx.arc(256, 256, 178, 0, Math.PI * 2);
  sctx.stroke();

  // Outer shoulder grip notches
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    sctx.save();
    sctx.translate(256 + Math.cos(a) * 238, 256 + Math.sin(a) * 238);
    sctx.rotate(a);
    sctx.fillStyle = '#292e2c';
    sctx.fillRect(-10, -7, 20, 14);
    sctx.restore();
  }

  // Curved white-outline all-terrain lettering
  const drawArcText = (text: string, radius: number, startAngle: number) => {
    sctx.save();
    sctx.font = 'bold 21px "Arial Black", sans-serif';
    sctx.fillStyle = '#dde3dc';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    const step = 0.088;
    const total = (text.length - 1) * step;
    for (let i = 0; i < text.length; i++) {
      const a = startAngle - total * 0.5 + i * step;
      sctx.save();
      sctx.translate(256 + Math.cos(a) * radius, 256 + Math.sin(a) * radius);
      sctx.rotate(a + Math.PI / 2);
      sctx.fillText(text[i], 0, 0);
      sctx.restore();
    }
    sctx.restore();
  };
  drawArcText('VERDANT MUD-TERRAIN', 201, -Math.PI / 2);
  drawArcText('4x4 EXPEDITION T/A', 201, Math.PI / 2);

  const tireSidewallMap = new THREE.CanvasTexture(side.c);
  tireSidewallMap.colorSpace = THREE.SRGBColorSpace;

  // 3. Tactical Side Door Livery Decal
  const livery = mkCanvas(512, 256);
  const lctx = livery.ctx;
  lctx.clearRect(0, 0, 512, 256);

  // Subtle horizontal expedition stripe
  const stripeGrad = lctx.createLinearGradient(0, 0, 512, 0);
  stripeGrad.addColorStop(0, 'rgba(218, 178, 92, 0.0)');
  stripeGrad.addColorStop(0.12, 'rgba(218, 178, 92, 0.92)');
  stripeGrad.addColorStop(0.88, 'rgba(218, 178, 92, 0.92)');
  stripeGrad.addColorStop(1, 'rgba(218, 178, 92, 0.0)');
  lctx.fillStyle = stripeGrad;
  lctx.fillRect(16, 178, 480, 12);
  lctx.fillStyle = 'rgba(24, 30, 26, 0.85)';
  lctx.fillRect(28, 194, 456, 5);

  // Park Ranger Shield Crest
  lctx.save();
  lctx.translate(105, 108);
  lctx.fillStyle = '#1b2720';
  lctx.strokeStyle = '#e5be69';
  lctx.lineWidth = 5;
  lctx.beginPath();
  lctx.moveTo(0, -48);
  lctx.lineTo(38, -32);
  lctx.lineTo(34, 14);
  lctx.quadraticCurveTo(0, 48, 0, 52);
  lctx.quadraticCurveTo(0, 48, -34, 14);
  lctx.lineTo(-38, -32);
  lctx.closePath();
  lctx.fill();
  lctx.stroke();

  // Pine tree emblem inside shield
  lctx.fillStyle = '#e5be69';
  lctx.beginPath();
  lctx.moveTo(0, -28);
  lctx.lineTo(18, -2);
  lctx.lineTo(9, -2);
  lctx.lineTo(22, 20);
  lctx.lineTo(-22, 20);
  lctx.lineTo(-9, -2);
  lctx.lineTo(-18, -2);
  lctx.closePath();
  lctx.fill();
  lctx.fillRect(-3.5, 20, 7, 12);
  lctx.restore();

  // Crisp Park Service Typography
  lctx.fillStyle = '#f2e8cf';
  lctx.font = 'bold 34px "Trebuchet MS", sans-serif';
  lctx.fillText('VERDANT REACH', 166, 98);
  lctx.fillStyle = '#e5be69';
  lctx.font = 'bold 21px monospace';
  lctx.fillText('WILDLIFE INSPECTOR · 4x4', 168, 130);
  lctx.fillStyle = '#c8d6cc';
  lctx.font = 'bold 17px monospace';
  lctx.fillText('UNIT 04 // PARK PATROL', 168, 158);

  const liveryMap = new THREE.CanvasTexture(livery.c);
  liveryMap.colorSpace = THREE.SRGBColorSpace;

  // 4. Stamped Park Service License Plate
  const plate = mkCanvas(256, 128);
  const pctx = plate.ctx;
  pctx.fillStyle = '#e7e2cf';
  pctx.fillRect(0, 0, 256, 128);
  pctx.strokeStyle = '#244732';
  pctx.lineWidth = 10;
  pctx.strokeRect(8, 8, 240, 112);
  pctx.fillStyle = '#244732';
  pctx.fillRect(14, 14, 228, 24);
  pctx.fillStyle = '#f0d27a';
  pctx.font = 'bold 14px sans-serif';
  pctx.textAlign = 'center';
  pctx.fillText('PARK SERVICE · GOVT', 128, 31);
  pctx.fillStyle = '#18241d';
  pctx.font = 'bold 48px monospace';
  pctx.fillText('VRP·04X', 128, 92);
  // Mounting bolt heads
  pctx.fillStyle = '#757d79';
  for (const [bx, by] of [
    [32, 26],
    [224, 26],
  ]) {
    pctx.beginPath();
    pctx.arc(bx, by, 5, 0, Math.PI * 2);
    pctx.fill();
  }
  const plateMap = new THREE.CanvasTexture(plate.c);
  plateMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Illuminated Dashboard Cluster & GPS Screen
  const dash = mkCanvas(512, 128);
  const dctx = dash.ctx;
  dctx.fillStyle = '#0d1210';
  dctx.fillRect(0, 0, 512, 128);
  // Speedometer & Tachometer rings
  for (const [cx, lbl] of [
    [96, 'KM/H'],
    [206, 'RPM'],
  ] as const) {
    dctx.strokeStyle = '#38d996';
    dctx.lineWidth = 5;
    dctx.beginPath();
    dctx.arc(cx, 68, 40, Math.PI * 0.8, Math.PI * 2.2);
    dctx.stroke();
    dctx.strokeStyle = '#ff6b42';
    dctx.lineWidth = 3;
    dctx.beginPath();
    dctx.moveTo(cx, 68);
    dctx.lineTo(cx + 22, 46);
    dctx.stroke();
    dctx.fillStyle = '#d8f5e5';
    dctx.font = 'bold 13px monospace';
    dctx.textAlign = 'center';
    dctx.fillText(lbl, cx, 94);
  }
  // Center Navigation Screen
  dctx.fillStyle = '#102920';
  dctx.fillRect(284, 18, 198, 92);
  dctx.strokeStyle = '#2fa876';
  dctx.lineWidth = 3;
  dctx.strokeRect(284, 18, 198, 92);
  dctx.fillStyle = '#4ef2ab';
  dctx.font = 'bold 16px monospace';
  dctx.textAlign = 'left';
  dctx.fillText('GPS: PARK PATROL', 298, 44);
  dctx.fillStyle = '#f5c65c';
  dctx.font = '13px monospace';
  dctx.fillText('4WD LOCK: ACTIVE', 298, 70);
  dctx.fillText('TERRAIN: FOREST', 298, 92);

  const dashMap = new THREE.CanvasTexture(dash.c);
  dashMap.colorSpace = THREE.SRGBColorSpace;

  return { tireTreadMap, tireBumpMap, tireSidewallMap, liveryMap, plateMap, dashMap };
}

/**
 * Builds a single museum-grade off-road mud-terrain wheel:
 * - Sculpted LatheGeometry rubber tire with rounded sidewalls + tread texture
 * - Textured white-lettered sidewall discs on both faces
 * - Deep-dish gunmetal 5-spoke split alloy rim + outer beadlock ring with 12 silver bolts
 * - Perforated steel brake disc + crimson caliper visible behind spokes
 */
function buildOffRoadWheelAssembly(
  mats: {
    tireTreadMat: THREE.Material;
    tireSideMat: THREE.Material;
    rimAlloyMat: THREE.Material;
    beadlockMat: THREE.Material;
    chromeMat: THREE.Material;
    brakeRotorMat: THREE.Material;
    caliperMat: THREE.Material;
  },
  isLeftSide: boolean,
  isSpare = false,
): THREE.Group {
  const wheelGroup = new THREE.Group();
  const tireR = isSpare ? 0.44 : 0.49;
  const tireW = isSpare ? 0.31 : 0.38;
  const rimR = tireR * 0.56;

  // 1. Contoured Tire Tread Barrel (Cylinder with beveled rounded shoulders via LatheGeometry)
  const halfW = tireW * 0.5;
  const profile = [
    new THREE.Vector2(rimR * 0.96, -halfW * 0.86),
    new THREE.Vector2(tireR * 0.92, -halfW),
    new THREE.Vector2(tireR * 0.99, -halfW * 0.78),
    new THREE.Vector2(tireR, -halfW * 0.35),
    new THREE.Vector2(tireR, halfW * 0.35),
    new THREE.Vector2(tireR * 0.99, halfW * 0.78),
    new THREE.Vector2(tireR * 0.92, halfW),
    new THREE.Vector2(rimR * 0.96, halfW * 0.86),
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 28);
  tireGeo.rotateZ(Math.PI / 2); // Align rotational axle with X axis!
  const tireMesh = new THREE.Mesh(tireGeo, mats.tireTreadMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheelGroup.add(tireMesh);

  // 2. White-Lettered Sidewall Annulus Rings (Outer & Inner faces)
  const sidewallGeo = new THREE.RingGeometry(rimR * 0.96, tireR * 0.95, 28);
  const outerSign = isLeftSide ? -1 : 1;
  for (const s of [-1, 1]) {
    const sw = new THREE.Mesh(sidewallGeo, mats.tireSideMat);
    sw.position.x = s * (halfW * 0.96);
    sw.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    wheelGroup.add(sw);
  }

  // 3. Deep-Dish Alloy Wheel Barrel
  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, tireW * 0.88, 22, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, mats.rimAlloyMat);
  wheelGroup.add(barrel);

  // Inner backing disc so wheel is never hollow when viewed from angles
  const backDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, 0.04, 20),
    mats.rimAlloyMat,
  );
  backDisc.rotation.z = Math.PI / 2;
  backDisc.position.x = -outerSign * (halfW * 0.35);
  wheelGroup.add(backDisc);

  // 4. Outer Beadlock Ring + 10 Silver Bolts
  const beadlock = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.96, 0.024, 8, 24), mats.beadlockMat);
  beadlock.rotation.y = Math.PI / 2;
  beadlock.position.x = outerSign * (halfW * 0.78);
  wheelGroup.add(beadlock);

  const boltGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.02, 6);
  boltGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, mats.chromeMat);
    bolt.position.set(
      outerSign * (halfW * 0.84),
      Math.sin(a) * (rimR * 0.95),
      Math.cos(a) * (rimR * 0.95),
    );
    wheelGroup.add(bolt);
  }

  // 5. Split 5-Spoke Sculpted Alloy Rim Spokes (10 tapered machined silver-alloy struts in 5 twin pairs!)
  const spokeGeo = new THREE.BoxGeometry(0.052, rimR * 0.88, 0.044);
  for (let i = 0; i < 5; i++) {
    const baseA = (i / 5) * Math.PI * 2;
    for (const pairOff of [-0.14, 0.14]) {
      const a = baseA + pairOff;
      const spoke = new THREE.Mesh(spokeGeo, mats.beadlockMat);
      spoke.position.set(
        outerSign * (halfW * 0.56),
        Math.sin(a) * (rimR * 0.46),
        Math.cos(a) * (rimR * 0.46),
      );
      spoke.rotation.x = -a + Math.PI / 2;
      wheelGroup.add(spoke);
    }
  }

  // 6. Center Locking 4x4 Hub Cap + 5 Lug Nuts
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.09, 12), mats.chromeMat);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = outerSign * (halfW * 0.56);
  wheelGroup.add(hub);

  const capTip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.04, 10), mats.caliperMat);
  capTip.rotation.z = Math.PI / 2;
  capTip.position.x = outerSign * (halfW * 0.66);
  wheelGroup.add(capTip);

  // 7. Perforated Brake Rotor & Crimson Caliper visible behind spokes (skip on spare tire)
  if (!isSpare) {
    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(rimR * 0.72, rimR * 0.72, 0.025, 20),
      mats.brakeRotorMat,
    );
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = outerSign * (halfW * 0.14);
    wheelGroup.add(rotor);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.095), mats.caliperMat);
    caliper.position.set(outerSign * (halfW * 0.15), 0.08, -rimR * 0.48);
    wheelGroup.add(caliper);
  }

  return wheelGroup;
}

/**
 * Helper to create a curved tubular steel bar from 3D control points
 */
function createSteelTube(
  points: [number, number, number][],
  radius: number,
  mat: THREE.Material,
  tubularSegs = 20,
  radialSegs = 8,
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

/**
 * NEXT-LEVEL HIGH-GRAPHIC 3D OFF-ROAD 4x4 EXPEDITION RANGER SUV
 * Multi-layered procedural automotive craftsmanship:
 * - Sculpted ExtrudeGeometry beveled body shell with real circular wheel-arch cutouts
 * - Metallic clearcoat olive paint, matte black armor cladding, brushed steel & crimson accents
 * - 7-slot honeycomb front grille, dual halo LED projector headlights, steel bullbar + electric winch
 * - Full visible 3D cabin interior (bucket seats, steering wheel, glowing dash/GPS, transfer levers)
 * - Tubular roof expedition rack with 6-pod LED lightbar, orange recovery boards, cargo case & awning
 * - Raised A-pillar river-crossing snorkel, rock sliders, whip antenna, dual exhaust & spare tire carrier
 * - Visible undercarriage ladder frame, differential axles, coil springs & 5-spoke beadlock mud tires!
 */
export function buildNextLevelRangerRover(
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): RoverVisualRig {
  const group = new THREE.Group();
  const rTex = createRoverTextures();

  // =========================================================================
  // 1. RICH VARIED AUTOMOTIVE PBR MATERIAL PALETTE (Clearcoat, Matte, Chrome, Glass)
  // =========================================================================
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x354d3c, // Deep metallic tactical forest olive
    roughness: 0.28,
    metalness: 0.42,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
  });
  const roofPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xdfd8c6, // Classic safari expedition alpine cream roof contrast!
    roughness: 0.32,
    metalness: 0.18,
    clearcoat: 0.78,
    clearcoatRoughness: 0.2,
  });
  const matteArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e1c, // Heavy textured powder-coated off-road steel & fender cladding
    roughness: 0.84,
    metalness: 0.22,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x3a403d,
    roughness: 0.34,
    metalness: 0.78,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xbac3be,
    roughness: 0.26,
    metalness: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6ece8,
    roughness: 0.14,
    metalness: 0.95,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x162429,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.56,
  });
  const interiorLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c22, // Rich saddle tan expedition leather seats
    roughness: 0.74,
    metalness: 0.05,
  });
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rTex.dashMap,
    emissive: 0x2fd18e,
    emissiveMap: rTex.dashMap,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const redAccentMat = new THREE.MeshStandardMaterial({
    color: 0xcf2b20, // Recovery shackles, brake calipers, coil springs, jerrycan
    roughness: 0.34,
    metalness: 0.38,
  });
  const orangeTractionMat = new THREE.MeshStandardMaterial({
    color: 0xe66a1c, // Maxtrax orange recovery boards
    roughness: 0.58,
    metalness: 0.08,
  });
  const headlightLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffe8b0,
    emissiveIntensity: 1.8,
    roughness: 0.1,
    metalness: 0.1,
  });
  const amberLampMat = new THREE.MeshStandardMaterial({
    color: 0xffa629,
    emissive: 0xff8c14,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xd9251c,
    emissive: 0xff2214,
    emissiveIntensity: 1.35,
    roughness: 0.16,
  });
  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7f5,
    emissive: 0xdbe6e0,
    emissiveIntensity: 0.45,
    roughness: 0.15,
  });

  // =========================================================================
  // 2. SCULPTED BEVELED AUTOMOTIVE BODY SHELL (ExtrudeGeometry with wheel wells!)
  // =========================================================================
  // Draw side profile in 2D (x = -z so +X is front -> rotated -PI/2 around Y maps +X to -Z!)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.12, 0.76); // Rear bottom corner
  bodyShape.lineTo(-1.95, 0.76);
  // Rear wheel arch cutout (center at z = +1.36 -> x2d = -1.36)
  bodyShape.absarc(-1.36, 0.56, 0.59, Math.PI - 0.34, 0.34, true);
  // Rocker sill between axles
  bodyShape.lineTo(0.83, 0.72);
  // Front wheel arch cutout (center at z = -1.42 -> x2d = +1.42)
  bodyShape.absarc(1.42, 0.56, 0.59, Math.PI - 0.34, 0.34, true);
  bodyShape.lineTo(2.12, 0.82); // Front lower apron
  bodyShape.lineTo(2.16, 1.36); // Front nose grille face
  bodyShape.quadraticCurveTo(2.14, 1.54, 1.96, 1.57); // Rounded hood nose
  bodyShape.lineTo(0.64, 1.62); // Sloped sculpted hood to windshield cowl
  bodyShape.lineTo(0.56, 1.54); // Beltline step
  bodyShape.lineTo(-2.06, 1.55); // Long side beltline to rear tailgate
  bodyShape.quadraticCurveTo(-2.15, 1.54, -2.16, 1.38);
  bodyShape.closePath();

  const bodyWidth = 1.96;
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: bodyWidth,
    bevelEnabled: true,
    bevelThickness: 0.065,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 16,
  });
  // Center extruded width along X, align 2D +X with vehicle forward (-Z)
  bodyGeo.translate(0, 0, -bodyWidth * 0.5);
  bodyGeo.rotateY(Math.PI / 2);
  const mainBody = new THREE.Mesh(bodyGeo, bodyPaintMat);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Sculpted Raised Power-Dome Hood with Recessed Heat Extractor Louvers
  const hoodDomeShape = new THREE.Shape();
  hoodDomeShape.moveTo(-0.56, -0.58);
  hoodDomeShape.lineTo(0.56, -0.58);
  hoodDomeShape.lineTo(0.46, 0.62);
  hoodDomeShape.lineTo(-0.46, 0.62);
  hoodDomeShape.closePath();
  const hoodDomeGeo = new THREE.ExtrudeGeometry(hoodDomeShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  hoodDomeGeo.rotateX(-Math.PI / 2);
  const hoodDome = new THREE.Mesh(hoodDomeGeo, bodyPaintMat);
  hoodDome.position.set(0, 1.57, -1.32);
  hoodDome.rotation.x = 0.035;
  hoodDome.castShadow = true;
  group.add(hoodDome);

  // Dual recessed matte black hood vents + stainless steel hood hold-down latches
  for (const vx of [-0.34, 0.34]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.42), matteArmorMat);
    vent.position.set(vx, 1.675, -1.32);
    vent.rotation.x = 0.035;
    group.add(vent);
    for (let s = 0; s < 4; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.035), gunmetalMat);
      slat.position.set(vx, 1.69, -1.46 + s * 0.095);
      group.add(slat);
    }
  }
  for (const lx of [-0.94, 0.94]) {
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), matteArmorMat);
    latch.position.set(lx, 1.48, -1.86);
    group.add(latch);
  }

  // Sculpted Side Character Crease Trim + Wildlife Inspector Side Door Livery Decals
  const liveryMat = new THREE.MeshStandardMaterial({
    map: rTex.liveryMap,
    transparent: true,
    roughness: 0.35,
    metalness: 0.15,
    depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const doorDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.74), liveryMat);
    doorDecal.position.set(side * 1.055, 1.15, 0.02);
    doorDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(doorDecal);

    // Lower matte body side armor molding strip
    const sideMold = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 1.65), matteArmorMat);
    sideMold.position.set(side * 1.04, 0.84, -0.02);
    group.add(sideMold);

    // Front & rear recessed black door handles
    for (const hz of [-0.26, 0.72]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.19), matteArmorMat);
      handle.position.set(side * 1.055, 1.4, hz);
      group.add(handle);
    }

    // Rear quarter fuel filler door (left side) / tactical badge (right side)
    if (side === -1) {
      const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 14), gunmetalMat);
      fuelCap.rotation.z = Math.PI / 2;
      fuelCap.position.set(-1.045, 1.28, 1.72);
      group.add(fuelCap);
    }
  }

  // =========================================================================
  // 3. GREENHOUSE CABIN PILLARS, SAFARI CONTRAST ROOF & PANORAMIC GLASS
  // =========================================================================
  // Slanted Front A-Pillars
  for (const sx of [-0.9, 0.9]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.88, 0.11), bodyPaintMat);
    aPillar.position.set(sx, 1.94, -0.45);
    aPillar.rotation.x = -0.34;
    aPillar.castShadow = true;
    group.add(aPillar);

    // Thick B-Pillar (between front and rear doors)
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.84, 0.14), matteArmorMat);
    bPillar.position.set(sx, 1.96, 0.34);
    bPillar.castShadow = true;
    group.add(bPillar);

    // C-Pillar (between rear door and cargo window)
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.84, 0.14), bodyPaintMat);
    cPillar.position.set(sx, 1.96, 1.2);
    cPillar.castShadow = true;
    group.add(cPillar);

    // Sculpted Rear D-Pillar
    const dPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.84, 0.18), bodyPaintMat);
    dPillar.position.set(sx, 1.96, 2.0);
    dPillar.rotation.x = 0.08;
    dPillar.castShadow = true;
    group.add(dPillar);
  }

  // Windshield Header & Rear Tailgate Upper Frame
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.12), bodyPaintMat);
  frontHeader.position.set(0, 2.33, -0.31);
  group.add(frontHeader);

  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.12), bodyPaintMat);
  rearHeader.position.set(0, 2.33, 2.04);
  group.add(rearHeader);

  // Classic Contrasting Safari Cream Beveled Roof Cap
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.92, -1.18);
  roofShape.lineTo(0.92, -1.18);
  roofShape.lineTo(0.88, 1.18);
  roofShape.lineTo(-0.88, 1.18);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  roofGeo.rotateX(-Math.PI / 2);
  const roofCap = new THREE.Mesh(roofGeo, roofPaintMat);
  roofCap.position.set(0, 2.35, 0.86);
  roofCap.castShadow = true;
  roofCap.receiveShadow = true;
  group.add(roofCap);

  // Panoramic Tinted Glass Panels (Recessed slightly inside pillars so pillars frame them!)
  // Raked Front Windshield (low-glare inside view so Cockpit Cam is crystal clear)
  const frontGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1a2c30,
    roughness: 0.85,
    metalness: 0.0,
    transparent: true,
    opacity: 0.14,
  });
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.82), frontGlassMat);
  windshield.position.set(0, 1.94, -0.44);
  windshield.rotation.x = -0.34;
  windshield.rotation.y = Math.PI;
  group.add(windshield);
  // Inner backface for windshield visibility from behind without specular flashbang
  const windshieldBack = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.82), frontGlassMat);
  windshieldBack.position.set(0, 1.94, -0.435);
  windshieldBack.rotation.x = -0.34;
  group.add(windshieldBack);

  // Twin Front Windshield Wipers
  for (const wx of [-0.36, 0.28]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.025), matteArmorMat);
    wiper.position.set(wx, 1.62, -0.58);
    wiper.rotation.z = 0.14;
    group.add(wiper);
  }

  // Left & Right Side Window Panes
  for (const side of [-1, 1]) {
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 0.72), glassMat);
    sideGlass.position.set(side * 0.915, 1.96, 0.82);
    sideGlass.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(sideGlass);
  }

  // Rear Cargo Glass Window
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.72), glassMat);
  rearGlass.position.set(0, 1.96, 2.04);
  group.add(rearGlass);

  // =========================================================================
  // 4. FULL VISIBLE 3D INTERIOR CABIN (Seats, Steering Wheel, Glowing Dash)
  // =========================================================================
  const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, 2.45), matteArmorMat);
  interiorFloor.position.set(0, 0.96, 0.78);
  group.add(interiorFloor);

  // Sculpted Dashboard + Illuminated Speedometer/GPS Instrument Panel
  const dashBody = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.34, 0.42), matteArmorMat);
  dashBody.position.set(0, 1.48, -0.26);
  group.add(dashBody);

  const dashScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.22), dashMat);
  dashScreen.position.set(0, 1.54, -0.045);
  group.add(dashScreen);

  // Center Console + Gear Shifter
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 1.15), matteArmorMat);
  consoleBox.position.set(0, 1.2, 0.34);
  group.add(consoleBox);

  const shifter = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 8), chromeMat);
  shifter.position.set(-0.04, 1.48, 0.12);
  shifter.rotation.x = 0.18;
  group.add(shifter);

  // Driver Steering Wheel (Left-Hand Drive)
  const steerWheelGroup = new THREE.Group();
  steerWheelGroup.position.set(-0.44, 1.56, 0.04);
  steerWheelGroup.rotation.x = -0.35;
  const steerRim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 20), matteArmorMat);
  const steerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10), gunmetalMat);
  steerHub.rotation.x = Math.PI / 2;
  steerWheelGroup.add(steerRim, steerHub);
  group.add(steerWheelGroup);

  // Front Bucket Seats (Saddle Leather with Bolsters & Headrests) + Rear Bench
  for (const sx of [-0.46, 0.46]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.52), interiorLeatherMat);
    cushion.position.set(sx, 1.18, 0.42);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.14), interiorLeatherMat);
    backrest.position.set(sx, 1.52, 0.64);
    backrest.rotation.x = 0.16;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.11), interiorLeatherMat);
    headrest.position.set(sx, 1.94, 0.7);
    group.add(cushion, backrest, headrest);
  }
  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.16, 0.54), interiorLeatherMat);
  rearBench.position.set(0, 1.2, 1.32);
  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.56, 0.15), interiorLeatherMat);
  rearBack.position.set(0, 1.54, 1.56);
  rearBack.rotation.x = 0.12;
  group.add(rearBench, rearBack);

  // =========================================================================
  // 5. FRONT GRILLE, DUAL HALO LED HEADLIGHTS, STEEL BULLBAR & ELECTRIC WINCH
  // =========================================================================
  // Recessed Matte Black 7-Slot Front Radiator Grille
  const grilleBezel = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.46, 0.1), matteArmorMat);
  grilleBezel.position.set(0, 1.26, -2.14);
  group.add(grilleBezel);

  for (let i = -3; i <= 3; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.06), gunmetalMat);
    slot.position.set(i * 0.135, 1.26, -2.18);
    group.add(slot);
  }
  // Chrome horizontal accent bar across nose
  const noseEmblemBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.04), chromeMat);
  noseEmblemBar.position.set(0, 1.49, -2.16);
  group.add(noseEmblemBar);

  // Dual Round Projector Headlights with Glowing LED Halo Rings + Amber Turn Signals
  const headlightMeshes: THREE.Mesh[] = [];
  for (const hx of [-0.69, 0.69]) {
    // Chrome recessed housing
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.09, 18), chromeMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(hx, 1.28, -2.17);
    group.add(bezel);

    // Glowing LED projector lens
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.135, 0.05, 16),
      headlightLensMat.clone(),
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(hx, 1.28, -2.2);
    group.add(lens);
    headlightMeshes.push(lens);

    // Outer Halo DRL Ring
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 8, 20), headlightLensMat.clone());
    halo.position.set(hx, 1.28, -2.225);
    group.add(halo);
    headlightMeshes.push(halo);

    // Corner Amber Turn Signal Strip
    const amber = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.07), amberLampMat);
    amber.position.set(hx + Math.sign(hx) * 0.21, 1.28, -2.14);
    group.add(amber);
  }

  // Heavy-Duty Sculpted Steel Front Off-Road Bumper + Brushed Aluminum Skid Plate
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.28, 0.34), matteArmorMat);
  frontBumper.position.set(0, 0.82, -2.26);
  frontBumper.castShadow = true;
  group.add(frontBumper);

  // Angled Bumper Wing Ends
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), matteArmorMat);
    wing.position.set(side * 1.02, 0.83, -2.15);
    wing.rotation.y = side * 0.42;
    group.add(wing);

    // Recessed Bumper LED Fog Lamp
    const fogLamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.05, 12),
      headlightLensMat.clone(),
    );
    fogLamp.rotation.x = Math.PI / 2;
    fogLamp.position.set(side * 0.72, 0.82, -2.42);
    group.add(fogLamp);
    headlightMeshes.push(fogLamp);

    // Red Forged Steel Recovery Tow Shackle (D-Ring)
    const shackleMount = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.1), matteArmorMat);
    shackleMount.position.set(side * 0.48, 0.78, -2.44);
    const shackleRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 8, 14), redAccentMat);
    shackleRing.position.set(side * 0.48, 0.74, -2.49);
    shackleRing.rotation.y = Math.PI / 2;
    group.add(shackleMount, shackleRing);
  }

  // Brushed Aluminum Angled Front Bash Skid Plate
  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.46, 0.07), brushedSteelMat);
  skidPlate.position.set(0, 0.56, -2.06);
  skidPlate.rotation.x = -0.82;
  group.add(skidPlate);

  // Integrated Electric Off-Road Winch + Steel Cable Fairlead
  const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.38, 14), gunmetalMat);
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(0, 0.98, -2.3);
  const fairlead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), chromeMat);
  fairlead.position.set(0, 0.84, -2.44);
  const winchHook = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 6, 12), redAccentMat);
  winchHook.position.set(0, 0.84, -2.48);
  group.add(winchDrum, fairlead, winchHook);

  // Curved Tubular Steel Front Bullbar (TubeGeometry) + Twin Auxiliary Rally Lamps
  const bullbarArch = createSteelTube(
    [
      [-0.58, 0.9, -2.36],
      [-0.48, 1.44, -2.38],
      [0, 1.48, -2.4],
      [0.48, 1.44, -2.38],
      [0.58, 0.9, -2.36],
    ],
    0.036,
    matteArmorMat,
    24,
    8,
  );
  const bullbarCross = createSteelTube(
    [
      [-0.53, 1.16, -2.38],
      [0, 1.16, -2.4],
      [0.53, 1.16, -2.38],
    ],
    0.026,
    matteArmorMat,
    12,
    8,
  );
  group.add(bullbarArch, bullbarCross);

  for (const ax of [-0.24, 0.24]) {
    const auxShell = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.1, 14), matteArmorMat);
    auxShell.rotation.x = Math.PI / 2;
    auxShell.position.set(ax, 1.28, -2.35);
    const auxLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.088, 0.03, 14),
      headlightLensMat.clone(),
    );
    auxLens.rotation.x = Math.PI / 2;
    auxLens.position.set(ax, 1.28, -2.41);
    group.add(auxShell, auxLens);
    headlightMeshes.push(auxLens);
  }

  // Front Stamped License Plate
  const plateMat = new THREE.MeshStandardMaterial({
    map: rTex.plateMap,
    roughness: 0.35,
    metalness: 0.45,
  });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.02), plateMat);
  frontPlate.position.set(0, 0.72, -2.44);
  group.add(frontPlate);

  // =========================================================================
  // 6. BOLTED WIDE FENDER FLARES, ROCK SLIDERS, SNORKEL & WING MIRRORS
  // =========================================================================
  const wheelCoords: [number, number, boolean][] = [
    [-1.12, -1.42, true],
    [1.12, -1.42, true],
    [-1.12, 1.36, false],
    [1.12, 1.36, false],
  ];

  // Wide Bolted Matte-Black Wheel Arch Fender Flares hugging every wheel well!
  const flareGeo = new THREE.TorusGeometry(0.62, 0.085, 8, 18, Math.PI * 0.92);
  const rivetGeo = new THREE.SphereGeometry(0.015, 6, 6);
  for (const [wx, wz] of wheelCoords) {
    const side = Math.sign(wx);
    const flare = new THREE.Mesh(flareGeo, matteArmorMat);
    flare.rotation.y = Math.PI / 2;
    flare.rotation.x = -0.14;
    flare.scale.set(1.06, 1.0, 1.35);
    flare.position.set(side * 1.06, 0.58, wz);
    flare.castShadow = true;
    group.add(flare);

    // Exposed silver fender flare rivets
    for (let r = 0; r < 5; r++) {
      const a = 0.25 + (r / 4) * (Math.PI - 0.5);
      const rivet = new THREE.Mesh(rivetGeo, chromeMat);
      rivet.position.set(side * 1.14, 0.58 + Math.sin(a) * 0.62, wz + Math.cos(a) * 0.64);
      group.add(rivet);
    }

    // Rear mudflap behind each wheel
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.03), matteArmorMat);
    flap.position.set(side * 1.02, 0.44, wz + 0.58);
    group.add(flap);
  }

  // Tubular Steel Side Rock Sliders / Running Boards
  for (const side of [-1, 1]) {
    const sliderBar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.66, 10), matteArmorMat);
    sliderBar.rotation.x = Math.PI / 2;
    sliderBar.position.set(side * 1.14, 0.64, -0.02);
    const stepPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 1.54), gunmetalMat);
    stepPlate.position.set(side * 1.06, 0.66, -0.02);
    group.add(sliderBar, stepPlate);

    // Sculpted Side Wing Mirrors on Dual Arms
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), matteArmorMat);
    arm.position.set(side * 1.04, 1.62, -0.44);
    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), bodyPaintMat);
    mirrorCap.position.set(side * 1.16, 1.64, -0.42);
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.14), chromeMat);
    mirrorGlass.position.set(side * 1.16, 1.64, -0.348);
    group.add(arm, mirrorCap, mirrorGlass);
  }

  // River-Crossing Expedition Snorkel climbing the right A-pillar!
  const snorkelTube = createSteelTube(
    [
      [1.03, 1.38, -1.24],
      [1.08, 1.46, -0.82],
      [1.06, 1.64, -0.52],
      [1.02, 2.34, -0.3],
    ],
    0.055,
    matteArmorMat,
    22,
    10,
  );
  const snorkelHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.22), matteArmorMat);
  snorkelHead.position.set(1.02, 2.4, -0.35);
  const snorkelGrill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.02), gunmetalMat);
  snorkelGrill.position.set(1.02, 2.4, -0.465);
  group.add(snorkelTube, snorkelHead, snorkelGrill);

  // =========================================================================
  // 7. EXPEDITION ROOF RACK, 6-POD LED LIGHTBAR, RECOVERY BOARDS & CARGO GEAR
  // =========================================================================
  const rackY = 2.53;
  // Tubular Perimeter Roof Basket Frame
  const rackPerimeter = createSteelTube(
    [
      [-0.84, rackY, -0.18],
      [0.84, rackY, -0.18],
      [0.84, rackY, 1.94],
      [-0.84, rackY, 1.94],
      [-0.84, rackY, -0.18],
    ],
    0.026,
    matteArmorMat,
    36,
    8,
  );
  group.add(rackPerimeter);

  // Rack mounting feet & crossbars
  for (const rz of [-0.08, 0.45, 0.98, 1.5, 1.88]) {
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.68, 8), matteArmorMat);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, rackY - 0.03, rz);
    group.add(cross);
  }
  for (const fx of [-0.84, 0.84]) {
    for (const fz of [-0.05, 0.9, 1.85]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.08), matteArmorMat);
      foot.position.set(fx, rackY - 0.08, fz);
      group.add(foot);
    }
  }

  // Front Curved 6-Pod High-Power Roof LED Lightbar
  const lightbarHousing = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.12), matteArmorMat);
  lightbarHousing.position.set(0, 2.54, -0.26);
  group.add(lightbarHousing);
  for (let p = 0; p < 6; p++) {
    const px = -0.55 + p * 0.22;
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.068, 0.04),
      headlightLensMat.clone(),
    );
    pod.position.set(px, 2.54, -0.325);
    group.add(pod);
    headlightMeshes.push(pod);
  }

  // Orange Maxtrax Recovery Traction Boards strapped to left roof rack
  for (let b = 0; b < 2; b++) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 1.15), orangeTractionMat);
    board.position.set(-0.52, rackY + 0.01 + b * 0.042, 0.85);
    group.add(board);
  }

  // Rugged Waterproof Tactical Pelican Cargo Case + Spare Red Fuel Can on Roof
  const pelicanCase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.84), gunmetalMat);
  pelicanCase.position.set(0.32, rackY + 0.1, 1.18);
  pelicanCase.castShadow = true;
  group.add(pelicanCase);

  const roofCan = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.34), redAccentMat);
  roofCan.position.set(0.35, rackY + 0.08, 0.38);
  group.add(roofCan);

  // Rolled Expedition Side Canvas Awning Tube along right roof rail
  const awning = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 1.98, 10), matteArmorMat);
  awning.rotation.x = Math.PI / 2;
  awning.position.set(0.92, rackY - 0.04, 0.88);
  group.add(awning);

  // Flexible Whip CB Radio Antenna rising from rear left fender
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.014, 1.45, 6), matteArmorMat);
  antenna.position.set(-0.96, 2.25, 2.08);
  antenna.rotation.x = 0.14;
  group.add(antenna);

  // =========================================================================
  // 8. REAR TAILGATE, MULTI-ELEMENT LED TAILLIGHTS, BUMPER, EXHAUST & SPARE WHEEL
  // =========================================================================
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.26, 0.28), matteArmorMat);
  rearBumper.position.set(0, 0.78, 2.18);
  rearBumper.castShadow = true;
  group.add(rearBumper);

  // Twin Chrome Off-Road Exhaust Tips + Rear Recovery Hooks
  for (const ex of [-0.66, 0.66]) {
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.26, 12), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(ex, 0.62, 2.18);
    group.add(exhaust);

    const rearHook = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.016, 6, 12), redAccentMat);
    rearHook.position.set(ex * 0.65, 0.72, 2.33);
    rearHook.rotation.y = Math.PI / 2;
    group.add(rearHook);
  }

  // Multi-Element Vertical Expedition LED Taillight Clusters
  for (const tx of [-0.88, 0.88]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.09), matteArmorMat);
    housing.position.set(tx, 1.24, 2.16);
    const brakeLens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.04), taillightMat);
    brakeLens.position.set(tx, 1.33, 2.205);
    const indicatorLens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.04), amberLampMat);
    indicatorLens.position.set(tx, 1.15, 2.205);
    const revLens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.04), reverseLightMat);
    revLens.position.set(tx, 1.04, 2.205);
    group.add(housing, brakeLens, indicatorLens, revLens);
  }

  // Rear Stamped License Plate (cleanly positioned left of spare wheel, 100% unobstructed)
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.025), plateMat);
  rearPlate.position.set(-0.62, 1.05, 2.21);
  group.add(rearPlate);

  // Rear Door Steel Ladder on Right Rear Side
  for (const lx of [0.56, 0.82]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.38, 8), matteArmorMat);
    rail.position.set(lx, 1.72, 2.18);
    group.add(rail);
  }
  for (let r = 0; r < 5; r++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.26, 6), matteArmorMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0.69, 1.15 + r * 0.28, 2.19);
    group.add(rung);
  }

  // =========================================================================
  // 9. UNDERCARRIAGE LADDER CHASSIS, SOLID AXLES, COIL SPRINGS & 4x4 WHEELS
  // =========================================================================
  // Steel Ladder Frame Rails
  for (const fx of [-0.54, 0.54]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 3.85), matteArmorMat);
    rail.position.set(fx, 0.66, -0.02);
    group.add(rail);
  }

  // Front & Rear Solid Differential Axles + Red Coil Springs / Shock Absorbers
  for (const az of [-1.42, 1.36]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.05, 10), gunmetalMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.5, az);
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), gunmetalMat);
    diff.position.set(0.14, 0.5, az);
    group.add(axle, diff);

    for (const sx of [-0.76, 0.76]) {
      const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.42, 8), chromeMat);
      shock.position.set(sx, 0.72, az);
      const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.34, 10), redAccentMat);
      spring.position.set(sx, 0.72, az);
      group.add(shock, spring);
    }
  }

  // Wheel Materials Bundle
  const wheelMats = {
    tireTreadMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rTex.tireTreadMap,
      bumpMap: rTex.tireBumpMap,
      bumpScale: 0.045,
      roughness: 0.9,
      metalness: 0.06,
    }),
    tireSideMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rTex.tireSidewallMap,
      roughness: 0.86,
      metalness: 0.05,
    }),
    rimAlloyMat: gunmetalMat,
    beadlockMat: brushedSteelMat,
    chromeMat,
    brakeRotorMat: brushedSteelMat,
    caliperMat: redAccentMat,
  };

  // Full-Size Matching 5-Spoke Beadlock Spare Tire Mounted on Rear Swing Carrier!
  const spareCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.22), matteArmorMat);
  spareCarrier.position.set(-0.02, 1.24, 2.24);
  group.add(spareCarrier);

  const spareWheel = buildOffRoadWheelAssembly(wheelMats, false, true);
  spareWheel.rotation.y = -Math.PI / 2; // Point outer alloy rim face directly rearward (+Z)
  spareWheel.position.set(-0.02, 1.28, 2.4);
  group.add(spareWheel);

  // 4 Articulated Steerable & Spinning Wheels
  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];

  for (const [wx, wz, isFront] of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.49, wz);

    const wheelGroup = buildOffRoadWheelAssembly(wheelMats, wx < 0, false);
    pivot.add(wheelGroup);
    group.add(pivot);

    wheels.push(wheelGroup);
    if (isFront) frontSteerPivots.push(pivot);
  }

  // =========================================================================
  // 10. REAL HEADLIGHT SPOTLIGHT BEAM + GROUND CONTACT SHADOW
  // =========================================================================
  let headlightSpot: THREE.SpotLight | null = null;
  if (!isSoftwareGl) {
    headlightSpot = new THREE.SpotLight(0xfff1cc, 0, 52, Math.PI / 4.6, 0.52, 1.45);
    headlightSpot.position.set(0, 1.45, -2.25);
    headlightSpot.target.position.set(0, 0.35, -22);
    group.add(headlightSpot);
    group.add(headlightSpot.target);
  }

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 5.5),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  group.add(shadowPlane);

  return { group, wheels, frontSteerPivots, headlightMeshes, headlightSpot };
}
