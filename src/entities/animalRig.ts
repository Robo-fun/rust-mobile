import * as THREE from 'three';

export type AnimalKind = 'chicken' | 'boar' | 'deer' | 'wolf' | 'bear' | 'horse';
export type AnimalAnimState = 'idle' | 'wander' | 'flee' | 'warn' | 'chase' | 'dead';

export interface LimbRig {
  hipPivot: THREE.Group;
  kneePivot: THREE.Group;
  pawGroup: THREE.Group;
  isFront: boolean;
  side: -1 | 1; // -1 = left, +1 = right
  baseHipX: number;
  baseHipY: number;
  baseHipZ: number;
  baseHipRotZ: number;
}

export interface WingRig {
  wingPivot: THREE.Group;
  side: -1 | 1;
}

export interface AnimalRigStats {
  parts: number;
  joints: number;
}

export interface AnimalRig {
  kind: AnimalKind;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  chestPivot: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  earL: THREE.Group;
  earR: THREE.Group;
  tailPivot: THREE.Group;
  limbs: LimbRig[];
  wings: WingRig[];
  baseBodyY: number;
  baseChestScale: THREE.Vector3;
  stats: AnimalRigStats;
}

interface FurTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const _furTexCache = new Map<string, FurTextureSet>();

/** Deterministic organic FBM helper for vertex sculpting */
function fbmOrganic(x: number, y: number, z: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.6;
  for (let i = 0; i < 3; i++) {
    const sx = Math.sin(x * freq + seed * 1.7 + i * 2.1);
    const sy = Math.cos(y * freq - seed * 1.1 + i * 1.3);
    const sz = Math.sin(z * freq + y * freq * 0.6 + seed * 0.9);
    sum += sx * sy * sz * amp;
    freq *= 2.05;
    amp *= 0.45;
  }
  return sum;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Generate cached 256×256 procedural PBR-style fur/bristle/feather textures (safe in Node tests) */
function getAnimalFurTextures(kind: AnimalKind): FurTextureSet | null {
  if (typeof document === 'undefined') return null;
  const cached = _furTexCache.get(kind);
  if (cached) return cached;

  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const palettes: Record<
    AnimalKind,
    { back: string; mid: string; belly: string; strandDark: string; strandLight: string; seed: number; roughBase: number }
  > = {
    bear: {
      back: '#281a11',
      mid: '#4a3121',
      belly: '#694933',
      strandDark: '#1b110b',
      strandLight: '#7b583f',
      seed: 101,
      roughBase: 228,
    },
    wolf: {
      back: '#3b3f44',
      mid: '#6c7175',
      belly: '#c6c9c8',
      strandDark: '#26292d',
      strandLight: '#e0e2df',
      seed: 202,
      roughBase: 215,
    },
    deer: {
      back: '#6e4726',
      mid: '#a87443',
      belly: '#e6d3b3',
      strandDark: '#4f3118',
      strandLight: '#c99765',
      seed: 303,
      roughBase: 206,
    },
    boar: {
      back: '#2b221d',
      mid: '#4f3c31',
      belly: '#6b5344',
      strandDark: '#1a130f',
      strandLight: '#7c6252',
      seed: 404,
      roughBase: 232,
    },
    chicken: {
      back: '#ded5c5',
      mid: '#ede6d8',
      belly: '#faf5ec',
      strandDark: '#c0b29b',
      strandLight: '#ffffff',
      seed: 505,
      roughBase: 210,
    },
    horse: {
      back: '#452714',
      mid: '#7a4927',
      belly: '#a36b41',
      strandDark: '#2d180b',
      strandLight: '#ba8155',
      seed: 606,
      roughBase: 168,
    },
  };

  const p = palettes[kind];
  const rng = seededRand(p.seed);

  // Smooth dorsal-to-belly fur gradient
  const grad = cCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, p.back);
  grad.addColorStop(0.42, p.mid);
  grad.addColorStop(0.78, p.mid);
  grad.addColorStop(1.0, p.belly);
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#7e7e7e';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = `rgb(${p.roughBase},${p.roughBase},${p.roughBase})`;
  rCtx.fillRect(0, 0, size, size);

  // Subtle natural coat mottling
  for (let i = 0; i < 95; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 10 + rng() * 24;
    const ry = 6 + rng() * 14;
    cCtx.fillStyle = rng() > 0.48 ? p.strandLight : p.strandDark;
    cCtx.globalAlpha = 0.06 + rng() * 0.06;
    cCtx.beginPath();
    cCtx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    cCtx.fill();
  }
  cCtx.globalAlpha = 1;

  // Species-specific markings (deer fawn spots, boar mud dusting, bear shoulder tuft)
  if (kind === 'deer') {
    for (let i = 0; i < 42; i++) {
      const sx = rng() * size;
      const sy = size * (0.14 + rng() * 0.42);
      const sr = 2.5 + rng() * 4.5;
      cCtx.fillStyle = '#f2e4cc';
      cCtx.globalAlpha = 0.42 + rng() * 0.25;
      cCtx.beginPath();
      cCtx.ellipse(sx, sy, sr * 1.2, sr * 0.85, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
      cCtx.fill();
    }
    cCtx.globalAlpha = 1;
  } else if (kind === 'boar') {
    const mudGrad = cCtx.createLinearGradient(0, size * 0.65, 0, size);
    mudGrad.addColorStop(0, 'rgba(62,48,36,0)');
    mudGrad.addColorStop(1, 'rgba(54,42,30,0.45)');
    cCtx.fillStyle = mudGrad;
    cCtx.fillRect(0, size * 0.65, size, size * 0.35);
  }

  // Directional fur / bristle / feather fiber strokes across all 3 PBR maps
  if (kind === 'chicken') {
    // Layered scalloped feather arcs
    for (let row = 0; row < 18; row++) {
      const y = (row / 18) * size;
      const off = (row % 2) * 11;
      for (let col = -1; col < 14; col++) {
        const x = col * 22 + off;
        cCtx.strokeStyle = rng() > 0.4 ? p.strandDark : p.strandLight;
        cCtx.globalAlpha = 0.35;
        cCtx.lineWidth = 1.6;
        cCtx.beginPath();
        cCtx.arc(x, y, 10 + rng() * 2.5, 0.12 * Math.PI, 0.88 * Math.PI);
        cCtx.stroke();

        bCtx.strokeStyle = '#bcbcbc';
        bCtx.globalAlpha = 0.55;
        bCtx.lineWidth = 1.8;
        bCtx.beginPath();
        bCtx.arc(x, y, 10, 0.12 * Math.PI, 0.88 * Math.PI);
        bCtx.stroke();

        rCtx.strokeStyle = '#c8c8c8';
        rCtx.globalAlpha = 0.4;
        rCtx.lineWidth = 1.5;
        rCtx.beginPath();
        rCtx.arc(x, y, 10, 0.12 * Math.PI, 0.88 * Math.PI);
        rCtx.stroke();
      }
    }
  } else {
    const strokeCount = kind === 'bear' || kind === 'wolf' ? 1400 : 1050;
    const baseLen = kind === 'bear' ? 14 : kind === 'wolf' ? 13 : kind === 'boar' ? 12 : 10;
    for (let i = 0; i < strokeCount; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = baseLen * (0.6 + rng() * 0.85);
      const ang = Math.PI * 0.5 + (rng() - 0.5) * 0.42;
      const x2 = x + Math.cos(ang) * len;
      const y2 = y + Math.sin(ang) * len;
      const light = rng() > 0.46;

      cCtx.strokeStyle = light ? p.strandLight : p.strandDark;
      cCtx.globalAlpha = 0.18 + rng() * 0.24;
      cCtx.lineWidth = 1.0 + rng() * 1.4;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x2, y2);
      cCtx.stroke();

      const bv = light ? 185 : 70;
      bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.globalAlpha = 0.45;
      bCtx.lineWidth = 1.2 + rng() * 1.0;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x2, y2);
      bCtx.stroke();

      const rv = light
        ? Math.min(250, p.roughBase + 16)
        : Math.max(120, p.roughBase - 26);
      rCtx.strokeStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.globalAlpha = 0.35;
      rCtx.lineWidth = 1.2;
      rCtx.beginPath();
      rCtx.moveTo(x, y);
      rCtx.lineTo(x2, y2);
      rCtx.stroke();
    }
  }

  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  const set: FurTextureSet = { map, bumpMap, roughnessMap };
  _furTexCache.set(kind, set);
  return set;
}

/** Dispose cached procedural animal fur/feather textures cleanly on engine shutdown */
export function disposeAnimalTextures(): void {
  _furTexCache.forEach((set) => {
    set.map.dispose();
    set.bumpMap.dispose();
    set.roughnessMap.dispose();
  });
  _furTexCache.clear();
}

