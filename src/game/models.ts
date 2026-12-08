import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { BiomeId, PropKind } from './types';
import { BIOME_ACCENTS } from './worldMath';
import { buildNextLevelRangerRover } from './roverModel';

export interface RoverVisualRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  headlightMeshes: THREE.Mesh[];
  headlightSpot: THREE.SpotLight | null;
}

export interface BeaconVisualRig {
  group: THREE.Group;
  ring: THREE.Mesh;
  crystal: THREE.Mesh;
  beam: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

export interface LaptopViewmodelRig {
  group: THREE.Group;
  lidPivot: THREE.Group;
  screenMat: THREE.MeshStandardMaterial;
}

/**
 * 1. Central Hero Landmark: Ranger Lookout Tower (10-part composite timber structure)
 * Framed directly in the initial spawn camera vista.
 */
export function buildRangerWatchtower(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBumpMap,
    bumpScale: 0.06,
    roughness: 0.84,
    metalness: 0.04,
  });

  const darkBeamMat = new THREE.MeshStandardMaterial({
    color: 0x4b3523,
    bumpMap: textures.woodPlankBumpMap,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.05,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x2d4a3a,
    roughness: 0.52,
    metalness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8cc2d9,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: 0.72,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8d979c,
    roughness: 0.34,
    metalness: 0.82,
  });

  // Stone foundation piers
  const pierGeo = new THREE.BoxGeometry(0.95, 1.4, 0.95);
  const pierMat = new THREE.MeshStandardMaterial({
    color: 0xd0d4d0,
    map: textures.cliffRockMap,
    bumpMap: textures.rockBumpMap,
    bumpScale: 0.12,
    roughness: 0.92,
  });

  const postOffsets: [number, number][] = [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ];

  // 4 corner structural stilts + stone footing
  const stiltGeo = new THREE.BoxGeometry(0.42, 9.2, 0.42);
  for (const [px, pz] of postOffsets) {
    const pier = new THREE.Mesh(pierGeo, pierMat);
    pier.position.set(px, 0.45, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);

    const stilt = new THREE.Mesh(stiltGeo, darkBeamMat);
    stilt.position.set(px, 5.0, pz);
    stilt.castShadow = true;
    stilt.receiveShadow = true;
    group.add(stilt);
  }

  // Cross-bracing on two levels
  const braceGeo = new THREE.BoxGeometry(0.18, 6.2, 0.18);
  for (const side of [-2.4, 2.4]) {
    for (const dir of [-1, 1]) {
      const b1 = new THREE.Mesh(braceGeo, darkBeamMat);
      b1.position.set(0, 4.7, side);
      b1.rotation.z = dir * 0.62;
      group.add(b1);

      const b2 = new THREE.Mesh(braceGeo, darkBeamMat);
      b2.position.set(side, 4.7, 0);
      b2.rotation.x = dir * 0.62;
      group.add(b2);
    }
  }

  // Elevated observation deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 7.2), timberMat);
  deck.position.set(0, 9.4, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Deck safety railings
  const railGeoH = new THREE.BoxGeometry(7.1, 0.14, 0.14);
  const railGeoZ = new THREE.BoxGeometry(0.14, 0.14, 7.1);
  for (const h of [10.1, 10.6]) {
    for (const s of [-3.45, 3.45]) {
      const rx = new THREE.Mesh(railGeoH, darkBeamMat);
      rx.position.set(0, h, s);
      group.add(rx);

      const rz = new THREE.Mesh(railGeoZ, darkBeamMat);
      rz.position.set(s, h, 0);
      group.add(rz);
    }
  }

  // Observation cabin lower wood wall + upper panoramic glass band
  const cabinBase = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.4, 4.6), timberMat);
  cabinBase.position.set(0, 10.3, 0);
  cabinBase.castShadow = true;
  group.add(cabinBase);

  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(4.48, 1.5, 4.48), glassMat);
  cabinGlass.position.set(0, 11.7, 0);
  group.add(cabinGlass);

  // Corner window mullions
  const mullionGeo = new THREE.BoxGeometry(0.26, 1.6, 0.26);
  for (const [mx, mz] of [
    [-2.25, -2.25],
    [2.25, -2.25],
    [-2.25, 2.25],
    [2.25, 2.25],
  ]) {
    const mul = new THREE.Mesh(mullionGeo, darkBeamMat);
    mul.position.set(mx, 11.7, mz);
    group.add(mul);
  }

  // Overhanging pyramid metal roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.6, 4), roofMat);
  roof.position.set(0, 13.75, 0);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);

  // Tall steel communications mast + glowing amber aviation beacon
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 6.2, 8), steelMat);
  mast.position.set(0, 17.6, 0);
  group.add(mast);

  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.1), steelMat);
  crossBar.position.set(0, 19.2, 0);
  group.add(crossBar);

  const beaconLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff7722,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );
  beaconLight.position.set(0, 20.8, 0);
  group.add(beaconLight);

  // Ground wooden signpost & crate deck at base
  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.28, 6.2), timberMat);
  deckBase.position.set(0, 0.14, 0);
  deckBase.receiveShadow = true;
  group.add(deckBase);

  // Exterior climbable wooden ladder rails + 18 rungs leading up to observation deck
  const railGeo = new THREE.BoxGeometry(0.11, 9.6, 0.11);
  for (const lx of [-1.75, -0.85]) {
    const rail = new THREE.Mesh(railGeo, darkBeamMat);
    rail.position.set(lx, 4.9, 2.75);
    group.add(rail);
  }
  const rungGeo = new THREE.BoxGeometry(0.92, 0.08, 0.09);
  for (let r = 0; r < 16; r++) {
    const rung = new THREE.Mesh(rungGeo, timberMat);
    rung.position.set(-1.3, 0.65 + r * 0.56, 2.75);
    group.add(rung);
  }

  // Interior Cabin Wood-Burning Stove (with glowing embers!) + Park Radio Desk
  const stoveMat = new THREE.MeshStandardMaterial({ color: 0x1d2022, roughness: 0.58, metalness: 0.72 });
  const stoveBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.85), stoveMat);
  stoveBody.position.set(-1.45, 10.15, -1.35);
  group.add(stoveBody);

  const stoveGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.32),
    new THREE.MeshBasicMaterial({ color: 0xff7b29 }),
  );
  stoveGlow.position.set(-1.45, 10.05, -0.91);
  group.add(stoveGlow);

  const fluePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 8), stoveMat);
  fluePipe.position.set(-1.45, 11.9, -1.35);
  group.add(fluePipe);

  // Radio Desk + Transceiver Unit inside cabin
  const radioDesk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.82, 0.75), timberMat);
  radioDesk.position.set(1.25, 10.0, -1.5);
  group.add(radioDesk);

  const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.42), stoveMat);
  radioBox.position.set(1.25, 10.58, -1.5);
  group.add(radioBox);

  const radioDial = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.14),
    new THREE.MeshBasicMaterial({ color: 0x56e38f }),
  );
  radioDial.position.set(1.25, 10.6, -1.28);
  group.add(radioDial);

  return group;
}

