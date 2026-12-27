import * as THREE from 'three';
import { getItem } from '../items/itemDb';
import type { ProceduralTexturePack } from '../world/textures';
import { buildLowPolyExplosiveMesh } from './proceduralModels';

export interface ViewModelArmRig {
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
  wristPivot: THREE.Group;
  toolSocket: THREE.Group;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
}

export interface ViewModelAnimInput {
  dt: number;
  timeSec: number;
  moveSpeed: number;
  bobPhase: number;
  isSprinting: boolean;
  isAds: boolean;
  isPortrait: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  swingProgress: number; // 0 = idle, 1 -> 0 active 4-phase swing
  swingActive: boolean;
  recoilImpulse: number; // 0..1 snappy kick
  muzzleVisible: boolean;
  reloading: boolean;
  reloadProgress: number; // 0 -> 1 over reloadTime
  equipProgress: number; // 1 -> 0 draw/raise
  healActive: boolean;
  healProgress: number; // 0 -> 1 over heal animation duration
  hitstopActive: boolean;
  bowDraw: number; // 0..1
}

export interface ViewModelAnimState {
  swayX: number;
  swayY: number;
  swayVelX: number;
  swayVelY: number;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  adsBlend: number;
  boltOffset: number;
  flashRoll: number;
  bobStrength: number;
  sparkSeed: number;
}

export function createViewModelAnimState(): ViewModelAnimState {
  return {
    swayX: 0,
    swayY: 0,
    swayVelX: 0,
    swayVelY: 0,
    posX: 0,
    posY: 0,
    posZ: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    adsBlend: 0,
    boltOffset: 0,
    flashRoll: 0,
    bobStrength: 0,
    sparkSeed: 0,
  };
}

export interface ViewModelRig {
  itemId: string;
  category: 'rock' | 'torch' | 'tool' | 'medkit' | 'bandage' | 'syringe' | 'plan' | 'hammer' | 'bow' | 'revolver' | 'rifle' | 'explosive' | 'other';
  root: THREE.Group;
  rigGroup: THREE.Group;
  rightArm: ViewModelArmRig;
  leftArm: ViewModelArmRig | null;
  magGroup: THREE.Object3D | null;
  boltGroup: THREE.Object3D | null;
  muzzleFlash: THREE.Object3D | null;
  torchFlame: THREE.Object3D | null;
  torchSparks: THREE.Object3D[];
  bowString: THREE.Mesh | null;
  bowArrow: THREE.Object3D | null;
  healRingGroup: THREE.Group | null;
  healRingMat: THREE.MeshBasicMaterial | null;
  healRingArc: THREE.Mesh | null;
  c4LedMat: THREE.MeshBasicMaterial | null;
  adsOffset: THREE.Vector3; // exact offset to place iron sights straight down camera centerline (0,0)
  adsRot: THREE.Euler;
  basePos: THREE.Vector3;
  stats: { parts: number; joints: number };
}

interface TexSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const _vmTexCache = new Map<string, TexSet>();

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function fbm3(x: number, y: number, z: number, seed: number): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1.9;
  for (let i = 0; i < 3; i++) {
    sum +=
      Math.sin(x * freq + seed * 1.3 + i * 2.1) *
      Math.cos(y * freq - seed * 0.9 + i * 1.7) *
      Math.sin(z * freq + y * 0.7 * freq + i) *
      amp;
    freq *= 2.1;
    amp *= 0.45;
  }
  return sum;
}

function makeTexSet(key: string, draw: (c: CanvasRenderingContext2D, b: CanvasRenderingContext2D, r: CanvasRenderingContext2D, s: number) => void, size = 256): TexSet | null {
  if (typeof document === 'undefined') return null;
  const cached = _vmTexCache.get(key);
  if (cached) return cached;

  const cc = document.createElement('canvas');
  const bc = document.createElement('canvas');
  const rc = document.createElement('canvas');
  cc.width = bc.width = rc.width = size;
  cc.height = bc.height = rc.height = size;
  draw(cc.getContext('2d')!, bc.getContext('2d')!, rc.getContext('2d')!, size);

  const map = new THREE.CanvasTexture(cc);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  const set: TexSet = { map, bumpMap, roughnessMap };
  _vmTexCache.set(key, set);
  return set;
}

/** Dispose cached procedural viewmodel textures on engine shutdown */
export function disposeViewModelTextures(): void {
  _vmTexCache.forEach((set) => {
    set.map.dispose();
    set.bumpMap.dispose();
    set.roughnessMap.dispose();
  });
  _vmTexCache.clear();
}

function getSkinTex(): TexSet | null {
  return makeTexSet('vm_skin', (c, b, r, s) => {
    const rng = seededRand(711);
    const g = c.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#c79370');
    g.addColorStop(0.5, '#b88360');
    g.addColorStop(1, '#a67250');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);

    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);

    // Target roughness ~0.72 (184/255)
    r.fillStyle = 'rgb(184,184,184)';
    r.fillRect(0, 0, s, s);

    // Subtle warm/cool subsurface patches & knuckle tones
    for (let i = 0; i < 65; i++) {
      c.fillStyle = rng() > 0.5 ? '#d4a382' : '#966346';
      c.globalAlpha = 0.08 + rng() * 0.07;
      c.beginPath();
      c.ellipse(rng() * s, rng() * s, 10 + rng() * 24, 6 + rng() * 14, rng() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
    // Fine skin pores & creases
    for (let i = 0; i < 1100; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const light = rng() > 0.45;
      c.fillStyle = light ? '#dba887' : '#85573c';
      c.globalAlpha = 0.14;
      c.fillRect(x, y, 1.5, 1.5);
      b.fillStyle = light ? '#9a9a9a' : '#656565';
      b.globalAlpha = 0.3;
      b.fillRect(x, y, 1.6, 1.6);
      r.fillStyle = light ? 'rgb(198,198,198)' : 'rgb(168,168,168)';
      r.globalAlpha = 0.3;
      r.fillRect(x, y, 2, 2);
    }
    // Delicate forearm hair strokes & subtle veins
    c.globalAlpha = 0.08;
    c.strokeStyle = '#5c6b70';
    c.lineWidth = 3;
    for (let v = 0; v < 3; v++) {
      c.beginPath();
      const sy = rng() * s;
      c.moveTo(0, sy);
      c.bezierCurveTo(s * 0.3, sy + (rng() - 0.5) * 40, s * 0.7, sy + (rng() - 0.5) * 40, s, sy + (rng() - 0.5) * 20);
      c.stroke();
    }
    c.globalAlpha = 0.12;
    c.strokeStyle = '#5b3c28';
    c.lineWidth = 0.9;
    for (let h = 0; h < 220; h++) {
      const x = rng() * s;
      const y = rng() * s;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 4 + rng() * 5, y + 6 + rng() * 7);
      c.stroke();
    }
    c.globalAlpha = 1;
  });
}

function getWoodTex(dark = false): TexSet | null {
  return makeTexSet(dark ? 'vm_wood_dark' : 'vm_wood', (c, b, r, s) => {
    const rng = seededRand(dark ? 819 : 809);
    c.fillStyle = dark ? '#5b3921' : '#85532a';
    c.fillRect(0, 0, s, s);
    b.fillStyle = '#7e7e7e';
    b.fillRect(0, 0, s, s);
    r.fillStyle = dark ? 'rgb(196,196,196)' : 'rgb(208,208,208)';
    r.fillRect(0, 0, s, s);

    for (let i = 0; i < 180; i++) {
      const y = rng() * s;
      const light = rng() > 0.45;
      c.strokeStyle = dark ? (light ? '#754b2c' : '#3a2212') : light ? '#a56e3f' : '#573218';
      c.globalAlpha = 0.24 + rng() * 0.2;
      c.lineWidth = 1.2 + rng() * 2.2;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(s * 0.3, y + (rng() - 0.5) * 14, s * 0.7, y + (rng() - 0.5) * 14, s, y);
      c.stroke();

      b.strokeStyle = light ? '#a6a6a6' : '#525252';
      b.globalAlpha = 0.42;
      b.lineWidth = 1.3;
      b.beginPath();
      b.moveTo(0, y);
      b.bezierCurveTo(s * 0.3, y + (rng() - 0.5) * 12, s * 0.7, y + (rng() - 0.5) * 12, s, y);
      b.stroke();

      r.strokeStyle = light ? 'rgb(220,220,220)' : 'rgb(160,160,160)';
      r.globalAlpha = 0.35;
      r.beginPath();
      r.moveTo(0, y);
      r.lineTo(s, y);
      r.stroke();
    }
    c.globalAlpha = 1;
  });
}