/** Sculpted FBM-displaced organic ellipsoid (no bare boxes!) */
function makeSculptedGeo(
  rx: number,
  ry: number,
  rz: number,
  wSeg: number,
  hSeg: number,
  seed: number,
  noiseAmp = 0.06,
  shaper?: (v: THREE.Vector3) => void
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, wSeg, hSeg);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    const n = fbmOrganic(v.x, v.y, v.z, seed) * noiseAmp;
    v.multiplyScalar(1 + n);
    if (shaper) shaper(v);
    pos.setXYZ(i, v.x * rx, v.y * ry, v.z * rz);
  }
  geo.computeVertexNormals();
  return geo;
}

/** LatheGeometry smooth organic tapered segment along +Y (or rotated) */
function makeLatheSegment(
  radii: Array<[number, number]>, // [radius, y]
  radialSegs = 10,
  flattenX = 1,
  flattenZ = 1
): THREE.BufferGeometry {
  const pts = radii.map(([r, y]) => new THREE.Vector2(Math.max(0.004, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  if (flattenX !== 1 || flattenZ !== 1) geo.scale(flattenX, 1, flattenZ);
  geo.computeVertexNormals();
  return geo;
}

/** Beveled ExtrudeGeometry helper centered along Z */
function makeBeveledShape(
  shapePts: Array<[number, number]>,
  depth: number,
  bevelSize = 0.015,
  bevelThickness = 0.015,
  bevelSegs = 2
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  shapePts.forEach(([x, y], i) => {
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  });
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize,
    bevelThickness,
    bevelSegments: bevelSegs,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Tapered organic curve tube (antlers, bushy tails, tusks, mane ridges) */
function makeTaperedTube(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegs = 10,
  radialSegs = 7,
  puffMid = 0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, center);
    const r = rStart * (1 - t) + rEnd * t + Math.sin(t * Math.PI) * puffMid;
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.set(pos.getX(idx), pos.getY(idx), pos.getZ(idx));
      v.sub(center).multiplyScalar(Math.max(0.004, r)).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function makeFurMat(kind: AnimalKind, tint = 0xffffff, bumpScale = 0.04, rough = 0.92): THREE.MeshStandardMaterial {
  const tex = getAnimalFurTextures(kind);
  return new THREE.MeshStandardMaterial({
    color: tint,
    roughness: rough,
    metalness: 0.0,
    ...(tex
      ? {
          map: tex.map,
          bumpMap: tex.bumpMap,
          bumpScale,
          roughnessMap: tex.roughnessMap,
        }
      : {}),
  });
}

/** Expressive dark obsidian eye with crisp white catchlight highlight */
function makeEyePair(
  parent: THREE.Group,
  xOff: number,
  y: number,
  z: number,
  radius: number,
  eyeMat: THREE.Material,
  glintMat: THREE.Material
): number {
  let parts = 0;
  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.18, 8, 6), eyeMat);
    socket.position.set(s * xOff, y, z);
    parent.add(socket);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.34, 6, 5), glintMat);
    glint.position.set(s * (xOff + radius * 0.38), y + radius * 0.34, z + radius * 0.85);
    parent.add(glint);
    parts += 2;
  }
  return parts;
}

/** Helper to count meshes and articulated joint pivots accurately */
function computeRigStats(root: THREE.Group, jointCount: number): AnimalRigStats {
  let parts = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) parts++;
  });
  return { parts, joints: jointCount };
}