/**
 * 2. Alpine Weather Station (North-West Snow Peak Landmark)
 */
export function buildAlpineStation(textures: ProceduralTextures): {
  group: THREE.Group;
  turbine: THREE.Group;
} {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8ce,
    map: textures.cliffRockMap,
    bumpMap: textures.rockBumpMap,
    bumpScale: 0.12,
    roughness: 0.9,
  });
  const podMat = new THREE.MeshStandardMaterial({
    color: 0xd9612b, // High-visibility arctic expedition orange
    roughness: 0.36,
    metalness: 0.28,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xb9c5ce,
    roughness: 0.26,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9bd7f2,
    roughness: 0.1,
    metalness: 0.15,
    clearcoat: 1.0,
  });

  // Heavy concrete & rock plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 1.4, 8), stoneMat);
  plinth.position.y = 0.6;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // Octagonal insulated research pod
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 3.0, 8), podMat);
  pod.position.y = 2.75;
  pod.castShadow = true;
  pod.receiveShadow = true;
  group.add(pod);

  // Observation dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    glassMat,
  );
  dome.position.y = 4.2;
  group.add(dome);

  // Tall meteorological wind turbine mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 9.5, 10), metalMat);
  mast.position.set(3.2, 5.2, -1.5);
  mast.castShadow = true;
  group.add(mast);

  const turbine = new THREE.Group();
  turbine.position.set(3.2, 9.9, -1.15);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), podMat);
  turbine.add(hub);
  const bladeGeo = new THREE.BoxGeometry(0.24, 2.4, 0.06);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(bladeGeo, metalMat);
    const angle = (i * Math.PI * 2) / 3;
    blade.position.set(Math.cos(angle) * 1.15, Math.sin(angle) * 1.15, 0);
    blade.rotation.z = angle - Math.PI / 2;
    turbine.add(blade);
  }
  group.add(turbine);

  // Parabolic satellite dish
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.35),
    metalMat,
  );
  dish.position.set(-2.5, 4.9, 1.4);
  dish.rotation.set(-0.9, 0.5, 0);
  group.add(dish);

  return { group, turbine };
}