function getMetalTex(variant: 'gun' | 'steel' | 'olive'): TexSet | null {
  return makeTexSet(`vm_metal_${variant}`, (c, b, r, s) => {
    const rng = seededRand(variant === 'gun' ? 901 : variant === 'steel' ? 911 : 921);
    const base = variant === 'gun' ? '#4f565f' : variant === 'steel' ? '#9ea6ae' : '#5b6352';
    const hi = variant === 'gun' ? '#818994' : variant === 'steel' ? '#dde3e8' : '#858f79';
    const lo = variant === 'gun' ? '#2c3138' : variant === 'steel' ? '#626970' : '#383d33';
    c.fillStyle = base;
    c.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    r.fillStyle = variant === 'steel' ? 'rgb(96,96,96)' : 'rgb(122,122,122)';
    r.fillRect(0, 0, s, s);

    // Brushed streaks + subtle wear scratches
    for (let i = 0; i < 420; i++) {
      const y = rng() * s;
      const x = rng() * s;
      const len = 18 + rng() * 68;
      const light = rng() > 0.45;
      c.strokeStyle = light ? hi : lo;
      c.globalAlpha = 0.14 + rng() * 0.14;
      c.lineWidth = 0.8 + rng() * 1.1;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + len, y + (rng() - 0.5) * 4);
      c.stroke();

      b.strokeStyle = light ? '#a8a8a8' : '#505050';
      b.globalAlpha = 0.25;
      b.beginPath();
      b.moveTo(x, y);
      b.lineTo(x + len, y);
      b.stroke();

      r.strokeStyle = light ? 'rgb(65,65,65)' : 'rgb(160,160,160)';
      r.globalAlpha = 0.35;
      r.beginPath();
      r.moveTo(x, y);
      r.lineTo(x + len, y);
      r.stroke();
    }
    // Fine metallic oil mottling
    for (let i = 0; i < 40; i++) {
      c.fillStyle = rng() > 0.5 ? hi : lo;
      c.globalAlpha = 0.06;
      c.beginPath();
      c.arc(rng() * s, rng() * s, 8 + rng() * 22, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  });
}

function getGraniteTex(): TexSet | null {
  return makeTexSet('vm_granite', (c, b, r, s) => {
    const rng = seededRand(1009);
    c.fillStyle = '#7b7d7c';
    c.fillRect(0, 0, s, s);
    b.fillStyle = '#7d7d7d';
    b.fillRect(0, 0, s, s);
    r.fillStyle = 'rgb(228,228,228)';
    r.fillRect(0, 0, s, s);

    // Chipped tonal facets
    for (let i = 0; i < 120; i++) {
      c.fillStyle = rng() > 0.5 ? '#9c9e9b' : '#4f5253';
      c.globalAlpha = 0.25;
      c.beginPath();
      c.ellipse(rng() * s, rng() * s, 6 + rng() * 22, 5 + rng() * 18, rng() * Math.PI, 0, Math.PI * 2);
      c.fill();
      b.fillStyle = rng() > 0.5 ? '#bcbcbc' : '#404040';
      b.globalAlpha = 0.35;
      b.fillRect(rng() * s, rng() * s, 6 + rng() * 16, 6 + rng() * 16);
    }
    // Pale quartz mineral veins
    c.globalAlpha = 0.55;
    c.strokeStyle = '#d8d4cb';
    for (let v = 0; v < 7; v++) {
      c.lineWidth = 1.4 + rng() * 2.2;
      c.beginPath();
      let x = rng() * s;
      let y = rng() * s;
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rng() - 0.35) * 65;
        y += (rng() - 0.35) * 65;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    // Fine speckle noise
    for (let i = 0; i < 1500; i++) {
      const dark = rng() > 0.55;
      c.fillStyle = dark ? '#2d3032' : '#cfd1cd';
      c.globalAlpha = 0.32;
      c.fillRect(rng() * s, rng() * s, 2, 2);
      b.fillStyle = dark ? '#454545' : '#c0c0c0';
      b.globalAlpha = 0.35;
      b.fillRect(rng() * s, rng() * s, 2, 2);
    }
    c.globalAlpha = 1;
  });
}

function getFabricTex(kind: 'gauze' | 'leather' | 'sleeve' | 'medcase'): TexSet | null {
  return makeTexSet(`vm_fab_${kind}`, (c, b, r, s) => {
    const rng = seededRand(kind === 'gauze' ? 1103 : kind === 'leather' ? 1117 : kind === 'sleeve' ? 1123 : 1129);
    const bg =
      kind === 'gauze' ? '#dfd8ca' : kind === 'leather' ? '#4d321f' : kind === 'sleeve' ? '#474f3c' : '#d8d5cc';
    c.fillStyle = bg;
    c.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    r.fillStyle = kind === 'medcase' ? 'rgb(138,138,138)' : kind === 'leather' ? 'rgb(178,178,178)' : 'rgb(232,232,232)';
    r.fillRect(0, 0, s, s);

    if (kind === 'gauze' || kind === 'sleeve') {
      const step = kind === 'gauze' ? 6 : 8;
      for (let i = 0; i < s; i += step) {
        c.strokeStyle = kind === 'gauze' ? '#c2b9a7' : '#353c2d';
        c.globalAlpha = 0.38;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i, s);
        c.moveTo(0, i);
        c.lineTo(s, i);
        c.stroke();

        b.strokeStyle = '#bcbcbc';
        b.globalAlpha = 0.4;
        b.lineWidth = 1.5;
        b.beginPath();
        b.moveTo(i, 0);
        b.lineTo(i, s);
        b.moveTo(0, i);
        b.lineTo(s, i);
        b.stroke();
      }
      if (kind === 'gauze') {
        // Red medical stripe band in the center
        c.globalAlpha = 0.9;
        c.fillStyle = '#be2e24';
        c.fillRect(0, s * 0.42, s, s * 0.16);
      }
    } else if (kind === 'leather') {
      for (let i = 0; i < 650; i++) {
        c.fillStyle = rng() > 0.5 ? '#66432b' : '#2e1c10';
        c.globalAlpha = 0.25;
        c.fillRect(rng() * s, rng() * s, 3, 2);
        b.fillStyle = rng() > 0.5 ? '#a4a4a4' : '#525252';
        b.globalAlpha = 0.3;
        b.fillRect(rng() * s, rng() * s, 3, 3);
      }
    } else {
      // Slightly scuffed molded medkit casing
      for (let i = 0; i < 90; i++) {
        c.fillStyle = rng() > 0.45 ? '#eae8e2' : '#aba69b';
        c.globalAlpha = 0.16;
        c.fillRect(rng() * s, rng() * s, 10 + rng() * 24, 2 + rng() * 4);
      }
      for (let i = 0; i < 160; i++) {
        b.fillStyle = rng() > 0.5 ? '#969696' : '#646464';
        b.globalAlpha = 0.2;
        b.fillRect(rng() * s, rng() * s, 4, 4);
      }
    }
    c.globalAlpha = 1;
  });
}

function getBlueprintTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cached = _vmTexCache.get('vm_blueprint');
  if (cached) return cached.map;
  const s = 256;
  const cc = document.createElement('canvas');
  cc.width = cc.height = s;
  const c = cc.getContext('2d')!;
  c.fillStyle = '#185b8a';
  c.fillRect(0, 0, s, s);
  // Crisp cyan architectural grid
  c.strokeStyle = 'rgba(170,224,255,0.22)';
  c.lineWidth = 1;
  for (let i = 0; i <= s; i += 16) {
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i, s);
    c.moveTo(0, i);
    c.lineTo(s, i);
    c.stroke();
  }
  c.strokeStyle = 'rgba(220,245,255,0.88)';
  c.lineWidth = 3;
  c.strokeRect(24, 24, s - 48, s - 48);
  // Floorplan walls & doorway ticks
  c.lineWidth = 4;
  c.strokeRect(54, 62, 148, 128);
  c.beginPath();
  c.moveTo(128, 62);
  c.lineTo(128, 146);
  c.moveTo(54, 126);
  c.lineTo(106, 126);
  c.stroke();
  // Dimension crosshairs & arrows
  c.strokeStyle = '#bce6ff';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(54, 206);
  c.lineTo(202, 206);
  c.stroke();
  c.fillStyle = '#d9f2ff';
  c.font = 'bold 14px monospace';
  c.fillText('2×2 BASE PLAN', 62, 48);
  c.fillText('3.0m', 110, 224);

  const map = new THREE.CanvasTexture(cc);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  _vmTexCache.set('vm_blueprint', { map, bumpMap: map, roughnessMap: map });
  return map;
}

function makeMat(
  _tex: TexSet | null,
  fallbackColor: number,
  rough = 0.78,
  metal = 0.0,
  _bumpScale = 0,
  _tint = 0xffffff
): THREE.MeshStandardMaterial {
  // Clean stylized BattleBit/Firewatch low-poly: crisp flat shading, rich solid albedo, no noisy canvas camo
  return new THREE.MeshStandardMaterial({
    color: fallbackColor,
    roughness: rough,
    metalness: metal,
    flatShading: true,
  });
}

function makeBeveled(pts: Array<[number, number]>, depth: number, bevel = 0.008, segs = 2): THREE.BufferGeometry {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: segs,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

function makeLathe(pts: Array<[number, number]>, segs = 12, sx = 1, sz = 1): THREE.BufferGeometry {
  const geo = new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y)),
    segs
  );
  if (sx !== 1 || sz !== 1) geo.scale(sx, 1, sz);
  geo.computeVertexNormals();
  return geo;
}

function makeTube(points: THREE.Vector3[], radius: number, tubular = 14, radial = 7): THREE.BufferGeometry {
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), tubular, radius, radial, false);
  geo.computeVertexNormals();
  return geo;
}

/** Helical leather/twine cord wrap coil around a handle axis (Y) */
function makeHelixWrap(radius: number, height: number, turns: number, wireR: number, mat: THREE.Material): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  const steps = Math.max(16, Math.round(turns * 10));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(ang) * radius, (t - 0.5) * height, Math.sin(ang) * radius));
  }
  return new THREE.Mesh(makeTube(pts, wireR, steps, 6), mat);
}

/**
 * Build a complete anatomical articulated arm rig:
 * shoulderPivot -> elbowPivot -> wristPivot (palm + 4 fingers + opposable thumb!) -> toolSocket
 */