/** Add wet-shadow helper */
function enableShadow(m: THREE.Mesh): THREE.Mesh {
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Build a complete stylized organic 3D animal rig with articulated joints and 256×256 fur PBR maps */
export function buildAnimalRig(kind: AnimalKind): AnimalRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const chestPivot = new THREE.Group();
  const neckPivot = new THREE.Group();
  const headPivot = new THREE.Group();
  const jawPivot = new THREE.Group();
  const earL = new THREE.Group();
  const earR = new THREE.Group();
  const tailPivot = new THREE.Group();
  const limbs: LimbRig[] = [];
  const wings: WingRig[] = [];

  root.add(bodyPivot);
  bodyPivot.add(chestPivot);
  chestPivot.add(neckPivot);
  neckPivot.add(headPivot);
  headPivot.add(jawPivot, earL, earR);
  bodyPivot.add(tailPivot);

  const wetNoseMat = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.25, metalness: 0.08 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.14, metalness: 0.15 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xfff8ec });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: 0x8d6357, roughness: 0.88 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x6b2828, roughness: 0.72 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x201c1a, roughness: 0.38, metalness: 0.25 });
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xeae1cf, roughness: 0.45 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x27201c, roughness: 0.42, metalness: 0.12 });

  const buildQuadrupedLeg = (opts: {
    x: number;
    y: number;
    z: number;
    isFront: boolean;
    side: -1 | 1;
    upperLen: number;
    lowerLen: number;
    upperRTop: number;
    upperRBot: number;
    lowerRTop: number;
    lowerRBot: number;
    upperMat: THREE.Material;
    lowerMat: THREE.Material;
    footKind: 'bear_paw' | 'wolf_paw' | 'hoof_deer' | 'hoof_horse' | 'hoof_boar';
    rotZ?: number;
  }): LimbRig => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(opts.x, opts.y, opts.z);
    hipPivot.rotation.z = opts.rotZ ?? 0;

    // Muscular shoulder/thigh cap
    const jointCap = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(opts.upperRTop * 1.12, opts.upperRTop * 1.02, opts.upperRTop * 1.24, 9, 7, 17 + opts.x * 5, 0.05),
        opts.upperMat
      )
    );
    jointCap.position.y = -opts.upperRTop * 0.25;
    hipPivot.add(jointCap);

    // Sculpted Lathe upper leg
    const upperGeo = makeLatheSegment(
      [
        [opts.upperRBot * 0.85, -opts.upperLen],
        [opts.upperRBot * 1.08, -opts.upperLen * 0.6],
        [opts.upperRTop * 1.05, -opts.upperLen * 0.18],
        [opts.upperRTop * 0.72, 0],
      ],
      9,
      0.92,
      1.12
    );
    const upperLeg = enableShadow(new THREE.Mesh(upperGeo, opts.upperMat));
    hipPivot.add(upperLeg);

    // Articulated knee pivot
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -opts.upperLen, 0);
    hipPivot.add(kneePivot);

    const kneeCap = enableShadow(
      new THREE.Mesh(new THREE.SphereGeometry(opts.lowerRTop * 1.08, 8, 6), opts.lowerMat)
    );
    kneePivot.add(kneeCap);

    const lowerGeo = makeLatheSegment(
      [
        [opts.lowerRBot, -opts.lowerLen],
        [opts.lowerRBot * 0.94, -opts.lowerLen * 0.55],
        [opts.lowerRTop * 1.02, -opts.lowerLen * 0.1],
        [opts.lowerRTop * 0.6, 0],
      ],
      9,
      0.94,
      1.04
    );
    const lowerLeg = enableShadow(new THREE.Mesh(lowerGeo, opts.lowerMat));
    kneePivot.add(lowerLeg);

    // Paw / Hoof + Beveled Claws
    const pawGroup = new THREE.Group();
    pawGroup.position.set(0, -opts.lowerLen, 0.02);
    kneePivot.add(pawGroup);

    if (opts.footKind === 'bear_paw' || opts.footKind === 'wolf_paw') {
      const isBear = opts.footKind === 'bear_paw';
      const pr = isBear ? opts.lowerRBot * 1.38 : opts.lowerRBot * 1.22;
      const pawPad = enableShadow(
        new THREE.Mesh(makeSculptedGeo(pr, pr * 0.45, pr * 1.35, 9, 6, 41, 0.05), opts.lowerMat)
      );
      pawPad.position.set(0, pr * 0.25, pr * 0.35);
      pawGroup.add(pawPad);

      const clawGeo = makeBeveledShape(
        isBear
          ? [
              [0, 0],
              [0.08, 0.025],
              [0.14, -0.02],
              [0.05, -0.032],
              [0, -0.025],
            ]
          : [
              [0, 0],
              [0.045, 0.014],
              [0.08, -0.015],
              [0.025, -0.02],
              [0, -0.015],
            ],
        isBear ? 0.024 : 0.014,
        0.005,
        0.005,
        1
      );
      clawGeo.rotateY(-Math.PI / 2);
      const count = isBear ? 4 : 3;
      for (let c = 0; c < count; c++) {
        const cx = ((c / (count - 1)) - 0.5) * pr * 1.28;
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(cx, pr * 0.14, pr * 1.35);
        pawGroup.add(claw);
      }
    } else {
      const isHorse = opts.footKind === 'hoof_horse';
      const isBoar = opts.footKind === 'hoof_boar';
      const hw = isHorse ? opts.lowerRBot * 1.18 : isBoar ? opts.lowerRBot * 1.12 : opts.lowerRBot * 1.02;
      const hh = isHorse ? 0.125 : isBoar ? 0.085 : 0.095;
      const hoofGeo = makeLatheSegment(
        [
          [hw * 1.08, 0],
          [hw * 1.02, hh * 0.45],
          [hw * 0.78, hh],
          [hw * 0.52, hh * 1.04],
        ],
        10,
        0.96,
        1.14
      );
      const hoof = enableShadow(new THREE.Mesh(hoofGeo, hoofMat));
      hoof.position.set(0, -0.02, 0.025);
      pawGroup.add(hoof);
    }

    const parent = opts.isFront ? chestPivot : bodyPivot;
    parent.add(hipPivot);

    return {
      hipPivot,
      kneePivot,
      pawGroup,
      isFront: opts.isFront,
      side: opts.side,
      baseHipX: opts.x,
      baseHipY: opts.y,
      baseHipZ: opts.z,
      baseHipRotZ: opts.rotZ ?? 0,
    };
  };

  let baseBodyY = 0.8;

  // =========================================================================
  // 1. BEAR — Massive hunched predator, wide chest, rounded ears, jaws/fangs
  // =========================================================================
  if (kind === 'bear') {
    const furMain = makeFurMat('bear', 0xffffff, 0.075, 0.94);
    const furDark = makeFurMat('bear', 0x7c6050, 0.08, 0.96);
    const muzzleFur = makeFurMat('bear', 0xbd9473, 0.04, 0.88);
    baseBodyY = 1.1;

    bodyPivot.position.set(0, baseBodyY, 0);
    // Broad hind pelvis / thick lower back
    const rearTorso = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(0.56, 0.52, 0.74, 14, 10, 11, 0.065, (v) => {
          if (v.y < 0) v.x *= 0.92;
          if (v.z < 0) v.y *= 1.05;
        }),
        furMain
      )
    );
    rearTorso.position.set(0, 0.02, -0.34);
    bodyPivot.add(rearTorso);

    // Massive chest + signature grizzly shoulder hump
    chestPivot.position.set(0, 0.08, 0.24);
    const chestMesh = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(0.62, 0.58, 0.68, 14, 10, 23, 0.07, (v) => {
          if (v.y > 0.2 && v.z > -0.25) v.y += 0.26; // powerful hump at withers
        }),
        furMain
      )
    );
    chestMesh.position.set(0, 0.06, 0.14);
    chestPivot.add(chestMesh);

    const humpTuft = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.46, 0.28, 0.44, 11, 8, 37, 0.085), furMain)
    );
    humpTuft.position.set(0, 0.5, 0.04);
    chestPivot.add(humpTuft);

    // Mid-spine bridge for seamless heavy bear barrel
    const barrelBridge = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.55, 0.48, 0.46, 12, 9, 29, 0.055), furMain)
    );
    barrelBridge.position.set(0, 0.02, -0.02);
    bodyPivot.add(barrelBridge);

    // Thick muscular neck (matched coat avoids dark collar seam)
    neckPivot.position.set(0, 0.2, 0.56);
    const neckMesh = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.39, -0.22],
            [0.45, 0.06],
            [0.41, 0.34],
            [0.27, 0.46],
          ],
          12,
          1.08,
          0.95
        ),
        furMain
      )
    );
    neckMesh.rotation.x = Math.PI * 0.42;
    neckMesh.position.set(0, 0.05, 0.1);
    neckPivot.add(neckMesh);

    // Sculpted broad bear head
    headPivot.position.set(0, 0.16, 0.36);
    const skull = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(0.34, 0.3, 0.38, 12, 9, 43, 0.055, (v) => {
          if (v.y > 0.2) v.x *= 1.08;
        }),
        furMain
      )
    );
    skull.position.set(0, 0.04, 0.12);
    headPivot.add(skull);

    // Cheek ruff flares blended into skull coat
    for (const s of [-1, 1]) {
      const cheek = enableShadow(new THREE.Mesh(makeSculptedGeo(0.18, 0.16, 0.21, 9, 7, 51 + s, 0.07), furMain));
      cheek.position.set(s * 0.25, -0.02, 0.05);
      headPivot.add(cheek);
    }

    // Elongated muzzle
    const upperMuzzle = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.14, 0],
            [0.18, 0.14],
            [0.15, 0.32],
            [0.09, 0.44],
          ],
          10,
          1.08,
          0.78
        ),
        muzzleFur
      )
    );
    upperMuzzle.rotation.x = Math.PI * 0.5;
    upperMuzzle.position.set(0, -0.02, 0.26);
    headPivot.add(upperMuzzle);

    // Glossy wet black bear nose
    const nose = new THREE.Mesh(makeSculptedGeo(0.085, 0.062, 0.065, 10, 8, 61, 0.04), wetNoseMat);
    nose.position.set(0, 0.02, 0.69);
    headPivot.add(nose);

    // Articulated lower jaw with tongue & beveled fangs!
    jawPivot.position.set(0, -0.09, 0.28);
    const lowerJaw = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.14, 0.065, 0.23, 9, 6, 71, 0.04), muzzleFur)
    );
    lowerJaw.position.set(0, -0.02, 0.18);
    jawPivot.add(lowerJaw);

    const tongue = new THREE.Mesh(makeSculptedGeo(0.085, 0.025, 0.16, 8, 5, 79, 0.03), mouthMat);
    tongue.position.set(0, 0.028, 0.17);
    jawPivot.add(tongue);

    const fangGeo = makeBeveledShape(
      [
        [-0.018, 0],
        [0.018, 0],
        [0, 0.075],
      ],
      0.02,
      0.004,
      0.004,
      1
    );
    for (const s of [-1, 1]) {
      const upFang = new THREE.Mesh(fangGeo, ivoryMat);
      upFang.rotation.x = Math.PI;
      upFang.position.set(s * 0.082, -0.055, 0.58);
      headPivot.add(upFang);
      const lowFang = new THREE.Mesh(fangGeo, ivoryMat);
      lowFang.position.set(s * 0.068, 0.02, 0.3);
      jawPivot.add(lowFang);
    }

    // Eyes with specular glint
    makeEyePair(headPivot, 0.175, 0.115, 0.38, 0.038, eyeMat, glintMat);

    // Rounded beveled bear ears
    const bearEarGeo = makeBeveledShape(
      [
        [-0.095, -0.02],
        [-0.11, 0.08],
        [-0.06, 0.14],
        [0.06, 0.14],
        [0.11, 0.08],
        [0.095, -0.02],
      ],
      0.045,
      0.018,
      0.018,
      2
    );
    earL.position.set(-0.22, 0.25, 0.02);
    earR.position.set(0.22, 0.25, 0.02);
    for (const [grp, s] of [
      [earL, -1],
      [earR, 1],
    ] as const) {
      const outer = enableShadow(new THREE.Mesh(bearEarGeo, furDark));
      outer.rotation.y = s * -0.35;
      grp.add(outer);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 5), innerEarMat);
      inner.scale.set(0.95, 0.85, 0.45);
      inner.position.set(0, 0.055, 0.032);
      grp.add(inner);
    }

    // Stubby rounded bear tail
    tailPivot.position.set(0, 0.08, -1.04);
    const tailMesh = enableShadow(new THREE.Mesh(makeSculptedGeo(0.12, 0.12, 0.14, 8, 6, 83, 0.08), furDark));
    tailMesh.position.set(0, -0.02, -0.08);
    tailPivot.add(tailMesh);

    // 4 heavy clawed articulated legs
    limbs.push(
      buildQuadrupedLeg({ x: -0.44, y: -0.14, z: 0.26, isFront: true, side: -1, upperLen: 0.56, lowerLen: 0.48, upperRTop: 0.23, upperRBot: 0.16, lowerRTop: 0.15, lowerRBot: 0.135, upperMat: furMain, lowerMat: furDark, footKind: 'bear_paw' }),
      buildQuadrupedLeg({ x: 0.44, y: -0.14, z: 0.26, isFront: true, side: 1, upperLen: 0.56, lowerLen: 0.48, upperRTop: 0.23, upperRBot: 0.16, lowerRTop: 0.15, lowerRBot: 0.135, upperMat: furMain, lowerMat: furDark, footKind: 'bear_paw' }),
      buildQuadrupedLeg({ x: -0.42, y: -0.1, z: -0.66, isFront: false, side: -1, upperLen: 0.55, lowerLen: 0.45, upperRTop: 0.26, upperRBot: 0.16, lowerRTop: 0.15, lowerRBot: 0.135, upperMat: furMain, lowerMat: furDark, footKind: 'bear_paw' }),
      buildQuadrupedLeg({ x: 0.42, y: -0.1, z: -0.66, isFront: false, side: 1, upperLen: 0.55, lowerLen: 0.45, upperRTop: 0.26, upperRBot: 0.16, lowerRTop: 0.15, lowerRBot: 0.135, upperMat: furMain, lowerMat: furDark, footKind: 'bear_paw' })
    );
  }

  // =========================================================================
  // 2. WOLF — Lean athletic canine, long legs, bushy curved tail, sharp ears
  // =========================================================================
  else if (kind === 'wolf') {
    const furMain = makeFurMat('wolf', 0xffffff, 0.06, 0.9);
    const furDark = makeFurMat('wolf', 0x62676b, 0.065, 0.92);
    const furBelly = makeFurMat('wolf', 0xe2e4e0, 0.045, 0.9);
    baseBodyY = 0.84;

    bodyPivot.position.set(0, baseBodyY, 0);
    // Lean tucked abdomen
    const waist = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(0.24, 0.24, 0.48, 12, 9, 101, 0.055, (v) => {
          if (v.y < 0) v.y += 0.14 * (1 - Math.abs(v.z));
        }),
        furMain
      )
    );
    waist.position.set(0, 0.02, -0.22);
    bodyPivot.add(waist);

    // Deep muscular chest + thick ruff mane
    chestPivot.position.set(0, 0.05, 0.18);
    const chest = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(0.29, 0.31, 0.38, 12, 9, 113, 0.06, (v) => {
          if (v.y < 0) v.y *= 1.12;
        }),
        furMain
      )
    );
    chest.position.set(0, 0.01, 0.12);
    chestPivot.add(chest);

    // Mid-rib bridge so torso & chest read as one athletic canine frame
    const ribBridge = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.255, 0.255, 0.34, 11, 8, 119, 0.045), furMain)
    );
    ribBridge.position.set(0, 0.03, 0.02);
    bodyPivot.add(ribBridge);

    const ruff = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.29, 0.26, 0.24, 11, 8, 127, 0.075), furMain)
    );
    ruff.position.set(0, 0.04, 0.28);
    chestPivot.add(ruff);

    // Sleek angled neck (blended coat avoids dark collar stripe)
    neckPivot.position.set(0, 0.15, 0.36);
    const neck = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.22, -0.14],
            [0.2, 0.08],
            [0.165, 0.29],
            [0.12, 0.4],
          ],
          11,
          0.96,
          1.05
        ),
        furMain
      )
    );
    neck.rotation.x = Math.PI * 0.32;
    neck.position.set(0, 0.06, 0.08);
    neckPivot.add(neck);

    // Sharp wedge head
    headPivot.position.set(0, 0.19, 0.26);
    const skull = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.18, 0.17, 0.24, 11, 8, 139, 0.045), furMain)
    );
    skull.position.set(0, 0.02, 0.08);
    headPivot.add(skull);

    // Long slender wolf muzzle
    const muzzle = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.09, 0],
            [0.095, 0.1],
            [0.072, 0.24],
            [0.044, 0.34],
          ],
          9,
          0.98,
          0.78
        ),
        furBelly
      )
    );
    muzzle.rotation.x = Math.PI * 0.5;
    muzzle.position.set(0, -0.015, 0.18);
    headPivot.add(muzzle);

    const nose = new THREE.Mesh(makeSculptedGeo(0.044, 0.036, 0.04, 8, 6, 149, 0.03), wetNoseMat);
    nose.position.set(0, 0.005, 0.52);
    headPivot.add(nose);

    jawPivot.position.set(0, -0.055, 0.19);
    const jaw = enableShadow(new THREE.Mesh(makeSculptedGeo(0.068, 0.034, 0.16, 8, 5, 151, 0.03), furBelly));
    jaw.position.set(0, -0.012, 0.14);
    jawPivot.add(jaw);

    const fangGeo = makeBeveledShape([[-0.01, 0], [0.01, 0], [0, 0.048]], 0.012, 0.003, 0.003, 1);
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(fangGeo, ivoryMat);
      f.rotation.x = Math.PI;
      f.position.set(s * 0.042, -0.04, 0.44);
      headPivot.add(f);
    }

    makeEyePair(headPivot, 0.095, 0.075, 0.22, 0.024, eyeMat, glintMat);

    // Tall pointed wolf ears
    const earGeo = makeBeveledShape(
      [
        [-0.065, -0.01],
        [-0.055, 0.09],
        [0, 0.19],
        [0.055, 0.09],
        [0.065, -0.01],
      ],
      0.028,
      0.01,
      0.01,
      2
    );
    earL.position.set(-0.115, 0.16, 0.01);
    earR.position.set(0.115, 0.16, 0.01);
    for (const [grp, s] of [
      [earL, -1],
      [earR, 1],
    ] as const) {
      const ear = enableShadow(new THREE.Mesh(earGeo, furDark));
      ear.rotation.z = s * -0.18;
      ear.rotation.y = s * -0.22;
      grp.add(ear);
    }

    // Bushy drooping curved tail (TubeGeometry along CatmullRomCurve3!)
    tailPivot.position.set(0, 0.06, -0.66);
    const tail = enableShadow(
      new THREE.Mesh(
        makeTaperedTube(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, -0.12, -0.24),
            new THREE.Vector3(0, -0.32, -0.44),
            new THREE.Vector3(0, -0.38, -0.58),
          ],
          0.07,
          0.028,
          10,
          7,
          0.065
        ),
        furDark
      )
    );
    tailPivot.add(tail);

    limbs.push(
      buildQuadrupedLeg({ x: -0.22, y: -0.08, z: 0.18, isFront: true, side: -1, upperLen: 0.42, lowerLen: 0.36, upperRTop: 0.105, upperRBot: 0.068, lowerRTop: 0.062, lowerRBot: 0.052, upperMat: furMain, lowerMat: furDark, footKind: 'wolf_paw' }),
      buildQuadrupedLeg({ x: 0.22, y: -0.08, z: 0.18, isFront: true, side: 1, upperLen: 0.42, lowerLen: 0.36, upperRTop: 0.105, upperRBot: 0.068, lowerRTop: 0.062, lowerRBot: 0.052, upperMat: furMain, lowerMat: furDark, footKind: 'wolf_paw' }),
      buildQuadrupedLeg({ x: -0.21, y: -0.06, z: -0.48, isFront: false, side: -1, upperLen: 0.43, lowerLen: 0.37, upperRTop: 0.12, upperRBot: 0.068, lowerRTop: 0.062, lowerRBot: 0.052, upperMat: furMain, lowerMat: furDark, footKind: 'wolf_paw' }),
      buildQuadrupedLeg({ x: 0.21, y: -0.06, z: -0.48, isFront: false, side: 1, upperLen: 0.43, lowerLen: 0.37, upperRTop: 0.12, upperRBot: 0.068, lowerRTop: 0.062, lowerRBot: 0.052, upperMat: furMain, lowerMat: furDark, footKind: 'wolf_paw' })
    );
  }

  // =========================================================================
  // 3. DEER — Graceful body, long neck, branching CatmullRom antlers, white tail
  // =========================================================================
  else if (kind === 'deer') {
    const furMain = makeFurMat('deer', 0xffffff, 0.045, 0.84);
    const furBelly = makeFurMat('deer', 0xf7ecd7, 0.035, 0.88);
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0xcab898, roughness: 0.68 });
    baseBodyY = 1.08;

    bodyPivot.position.set(0, baseBodyY, 0);
    const rearBody = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.28, 0.29, 0.56, 13, 10, 211, 0.045), furMain)
    );
    rearBody.position.set(0, 0.02, -0.25);
    bodyPivot.add(rearBody);

    // Pale rump patch ("зеркало")
    const rump = new THREE.Mesh(makeSculptedGeo(0.21, 0.19, 0.12, 10, 7, 217, 0.03), furBelly);
    rump.position.set(0, -0.02, -0.74);
    bodyPivot.add(rump);

    chestPivot.position.set(0, 0.05, 0.18);
    const chest = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.29, 0.33, 0.4, 13, 10, 223, 0.04), furMain)
    );
    chest.position.set(0, 0.02, 0.12);
    chestPivot.add(chest);

    // Smooth belly-flank blend between pelvis and chest
    const deerBridge = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.27, 0.285, 0.36, 11, 9, 225, 0.035), furMain)
    );
    deerBridge.position.set(0, 0.02, 0.0);
    bodyPivot.add(deerBridge);

    // Graceful tall arched neck
    neckPivot.position.set(0, 0.18, 0.36);
    const neck = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.2, -0.08],
            [0.165, 0.16],
            [0.125, 0.42],
            [0.095, 0.62],
          ],
          11,
          0.88,
          1.05
        ),
        furMain
      )
    );
    neck.rotation.x = 0.28;
    neck.position.set(0, 0.0, 0.04);
    neckPivot.add(neck);

    headPivot.position.set(0, 0.56, 0.21);
    const skull = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.145, 0.145, 0.22, 11, 8, 229, 0.03), furMain)
    );
    skull.position.set(0, 0.02, 0.08);
    headPivot.add(skull);

    const snout = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.085, 0],
            [0.072, 0.12],
            [0.048, 0.26],
            [0.032, 0.3],
          ],
          9,
          0.95,
          0.85
        ),
        furBelly
      )
    );
    snout.rotation.x = Math.PI * 0.54;
    snout.position.set(0, -0.02, 0.18);
    headPivot.add(snout);

    const nose = new THREE.Mesh(makeSculptedGeo(0.038, 0.03, 0.032, 8, 6, 233, 0.03), wetNoseMat);
    nose.position.set(0, -0.035, 0.48);
    headPivot.add(nose);

    jawPivot.position.set(0, -0.05, 0.18);
    const jaw = new THREE.Mesh(makeSculptedGeo(0.045, 0.025, 0.12, 7, 5, 239, 0.02), furBelly);
    jaw.position.set(0, -0.01, 0.12);
    jawPivot.add(jaw);

    makeEyePair(headPivot, 0.11, 0.07, 0.19, 0.026, eyeMat, glintMat);

    // Leaf-shaped deer ears
    const deerEarGeo = makeBeveledShape(
      [
        [-0.045, 0],
        [-0.068, 0.09],
        [-0.03, 0.22],
        [0.03, 0.22],
        [0.068, 0.09],
        [0.045, 0],
      ],
      0.022,
      0.008,
      0.008,
      2
    );
    earL.position.set(-0.11, 0.12, -0.02);
    earR.position.set(0.11, 0.12, -0.02);
    for (const [grp, s] of [
      [earL, -1],
      [earR, 1],
    ] as const) {
      const ear = enableShadow(new THREE.Mesh(deerEarGeo, furMain));
      ear.rotation.z = s * -0.52;
      ear.rotation.y = s * -0.25;
      grp.add(ear);
    }

    // Branching TubeGeometry Antlers along CatmullRomCurve3!
    for (const s of [-1, 1]) {
      const beam = enableShadow(
        new THREE.Mesh(
          makeTaperedTube(
            [
              new THREE.Vector3(s * 0.05, 0.14, 0.02),
              new THREE.Vector3(s * 0.18, 0.28, -0.02),
              new THREE.Vector3(s * 0.34, 0.44, 0.08),
              new THREE.Vector3(s * 0.39, 0.64, 0.22),
            ],
            0.028,
            0.01,
            10,
            6
          ),
          antlerMat
        )
      );
      headPivot.add(beam);

      const tine1 = new THREE.Mesh(
        makeTaperedTube(
          [
            new THREE.Vector3(s * 0.18, 0.28, -0.02),
            new THREE.Vector3(s * 0.22, 0.44, -0.08),
            new THREE.Vector3(s * 0.2, 0.56, -0.05),
          ],
          0.02,
          0.008,
          6,
          5
        ),
        antlerMat
      );
      headPivot.add(tine1);

      const tine2 = new THREE.Mesh(
        makeTaperedTube(
          [
            new THREE.Vector3(s * 0.31, 0.42, 0.07),
            new THREE.Vector3(s * 0.44, 0.52, 0.0),
            new THREE.Vector3(s * 0.5, 0.64, -0.02),
          ],
          0.018,
          0.008,
          6,
          5
        ),
        antlerMat
      );
      headPivot.add(tine2);
    }

    // White upright/drooping flag tail
    tailPivot.position.set(0, 0.1, -0.74);
    const tail = enableShadow(
      new THREE.Mesh(
        makeTaperedTube(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, -0.06, -0.11),
            new THREE.Vector3(0, -0.22, -0.14),
          ],
          0.06,
          0.022,
          7,
          6,
          0.02
        ),
        furBelly
      )
    );
    tailPivot.add(tail);

    limbs.push(
      buildQuadrupedLeg({ x: -0.19, y: -0.08, z: 0.2, isFront: true, side: -1, upperLen: 0.5, lowerLen: 0.49, upperRTop: 0.095, upperRBot: 0.048, lowerRTop: 0.045, lowerRBot: 0.036, upperMat: furMain, lowerMat: furMain, footKind: 'hoof_deer' }),
      buildQuadrupedLeg({ x: 0.19, y: -0.08, z: 0.2, isFront: true, side: 1, upperLen: 0.5, lowerLen: 0.49, upperRTop: 0.095, upperRBot: 0.048, lowerRTop: 0.045, lowerRBot: 0.036, upperMat: furMain, lowerMat: furMain, footKind: 'hoof_deer' }),
      buildQuadrupedLeg({ x: -0.18, y: -0.06, z: -0.5, isFront: false, side: -1, upperLen: 0.52, lowerLen: 0.5, upperRTop: 0.125, upperRBot: 0.052, lowerRTop: 0.046, lowerRBot: 0.036, upperMat: furMain, lowerMat: furMain, footKind: 'hoof_deer' }),
      buildQuadrupedLeg({ x: 0.18, y: -0.06, z: -0.5, isFront: false, side: 1, upperLen: 0.52, lowerLen: 0.5, upperRTop: 0.125, upperRBot: 0.052, lowerRTop: 0.046, lowerRBot: 0.036, upperMat: furMain, lowerMat: furMain, footKind: 'hoof_deer' })
    );
  }

  // =========================================================================
  // 4. BOAR — Stocky bristled barrel body, ridge mane, snout disc, curved tusks
  // =========================================================================
  else if (kind === 'boar') {
    const furMain = makeFurMat('boar', 0xffffff, 0.075, 0.94);
    const furDark = makeFurMat('boar', 0x5c473b, 0.085, 0.96);
    baseBodyY = 0.64;

    bodyPivot.position.set(0, baseBodyY, 0);
    const torso = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.36, 0.34, 0.52, 13, 9, 307, 0.065), furMain)
    );
    torso.position.set(0, 0.02, -0.18);
    bodyPivot.add(torso);

    chestPivot.position.set(0, 0.05, 0.18);
    const chest = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(0.41, 0.37, 0.36, 13, 9, 311, 0.068, (v) => {
          if (v.y > 0.25) v.y += 0.14;
        }),
        furMain
      )
    );
    chest.position.set(0, 0.02, 0.08);
    chestPivot.add(chest);

    // Coarse bristle dorsal crest (hugs hunched spine organically)
    const crestGeo = makeBeveledShape(
      [
        [-0.36, 0.0],
        [-0.22, 0.085],
        [-0.08, 0.11],
        [0.08, 0.12],
        [0.24, 0.105],
        [0.38, 0.02],
      ],
      0.075,
      0.022,
      0.018,
      2
    );
    crestGeo.rotateY(Math.PI / 2);
    const mane = enableShadow(new THREE.Mesh(crestGeo, furDark));
    mane.position.set(0, 0.26, -0.02);
    bodyPivot.add(mane);

    neckPivot.position.set(0, 0.06, 0.36);
    headPivot.position.set(0, 0.04, 0.12);
    const head = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.24, 0.24, 0.3, 11, 8, 317, 0.055), furMain)
    );
    head.position.set(0, 0.02, 0.06);
    headPivot.add(head);

    // Tapered boar snout + flat wet nose disc
    const snout = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.14, 0],
            [0.12, 0.14],
            [0.09, 0.28],
            [0.085, 0.31],
          ],
          10,
          1.0,
          0.9
        ),
        furDark
      )
    );
    snout.rotation.x = Math.PI * 0.56;
    snout.position.set(0, -0.04, 0.16);
    headPivot.add(snout);

    const noseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.086, 0.045, 10), wetNoseMat);
    noseDisc.rotation.x = Math.PI * 0.54;
    noseDisc.position.set(0, -0.075, 0.47);
    headPivot.add(noseDisc);

    jawPivot.position.set(0, -0.09, 0.16);
    const jaw = new THREE.Mesh(makeSculptedGeo(0.09, 0.04, 0.14, 8, 5, 331, 0.03), furDark);
    jaw.position.set(0, -0.015, 0.14);
    jawPivot.add(jaw);

    // Curved white ivory tusks!
    for (const s of [-1, 1]) {
      const tusk = enableShadow(
        new THREE.Mesh(
          makeTaperedTube(
            [
              new THREE.Vector3(s * 0.085, -0.09, 0.34),
              new THREE.Vector3(s * 0.165, -0.04, 0.4),
              new THREE.Vector3(s * 0.185, 0.09, 0.39),
            ],
            0.024,
            0.006,
            8,
            6
          ),
          ivoryMat
        )
      );
      headPivot.add(tusk);
    }

    makeEyePair(headPivot, 0.155, 0.09, 0.24, 0.024, eyeMat, glintMat);

    const boarEarGeo = makeBeveledShape(
      [
        [-0.06, 0],
        [-0.075, 0.08],
        [0, 0.15],
        [0.075, 0.08],
        [0.06, 0],
      ],
      0.028,
      0.01,
      0.01,
      2
    );
    earL.position.set(-0.17, 0.18, 0.02);
    earR.position.set(0.17, 0.18, 0.02);
    for (const [grp, s] of [
      [earL, -1],
      [earR, 1],
    ] as const) {
      const ear = enableShadow(new THREE.Mesh(boarEarGeo, furDark));
      ear.rotation.z = s * -0.45;
      grp.add(ear);
    }

    // Curled boar tail
    tailPivot.position.set(0, 0.08, -0.66);
    const tail = new THREE.Mesh(
      makeTaperedTube(
        [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.05, 0.06, -0.1),
          new THREE.Vector3(0, 0.12, -0.16),
          new THREE.Vector3(-0.04, 0.06, -0.19),
        ],
        0.026,
        0.01,
        9,
        6
      ),
      furDark
    );
    tailPivot.add(tail);

    limbs.push(
      buildQuadrupedLeg({ x: -0.26, y: -0.14, z: 0.12, isFront: true, side: -1, upperLen: 0.26, lowerLen: 0.22, upperRTop: 0.105, upperRBot: 0.068, lowerRTop: 0.062, lowerRBot: 0.052, upperMat: furMain, lowerMat: furDark, footKind: 'hoof_boar' }),
      buildQuadrupedLeg({ x: 0.26, y: -0.14, z: 0.12, isFront: true, side: 1, upperLen: 0.26, lowerLen: 0.22, upperRTop: 0.105, upperRBot: 0.068, lowerRTop: 0.062, lowerRBot: 0.052, upperMat: furMain, lowerMat: furDark, footKind: 'hoof_boar' }),
      buildQuadrupedLeg({ x: -0.25, y: -0.12, z: -0.42, isFront: false, side: -1, upperLen: 0.26, lowerLen: 0.22, upperRTop: 0.12, upperRBot: 0.068, lowerRTop: 0.062, lowerRBot: 0.052, upperMat: furMain, lowerMat: furDark, footKind: 'hoof_boar' }),
      buildQuadrupedLeg({ x: 0.25, y: -0.12, z: -0.42, isFront: false, side: 1, upperLen: 0.26, lowerLen: 0.22, upperRTop: 0.12, upperRBot: 0.068, lowerRTop: 0.062, lowerRBot: 0.052, upperMat: furMain, lowerMat: furDark, footKind: 'hoof_boar' })
    );
  }

  // =========================================================================
  // 5. CHICKEN — Round feathered body, red comb & wattle, beak, wings, fan tail
  // =========================================================================
  else if (kind === 'chicken') {
    const featherMat = makeFurMat('chicken', 0xffffff, 0.04, 0.85);
    const combMat = new THREE.MeshStandardMaterial({ color: 0xc82d26, roughness: 0.55 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xe3a02d, roughness: 0.45 });
    baseBodyY = 0.44;

    bodyPivot.position.set(0, baseBodyY, 0);
    const body = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(0.24, 0.22, 0.31, 13, 10, 401, 0.045, (v) => {
          if (v.z > 0.2) v.y += 0.12;
          if (v.z < -0.2) v.y += 0.18;
        }),
        featherMat
      )
    );
    bodyPivot.add(body);

    chestPivot.position.set(0, 0.04, 0.12);
    const breast = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.2, 0.18, 0.17, 10, 8, 409, 0.03), featherMat)
    );
    breast.position.set(0, -0.02, 0.08);
    chestPivot.add(breast);

    // Rounded tucked feathered wings (pointing backward along flanks!)
    const wingGeo = makeBeveledShape(
      [
        [0.06, 0.06],
        [-0.08, 0.1],
        [-0.28, 0.06],
        [-0.34, -0.02],
        [-0.22, -0.11],
        [-0.04, -0.1],
        [0.06, -0.03],
      ],
      0.048,
      0.022,
      0.02,
      3
    );
    wingGeo.rotateY(-Math.PI / 2);
    for (const s of [-1, 1] as const) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(s * 0.2, 0.03, 0.02);
      const wingMesh = enableShadow(new THREE.Mesh(wingGeo, featherMat));
      wingMesh.rotation.z = s * 0.14;
      wingMesh.rotation.y = s * -0.1;
      wingPivot.add(wingMesh);
      const wingCap = enableShadow(new THREE.Mesh(makeSculptedGeo(0.055, 0.095, 0.16, 8, 6, 412 + s, 0.04), featherMat));
      wingCap.position.set(s * 0.015, 0.0, -0.08);
      wingPivot.add(wingCap);
      chestPivot.add(wingPivot);
      wings.push({ wingPivot, side: s });
    }

    // Neck + Head
    neckPivot.position.set(0, 0.15, 0.16);
    const neck = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.12, -0.04],
            [0.105, 0.08],
            [0.085, 0.2],
          ],
          9
        ),
        featherMat
      )
    );
    neckPivot.add(neck);

    headPivot.position.set(0, 0.22, 0.04);
    const head = enableShadow(new THREE.Mesh(makeSculptedGeo(0.115, 0.115, 0.125, 11, 8, 419, 0.025), featherMat));
    headPivot.add(head);

    // Beveled scalloped red comb
    const combGeo = makeBeveledShape(
      [
        [-0.08, 0],
        [-0.09, 0.08],
        [-0.03, 0.13],
        [0.02, 0.1],
        [0.06, 0.12],
        [0.095, 0.05],
        [0.07, 0],
      ],
      0.028,
      0.008,
      0.008,
      2
    );
    combGeo.rotateY(Math.PI / 2);
    const comb = new THREE.Mesh(combGeo, combMat);
    comb.position.set(0, 0.095, 0.01);
    headPivot.add(comb);

    // Red wattle under chin
    const wattle = new THREE.Mesh(makeSculptedGeo(0.032, 0.052, 0.032, 7, 5, 421, 0.04), combMat);
    wattle.position.set(0, -0.075, 0.1);
    headPivot.add(wattle);

    // Upper beak & hinged lower beak (jawPivot)
    const upperBeakGeo = makeBeveledShape([[0, 0.035], [0.11, 0], [0, -0.01]], 0.045, 0.008, 0.008, 1);
    upperBeakGeo.rotateY(-Math.PI / 2);
    const upperBeak = new THREE.Mesh(upperBeakGeo, beakMat);
    upperBeak.position.set(0, -0.005, 0.1);
    headPivot.add(upperBeak);

    jawPivot.position.set(0, -0.025, 0.09);
    const lowerBeakGeo = makeBeveledShape([[0, 0.012], [0.08, 0], [0, -0.015]], 0.038, 0.006, 0.006, 1);
    lowerBeakGeo.rotateY(-Math.PI / 2);
    jawPivot.add(new THREE.Mesh(lowerBeakGeo, beakMat));

    makeEyePair(headPivot, 0.085, 0.035, 0.075, 0.02, eyeMat, glintMat);

    // Layered rounded feathered fan tail
    tailPivot.position.set(0, 0.1, -0.25);
    const tailCenter = enableShadow(
      new THREE.Mesh(
        makeTaperedTube(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0.12, -0.14),
            new THREE.Vector3(0, 0.24, -0.2),
          ],
          0.08,
          0.032,
          7,
          6,
          0.035
        ),
        featherMat
      )
    );
    tailPivot.add(tailCenter);
    for (const s of [-1, 1]) {
      const sidePlume = enableShadow(
        new THREE.Mesh(
          makeTaperedTube(
            [
              new THREE.Vector3(s * 0.04, -0.01, -0.02),
              new THREE.Vector3(s * 0.075, 0.08, -0.16),
              new THREE.Vector3(s * 0.065, 0.18, -0.24),
            ],
            0.055,
            0.02,
            6,
            6,
            0.025
          ),
          featherMat
        )
      );
      tailPivot.add(sidePlume);
    }

    // 2 articulated chicken legs with toes
    for (const s of [-1, 1] as const) {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(s * 0.09, -0.14, 0.01);
      const thigh = enableShadow(new THREE.Mesh(makeLatheSegment([[0.038, -0.11], [0.068, -0.02], [0.04, 0]], 7), featherMat));
      hipPivot.add(thigh);
      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.11, 0);
      hipPivot.add(kneePivot);
      const shin = enableShadow(new THREE.Mesh(makeLatheSegment([[0.018, -0.18], [0.022, 0]], 7), beakMat));
      kneePivot.add(shin);
      const pawGroup = new THREE.Group();
      pawGroup.position.set(0, -0.18, 0.01);
      for (const ang of [-0.45, 0, 0.45]) {
        const toe = new THREE.Mesh(makeBeveledShape([[0, 0.012], [0.09, 0.004], [0, -0.012]], 0.016, 0.004, 0.004, 1), beakMat);
        toe.rotation.y = -Math.PI / 2 + ang;
        pawGroup.add(toe);
      }
      kneePivot.add(pawGroup);
      bodyPivot.add(hipPivot);
      limbs.push({
        hipPivot,
        kneePivot,
        pawGroup,
        isFront: false,
        side: s,
        baseHipX: s * 0.09,
        baseHipY: -0.14,
        baseHipZ: 0.01,
        baseHipRotZ: 0,
      });
    }
  }

  // =========================================================================
  // 6. HORSE — Smooth croup, arched neck with flowing mane, lush tail, hooves
  // =========================================================================
  else {
    const furMain = makeFurMat('horse', 0xffffff, 0.032, 0.68);
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x24160e, roughness: 0.88 });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: 0x2d221c, roughness: 0.72 });
    baseBodyY = 1.38;

    bodyPivot.position.set(0, baseBodyY, 0);
    // Smooth muscular croup & barrel torso
    const croup = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.4, 0.39, 0.68, 15, 11, 503, 0.032), furMain)
    );
    croup.position.set(0, 0.04, -0.35);
    bodyPivot.add(croup);

    chestPivot.position.set(0, 0.04, 0.25);
    const chest = enableShadow(
      new THREE.Mesh(
        makeSculptedGeo(0.4, 0.42, 0.48, 15, 11, 509, 0.03, (v) => {
          if (v.y > 0.2 && v.z > -0.1) v.y += 0.14; // pronounced horse withers
        }),
        furMain
      )
    );
    chest.position.set(0, 0.02, 0.16);
    chestPivot.add(chest);

    // Smooth barrel bridge between croup & chest
    const horseBridge = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.385, 0.375, 0.44, 13, 10, 513, 0.026), furMain)
    );
    horseBridge.position.set(0, 0.02, -0.04);
    bodyPivot.add(horseBridge);

    // Classic leather saddle blanket & contoured seat hugging the barrel
    const saddlePadGeo = makeSculptedGeo(0.425, 0.22, 0.34, 12, 8, 517, 0.02, (v) => {
      if (v.y < 0) v.y *= 0.6;
    });
    const saddlePad = enableShadow(
      new THREE.Mesh(saddlePadGeo, new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.48 }))
    );
    saddlePad.position.set(0, 0.25, -0.04);
    bodyPivot.add(saddlePad);
    const saddleCantle = enableShadow(
      new THREE.Mesh(makeSculptedGeo(0.28, 0.085, 0.12, 9, 6, 519, 0.02), new THREE.MeshStandardMaterial({ color: 0x2c1a0f, roughness: 0.4 }))
    );
    saddleCantle.position.set(0, 0.42, -0.2);
    bodyPivot.add(saddleCantle);

    // Long arched horse neck + flowing curved mane
    neckPivot.position.set(0, 0.22, 0.48);
    const neck = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.28, -0.12],
            [0.25, 0.18],
            [0.19, 0.52],
            [0.145, 0.78],
          ],
          12,
          0.78,
          1.12
        ),
        furMain
      )
    );
    neck.rotation.x = 0.44;
    neck.position.set(0, -0.02, 0.06);
    neckPivot.add(neck);

    const maneGeo = makeBeveledShape(
      [
        [0, 0.0],
        [0.14, 0.18],
        [0.18, 0.42],
        [0.14, 0.68],
        [0.06, 0.84],
        [-0.08, 0.76],
        [-0.06, 0.38],
        [-0.08, 0.08],
      ],
      0.085,
      0.02,
      0.018,
      2
    );
    maneGeo.rotateY(Math.PI / 2);
    const mane = enableShadow(new THREE.Mesh(maneGeo, maneMat));
    mane.rotation.x = 0.42;
    mane.position.set(0, 0.06, -0.14);
    neckPivot.add(mane);

    headPivot.position.set(0, 0.66, 0.35);
    const skull = enableShadow(new THREE.Mesh(makeSculptedGeo(0.16, 0.175, 0.24, 12, 9, 521, 0.03), furMain));
    skull.position.set(0, 0.04, 0.08);
    headPivot.add(skull);

    const horseMuzzle = enableShadow(
      new THREE.Mesh(
        makeLatheSegment(
          [
            [0.14, 0],
            [0.125, 0.18],
            [0.105, 0.38],
            [0.088, 0.46],
          ],
          11,
          0.92,
          0.92
        ),
        furMain
      )
    );
    horseMuzzle.rotation.x = Math.PI * 0.62;
    horseMuzzle.position.set(0, 0.0, 0.12);
    headPivot.add(horseMuzzle);

    const nose = new THREE.Mesh(makeSculptedGeo(0.095, 0.078, 0.075, 10, 8, 523, 0.03), wetNoseMat);
    nose.position.set(0, -0.155, 0.56);
    headPivot.add(nose);

    jawPivot.position.set(0, -0.08, 0.14);
    const jaw = new THREE.Mesh(makeSculptedGeo(0.085, 0.048, 0.2, 8, 6, 541, 0.02), furMain);
    jaw.position.set(0, -0.035, 0.19);
    jawPivot.add(jaw);

    makeEyePair(headPivot, 0.135, 0.1, 0.2, 0.03, eyeMat, glintMat);

    const horseEarGeo = makeBeveledShape(
      [
        [-0.04, 0],
        [-0.048, 0.1],
        [0, 0.2],
        [0.048, 0.1],
        [0.04, 0],
      ],
      0.026,
      0.008,
      0.008,
      2
    );
    earL.position.set(-0.1, 0.18, -0.02);
    earR.position.set(0.1, 0.18, -0.02);
    for (const [grp, s] of [
      [earL, -1],
      [earR, 1],
    ] as const) {
      const ear = enableShadow(new THREE.Mesh(horseEarGeo, furMain));
      ear.rotation.z = s * -0.16;
      grp.add(ear);
    }

    // Lush flowing horse tail (TubeGeometry along CatmullRomCurve3!)
    tailPivot.position.set(0, 0.12, -0.96);
    const tail = enableShadow(
      new THREE.Mesh(
        makeTaperedTube(
          [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, -0.16, -0.22),
            new THREE.Vector3(0, -0.58, -0.32),
            new THREE.Vector3(0, -0.98, -0.26),
          ],
          0.085,
          0.035,
          12,
          8,
          0.075
        ),
        maneMat
      )
    );
    tailPivot.add(tail);

    limbs.push(
      buildQuadrupedLeg({ x: -0.25, y: -0.1, z: 0.28, isFront: true, side: -1, upperLen: 0.62, lowerLen: 0.62, upperRTop: 0.135, upperRBot: 0.068, lowerRTop: 0.064, lowerRBot: 0.056, upperMat: furMain, lowerMat: muzzleMat, footKind: 'hoof_horse' }),
      buildQuadrupedLeg({ x: 0.25, y: -0.1, z: 0.28, isFront: true, side: 1, upperLen: 0.62, lowerLen: 0.62, upperRTop: 0.135, upperRBot: 0.068, lowerRTop: 0.064, lowerRBot: 0.056, upperMat: furMain, lowerMat: muzzleMat, footKind: 'hoof_horse' }),
      buildQuadrupedLeg({ x: -0.26, y: -0.06, z: -0.68, isFront: false, side: -1, upperLen: 0.66, lowerLen: 0.62, upperRTop: 0.165, upperRBot: 0.072, lowerRTop: 0.066, lowerRBot: 0.056, upperMat: furMain, lowerMat: muzzleMat, footKind: 'hoof_horse' }),
      buildQuadrupedLeg({ x: 0.26, y: -0.06, z: -0.68, isFront: false, side: 1, upperLen: 0.66, lowerLen: 0.62, upperRTop: 0.165, upperRBot: 0.072, lowerRTop: 0.066, lowerRBot: 0.056, upperMat: furMain, lowerMat: muzzleMat, footKind: 'hoof_horse' })
    );
  }

  // Exact articulated joint count:
  // root + bodyPivot + chestPivot + neckPivot + headPivot + jawPivot + earL + earR + tailPivot = 9
  // + 2 joints per limb (hipPivot + kneePivot) + 1 per chicken wing
  const jointCount = 9 + limbs.length * 2 + wings.length;
  const stats = computeRigStats(root, jointCount);

  return {
    kind,
    root,
    bodyPivot,
    chestPivot,
    neckPivot,
    headPivot,
    jawPivot,
    earL,
    earR,
    tailPivot,
    limbs,
    wings,
    baseBodyY,
    baseChestScale: new THREE.Vector3(1, 1, 1),
    stats,
  };
}