/**
 * 3. Autumn Canyon Stone Arch & Pavilion (North-East Autumn Landmark)
 */
export function buildAutumnCanyonArch(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();

  const mesaMat = new THREE.MeshStandardMaterial({
    color: 0xd99e7c,
    map: textures.cliffRockMap,
    bumpMap: textures.rockBumpMap,
    bumpScale: 0.14,
    roughness: 0.9,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBumpMap,
    bumpScale: 0.06,
    roughness: 0.82,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd17a,
    emissive: 0xff9a2e,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });

  // Left and right layered sandstone monolith pillars
  const leftPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.3, 8.8, 7), mesaMat);
  leftPillar.position.set(-4.6, 4.2, 0);
  leftPillar.rotation.z = -0.08;
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 8.8, 7), mesaMat);
  rightPillar.position.set(4.6, 4.2, 0);
  rightPillar.rotation.z = 0.08;
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;
  group.add(rightPillar);

  // Natural stone bridge lintel spanning top
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(11.6, 2.1, 3.0), mesaMat);
  lintel.position.set(0, 8.8, 0);
  lintel.castShadow = true;
  group.add(lintel);

  const capStone = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.1, 2.2), mesaMat);
  capStone.position.set(0, 10.2, 0);
  group.add(capStone);

  // Timber lookout platform & lantern posts underneath
  const platform = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 4.4), timberMat);
  platform.position.set(0, 0.18, 0);
  platform.receiveShadow = true;
  group.add(platform);

  for (const lx of [-2.8, 2.8]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.8, 0.24), timberMat);
    post.position.set(lx, 1.5, 1.8);
    group.add(post);

    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lanternMat);
    lantern.position.set(lx, 3.05, 1.8);
    group.add(lantern);
  }

  return group;
}

/**
 * 4. Tropical Coastal Pier & Pontoon Boat (South-East Lagoon Landmark)
 */
export function buildTropicalPier(textures: ProceduralTextures): {
  group: THREE.Group;
  boat: THREE.Group;
} {
  const group = new THREE.Group();

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBumpMap,
    bumpScale: 0.06,
    roughness: 0.84,
  });
  const pilingMat = new THREE.MeshStandardMaterial({
    color: 0x4e3927,
    bumpMap: textures.barkBumpMap,
    bumpScale: 0.08,
    roughness: 0.9,
  });
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xeae6dc,
    roughness: 0.32,
    metalness: 0.12,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x1e7d74,
    roughness: 0.72,
  });

  // Main wooden jetty walkway extending into the turquoise lagoon
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 12.5), timberMat);
  walkway.position.set(0, 0.85, 5.2);
  walkway.castShadow = true;
  walkway.receiveShadow = true;
  group.add(walkway);

  // Support pilings extending deep into water
  const pilingGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8);
  for (let z = 0; z <= 10.5; z += 3.5) {
    for (const x of [-1.45, 1.45]) {
      const piling = new THREE.Mesh(pilingGeo, pilingMat);
      piling.position.set(x, -0.45, z);
      group.add(piling);
    }
  }

  // Timber Tiki Shade Canopy at pier base
  for (const [px, pz] of [
    [-1.4, -1.6],
    [1.4, -1.6],
    [-1.4, 1.2],
    [1.4, 1.2],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.4, 7), pilingMat);
    post.position.set(px, 2.3, pz);
    group.add(post);
  }
  const shadeRoof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.35, 4), canopyMat);
  shadeRoof.position.set(0, 4.4, -0.2);
  shadeRoof.rotation.y = Math.PI / 4;
  shadeRoof.castShadow = true;
  group.add(shadeRoof);

  // Moored composite pontoon boat gently bobbing beside pier
  const boat = new THREE.Group();
  boat.position.set(4.1, 0.1, 9.2);
  const pontoonGeo = new THREE.CylinderGeometry(0.32, 0.32, 4.6, 10);
  pontoonGeo.rotateX(Math.PI / 2);
  for (const px of [-0.95, 0.95]) {
    const pontoon = new THREE.Mesh(pontoonGeo, hullMat);
    pontoon.position.set(px, 0.2, 0);
    boat.add(pontoon);
  }
  const boatDeck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 4.1), timberMat);
  boatDeck.position.set(0, 0.55, 0);
  boat.add(boatDeck);

  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.95, 0.75), hullMat);
  consoleBox.position.set(0, 1.1, -0.6);
  boat.add(consoleBox);

  const boatTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 2.3), canopyMat);
  boatTop.position.set(0, 2.25, 0.2);
  boat.add(boatTop);
  group.add(boat);

  return { group, boat };
}

