import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { ProceduralTextures } from './textures';
import { AtmosphereConfig, GraphicsSettings, StaticCollider } from './types';
import {
  BRIDGE_HALF_LEN,
  BRIDGE_HALF_WIDTH,
  BRIDGE_RAMP_LEN,
  BRIDGE_X,
  BRIDGE_Z,
  LANDMARKS,
  RIVER_WAYPOINTS,
  TERRAIN_SIZE,
  TOWER_X,
  TOWER_Z,
  WATER_LEVEL,
  WORLD_RADIUS,
  createRng,
  fbm2D,
  groundHeightAt,
  mudFactorAt,
  riverSampleAt,
  terrainColorAt,
  terrainNormalAt,
  trailFactorAt,
} from './worldMath';

export interface EnvironmentRig {
  sky: Sky;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  waterMesh: THREE.Mesh;
  waterMat: THREE.MeshPhongMaterial;
  colliders: StaticCollider[];
  updateAtmosphere: (cfg: AtmosphereConfig) => void;
  updateDynamic: (
    elapsed: number,
    dt: number,
    windStrength: number,
    camX: number,
    camZ: number,
    cfg: AtmosphereConfig,
  ) => { lightningTriggered: boolean };
  followShadows: (targetX: number, targetZ: number) => void;
  setQuality: (mode: 'performance' | 'balanced' | 'ultra') => void;
  applyGraphics: (settings: GraphicsSettings) => void;
  dispose: () => void;
}

function mergeNormalized(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    if (!ni.getAttribute('normal')) ni.computeVertexNormals();
    for (const key of Object.keys(ni.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        ni.deleteAttribute(key);
      }
    }
    return ni;
  });
  const merged = mergeGeometries(nonIndexed, false);
  nonIndexed.forEach((g) => g.dispose());
  geos.forEach((g) => g.dispose());
  return merged;
}

/**
 * High-Graphic 3D Sculpted Conifer / Giant Redwood Trunk
 * Features fluted buttress roots, organic bark curvature, 5 radiating root spurs,
 * and 8 visible wooden horizontal bough arms supporting the foliage tiers.
 */
function createConiferTrunkGeo(height: number, rTop: number, rBot: number, withBranches = true): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const main = new THREE.CylinderGeometry(rTop, rBot, height, 11, 10);
  main.translate(0, height * 0.5 - 0.3, 0);
  const pos = main.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const hNorm = Math.max(0, y / height);
    const angle = Math.atan2(z, x);
    // Pronounced fluted buttress flare near ground
    const rootMask = Math.max(0, 1 - hNorm / 0.22);
    const buttress = 1 + rootMask * rootMask * (0.52 + 0.34 * Math.cos(angle * 5));
    const barkGnarl = 1 + Math.sin(angle * 5 + y * 0.65) * 0.075 * (1 - hNorm * 0.45);
    const bendX = Math.sin(hNorm * Math.PI) * 0.24;
    const bendZ = Math.cos(hNorm * Math.PI * 1.4) * 0.12 - 0.12;
    pos.setXYZ(i, x * buttress * barkGnarl + bendX, y, z * buttress * barkGnarl + bendZ);
  }
  main.computeVertexNormals();
  parts.push(main);

  // 5 Anchored 3D Buttress Root Spurs gripping the forest floor
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + 0.25;
    const spurLen = rBot * 2.15;
    const spur = new THREE.CylinderGeometry(rBot * 0.18, rBot * 0.36, spurLen, 6);
    spur.translate(0, spurLen * 0.45, 0);
    spur.rotateZ(1.02);
    spur.rotateY(a);
    spur.translate(Math.cos(a) * rBot * 0.45, -0.25, -Math.sin(a) * rBot * 0.45);
    parts.push(spur);
  }

  // Sculpted 3D Wooden Bough Arms protruding from the upper trunk under the foliage whorls
  if (withBranches) {
    const armCount = 8;
    for (let b = 0; b < armCount; b++) {
      const f = b / (armCount - 1);
      const y = THREE.MathUtils.lerp(height * 0.28, height * 0.78, f);
      const a = b * 2.39996; // golden angle phyllotaxis
      const len = THREE.MathUtils.lerp(rBot * 3.8, rBot * 1.6, f);
      const arm = new THREE.CylinderGeometry(0.05, 0.14 * (1 - f * 0.45), len, 5);
      arm.translate(0, len * 0.5, 0);
      arm.rotateZ(1.18 + (b % 2) * 0.12);
      arm.rotateY(a);
      arm.translate(0, y, 0);
      parts.push(arm);
    }
  }

  return mergeNormalized(parts);
}

/**
 * Next-Level 3D Curved Arched Conifer / Alpine Spruce Bough Whorls (ZERO flat cones!)
 * 7 vertical tiers of gracefully arched 3D needle-bough paddles that droop under gravity + snow
 */
function createConiferBoughsGeo(startY: number, topY: number, maxRadius: number): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  const tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const y = THREE.MathUtils.lerp(startY, topY, f);
    // Natural conifer silhouette: wide full lower skirt tapering gracefully to a spire
    const profile = Math.pow(1 - f * 0.78, 0.88);
    const radius = maxRadius * profile;
    const cardW = radius * 1.48;
    const cardH = radius * 1.62;
    const branchesInTier = t < 2 ? 6 : t < 5 ? 5 : 4;
    const twistOffset = t * 0.92;

    for (let b = 0; b < branchesInTier; b++) {
      const a = (b / branchesInTier) * Math.PI * 2 + twistOffset;
      // 2x3 subdivided curved 3D bough card (arches slightly down along length & cups across width)
      const card = new THREE.PlaneGeometry(cardW, cardH, 2, 3);
      const pos = card.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) {
        const px = pos.getX(k);
        const py = pos.getY(k);
        const lenNorm = (py + cardH * 0.5) / cardH; // 0 base -> 1 outer tip
        const widthNorm = Math.abs(px) / (cardW * 0.5);
        // Positive Z bends downward under rotateX(+droopAngle) for natural gravity & snow droop!
        const droopZ = Math.sin(lenNorm * Math.PI * 0.88) * radius * 0.2 + widthNorm * widthNorm * radius * 0.16;
        pos.setZ(k, droopZ);
      }
      card.computeVertexNormals();
      card.translate(0, cardH * 0.46, 0);
      const droopAngle = THREE.MathUtils.lerp(1.38, 0.84, f) + ((b % 3) - 1) * 0.06;
      card.rotateX(droopAngle);
      card.rotateY(a);
      card.translate(0, y + ((b % 2) - 0.5) * 0.34, 0);
      cards.push(card);
    }
  }

  // 3-plane crossed 3D evergreen crown leader spire at the very top
  for (let k = 0; k < 3; k++) {
    const tip = new THREE.PlaneGeometry(maxRadius * 0.54, maxRadius * 1.05, 1, 2);
    tip.rotateY((k * Math.PI) / 3);
    tip.translate(0, topY + maxRadius * 0.36, 0);
    cards.push(tip);
  }

  return mergeNormalized(cards);
}

/**
 * Next-Level Sculpted Broadleaf Oak & Golden Maple Skeleton
 * Fluted buttress trunk -> 5 diverging primary limbs -> 10 forked secondary upper branches
 */
function createBroadleafTrunkGeo(): THREE.BufferGeometry {
  const main = createConiferTrunkGeo(5.2, 0.34, 0.72, false);
  const parts: THREE.BufferGeometry[] = [main];

  // 5 Primary structural limbs radiating organically from the main trunk crown
  const limbAngles = [0.15, 1.38, 2.65, 3.92, 5.18];
  for (let i = 0; i < limbAngles.length; i++) {
    const a = limbAngles[i];
    const len = 3.45 + (i % 2) * 0.72;
    const tilt = 0.54 + (i % 3) * 0.12;
    const baseY = 3.35 + (i % 2) * 0.65;

    const limb = new THREE.CylinderGeometry(0.14, 0.28, len, 7, 3);
    // Subtle organic bend in primary limb
    const lPos = limb.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < lPos.count; k++) {
      const ly = lPos.getY(k);
      const t = (ly + len * 0.5) / len;
      lPos.setX(k, lPos.getX(k) + Math.sin(t * Math.PI) * 0.22);
    }
    limb.computeVertexNormals();
    limb.translate(0, len * 0.5, 0);
    limb.rotateZ(tilt);
    limb.rotateY(a);
    limb.translate(0, baseY, 0);
    parts.push(limb);

    // 2 Forked Secondary Upper Branches splitting off each primary limb into the canopy
    const forkDist = len * 0.72;
    const forkX = -Math.sin(tilt) * forkDist * Math.cos(a);
    const forkZ = Math.sin(tilt) * forkDist * Math.sin(a);
    const forkY = baseY + Math.cos(tilt) * forkDist;

    for (let s = 0; s < 2; s++) {
      const subLen = 2.15 + s * 0.35;
      const sub = new THREE.CylinderGeometry(0.055, 0.12, subLen, 5);
      sub.translate(0, subLen * 0.5, 0);
      sub.rotateZ(tilt + (s === 0 ? 0.34 : -0.26));
      sub.rotateY(a + (s === 0 ? 0.52 : -0.48));
      sub.translate(forkX, forkY, forkZ);
      parts.push(sub);
    }
  }
  return mergeNormalized(parts);
}