/**
 * Live procedural skeletal animation controller for all 6 rigged animals:
 * - Idle: breathing chest, head turns, ear twitches, tail swish
 * - Walk/Trot/Run: diagonal gait with real knee joint bend & gentle body roll
 * - Warn: bear genuinely rears up onto hind legs opening jaws; wolf crouches snarling
 * - Attack: bear front-paw swipe arc; wolf/boar jaw lunge; chicken peck
 * - Death: smooth fall onto side with relaxed limbs
 */
export function animateAnimalRig(
  rig: AnimalRig,
  state: AnimalAnimState,
  speed: number,
  phase: number,
  timeSec: number,
  attackAnim: number,
  deathAnim: number
): void {
  const breath = Math.sin(timeSec * (state === 'chase' || state === 'warn' ? 5.2 : 2.1));
  const idSeed = rig.root.id * 1.37;

  // 1. Death smooth tip-over onto side
  if (state === 'dead') {
    const t = Math.min(1, Math.max(0, deathAnim));
    const ease = t * t * (3 - 2 * t);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(0, Math.PI * 0.49, ease);
    rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, ease);
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.baseBodyY, rig.baseBodyY * 0.42, ease);
    rig.headPivot.rotation.x = 0.28 * ease;
    rig.jawPivot.rotation.x = 0.16 * ease;
    rig.chestPivot.scale.set(1, 1, 1);
    for (const limb of rig.limbs) {
      limb.hipPivot.rotation.x = THREE.MathUtils.lerp(limb.hipPivot.rotation.x, limb.isFront ? 0.3 : -0.25, 0.2);
      limb.kneePivot.rotation.x = THREE.MathUtils.lerp(limb.kneePivot.rotation.x, 0.4, 0.2);
    }
    return;
  }

  // Smooth reset from any prior death state
  rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, 0.2);

  // Subtle breathing chest expansion
  const breathAmp = state === 'warn' ? 0.055 : 0.025;
  rig.chestPivot.scale.set(1 + breath * breathAmp, 1 + breath * breathAmp * 0.8, 1);

  // Ear twitch & calm tail wag
  const earPulse = Math.pow(Math.max(0, Math.sin(timeSec * 2.3 + idSeed)), 10) * 0.22;
  rig.earL.rotation.x = earPulse;
  rig.earR.rotation.x = -earPulse * 0.7;
  rig.tailPivot.rotation.y = Math.sin(timeSec * (state === 'chase' ? 9.5 : 3.2) + idSeed) * (state === 'chase' ? 0.42 : 0.22);

  // 2. Aggro Warning — Bear rears onto hind legs with roaring jaw; Wolf snarls low!
  if (state === 'warn') {
    if (rig.kind === 'bear') {
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, -0.98 + Math.sin(timeSec * 10) * 0.04, 0.14);
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, rig.baseBodyY + 0.52, 0.14);
      rig.chestPivot.rotation.y = Math.sin(timeSec * 8.5) * 0.08;
      rig.neckPivot.rotation.x = THREE.MathUtils.lerp(rig.neckPivot.rotation.x, 0.35, 0.16);
      rig.headPivot.rotation.x = THREE.MathUtils.lerp(rig.headPivot.rotation.x, 0.42 + Math.sin(timeSec * 14) * 0.05, 0.18);
      rig.jawPivot.rotation.x = 0.54 + Math.sin(timeSec * 18) * 0.08; // Wide roaring mouth!
      for (const limb of rig.limbs) {
        if (limb.isFront) {
          // Front paws raised outward & curved menacingly
          limb.hipPivot.rotation.x = THREE.MathUtils.lerp(limb.hipPivot.rotation.x, 0.35 + Math.sin(timeSec * 11 + limb.side) * 0.18, 0.16);
          limb.hipPivot.rotation.z = THREE.MathUtils.lerp(limb.hipPivot.rotation.z, limb.side * 0.28, 0.16);
          limb.kneePivot.rotation.x = THREE.MathUtils.lerp(limb.kneePivot.rotation.x, 0.72, 0.16);
        } else {
          // Hind legs planted firmly under upright body
          limb.hipPivot.rotation.x = THREE.MathUtils.lerp(limb.hipPivot.rotation.x, 0.92, 0.16);
          limb.kneePivot.rotation.x = THREE.MathUtils.lerp(limb.kneePivot.rotation.x, 0.16, 0.16);
        }
      }
      return;
    } else {
      // Wolf low growling crouch
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0.12, 0.16);
      rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, rig.baseBodyY - 0.14, 0.16);
      rig.neckPivot.rotation.x = THREE.MathUtils.lerp(rig.neckPivot.rotation.x, 0.22, 0.18);
      rig.headPivot.rotation.x = THREE.MathUtils.lerp(rig.headPivot.rotation.x, -0.18, 0.18);
      rig.jawPivot.rotation.x = 0.38 + Math.sin(timeSec * 20) * 0.06;
      rig.earL.rotation.x = -0.45;
      rig.earR.rotation.x = -0.45;
      rig.tailPivot.rotation.x = -0.18;
      for (const limb of rig.limbs) {
        limb.hipPivot.rotation.x = THREE.MathUtils.lerp(limb.hipPivot.rotation.x, limb.isFront ? -0.35 : 0.35, 0.16);
        limb.kneePivot.rotation.x = THREE.MathUtils.lerp(limb.kneePivot.rotation.x, 0.55, 0.16);
      }
      return;
    }
  }

  // Smoothly recover body posture from warn
  rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, 0.16);
  rig.chestPivot.rotation.y = THREE.MathUtils.lerp(rig.chestPivot.rotation.y, 0, 0.16);
  rig.tailPivot.rotation.x = THREE.MathUtils.lerp(rig.tailPivot.rotation.x, 0, 0.16);

  // 3. Diagonal Gait (Walk / Trot / Run) vs Idle
  const moving = speed > 0.15;
  const runFactor = Math.min(1, speed / 5.5);

  if (moving) {
    const strideAmp = rig.kind === 'chicken' ? 0.55 : 0.35 + runFactor * 0.42;
    const bounce = Math.abs(Math.sin(phase)) * (rig.kind === 'chicken' ? 0.035 : 0.045 + runFactor * 0.055);
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, rig.baseBodyY + bounce, 0.25);
    rig.bodyPivot.rotation.z = Math.sin(phase) * (0.02 + runFactor * 0.035);
    rig.neckPivot.rotation.x = Math.sin(phase * 2) * (0.04 + runFactor * 0.06);
    rig.headPivot.rotation.y = Math.sin(phase * 0.5) * 0.06;
    rig.jawPivot.rotation.x = state === 'chase' ? 0.28 + Math.sin(timeSec * 14) * 0.05 : 0;

    for (const limb of rig.limbs) {
      // Diagonal trot antiphase: (FL + BR) vs (FR + BL)
      const diagOffset = limb.isFront === (limb.side === -1) ? 0 : Math.PI;
      const p = phase + diagOffset;
      const swing = Math.sin(p) * strideAmp;
      // Knee bends naturally on leg lift (when sin(p + pi/2) > 0)
      const lift = Math.max(0, Math.cos(p));
      const kneeBend = lift * (0.38 + runFactor * 0.45);
      limb.hipPivot.rotation.x = swing;
      limb.hipPivot.rotation.z = limb.baseHipRotZ;
      limb.kneePivot.rotation.x = limb.isFront ? kneeBend : -kneeBend * 0.72;
    }

    // Chicken wing flap while fleeing/running
    for (const w of rig.wings) {
      w.wingPivot.rotation.z = w.side * (0.08 + (state === 'flee' ? Math.abs(Math.sin(timeSec * 24)) * 0.75 : 0.05));
    }
  } else {
    // Calm idle posture
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, rig.baseBodyY, 0.14);
    rig.bodyPivot.rotation.z = THREE.MathUtils.lerp(rig.bodyPivot.rotation.z, 0, 0.14);
    rig.neckPivot.rotation.x = THREE.MathUtils.lerp(
      rig.neckPivot.rotation.x,
      Math.sin(timeSec * 0.9 + idSeed) * 0.06,
      0.1
    );
    rig.headPivot.rotation.y = Math.sin(timeSec * 0.7 + idSeed * 2) * 0.24;
    rig.headPivot.rotation.x = Math.sin(timeSec * 1.1 + idSeed) * 0.06;
    rig.jawPivot.rotation.x = THREE.MathUtils.lerp(rig.jawPivot.rotation.x, 0, 0.16);
    for (const limb of rig.limbs) {
      limb.hipPivot.rotation.x = THREE.MathUtils.lerp(limb.hipPivot.rotation.x, 0, 0.15);
      limb.hipPivot.rotation.z = THREE.MathUtils.lerp(limb.hipPivot.rotation.z, limb.baseHipRotZ, 0.15);
      limb.kneePivot.rotation.x = THREE.MathUtils.lerp(limb.kneePivot.rotation.x, 0, 0.15);
    }
    for (const w of rig.wings) {
      w.wingPivot.rotation.z = THREE.MathUtils.lerp(w.wingPivot.rotation.z, 0, 0.15);
    }
  }

  // 4. Attack Strike Overlay (Bear front-paw swipe arc / Wolf & Boar bite lunge)
  if (attackAnim > 0.01) {
    const a = Math.sin(attackAnim * Math.PI);
    if (rig.kind === 'bear') {
      rig.chestPivot.rotation.y += a * 0.36;
      const rightFront = rig.limbs.find((l) => l.isFront && l.side === 1);
      if (rightFront) {
        rightFront.hipPivot.rotation.x = -1.25 * a;
        rightFront.hipPivot.rotation.z = 0.22 * a;
        rightFront.kneePivot.rotation.x = 0.48 * a;
      }
      rig.jawPivot.rotation.x = Math.max(rig.jawPivot.rotation.x, 0.5 * a);
      rig.headPivot.rotation.x += 0.18 * a;
    } else if (rig.kind === 'wolf' || rig.kind === 'boar') {
      rig.neckPivot.rotation.x += 0.38 * a;
      rig.headPivot.rotation.x -= 0.12 * a;
      rig.jawPivot.rotation.x = Math.max(rig.jawPivot.rotation.x, 0.48 * Math.sin(attackAnim * Math.PI * 0.8));
      rig.bodyPivot.position.y += 0.08 * a;
    } else {
      rig.neckPivot.rotation.x += 0.45 * a;
    }
  }
}