/**
 * 5. Biome Telemetry Beacon (Interactive Scan Target — 1 per Biome)
 */
export function buildTelemetryBeacon(biome: BiomeId): BeaconVisualRig {
  const group = new THREE.Group();
  const accentHex = BIOME_ACCENTS[biome];

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x262e2a,
    roughness: 0.44,
    metalness: 0.76,
  });
  const trimMetal = new THREE.MeshStandardMaterial({
    color: 0xc2cbc4,
    roughness: 0.24,
    metalness: 0.88,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.6,
    roughness: 0.15,
    metalness: 0.2,
  });

  // Heavy hex base pad
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.45, 6), darkMetal);
  base.position.y = 0.22;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // 3 angled tripod legs
  const legGeo = new THREE.BoxGeometry(0.18, 2.4, 0.18);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(legGeo, trimMetal);
    leg.position.set(Math.cos(a) * 0.62, 1.35, Math.sin(a) * 0.62);
    leg.rotation.set(Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24);
    group.add(leg);
  }

  // Central telemetry spire
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 3.2, 10), darkMetal);
  spire.position.y = 1.85;
  group.add(spire);

  // Rotating orbital energy ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.08, 10, 28), trimMetal);
  ring.position.y = 3.55;
  group.add(ring);

  // Glowing core crystal
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crystalMat);
  crystal.position.y = 3.55;
  group.add(crystal);

  // Tall translucent skyline light pillar so players can spot biomes from afar!
  const beamMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.68, 42, 12, 1, true), beamMat);
  beam.position.y = 24;
  group.add(beam);

  return { group, ring, crystal, beam, crystalMat, beamMat };
}

/**
 * 6. Driveable Next-Level Off-Road 4x4 Expedition Ranger SUV
 */
export function buildRangerRover(
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): RoverVisualRig {
  return buildNextLevelRangerRover(textures, isSoftwareGl);
}

/**
 * 7. First-Person Rugged Field Laptop Viewmodel (7-part articulated device)
 */
export function buildLaptopViewmodel(textures: ProceduralTextures): LaptopViewmodelRig {
  const group = new THREE.Group();

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x262d28,
    roughness: 0.38,
    metalness: 0.78,
  });
  const bumperMat = new THREE.MeshStandardMaterial({
    color: 0x141816,
    roughness: 0.88,
    metalness: 0.1,
  });
  const keyMat = new THREE.MeshStandardMaterial({
    color: 0x1b221e,
    emissive: 0x2f6b47,
    emissiveIntensity: 0.45,
    roughness: 0.55,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.laptopScreenMap,
    emissive: 0x3b8c62,
    emissiveMap: textures.laptopScreenMap,
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.08,
  });

  // Base deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.28), chassisMat);
  group.add(base);

  // Rugged rubber corner guards
  for (const [cx, cz] of [
    [-0.2, -0.13],
    [0.2, -0.13],
    [-0.2, 0.13],
    [0.2, 0.13],
  ]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.034, 0.045), bumperMat);
    bumper.position.set(cx, 0, cz);
    group.add(bumper);
  }

  // Backlit keyboard & trackpad
  const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.008, 0.13), keyMat);
  keyboard.position.set(0, 0.016, -0.025);
  group.add(keyboard);

  const trackpad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.006, 0.07), bumperMat);
  trackpad.position.set(0, 0.015, 0.085);
  group.add(trackpad);

  // Articulated Lid Pivot at rear edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.014, -0.135);

  const lidShell = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.27, 0.02), chassisMat);
  lidShell.position.set(0, 0.135, 0);
  lidPivot.add(lidShell);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.225), screenMat);
  screen.position.set(0, 0.135, 0.012);
  lidPivot.add(screen);

  // Foldable side GPS antenna
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.18, 6), bumperMat);
  antenna.position.set(0.22, 0.22, 0);
  lidPivot.add(antenna);

  lidPivot.rotation.x = -0.22;
  group.add(lidPivot);

  return { group, lidPivot, screenMat };
}