function buildArmRig(opts: {
  side: -1 | 1; // +1 = right, -1 = left
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  gripStyle: 'fist' | 'pistol' | 'cradle' | 'open';
  skinMat: THREE.Material;
  sleeveMat: THREE.Material;
  cuffMat: THREE.Material;
}): ViewModelArmRig {
  const s = opts.side;
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.copy(opts.basePos);
  shoulderPivot.rotation.copy(opts.baseRot);

  // Upper arm sleeve entering from screen corner (clean faceted low-poly)
  const sleeveGeo = makeLathe(
    [
      [0.056, 0.0],
      [0.068, 0.14],
      [0.072, 0.28],
    ],
    8,
    0.94,
    1.08
  );
  sleeveGeo.rotateX(Math.PI / 2);
  const sleeve = new THREE.Mesh(sleeveGeo, opts.sleeveMat);
  sleeve.position.set(0, -0.02, 0.14);
  shoulderPivot.add(sleeve);

  // Rolled canvas cuff band
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 5, 8), opts.cuffMat);
  cuff.position.set(0, -0.018, 0.01);
  shoulderPivot.add(cuff);

  // Elbow pivot
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -0.015, 0.0);
  shoulderPivot.add(elbowPivot);

  // Anatomical sculpted forearm (tapered faceted low-poly profile from elbow to wrist)
  const forearmGeo = makeLathe(
    [
      [0.052, 0.0],
      [0.058, 0.09],
      [0.052, 0.2],
      [0.04, 0.3],
      [0.036, 0.36],
    ],
    8,
    0.95,
    1.1
  );
  forearmGeo.rotateX(-Math.PI / 2);
  const forearm = new THREE.Mesh(forearmGeo, opts.skinMat);
  elbowPivot.add(forearm);

  // Wrist leather paracord bracelet
  const watchBand = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0085, 5, 8), opts.cuffMat);
  watchBand.scale.set(0.95, 1.08, 1);
  watchBand.position.set(0, 0, -0.31);
  elbowPivot.add(watchBand);

  // Wrist pivot -> sculpted palm + 4 curled fingers + opposable thumb!
  const wristPivot = new THREE.Group();
  wristPivot.position.set(0, 0, -0.355);
  elbowPivot.add(wristPivot);

  const palmGeo = makeBeveled(
    [
      [-0.038, -0.012],
      [0.038, -0.012],
      [0.044, 0.068],
      [-0.042, 0.072],
    ],
    0.032,
    0.009,
    2
  );
  palmGeo.rotateX(Math.PI / 2);
  const palm = new THREE.Mesh(palmGeo, opts.skinMat);
  palm.position.set(0, 0.0, -0.038);
  wristPivot.add(palm);

  // Knuckle ridge & 4 smoothly curled articulated fingers
  const curlBase = opts.gripStyle === 'open' ? 0.34 : opts.gripStyle === 'cradle' ? 0.72 : opts.gripStyle === 'pistol' ? 1.05 : 1.18;
  const fingerLens = [0.06, 0.068, 0.064, 0.052];
  for (let i = 0; i < 4; i++) {
    const fx = ((i - 1.5) * 0.0205) * -s;
    const fBase = new THREE.Group();
    fBase.position.set(fx, 0.004, -0.072);
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.0118, 9, 7), opts.skinMat);
    fBase.add(knuckle);

    // Index finger slightly relaxed on pistol trigger!
    const fCurl = opts.gripStyle === 'pistol' && i === 0 ? 0.58 : curlBase + (i === 3 ? 0.1 : 0);
    fBase.rotation.x = fCurl;

    const pLen = fingerLens[i] * 0.56;
    const prox = new THREE.Mesh(
      makeLathe(
        [
          [0.0114, 0],
          [0.0104, pLen],
        ],
        10
      ),
      opts.skinMat
    );
    prox.rotation.x = -Math.PI / 2;
    fBase.add(prox);

    const midPivot = new THREE.Group();
    midPivot.position.set(0, 0, -pLen);
    midPivot.rotation.x = fCurl * 0.74;
    const dLen = fingerLens[i] * 0.48;
    const dist = new THREE.Mesh(
      makeLathe(
        [
          [0.0098, 0],
          [0.0084, dLen * 0.85],
          [0.0045, dLen],
        ],
        10
      ),
      opts.skinMat
    );
    dist.rotation.x = -Math.PI / 2;
    midPivot.add(dist);
    fBase.add(midPivot);
    wristPivot.add(fBase);
  }

  // Opposable 2-joint thumb wrapping INWARD across the grip/handle (-s * yaw!)
  const thumbBase = new THREE.Group();
  thumbBase.position.set(-s * 0.042, 0.014, -0.03);
  if (opts.gripStyle === 'open' || opts.gripStyle === 'cradle') {
    thumbBase.rotation.set(0.32, -s * 0.42, 0);
  } else {
    thumbBase.rotation.set(0.45, -s * 0.72, -s * 0.25);
  }
  const thumbSeg1 = new THREE.Mesh(
    makeLathe(
      [
        [0.0138, 0],
        [0.0118, 0.04],
      ],
      10
    ),
    opts.skinMat
  );
  thumbSeg1.rotation.x = -Math.PI / 2;
  thumbBase.add(thumbSeg1);

  const thumbMid = new THREE.Group();
  thumbMid.position.set(0, 0, -0.038);
  thumbMid.rotation.set(opts.gripStyle === 'open' ? 0.12 : 0.24, -s * 0.48, 0);
  const thumbSeg2 = new THREE.Mesh(
    makeLathe(
      [
        [0.011, 0],
        [0.009, 0.03],
        [0.0045, 0.038],
      ],
      10
    ),
    opts.skinMat
  );
  thumbSeg2.rotation.x = -Math.PI / 2;
  thumbMid.add(thumbSeg2);
  thumbBase.add(thumbMid);
  wristPivot.add(thumbBase);

  const toolSocket = new THREE.Group();
  toolSocket.position.set(0, 0.016, -0.072);
  wristPivot.add(toolSocket);

  return {
    shoulderPivot,
    elbowPivot,
    wristPivot,
    toolSocket,
    basePos: opts.basePos.clone(),
    baseRot: opts.baseRot.clone(),
  };
}

/** Crisp compact multi-petal muzzle flash star anchored strictly at the muzzle brake tip */
function buildMuzzleFlash(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'muzzleFlash';
  const matOuter = new THREE.MeshBasicMaterial({ color: 0xff9b26, transparent: true, opacity: 0.88, depthWrite: false });
  const matCore = new THREE.MeshBasicMaterial({ color: 0xfff5b8, transparent: true, opacity: 0.96, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.075, 5), matOuter);
    spike.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
    spike.position.set(Math.cos(spike.rotation.z - Math.PI / 2) * 0.028, Math.sin(spike.rotation.z - Math.PI / 2) * 0.028, -0.01);
    g.add(spike);
  }
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), matCore);
  g.add(core);
  const fwd = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.1, 6), matOuter);
  fwd.rotation.x = -Math.PI / 2;
  fwd.position.z = -0.048;
  g.add(fwd);
  g.visible = false;
  return g;
}

/** Helper to count rendered meshes and articulated joints */
function countRigStats(root: THREE.Group, hasLeftArm: boolean): { parts: number; joints: number } {
  let parts = 0;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) parts++;
  });
  // Right arm: shoulder, elbow, wrist, socket = 4 + 4 finger pivots + 1 thumb = 9 (approx)
  return { parts, joints: hasLeftArm ? 18 : 9 };
}