/**
 * Volumetric Next-Level Broadleaf Crown:
 * 12 sculpted sub-crowns x 3 crossed curved botanical leaf-cluster domes = 36 curved 3D leaf cards!
 */
function createBroadleafCanopyGeo(): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  const clusters: [number, number, number, number][] = [
    [0.0, 8.2, 0.0, 4.15],
    [-2.4, 6.4, 1.5, 3.55],
    [2.5, 6.6, -1.4, 3.65],
    [1.9, 6.1, 2.2, 3.45],
    [-2.1, 6.7, -2.0, 3.5],
    [0.3, 9.2, 0.4, 3.4],
    [-1.4, 8.3, -1.1, 3.25],
    [1.6, 8.1, 0.9, 3.2],
    [-2.9, 7.2, -0.2, 3.05],
    [2.8, 7.3, 0.5, 3.1],
    [0.2, 6.5, -2.7, 3.15],
    [-0.4, 6.3, 2.8, 3.1],
  ];

  for (let i = 0; i < clusters.length; i++) {
    const [cx, cy, cz, sz] = clusters[i];
    // 3 intersecting gently domed leaf cards per branch sub-crown for rich 360-degree depth
    for (let p = 0; p < 3; p++) {
      const card = new THREE.PlaneGeometry(sz, sz, 2, 2);
      const pos = card.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) {
        const px = pos.getX(k);
        const py = pos.getY(k);
        const r2 = (px * px + py * py) / (sz * sz * 0.25);
        // Gentle outward botanical puff curvature so leaves never read as flat billboards
        pos.setZ(k, (1 - Math.min(1.5, r2)) * sz * 0.14);
      }
      card.computeVertexNormals();
      card.rotateX(p === 2 ? Math.PI * 0.36 : ((i * 3 + p) % 5 - 2) * 0.24);
      card.rotateY(i * 0.95 + p * (Math.PI / 3));
      card.rotateZ(((i + p * 2) % 3 - 1) * 0.2);
      card.translate(cx, cy, cz);
      cards.push(card);
    }
  }
  return mergeNormalized(cards);
}

/**
 * Type 4 Dark Forest Tree: Twisted River/Swamp Weeping Willow & Mossy Elder
 * Gnarled leaning trunk + 5 sweeping crooked limbs + cascading drooping foliage curtains.
 */
function createWillowTreeGeos(): { trunk: THREE.BufferGeometry; foliage: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  const main = createConiferTrunkGeo(4.8, 0.3, 0.76, false);
  main.rotateZ(0.08);
  parts.push(main);

  const canopy: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + 0.35;
    const len = 3.8 + (b % 2) * 0.65;
    const limb = new THREE.CylinderGeometry(0.1, 0.24, len, 6);
    limb.translate(0, len * 0.5, 0);
    limb.rotateZ(0.86 + (b % 2) * 0.14);
    limb.rotateY(a);
    limb.translate(0, 3.55, 0);
    parts.push(limb);

    const tipX = -Math.sin(0.88) * len * 0.85 * Math.cos(a);
    const tipZ = Math.sin(0.88) * len * 0.85 * Math.sin(a);
    const tipY = 3.55 + Math.cos(0.88) * len * 0.85;

    // Cascading drooping willow leaf veil cards around each limb tip
    for (let v = 0; v < 3; v++) {
      const drape = new THREE.PlaneGeometry(3.1, 4.4, 1, 2);
      drape.rotateY(a + v * (Math.PI / 3));
      drape.translate(tipX, tipY - 1.05, tipZ);
      canopy.push(drape);
    }
  }
  // Crown tuft dome
  for (let c = 0; c < 3; c++) {
    const crown = new THREE.PlaneGeometry(4.2, 3.8, 1, 2);
    crown.rotateY((c * Math.PI) / 3);
    crown.translate(0, 6.2, 0);
    canopy.push(crown);
  }

  return {
    trunk: mergeNormalized(parts),
    foliage: mergeNormalized(canopy),
  };
}

/**
 * Dense 3-Crossed-Plane Wild Jungle Grass Clump (lush, layered 60-degree star tuft)
 * Thick and volumetric from every angle while staying super fast (6 triangles total)!
 */
function createGrassTuftGeo(): THREE.BufferGeometry {
  const planes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.PlaneGeometry(1.62, 0.9, 1, 1);
    p.translate(0, 0.42, 0);
    p.rotateX((i - 1) * 0.11);
    p.rotateY((i * Math.PI) / 3 + 0.25);
    planes.push(p);
  }
  return mergeNormalized(planes);
}

/**
 * Lush Deep-Jungle 6-Frond Arching Fern & Undergrowth Shrub Cluster
 */
function createFernClusterGeo(): THREE.BufferGeometry {
  const fronds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.18;
    const f = new THREE.PlaneGeometry(1.22, 1.72, 1, 3);
    const pos = f.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const py = pos.getY(k);
      const norm = (py + 0.86) / 1.72;
      // Positive Z droops frond tips naturally downward under rotateX(+theta)
      pos.setZ(k, norm * norm * 0.62);
    }
    f.computeVertexNormals();
    f.translate(0, 0.82, 0);
    f.rotateX(0.95 + (i % 2) * 0.22);
    f.rotateY(a);
    fronds.push(f);
  }
  return mergeNormalized(fronds);
}

/**
 * Organically displaced realistic sculpted granite boulder (not a flat dodecahedron)
 */
function createRealisticBoulderGeo(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 2.7 + z * 1.9) * 0.16;
    const n2 = Math.cos(y * 3.1 - x * 2.3) * 0.12;
    const scale = 0.88 + n1 + n2;
    // Slightly flatter base so rocks sit naturally embedded in terrain
    const yScale = y < 0 ? 0.62 : 0.84;
    pos.setXYZ(i, x * scale * 1.15, y * scale * yScale, z * scale * 0.98);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Injects traveling GPU wind waves into any instanced vegetation PBR material
 * while preserving 100% of lighting, shadows, fog, and alpha-cutout crispness.
 */
function applyWindSwayShader(
  material: THREE.Material,
  windUniforms: { uWindTime: { value: number }; uWindStrength: { value: number } },
  amplitude: number,
  heightPivot: number,
  phaseScale: number,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.vertexShader =
      `uniform float uWindTime;\nuniform float uWindStrength;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float windMask = clamp((position.y - ${heightPivot.toFixed(2)}) * 1.15, 0.0, 2.0);
        #ifdef USE_INSTANCING
          vec2 worldAnchor = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        #else
          vec2 worldAnchor = vec2(0.0, 0.0);
        #endif
        float gustWave = sin(uWindTime * 2.15 + worldAnchor.x * ${phaseScale.toFixed(3)} + worldAnchor.y * ${(phaseScale * 0.73).toFixed(3)});
        float flutter = cos(uWindTime * 4.4 + worldAnchor.x * 0.42 + position.x * 2.0) * 0.25;
        float sway = (gustWave + flutter) * ${amplitude.toFixed(3)} * uWindStrength * windMask;
        transformed.x += sway;
        transformed.z += sway * 0.55;
        `,
      );
  };
}

