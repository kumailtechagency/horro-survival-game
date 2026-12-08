import * as THREE from 'three';
import { AnimalRecord, AnimalSpecies, BiomeId, NightType } from './types';
import { SPECIES_LABELS } from './simulator';
import { TOWER_X, TOWER_Z, WATER_LEVEL, WORLD_RADIUS, createRng, groundHeightAt } from './worldMath';

interface AnimalActor {
  id: string;
  species: AnimalSpecies;
  biome: BiomeId;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  targetX: number;
  targetZ: number;
  stateTimer: number;
  gaitPhase: number;
  fleeing: boolean;
  inspected: boolean;
  isAnomaly: boolean;
  healthStatus: 'Healthy' | 'Cautious' | 'Nocturnal Alert' | 'ANOMALY';
  group: THREE.Group;
  legs: THREE.Object3D[];
  wings?: [THREE.Object3D, THREE.Object3D];
  headPivot?: THREE.Object3D;
  eyeMat?: THREE.MeshStandardMaterial;
  orbitRadius?: number;
  orbitAngle?: number;
  flyAlt?: number;
}

/**
 * Smooth Sculpted Organic Quadruped Rig (ZERO boxy prisms — ellipsoid ribs, haunches, sculpted neck/snout, jointed limbs)
 */
function buildQuadrupedRig(
  species: 'stag' | 'wolf' | 'bear' | 'fox',
  shadowMapEnabled: boolean,
): {
  group: THREE.Group;
  legs: THREE.Object3D[];
  headPivot: THREE.Object3D;
  eyeMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const legs: THREE.Object3D[] = [];

  const coatHex =
    species === 'stag'
      ? 0x5c422c
      : species === 'wolf'
      ? 0x3b4046
      : species === 'bear'
      ? 0x2d1f16
      : 0x9e431a;
  const bellyHex =
    species === 'stag'
      ? 0xa89a82
      : species === 'wolf'
      ? 0x767f84
      : species === 'bear'
      ? 0x22160f
      : 0xd9cbb8;

  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.88, metalness: 0.03 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.92, metalness: 0.0 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x121210, roughness: 0.68 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xd6cab0, roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    emissive: species === 'wolf' ? 0xffa82b : species === 'bear' ? 0xc44820 : 0xd4c278,
    emissiveIntensity: 0.25,
    roughness: 0.16,
  });

  const bodyLen = species === 'bear' ? 2.15 : species === 'stag' ? 1.82 : species === 'wolf' ? 1.4 : 0.98;
  const bodyH = species === 'bear' ? 1.02 : species === 'stag' ? 0.72 : species === 'wolf' ? 0.56 : 0.4;
  const bodyW = species === 'bear' ? 0.96 : species === 'stag' ? 0.58 : species === 'wolf' ? 0.46 : 0.34;
  const legH = species === 'bear' ? 0.78 : species === 'stag' ? 1.04 : species === 'wolf' ? 0.68 : 0.46;
  const legR = species === 'bear' ? 0.145 : species === 'stag' ? 0.068 : species === 'wolf' ? 0.064 : 0.046;

  // Sculpted organic ribcage + muscular chest/shoulders + rounded hindquarters
  const torsoY = legH + bodyH * 0.44;
  const ribGeo = new THREE.SphereGeometry(0.5, 14, 10);
  const ribMesh = new THREE.Mesh(ribGeo, coatMat);
  ribMesh.scale.set(bodyW, bodyH * 0.96, bodyLen * 0.86);
  ribMesh.position.set(0, torsoY, 0);
  ribMesh.castShadow = shadowMapEnabled;
  group.add(ribMesh);

  // Muscular Front Chest & Shoulder Hump
  const chestMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), coatMat);
  chestMesh.scale.set(bodyW * 1.04, bodyH * (species === 'bear' ? 1.1 : 0.98), bodyLen * 0.46);
  chestMesh.position.set(0, torsoY + (species === 'bear' ? 0.11 : 0.04), -bodyLen * 0.27);
  chestMesh.castShadow = shadowMapEnabled;
  group.add(chestMesh);

  // Rounded Hindquarters Haunch
  const rumpMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), coatMat);
  rumpMesh.scale.set(bodyW * 0.96, bodyH * 0.92, bodyLen * 0.44);
  rumpMesh.position.set(0, torsoY + 0.02, bodyLen * 0.27);
  rumpMesh.castShadow = shadowMapEnabled;
  group.add(rumpMesh);

  // Sculpted Belly Undercoat
  const bellyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), bellyMat);
  bellyMesh.scale.set(bodyW * 0.74, bodyH * 0.46, bodyLen * 0.72);
  bellyMesh.position.set(0, legH + bodyH * 0.18, 0);
  group.add(bellyMesh);

  // 4 Articulated Tapered Legs with Knee Joints & Hooves/Paws
  const upperH = legH * 0.56;
  const lowerH = legH * 0.52;
  const legOffsets: [number, number][] = [
    [-bodyW * 0.34, -bodyLen * 0.33],
    [bodyW * 0.34, -bodyLen * 0.33],
    [-bodyW * 0.34, bodyLen * 0.33],
    [bodyW * 0.34, bodyLen * 0.33],
  ];
  for (let li = 0; li < legOffsets.length; li++) {
    const [lx, lz] = legOffsets[li];
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, legH + 0.08, lz);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(legR * 1.28, legR * 0.78, upperH, 8),
      coatMat,
    );
    thigh.position.y = -upperH * 0.48;
    thigh.rotation.x = li < 2 ? 0.06 : -0.14;
    thigh.castShadow = shadowMapEnabled;

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(legR * 0.76, legR * 0.54, lowerH, 8),
      species === 'fox' ? darkMat : coatMat,
    );
    shin.position.set(0, -upperH - lowerH * 0.42, li < 2 ? -0.02 : 0.04);
    shin.castShadow = shadowMapEnabled;

    const paw = new THREE.Mesh(
      new THREE.SphereGeometry(legR * 0.78, 8, 6),
      darkMat,
    );
    paw.scale.set(1.05, 0.65, 1.35);
    paw.position.set(0, -legH - 0.02, li < 2 ? -0.04 : 0.01);

    legPivot.add(thigh, shin, paw);
    group.add(legPivot);
    legs.push(legPivot);
  }

  // Sculpted Head & Arching Neck Pivot (faces -Z forward)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, legH + bodyH * 0.64, -bodyLen * 0.42);

  const neckLen = species === 'stag' ? 0.78 : species === 'wolf' ? 0.42 : 0.34;
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(bodyW * 0.3, bodyW * 0.44, neckLen, 9),
    coatMat,
  );
  neck.position.set(0, neckLen * 0.36, -neckLen * 0.28);
  neck.rotation.x = species === 'stag' ? 0.52 : 0.92;
  neck.castShadow = shadowMapEnabled;
  headPivot.add(neck);

  if (species === 'wolf') {
    // Scruffy neck ruff mane
    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 8), bellyMat);
    ruff.scale.set(1.05, 0.95, 0.9);
    ruff.position.set(0, 0.06, -0.12);
    headPivot.add(ruff);
  }

  const headY = species === 'stag' ? 0.66 : species === 'bear' ? 0.08 : 0.16;
  const headZ = species === 'stag' ? -0.44 : -0.3;
  const headR = species === 'bear' ? 0.27 : species === 'stag' ? 0.19 : species === 'wolf' ? 0.18 : 0.14;

  // Sculpted cranium + cheek taper
  const skull = new THREE.Mesh(new THREE.SphereGeometry(headR, 12, 10), coatMat);
  skull.scale.set(1.0, 0.92, 1.24);
  skull.position.set(0, headY, headZ);
  skull.castShadow = shadowMapEnabled;
  headPivot.add(skull);

  // Tapered organic muzzle/snout + wet dark nose tip
  const snoutLen = species === 'stag' ? headR * 1.45 : species === 'fox' ? headR * 1.55 : headR * 1.25;
  const snout = new THREE.Mesh(
    new THREE.CylinderGeometry(headR * 0.32, headR * 0.58, snoutLen, 9),
    species === 'bear' ? bellyMat : coatMat,
  );
  snout.rotation.x = Math.PI * 0.48;
  snout.position.set(0, headY - headR * 0.2, headZ - headR * 0.95 - snoutLen * 0.32);
  headPivot.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.2, 8, 6), darkMat);
  nose.scale.set(1.1, 0.85, 0.9);
  nose.position.set(0, headY - headR * 0.14, headZ - headR * 0.95 - snoutLen * 0.82);
  headPivot.add(nose);

  // Eyes (reflects eerie amber/gold in moonlight & flashlight beams)
  const eyeGeo = new THREE.SphereGeometry(headR * 0.16, 8, 8);
  for (const ex of [-headR * 0.62, headR * 0.62]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, headY + headR * 0.18, headZ - headR * 0.72);
    headPivot.add(eye);
  }

  // Sculpted Ears
  const earGeo = new THREE.ConeGeometry(headR * 0.3, headR * 0.95, 7);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, species === 'fox' ? darkMat : coatMat);
    ear.position.set(side * headR * 0.56, headY + headR * 0.86, headZ + headR * 0.25);
    ear.rotation.z = -side * 0.26;
    ear.rotation.x = 0.2;
    headPivot.add(ear);
  }

  // Branching Multi-Tine Stag Antlers
  if (species === 'stag') {
    for (const side of [-1, 1]) {
      const mainBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.92, 6), antlerMat);
      mainBeam.position.set(side * 0.26, headY + 0.52, headZ + 0.1);
      mainBeam.rotation.z = -side * 0.52;
      mainBeam.rotation.x = -0.22;
      headPivot.add(mainBeam);

      const tine1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.028, 0.46, 6), antlerMat);
      tine1.position.set(side * 0.38, headY + 0.68, headZ - 0.08);
      tine1.rotation.x = 0.58;
      tine1.rotation.z = -side * 0.22;
      headPivot.add(tine1);

      const tine2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.38, 5), antlerMat);
      tine2.position.set(side * 0.45, headY + 0.88, headZ + 0.04);
      tine2.rotation.x = 0.34;
      tine2.rotation.z = -side * 0.12;
      headPivot.add(tine2);
    }
  }

  group.add(headPivot);

  // Expressive Bushy Tail
  const tailLen = species === 'fox' ? 0.66 : species === 'wolf' ? 0.58 : 0.24;
  const tailMesh = new THREE.Mesh(
    new THREE.SphereGeometry(species === 'fox' ? 0.11 : 0.085, 8, 6),
    species === 'stag' ? bellyMat : coatMat,
  );
  tailMesh.scale.set(1, 1, tailLen / 0.18);
  tailMesh.position.set(0, legH + bodyH * 0.48, bodyLen * 0.46 + tailLen * 0.28);
  tailMesh.rotation.x = -0.58;
  group.add(tailMesh);

  return { group, legs, headPivot, eyeMat };
}