/** Build detailed 3D first-person viewmodel rig for any item ID */
export function buildViewModelRig(itemId: string, tex?: ProceduralTexturePack): ViewModelRig {
  const def = getItem(itemId);
  const root = new THREE.Group();
  const rigGroup = new THREE.Group();
  root.add(rigGroup);

  const skinMat = makeMat(null, 0xb87d56, 0.9, 0.0);
  const sleeveMat = makeMat(null, 0x3e4e34, 0.92, 0.0);
  const cuffMat = makeMat(null, 0x5c3c24, 0.88, 0.0);
  const woodMat = makeMat(null, 0x9f6232, 0.82, 0.0);
  const darkWoodMat = makeMat(null, 0x6b3e1f, 0.84, 0.0);
  const gunMetal = makeMat(null, 0x383f47, 0.44, 0.72);
  const shinySteel = makeMat(null, 0xb8c1ca, 0.28, 0.86);
  const oliveMetal = makeMat(null, 0x55644a, 0.48, 0.56);
  const blackPoly = new THREE.MeshStandardMaterial({ color: 0x202429, roughness: 0.62, metalness: 0.16, flatShading: true });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9ad4e, roughness: 0.34, metalness: 0.8, flatShading: true });
  const graniteMat = makeMat(null, tex ? 0x8e959c : 0x8a9198, 0.92, 0.02);
  const leatherMat = makeMat(null, 0x633c23, 0.86, 0.0);
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xd1322a, roughness: 0.48, metalness: 0.04, flatShading: true });

  let category: ViewModelRig['category'] = 'other';
  let leftArm: ViewModelArmRig | null = null;
  let magGroup: THREE.Object3D | null = null;
  let boltGroup: THREE.Object3D | null = null;
  let muzzleFlash: THREE.Object3D | null = null;
  let torchFlame: THREE.Object3D | null = null;
  const torchSparks: THREE.Object3D[] = [];
  let bowString: THREE.Mesh | null = null;
  let bowArrow: THREE.Object3D | null = null;
  let healRingGroup: THREE.Group | null = null;
  let healRingMat: THREE.MeshBasicMaterial | null = null;
  let healRingArc: THREE.Mesh | null = null;
  let c4LedMat: THREE.MeshBasicMaterial | null = null;

  let basePos = new THREE.Vector3(0.0, 0.0, 0.0);
  let adsOffset = new THREE.Vector3(-0.18, 0.055, 0.08);
  let adsRot = new THREE.Euler(0, 0, 0);
  let sightMarker: THREE.Object3D | null = null;

  const gripStyle: 'fist' | 'pistol' | 'cradle' | 'open' =
    def.id === 'medkit' || def.isBuildingPlan
      ? 'cradle'
      : def.id === 'rock'
        ? 'open'
        : def.weapon && !def.weapon.isMelee && !def.weapon.isBow
          ? 'pistol'
          : 'fist';

  const rightArm = buildArmRig({
    side: 1,
    basePos: new THREE.Vector3(0.24, -0.24, -0.14),
    baseRot: new THREE.Euler(0.06, 0.14, 0.02),
    gripStyle,
    skinMat,
    sleeveMat,
    cuffMat,
  });
  rigGroup.add(rightArm.shoulderPivot);
  const sock = rightArm.toolSocket;

  // Helper to attach heal progress 3D ring directly centered in camera space during healing
  const attachHealRing = (_parent: THREE.Object3D, _yOff: number, zOff: number) => {
    healRingGroup = new THREE.Group();
    healRingGroup.position.set(0.0, 0.065, zOff * 0.72);
    healRingGroup.renderOrder = 20;
    healRingGroup.visible = false;
    const bgRing = new THREE.Mesh(
      new THREE.RingGeometry(0.032, 0.041, 28),
      new THREE.MeshBasicMaterial({ color: 0x121614, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthTest: false })
    );
    bgRing.renderOrder = 20;
    healRingGroup.add(bgRing);
    healRingMat = new THREE.MeshBasicMaterial({ color: 0x62d96b, transparent: true, opacity: 0.98, side: THREE.DoubleSide, depthTest: false });
    healRingArc = new THREE.Mesh(new THREE.RingGeometry(0.033, 0.04, 28, 1, 0, Math.PI * 2), healRingMat);
    healRingArc.renderOrder = 21;
    healRingArc.position.z = 0.002;
    healRingGroup.add(healRingArc);
    root.add(healRingGroup);
  };

  // =========================================================================
  // 1. MEDKIT — Beveled medical case, handle, latches, red cross, red strap!
  // =========================================================================
  if (def.id === 'medkit') {
    category = 'medkit';
    const caseMat = makeMat(getFabricTex('medcase'), 0xd8d5cc, 0.56, 0.06, 0.015);
    const med = new THREE.Group();
    med.position.set(-0.02, 0.075, -0.02);
    med.rotation.set(-0.35, -0.42, 0.12);

    // Lower & upper beveled clamshell halves
    const shellGeo = makeBeveled(
      [
        [-0.105, -0.072],
        [0.105, -0.072],
        [0.118, -0.058],
        [0.118, 0.058],
        [0.105, 0.072],
        [-0.105, 0.072],
        [-0.118, 0.058],
        [-0.118, -0.058],
      ],
      0.066,
      0.014,
      3
    );
    med.add(new THREE.Mesh(shellGeo, caseMat));

    // Recessed dark seam gasket dividing lid & base
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.244, 0.152, 0.008), blackPoly);
    med.add(seam);

    // Red carrying strap wrapping front-to-back
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.172, 0.098), crimsonMat);
    strap.position.x = -0.06;
    med.add(strap);
    const strap2 = strap.clone();
    strap2.position.x = 0.06;
    med.add(strap2);

    // Raised bold red cross emblem (front + back)
    const crossH = new THREE.Mesh(makeBeveled([[-0.038, -0.012], [0.038, -0.012], [0.038, 0.012], [-0.038, 0.012]], 0.01, 0.003, 1), crimsonMat);
    const crossV = new THREE.Mesh(makeBeveled([[-0.012, -0.038], [0.012, -0.038], [0.012, 0.038], [-0.012, 0.038]], 0.01, 0.003, 1), crimsonMat);
    for (const sideZ of [0.048, -0.048]) {
      const c1 = crossH.clone();
      const c2 = crossV.clone();
      c1.position.z = c2.position.z = sideZ;
      med.add(c1, c2);
    }

    // Molded top carry handle arch
    const handle = new THREE.Mesh(
      makeTube(
        [
          new THREE.Vector3(-0.045, 0.072, 0),
          new THREE.Vector3(-0.038, 0.118, 0),
          new THREE.Vector3(0.038, 0.118, 0),
          new THREE.Vector3(0.045, 0.072, 0),
        ],
        0.011,
        14,
        7
      ),
      blackPoly
    );
    med.add(handle);

    // Twin chrome latches + hinge barrels
    for (const sx of [-0.062, 0.062]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.024), shinySteel);
      latch.position.set(sx, 0.088, 0.028);
      med.add(latch);
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.032, 8), shinySteel);
      hinge.rotation.z = Math.PI / 2;
      hinge.position.set(sx, -0.086, 0.0);
      med.add(hinge);
    }

    // 4 rubber corner bumper feet
    for (const cx of [-0.108, 0.108]) {
      for (const cy of [-0.065, 0.065]) {
        const bump = new THREE.Mesh(new THREE.SphereGeometry(0.014, 7, 6), blackPoly);
        bump.position.set(cx, cy, 0.036);
        med.add(bump);
      }
    }

    sock.add(med);
    attachHealRing(rigGroup, 0.05, -0.52);

    // Supporting left hand steadying the kit
    leftArm = buildArmRig({
      side: -1,
      basePos: new THREE.Vector3(-0.26, -0.34, -0.18),
      baseRot: new THREE.Euler(0.14, -0.52, -0.08),
      gripStyle: 'cradle',
      skinMat,
      sleeveMat,
      cuffMat,
    });
    rigGroup.add(leftArm.shoulderPivot);
  }

  // =========================================================================
  // 2. BANDAGE — Woven gauze roll, red stripe label & unrolling cloth tail!
  // =========================================================================
  else if (def.id === 'bandage') {
    category = 'bandage';
    const gauzeMat = makeMat(getFabricTex('gauze'), 0xdfd8ca, 0.94, 0.0, 0.025);
    const rollGrp = new THREE.Group();
    rollGrp.position.set(-0.01, 0.055, -0.02);
    rollGrp.rotation.set(0.32, 0.25, 0.45);

    const roll = new THREE.Mesh(
      makeLathe(
        [
          [0.024, -0.058],
          [0.054, -0.058],
          [0.058, -0.028],
          [0.058, 0.028],
          [0.054, 0.058],
          [0.024, 0.058],
          [0.022, -0.058],
        ],
        18
      ),
      gauzeMat
    );
    rollGrp.add(roll);

    // Inner hollow cardboard core tube
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.118, 12), darkWoodMat);
    rollGrp.add(core);

    // Unrolling curled cloth tail ribbon (TubeGeometry ribbon)
    const tailGeo = makeTube(
      [
        new THREE.Vector3(0.054, 0, 0.01),
        new THREE.Vector3(0.095, -0.025, 0.05),
        new THREE.Vector3(0.11, -0.075, 0.01),
        new THREE.Vector3(0.07, -0.115, -0.05),
      ],
      0.016,
      14,
      6
    );
    tailGeo.scale(0.42, 1.0, 1.35);
    rollGrp.add(new THREE.Mesh(tailGeo, new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.95 })));

    // Red medical label seal band
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0595, 0.0595, 0.028, 16), crimsonMat);
    rollGrp.add(label);

    // Small stainless safety clip
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.044, 0.008), shinySteel);
    clip.position.set(0.059, 0.0, 0.01);
    rollGrp.add(clip);

    sock.add(rollGrp);
    attachHealRing(rigGroup, 0.04, -0.5);
  }

  // =========================================================================
  // 3. SYRINGE — Medical adrenaline injector with glowing green fluid!
  // =========================================================================
  else if (def.id === 'syringe') {
    category = 'syringe';
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xdff5ff, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.62 });
    const fluidMat = new THREE.MeshStandardMaterial({ color: 0x45d155, emissive: 0x1a7026, emissiveIntensity: 0.5, roughness: 0.25 });
    const syr = new THREE.Group();
    syr.position.set(0, 0.04, -0.03);
    syr.rotation.set(0.35, 0.15, -0.1);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 14), glassMat);
    syr.add(barrel);
    const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.105, 12), fluidMat);
    fluid.position.y = -0.015;
    syr.add(fluid);
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.004, 0.09, 6), shinySteel);
    needle.position.y = 0.135;
    syr.add(needle);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.025, 0.025, 12), crimsonMat);
    collar.position.y = 0.088;
    syr.add(collar);
    const plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.11, 8), shinySteel);
    plungerRod.position.y = -0.11;
    syr.add(plungerRod);
    const thumbPad = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 12), crimsonMat);
    thumbPad.position.y = -0.165;
    syr.add(thumbPad);
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.01, 0.028), crimsonMat);
    flange.position.y = -0.075;
    syr.add(flange);

    sock.add(syr);
    attachHealRing(rigGroup, 0.05, -0.5);
  }

  // =========================================================================
  // 4. ROCK — Crisp faceted low-poly granite boulder with flint chip highlight
  // =========================================================================
  else if (def.id === 'rock') {
    category = 'rock';
    const rockGeo = new THREE.IcosahedronGeometry(0.114, 1);
    const pos = rockGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const n = fbm3(x * 8.5, y * 8.5, z * 8.5, 47);
      const scale = 0.86 + n * 0.28;
      x *= scale * 0.94;
      y *= scale * 0.84;
      z *= scale * 1.12;
      pos.setXYZ(i, x, y, z);
    }
    const flatRock = rockGeo.index ? rockGeo.toNonIndexed() : rockGeo;
    flatRock.computeVertexNormals();
    const rock = new THREE.Mesh(flatRock, graniteMat);
    rock.position.set(-0.015, 0.055, -0.035);
    rock.rotation.set(0.35, 0.45, 0.15);
    sock.add(rock);

    const chipGeo = new THREE.OctahedronGeometry(0.044, 0);
    const chip = new THREE.Mesh(chipGeo, new THREE.MeshStandardMaterial({ color: 0x52585f, roughness: 0.8, flatShading: true }));
    chip.position.set(0.038, 0.088, -0.082);
    chip.scale.set(0.92, 0.48, 1.08);
    sock.add(chip);
  }

  // =========================================================================
  // 5. TORCH — Turned timber, leather coil wrap, charred head, layered flame!
  // =========================================================================
  else if (def.id === 'torch') {
    category = 'torch';
    const tg = new THREE.Group();
    tg.position.set(-0.01, -0.05, 0.04);
    tg.scale.setScalar(0.84);
    tg.rotation.x = 0.24;

    const handle = new THREE.Mesh(
      makeLathe(
        [
          [0.022, -0.22],
          [0.028, -0.05],
          [0.025, 0.16],
          [0.036, 0.28],
          [0.042, 0.34],
        ],
        12
      ),
      woodMat
    );
    tg.add(handle);

    // Leather helical grip coil around fist
    const coil = makeHelixWrap(0.03, 0.15, 5, 0.0055, leatherMat);
    coil.position.y = -0.02;
    tg.add(coil);

    // Charred burlap head wrap + twine rings
    const burlapMat = new THREE.MeshStandardMaterial({ color: 0x261f1b, roughness: 0.96 });
    const head = new THREE.Mesh(
      makeLathe(
        [
          [0.036, 0.27],
          [0.058, 0.31],
          [0.064, 0.39],
          [0.052, 0.44],
          [0.032, 0.45],
        ],
        12
      ),
      burlapMat
    );
    tg.add(head);
    const twine = makeHelixWrap(0.059, 0.07, 3, 0.005, leatherMat);
    twine.position.y = 0.31;
    tg.add(twine);

    // Multi-layered glowing animated flame!
    const flame = new THREE.Group();
    flame.name = 'torchFlame';
    flame.position.set(0, 0.47, 0);
    const outer = new THREE.Mesh(
      makeLathe(
        [
          [0.01, 0],
          [0.068, 0.04],
          [0.056, 0.12],
          [0.026, 0.21],
          [0.003, 0.28],
        ],
        10
      ),
      new THREE.MeshBasicMaterial({ color: 0xff6214, transparent: true, opacity: 0.85 })
    );
    const mid = new THREE.Mesh(
      makeLathe(
        [
          [0.008, 0.01],
          [0.048, 0.05],
          [0.036, 0.12],
          [0.01, 0.19],
        ],
        9
      ),
      new THREE.MeshBasicMaterial({ color: 0xffb326, transparent: true, opacity: 0.92 })
    );
    const core = new THREE.Mesh(
      makeLathe(
        [
          [0.006, 0.02],
          [0.028, 0.05],
          [0.016, 0.11],
          [0.002, 0.14],
        ],
        8
      ),
      new THREE.MeshBasicMaterial({ color: 0xfff7b8 })
    );
    flame.add(outer, mid, core);
    tg.add(flame);
    torchFlame = flame;

    // Animated rising embers / sparks
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd25a });
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.008 + (i % 2) * 0.003, 0), sparkMat);
      sp.position.set(0, 0.52 + i * 0.06, 0);
      tg.add(sp);
      torchSparks.push(sp);
    }

    sock.add(tg);
  }

  // =========================================================================
  // 6. BUILDING PLAN — Architectural clipboard with cyan blueprint + pencil!
  // =========================================================================
  else if (def.isBuildingPlan) {
    category = 'plan';
    const pg = new THREE.Group();
    pg.position.set(-0.04, 0.09, -0.05);
    pg.rotation.set(-0.42, -0.25, 0.04);

    // Beveled clipboard backing
    pg.add(new THREE.Mesh(makeBeveled([[-0.18, -0.135], [0.18, -0.135], [0.18, 0.135], [-0.18, 0.135]], 0.014, 0.005, 2), darkWoodMat));
    // Crisp blueprint sheet
    const bpTex = getBlueprintTex();
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.235),
      new THREE.MeshStandardMaterial({ ...(bpTex ? { map: bpTex } : { color: 0x1d6ea3 }), roughness: 0.78 })
    );
    sheet.position.z = 0.014;
    pg.add(sheet);

    // Metallic top binder clip + bar
    const clip = new THREE.Mesh(makeBeveled([[-0.055, -0.016], [0.055, -0.016], [0.048, 0.02], [-0.048, 0.02]], 0.018, 0.004, 1), brassMat);
    clip.position.set(0, 0.128, 0.014);
    pg.add(clip);

    // Corner brass rivets
    for (const rx of [-0.155, 0.155]) {
      for (const ry of [-0.115, 0.115]) {
        const riv = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 6), brassMat);
        riv.rotation.x = Math.PI / 2;
        riv.position.set(rx, ry, 0.015);
        pg.add(riv);
      }
    }

    // Yellow carpenter pencil clipped to right edge
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0xe8b42c, roughness: 0.55 }));
    pencil.position.set(0.145, 0.01, 0.022);
    pencil.rotation.z = 0.12;
    pg.add(pencil);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.024, 6), woodMat);
    tip.position.set(0.134, 0.11, 0.022);
    tip.rotation.z = 0.12;
    pg.add(tip);

    sock.add(pg);
    leftArm = buildArmRig({
      side: -1,
      basePos: new THREE.Vector3(-0.22, -0.26, -0.14),
      baseRot: new THREE.Euler(0.16, -0.44, -0.08),
      gripStyle: 'cradle',
      skinMat,
      sleeveMat,
      cuffMat,
    });
    rigGroup.add(leftArm.shoulderPivot);
  }

  // =========================================================================
  // 7. HAMMER — Contoured wooden mallet with iron reinforcement rings!
  // =========================================================================
  else if (def.isHammer) {
    category = 'hammer';
    const hg = new THREE.Group();
    hg.position.set(0, 0.02, -0.01);
    hg.rotation.x = 0.18;

    const handle = new THREE.Mesh(
      makeLathe(
        [
          [0.022, -0.18],
          [0.026, -0.04],
          [0.022, 0.14],
          [0.025, 0.28],
        ],
        10
      ),
      woodMat
    );
    hg.add(handle);
    const wrap = makeHelixWrap(0.026, 0.12, 4.5, 0.005, leatherMat);
    wrap.position.y = -0.02;
    hg.add(wrap);

    // Rounded beveled hardwood mallet head
    const mallet = new THREE.Mesh(
      makeLathe(
        [
          [0.056, -0.13],
          [0.068, -0.1],
          [0.062, 0.0],
          [0.068, 0.1],
          [0.056, 0.13],
        ],
        14
      ),
      darkWoodMat
    );
    mallet.rotation.x = Math.PI / 2;
    mallet.position.y = 0.28;
    hg.add(mallet);

    // Twin forged iron bands + shiny face caps
    for (const zBand of [-0.095, 0.095]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.0085, 7, 16), gunMetal);
      band.position.set(0, 0.28, zBand);
      hg.add(band);
    }
    for (const zCap of [-0.132, 0.132]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 14), shinySteel);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(0, 0.28, zCap);
      hg.add(cap);
    }
    sock.add(hg);
  }

  // =========================================================================
  // 8. MELEE TOOLS (Hatchets, Pickaxes, Spears, Knives, Swords)
  // =========================================================================
  else if (def.weapon?.isMelee) {
    category = 'tool';
    const isPick = def.id.includes('pickaxe') || def.id.includes('icepick');
    const isStone = def.id.includes('stone');
    const isSpear = def.id.includes('spear');
    const isBlade = def.id.includes('knife') || def.id.includes('machete') || def.id.includes('sword') || def.id.includes('cleaver');
    const headMat = isStone ? graniteMat : gunMetal;
    const edgeMat = isStone ? new THREE.MeshStandardMaterial({ color: 0xbac0c4, roughness: 0.52 }) : shinySteel;

    const tg = new THREE.Group();
    tg.position.set(0, 0.01, -0.01);

    if (isSpear) {
      tg.rotation.x = 1.25;
      const shaft = new THREE.Mesh(makeLathe([[0.018, -0.45], [0.022, 0.15], [0.02, 0.78]], 10), woodMat);
      tg.add(shaft);
      const wrap = makeHelixWrap(0.024, 0.16, 6, 0.0045, leatherMat);
      wrap.position.y = -0.02;
      tg.add(wrap);
      const spearGeo = makeBeveled([[0, 0], [0.042, 0.05], [0, 0.28], [-0.042, 0.05]], 0.012, 0.005, 2);
      const tip = new THREE.Mesh(spearGeo, isStone ? graniteMat : edgeMat);
      tip.position.y = 0.78;
      tg.add(tip);
    } else if (isBlade) {
      tg.rotation.x = 0.12;
      const handle = new THREE.Mesh(makeLathe([[0.02, -0.09], [0.024, 0.0], [0.018, 0.09]], 10), leatherMat);
      tg.add(handle);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.03), brassMat);
      guard.position.y = 0.095;
      tg.add(guard);
      const bladeGeo = makeBeveled([[0, 0], [0.022, 0.04], [0.018, 0.24], [0, 0.31], [-0.026, 0.22], [-0.024, 0]], 0.009, 0.004, 2);
      bladeGeo.rotateY(Math.PI / 2);
      const blade = new THREE.Mesh(bladeGeo, edgeMat);
      blade.position.y = 0.1;
      tg.add(blade);
    } else {
      // Hatchet / Pickaxe — curved ergonomic wood shaft!
      tg.rotation.x = 0.16;
      const shaft = new THREE.Mesh(
        makeTube(
          [
            new THREE.Vector3(0, -0.22, 0.03),
            new THREE.Vector3(0, -0.05, 0.0),
            new THREE.Vector3(0, 0.16, -0.012),
            new THREE.Vector3(0, 0.36, -0.025),
          ],
          0.022,
          14,
          9
        ),
        woodMat
      );
      tg.add(shaft);

      // Hand grip coil + cross-lashing cord wraps at head collar
      const grip = makeHelixWrap(0.026, 0.14, 5, 0.0048, leatherMat);
      grip.position.set(0, -0.02, 0.005);
      tg.add(grip);

      const collarLash = makeHelixWrap(0.035, 0.08, 4, 0.0055, leatherMat);
      collarLash.position.set(0, 0.33, -0.024);
      tg.add(collarLash);

      if (isPick) {
        // Curved double-ended pickaxe head with sharp honed tip!
        const pickGeo = makeBeveled(
          [
            [-0.21, -0.025],
            [-0.08, 0.045],
            [0.08, 0.045],
            [0.24, -0.042],
            [0.18, -0.06],
            [0.06, -0.018],
            [-0.06, -0.018],
            [-0.17, -0.045],
          ],
          0.032,
          0.007,
          2
        );
        pickGeo.rotateY(Math.PI / 2);
        const head = new THREE.Mesh(pickGeo, headMat);
        head.position.set(0, 0.35, -0.03);
        tg.add(head);

        // Shiny honed steel tip spike on forward face
        const tipCone = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.09, 6), edgeMat);
        tipCone.rotation.x = -Math.PI * 0.62;
        tipCone.position.set(0, 0.31, -0.26);
        tg.add(tipCone);
      } else {
        // Wedge hatchet blade with beveled profile & gleaming honed edge!
        const axeGeo = makeBeveled(
          [
            [-0.055, -0.038],
            [0.04, -0.042],
            [0.165, -0.095],
            [0.188, 0.0],
            [0.165, 0.095],
            [0.04, 0.045],
            [-0.055, 0.038],
          ],
          0.028,
          0.006,
          2
        );
        axeGeo.rotateY(Math.PI / 2);
        const head = new THREE.Mesh(axeGeo, headMat);
        head.position.set(0, 0.34, -0.035);
        tg.add(head);

        // Sharp gleaming cutting edge strip along front arc
        const edgeGeo = makeBeveled(
          [
            [0.16, -0.096],
            [0.194, -0.002],
            [0.16, 0.096],
            [0.142, 0.082],
            [0.166, 0.0],
            [0.142, -0.082],
          ],
          0.012,
          0.004,
          1
        );
        edgeGeo.rotateY(Math.PI / 2);
        const edge = new THREE.Mesh(edgeGeo, edgeMat);
        edge.position.set(0, 0.34, -0.035);
        tg.add(edge);
      }
      // Wooden eye plug protruding atop head
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.028, 9), darkWoodMat);
      plug.position.set(0, 0.4, -0.025);
      tg.add(plug);
    }

    sock.add(tg);
  }

  // =========================================================================
  // 9. BOW / CROSSBOW — Curved laminated limbs, taut string & broadhead arrow
  // =========================================================================
  else if (def.weapon?.isBow) {
    category = 'bow';
    adsOffset = new THREE.Vector3(-0.08, 0.04, 0.06);
    const bg = new THREE.Group();
    bg.position.set(-0.04, 0.03, -0.08);
    bg.rotation.set(0, -0.08, 0.08);

    // Laminated recurve bow arc (TubeGeometry along smooth CatmullRomCurve3!)
    const arcGeo = makeTube(
      [
        new THREE.Vector3(0, 0.44, 0.08),
        new THREE.Vector3(0, 0.28, -0.06),
        new THREE.Vector3(0, 0.0, -0.1),
        new THREE.Vector3(0, -0.28, -0.06),
        new THREE.Vector3(0, -0.44, 0.08),
      ],
      0.018,
      20,
      8
    );
    bg.add(new THREE.Mesh(arcGeo, woodMat));

    // Leather grip wrap at riser center
    const grip = makeHelixWrap(0.023, 0.14, 5, 0.0045, leatherMat);
    grip.position.set(0, 0.0, -0.1);
    bg.add(grip);

    // Taut bowstring (dynamically stretches on draw)
    bowString = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.88, 5),
      new THREE.MeshBasicMaterial({ color: 0xebe4d5 })
    );
    bowString.position.set(0, 0, 0.08);
    bg.add(bowString);

    // Nocked wooden arrow with fletching feathers & steel broadhead
    const arrow = new THREE.Group();
    arrow.position.set(0.025, 0.02, -0.12);
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.56, 7), woodMat);
    ash.rotation.x = Math.PI / 2;
    arrow.add(ash);
    const broadhead = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 4), shinySteel);
    broadhead.rotation.x = -Math.PI / 2;
    broadhead.position.z = -0.3;
    arrow.add(broadhead);
    for (let f = 0; f < 3; f++) {
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.024, 0.075), crimsonMat);
      feather.rotation.z = (f * Math.PI * 2) / 3;
      feather.position.z = 0.23;
      arrow.add(feather);
    }
    bg.add(arrow);
    bowArrow = arrow;

    // Position right arm gripping riser, left arm drawing string!
    sock.add(bg);
    leftArm = buildArmRig({
      side: -1,
      basePos: new THREE.Vector3(-0.15, -0.22, -0.04),
      baseRot: new THREE.Euler(0.1, -0.36, -0.05),
      gripStyle: 'fist',
      skinMat,
      sleeveMat,
      cuffMat,
    });
    rigGroup.add(leftArm.shoulderPivot);
  }

  // =========================================================================
  // 10. REVOLVER / PYTHON / SAP / EOKA — Fluted cylinder, sights & hammer!
  // =========================================================================
  else if (
    def.id === 'revolver' ||
    def.id === 'python' ||
    def.id === 'sap' ||
    def.id === 'eoka'
  ) {
    category = 'revolver';
    const gun = new THREE.Group();
    gun.position.set(0.0, 0.06, -0.01);

    // Calibrated iron-sight ADS centerline offset
    // Sightline Y is at ~0.125 above toolSocket -> align squarely with camera (0,0)
    adsOffset = new THREE.Vector3(-0.215, 0.098, 0.14);

    if (def.id === 'sap') {
      // Semi-auto pistol frame + reciprocating slide + mag
      gun.add(new THREE.Mesh(makeBeveled([[-0.018, -0.02], [0.018, -0.02], [0.018, 0.028], [-0.018, 0.028]], 0.19, 0.005, 1), gunMetal));
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.038, 0.22), shinySteel);
      slide.position.set(0, 0.035, -0.01);
      gun.add(slide);
      boltGroup = slide;
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.11, 0.036), blackPoly);
      mag.position.set(0, -0.07, 0.05);
      mag.rotation.x = -0.2;
      gun.add(mag);
      magGroup = mag;
    } else {
      // Classic sculpted revolver / python silhouette
      const frame = new THREE.Mesh(
        makeBeveled(
          [
            [-0.022, -0.03],
            [0.022, -0.03],
            [0.022, 0.045],
            [-0.022, 0.045],
          ],
          0.11,
          0.006,
          2
        ),
        def.id === 'python' ? shinySteel : gunMetal
      );
      gun.add(frame);

      // Rotating fluted cylinder + brass cartridge rims!
      const cyl = new THREE.Group();
      cyl.position.set(0, 0.014, -0.012);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.064, 14), def.id === 'python' ? gunMetal : shinySteel);
      drum.rotation.x = Math.PI / 2;
      cyl.add(drum);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.068, 7), brassMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(Math.cos(a) * 0.019, Math.sin(a) * 0.019, 0.001);
        cyl.add(rim);
      }
      gun.add(cyl);
      magGroup = cyl;

      // Vented heavy barrel rib
      const barLen = def.id === 'python' ? 0.24 : 0.18;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.0155, barLen, 10), def.id === 'python' ? shinySteel : gunMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.026, -0.06 - barLen / 2);
      gun.add(barrel);
      const underLug = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, barLen * 0.88), gunMetal);
      underLug.position.set(0, 0.008, -0.06 - barLen * 0.44);
      gun.add(underLug);

      // Hammer spur (pivots backward on fire!)
      const hammer = new THREE.Mesh(makeBeveled([[-0.008, 0], [0.008, 0], [0.008, 0.032], [-0.008, 0.026]], 0.018, 0.003, 1), gunMetal);
      hammer.position.set(0, 0.044, 0.056);
      hammer.rotation.x = 0.3;
      gun.add(hammer);
      boltGroup = hammer;
    }

    // Walnut ergonomic pistol grip panels
    const grip = new THREE.Mesh(makeBeveled([[-0.02, -0.105], [0.02, -0.105], [0.024, 0.0], [-0.022, 0.0]], 0.056, 0.007, 2), darkWoodMat);
    grip.position.set(0, -0.015, 0.072);
    grip.rotation.x = -0.32;
    gun.add(grip);

    // Trigger guard loop
    const tGuard = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 12, Math.PI), gunMetal);
    tGuard.rotation.z = Math.PI;
    tGuard.position.set(0, -0.028, 0.018);
    gun.add(tGuard);

    // Calibrated Rear Notch & Front Post Iron Sights (both aligned on X=0!)
    const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.015, 0.012), gunMetal);
    rearL.position.set(-0.012, 0.055, 0.04);
    const rearR = rearL.clone();
    rearR.position.x = 0.012;
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.02, 0.01), shinySteel);
    frontPost.position.set(0, 0.055, def.id === 'python' ? -0.28 : -0.22);
    const frontDot = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 5), new THREE.MeshBasicMaterial({ color: 0xe6ffd9 }));
    frontDot.position.set(0, 0.062, def.id === 'python' ? -0.275 : -0.215);
    gun.add(rearL, rearR, frontPost, frontDot);
    sightMarker = new THREE.Object3D();
    sightMarker.position.set(0, 0.058, 0.04);
    gun.add(sightMarker);

    muzzleFlash = buildMuzzleFlash();
    muzzleFlash.position.set(0, 0.026, def.id === 'python' ? -0.32 : -0.26);
    gun.add(muzzleFlash);
    sock.add(gun);
  }

  // =========================================================================
  // 11. LONG GUNS — Authentic BattleBit low-poly AK-47 & rifles
  // =========================================================================
  else if (def.weapon) {
    category = 'rifle';
    const isAk = def.id === 'ak47';
    const isSar = def.id === 'sar';
    const isTommy = def.id === 'thompson' || def.id === 'custom_smg';
    const isModern = def.id === 'lr300' || def.id === 'mp5' || def.id === 'l96';
    const gun = new THREE.Group();
    gun.position.set(0.0, 0.064, -0.04);

    adsOffset = new THREE.Vector3(-0.214, 0.094, 0.16);

    // Receiver body (stamped dark steel for AK-47)
    const recLen = isTommy ? 0.28 : isSar ? 0.34 : 0.31;
    const recMat = isSar ? oliveMetal : isModern ? blackPoly : gunMetal;
    const receiver = new THREE.Mesh(
      makeBeveled(
        [
          [-0.024, -0.026],
          [0.024, -0.026],
          [0.026, 0.026],
          [0.017, 0.046],
          [-0.017, 0.046],
          [-0.026, 0.026],
        ],
        recLen,
        0.004,
        1
      ),
      recMat
    );
    gun.add(receiver);

    // Ribbed top dust cover & fire selector lever on AK-47
    if (isAk) {
      const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, recLen * 0.78), new THREE.MeshStandardMaterial({ color: 0x2c3239, roughness: 0.42, metalness: 0.76, flatShading: true }));
      dustCover.position.set(0, 0.047, 0.018);
      gun.add(dustCover);
      for (const rz of [-0.04, 0.0, 0.04, 0.08]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.006, 0.009), shinySteel);
        rib.position.set(0, 0.054, rz);
        gun.add(rib);
      }
      const selector = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.088), shinySteel);
      selector.position.set(0.028, 0.012, 0.035);
      selector.rotation.x = -0.14;
      gun.add(selector);
      // Trigger guard loop
      const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.058), gunMetal);
      tGuard.position.set(0, -0.048, 0.026);
      gun.add(tGuard);
      const tPost = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.008), gunMetal);
      tPost.position.set(0, -0.036, -0.001);
      gun.add(tPost);
    }

    // Reciprocating bolt handle (moves crisp back on fire & rack!)
    const bolt = new THREE.Group();
    const boltBody = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.015, 0.092), shinySteel);
    boltBody.position.set(0.023, 0.026, -0.02);
    const boltKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.032, 6), shinySteel);
    boltKnob.rotation.z = Math.PI / 2;
    boltKnob.position.set(0.042, 0.026, -0.02);
    bolt.add(boltBody, boltKnob);
    gun.add(bolt);
    boltGroup = bolt;

    // Barrel + Gas tube
    const barLen = isTommy ? 0.24 : isSar ? 0.42 : isAk ? 0.4 : 0.38;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.0128, barLen, 7), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -recLen / 2 - barLen / 2);
    gun.add(barrel);

    // Angled slant muzzle brake / compensator (classic AK-47 DTK!)
    if (isAk) {
      const dtkBase = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0135, 0.042, 7), gunMetal);
      dtkBase.rotation.x = Math.PI / 2;
      dtkBase.position.set(0, 0.02, -recLen / 2 - barLen - 0.018);
      gun.add(dtkBase);
      const dtkLip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.024), shinySteel);
      dtkLip.position.set(0, 0.012, -recLen / 2 - barLen - 0.034);
      dtkLip.rotation.x = 0.48;
      gun.add(dtkLip);
    } else {
      const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.045, 7), gunMetal);
      muzzleBrake.rotation.x = Math.PI / 2;
      muzzleBrake.position.set(0, 0.02, -recLen / 2 - barLen - 0.015);
      gun.add(muzzleBrake);
    }

    if (isAk || isSar) {
      // Gas tube above barrel + front gas block collar
      const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, barLen * 0.62, 6), isSar ? oliveMetal : gunMetal);
      gasTube.rotation.x = Math.PI / 2;
      gasTube.position.set(0, 0.046, -recLen / 2 - barLen * 0.31);
      gun.add(gasTube);
      const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.042, 0.032), gunMetal);
      gasBlock.position.set(0, 0.034, -recLen / 2 - barLen * 0.58);
      gasBlock.rotation.x = -0.22;
      gun.add(gasBlock);
    }

    // Wooden Handguard (upper + lower sculpted low-poly AK-47 furniture!)
    if (isTommy) {
      const vgrip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.12, 7), woodMat);
      vgrip.position.set(0, -0.072, -recLen / 2 - 0.09);
      vgrip.rotation.x = 0.12;
      gun.add(vgrip);
      const upperGrip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.036, 0.14), woodMat);
      upperGrip.position.set(0, -0.008, -recLen / 2 - 0.07);
      gun.add(upperGrip);
    } else if (isAk) {
      const lowerHg = new THREE.Mesh(
        makeBeveled([[-0.023, -0.024], [0.023, -0.024], [0.026, 0.016], [-0.026, 0.016]], 0.185, 0.004, 1),
        woodMat
      );
      lowerHg.position.set(0, 0.004, -recLen / 2 - 0.105);
      gun.add(lowerHg);
      const upperHg = new THREE.Mesh(
        makeBeveled([[-0.018, -0.012], [0.018, -0.012], [0.014, 0.016], [-0.014, 0.016]], 0.145, 0.003, 1),
        darkWoodMat
      );
      upperHg.position.set(0, 0.044, -recLen / 2 - 0.092);
      gun.add(upperHg);
      // Metal barrel retainer band at front of handguard
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.016), gunMetal);
      band.position.set(0, 0.012, -recLen / 2 - 0.195);
      gun.add(band);
    } else {
      const hgMat = isSar ? oliveMetal : blackPoly;
      const hg = new THREE.Mesh(
        makeBeveled([[-0.022, -0.02], [0.022, -0.02], [0.024, 0.02], [-0.024, 0.02]], 0.2, 0.005, 1),
        hgMat
      );
      hg.position.set(0, 0.008, -recLen / 2 - 0.11);
      gun.add(hg);
    }

    // Classic curved wooden AK buttstock + rubber recoil pad
    const stockMat = isAk || isTommy ? woodMat : isSar ? darkWoodMat : blackPoly;
    const stockPts: Array<[number, number]> = isAk
      ? [
          [0, 0.032],
          [0.09, 0.02],
          [0.24, -0.022],
          [0.245, -0.108],
          [0.12, -0.064],
          [0, -0.024],
        ]
      : [
          [0, 0.03],
          [0.24, -0.015],
          [0.24, -0.095],
          [0, -0.026],
        ];
    const stock = new THREE.Mesh(makeBeveled(stockPts, 0.044, 0.004, 1), stockMat);
    stock.rotation.y = -Math.PI / 2;
    stock.position.set(0, 0.012, recLen / 2);
    gun.add(stock);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.092, 0.018), blackPoly);
    pad.position.set(0, isAk ? -0.05 : -0.042, recLen / 2 + 0.244);
    gun.add(pad);

    // Angled wooden pistol grip
    const pGrip = new THREE.Mesh(makeBeveled([[-0.018, -0.108], [0.018, -0.108], [0.02, 0], [-0.02, 0]], 0.046, 0.004, 1), isAk || isTommy ? darkWoodMat : blackPoly);
    pGrip.position.set(0, -0.022, 0.075);
    pGrip.rotation.x = -0.34;
    gun.add(pGrip);

    // Removable Magazine (classic curved ribbed AK-47 banana mag from ExtrudeGeometry!)
    const mag = new THREE.Group();
    mag.position.set(0, -0.026, -0.068);
    if (isAk) {
      const magMat = new THREE.MeshStandardMaterial({ color: 0x3b2c25, roughness: 0.56, metalness: 0.42, flatShading: true });
      const bananaGeo = makeBeveled(
        [
          [0.026, 0],
          [0.058, 0],
          [0.056, -0.052],
          [0.036, -0.118],
          [-0.006, -0.188],
          [-0.054, -0.172],
          [-0.018, -0.106],
          [0.004, -0.05],
          [0.008, 0],
        ],
        0.034,
        0.003,
        1
      );
      bananaGeo.rotateY(Math.PI / 2);
      const bananaMesh = new THREE.Mesh(bananaGeo, magMat);
      mag.add(bananaMesh);
      // Molded horizontal low-poly reinforcement ribs along curve
      const ribMat = new THREE.MeshStandardMaterial({ color: 0x261d18, roughness: 0.6, flatShading: true });
      for (const [ry, rz, rot] of [[-0.06, -0.024, 0.14], [-0.11, -0.008, 0.34], [-0.156, 0.02, 0.52]] as Array<[number, number, number]>) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.01, 0.052), ribMat);
        rib.position.set(0, ry, rz);
        rib.rotation.x = rot;
        mag.add(rib);
      }
    } else if (isTommy) {
      mag.add(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.17, 0.038), gunMetal));
      mag.position.y = -0.085;
    } else {
      const mBox = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.145, 0.058), blackPoly);
      mBox.position.y = -0.068;
      mBox.rotation.x = 0.14;
      mag.add(mBox);
    }
    gun.add(mag);
    magGroup = mag;

    // Calibrated Rear Leaf Notch + Front Sight Triangle Post + subtle tritium dot (exact X=0 sightline!)
    const rearBlock = new THREE.Group();
    rearBlock.position.set(0, 0.062, 0.028);
    const rL = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.022, 0.018), gunMetal);
    rL.position.x = -0.013;
    const rR = rL.clone();
    rR.position.x = 0.013;
    const rBase = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.02), gunMetal);
    rBase.position.y = -0.008;
    rearBlock.add(rL, rR, rBase);
    gun.add(rearBlock);

    const fSightZ = -recLen / 2 - barLen + 0.052;
    const frontTri = new THREE.Mesh(makeBeveled([[-0.014, 0], [0.014, 0], [0.003, 0.046], [-0.003, 0.046]], 0.018, 0.002, 1), gunMetal);
    frontTri.position.set(0, 0.032, fSightZ);
    gun.add(frontTri);
    const frontTip = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.015, 0.006), new THREE.MeshBasicMaterial({ color: 0xe6ffe6 }));
    frontTip.position.set(0, 0.069, fSightZ);
    gun.add(frontTip);
    sightMarker = new THREE.Object3D();
    sightMarker.position.set(0, 0.063, 0.028);
    gun.add(sightMarker);

    muzzleFlash = buildMuzzleFlash();
    muzzleFlash.position.set(0, 0.02, -recLen / 2 - barLen - 0.048);
    gun.add(muzzleFlash);
    sock.add(gun);

    // Supporting left arm reaching cleanly underneath the wooden handguard!
    leftArm = buildArmRig({
      side: -1,
      basePos: new THREE.Vector3(-0.09, -0.25, -0.31),
      baseRot: new THREE.Euler(0.18, -0.72, -0.08),
      gripStyle: 'cradle',
      skinMat,
      sleeveMat,
      cuffMat,
    });
    rigGroup.add(leftArm.shoulderPivot);
  }

  // =========================================================================
  // 12. EXPLOSIVES (C4, Satchel Charge, Beancan) — crisp shared low-poly charge!
  // =========================================================================
  else if (def.isExplosive || def.id === 'c4' || def.id === 'satchel' || def.id === 'beancan') {
    category = 'explosive';
    const expKind: 'c4' | 'satchel' | 'beancan' =
      def.id === 'c4' || def.isExplosive === 'c4'
        ? 'c4'
        : def.id === 'satchel' || def.isExplosive === 'satchel'
          ? 'satchel'
          : 'beancan';
    const built = buildLowPolyExplosiveMesh(expKind, expKind === 'c4' ? 0.68 : 0.78);
    built.group.position.set(-0.055, 0.072, -0.04);
    built.group.rotation.set(0.28, -0.35, 0.06);
    if (built.ledMat) c4LedMat = built.ledMat;
    sock.add(built.group);

    // Support left hand cupping C4 / Satchel
    if (expKind !== 'beancan') {
      leftArm = buildArmRig({
        side: -1,
        basePos: new THREE.Vector3(-0.16, -0.22, -0.15),
        baseRot: new THREE.Euler(0.2, -0.46, -0.1),
        gripStyle: 'cradle',
        skinMat,
        sleeveMat,
        cuffMat,
      });
      rigGroup.add(leftArm.shoulderPivot);
    }
  }

  // Fallback for generic resources/ammo/deployables (clean flat-shaded pouch)
  else {
    const pouch = new THREE.Mesh(
      makeBeveled([[-0.072, -0.058], [0.072, -0.058], [0.078, 0.048], [-0.078, 0.048]], 0.082, 0.008, 1),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(def.accentColor), roughness: 0.76, flatShading: true })
    );
    pouch.position.set(-0.01, 0.06, -0.02);
    sock.add(pouch);
  }

  // Exact mathematical ADS sightline calibration so rear notch & front post sit dead-center well ahead of near plane
  if (sightMarker) {
    adsRot.set(-rightArm.baseRot.x, -rightArm.baseRot.y, -rightArm.baseRot.z);
    rigGroup.updateMatrixWorld(true);
    const sightLocal = new THREE.Vector3();
    sightMarker.getWorldPosition(sightLocal);
    sightLocal.applyEuler(adsRot);
    const targetZ = category === 'revolver' ? -0.38 : -0.36;
    adsOffset.set(-sightLocal.x, -sightLocal.y, targetZ - sightLocal.z);
  }

  return {
    itemId,
    category,
    root,
    rigGroup,
    rightArm,
    leftArm,
    magGroup,
    boltGroup,
    muzzleFlash,
    torchFlame,
    torchSparks,
    bowString,
    bowArrow,
    healRingGroup,
    healRingMat,
    healRingArc,
    c4LedMat,
    adsOffset,
    adsRot,
    basePos,
    stats: countRigStats(root, leftArm !== null),
  };
}