/**
 * 8. Dynamic Rigid-Body Physics Props (Composite meshes, never bare primitives)
 */
export function buildDynamicPropMesh(
  kind: PropKind,
  textures: ProceduralTextures,
): { group: THREE.Group; flashMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  if (kind === 'crate') {
    const flashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.crateMap,
      bumpMap: textures.woodPlankBumpMap,
      bumpScale: 0.05,
      roughness: 0.82,
      metalness: 0.05,
    });
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.96), flashMat);
    core.castShadow = true;
    core.receiveShadow = true;
    group.add(core);

    // Metallic corner brackets for composite silhouette
    const bracketMat = new THREE.MeshStandardMaterial({
      color: 0x2b322e,
      roughness: 0.4,
      metalness: 0.8,
    });
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.01, 0.12, 1.01), bracketMat);
    group.add(band);
    return { group, flashMat };
  }

  if (kind === 'barrel') {
    const flashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.barrelMap,
      roughness: 0.36,
      metalness: 0.68,
    });
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 1.02, 16), flashMat);
    drum.castShadow = true;
    drum.receiveShadow = true;
    group.add(drum);

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x1d2521,
      roughness: 0.45,
      metalness: 0.78,
    });
    for (const ry of [-0.46, 0, 0.46]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.03, 6, 16), rimMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = ry;
      group.add(rib);
    }
    return { group, flashMat };
  }

  if (kind === 'boulder') {
    const flashMat = new THREE.MeshStandardMaterial({
      color: 0xc9ccc6,
      map: textures.cliffRockMap,
      bumpMap: textures.rockBumpMap,
      bumpScale: 0.15,
      roughness: 0.92,
      metalness: 0.05,
    });
    const main = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 2), flashMat);
    main.scale.set(1.06, 0.86, 0.96);
    main.castShadow = true;
    main.receiveShadow = true;
    group.add(main);
    return { group, flashMat };
  }

  // Survey Gyro-Orb (high-bounce physics orb)
  const flashMat = new THREE.MeshStandardMaterial({
    color: 0xe5a93c,
    emissive: 0x8f5912,
    emissiveIntensity: 0.4,
    roughness: 0.22,
    metalness: 0.75,
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 2), flashMat);
  core.castShadow = true;
  group.add(core);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.045, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x1e2823, roughness: 0.35, metalness: 0.85 }),
  );
  group.add(ring);
  return { group, flashMat };
}

/**
 * 9. Industrial Base Diesel Generator (Tower Power Supply with Status Lamp)
 */
export function buildDieselGenerator(): { group: THREE.Group; statusMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xd19428, roughness: 0.42, metalness: 0.45 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x22272a, roughness: 0.55, metalness: 0.75 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa4aa, roughness: 0.3, metalness: 0.85 });
  const statusMat = new THREE.MeshStandardMaterial({
    color: 0x4df288,
    emissive: 0x2ad96b,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const skid = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 1.35), darkMetal);
  skid.position.y = 0.11;
  skid.castShadow = true;
  group.add(skid);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 1.05), yellowMat);
  housing.position.y = 0.74;
  housing.castShadow = true;
  housing.receiveShadow = true;
  group.add(housing);

  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.34, 0.88), darkMetal);
  tank.position.set(-0.42, 1.4, 0);
  group.add(tank);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.95, 8), steelMat);
  exhaust.position.set(0.65, 1.65, -0.22);
  group.add(exhaust);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, 0.08), darkMetal);
  panel.position.set(0.45, 0.82, 0.54);
  group.add(panel);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), statusMat);
  lamp.position.set(0.45, 0.94, 0.59);
  group.add(lamp);

  return { group, statusMat };
}