/**
 * Tall Nightmarish Forest Anomalies (Active from Day 2+ onward!)
 * - 'stalker': Towering 3.4m Antlered Wendigo / Forest Stalker with bone-pale skull, exposed ribs & burning eyes
 * - 'mimic': Hunched Twisted Shadow Mimic with elongated spider-jointed arms & piercing cold gaze
 */
function buildAnomalyRig(
  species: 'stalker' | 'mimic',
  shadowMapEnabled: boolean,
): {
  group: THREE.Group;
  legs: THREE.Object3D[];
  headPivot: THREE.Object3D;
  eyeMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const legs: THREE.Object3D[] = [];
  const isStalker = species === 'stalker';

  const fleshMat = new THREE.MeshStandardMaterial({
    color: isStalker ? 0x171412 : 0x101815,
    roughness: 0.85,
    metalness: 0.08,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xc2b8a3,
    roughness: 0.65,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: isStalker ? 0xff2b1f : 0xc6ffef,
    emissive: isStalker ? 0xff2218 : 0x8efae0,
    emissiveIntensity: 3.4,
    roughness: 0.1,
  });

  const legH = isStalker ? 1.55 : 1.05;
  const torsoH = isStalker ? 1.15 : 0.85;

  // Gaunt Ribbed Spine & Pelvis
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, torsoH, 8), fleshMat);
  spine.position.set(0, legH + torsoH * 0.5, 0);
  spine.rotation.x = isStalker ? 0.16 : 0.48;
  spine.castShadow = shadowMapEnabled;
  group.add(spine);

  const ribcage = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), fleshMat);
  ribcage.scale.set(1.15, 1.35, 0.82);
  ribcage.position.set(0, legH + torsoH * 0.72, isStalker ? -0.05 : -0.18);
  group.add(ribcage);

  // Exposed Pale Ribs
  for (let r = 0; r < 4; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.24 - r * 0.02, 0.022, 6, 12, Math.PI * 1.45), boneMat);
    rib.rotation.x = Math.PI * 0.5;
    rib.rotation.z = -Math.PI * 0.22;
    rib.position.set(0, legH + torsoH * (0.48 + r * 0.12), -0.06);
    group.add(rib);
  }

  // 2 Elongated Jointed Hind/Leg Striders + 2 Long Pendulous Clawed Forearms (animated in 4-limb gait!)
  const makeLimb = (lx: number, ly: number, lz: number, len: number, r: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.1, r * 0.7, len * 0.55, 7), fleshMat);
    upper.position.y = -len * 0.26;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.42, len * 0.52, 6), fleshMat);
    lower.position.set(0, -len * 0.72, 0.06);
    lower.rotation.x = -0.14;
    const claw = new THREE.Mesh(new THREE.ConeGeometry(r * 0.65, 0.24, 5), boneMat);
    claw.position.set(0, -len, -0.02);
    claw.rotation.x = Math.PI * 0.78;
    pivot.add(upper, lower, claw);
    group.add(pivot);
    legs.push(pivot);
  };

  makeLimb(-0.28, legH + torsoH * 0.82, -0.15, isStalker ? 1.5 : 1.35, 0.055);
  makeLimb(0.28, legH + torsoH * 0.82, -0.15, isStalker ? 1.5 : 1.35, 0.055);
  makeLimb(-0.22, legH + 0.08, 0.06, legH, 0.075);
  makeLimb(0.22, legH + 0.08, 0.06, legH, 0.075);

  // Nightmarish Skull Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, legH + torsoH + 0.12, isStalker ? -0.16 : -0.36);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), isStalker ? boneMat : fleshMat);
  skull.scale.set(0.86, 1.18, 1.32);
  skull.castShadow = shadowMapEnabled;
  headPivot.add(skull);

  if (isStalker) {
    // Pale Stag-Skull Snout + Massive Crown Antlers
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.36, 7), boneMat);
    jaw.rotation.x = Math.PI * 0.46;
    jaw.position.set(0, -0.05, -0.26);
    headPivot.add(jaw);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.042, 1.15, 6), boneMat);
      horn.position.set(side * 0.32, 0.56, 0.08);
      horn.rotation.z = -side * 0.56;
      horn.rotation.x = -0.18;
      headPivot.add(horn);

      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.025, 0.52, 5), boneMat);
      prong.position.set(side * 0.52, 0.78, -0.12);
      prong.rotation.x = 0.65;
      headPivot.add(prong);
    }
  } else {
    // Hollow Mimic Crown Horns
    for (const side of [-1, 1]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.48, 5), boneMat);
      spike.position.set(side * 0.14, 0.3, 0.05);
      spike.rotation.z = -side * 0.32;
      spike.rotation.x = -0.25;
      headPivot.add(spike);
    }
  }

  const eyeGeo = new THREE.SphereGeometry(0.045, 8, 8);
  for (const ex of [-0.095, 0.095]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 0.05, -0.24);
    headPivot.add(eye);
  }

  group.add(headPivot);
  return { group, legs, headPivot, eyeMat };
}