/**
 * Juicy spring/damp first-person viewmodel animation controller:
 * - Idle breathing
 * - Figure-8 walk bob damped smoothly by movement speed
 * - Rotational & positional Weapon Sway lagging camera motion
 * - 4-phase melee/tool swing (Anticipation -> Strike -> Hitstop -> Recovery)
 * - Medical heal raise to center screen + live circular progress ring
 * - Firearm recoil climb, reciprocating bolt kick, muzzle flash roll, & real mag-drop reload!
 * - Animated torch multi-layered flame + rising embers!
 */
export function updateViewModelRig(
  rig: ViewModelRig,
  state: ViewModelAnimState,
  input: ViewModelAnimInput
): void {
  const dt = Math.min(0.05, Math.max(0.001, input.dt));

  // Scale cleanly for portrait mobile vs desktop landscape
  const vmScale = input.isPortrait ? 0.72 : 0.94;
  rig.root.scale.setScalar(vmScale);

  // Smooth spring-damped weapon sway lagging look delta
  const targetSwayX = THREE.MathUtils.clamp(-input.lookDeltaX * 0.0014, -0.065, 0.065);
  const targetSwayY = THREE.MathUtils.clamp(input.lookDeltaY * 0.0011, -0.05, 0.05);
  const stiffness = 135;
  const damping = 16;
  state.swayVelX += ((targetSwayX - state.swayX) * stiffness - state.swayVelX * damping) * dt;
  state.swayVelY += ((targetSwayY - state.swayY) * stiffness - state.swayVelY * damping) * dt;
  state.swayX += state.swayVelX * dt;
  state.swayY += state.swayVelY * dt;

  // Smooth ADS blend
  const targetAds = input.isAds && !input.reloading && !input.healActive ? 1 : 0;
  state.adsBlend = THREE.MathUtils.damp(state.adsBlend, targetAds, 14, dt);

  // Idle breathing + Figure-8 walk bob
  const targetBob = Math.min(1, input.moveSpeed / 5.2) * (1 - state.adsBlend * 0.85);
  state.bobStrength = THREE.MathUtils.damp(state.bobStrength, targetBob, 10, dt);
  const breathY = Math.sin(input.timeSec * 1.9) * 0.006 * (1 - state.adsBlend * 0.75);
  const breathX = Math.cos(input.timeSec * 0.95) * 0.003 * (1 - state.adsBlend * 0.75);
  const fig8X = Math.sin(input.bobPhase * 0.5) * 0.022 * state.bobStrength;
  const fig8Y = -Math.abs(Math.sin(input.bobPhase * 0.5)) * 0.024 * state.bobStrength;
  const sprintTilt = input.isSprinting && !input.isAds ? -0.18 : 0;

  // 4-Phase Tool/Melee/Hammer Swing: Anticipation -> Fast Whip Strike -> Hitstop -> Damped Recovery
  let swX = 0, swY = 0, swZ = 0, swRX = 0, swRY = 0, swRZ = 0;
  if (input.swingActive && input.swingProgress > 0.001) {
    const p = 1 - input.swingProgress; // 0 -> 1
    if (p < 0.26) {
      // Phase 1: Anticipation (pull back & wind wrist open)
      const u = p / 0.26;
      const e = u * u * (3 - 2 * u);
      swX = 0.088 * e;
      swY = 0.125 * e;
      swZ = 0.095 * e;
      swRX = 0.62 * e;
      swRY = -0.38 * e;
      swRZ = -0.3 * e;
    } else if (p < 0.48) {
      // Phase 2: Fast accelerating whip strike down-across center crosshair
      const u = (p - 0.26) / 0.22;
      const e = Math.pow(u, 0.55);
      swX = THREE.MathUtils.lerp(0.088, -0.195, e);
      swY = THREE.MathUtils.lerp(0.125, -0.118, e);
      swZ = THREE.MathUtils.lerp(0.095, -0.18, e);
      swRX = THREE.MathUtils.lerp(0.62, -1.18, e);
      swRY = THREE.MathUtils.lerp(-0.38, 0.48, e);
      swRZ = THREE.MathUtils.lerp(-0.3, 0.36, e);
    } else {
      // Phase 4: Smooth damped return back to rest
      const u = (p - 0.48) / 0.52;
      const e = 1 - Math.pow(1 - u, 3);
      swX = THREE.MathUtils.lerp(-0.195, 0, e);
      swY = THREE.MathUtils.lerp(-0.118, 0, e);
      swZ = THREE.MathUtils.lerp(-0.18, 0, e);
      swRX = THREE.MathUtils.lerp(-1.18, 0, e);
      swRY = THREE.MathUtils.lerp(0.48, 0, e);
      swRZ = THREE.MathUtils.lerp(0.36, 0, e);
    }
  }

  // Gentle blinking red LED on held C4
  if (rig.c4LedMat) {
    const blinkOn = (input.timeSec % 0.85) < 0.28;
    rig.c4LedMat.color.setHex(blinkOn ? 0xff2b2b : 0x821414);
  }

  // Smooth Heal animation (raise medkit/bandage/syringe toward center + gentle wrap/press motion)
  let hX = 0, hY = 0, hZ = 0, hRX = 0, hRZ = 0;
  if (input.healActive) {
    const u = input.healProgress;
    const raise = Math.sin(Math.min(1, u) * Math.PI);
    hX = -0.13 * raise;
    hY = 0.08 * raise + Math.sin(u * Math.PI * 5) * 0.015 * raise;
    hZ = 0.06 * raise;
    hRX = 0.25 * raise;
    hRZ = 0.16 * raise;
    if (rig.healRingGroup && rig.healRingArc) {
      rig.healRingGroup.visible = true;
      const ang = Math.max(0.08, Math.min(Math.PI * 2, u * Math.PI * 2));
      rig.healRingArc.geometry.dispose();
      rig.healRingArc.geometry = new THREE.RingGeometry(0.033, 0.04, 28, 1, Math.PI / 2, ang);
    }
  } else if (rig.healRingGroup) {
    rig.healRingGroup.visible = false;
  }

  // Real Reload Choreography: tilt -> drop mag -> insert new mag -> left hand racks bolt -> return!
  let rlX = 0, rlY = 0, rlRX = 0, rlRZ = 0;
  if (input.reloading) {
    const u = THREE.MathUtils.clamp(input.reloadProgress, 0, 1);
    const tiltEnv = Math.sin(u * Math.PI);
    rlX = -0.045 * tiltEnv;
    rlY = -0.068 * tiltEnv;
    rlRX = -0.22 * tiltEnv;
    rlRZ = 0.36 * tiltEnv;
    if (rig.magGroup) {
      if (rig.category === 'revolver') {
        rig.magGroup.position.x = -0.04 * tiltEnv;
        rig.magGroup.rotation.z = u * Math.PI * 4;
      } else {
        const drop = u < 0.16 ? 0 : u < 0.4 ? (u - 0.16) / 0.24 : u < 0.62 ? 1 : u < 0.8 ? 1 - (u - 0.62) / 0.18 : 0;
        const baseY = rig.magGroup.userData.baseY ?? (rig.magGroup.userData.baseY = rig.magGroup.position.y);
        rig.magGroup.position.y = baseY - drop * 0.24;
        rig.magGroup.rotation.x = drop * 0.26;
      }
    }
    if (rig.leftArm && rig.category === 'rifle') {
      // Left arm reaches down for mag swap (0.16..0.78), then pulls up to rack bolt (0.8..0.98)
      const magReach = u < 0.16 ? u / 0.16 : u < 0.65 ? 1 : u < 0.8 ? 1 - (u - 0.65) / 0.15 : 0;
      const boltRack = u > 0.8 ? Math.sin(((u - 0.8) / 0.2) * Math.PI) : 0;
      rig.leftArm.shoulderPivot.position.y = rig.leftArm.basePos.y - magReach * 0.14 + boltRack * 0.08;
      rig.leftArm.shoulderPivot.position.z = rig.leftArm.basePos.z + magReach * 0.1 + boltRack * 0.16;
      rig.leftArm.shoulderPivot.position.x = rig.leftArm.basePos.x + boltRack * 0.11;
    }
    if (rig.boltGroup && u > 0.8) {
      const rack = Math.sin(((u - 0.8) / 0.2) * Math.PI);
      state.boltOffset = rack * 0.068;
    }
  } else {
    if (rig.magGroup) {
      if (rig.category === 'revolver') {
        rig.magGroup.position.x = THREE.MathUtils.damp(rig.magGroup.position.x, 0, 14, dt);
      } else {
        if (rig.magGroup.userData.baseY !== undefined) {
          rig.magGroup.position.y = THREE.MathUtils.damp(rig.magGroup.position.y, rig.magGroup.userData.baseY, 16, dt);
        }
        rig.magGroup.rotation.x = THREE.MathUtils.damp(rig.magGroup.rotation.x, 0, 16, dt);
      }
    }
    if (rig.leftArm && rig.category === 'rifle') {
      rig.leftArm.shoulderPivot.position.x = THREE.MathUtils.damp(rig.leftArm.shoulderPivot.position.x, rig.leftArm.basePos.x, 14, dt);
      rig.leftArm.shoulderPivot.position.y = THREE.MathUtils.damp(rig.leftArm.shoulderPivot.position.y, rig.leftArm.basePos.y, 14, dt);
      rig.leftArm.shoulderPivot.position.z = THREE.MathUtils.damp(rig.leftArm.shoulderPivot.position.z, rig.leftArm.basePos.z, 14, dt);
    }
  }

  // Recoil kick & bolt blowback spring (clamped so ADS never pushes receiver into camera)
  const recKickZ = Math.min(0.036, input.recoilImpulse * 0.036);
  const recKickRX = input.recoilImpulse * 0.075;
  if (input.recoilImpulse > 0.35) {
    state.boltOffset = Math.max(state.boltOffset, Math.min(0.048, input.recoilImpulse * 0.048));
    state.flashRoll += 2.3;
  }
  state.boltOffset = THREE.MathUtils.damp(state.boltOffset, 0, 22, dt);
  if (rig.boltGroup) {
    if (rig.category === 'revolver') {
      rig.boltGroup.rotation.x = 0.3 + state.boltOffset * 5.2;
    } else {
      rig.boltGroup.position.z = Math.min(0.048, state.boltOffset);
    }
  }

  if (rig.muzzleFlash) {
    rig.muzzleFlash.visible = input.muzzleVisible;
    if (input.muzzleVisible) {
      rig.muzzleFlash.rotation.z = state.flashRoll;
      const sc = 0.62 + Math.sin(input.timeSec * 85) * 0.14;
      rig.muzzleFlash.scale.setScalar(sc);
    }
  }

  // Animated multi-layered torch flame + rising sparks
  if (rig.torchFlame) {
    const f = 0.92 + Math.sin(input.timeSec * 21) * 0.14;
    const h = 0.88 + Math.cos(input.timeSec * 27) * 0.22;
    rig.torchFlame.scale.set(f, h, f);
    rig.torchFlame.rotation.z = Math.sin(input.timeSec * 14) * 0.14 + state.swayX * 3.0;
    rig.torchFlame.rotation.x = state.swayY * 2.5;
  }
  rig.torchSparks.forEach((sp, i) => {
    const t = ((input.timeSec * (1.2 + i * 0.18) + i * 0.37) % 1);
    sp.position.set(
      Math.sin(t * 7 + i * 2) * (0.02 + t * 0.06),
      0.5 + t * 0.38,
      Math.cos(t * 6 + i * 3) * (0.02 + t * 0.05)
    );
    sp.scale.setScalar((1 - t) * 1.15);
  });

  // Bow draw animation (string & arrow pull back smoothly!)
  if (rig.bowString && rig.bowArrow) {
    const draw = input.isAds ? 0.16 : input.bowDraw * 0.18;
    rig.bowString.position.z = 0.08 + draw;
    rig.bowArrow.position.z = -0.12 + draw;
    if (rig.leftArm) {
      rig.leftArm.shoulderPivot.position.z = rig.leftArm.basePos.z + draw * 0.9;
    }
  }

  // Equip draw raise curve
  const equipDip = -input.equipProgress * input.equipProgress * 0.28;
  const equipRX = -input.equipProgress * 0.42;

  const baseX = input.isPortrait ? -0.02 : 0.01;
  const baseY = input.isPortrait ? -0.05 : 0.0;

  const goalX = THREE.MathUtils.lerp(baseX, rig.adsOffset.x, state.adsBlend) + state.swayX + fig8X + breathX + swX + hX + rlX;
  const goalY = THREE.MathUtils.lerp(baseY, rig.adsOffset.y, state.adsBlend) + state.swayY + fig8Y + breathY + swY + hY + rlY + equipDip;
  const goalZ = THREE.MathUtils.lerp(0, rig.adsOffset.z, state.adsBlend) + recKickZ + swZ + hZ;

  const goalRX = THREE.MathUtils.lerp(0, rig.adsRot.x, state.adsBlend) + swRX + recKickRX + equipRX + hRX + rlRX + sprintTilt + state.swayY * 1.25;
  const goalRY = THREE.MathUtils.lerp(0, rig.adsRot.y, state.adsBlend) + swRY + state.swayX * 1.8;
  const goalRZ = THREE.MathUtils.lerp(0, rig.adsRot.z, state.adsBlend) + swRZ + hRZ + rlRZ - state.swayX * 1.5;

  // Hitstop freezes motion crisp for impact punch!
  const followRate = input.hitstopActive ? 0.5 : 24;
  state.posX = THREE.MathUtils.damp(state.posX, goalX, followRate, dt);
  state.posY = THREE.MathUtils.damp(state.posY, goalY, followRate, dt);
  state.posZ = THREE.MathUtils.damp(state.posZ, goalZ, followRate, dt);
  state.rotX = THREE.MathUtils.damp(state.rotX, goalRX, followRate, dt);
  state.rotY = THREE.MathUtils.damp(state.rotY, goalRY, followRate, dt);
  state.rotZ = THREE.MathUtils.damp(state.rotZ, goalRZ, followRate, dt);

  rig.rigGroup.position.set(state.posX, state.posY, state.posZ);
  rig.rigGroup.rotation.set(state.rotX, state.rotY, state.rotZ);
}