/**
 * 10. Collectible Red Diesel Fuel Jerrycan
 */
export function buildFuelCan(): THREE.Group {
  const group = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc92b24, roughness: 0.36, metalness: 0.42 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1a1e20, roughness: 0.5, metalness: 0.7 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf5c842,
    emissive: 0x805a10,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), redMat);
  body.position.y = 0.28;
  body.castShadow = true;
  group.add(body);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), redMat);
  handle.position.set(-0.04, 0.6, 0);
  group.add(handle);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.14, 7), capMat);
  spout.position.set(0.13, 0.6, 0);
  spout.rotation.z = -0.35;
  group.add(spout);

  const band = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.25), stripeMat);
  band.position.y = 0.32;
  group.add(band);

  return group;
}

/**
 * 11. Collectible Split Firewood Timber Bundle
 */
export function buildFirewoodBundle(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.barkMap,
    roughness: 0.92,
  });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd4b26a, roughness: 0.85 });

  const logGeo = new THREE.CylinderGeometry(0.11, 0.12, 1.05, 7);
  logGeo.rotateZ(Math.PI / 2);
  const offsets: [number, number][] = [
    [-0.14, 0.11],
    [0.14, 0.11],
    [0, 0.11],
    [-0.08, 0.29],
    [0.08, 0.29],
  ];
  for (const [oz, oy] of offsets) {
    const log = new THREE.Mesh(logGeo, barkMat);
    log.position.set(0, oy, oz);
    log.castShadow = true;
    group.add(log);
  }
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 14), ropeMat);
  strap.rotation.y = Math.PI / 2;
  strap.position.y = 0.2;
  group.add(strap);

  return group;
}

/**
 * 12. Arrival Harbor Park Welcome Notice Board
 */
export function buildWelcomeBoard(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlankMap,
    roughness: 0.84,
  });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4b3522, roughness: 0.9 });

  for (const px of [-1.45, 1.45]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.1, 7), postMat);
    post.position.set(px, 1.5, 0);
    post.castShadow = true;
    group.add(post);
  }

  // Painted wooden signboard texture
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1d3324';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#e5a93c';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.fillStyle = '#f4f7f2';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VERDANT REACH PARK', 256, 74);
  ctx.fillStyle = '#e5a93c';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('WILDLIFE INSPECTOR POST', 256, 118);
  ctx.fillStyle = '#c2d6c8';
  ctx.font = '18px sans-serif';
  ctx.fillText('1. Take 4x4 Rover to Lookout Tower', 256, 164);
  ctx.fillText('2. Fuel Generator & Inspect Wildlife', 256, 198);
  const signTex = new THREE.CanvasTexture(canvas);
  signTex.colorSpace = THREE.SRGBColorSpace;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 1.5, 0.14),
    [woodMat, woodMat, woodMat, woodMat, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.72 }), woodMat],
  );
  board.position.set(0, 2.2, 0);
  board.castShadow = true;
  group.add(board);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.16, 0.75), postMat);
  roof.position.set(0, 3.05, 0);
  group.add(roof);

  return group;
}

/**
 * 13. Hidden Location: Whispering Bear Cave (Deep Rock Arch Cavern + Bioluminescent Crystals)
 */
export function buildWhisperingBearCave(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xaab0aa,
    map: textures.cliffRockMap,
    bumpMap: textures.rockBumpMap,
    bumpScale: 0.2,
    roughness: 0.94,
  });
  const darkInnerMat = new THREE.MeshStandardMaterial({ color: 0x16191b, roughness: 0.98 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x4ae8d8,
    emissive: 0x1fc4b5,
    emissiveIntensity: 1.9,
    roughness: 0.15,
    metalness: 0.25,
  });

  // Sculpted horseshoe mountain cavern shell (open on +Z entrance!)
  const archSpecs: [number, number, number, number, number, number][] = [
    [-4.8, 3.2, 0, 3.4, 6.8, 7.6],
    [4.8, 3.2, 0, 3.4, 6.8, 7.6],
    [0, 6.8, -0.5, 11.8, 3.2, 8.6],
    [0, 3.6, -5.8, 10.6, 7.6, 3.2],
    [-3.6, 4.4, -3.4, 3.4, 6.4, 5.2],
    [3.6, 4.4, -3.4, 3.4, 6.4, 5.2],
  ];
  for (const [x, y, z, sx, sy, sz] of archSpecs) {
    const slab = new THREE.Mesh(new THREE.IcosahedronGeometry(0.65, 1), rockMat);
    slab.position.set(x, y, z);
    slab.scale.set(sx, sy, sz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
  }

  // Dark cave floor interior
  const floor = new THREE.Mesh(new THREE.CircleGeometry(5.6, 12), darkInnerMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.08, -1.6);
  group.add(floor);

  // Glowing cavern crystal cluster deep inside
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 + (i % 3) * 0.16, 0), crystalMat);
    c.scale.set(0.55, 2.2, 0.55);
    c.position.set(-1.6 + i * 0.78, 0.7 + (i % 2) * 0.35, -3.2 - (i % 2) * 0.6);
    c.rotation.z = (i - 2) * 0.24;
    group.add(c);
  }

  return group;
}