function buildEagleRig(): { group: THREE.Group; wings: [THREE.Object3D, THREE.Object3D] } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x261d15, roughness: 0.82 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xd4cfc0, roughness: 0.85 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xd9a22e, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bodyMat);
  body.scale.set(1, 0.85, 2.45);
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 9, 8), headMat);
  head.position.set(0, 0.05, -0.6);
  group.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 6), beakMat);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.01, -0.8);
  group.add(beak);

  const makeWing = (side: -1 | 1): THREE.Object3D => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.18, 0.04, -0.05);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.045, 0.42), bodyMat);
    inner.position.set(side * 0.56, 0, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.82, 4), bodyMat);
    tip.rotation.z = side * (Math.PI / 2);
    tip.scale.set(1, 1, 0.24);
    tip.position.set(side * 1.48, 0.01, 0.06);
    pivot.add(inner, tip);
    return pivot;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  group.add(leftWing, rightWing);
  return { group, wings: [leftWing, rightWing] };
}

export class WildlifeManager {
  private actors: AnimalActor[] = [];
  private rng = createRng(904411);
  private anomaliesUnlocked = false;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    const specs: { species: AnimalSpecies; biome: BiomeId; x: number; z: number }[] = [
      // Curated Sculpted Wildlife (not overcrowded — eerie & believable forest encounters)
      { species: 'stag', biome: 'redwood', x: -24, z: -42 },
      { species: 'stag', biome: 'redwood', x: -95, z: 86 },
      { species: 'stag', biome: 'autumn', x: 88, z: -64 },
      // Timber Wolves prowl dark mist
      { species: 'wolf', biome: 'redwood', x: -74, z: 46 },
      { species: 'wolf', biome: 'alpine', x: -86, z: -92 },
      { species: 'wolf', biome: 'autumn', x: 74, z: -38 },
      // Mountain Grizzly & Fox
      { species: 'bear', biome: 'alpine', x: -118, z: -76 },
      { species: 'fox', biome: 'redwood', x: 34, z: -44 },
      // High Canopy Eagles
      { species: 'eagle', biome: 'redwood', x: 0, z: -16 },
      { species: 'eagle', biome: 'alpine', x: -110, z: -90 },
      // 2 Nightmarish Forest Anomalies — Dormant & Hidden on Day 1; Active on Day 2+!
      { species: 'stalker', biome: 'redwood', x: -64, z: -26 },
      { species: 'mimic', biome: 'autumn', x: 48, z: -56 },
    ];