export function buildWorldEnvironment(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  isSoftwareGl: boolean,
): EnvironmentRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const colliders: StaticCollider[] = [];
  const windUniforms = {
    uWindTime: { value: 0 },
    uWindStrength: { value: 1.0 },
  };

  // 1. Procedural Physical Sky Dome
  const sky = new Sky();
  sky.scale.setScalar(1800);
  scene.add(sky);

  const skyUniforms = sky.material.uniforms;
  skyUniforms['turbidity'].value = 1.9;
  skyUniforms['rayleigh'].value = 0.85;
  skyUniforms['mieCoefficient'].value = 0.0028;
  skyUniforms['mieDirectionalG'].value = 0.86;

  // 2. Visible Radiant Sun Billboard + Solar Corona + Moon + 1,400-Star Night Sky
  const sunMat = new THREE.SpriteMaterial({
    map: textures.sunGlowMap,
    color: 0xfff6dc,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const sunSprite = new THREE.Sprite(sunMat);
  sunSprite.scale.set(165, 165, 1);
  scene.add(sunSprite);
  disposables.push(sunMat);

  const moonGeo = new THREE.SphereGeometry(16, 16, 16);
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xe3eeff,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.visible = false;
  scene.add(moonMesh);
  disposables.push(moonGeo, moonMat);

  // Starfield dome (strictly emerges at twilight/night)
  const starCount = 1400;
  const starPositions = new Float32Array(starCount * 3);
  const starRng = createRng(998877);
  for (let i = 0; i < starCount; i++) {
    const theta = starRng() * Math.PI * 2;
    const phi = Math.acos(0.08 + starRng() * 0.92); // upper sky hemisphere
    const r = 740;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe6f0ff,
    size: 2.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  starField.visible = false;
  scene.add(starField);
  disposables.push(starGeo, starMat);

  // 3. Soft Drifting Cumulus Cloud Deck (18 well-spaced sprites to eliminate sky alpha overdraw)
  const cloudCount = 18;
  const cloudMat = new THREE.SpriteMaterial({
    map: textures.cloudPuffMap,
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    fog: false,
  });
  const cloudData: { sprite: THREE.Sprite; x: number; y: number; z: number; speed: number }[] = [];
  const cloudRng = createRng(445566);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < cloudCount; i++) {
    const x = (cloudRng() - 0.5) * 840;
    const z = (cloudRng() - 0.5) * 840;
    const y = 120 + cloudRng() * 68;
    const sx = 92 + cloudRng() * 110;
    const sy = 40 + cloudRng() * 40;
    const sprite = new THREE.Sprite(cloudMat);
    sprite.position.set(x, y, z);
    sprite.scale.set(sx, sy, 1);
    scene.add(sprite);
    cloudData.push({ sprite, x, y, z, speed: 2.2 + cloudRng() * 3.2 });
  }
  disposables.push(cloudMat);

  // 4. Outdoor Sun + Hemisphere + Rim Lighting Rig
  const sunLight = new THREE.DirectionalLight(0xffe8c2, 2.25);
  sunLight.position.set(110, 120, 80);
  sunLight.castShadow = !isSoftwareGl;
  if (!isSoftwareGl) {
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 320;
    const d = 68;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
  }
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x78b9eb, 0x2a3622, 0.72);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x6398c7, 0.38);
  rimLight.position.set(-90, 40, -80);
  scene.add(rimLight);

  const fog = new THREE.FogExp2(0x0b1812, 0.0046);
  scene.fog = fog;
  scene.background = new THREE.Color(0x0b1812);

  // 5. Massive 2,200m Dark-Green Forest Terrain (168x168 segments — climbable forested mountains, river gorge & mud bog)
  const segs = 168;
  const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colorArray = new Float32Array(posAttr.count * 3);
  const splatArray = new Float32Array(posAttr.count * 4); // x=rock, y=highMoss, z=riverbankMoss, w=trail/mud
  const srgbHelper = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const normal = terrainNormalAt(x, z);
    const trail = trailFactorAt(x, z);
    const mud = mudFactorAt(x, z);
    const rv = riverSampleAt(x, z);

    // Compute per-vertex terrain splat weights (ZERO snow / ZERO desert sand — dark mossy forest floor!)
    const rockW = Math.min(1, THREE.MathUtils.smoothstep(0.84 - normal.y, 0.0, 0.26) + rv.factor * 0.28);
    const highMossW = THREE.MathUtils.smoothstep(y, 18.0, 34.0) * (1 - rockW * 0.65);
    const bankMossW = (1 - THREE.MathUtils.smoothstep(y, 0.25, 3.1)) * (1 - rockW) * (1 - mud * 0.85);
    const trailW = y > WATER_LEVEL + 0.25 ? Math.max(trail * 0.82, mud * 0.92) * (1 - rockW) : 0;

    splatArray[i * 4] = rockW;
    splatArray[i * 4 + 1] = highMossW;
    splatArray[i * 4 + 2] = bankMossW;
    splatArray[i * 4 + 3] = trailW;

    const [tr, tg, tb] = terrainColorAt(x, z);
    const boost = 1.48 * (1 - mud * 0.28);
    srgbHelper.setRGB(
      Math.min(1, tr * boost + 0.06 * (1 - mud * 0.6)),
      Math.min(1, tg * boost + 0.14 * (1 - mud * 0.65)),
      Math.min(1, tb * boost + 0.05 * (1 - mud * 0.65)),
      THREE.SRGBColorSpace,
    );
    colorArray[i * 3] = srgbHelper.r;
    colorArray[i * 3 + 1] = srgbHelper.g;
    colorArray[i * 3 + 2] = srgbHelper.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));
  terrainGeo.setAttribute('aSplat', new THREE.BufferAttribute(splatArray, 4));
  terrainGeo.computeVertexNormals();

  // Fast MeshLambertMaterial with world-space tiling for dark mossy forest ground
  const terrainMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: textures.forestGroundMap,
  });

  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uRockMap = { value: textures.cliffRockMap };
    shader.vertexShader =
      `attribute vec4 aSplat;\nvarying vec4 vSplat;\nvarying vec2 vWorldUv;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vSplat = aSplat;
        vWorldUv = position.xz * 0.068;
        `,
      );
    shader.fragmentShader =
      `uniform sampler2D uRockMap;\nvarying vec4 vSplat;\nvarying vec2 vWorldUv;\n` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #ifdef USE_MAP
          vec4 groundTex = texture2D( map, vWorldUv * 1.35 );
          vec4 rockTex = texture2D( uRockMap, vWorldUv * 0.92 );
          vec3 baseForest = groundTex.rgb * vec3(0.95, 1.32, 0.92);
          vec3 dirtMud = mix(vec3(0.13, 0.11, 0.07), groundTex.rgb * 0.92, 0.42);
          vec3 col = mix(baseForest, dirtMud, vSplat.w);
          vec3 bankCol = vec3(0.15, 0.25, 0.14) * (0.85 + groundTex.g * 0.35);
          col = mix(col, bankCol, vSplat.z);
          vec3 ridgeMoss = vec3(0.14, 0.24, 0.15) * (0.85 + rockTex.g * 0.22);
          col = mix(col, ridgeMoss, vSplat.y);
          vec3 cliffCol = rockTex.rgb * vec3(0.88, 1.02, 0.90);
          col = mix(col, cliffCol, vSplat.x);
          diffuseColor.rgb *= col;
        #endif
        `,
      );
  };

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 5b. Seamless Endless Horizon Dark-Green Forested Mountain Ring (extends out to 3,600m)
  const horizonGeo = new THREE.RingGeometry(TERRAIN_SIZE * 0.47, 3600, 72, 6);
  horizonGeo.rotateX(-Math.PI / 2);
  const hPos = horizonGeo.attributes.position as THREE.BufferAttribute;
  const hCol = new Float32Array(hPos.count * 3);
  for (let i = 0; i < hPos.count; i++) {
    const hx = hPos.getX(i);
    const hz = hPos.getZ(i);
    const dist = Math.hypot(hx, hz);
    const outerT = THREE.MathUtils.smoothstep(dist, TERRAIN_SIZE * 0.48, 2800);
    const isOceanSector = hx > 250 && hz > 250;
    const baseRimY = groundHeightAt(
      THREE.MathUtils.clamp(hx, -TERRAIN_SIZE * 0.48, TERRAIN_SIZE * 0.48),
      THREE.MathUtils.clamp(hz, -TERRAIN_SIZE * 0.48, TERRAIN_SIZE * 0.48),
    );
    const ridgeWave =
      Math.max(0, fbm2D(hx * 0.0012, hz * 0.0012, 3) + 0.35) * 95 * outerT +
      Math.sin(Math.atan2(hz, hx) * 7) * 18 * outerT;
    const hy = isOceanSector
      ? THREE.MathUtils.lerp(baseRimY, -6.5, outerT)
      : baseRimY * (1 - outerT * 0.45) + ridgeWave;
    hPos.setY(i, hy - 0.8);

    const ridgeShade = Math.min(1, Math.max(0, hy / 60));
    srgbHelper.setRGB(
      THREE.MathUtils.lerp(0.08, 0.14, ridgeShade),
      THREE.MathUtils.lerp(0.18, 0.22, ridgeShade),
      THREE.MathUtils.lerp(0.09, 0.14, ridgeShade),
      THREE.SRGBColorSpace,
    );
    hCol[i * 3] = srgbHelper.r;
    hCol[i * 3 + 1] = srgbHelper.g;
    hCol[i * 3 + 2] = srgbHelper.b;
  }
  horizonGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
  horizonGeo.computeVertexNormals();
  const horizonMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  scene.add(horizonMesh);
  disposables.push(horizonGeo, horizonMat);

  // 6. Dark Emerald Forest Backwater & River Basin Plane
  const waterGeo = new THREE.PlaneGeometry(5200, 5200, isSoftwareGl ? 1 : 22, isSoftwareGl ? 1 : 22);
  waterGeo.rotateX(-Math.PI / 2);

  const waterMat = new THREE.MeshPhongMaterial({
    color: 0x093832,
    specular: 0x5c8f86,
    shininess: 76,
    normalMap: textures.waterNormalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    transparent: true,
    opacity: 0.88,
  });

  const waterShaderUniforms = { uTime: { value: 0 } };
  if (!isSoftwareGl) {
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterShaderUniforms.uTime;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float w1 = sin(position.x * 0.09 + uTime * 1.45) * 0.10;
          float w2 = cos(position.z * 0.11 - uTime * 1.15) * 0.08;
          transformed.y += w1 + w2;
          `,
        );
    };
  }

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 6b. Flowing Animated 3D Mountain-to-Lagoon River Ribbon with Whitewater Rapids!
  const riverCanvas = document.createElement('canvas');
  riverCanvas.width = 256;
  riverCanvas.height = 512;
  const rctx = riverCanvas.getContext('2d')!;
  const rGrad = rctx.createLinearGradient(0, 0, 256, 0);
  rGrad.addColorStop(0.0, 'rgba(18, 56, 48, 0.0)');
  rGrad.addColorStop(0.14, 'rgba(16, 66, 56, 0.84)');
  rGrad.addColorStop(0.5, 'rgba(10, 52, 46, 0.94)');
  rGrad.addColorStop(0.86, 'rgba(16, 66, 56, 0.84)');
  rGrad.addColorStop(1.0, 'rgba(18, 56, 48, 0.0)');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, 256, 512);
  // Subtle eerie misty foam streaks & current lines
  const rTexRng = createRng(991144);
  for (let i = 0; i < 110; i++) {
    const rx = 24 + rTexRng() * 208;
    const ry = rTexRng() * 512;
    const rw = 3 + rTexRng() * 9;
    const rh = 24 + rTexRng() * 72;
    const edgeBoost = Math.abs(rx - 128) > 74 ? 0.24 : 0.14;
    rctx.fillStyle = `rgba(176, 214, 202, ${edgeBoost + rTexRng() * 0.12})`;
    rctx.beginPath();
    rctx.ellipse(rx, ry, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
    rctx.fill();
  }
  const riverFlowTex = new THREE.CanvasTexture(riverCanvas);
  riverFlowTex.wrapS = THREE.ClampToEdgeWrapping;
  riverFlowTex.wrapT = THREE.RepeatWrapping;
  riverFlowTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(riverFlowTex);

  const riverCurvePts = RIVER_WAYPOINTS.map(([wx, wz, , wy]) => new THREE.Vector3(wx, wy, wz));
  const riverCurve = new THREE.CatmullRomCurve3(riverCurvePts);
  const riverSegsL = 110;
  const riverSegsW = 4;
  const rVerts: number[] = [];
  const rUvs: number[] = [];
  const rIndices: number[] = [];
  let accumLen = 0;
  let prevPt = riverCurve.getPoint(0);

  for (let i = 0; i <= riverSegsL; i++) {
    const t = i / riverSegsL;
    const pt = riverCurve.getPoint(t);
    const tang = riverCurve.getTangent(t);
    accumLen += pt.distanceTo(prevPt);
    prevPt = pt;

    const sideX = -tang.z;
    const sideZ = tang.x;
    const sideLen = Math.hypot(sideX, sideZ) || 1;
    const nx = sideX / sideLen;
    const nz = sideZ / sideLen;

    // Interpolate local river width from waypoints
    const wpFloat = t * (RIVER_WAYPOINTS.length - 1);
    const wpIdx = Math.min(RIVER_WAYPOINTS.length - 2, Math.floor(wpFloat));
    const wpFrac = wpFloat - wpIdx;
    const width =
      RIVER_WAYPOINTS[wpIdx][2] + (RIVER_WAYPOINTS[wpIdx + 1][2] - RIVER_WAYPOINTS[wpIdx][2]) * wpFrac;
    const halfW = width * 0.62;

    for (let j = 0; j <= riverSegsW; j++) {
      const u = j / riverSegsW;
      const offset = (u - 0.5) * 2 * halfW;
      const vx = pt.x + nx * offset;
      const vz = pt.z + nz * offset;
      // Lift slightly above carved bed & match river elevation
      const vy = Math.max(WATER_LEVEL + 0.04, pt.y + 0.08);
      rVerts.push(vx, vy, vz);
      rUvs.push(u, accumLen / 18);
    }
  }
  const rowStride = riverSegsW + 1;
  for (let i = 0; i < riverSegsL; i++) {
    for (let j = 0; j < riverSegsW; j++) {
      const a = i * rowStride + j;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      rIndices.push(a, c, b, b, c, d);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
  riverGeo.setIndex(rIndices);
  riverGeo.computeVertexNormals();

  const riverMat = new THREE.MeshPhongMaterial({
    color: 0x528275,
    specular: 0x9ac7ba,
    shininess: 92,
    map: riverFlowTex,
    normalMap: textures.waterNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.renderOrder = 2;
  scene.add(riverMesh);
  disposables.push(riverGeo, riverMat);

  // 6c. Glossy Wet Off-Road Mud Bog Puddles (SW/West Mud Marsh)
  const mudPuddleMat = new THREE.MeshPhongMaterial({
    color: 0x2c1f14,
    specular: 0x806e58,
    shininess: 92,
    transparent: true,
    opacity: 0.84,
  });
  const mudPuddleGeo = new THREE.CircleGeometry(1, 14);
  mudPuddleGeo.rotateX(-Math.PI / 2);
  const mudRng = createRng(552211);
  const mudCenters: [number, number, number][] = [
    [-108, 74, 48],
    [-178, 118, 42],
    [-42, 122, 34],
  ];
  for (const [cx, cz, spread] of mudCenters) {
    for (let p = 0; p < 7; p++) {
      const a = mudRng() * Math.PI * 2;
      const r = Math.sqrt(mudRng()) * spread;
      const px = cx + Math.cos(a) * r;
      const pz = cz + Math.sin(a) * r;
      const py = groundHeightAt(px, pz);
      if (py < WATER_LEVEL + 0.25) continue;
      const puddle = new THREE.Mesh(mudPuddleGeo, mudPuddleMat);
      const sx = 3.8 + mudRng() * 6.5;
      const sz = 3.2 + mudRng() * 5.8;
      puddle.position.set(px, py + 0.06, pz);
      puddle.scale.set(sx, 1, sz);
      puddle.rotation.y = mudRng() * Math.PI * 2;
      scene.add(puddle);
    }
  }
  disposables.push(mudPuddleGeo, mudPuddleMat);

  // =========================================================================
  // 7. SINGLE COHESIVE DARK-GREEN HORROR FOREST (4 DISTINCT DARK-GREEN TREE SPECIES)
  // =========================================================================
  const rng = createRng(20261206);

  type TreeSlot = { x: number; y: number; z: number; s: number; ry: number; colorHex: number };
  const coniferSlots: TreeSlot[] = [];
  const hemlockSlots: TreeSlot[] = [];
  const broadleafSlots: TreeSlot[] = [];
  const willowSlots: TreeSlot[] = [];
  const boulderSlots: { x: number; y: number; z: number; s: number; rx: number; ry: number; tint: number }[] = [];
  const logSlots: { x: number; y: number; z: number; s: number; ry: number; rx: number }[] = [];

  const isClearOfStructures = (x: number, z: number, minPad = 14): boolean => {
    // Keep Central Forest Tower-House & 2-flight exterior stairs pad completely clear
    if (Math.hypot(x - TOWER_X, z - TOWER_Z) < 15.8) return false;
    if (Math.abs(x - TOWER_X) < 9.5 && z > TOWER_Z - 4 && z < TOWER_Z + 12) return false;
    // Keep Timber River Bridge deck & approach road (-98..-16, z around BRIDGE_Z) completely clear
    if (Math.abs(x - BRIDGE_X) <= BRIDGE_HALF_LEN + BRIDGE_RAMP_LEN + 4 && Math.abs(z - BRIDGE_Z) <= BRIDGE_HALF_WIDTH + 5) {
      return false;
    }
    if (x >= -98 && x <= -16 && Math.abs(z - BRIDGE_Z) < 11.5) return false;
    // Keep Bridge-to-Tower sightline & arrival lane clean
    if (Math.hypot(x - 71, z - 73) < 15) return false;
    if (trailFactorAt(x, z) > 0.24) return false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < minPad) return false;
    }
    return true;
  };

  const redwoodGreens = [0x264d24, 0x1d3b1c, 0x2e592b, 0x193317];
  const hemlockGreens = [0x1c3a25, 0x24472c, 0x152b1b, 0x2c5234];
  const oakDarkGreens = [0x24451f, 0x2d5426, 0x1b3618, 0x355e2c, 0x1e3b22];
  const willowMossGreens = [0x214023, 0x2a4f2b, 0x18301a, 0x254529];

  // Scatter dense, eerie dark-green mixed trees across the 1,700m+ endless wilderness
  for (let i = 0; i < 8200; i++) {
    const angle = rng() * Math.PI * 2;
    const radialBias =
      i < 820
        ? 16 + Math.sqrt(rng()) * 135
        : i < 3100
        ? 85 + Math.sqrt(rng()) * 420
        : 215 + Math.sqrt(rng()) * (WORLD_RADIUS + 40);
    const x = Math.cos(angle) * radialBias;
    const z = Math.sin(angle) * radialBias;

    if (!isClearOfStructures(x, z, 15.5)) continue;
    if (riverSampleAt(x, z).factor > 0.14 || mudFactorAt(x, z) > 0.54) continue;
    const y = groundHeightAt(x, z);
    const norm = terrainNormalAt(x, z);
    if (norm.y < 0.66 || y < WATER_LEVEL + 0.35) continue;

    const deepFactor = THREE.MathUtils.smoothstep(radialBias, 150, 520);
    const deepGrowth = 1 + deepFactor * 0.32;
    const mixRoll = rng();

    // 4 distinct dark-green forest tree types balanced naturally across every quadrant
    if (mixRoll < 0.36 && coniferSlots.length < 950) {
      const s = (0.98 + rng() * 0.68) * deepGrowth;
      coniferSlots.push({
        x,
        y: y - 0.25,
        z,
        s,
        ry: rng() * Math.PI * 2,
        colorHex: redwoodGreens[Math.floor(rng() * redwoodGreens.length)],
      });
      if (radialBias < WORLD_RADIUS) {
        colliders.push({ id: `red-${coniferSlots.length}`, x, z, radius: 0.62 * s, baseY: y - 0.5, height: 16 * s });
      }
    } else if (mixRoll < 0.64 && hemlockSlots.length < 620) {
      const s = (0.94 + rng() * 0.64) * deepGrowth;
      hemlockSlots.push({
        x,
        y: y - 0.25,
        z,
        s,
        ry: rng() * Math.PI * 2,
        colorHex: hemlockGreens[Math.floor(rng() * hemlockGreens.length)],
      });
      if (radialBias < WORLD_RADIUS) {
        colliders.push({ id: `hem-${hemlockSlots.length}`, x, z, radius: 0.54 * s, baseY: y - 0.5, height: 14 * s });
      }
    } else if (mixRoll < 0.86 && broadleafSlots.length < 760) {
      const s = (0.92 + rng() * 0.54) * deepGrowth;
      broadleafSlots.push({
        x,
        y: y - 0.22,
        z,
        s,
        ry: rng() * Math.PI * 2,
        colorHex: oakDarkGreens[Math.floor(rng() * oakDarkGreens.length)],
      });
      if (radialBias < WORLD_RADIUS) {
        colliders.push({ id: `oak-${broadleafSlots.length}`, x, z, radius: 0.56 * s, baseY: y - 0.5, height: 11 * s });
      }
    } else if (willowSlots.length < 360) {
      const s = (0.9 + rng() * 0.48) * deepGrowth;
      willowSlots.push({
        x,
        y: y - 0.22,
        z,
        s,
        ry: rng() * Math.PI * 2,
        colorHex: willowMossGreens[Math.floor(rng() * willowMossGreens.length)],
      });
      if (radialBias < WORLD_RADIUS) {
        colliders.push({ id: `wil-${willowSlots.length}`, x, z, radius: 0.52 * s, baseY: y - 0.5, height: 9.5 * s });
      }
    }
  }

  // Scatter 680 sculpted granite boulders & SMALL STONES — EVERY SINGLE ROCK has real physics collision / step-up!
  for (let i = 0; i < 2400 && boulderSlots.length < 680; i++) {
    const angle = rng() * Math.PI * 2;
    const r =
      i < 420
        ? 14 + Math.sqrt(rng()) * 130
        : 35 + Math.sqrt(rng()) * (WORLD_RADIUS - 10);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (!isClearOfStructures(x, z, 11.5)) continue;
    if (trailFactorAt(x, z) > 0.35) continue;
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL - 0.4) continue;
    const isSmallStone = i % 2 === 0;
    const s = isSmallStone ? 0.36 + rng() * 0.44 : 0.85 + rng() * 1.4;
    const tint = i % 3 === 0 ? 0x6f7a70 : 0x828c80;
    boulderSlots.push({ x, y: y - 0.22 * s, z, s, rx: rng() * 0.4, ry: rng() * Math.PI * 2, tint });
    if (r < WORLD_RADIUS) {
      colliders.push({
        id: `rock-${boulderSlots.length}`,
        x,
        z,
        radius: Math.max(0.32, 0.78 * s),
        baseY: y - 0.35,
        height: Math.max(0.42, 1.32 * s),
      });
    }
  }

  // Scatter 140 fallen mossy timber logs — EVERY log gets 3 solid colliders along its rotated trunk!
  for (let i = 0; i < 650 && logSlots.length < 140; i++) {
    const angle = rng() * Math.PI * 2;
    const r = i < 160 ? 20 + Math.sqrt(rng()) * 140 : 40 + Math.sqrt(rng()) * (WORLD_RADIUS - 25);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (!isClearOfStructures(x, z, 13)) continue;
    if (riverSampleAt(x, z).factor > 0.12) continue;
    const y = groundHeightAt(x, z);
    const norm = terrainNormalAt(x, z);
    if (y < WATER_LEVEL + 1.0 || norm.y < 0.82) continue;
    const s = 0.85 + rng() * 0.7;
    const ry = rng() * Math.PI * 2;
    logSlots.push({ x, y: y + 0.18, z, s, ry, rx: Math.PI / 2 });
    const axX = Math.sin(ry);
    const axZ = Math.cos(ry);
    for (let seg = -1; seg <= 1; seg++) {
      const off = seg * 1.55 * s;
      colliders.push({
        id: `log-${logSlots.length}-${seg + 1}`,
        x: x + axX * off,
        z: z + axZ * off,
        radius: 0.44 * s,
        baseY: y - 0.1,
        height: 0.62 * s,
      });
    }
  }

  const tmpColor = new THREE.Color();

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    items: { x: number; y: number; z: number; s: number; ry: number; rx?: number }[],
    tintFn?: (i: number) => THREE.Color,
    castShadow = true,
  ) => {
    if (items.length === 0) return;
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    mesh.castShadow = castShadow && !isSoftwareGl;
    mesh.receiveShadow = true;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(it.rx ?? 0, it.ry, 0);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (tintFn) {
        mesh.setColorAt(i, tintFn(i));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    disposables.push(geo, mat);
  };

  const barkMat = new THREE.MeshLambertMaterial({
    color: 0xd0c6b8,
    map: textures.barkMap,
  });

  // Tree Type 1: Giant Dark-Green Forest Redwoods
  const coniferTrunkGeo = createConiferTrunkGeo(15.2, 0.17, 0.78, true);
  const coniferBoughGeo = createConiferBoughsGeo(3.4, 15.0, 3.65);
  const coniferFolMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.pineBranchMap,
    emissive: 0x0f2210,
    emissiveIntensity: 0.24,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(coniferFolMat, windUniforms, 0.24, 2.5, 0.08);
  addInstanced(coniferTrunkGeo, barkMat, coniferSlots, undefined, true);
  addInstanced(
    coniferBoughGeo,
    coniferFolMat,
    coniferSlots,
    (i) => tmpColor.setHex(coniferSlots[i].colorHex).offsetHSL(((i % 5) - 2) * 0.008, 0.03, ((i % 5) - 2) * 0.02),
    false,
  );

  // Tree Type 2: Drooping Shadow Hemlock Spruces (dark pine foliage — zero white snow)
  const hemlockTrunkGeo = createConiferTrunkGeo(12.6, 0.14, 0.58, true);
  const hemlockBoughGeo = createConiferBoughsGeo(2.4, 12.4, 3.15);
  const hemlockFolMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.pineBranchMap,
    emissive: 0x0d1f14,
    emissiveIntensity: 0.22,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(hemlockFolMat, windUniforms, 0.22, 2.0, 0.09);
  addInstanced(hemlockTrunkGeo, barkMat, hemlockSlots, undefined, true);
  addInstanced(
    hemlockBoughGeo,
    hemlockFolMat,
    hemlockSlots,
    (i) => tmpColor.setHex(hemlockSlots[i].colorHex).offsetHSL(0, 0.02, ((i % 5) - 2) * 0.02),
    false,
  );

  // Tree Type 3: Mossy Gnarled Ancient Oaks (15-branch skeleton + dark emerald leaf domes)
  const broadleafTrunkGeo = createBroadleafTrunkGeo();
  const broadleafCanopyGeo = createBroadleafCanopyGeo();
  const broadleafFolMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.leafClusterMap,
    emissive: 0x102110,
    emissiveIntensity: 0.2,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(broadleafFolMat, windUniforms, 0.28, 3.8, 0.085);
  addInstanced(broadleafTrunkGeo, barkMat, broadleafSlots, undefined, true);
  addInstanced(
    broadleafCanopyGeo,
    broadleafFolMat,
    broadleafSlots,
    (i) => tmpColor.setHex(broadleafSlots[i].colorHex).offsetHSL(((i % 5) - 2) * 0.008, 0.03, ((i % 5) - 2) * 0.02),
    false,
  );

  // Tree Type 4: Dark Forest Weeping Willows (cascading drooping green leaf veils)
  const { trunk: willowTrunkGeo, foliage: willowFoliageGeo } = createWillowTreeGeos();
  const willowTrunkMat = new THREE.MeshLambertMaterial({
    color: 0x998e7c,
    map: textures.barkMap,
  });
  const willowFolMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.leafClusterMap,
    emissive: 0x102412,
    emissiveIntensity: 0.22,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(willowFolMat, windUniforms, 0.36, 3.2, 0.11);
  addInstanced(willowTrunkGeo, willowTrunkMat, willowSlots, undefined, true);
  addInstanced(
    willowFoliageGeo,
    willowFolMat,
    willowSlots,
    (i) => tmpColor.setHex(willowSlots[i].colorHex).offsetHSL(((i % 5) - 2) * 0.008, 0.03, ((i % 4) - 1) * 0.02),
    false,
  );

  // E. Sculpted Realistic Granite Boulders
  const boulderGeo = createRealisticBoulderGeo();
  const boulderMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.cliffRockMap,
  });
  addInstanced(
    boulderGeo,
    boulderMat,
    boulderSlots,
    (i) => tmpColor.setHex(boulderSlots[i].tint).offsetHSL(0, 0, ((i % 5) - 2) * 0.025),
    false,
  );

  // F. Fallen Mossy Forest Logs
  const logGeo = new THREE.CylinderGeometry(0.28, 0.36, 4.8, 7);
  addInstanced(logGeo, barkMat, logSlots, undefined, false);

  // =========================================================================
  // 8. DENSE WILD JUNGLE WRAPPING GRASS FIELD (3,000 FAST 3-PLANE LAMBERT TUFTS)
  // =========================================================================
  const GRASS_MAX = 3000;
  const GRASS_SPAN = 88;
  const GRASS_HALF = GRASS_SPAN * 0.5;
  const grassRng = createRng(771122);
  const grassGeo = createGrassTuftGeo();
  const grassMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.grassTuftMap,
    emissive: 0x1c3012,
    emissiveIntensity: 0.38,
    alphaTest: 0.33,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(grassMat, windUniforms, 0.3, 0.04, 0.17);
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, GRASS_MAX);
  grassMesh.castShadow = false;
  grassMesh.receiveShadow = false;
  grassMesh.frustumCulled = false;

  const grassX = new Float32Array(GRASS_MAX);
  const grassZ = new Float32Array(GRASS_MAX);
  const grassScale = new Float32Array(GRASS_MAX);
  const grassRot = new Float32Array(GRASS_MAX);

  const placeGrassInstance = (i: number, wx: number, wz: number) => {
    const y = groundHeightAt(wx, wz);
    const trail = trailFactorAt(wx, wz);
    const rv = riverSampleAt(wx, wz);
    const mud = mudFactorAt(wx, wz);
    if (y < WATER_LEVEL + 0.42 || y > 23.5 || trail > 0.54 || rv.factor > 0.22 || mud > 0.62) {
      dummy.position.set(wx, -50, wz);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
      return;
    }
    const nearBridgeRoad = Math.hypot(wx - BRIDGE_X, wz - BRIDGE_Z) < 12 ? 0.48 : 1.0;
    const distDeep = THREE.MathUtils.smoothstep(Math.hypot(wx, wz), 120, 420);
    const s = grassScale[i] * nearBridgeRoad * (1 + distDeep * 0.38);
    dummy.position.set(wx, y - 0.05, wz);
    dummy.rotation.set(0, grassRot[i], 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);

    const hex = i % 3 === 0 ? 0x3b692c : i % 2 === 0 ? 0x2c5222 : 0x487532;
    tmpColor
      .setHex(hex)
      .offsetHSL(((i % 7) - 3) * 0.008, 0.03, ((i % 5) - 2) * 0.02 - distDeep * 0.06);
    grassMesh.setColorAt(i, tmpColor);
  };

  for (let i = 0; i < GRASS_MAX; i++) {
    grassX[i] = (grassRng() - 0.5) * GRASS_SPAN;
    grassZ[i] = (grassRng() - 0.5) * GRASS_SPAN;
    grassScale[i] = 0.72 + grassRng() * 0.76;
    grassRot[i] = grassRng() * Math.PI * 2;
    placeGrassInstance(i, grassX[i], grassZ[i]);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);
  disposables.push(grassGeo, grassMat);

  // Lush Deep-Jungle Ferns & Undergrowth Shrubs (950 dark-green clusters)
  const fernCountTarget = 950;
  const fernSlots: { x: number; y: number; z: number; s: number; ry: number; color: number }[] = [];
  for (let i = 0; i < fernCountTarget * 3 && fernSlots.length < fernCountTarget; i++) {
    const r = i < 320 ? 10 + Math.sqrt(grassRng()) * 145 : 30 + Math.sqrt(grassRng()) * (WORLD_RADIUS - 15);
    const a = grassRng() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (trailFactorAt(x, z) > 0.36 || riverSampleAt(x, z).factor > 0.16) continue;
    const y = groundHeightAt(x, z);
    if (y < WATER_LEVEL + 0.65 || y > 21.0) continue;
    const norm = terrainNormalAt(x, z);
    if (norm.y < 0.72) continue;
    const isDeep = r > 220;
    const color = isDeep ? 0x264f22 : 0x35692c;
    fernSlots.push({ x, y: y - 0.06, z, s: 0.85 + grassRng() * 0.95, ry: grassRng() * Math.PI * 2, color });
  }

  const fernGeo = createFernClusterGeo();
  const fernMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    map: textures.fernFrondMap,
    emissive: 0x1a3014,
    emissiveIntensity: 0.34,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });
  applyWindSwayShader(fernMat, windUniforms, 0.21, 0.08, 0.14);
  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernSlots.length);
  fernMesh.castShadow = false;
  fernMesh.receiveShadow = false;
  for (let i = 0; i < fernSlots.length; i++) {
    const it = fernSlots[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.ry, 0);
    dummy.scale.setScalar(it.s);
    dummy.updateMatrix();
    fernMesh.setMatrixAt(i, dummy.matrix);
    fernMesh.setColorAt(i, tmpColor.setHex(it.color).offsetHSL(0, 0.03, ((i % 5) - 2) * 0.03));
  }
  fernMesh.instanceMatrix.needsUpdate = true;
  if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
  fernMesh.computeBoundingSphere();
  scene.add(fernMesh);
  disposables.push(fernGeo, fernMat);

  // =========================================================================
  // 9. ZERO-GC REAL-TIME DAY-NIGHT ATMOSPHERE, 4 NIGHT TYPES, CLOUDS & LIGHTNING
  // =========================================================================
  const sunDir = new THREE.Vector3();
  const moonDir = new THREE.Vector3();
  const skySunVec = new THREE.Vector3();
  const lightPosVec = new THREE.Vector3();
  const shadowDirVec = new THREE.Vector3();

  // Pre-allocated dark forest horror color constants (ZERO allocations inside animation loop!)
  const C_NOON_SUN = new THREE.Color(0xcde3d0);
  const C_GOLD_SUN = new THREE.Color(0xb8824d);
  const C_MOON_CLEAR = new THREE.Color(0x638f79);
  const C_MOON_FOG = new THREE.Color(0x4b6959);
  const C_MOON_STORM = new THREE.Color(0x3f5850);
  const C_MOON_BLOOD = new THREE.Color(0xc94230);

  const C_SUN_SPRITE_DAY = new THREE.Color(0xe6f2e2);
  const C_SUN_SPRITE_GOLD = new THREE.Color(0xe39454);

  const C_NOON_SKY = new THREE.Color(0x436b54);
  const C_GOLD_SKY = new THREE.Color(0x6b563c);
  const C_NIGHT_SKY_CLEAR = new THREE.Color(0x0b1c14);
  const C_NIGHT_SKY_BLOOD = new THREE.Color(0x210d0f);
  const C_NIGHT_SKY_STORM = new THREE.Color(0x091410);

  const C_NOON_GND = new THREE.Color(0x1b2e1b);
  const C_GOLD_GND = new THREE.Color(0x1f2416);
  const C_NIGHT_GND = new THREE.Color(0x050b07);

  const C_NOON_FOG = new THREE.Color(0x4a6b56);
  const C_GOLD_FOG = new THREE.Color(0x524c38);
  const C_NIGHT_FOG_CLEAR = new THREE.Color(0x08140e);
  const C_NIGHT_FOG_FOGGY = new THREE.Color(0x0d1b13);
  const C_NIGHT_FOG_BLOOD = new THREE.Color(0x1a0b0d);
  const C_RAIN_TINT = new THREE.Color(0x1b2b22);
  const C_SNOW_TINT = new THREE.Color(0x465c52);

  const C_NOON_WATER = new THREE.Color(0x0b4038);
  const C_GOLD_WATER = new THREE.Color(0x0e3830);
  const C_NIGHT_WATER = new THREE.Color(0x051c18);

  const C_NOON_CLOUD = new THREE.Color(0x9fb8a6);
  const C_GOLD_CLOUD = new THREE.Color(0x9c8266);
  const C_NIGHT_CLOUD = new THREE.Color(0x11241a);
  const C_STORM_CLOUD = new THREE.Color(0x1f2d24);

  const C_MOON_DISC_NORMAL = new THREE.Color(0xdcf0e5);
  const C_MOON_DISC_BLOOD = new THREE.Color(0xe04834);

  let lastCamX = 0;
  let lastCamZ = 0;
  let lastShadowX = 9999;
  let lastShadowZ = 9999;
  let lightningTimer = 6;
  let lightningFlash = 0;
  let fogDistanceScale = 1.0;

  const updateAtmosphere = (cfg: AtmosphereConfig) => {
    const h = ((cfg.timeOfDay % 24) + 24) % 24;
    const sunAngle = ((h - 6.0) / 13.0) * Math.PI;
    const sinElev = Math.sin(sunAngle);
    const elevDeg = sinElev * 58;
    const azimuthDeg = 132 + ((h - 6.0) / 13.0) * 116;

    const phi = THREE.MathUtils.degToRad(90 - Math.max(-18, elevDeg));
    const theta = THREE.MathUtils.degToRad(azimuthDeg);
    sunDir.setFromSphericalCoords(1, phi, theta);

    const skyPhi = THREE.MathUtils.degToRad(90 - Math.max(-4, elevDeg));
    skySunVec.setFromSphericalCoords(1, skyPhi, theta);
    skyUniforms['sunPosition'].value.copy(skySunVec);

    sunSprite.position.set(
      lastCamX + sunDir.x * 540,
      Math.max(-60, sunDir.y * 540),
      lastCamZ + sunDir.z * 540,
    );
    sunSprite.visible = elevDeg > -4;
    sunMat.opacity = THREE.MathUtils.smoothstep(elevDeg, -4, 6);

    moonDir.copy(sunDir).negate();
    moonDir.y = Math.max(0.24, Math.abs(sinElev) * 0.65 + 0.2);
    moonDir.normalize();
    moonMesh.position.set(
      lastCamX + moonDir.x * 520,
      moonDir.y * 520,
      lastCamZ + moonDir.z * 520,
    );

    const dayFactor = THREE.MathUtils.smoothstep(elevDeg, -2, 16);
    const goldenFactor =
      Math.exp(-Math.pow((elevDeg - 6) / 11, 2)) * THREE.MathUtils.smoothstep(elevDeg, -6, 2);
    const nightFactor = 1 - THREE.MathUtils.smoothstep(elevDeg, -5, 6);

    const isStormNight = nightFactor > 0.35 && cfg.nightType === 'storm_gale';
    const isFogNight = nightFactor > 0.35 && cfg.nightType === 'dense_fog';
    const isBloodNight = nightFactor > 0.35 && cfg.nightType === 'predator_blood';

    starField.visible = nightFactor > 0.05 && !isStormNight && !isFogNight;
    starMat.opacity = nightFactor * 0.94;
    moonMesh.visible = nightFactor > 0.05;
    moonMat.opacity = isStormNight ? nightFactor * 0.35 : nightFactor * 0.96;
    moonMat.color.copy(isBloodNight ? C_MOON_DISC_BLOOD : C_MOON_DISC_NORMAL);

    grassMat.emissiveIntensity = 0.24 * dayFactor + 0.06;
    fernMat.emissiveIntensity = 0.24 * dayFactor + 0.05;
    coniferFolMat.emissiveIntensity = 0.26 * dayFactor + 0.05;
    hemlockFolMat.emissiveIntensity = 0.24 * dayFactor + 0.05;
    broadleafFolMat.emissiveIntensity = 0.24 * dayFactor + 0.05;
    willowFolMat.emissiveIntensity = 0.24 * dayFactor + 0.05;

    if (nightFactor > 0.75) {
      sunLight.position.set(lastCamX + moonDir.x * 130, moonDir.y * 130, lastCamZ + moonDir.z * 130);
    } else {
      const lElev = Math.max(8, elevDeg);
      lightPosVec.setFromSphericalCoords(140, THREE.MathUtils.degToRad(90 - lElev), theta);
      sunLight.position.set(lastCamX + lightPosVec.x, lightPosVec.y, lastCamZ + lightPosVec.z);
    }

    skyUniforms['turbidity'].value = THREE.MathUtils.lerp(2.8, 9.0, goldenFactor) * (1 - nightFactor * 0.8);
    skyUniforms['rayleigh'].value = THREE.MathUtils.lerp(0.65, 1.85, goldenFactor) * (1 - nightFactor * 0.92) + 0.05;
    skyUniforms['mieCoefficient'].value = THREE.MathUtils.lerp(0.0032, 0.008, goldenFactor);

    const nightLightCol = isBloodNight
      ? C_MOON_BLOOD
      : isStormNight
      ? C_MOON_STORM
      : isFogNight
      ? C_MOON_FOG
      : C_MOON_CLEAR;
    sunLight.color.copy(C_NOON_SUN).lerp(C_GOLD_SUN, goldenFactor).lerp(nightLightCol, nightFactor);
    const baseNightIntensity = isStormNight ? 0.36 : isFogNight ? 0.38 : 0.56;
    sunLight.intensity =
      THREE.MathUtils.lerp(baseNightIntensity, 1.65, dayFactor) +
      goldenFactor * 0.22 +
      lightningFlash * 3.4;

    sunMat.color.copy(C_SUN_SPRITE_DAY).lerp(C_SUN_SPRITE_GOLD, goldenFactor);

    const nightSkyCol = isBloodNight
      ? C_NIGHT_SKY_BLOOD
      : isStormNight
      ? C_NIGHT_SKY_STORM
      : C_NIGHT_SKY_CLEAR;
    hemiLight.color.copy(C_NOON_SKY).lerp(C_GOLD_SKY, goldenFactor).lerp(nightSkyCol, nightFactor);
    hemiLight.groundColor.copy(C_NOON_GND).lerp(C_GOLD_GND, goldenFactor).lerp(C_NIGHT_GND, nightFactor);
    hemiLight.intensity = THREE.MathUtils.lerp(0.36, 0.84, dayFactor) + lightningFlash * 1.4;

    const nightFogCol = isBloodNight
      ? C_NIGHT_FOG_BLOOD
      : isFogNight
      ? C_NIGHT_FOG_FOGGY
      : C_NIGHT_FOG_CLEAR;
    fog.color.copy(C_NOON_FOG).lerp(C_GOLD_FOG, goldenFactor).lerp(nightFogCol, nightFactor);

    waterMat.color.copy(C_NOON_WATER).lerp(C_GOLD_WATER, goldenFactor).lerp(C_NIGHT_WATER, nightFactor);
    cloudMat.color.copy(C_NOON_CLOUD).lerp(C_GOLD_CLOUD, goldenFactor).lerp(C_NIGHT_CLOUD, nightFactor);

    if (cfg.weather === 'mist' || isFogNight) {
      fog.density = isFogNight ? 0.0096 : 0.0052;
      sunLight.intensity *= 0.82;
      cloudMat.opacity = 0.86;
    } else if (cfg.weather === 'rain' || isStormNight) {
      fog.density = isStormNight ? 0.0072 : 0.0046;
      fog.color.lerp(C_RAIN_TINT, 0.52);
      cloudMat.color.lerp(C_STORM_CLOUD, 0.72);
      cloudMat.opacity = 0.92;
      sunLight.intensity *= 0.74;
    } else if (cfg.weather === 'snow') {
      fog.density = 0.0052;
      fog.color.lerp(C_SNOW_TINT, 0.42);
      cloudMat.opacity = 0.88;
    } else {
      fog.density = THREE.MathUtils.lerp(isBloodNight ? 0.0044 : 0.0036, 0.0022, dayFactor);
      cloudMat.opacity = THREE.MathUtils.lerp(0.45, 0.8, dayFactor);
    }

    const distFromHub = Math.hypot(lastCamX - TOWER_X, lastCamZ - TOWER_Z);
    const deepHorrorFactor = THREE.MathUtils.smoothstep(distFromHub, 75, 220);
    if (deepHorrorFactor > 0.01) {
      fog.density = Math.min(0.0145, fog.density * (1 + deepHorrorFactor * 1.25) + deepHorrorFactor * 0.0018);
      fog.color.lerp(C_NIGHT_FOG_FOGGY, deepHorrorFactor * (0.45 + nightFactor * 0.25));
      sunLight.intensity *= 1 - deepHorrorFactor * 0.32;
      hemiLight.intensity *= 1 - deepHorrorFactor * 0.3;
    }

    fog.density = Math.min(0.015, fog.density * fogDistanceScale);
    (scene.background as THREE.Color).copy(fog.color);
    windUniforms.uWindStrength.value = isStormNight ? Math.max(1.75, cfg.windStrength) : cfg.windStrength;
  };

  let grassActiveCount = GRASS_MAX;
  let lastGrassCamX = 9999;
  let lastGrassCamZ = 9999;

  const updateDynamic = (
    elapsed: number,
    dt: number,
    windStrength: number,
    camX: number,
    camZ: number,
    cfg: AtmosphereConfig,
  ): { lightningTriggered: boolean } => {
    lastCamX = camX;
    lastCamZ = camZ;

    // Storm night dramatic lightning flash logic
    let lightningTriggered = false;
    const h = ((cfg.timeOfDay % 24) + 24) % 24;
    const isNight = h < 5.6 || h > 19.1;
    if (isNight && cfg.nightType === 'storm_gale') {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningFlash = 1.0;
        lightningTimer = 7 + Math.random() * 11;
        lightningTriggered = true;
      }
    }
    if (lightningFlash > 0) {
      lightningFlash = Math.max(0, lightningFlash - dt * 4.5);
    }

    const effWind = isNight && cfg.nightType === 'storm_gale' ? Math.max(1.75, windStrength) : windStrength;
    windUniforms.uWindTime.value = elapsed;
    windUniforms.uWindStrength.value = effWind;
    waterShaderUniforms.uTime.value = elapsed;
    textures.waterNormalMap.offset.x += dt * (0.025 + effWind * 0.02);
    textures.waterNormalMap.offset.y += dt * (0.018 + effWind * 0.012);
    // Scroll flowing river rapids smoothly downstream from mountains to coastal bay!
    riverFlowTex.offset.y -= dt * 0.72;

    starField.position.set(camX, 0, camZ);

    // Performance win: only wrap dynamic grass when camera has actually moved > 2.6m!
    if (grassActiveCount > 0 && Math.hypot(camX - lastGrassCamX, camZ - lastGrassCamZ) > 2.6) {
      lastGrassCamX = camX;
      lastGrassCamZ = camZ;
      let grassDirty = false;
      for (let i = 0; i < grassActiveCount; i++) {
        let gx = grassX[i];
        let gz = grassZ[i];
        let wrapped = false;
        const dx = gx - camX;
        const dz = gz - camZ;
        if (dx > GRASS_HALF) {
          gx -= GRASS_SPAN;
          wrapped = true;
        } else if (dx < -GRASS_HALF) {
          gx += GRASS_SPAN;
          wrapped = true;
        }
        if (dz > GRASS_HALF) {
          gz -= GRASS_SPAN;
          wrapped = true;
        } else if (dz < -GRASS_HALF) {
          gz += GRASS_SPAN;
          wrapped = true;
        }
        if (wrapped) {
          grassX[i] = gx;
          grassZ[i] = gz;
          placeGrassInstance(i, gx, gz);
          grassDirty = true;
        }
      }
      if (grassDirty) {
        grassMesh.instanceMatrix.needsUpdate = true;
        if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
      }
    }

    const driftFactor = 0.5 + effWind * 1.15;
    for (let i = 0; i < cloudCount; i++) {
      const c = cloudData[i];
      if (!c.sprite.visible) continue;
      c.x += c.speed * driftFactor * dt;
      c.z += c.speed * 0.35 * driftFactor * dt;
      if (c.x - camX > 420) c.x -= 840;
      if (c.x - camX < -420) c.x += 840;
      if (c.z - camZ > 420) c.z -= 840;
      if (c.z - camZ < -420) c.z += 840;
      c.sprite.position.set(c.x, c.y, c.z);
    }

    return { lightningTriggered };
  };

  const followShadows = (targetX: number, targetZ: number) => {
    if (isSoftwareGl || !sunLight.castShadow) return;
    if (Math.hypot(targetX - lastShadowX, targetZ - lastShadowZ) < 2.6) return;
    lastShadowX = targetX;
    lastShadowZ = targetZ;
    shadowDirVec.copy(sunLight.position).sub(sunLight.target.position).normalize();
    sunLight.target.position.set(targetX, 6, targetZ);
    sunLight.position.copy(sunLight.target.position).addScaledVector(shadowDirVec, 140);
    sunLight.target.updateMatrixWorld();
  };

  const setQuality = (mode: 'performance' | 'balanced' | 'ultra') => {
    grassActiveCount = mode === 'performance' ? 950 : mode === 'balanced' ? 1900 : GRASS_MAX;
    grassMesh.count = grassActiveCount;
    grassMesh.visible = grassActiveCount > 0;
    fernMesh.visible = mode !== 'performance';
  };

  const applyGraphics = (settings: GraphicsSettings) => {
    grassActiveCount =
      settings.grassDensity === 'off'
        ? 0
        : settings.grassDensity === 'low'
        ? 950
        : settings.grassDensity === 'medium'
        ? 1900
        : GRASS_MAX;
    grassMesh.count = grassActiveCount;
    grassMesh.visible = grassActiveCount > 0;
    lastGrassCamX = 9999; // Force fresh grass wrap around player immediately on toggle
    fernMesh.visible = settings.grassDensity !== 'off' && settings.grassDensity !== 'low';

    // Shadow map toggle + resolution scaling
    const allowShadows = !isSoftwareGl && settings.shadows !== 'off';
    sunLight.castShadow = allowShadows;
    if (allowShadows) {
      const sz = settings.shadows === 'high' ? 1024 : 512;
      if (sunLight.shadow.mapSize.width !== sz) {
        sunLight.shadow.mapSize.set(sz, sz);
        sunLight.shadow.map?.dispose();
        sunLight.shadow.map = null;
      }
    }

    // View distance controls cloud count & subtle fog distance scaling
    fogDistanceScale = settings.viewDistance === 'short' ? 1.55 : settings.viewDistance === 'medium' ? 1.15 : 0.92;
    fog.density = Math.min(0.012, 0.00145 * fogDistanceScale);
    const maxClouds = settings.viewDistance === 'short' ? 8 : settings.viewDistance === 'medium' ? 14 : cloudCount;
    for (let i = 0; i < cloudCount; i++) {
      cloudData[i].sprite.visible = i < maxClouds;
    }
  };

  return {
    sky,
    sunLight,
    hemiLight,
    rimLight,
    waterMesh,
    waterMat,
    colliders,
    updateAtmosphere,
    updateDynamic,
    followShadows,
    setQuality,
    applyGraphics,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