/**
 * 14. Hidden Location: Abandoned Forestry Cabin (Timber & Stone Hideout)
 */
export function buildHiddenForestryCabin(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xd8cec0,
    map: textures.woodPlankMap,
    bumpMap: textures.woodPlankBumpMap,
    bumpScale: 0.08,
    roughness: 0.88,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xbec4be,
    map: textures.cliffRockMap,
    roughness: 0.94,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4840, roughness: 0.55, metalness: 0.35 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xc97b24,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.8, 6.4), stoneMat);
  base.position.y = 0.4;
  group.add(base);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.2, 5.4), wallMat);
  walls.position.y = 2.3;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.3, 4), roofMat);
  roof.position.y = 5.0;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  group.add(roof);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.6, 0.9), stoneMat);
  chimney.position.set(2.4, 4.4, -1.2);
  group.add(chimney);

  const windowPane = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 0.12), winMat);
  windowPane.position.set(0, 2.4, 2.72);
  group.add(windowPane);

  return group;
}

/**
 * 15. Hidden Location: Old Hydro Pump House
 */
export function buildHydroPumpHouse(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xb6bcb8,
    map: textures.cliffRockMap,
    roughness: 0.9,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c686e, roughness: 0.44, metalness: 0.76 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x8a482c, roughness: 0.76, metalness: 0.35 });

  const main = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.8, 4.8), concreteMat);
  main.position.y = 1.9;
  main.castShadow = true;
  group.add(main);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.34, 5.2), rustMat);
  roof.position.y = 3.95;
  group.add(roof);

  const pipeGeo = new THREE.CylinderGeometry(0.32, 0.32, 4.5, 10);
  pipeGeo.rotateZ(Math.PI / 2);
  for (const pz of [-1.0, 1.0]) {
    const pipe = new THREE.Mesh(pipeGeo, steelMat);
    pipe.position.set(3.8, 1.2, pz);
    group.add(pipe);
  }

  return group;
}

/**
 * 16. Hidden Location: Sunken Stone Watchpost Ruins
 */
export function buildSunkenWatchpost(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xc9b49a,
    map: textures.cliffRockMap,
    bumpMap: textures.rockBumpMap,
    bumpScale: 0.16,
    roughness: 0.94,
  });

  const wallA = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 0.85), stoneMat);
  wallA.position.set(0, 2.0, -2.6);
  wallA.castShadow = true;
  group.add(wallA);

  const wallB = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.4, 5.2), stoneMat);
  wallB.position.set(-2.6, 1.6, 0);
  group.add(wallB);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 5.8, 8), stoneMat);
  pillar.position.set(2.5, 2.8, 2.2);
  pillar.rotation.z = 0.08;
  pillar.castShadow = true;
  group.add(pillar);

  return group;
}

/**
 * 17. Mounted Park Security Camera Mast (CCTV Pole)
 */
export function buildSecurityCameraPole(): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x384240, roughness: 0.45, metalness: 0.78 });
  const camMat = new THREE.MeshStandardMaterial({ color: 0xd8deda, roughness: 0.35, metalness: 0.35 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 7.2, 8), poleMat);
  pole.position.y = 3.6;
  group.add(pole);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.62), camMat);
  housing.position.set(0, 7.2, -0.18);
  group.add(housing);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), ledMat);
  led.position.set(0.12, 7.28, -0.49);
  group.add(led);

  return group;
}