    specs.forEach((sp, idx) => {
      const id = `animal-${sp.species}-${idx + 1}`;
      if (sp.species === 'eagle') {
        const { group, wings } = buildEagleRig();
        const flyAlt = 30 + (idx % 3) * 8;
        const orbitRadius = 36 + (idx % 4) * 14;
        const orbitAngle = idx * 1.4;
        const ex = sp.x + Math.cos(orbitAngle) * orbitRadius;
        const ez = sp.z + Math.sin(orbitAngle) * orbitRadius;
        const ey = groundHeightAt(ex, ez) + flyAlt;
        group.position.set(ex, ey, ez);
        scene.add(group);
        this.actors.push({
          id,
          species: 'eagle',
          biome: sp.biome,
          homeX: sp.x,
          homeZ: sp.z,
          x: ex,
          y: ey,
          z: ez,
          yaw: orbitAngle,
          speed: 7.5,
          targetX: ex,
          targetZ: ez,
          stateTimer: 0,
          gaitPhase: idx * 0.9,
          fleeing: false,
          inspected: false,
          isAnomaly: false,
          healthStatus: 'Healthy',
          group,
          legs: [],
          wings,
          orbitRadius,
          orbitAngle,
          flyAlt,
        });
      } else if (sp.species === 'stalker' || sp.species === 'mimic') {
        const { group, legs, headPivot, eyeMat } = buildAnomalyRig(sp.species, !isSoftwareGl);
        const gy = Math.max(groundHeightAt(sp.x, sp.z), WATER_LEVEL + 0.4);
        group.position.set(sp.x, gy, sp.z);
        group.visible = false; // Hidden on Day 1!
        scene.add(group);
        this.actors.push({
          id,
          species: sp.species,
          biome: sp.biome,
          homeX: sp.x,
          homeZ: sp.z,
          x: sp.x,
          y: gy,
          z: sp.z,
          yaw: this.rng() * Math.PI * 2,
          speed: sp.species === 'stalker' ? 4.4 : 4.8,
          targetX: sp.x,
          targetZ: sp.z,
          stateTimer: 1.5,
          gaitPhase: this.rng() * 6,
          fleeing: false,
          inspected: false,
          isAnomaly: true,
          healthStatus: 'ANOMALY',
          group,
          legs,
          headPivot,
          eyeMat,
        });
      } else {
        const { group, legs, headPivot, eyeMat } = buildQuadrupedRig(sp.species, !isSoftwareGl);
        const gy = Math.max(groundHeightAt(sp.x, sp.z), WATER_LEVEL + 0.4);
        group.position.set(sp.x, gy, sp.z);
        scene.add(group);
        this.actors.push({
          id,
          species: sp.species,
          biome: sp.biome,
          homeX: sp.x,
          homeZ: sp.z,
          x: sp.x,
          y: gy,
          z: sp.z,
          yaw: this.rng() * Math.PI * 2,
          speed: sp.species === 'fox' ? 3.2 : sp.species === 'wolf' ? 3.5 : sp.species === 'stag' ? 2.8 : 2.1,
          targetX: sp.x + (this.rng() - 0.5) * 20,
          targetZ: sp.z + (this.rng() - 0.5) * 20,
          stateTimer: 2 + this.rng() * 5,
          gaitPhase: this.rng() * 6,
          fleeing: false,
          inspected: false,
          isAnomaly: false,
          healthStatus: sp.species === 'wolf' ? 'Nocturnal Alert' : idx % 3 === 0 ? 'Cautious' : 'Healthy',
          group,
          legs,
          headPivot,
          eyeMat,
        });
      }
    });
  }

  public update(
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    flashlightOn: boolean,
    isNight: boolean,
    nightType: NightType,
    anomaliesActive = false,
  ): void {
    this.anomaliesUnlocked = anomaliesActive;

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];

      // Day 1 Anomaly Gate: Abnormal forest monsters stay dormant until Day 2+!
      if (a.isAnomaly) {
        a.group.visible = anomaliesActive;
        if (!anomaliesActive) continue;
      }

      if (a.species === 'eagle' && a.wings && a.orbitRadius && a.flyAlt !== undefined) {
        a.orbitAngle = (a.orbitAngle ?? 0) + dt * 0.24;
        const nx = a.homeX + Math.cos(a.orbitAngle) * a.orbitRadius;
        const nz = a.homeZ + Math.sin(a.orbitAngle) * a.orbitRadius;
        const ny = Math.max(groundHeightAt(nx, nz) + a.flyAlt, 28);
        const dx = nx - a.x;
        const dz = nz - a.z;
        a.x = nx;
        a.y = ny + Math.sin(elapsed * 1.4 + i) * 1.4;
        a.z = nz;
        a.yaw = Math.atan2(-dx, -dz);
        a.group.position.set(a.x, a.y, a.z);
        a.group.rotation.set(0.06, a.yaw, 0.22);
        const flap = Math.sin(elapsed * 4.5 + i * 2) * 0.32;
        a.wings[0].rotation.z = flap;
        a.wings[1].rotation.z = -flap;
        continue;
      }

      // Eerie eye glow in darkness
      if (a.eyeMat) {
        if (a.isAnomaly) {
          a.eyeMat.emissiveIntensity = 3.1 + Math.sin(elapsed * 5.2 + i) * 0.6;
        } else if (a.species === 'wolf') {
          a.eyeMat.emissiveIntensity = isNight ? (nightType === 'predator_blood' ? 3.2 : 1.9) : 0.2;
        }
      }

      const distToPlayer = Math.hypot(playerX - a.x, playerZ - a.z);
      if (!a.isAnomaly && distToPlayer > 165) continue;

      if (a.isAnomaly) {
        // Anomalies stalk outside Tower perimeter & pace inside dark fog!
        const distTower = Math.hypot(a.x - TOWER_X, a.z - TOWER_Z);
        if (a.fleeing) {
          // Run back after gunshot
          if (a.stateTimer <= 0) a.fleeing = false;
        } else if (flashlightOn && distToPlayer < 16) {
          // Bright beam briefly stalls or circles around edge of cone
          const perpX = -(playerZ - a.z) / Math.max(0.1, distToPlayer);
          const perpZ = (playerX - a.x) / Math.max(0.1, distToPlayer);
          a.targetX = a.x + perpX * 14;
          a.targetZ = a.z + perpZ * 14;
        } else if (distTower < 15.5) {
          const outX = (a.x - TOWER_X) / Math.max(0.1, distTower);
          const outZ = (a.z - TOWER_Z) / Math.max(0.1, distTower);
          a.targetX = TOWER_X + outX * 24;
          a.targetZ = TOWER_Z + outZ * 24;
        } else if (distToPlayer < 85 && distToPlayer > 14) {
          a.targetX = playerX;
          a.targetZ = playerZ;
        }
      } else if (a.species === 'stag' || a.species === 'fox') {
        if (distToPlayer < 13) {
          a.fleeing = true;
          const awayX = (a.x - playerX) / Math.max(0.1, distToPlayer);
          const awayZ = (a.z - playerZ) / Math.max(0.1, distToPlayer);
          a.targetX = Math.max(-WORLD_RADIUS + 20, Math.min(WORLD_RADIUS - 20, a.x + awayX * 26));
          a.targetZ = Math.max(-WORLD_RADIUS + 20, Math.min(WORLD_RADIUS - 20, a.z + awayZ * 26));
          a.stateTimer = 3.5;
        }
      } else if (a.species === 'wolf') {
        if (flashlightOn && distToPlayer < 22) {
          a.fleeing = true;
          const awayX = (a.x - playerX) / Math.max(0.1, distToPlayer);
          const awayZ = (a.z - playerZ) / Math.max(0.1, distToPlayer);
          a.targetX = a.x + awayX * 24;
          a.targetZ = a.z + awayZ * 24;
          a.stateTimer = 3.2;
        } else if (isNight && nightType === 'predator_blood' && distToPlayer < 58 && distToPlayer > 10) {
          a.fleeing = false;
          a.targetX = playerX;
          a.targetZ = playerZ;
        }
      }

      a.stateTimer -= dt;
      const toTx = a.targetX - a.x;
      const toTz = a.targetZ - a.z;
      const distToTarget = Math.hypot(toTx, toTz);

      if (distToTarget < 2.0 || a.stateTimer <= 0) {
        a.fleeing = false;
        a.stateTimer = a.isAnomaly ? 2.4 + this.rng() * 3.0 : 3.5 + this.rng() * 5.5;
        const roamR = a.species === 'bear' ? 24 : a.isAnomaly ? 56 : 38;
        const ang = this.rng() * Math.PI * 2;
        const r = this.rng() * roamR;
        const cx = a.isAnomaly ? playerX : a.homeX;
        const cz = a.isAnomaly ? playerZ : a.homeZ;
        const candX = Math.max(-WORLD_RADIUS + 20, Math.min(WORLD_RADIUS - 20, cx + Math.cos(ang) * r));
        const candZ = Math.max(-WORLD_RADIUS + 20, Math.min(WORLD_RADIUS - 20, cz + Math.sin(ang) * r));
        if (groundHeightAt(candX, candZ) > WATER_LEVEL + 0.6) {
          a.targetX = candX;
          a.targetZ = candZ;
        }
      }

      const moveSpeed = distToTarget > 2.2 ? a.speed * (a.fleeing ? 2.2 : 1.0) : 0;
      if (moveSpeed > 0.1) {
        const dirX = toTx / distToTarget;
        const dirZ = toTz / distToTarget;
        const nextX = a.x + dirX * moveSpeed * dt;
        const nextZ = a.z + dirZ * moveSpeed * dt;
        const nextY = groundHeightAt(nextX, nextZ);
        if (nextY > WATER_LEVEL + 0.35) {
          a.x = nextX;
          a.z = nextZ;
          a.y = nextY;
        }
        const desiredYaw = Math.atan2(-dirX, -dirZ);
        let diff = desiredYaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, dt * 6.0);

        a.gaitPhase += dt * moveSpeed * 2.8;
        const swing = Math.sin(a.gaitPhase) * (a.fleeing ? 0.68 : 0.44);
        if (a.legs.length === 4) {
          a.legs[0].rotation.x = swing;
          a.legs[1].rotation.x = -swing;
          a.legs[2].rotation.x = -swing;
          a.legs[3].rotation.x = swing;
        }
        if (a.headPivot) {
          a.headPivot.rotation.x = Math.sin(a.gaitPhase * 0.5) * 0.08;
          if (a.isAnomaly) {
            a.headPivot.rotation.z = Math.sin(elapsed * 2.2 + i) * 0.14;
          }
        }
      } else {
        if (a.headPivot) {
          a.headPivot.rotation.x = a.isAnomaly
            ? Math.sin(elapsed * 1.8 + i) * 0.12
            : Math.sin(elapsed * 1.1 + i) * 0.22 - 0.16;
          if (a.isAnomaly) {
            a.headPivot.rotation.z = Math.sin(elapsed * 2.6 + i) * 0.22;
          }
        }
        for (let l = 0; l < a.legs.length; l++) {
          a.legs[l].rotation.x *= 0.9;
        }
      }

      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.yaw;
    }
  }

  public handleGunshot(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
  ): { hitAnomaly: boolean; hitName?: string; scaredCount: number } {
    let hitAnomaly = false;
    let hitName: string | undefined;
    let scaredCount = 0;

    for (const a of this.actors) {
      if (a.isAnomaly && !this.anomaliesUnlocked) continue;
      if (a.species === 'eagle') continue;

      const tx = a.x - ox;
      const ty = a.y + (a.isAnomaly ? 1.55 : 0.75) - oy;
      const tz = a.z - oz;
      const dist = Math.hypot(tx, ty, tz);
      if (dist > 110 || dist < 0.8) continue;

      const dot = (tx * dx + ty * dy + tz * dz) / dist;
      const hitThreshold = a.isAnomaly ? 0.94 : 0.955;

      if (dot > hitThreshold) {
        // Direct hit on entity or beast — drives them back violently!
        const awayX = (a.x - ox) / Math.max(0.1, Math.hypot(tx, tz));
        const awayZ = (a.z - oz) / Math.max(0.1, Math.hypot(tx, tz));
        a.fleeing = true;
        a.stateTimer = 7.5;
        a.targetX = Math.max(-WORLD_RADIUS + 24, Math.min(WORLD_RADIUS - 24, a.x + awayX * 55));
        a.targetZ = Math.max(-WORLD_RADIUS + 24, Math.min(WORLD_RADIUS - 24, a.z + awayZ * 55));
        scaredCount += 1;
        if (a.isAnomaly) {
          hitAnomaly = true;
          hitName = SPECIES_LABELS[a.species];
        }
      } else if (dist < 42) {
        // Loud rifle report startles nearby wildlife!
        const awayX = (a.x - ox) / Math.max(0.1, Math.hypot(tx, tz));
        const awayZ = (a.z - oz) / Math.max(0.1, Math.hypot(tx, tz));
        a.fleeing = true;
        a.stateTimer = 4.5;
        a.targetX = Math.max(-WORLD_RADIUS + 24, Math.min(WORLD_RADIUS - 24, a.x + awayX * 32));
        a.targetZ = Math.max(-WORLD_RADIUS + 24, Math.min(WORLD_RADIUS - 24, a.z + awayZ * 32));
        scaredCount += 1;
      }
    }

    return { hitAnomaly, hitName, scaredCount };
  }

  public findInspectTarget(
    px: number,
    py: number,
    pz: number,
    dirX: number,
    dirY: number,
    dirZ: number,
  ): AnimalActor | null {
    let best: AnimalActor | null = null;
    let bestDist = Infinity;
    for (const a of this.actors) {
      if (a.isAnomaly && !this.anomaliesUnlocked) continue;
      const dx = a.x - px;
      const dy = a.y + (a.isAnomaly ? 1.5 : 1.0) - py;
      const dz = a.z - pz;
      const dist = Math.hypot(dx, dy, dz);
      const maxRange = a.species === 'eagle' ? 62 : a.isAnomaly ? 42 : 24;
      if (dist > maxRange || dist < 0.8) continue;
      const dot = (dx * dirX + dy * dirY + dz * dirZ) / dist;
      if (dot > 0.78 && dist < bestDist) {
        bestDist = dist;
        best = a;
      }
    }
    return best;
  }

  public markInspected(id: string): AnimalActor | null {
    const a = this.actors.find((item) => item.id === id);
    if (!a) return null;
    a.inspected = true;
    return a;
  }

  public resetInspections(): void {
    this.actors.forEach((a) => {
      a.inspected = false;
    });
  }

  public getRecords(): AnimalRecord[] {
    return this.actors
      .filter((a) => !a.isAnomaly || this.anomaliesUnlocked)
      .map((a) => ({
        id: a.id,
        species: a.species,
        label: SPECIES_LABELS[a.species],
        biome: a.biome,
        healthStatus: a.healthStatus,
        inspected: a.inspected,
        x: Math.round(a.x),
        z: Math.round(a.z),
      }));
  }

  public dispose(): void {
    for (const a of this.actors) {
      a.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    this.actors = [];
  }
}
