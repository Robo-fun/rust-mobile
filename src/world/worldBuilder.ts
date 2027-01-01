import * as THREE from 'three';
import { extractInstancedParts } from '../engine/assetLoader';
import { ResourceNodeRecord } from '../types/game';
import { createRng, fbm2D } from './noise';
import {
  getBiomeAt,
  getRiverMask,
  getRoadMask,
  getTerrainHeight,
  getTerrainSlope,
  MonumentSite,
  RING_ROAD_RADIUS,
  WATER_LEVEL,
  WORLD_SIZE,
} from './terrainMath';
import { ProceduralTexturePack } from './textures';

export interface InstancedResourceSet {
  kind: ResourceNodeRecord['kind'];
  records: ResourceNodeRecord[];
  meshes: THREE.InstancedMesh[];
  updateRecordMatrix: (index: number, scaleMult?: number, fallAngle?: number, fallAxis?: THREE.Vector3) => void;
}

export interface WorldBuildResult {
  terrainMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  oceanMaterial: THREE.ShaderMaterial;
  skyGroup: THREE.Group;
  skyDome: THREE.Mesh;
  skyMaterial: THREE.ShaderMaterial;
  sunDisc: THREE.Mesh;
  moonDisc: THREE.Mesh;
  stars: THREE.Points;
  clouds: THREE.Group;
  rainPoints: THREE.Points;
  grassUniforms: { uTime: { value: number } };
  resourceSets: Map<ResourceNodeRecord['kind'], InstancedResourceSet>;
  allNodes: ResourceNodeRecord[];
  nodeLookup: Map<string, { set: InstancedResourceSet; index: number }>;
  decorGroup: THREE.Group;
  dispose: () => void;
}

interface PartSpec {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  lx?: number;
  ly: number;
  lz?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  order?: THREE.EulerOrder;
  castShadow?: boolean;
  skipTint?: boolean;
}

const _dummy = new THREE.Object3D();
const _partMat4 = new THREE.Matrix4();
const _baseMat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

/** Displace vertices organically using deterministic trigonometric noise for natural rocks & boulders */
function displaceRockGeometry(geo: THREE.BufferGeometry, seedOffset: number, amount = 0.22): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 2.7 + seedOffset) * 0.45 +
      Math.cos(y * 3.1 - seedOffset * 0.7) * 0.35 +
      Math.sin(z * 2.4 + x * 1.9) * 0.3;
    const f = 1 + n * amount;
    // Slightly flatten bottom so rocks sit firmly in ground
    const yFlat = y < -0.25 ? y * 0.62 : y * (0.9 + n * amount * 0.7);
    pos.setXYZ(i, x * f, yFlat, z * f);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Tapered & slightly crooked trunk cylinder geometry */
function makeCrookedTrunk(rTop: number, rBot: number, height: number, radialSegs = 7, bend = 0.14): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + height / 2) / height;
    const flare = t < 0.16 ? 1 + (0.16 - t) * 2.8 : 1;
    const xShift = Math.sin(t * Math.PI) * bend;
    const zShift = Math.sin(t * Math.PI * 1.4) * bend * 0.4;
    pos.setXYZ(i, pos.getX(i) * flare + xShift, y, pos.getZ(i) * flare + zShift);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Crisp faceted low-poly pine foliage tier with subtle organic rotation/droop */
function makeRaggedCanopy(radius: number, height: number, seedOff: number, radialSegs = 7): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const ang = Math.atan2(z, x);
      const lobe = 0.9 + 0.16 * Math.sin(ang * 3 + seedOff) + 0.08 * Math.cos(ang * 5 - seedOff * 1.1);
      const droop = -0.14 * Math.sin(ang * 2 + seedOff);
      pos.setXYZ(i, x * lobe, y + droop, z * lobe);
    } else if (y > 0) {
      pos.setXYZ(i, Math.sin(seedOff) * 0.06, y, Math.cos(seedOff) * 0.06);
    }
  }
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Sharp low-poly faceted crystal/ore chunk for protruding mineral veins */
function makeCrystalGeo(radius: number, height: number, seedOff: number, sides = 6): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius * 0.24, radius, height, sides, 1);
  geo.translate(0, height * 0.42, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > height * 0.7) {
      pos.setXYZ(i, x * 0.35 + Math.sin(seedOff) * radius * 0.15, y * (1.05 + 0.12 * Math.cos(seedOff)), z * 0.35);
    } else {
      const f = 0.88 + 0.2 * Math.sin(x * 7 + z * 5 + seedOff);
      pos.setXYZ(i, x * f, y, z * f);
    }
  }
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Low-poly faceted ore boulder with crisp flat planes */
function makeLowPolyBoulder(radius: number, seedOffset: number, amount = 0.22, detail = 1): THREE.BufferGeometry {
  const base = new THREE.DodecahedronGeometry(radius, detail);
  const pos = base.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 2.1 + seedOffset) * Math.cos(z * 1.9 - seedOffset * 0.5) * 0.55 +
      Math.sin(y * 2.5 + x * 1.4 - seedOffset) * 0.45;
    const f = 1 + n * amount;
    const yFlat = y < -radius * 0.28 ? y * 0.54 : y * (0.9 + n * amount * 0.35);
    pos.setXYZ(i, x * f, yFlat, z * f);
  }
  const flat = base.index ? base.toNonIndexed() : base;
  if (flat !== base) base.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Tapered curved tube along a CatmullRomCurve3 with optional integral seamless hemisphere dome cap */
function makeCurvedTaperedTube(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegs = 16,
  radialSegs = 12,
  flareStart = 1.0,
  ribCount = 0,
  ribDepth = 0,
  withEndDome = false
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    const center = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    let rad = rStart + (rEnd - rStart) * u;
    if (flareStart > 1.0 && u < 0.22) {
      const ft = 1 - u / 0.22;
      rad *= 1 + (flareStart - 1) * ft * ft;
    }
    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const rib = ribCount > 0 ? 1 + Math.cos(theta * ribCount) * ribDepth : 1;
      const r = rad * rib;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      positions.push(
        center.x + r * (cosT * N.x + sinT * B.x),
        center.y + r * (cosT * N.y + sinT * B.y),
        center.z + r * (cosT * N.z + sinT * B.z)
      );
      uvs.push(v, u);
    }
  }

  let ringCount = tubularSegs;
  if (withEndDome) {
    const endCenter = curve.getPointAt(1);
    const T = frames.tangents[tubularSegs];
    const N = frames.normals[tubularSegs];
    const B = frames.binormals[tubularSegs];
    const domeRings = 6;
    for (let k = 1; k <= domeRings; k++) {
      const phi = (k / domeRings) * (Math.PI * 0.5);
      const cosPhi = Math.max(0.01, Math.cos(phi));
      const sinPhi = Math.sin(phi);
      const rad = rEnd * cosPhi;
      const ribFade = Math.max(0, cosPhi);
      const cx = endCenter.x + T.x * rEnd * 1.05 * sinPhi;
      const cy = endCenter.y + T.y * rEnd * 1.05 * sinPhi;
      const cz = endCenter.z + T.z * rEnd * 1.05 * sinPhi;
      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        const theta = v * Math.PI * 2;
        const rib = ribCount > 0 ? 1 + Math.cos(theta * ribCount) * ribDepth * ribFade : 1;
        const r = rad * rib;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        positions.push(
          cx + r * (cosT * N.x + sinT * B.x),
          cy + r * (cosT * N.y + sinT * B.y),
          cz + r * (cosT * N.z + sinT * B.z)
        );
        uvs.push(v, 1 + (k / domeRings) * 0.15);
      }
      ringCount++;
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < ringCount; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      // Outward CCW winding matching Frenet frame (T = N × B)
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Single watertight fluted saguaro cactus trunk + rounded dome top (zero seams!) */
function makeSeamlessCactusTrunk(
  rTop: number,
  rBot: number,
  height: number,
  radialSegs = 36,
  ribs = 9
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(0, -0.04, 0),
    new THREE.Vector3(0, height * 0.35, 0),
    new THREE.Vector3(0, height * 0.72, 0),
    new THREE.Vector3(0, height, 0),
  ];
  return makeCurvedTaperedTube(pts, rBot, rTop, 12, radialSegs, 1.08, ribs, 0.055, true);
}

/** Single clean stylized low-poly arching palm frond (v=0 base at z=0, v=1 tip out to +Z) */
function makePalmFrondGeo(): THREE.BufferGeometry {
  const len = 3.7;
  const segsZ = 6;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segsZ; i++) {
    const t = i / segsZ;
    const z = t * len;
    const width = Math.sin(Math.pow(t, 0.7) * Math.PI) * 0.72 * (t > 0.92 ? 0.35 : 1);
    const archY = Math.sin(t * Math.PI * 0.68) * 0.78 - t * t * 1.65;
    const edgeDroop = width * 0.42;
    positions.push(-width, archY - edgeDroop, z);
    positions.push(0, archY + 0.08, z);
    positions.push(width, archY - edgeDroop, z);
  }
  for (let i = 0; i < segsZ; i++) {
    const r = i * 3;
    const n = (i + 1) * 3;
    indices.push(r, n, r + 1, r + 1, n, n + 1);
    indices.push(r + 1, n + 1, r + 2, r + 2, n + 1, n + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Clean faceted low-poly hemp leaf blade (no blurry alpha cutout texture) */
function makeCurvedHempLeafGeo(): THREE.BufferGeometry {
  const positions = [
    0, 0, 0,
    -0.11, 0.24, 0.03,
    0, 0.68, 0.14,
    0.11, 0.24, 0.03,
    -0.32, 0.42, 0.07,
    -0.16, 0.28, 0.04,
    0.32, 0.42, 0.07,
    0.16, 0.28, 0.04,
  ];
  const indices = [
    0, 1, 2, 0, 2, 3,
    0, 4, 5,
    0, 7, 6,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Crossed swaying grass tuft geometry (2 intersecting slightly curved quads) */
function makeGrassTuftGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vOffset = 0;

  const addBladeCluster = (rotY: number, w: number, h: number, tilt: number) => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const pts = [
      [-w * 0.5, 0, 0],
      [w * 0.5, 0, 0],
      [w * 0.35, h * 0.52, tilt * 0.35],
      [-w * 0.35, h * 0.52, tilt * 0.35],
      [0, h, tilt],
    ];
    for (const [px, py, pz] of pts) {
      positions.push(px * c - pz * s, py, px * s + pz * c);
    }
    uvs.push(0, 0, 1, 0, 1, 0.5, 0, 0.5, 0.5, 1);
    indices.push(
      vOffset, vOffset + 1, vOffset + 2,
      vOffset, vOffset + 2, vOffset + 3,
      vOffset + 3, vOffset + 2, vOffset + 4
    );
    vOffset += 5;
  };

  addBladeCluster(0, 0.55, 0.72, 0.16);
  addBladeCluster(Math.PI / 3, 0.48, 0.62, -0.14);
  addBladeCluster((Math.PI * 2) / 3, 0.52, 0.78, 0.18);
  addBladeCluster(Math.PI + 0.35, 0.42, 0.55, 0.12);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildProceduralWorld(
  seed: number,
  sites: MonumentSite[],
  tex: ProceduralTexturePack
): WorldBuildResult {
  const disposables: Array<{ dispose: () => void }> = [];
  const decorGroup = new THREE.Group();
  const grassUniforms = { uTime: { value: 0 } };

  // ===== 1. TERRAIN MESH (Smooth indexed per-vertex biome splatting + Poly Haven CC0 PBR textures!) =====
  const worldSpan = WORLD_SIZE + 260;
  const segs = 160;
  const geo = new THREE.PlaneGeometry(worldSpan, worldSpan, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const splatA = new Float32Array(pos.count * 4); // x=grass, y=sand, z=desert, w=snow
  const splatB = new Float32Array(pos.count * 2); // x=rock, y=roadShoulder

  const cBeachA = new THREE.Color('#D4B47A');
  const cBeachB = new THREE.Color('#BF9B60');
  const cBeachWet = new THREE.Color('#926E3C');
  const cGrassA = new THREE.Color('#538239');
  const cGrassB = new THREE.Color('#426E2B');
  const cGrassC = new THREE.Color('#669644');
  const cDesertA = new THREE.Color('#C48A50');
  const cDesertB = new THREE.Color('#A8703B');
  const cSnowA = new THREE.Color('#C9D8E8');
  const cSnowB = new THREE.Color('#ACC1D8');
  const cRockA = new THREE.Color('#656D76');
  const cRockB = new THREE.Color('#4D555E');
  const cSeabed = new THREE.Color('#A88E5B');
  const cRiverBank = new THREE.Color('#8E7448');
  const cGravel = new THREE.Color('#787266');
  const vCol = new THREE.Color();

  // Compute elevation + smooth per-vertex biome weights (ZERO jagged diagonal triangle edges!)
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = getTerrainHeight(vx, vz, seed, sites);
    pos.setY(i, vy);

    const biome = getBiomeAt(vx, vz, vy, seed);
    const roadM = getRoadMask(vx, vz);
    const rivM = getRiverMask(vx, vz);
    const slope = getTerrainSlope(vx, vz, seed, sites);
    const patch = fbm2D(vx * 0.014, vz * 0.014, seed + 88, 2);
    const warp = fbm2D(vx * 0.025, vz * 0.025, seed + 17, 2) * 0.5 + 0.5;

    let wGrass = 0, wSand = 0, wDesert = 0, wSnow = 0, wRock = 0, wRoadShoulder = 0;
    if (vy < -0.35) {
      vCol.copy(cSeabed);
      wSand = 1;
    } else if (biome === 'beach') {
      vCol.copy(cBeachA).lerp(cBeachB, warp * 0.7);
      if (vy < 1.9) {
        vCol.lerp(cBeachWet, Math.max(0, Math.min(1, (1.9 - vy) / 1.9)) * 0.7);
      }
      wSand = 1;
    } else if (biome === 'desert') {
      vCol.copy(cDesertA).lerp(cDesertB, warp * 0.6);
      // Softly blend desert edge into beach sand
      if (vy < 8.5) {
        const bT = Math.max(0, Math.min(1, (8.5 - vy) / 2.9));
        wSand = bT * 0.6;
        wDesert = 1 - wSand;
      } else {
        wDesert = 1;
      }
    } else if (biome === 'snow') {
      vCol.copy(cSnowA).lerp(cSnowB, warp * 0.5);
      wSnow = 1;
    } else {
      vCol.copy(patch > 0.14 ? cGrassC : patch < -0.14 ? cGrassB : cGrassA);
      if (vy < 7.8) {
        const bT = Math.max(0, Math.min(1, (7.8 - vy) / 2.2));
        wSand = bT * 0.75;
        wGrass = 1 - wSand;
        vCol.lerp(cBeachA, wSand * 0.65);
      } else {
        wGrass = 1;
      }
    }

    if (rivM > 0.08 && vy > -0.6 && vy < 4.5) {
      const t = Math.min(1, rivM * 0.8);
      vCol.lerp(cRiverBank, t);
      wSand = Math.max(wSand, t);
    }

    if (slope > 0.24 && vy > 1.2) {
      wRock = Math.max(0, Math.min(1, (slope - 0.24) / 0.22));
      vCol.lerp(warp > 0.5 ? cRockA : cRockB, wRock);
    }

    if (roadM > 0.05 && vy > 1.2) {
      wRoadShoulder = Math.min(1, roadM * 0.85);
      vCol.lerp(cGravel, wRoadShoulder * 0.7);
    }

    colors[i * 3] = vCol.r;
    colors[i * 3 + 1] = vCol.g;
    colors[i * 3 + 2] = vCol.b;
    splatA[i * 4] = wGrass;
    splatA[i * 4 + 1] = wSand;
    splatA[i * 4 + 2] = wDesert;
    splatA[i * 4 + 3] = wSnow;
    splatB[i * 2] = wRock;
    splatB[i * 2 + 1] = wRoadShoulder;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSplatA', new THREE.BufferAttribute(splatA, 4));
  geo.setAttribute('aSplatB', new THREE.BufferAttribute(splatB, 2));
  geo.computeVertexNormals();

  // Seamless CC0 Poly Haven terrain textures (512×512 JPG)
  const loadGroundTex = (fname: string): THREE.Texture | null => {
    if (typeof window === 'undefined') return null;
    const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
    const cleanBase = base.endsWith('/') ? base : `${base}/`;
    const t = new THREE.TextureLoader().load(`${cleanBase}textures/${fname}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    disposables.push(t);
    return t;
  };
  const tGrass = loadGroundTex('grass_ground.jpg');
  const tSand = loadGroundTex('coast_sand.jpg');
  const tDesert = loadGroundTex('desert_dirt.jpg');
  const tSnow = loadGroundTex('snow_ground.jpg');
  const tRock = loadGroundTex('rock_cliff.jpg');
  const tRoad = loadGroundTex('asphalt_road.jpg');

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: false,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  if (tGrass && tSand && tDesert && tSnow && tRock && tRoad) {
    terrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTexGrass = { value: tGrass };
      shader.uniforms.uTexSand = { value: tSand };
      shader.uniforms.uTexDesert = { value: tDesert };
      shader.uniforms.uTexSnow = { value: tSnow };
      shader.uniforms.uTexRock = { value: tRock };
      shader.uniforms.uTexRoad = { value: tRoad };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute vec4 aSplatA;
           attribute vec2 aSplatB;
           varying vec4 vSplatA;
           varying vec2 vSplatB;
           varying vec3 vTerrainWorldPos;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vSplatA = aSplatA;
           vSplatB = aSplatB;
           vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform sampler2D uTexGrass;
           uniform sampler2D uTexSand;
           uniform sampler2D uTexDesert;
           uniform sampler2D uTexSnow;
           uniform sampler2D uTexRock;
           uniform sampler2D uTexRoad;
           varying vec4 vSplatA;
           varying vec2 vSplatB;
           varying vec3 vTerrainWorldPos;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // Dual-scale world-space tiling breaks repetition while keeping crisp photo detail up close!
           vec2 uvNear = vTerrainWorldPos.xz * 0.16;
           vec2 uvFar  = vTerrainWorldPos.xz * 0.032;
           float tot = max(0.0001, vSplatA.x + vSplatA.y + vSplatA.z + vSplatA.w);
           vec4 wNorm = vSplatA / tot;
           vec3 cGrass  = mix(texture2D(uTexGrass, uvNear).rgb,  texture2D(uTexGrass, uvFar).rgb,  0.30);
           vec3 cSand   = mix(texture2D(uTexSand, uvNear).rgb,   texture2D(uTexSand, uvFar).rgb,   0.30);
           vec3 cDesert = mix(texture2D(uTexDesert, uvNear).rgb, texture2D(uTexDesert, uvFar).rgb, 0.30);
           vec3 cSnow   = mix(texture2D(uTexSnow, uvNear).rgb,   texture2D(uTexSnow, uvFar).rgb,   0.26);
           vec3 cRock   = mix(texture2D(uTexRock, uvNear).rgb,   texture2D(uTexRock, uvFar).rgb,   0.30);
           // Enhance green grass vibrancy & micro-contrast so forest biome looks lush rather than flat olive
           cGrass *= vec3(0.90, 1.05, 0.80);
           vec3 colTex = cGrass * wNorm.x + cSand * wNorm.y + cDesert * wNorm.z + cSnow * wNorm.w;
           colTex = mix(colTex, cRock, clamp(vSplatB.x, 0.0, 1.0));
           colTex = mix(colTex, texture2D(uTexRoad, uvNear * 1.1).rgb * 0.92, clamp(vSplatB.y * 0.40, 0.0, 0.40));
           // Rich blended ground: crisp real CC0 texture detail tinted gently by biome color
           diffuseColor.rgb = mix(diffuseColor.rgb, colTex * mix(vec3(1.0), diffuseColor.rgb * 1.38, 0.30), 0.93);`
        );
    };
  }

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  disposables.push(geo, terrainMat);

  // ===== 1B. SMOOTH CURVED ASPHALT ROAD RIBBON WITH EMBANKMENT SKIRT (Zero clipping / zero zigzag!) =====
  const buildSmoothRoadRibbon = (
    points: Array<{ x: number; z: number }>,
    halfWidth: number,
    closed: boolean
  ) => {
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const count = points.length;
    const skirtW = 1.65;
    let distAcc = 0;

    for (let i = 0; i < count; i++) {
      const p = points[i];
      const prev = points[closed ? (i - 1 + count) % count : Math.max(0, i - 1)];
      const next = points[closed ? (i + 1) % count : Math.min(count - 1, i + 1)];
      if (i > 0) distAcc += Math.hypot(p.x - prev.x, p.z - prev.z);

      let tx = next.x - prev.x;
      let tz = next.z - prev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      tx /= tLen;
      tz /= tLen;
      const nx = -tz;
      const nz = tx;

      const lox = p.x - nx * (halfWidth + skirtW);
      const loz = p.z - nz * (halfWidth + skirtW);
      const lx = p.x - nx * halfWidth;
      const lz = p.z - nz * halfWidth;
      const rx = p.x + nx * halfWidth;
      const rz = p.z + nz * halfWidth;
      const rox = p.x + nx * (halfWidth + skirtW);
      const roz = p.z + nz * (halfWidth + skirtW);

      const cy = Math.max(WATER_LEVEL + 0.55, getTerrainHeight(p.x, p.z, seed, sites));
      const ly = Math.max(WATER_LEVEL + 0.45, getTerrainHeight(lx, lz, seed, sites));
      const ry = Math.max(WATER_LEVEL + 0.45, getTerrainHeight(rx, rz, seed, sites));
      const loy = Math.max(WATER_LEVEL + 0.1, getTerrainHeight(lox, loz, seed, sites));
      const roy = Math.max(WATER_LEVEL + 0.1, getTerrainHeight(rox, roz, seed, sites));

      // Keep road crown comfortably above coarse terrain grid triangles
      const deckY = Math.max(cy, ly, ry) + 0.72;
      const uvV = distAcc * 0.08;

      verts.push(lox, loy - 0.55, loz);
      verts.push(lx, deckY - 0.04, lz);
      verts.push(p.x, deckY + 0.04, p.z);
      verts.push(rx, deckY - 0.04, rz);
      verts.push(rox, roy - 0.55, roz);

      uvs.push(0.0, uvV, 0.09, uvV, 0.5, uvV, 0.91, uvV, 1.0, uvV);
    }

    const segCount = closed ? count : count - 1;
    for (let i = 0; i < segCount; i++) {
      const a = i * 5;
      const b = ((i + 1) % count) * 5;
      for (let k = 0; k < 4; k++) {
        indices.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k);
      }
    }

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();
    return rGeo;
  };

  // Build crisp asphalt road material with dashed center line using Poly Haven asphalt_road.jpg + procedural stripe overlay
  const roadMat = new THREE.MeshStandardMaterial({
    map: tRoad ?? undefined,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  roadMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRoadUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRoadUv;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Dark worn asphalt edge fade + crisp dashed yellow center stripe
         float edgeD = abs(vRoadUv.x - 0.5) * 2.0;
         float gravelEdge = smoothstep(0.78, 1.0, edgeD);
         diffuseColor.rgb = mix(diffuseColor.rgb * 0.72, vec3(0.32, 0.29, 0.24), gravelEdge * 0.85);
         float whiteLine = smoothstep(0.035, 0.015, abs(edgeD - 0.72));
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.76, 0.70), whiteLine * 0.55);
         float dash = step(0.45, fract(vRoadUv.y * 0.85));
         float centerLine = smoothstep(0.04, 0.015, abs(vRoadUv.x - 0.5)) * dash;
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.70, 0.24), centerLine * 0.85);`
      );
  };
  disposables.push(roadMat);

  // Ring road points (144 smooth segments all around the island!)
  const ringPts: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 144; i++) {
    const ang = (i / 144) * Math.PI * 2;
    const wobble = Math.sin(ang * 3 + 0.6) * 26 + Math.cos(ang * 5 - 0.8) * 14;
    const r = RING_ROAD_RADIUS + wobble;
    ringPts.push({ x: Math.cos(ang) * r, z: Math.sin(ang) * r });
  }
  const ringRoadGeo = buildSmoothRoadRibbon(ringPts, 6.2, true);
  const ringRoadMesh = new THREE.Mesh(ringRoadGeo, roadMat);
  ringRoadMesh.receiveShadow = true;
  decorGroup.add(ringRoadMesh);
  disposables.push(ringRoadGeo);

  // Curved connector road from ring road out to Harbor pier
  const harborAng = 0.55;
  const harborWobble = Math.sin(harborAng * 3 + 0.6) * 26 + Math.cos(harborAng * 5 - 0.8) * 14;
  const connPts: Array<{ x: number; z: number }> = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const r = (RING_ROAD_RADIUS + harborWobble - 2) * (1 - t) + 468 * t;
    connPts.push({ x: Math.cos(harborAng) * r, z: Math.sin(harborAng) * r });
  }
  const connRoadGeo = buildSmoothRoadRibbon(connPts, 5.2, false);
  const connRoadMesh = new THREE.Mesh(connRoadGeo, roadMat);
  connRoadMesh.receiveShadow = true;
  decorGroup.add(connRoadMesh);
  disposables.push(connRoadGeo);

  // Bake a compact 128×128 terrain heightmap for real animated shoreline surf foam
  const hmRes = 128;
  const hmData = new Uint8Array(hmRes * hmRes * 4);
  for (let iy = 0; iy < hmRes; iy++) {
    const v = (iy + 0.5) / hmRes;
    const wz = (v - 0.5) * worldSpan;
    for (let ix = 0; ix < hmRes; ix++) {
      const u = (ix + 0.5) / hmRes;
      const wx = (u - 0.5) * worldSpan;
      const h = getTerrainHeight(wx, wz, seed, sites);
      const enc = Math.max(0, Math.min(255, Math.round(((h + 20) / 80) * 255)));
      const idx = (iy * hmRes + ix) * 4;
      hmData[idx] = enc;
      hmData[idx + 1] = enc;
      hmData[idx + 2] = enc;
      hmData[idx + 3] = 255;
    }
  }
  const heightMapTex = new THREE.DataTexture(hmData, hmRes, hmRes, THREE.RGBAFormat);
  heightMapTex.magFilter = THREE.LinearFilter;
  heightMapTex.minFilter = THREE.LinearFilter;
  heightMapTex.wrapS = THREE.ClampToEdgeWrapping;
  heightMapTex.wrapT = THREE.ClampToEdgeWrapping;
  heightMapTex.needsUpdate = true;
  disposables.push(heightMapTex);

  // ===== 2. CLEAN TURQUOISE LOW-POLY WATER WITH ANIMATED RIPPLES & SHORE FOAM =====
  const oceanPlane = new THREE.PlaneGeometry(3200, 3200, 96, 96);
  oceanPlane.rotateX(-Math.PI / 2);
  const oceanGeo = oceanPlane.toNonIndexed();
  oceanPlane.dispose();
  const oceanMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      uDeepColor: { value: new THREE.Color('#1B6CA3') },
      uShallowColor: { value: new THREE.Color('#2E8BC0') },
      uFoamColor: { value: new THREE.Color('#F0FAFF') },
      uFogColor: { value: new THREE.Color('#C8E4F8') },
      uFogDensity: { value: 0.0014 },
      uAmbient: { value: 1.0 },
      uHeightMap: { value: heightMapTex },
      uWorldSpan: { value: worldSpan },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.048 + uTime * 1.15) * 0.22;
        float w2 = cos(p.z * 0.056 + uTime * 0.92 + p.x * 0.015) * 0.19;
        p.y += w1 + w2;
        vWave = w1 + w2;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uAmbient;
      uniform sampler2D uHeightMap;
      uniform float uWorldSpan;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec2 hUv = vWorldPos.xz / uWorldSpan + 0.5;
        float insideMap = step(0.0, hUv.x) * step(hUv.x, 1.0) * step(0.0, hUv.y) * step(hUv.y, 1.0);
        float encH = texture2D(uHeightMap, clamp(hUv, 0.0, 1.0)).r;
        float bedY = mix(-18.0, encH * 80.0 - 20.0, insideMap);
        float waterDepth = max(0.0, 0.0 - bedY);

        // Crisp faceted low-poly normal from screen-space derivatives (zero-length safe)
        vec3 rawN = cross(dFdx(vWorldPos), dFdy(vWorldPos));
        float nLen = length(rawN);
        vec3 n = nLen > 1e-6 ? rawN / nLen : vec3(0.0, 1.0, 0.0);
        if (n.y < 0.0) n = -n;

        float shallowT = smoothstep(10.0, 0.4, waterDepth);
        vec3 baseCol = mix(uDeepColor, uShallowColor, shallowT);
        // Subtle turquoise lift right along the sandy shallows
        vec3 lagoonTint = vec3(0.28, 0.74, 0.85);
        baseCol = mix(baseCol, lagoonTint, smoothstep(3.4, 0.25, waterDepth) * 0.48);

        // Soft glossy low-poly sunlight facets (roughness ~0.25 feel)
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 halfV = normalize(normalize(uSunDir) + viewDir);
        float diff = 0.78 + max(dot(n, normalize(uSunDir)), 0.0) * 0.36;
        float spec = pow(max(dot(n, halfV), 0.0), 34.0) * 0.55;
        float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
        vec3 col = baseCol * diff * uAmbient;
        col = mix(col, uFogColor, fresnel * 0.3);
        col += vec3(1.0, 0.96, 0.84) * spec * uAmbient;

        // Crisp white shoreline surf band + gentle animated ripple line + wave crests
        float shoreEdge = 1.0 - smoothstep(0.0, 1.45, waterDepth);
        float shorePulse = smoothstep(0.55, 0.82, sin(waterDepth * 3.1 - uTime * 2.1 + vWave * 2.2) * 0.5 + 0.5) * smoothstep(3.6, 0.35, waterDepth);
        float crestFoam = smoothstep(0.28, 0.42, vWave) * 0.35;
        float foamMask = clamp(max(shoreEdge * 0.92, shorePulse * 0.65) + crestFoam, 0.0, 1.0);
        col = mix(col, uFoamColor * max(0.32, uAmbient), foamMask * 0.9);

        float fogDist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(fogDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
        float alpha = mix(0.84, 0.96, max(foamMask, smoothstep(0.0, 5.0, waterDepth) * 0.45));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMaterial);
  oceanMesh.position.y = WATER_LEVEL;
  disposables.push(oceanGeo, oceanMaterial);

  // ===== 3. GRADIENT LOW-POLY SKY DOME, SUN, MOON, STARS, INSTANCED CLOUDS, RAIN =====
  const skyGroup = new THREE.Group();

  const skyDomeGeo = new THREE.SphereGeometry(860, 24, 14);
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTopColor: { value: new THREE.Color('#2370CE') },
      uMidColor: { value: new THREE.Color('#6BB7EE') },
      uHorizonColor: { value: new THREE.Color('#DDEFFB') },
      uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#FFE4AD') },
      uGlowStrength: { value: 0.42 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uGlowStrength;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.3, h));
        col = mix(col, uTopColor, smoothstep(0.24, 0.92, h));
        float sunAmt = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 7.0) * uGlowStrength;
        col += uSunColor * pow(sunAmt, 64.0) * uGlowStrength * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyMaterial);
  skyDome.renderOrder = -10;
  skyGroup.add(skyDome);
  disposables.push(skyDomeGeo, skyMaterial);

  const sunDiscGeo = new THREE.IcosahedronGeometry(22, 1);
  const sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff0c4, fog: false });
  const sunDisc = new THREE.Mesh(sunDiscGeo, sunDiscMat);
  const moonDiscGeo = new THREE.IcosahedronGeometry(14, 1);
  const moonDiscMat = new THREE.MeshBasicMaterial({ color: 0xdbe6f5, fog: false });
  const moonDisc = new THREE.Mesh(moonDiscGeo, moonDiscMat);
  skyGroup.add(sunDisc, moonDisc);
  disposables.push(sunDiscGeo, sunDiscMat, moonDiscGeo, moonDiscMat);

  const starGeo = new THREE.BufferGeometry();
  const starCount = 700;
  const starPos = new Float32Array(starCount * 3);
  const rng = createRng(seed + 999);
  for (let i = 0; i < starCount; i++) {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(rng() * 0.85 + 0.15);
    const r = 800;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.8, transparent: true, opacity: 0, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  skyGroup.add(stars);
  disposables.push(starGeo, starMat);

  // Stylized puffy low-poly clouds (single InstancedMesh draw call, flat-shaded & sunlit!)
  const clouds = new THREE.Group();
  const cloudGeo = new THREE.IcosahedronGeometry(1, 0);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdbe8f5,
    emissiveIntensity: 0.28,
    flatShading: true,
    roughness: 0.94,
    metalness: 0.0,
    fog: true,
  });
  const cloudCount = 28;
  const cloudPuffs: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; rx: number }> = [];
  for (let i = 0; i < cloudCount; i++) {
    const cx = (rng() - 0.5) * 1450;
    const cy = 128 + rng() * 68;
    const cz = (rng() - 0.5) * 1450;
    const puffs = 4 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const centerBoost = 1 - Math.abs((p - (puffs - 1) * 0.5) / puffs);
      cloudPuffs.push({
        x: cx + (p - (puffs - 1) * 0.5) * (20 + rng() * 8),
        y: cy + centerBoost * (6 + rng() * 6),
        z: cz + (rng() - 0.5) * 16,
        sx: 18 + rng() * 20,
        sy: (10 + rng() * 8) * (0.75 + centerBoost * 0.45),
        sz: 16 + rng() * 14,
        ry: rng() * Math.PI,
        rx: rng() * 0.4,
      });
    }
  }
  const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudPuffs.length);
  cloudPuffs.forEach((cp, idx) => {
    _dummy.position.set(cp.x, cp.y, cp.z);
    _dummy.rotation.set(cp.rx, cp.ry, 0);
    _dummy.scale.set(cp.sx, cp.sy, cp.sz);
    _dummy.updateMatrix();
    cloudInst.setMatrixAt(idx, _dummy.matrix);
    const tint = 0.94 + (idx % 5) * 0.015;
    _color.setRGB(tint, tint * 0.99, Math.min(1, tint * 1.01));
    cloudInst.setColorAt(idx, _color);
  });
  cloudInst.instanceMatrix.needsUpdate = true;
  if (cloudInst.instanceColor) cloudInst.instanceColor.needsUpdate = true;
  cloudInst.computeBoundingSphere();
  clouds.add(cloudInst);
  skyGroup.add(clouds);
  disposables.push(cloudGeo, cloudMat);

  // Rain particle cloud
  const rainCount = 900;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (rng() - 0.5) * 60;
    rainPos[i * 3 + 1] = rng() * 32;
    rainPos[i * 3 + 2] = (rng() - 0.5) * 60;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({ color: 0xaec8dc, size: 0.25, transparent: true, opacity: 0.58 });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  disposables.push(rainGeo, rainMat);

  // ===== 4. ROADSIDE UTILITY POLES & POWER LINES =====
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x7a5c41, flatShading: true, roughness: 0.9, metalness: 0.0 });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1e2024, transparent: true, opacity: 0.72 });
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.19, 8.6, 6);
  const armGeo = new THREE.BoxGeometry(2.8, 0.18, 0.18);
  const poleCount = 34;
  const poleTopsL: THREE.Vector3[] = [];
  const poleTopsR: THREE.Vector3[] = [];
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
  const armInst = new THREE.InstancedMesh(armGeo, poleMat, poleCount);
  poleInst.castShadow = true;
  let pIdx = 0;

  for (let i = 0; i < poleCount; i++) {
    const ang = (i / poleCount) * Math.PI * 2;
    const wobble = Math.sin(ang * 3 + 0.6) * 26 + Math.cos(ang * 5 - 0.8) * 14;
    const r = RING_ROAD_RADIUS + wobble + 11.5;
    const px = Math.cos(ang) * r;
    const pz = Math.sin(ang) * r;
    const py = getTerrainHeight(px, pz, seed, sites);
    if (py < 1.2 || sites.some((m) => Math.hypot(px - m.x, pz - m.z) < m.radius + 10)) continue;

    _dummy.position.set(px, py + 4.3, pz);
    _dummy.rotation.set(0, -ang, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    poleInst.setMatrixAt(pIdx, _dummy.matrix);

    _dummy.position.set(px, py + 7.9, pz);
    _dummy.updateMatrix();
    armInst.setMatrixAt(pIdx, _dummy.matrix);

    const perpX = -Math.sin(ang) * 1.1;
    const perpZ = Math.cos(ang) * 1.1;
    poleTopsL.push(new THREE.Vector3(px - perpX, py + 8.0, pz - perpZ));
    poleTopsR.push(new THREE.Vector3(px + perpX, py + 8.0, pz + perpZ));
    pIdx++;
  }
  poleInst.count = pIdx;
  armInst.count = pIdx;
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  decorGroup.add(poleInst, armInst);
  disposables.push(poleGeo, armGeo, poleMat, wireMat);

  // Sagging catenary power wires between consecutive poles
  const addWireChain = (pts: THREE.Vector3[]) => {
    if (pts.length < 2) return;
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (a.distanceTo(b) > 130) continue;
      for (let s = 0; s <= 5; s++) {
        const t = s / 5;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        p.y -= Math.sin(t * Math.PI) * 1.8;
        curvePts.push(p);
      }
      // LineSegments break using pairs
      const wGeo = new THREE.BufferGeometry().setFromPoints(curvePts);
      const line = new THREE.Line(wGeo, wireMat);
      decorGroup.add(line);
      disposables.push(wGeo);
      curvePts.length = 0;
    }
  };
  addWireChain(poleTopsL);
  addWireChain(poleTopsR);

  // ===== 5. INSTANCED DECOR (GLB Tall Grass / Bush with procedural low-poly fallback) =====
  const dRng = createRng(seed + 314);
  const isMobileViewport =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || window.innerWidth < 900);

  const glbGrassParts = extractInstancedParts('tall_grass', {
    targetHeight: 0.82,
    sinkY: 0.04,
    castShadow: false,
    skipTint: true,
    onMaterial: (m) => {
      const std = m as THREE.MeshStandardMaterial;
      if (std.isMeshStandardMaterial) {
        std.side = THREE.DoubleSide;
        std.roughness = 0.88;
        std.metalness = 0.0;
        std.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = grassUniforms.uTime;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nuniform float uTime;')
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
               #ifdef USE_INSTANCING
                 vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
                 float wind = sin(uTime * 1.65 + instPos.x * 0.22 + instPos.z * 0.19) * 0.14;
                 float bend = clamp(position.y, 0.0, 1.0);
                 transformed.x += wind * bend * bend;
                 transformed.z += wind * 0.45 * bend * bend;
               #endif`
            );
        };
      }
      return m;
    },
  });

  const usingGlbGrass = Boolean(glbGrassParts && glbGrassParts.length > 0);
  const grassGeo = usingGlbGrass ? glbGrassParts![0].geo : makeGrassTuftGeo();
  const grassMat = usingGlbGrass
    ? glbGrassParts![0].mat
    : new THREE.MeshStandardMaterial({
        color: 0xffffff,
        flatShading: true,
        roughness: 0.9,
        metalness: 0.0,
        side: THREE.DoubleSide,
        envMapIntensity: 0.12,
      });
  if (!usingGlbGrass) {
    (grassMat as THREE.MeshStandardMaterial).onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
             vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
             float wind = sin(uTime * 1.65 + instPos.x * 0.22 + instPos.z * 0.19) * 0.14;
             float bend = clamp(position.y, 0.0, 1.0);
             transformed.x += wind * bend * bend;
             transformed.z += wind * 0.45 * bend * bend;
           #endif`
        );
    };
  }

  // Lower instance count for detailed GLB Tall Grass on Redmi 14 / Chrome Android
  const MAX_GRASS = usingGlbGrass ? (isMobileViewport ? 750 : 1200) : 3400;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, MAX_GRASS);
  grassInst.receiveShadow = false;
  let gIdx = 0;
  const nearMonument = (x: number, z: number, pad = 8) =>
    sites.some((m) => Math.hypot(x - m.x, z - m.z) < m.radius + pad);

  for (let i = 0; i < MAX_GRASS * 2 && gIdx < MAX_GRASS; i++) {
    const x = (dRng() - 0.5) * 1080;
    const z = (dRng() - 0.5) * 1080;
    if (nearMonument(x, z, 6) || getRoadMask(x, z) > 0.15 || getRiverMask(x, z) > 0.15) continue;
    const h = getTerrainHeight(x, z, seed, sites);
    if (h < 2.2) continue;
    const biome = getBiomeAt(x, z, h, seed);
    if (biome === 'snow' || biome === 'beach') continue;
    if (getTerrainSlope(x, z, seed, sites) > 0.48) continue;

    const s = 0.72 + dRng() * 0.85;
    _dummy.position.set(x, h - 0.04, z);
    _dummy.rotation.set(0, dRng() * Math.PI * 2, 0);
    _dummy.scale.set(s, s * (0.85 + dRng() * 0.5), s);
    _dummy.updateMatrix();
    grassInst.setMatrixAt(gIdx, _dummy.matrix);
    if (!usingGlbGrass) {
      if (biome === 'desert') {
        _color.set(dRng() > 0.5 ? '#CFA26B' : '#B88652');
      } else {
        const r = dRng();
        _color.set(r < 0.34 ? '#598741' : r < 0.72 ? '#6B9B4F' : '#7EAD59');
      }
      grassInst.setColorAt(gIdx, _color);
    }
    gIdx++;
  }
  grassInst.count = gIdx;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  decorGroup.add(grassInst);
  disposables.push(grassGeo, grassMat);

  // Clean faceted low-poly pebbles, GLB/fallback bushes & driftwood logs
  const pebbleGeo = makeLowPolyBoulder(0.65, 3.7, 0.24, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    flatShading: true,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, 420);
  pebbleInst.receiveShadow = true;
  let pbIdx = 0;

  const glbBushParts = extractInstancedParts('bush', {
    targetHeight: 1.35,
    sinkY: 0.12,
    castShadow: false,
    skipTint: true,
  });
  const usingGlbBush = Boolean(glbBushParts && glbBushParts.length > 0);
  const bushGeo = usingGlbBush ? glbBushParts![0].geo : makeLowPolyBoulder(0.88, 7.2, 0.24, 0);
  const bushMat = usingGlbBush
    ? glbBushParts![0].mat
    : new THREE.MeshStandardMaterial({
        color: 0xffffff,
        flatShading: true,
        roughness: 0.88,
        metalness: 0.0,
        envMapIntensity: 0.12,
      });
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, usingGlbBush ? (isMobileViewport ? 160 : 240) : 260);
  bushInst.castShadow = false;
  bushInst.receiveShadow = true;
  let buIdx = 0;

  const glbLogParts = extractInstancedParts('fallen_log', {
    targetMaxXZ: 3.4,
    sinkY: 0.08,
    castShadow: true,
    skipTint: true,
  });
  const usingGlbLog = Boolean(glbLogParts && glbLogParts.length > 0);
  const logGeo = usingGlbLog ? glbLogParts![0].geo : makeCrookedTrunk(0.16, 0.24, 3.2, 6, 0.14);
  if (!usingGlbLog) {
    logGeo.translate(0, -1.6, 0);
    logGeo.rotateZ(Math.PI / 2);
  }
  const logMat = usingGlbLog
    ? glbLogParts![0].mat
    : new THREE.MeshStandardMaterial({
        color: 0x7a593d,
        flatShading: true,
        roughness: 0.92,
        metalness: 0.0,
      });
  const logInst = new THREE.InstancedMesh(logGeo, logMat, 95);
  logInst.castShadow = true;
  logInst.receiveShadow = true;
  let lgIdx = 0;

  for (let i = 0; i < 1200; i++) {
    const x = (dRng() - 0.5) * 1080;
    const z = (dRng() - 0.5) * 1080;
    if (nearMonument(x, z, 8) || getRoadMask(x, z) > 0.2) continue;
    const h = getTerrainHeight(x, z, seed, sites);
    if (h < 1.5) continue;
    const biome = getBiomeAt(x, z, h, seed);
    const roll = dRng();
    if (roll < 0.52 && pbIdx < 420) {
      const s = 0.48 + dRng() * 1.15;
      _dummy.position.set(x, h + s * 0.1, z);
      _dummy.rotation.set(dRng() * 0.4, dRng() * Math.PI * 2, dRng() * 0.4);
      _dummy.scale.set(s * (0.9 + dRng() * 0.4), s * 0.65, s);
      _dummy.updateMatrix();
      pebbleInst.setMatrixAt(pbIdx, _dummy.matrix);
      _color.set(dRng() > 0.5 ? '#5E6670' : '#6C747E');
      pebbleInst.setColorAt(pbIdx, _color);
      pbIdx++;
    } else if (roll < 0.86 && buIdx < (usingGlbBush ? (isMobileViewport ? 160 : 240) : 260) && biome !== 'snow' && getRiverMask(x, z) < 0.1) {
      const s = 0.72 + dRng() * 0.78;
      _dummy.position.set(x, usingGlbBush ? h - 0.08 : h + s * 0.34, z);
      _dummy.rotation.set(0, dRng() * Math.PI * 2, 0);
      _dummy.scale.set(usingGlbBush ? s : s * 1.2, usingGlbBush ? s : s * 0.68, s);
      _dummy.updateMatrix();
      bushInst.setMatrixAt(buIdx, _dummy.matrix);
      if (!usingGlbBush) {
        if (biome === 'desert') _color.set(dRng() > 0.5 ? '#6F7D3E' : '#858347');
        else if (biome === 'beach') _color.set(dRng() > 0.5 ? '#487A34' : '#5B8B3F');
        else _color.set(dRng() > 0.5 ? '#356629' : '#467A34');
        bushInst.setColorAt(buIdx, _color);
      }
      buIdx++;
    } else if (lgIdx < 95 && getRiverMask(x, z) < 0.08) {
      const s = 0.85 + dRng() * 0.6;
      const yaw = dRng() * Math.PI * 2;
      const h1 = getTerrainHeight(x + Math.cos(yaw) * 1.2 * s, z - Math.sin(yaw) * 1.2 * s, seed, sites);
      const h2 = getTerrainHeight(x - Math.cos(yaw) * 1.2 * s, z + Math.sin(yaw) * 1.2 * s, seed, sites);
      const avgH = Math.min(h, (h1 + h2) * 0.5);
      const slope = Math.atan2(h1 - h2, 2.4 * s);
      _dummy.position.set(x, avgH + 0.06 * s, z);
      _dummy.rotation.set(0, yaw, slope * 0.8);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      logInst.setMatrixAt(lgIdx++, _dummy.matrix);
    }
  }
  pebbleInst.count = pbIdx;
  bushInst.count = buIdx;
  logInst.count = lgIdx;
  pebbleInst.instanceMatrix.needsUpdate = true;
  bushInst.instanceMatrix.needsUpdate = true;
  logInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  bushInst.computeBoundingSphere();
  decorGroup.add(pebbleInst, bushInst, logInst);
  disposables.push(pebbleGeo, pebbleMat, bushGeo, bushMat, logGeo, logMat);

  // ===== 6. INSTANCED RESOURCES (Trees, Ores, Hemp, Food, Roadside Barrels) =====
  const allNodes: ResourceNodeRecord[] = [];
  const buckets = new Map<ResourceNodeRecord['kind'], ResourceNodeRecord[]>();
  const pushNode = (rec: ResourceNodeRecord) => {
    allNodes.push(rec);
    if (!buckets.has(rec.kind)) buckets.set(rec.kind, []);
    buckets.get(rec.kind)!.push(rec);
  };

  const wRng = createRng(seed + 42);
  let idCounter = 1;

  for (let i = 0; i < 2450; i++) {
    const x = (wRng() - 0.5) * 1160;
    const z = (wRng() - 0.5) * 1160;
    if (nearMonument(x, z, 10) || getRoadMask(x, z) > 0.25 || getRiverMask(x, z) > 0.15) continue;
    const h = getTerrainHeight(x, z, seed, sites);
    if (h < 1.8) continue;
    const slope = getTerrainSlope(x, z, seed, sites);
    if (slope > 0.44) continue;
    const biome = getBiomeAt(x, z, h, seed);
    const roll = wRng();

    if (roll < 0.45) {
      let kind: ResourceNodeRecord['kind'] = 'pine';
      if (biome === 'desert') kind = wRng() < 0.62 ? 'cactus' : 'palm';
      else if (biome === 'beach') kind = 'palm';
      else if (biome === 'forest') kind = wRng() < 0.36 ? 'birch' : 'pine';
      else kind = 'pine';
      pushNode({
        id: `n_${idCounter++}`,
        kind,
        x, y: h, z,
        scale: 0.85 + wRng() * 0.52,
        rotY: wRng() * Math.PI * 2,
        hp: 100, maxHp: 100, respawnAt: null,
      });
    } else if (roll < 0.68) {
      let kind: ResourceNodeRecord['kind'] = 'stone';
      const oreR = wRng();
      if (biome === 'desert') kind = oreR < 0.46 ? 'sulfur' : oreR < 0.78 ? 'stone' : 'metal';
      else if (biome === 'snow') kind = oreR < 0.52 ? 'metal' : oreR < 0.82 ? 'stone' : 'sulfur';
      else kind = oreR < 0.52 ? 'stone' : oreR < 0.78 ? 'metal' : 'sulfur';
      pushNode({
        id: `n_${idCounter++}`,
        kind,
        x, y: h, z,
        scale: 0.9 + wRng() * 0.38,
        rotY: wRng() * Math.PI * 2,
        hp: 100, maxHp: 100, respawnAt: null,
      });
    } else if (roll < 0.84) {
      if (biome === 'snow') continue;
      pushNode({
        id: `n_${idCounter++}`,
        kind: 'hemp',
        x, y: h, z,
        scale: 0.9 + wRng() * 0.35,
        rotY: wRng() * Math.PI * 2,
        hp: 1, maxHp: 1, respawnAt: null,
      });
    } else {
      const fr = wRng();
      const kind: ResourceNodeRecord['kind'] =
        biome === 'snow' ? 'berry' : fr < 0.28 ? 'mushroom' : fr < 0.54 ? 'pumpkin' : fr < 0.8 ? 'corn' : 'potato';
      pushNode({
        id: `n_${idCounter++}`,
        kind,
        x, y: h, z,
        scale: 0.95 + wRng() * 0.25,
        rotY: wRng() * Math.PI * 2,
        hp: 1, maxHp: 1, respawnAt: null,
      });
    }
  }

  // Roadside barrels & junkpile mounds following the winding ring road
  const junkGeo = displaceRockGeometry(new THREE.DodecahedronGeometry(1.4, 0), 9.1, 0.35);
  const junkMat = new THREE.MeshStandardMaterial({ color: 0x6c665d, flatShading: true, roughness: 0.92, metalness: 0.0 });
  const junkPositions: Array<{ x: number; y: number; z: number; ry: number }> = [];

  for (let i = 0; i < 68; i++) {
    const a = (i / 68) * Math.PI * 2 + (wRng() - 0.5) * 0.03;
    const wobble = Math.sin(a * 3 + 0.6) * 26 + Math.cos(a * 5 - 0.8) * 14;
    const rad = RING_ROAD_RADIUS + wobble + (wRng() < 0.5 ? -9.8 : 9.8) + (wRng() - 0.5) * 2.4;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    if (nearMonument(x, z, 6) || getRiverMask(x, z) > 0.15) continue;
    const y = getTerrainHeight(x, z, seed, sites);
    if (y < 1.3) continue;
    junkPositions.push({ x, y, z, ry: wRng() * Math.PI * 2 });
    const count = 2 + Math.floor(wRng() * 2);
    for (let k = 0; k < count; k++) {
      const bx = x + (wRng() - 0.5) * 3.4;
      const bz = z + (wRng() - 0.5) * 3.4;
      const by = getTerrainHeight(bx, bz, seed, sites);
      pushNode({
        id: `n_${idCounter++}`,
        kind: wRng() < 0.28 ? 'oil_barrel' : 'barrel',
        x: bx, y: by, z: bz,
        scale: 1,
        rotY: wRng() * Math.PI * 2,
        hp: 35, maxHp: 35, respawnAt: null,
      });
    }
  }
  const junkInst = new THREE.InstancedMesh(junkGeo, junkMat, Math.max(1, junkPositions.length));
  junkInst.receiveShadow = true;
  junkPositions.forEach((jp, idx) => {
    _dummy.position.set(jp.x, jp.y + 0.18, jp.z);
    _dummy.rotation.set(0, jp.ry, 0);
    _dummy.scale.set(1.5, 0.35, 1.3);
    _dummy.updateMatrix();
    junkInst.setMatrixAt(idx, _dummy.matrix);
  });
  junkInst.count = junkPositions.length;
  junkInst.instanceMatrix.needsUpdate = true;
  decorGroup.add(junkInst);
  disposables.push(junkGeo, junkMat);

  // ===== 7. REGISTER MULTI-PART INSTANCED RESOURCE SETS =====
  const resourceSets = new Map<ResourceNodeRecord['kind'], InstancedResourceSet>();
  const nodeLookup = new Map<string, { set: InstancedResourceSet; index: number }>();

  const registerSet = (kind: ResourceNodeRecord['kind'], parts: PartSpec[]) => {
    const records = buckets.get(kind) ?? [];
    if (records.length === 0) {
      parts.forEach((p) => { p.geo.dispose(); p.mat.dispose(); });
      return;
    }

    const meshes = parts.map((p) => {
      const im = new THREE.InstancedMesh(p.geo, p.mat, records.length);
      im.castShadow = p.castShadow ?? false;
      im.receiveShadow = true;
      im.userData.resourceKind = kind;
      im.userData.part = p;
      disposables.push(p.geo, p.mat);
      return im;
    });

    const updateRecordMatrix = (
      index: number,
      scaleMult = 1,
      fallAngle = 0,
      fallAxis?: THREE.Vector3
    ) => {
      const rec = records[index];
      const s = rec.scale * scaleMult;
      _dummy.position.set(rec.x, rec.y, rec.z);
      _dummy.rotation.set(0, rec.rotY, 0);
      if (fallAngle > 0 && fallAxis) {
        _dummy.rotateOnWorldAxis(fallAxis, fallAngle);
      }
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      _baseMat4.copy(_dummy.matrix);

      meshes.forEach((im) => {
        const p = im.userData.part as PartSpec;
        _pos.set(p.lx ?? 0, p.ly, p.lz ?? 0);
        _euler.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, p.order ?? 'XYZ');
        _quat.setFromEuler(_euler);
        _scale.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1);
        _partMat4.compose(_pos, _quat, _scale);
        _partMat4.premultiply(_baseMat4);
        im.setMatrixAt(index, _partMat4);
        im.instanceMatrix.needsUpdate = true;
      });
    };

    for (let i = 0; i < records.length; i++) {
      updateRecordMatrix(i, 1);
      const tint = 0.87 + (i % 7) * 0.038;
      _color.setRGB(tint, tint, tint);
      meshes.forEach((im) => {
        const p = im.userData.part as PartSpec;
        if (!p.skipTint) im.setColorAt(i, _color);
      });
    }
    meshes.forEach((im) => {
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
    });

    const set: InstancedResourceSet = { kind, records, meshes, updateRecordMatrix };
    resourceSets.set(kind, set);
    records.forEach((rec, index) => nodeLookup.set(rec.id, { set, index }));
  };

  // Helper to adapt normalized GLB instanced parts into PartSpec[]
  const glbToParts = (
    key: Parameters<typeof extractInstancedParts>[0],
    opts: Parameters<typeof extractInstancedParts>[1]
  ): PartSpec[] | null => {
    const parts = extractInstancedParts(key, opts);
    if (!parts || parts.length === 0) return null;
    return parts.map((p) => ({
      geo: p.geo,
      mat: p.mat,
      ly: 0,
      castShadow: p.castShadow ?? true,
      skipTint: true,
    }));
  };

  // --- PINE TREE (GLB Pine.glb with procedural fallback) ---
  const pineGlbParts = glbToParts('tree_pine', { targetHeight: 9.2, sinkY: 0.25, castShadow: true });
  if (pineGlbParts) {
    registerSet('pine', pineGlbParts);
  } else {
    const pineBarkMat = new THREE.MeshStandardMaterial({
      color: 0x6b4a30,
      flatShading: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    registerSet('pine', [
      {
        geo: makeCrookedTrunk(0.18, 0.38, 6.0, 6, 0.1),
        mat: pineBarkMat,
        ly: 3.0,
        castShadow: true,
      },
      { geo: makeRaggedCanopy(2.55, 3.0, 0.2, 7), mat: new THREE.MeshStandardMaterial({ color: 0x2d5e36, flatShading: true, roughness: 0.88, metalness: 0 }), lx: 0.06, ly: 4.5, lz: -0.04, castShadow: true },
      { geo: makeRaggedCanopy(2.12, 2.75, 1.5, 7), mat: new THREE.MeshStandardMaterial({ color: 0x3d7543, flatShading: true, roughness: 0.86, metalness: 0 }), lx: -0.06, ly: 6.1, lz: 0.08, ry: 0.62, castShadow: true },
      { geo: makeRaggedCanopy(1.62, 2.4, 2.9, 7), mat: new THREE.MeshStandardMaterial({ color: 0x2d5e36, flatShading: true, roughness: 0.86, metalness: 0 }), lx: 0.04, ly: 7.55, lz: -0.05, ry: 1.48 },
      { geo: makeRaggedCanopy(1.06, 2.0, 4.3, 6), mat: new THREE.MeshStandardMaterial({ color: 0x3d7543, flatShading: true, roughness: 0.84, metalness: 0 }), ly: 8.85, ry: 2.25 },
    ]);
  }

  // --- COMMON / BIRCH TREE (GLB Tree.glb with procedural fallback) ---
  const birchGlbParts = glbToParts('tree_common', { targetHeight: 8.6, sinkY: 0.25, castShadow: true });
  if (birchGlbParts) {
    registerSet('birch', birchGlbParts);
  } else {
    const birchBarkMat = new THREE.MeshStandardMaterial({
      color: 0xe8e4dc,
      flatShading: true,
      roughness: 0.88,
      metalness: 0.0,
    });
    const birchRingMat = new THREE.MeshStandardMaterial({
      color: 0x3c3934,
      flatShading: true,
      roughness: 0.92,
      metalness: 0.0,
    });
    const birchLeafMat1 = new THREE.MeshStandardMaterial({ color: 0x7ab84d, flatShading: true, roughness: 0.86, metalness: 0 });
    const birchLeafMat2 = new THREE.MeshStandardMaterial({ color: 0x8fc95e, flatShading: true, roughness: 0.85, metalness: 0 });
    registerSet('birch', [
      {
        geo: makeCrookedTrunk(0.15, 0.27, 6.1, 6, 0.16),
        mat: birchBarkMat,
        ly: 3.05,
        castShadow: true,
      },
      { geo: new THREE.CylinderGeometry(0.245, 0.265, 0.22, 6), mat: birchRingMat, lx: 0.06, ly: 1.35, lz: 0.02, skipTint: true },
      { geo: new THREE.CylinderGeometry(0.215, 0.228, 0.16, 6), mat: birchRingMat, lx: 0.14, ly: 2.75, lz: 0.05, skipTint: true },
      { geo: new THREE.CylinderGeometry(0.19, 0.2, 0.15, 6), mat: birchRingMat, lx: 0.14, ly: 3.9, lz: 0.04, skipTint: true },
      {
        geo: new THREE.CylinderGeometry(0.05, 0.085, 1.75, 5),
        mat: birchBarkMat,
        lx: 0.36, ly: 4.95, lz: 0.14, rx: 0.14, rz: -0.58,
      },
      {
        geo: new THREE.CylinderGeometry(0.045, 0.075, 1.55, 5),
        mat: birchBarkMat,
        lx: -0.34, ly: 4.78, lz: -0.16, rx: -0.16, rz: 0.54,
      },
      { geo: new THREE.IcosahedronGeometry(1.5, 1), mat: birchLeafMat1, lx: 0, ly: 6.15, lz: 0, castShadow: true },
      { geo: new THREE.IcosahedronGeometry(1.18, 1), mat: birchLeafMat2, lx: 1.0, ly: 5.7, lz: 0.45 },
      { geo: new THREE.IcosahedronGeometry(1.12, 1), mat: birchLeafMat1, lx: -0.92, ly: 5.55, lz: -0.5 },
      { geo: new THREE.IcosahedronGeometry(1.04, 1), mat: birchLeafMat2, lx: -0.46, ly: 6.9, lz: 0.72 },
      { geo: new THREE.IcosahedronGeometry(0.96, 1), mat: birchLeafMat2, lx: 0.62, ly: 7.0, lz: -0.52 },
      { geo: new THREE.IcosahedronGeometry(0.84, 1), mat: birchLeafMat1, lx: 0.04, ly: 7.75, lz: 0.04 },
    ]);
  }

  // --- PALM TREE (GLB Palm Tree.glb with procedural fallback) ---
  const palmGlbParts = glbToParts('palm_tree', { targetHeight: 7.4, sinkY: 0.25, castShadow: true });
  if (palmGlbParts) {
    registerSet('palm', palmGlbParts);
  } else {
    const palmTip = new THREE.Vector3(0.52, 6.72, 0.12);
    const palmTrunkGeo = makeCurvedTaperedTube(
      [
        new THREE.Vector3(0, -0.05, 0),
        new THREE.Vector3(0.08, 1.9, 0.02),
        new THREE.Vector3(0.32, 4.2, 0.08),
        palmTip.clone(),
      ],
      0.34,
      0.16,
      9,
      7,
      1.28
    );
    const palmFrondGeo = makePalmFrondGeo();
    const palmFrondMat = new THREE.MeshStandardMaterial({
      color: 0x438834,
      flatShading: true,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const cocoGeo = new THREE.IcosahedronGeometry(0.21, 0);
    const cocoMat = new THREE.MeshStandardMaterial({ color: 0x6b4523, flatShading: true, roughness: 0.88 });
    const palmParts: PartSpec[] = [
      {
        geo: palmTrunkGeo,
        mat: new THREE.MeshStandardMaterial({
          color: 0xa67f52,
          flatShading: true,
          roughness: 0.92,
          metalness: 0.0,
        }),
        ly: 0,
        castShadow: true,
      },
    ];
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2 + 0.35;
      palmParts.push({
        geo: palmFrondGeo,
        mat: palmFrondMat,
        lx: palmTip.x,
        ly: palmTip.y + 0.06,
        lz: palmTip.z,
        rx: -0.34 + (f % 2) * 0.08,
        ry: a,
        order: 'YXZ',
        sx: 0.92,
        sy: 0.95,
        sz: 0.9,
        castShadow: true,
      });
    }
    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2;
      palmParts.push({
        geo: palmFrondGeo,
        mat: palmFrondMat,
        lx: palmTip.x,
        ly: palmTip.y - 0.06,
        lz: palmTip.z,
        rx: 0.08 + (f % 2) * 0.14,
        ry: a,
        order: 'YXZ',
        sx: 1.08,
        sy: 1.0,
        sz: 1.06,
        castShadow: true,
      });
    }
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + 0.4;
      palmParts.push({
        geo: cocoGeo,
        mat: cocoMat,
        lx: palmTip.x + Math.cos(a) * 0.24,
        ly: palmTip.y - 0.26,
        lz: palmTip.z + Math.sin(a) * 0.24,
        skipTint: true,
      });
    }
    registerSet('palm', palmParts);
  }

  // --- CACTUS (GLB Cactus.glb with procedural fallback) ---
  const cactusGlbParts = glbToParts('cactus', { targetHeight: 3.4, sinkY: 0.12, castShadow: true });
  if (cactusGlbParts) {
    registerSet('cactus', cactusGlbParts);
  } else {
    const cactusMat = new THREE.MeshStandardMaterial({
      color: 0x528d40,
      flatShading: true,
      roughness: 0.86,
      metalness: 0.0,
    });
    const cactusRightArmGeo = makeCurvedTaperedTube(
      [
        new THREE.Vector3(0.0, 1.82, 0.0),
        new THREE.Vector3(0.56, 1.86, 0.03),
        new THREE.Vector3(0.88, 2.08, 0.04),
        new THREE.Vector3(0.92, 2.52, 0.04),
        new THREE.Vector3(0.92, 3.04, 0.04),
      ],
      0.22,
      0.19,
      10,
      12,
      1.0,
      6,
      0.055,
      true
    );
    const cactusLeftArmGeo = makeCurvedTaperedTube(
      [
        new THREE.Vector3(0.0, 1.46, 0.0),
        new THREE.Vector3(-0.52, 1.5, -0.03),
        new THREE.Vector3(-0.82, 1.76, -0.04),
        new THREE.Vector3(-0.85, 2.22, -0.04),
        new THREE.Vector3(-0.85, 2.66, -0.04),
      ],
      0.2,
      0.175,
      10,
      12,
      1.0,
      6,
      0.055,
      true
    );
    const petalMat = new THREE.MeshStandardMaterial({ color: 0xe8647c, flatShading: true, roughness: 0.72 });
    const petalGeo = new THREE.IcosahedronGeometry(0.088, 0);
    const flowerCenterMat = new THREE.MeshStandardMaterial({ color: 0xf4cf4e, flatShading: true, roughness: 0.58 });
    const cactusParts: PartSpec[] = [
      { geo: makeSeamlessCactusTrunk(0.28, 0.35, 3.6, 12, 6), mat: cactusMat, ly: 0, castShadow: true },
      { geo: cactusRightArmGeo, mat: cactusMat, ly: 0, castShadow: true },
      { geo: cactusLeftArmGeo, mat: cactusMat, ly: 0, castShadow: true },
      { geo: new THREE.IcosahedronGeometry(0.072, 0), mat: flowerCenterMat, ly: 3.92, skipTint: true },
    ];
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      cactusParts.push({
        geo: petalGeo,
        mat: petalMat,
        lx: Math.cos(pa) * 0.09,
        ly: 3.89,
        lz: Math.sin(pa) * 0.09,
        sx: 1.15,
        sy: 0.68,
        sz: 0.9,
        skipTint: true,
      });
    }
    registerSet('cactus', cactusParts);
  }

  // --- ORE NODES (GLB Rock Medium variants + protruding ore crystals for instant readability!) ---
  const oreHostMat = new THREE.MeshStandardMaterial({
    color: 0x6a7078,
    flatShading: true,
    roughness: 0.9,
    metalness: 0.0,
  });

  // STONE
  const stoneGlbParts = glbToParts('rock_stone', { targetHeight: 2.05, sinkY: 0.25, castShadow: true, tintHex: 0xcbd2da });
  if (stoneGlbParts) {
    registerSet('stone', stoneGlbParts);
  } else {
    const stoneLayerMatA = new THREE.MeshStandardMaterial({ color: 0xa8b0b8, flatShading: true, roughness: 0.86, metalness: 0.0 });
    const stoneLayerMatB = new THREE.MeshStandardMaterial({ color: 0xc2c8d0, flatShading: true, roughness: 0.88, metalness: 0.0 });
    registerSet('stone', [
      { geo: makeLowPolyBoulder(1.16, 1.4, 0.24, 1), mat: oreHostMat, ly: 0.62, sx: 1.18, sy: 0.84, sz: 1.05, castShadow: true },
      { geo: makeLowPolyBoulder(0.72, 4.2, 0.22, 0), mat: stoneLayerMatA, lx: 0.72, ly: 0.45, lz: 0.45, sx: 1.12, sy: 0.9, sz: 0.96 },
      { geo: makeLowPolyBoulder(0.62, 2.7, 0.2, 0), mat: stoneLayerMatB, lx: -0.52, ly: 0.98, lz: 0.24, rx: 0.24, ry: 0.5, sx: 1.28, sy: 0.68, sz: 0.92, skipTint: true },
      { geo: makeLowPolyBoulder(0.48, 6.1, 0.22, 0), mat: stoneLayerMatA, lx: 0.26, ly: 1.15, lz: -0.28, rx: -0.2, rz: 0.3, sx: 1.18, sy: 0.75, sz: 0.88, skipTint: true },
    ]);
  }

  // METAL: GLB rock + metallic copper/iron crystal veins
  const copperChunkMat = new THREE.MeshStandardMaterial({ color: 0xc97b42, flatShading: true, roughness: 0.36, metalness: 0.6 });
  const ironChunkMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, flatShading: true, roughness: 0.34, metalness: 0.6 });
  const metalGlbParts = glbToParts('rock_metal', { targetHeight: 2.1, sinkY: 0.25, castShadow: true });
  const metalCrystalParts: PartSpec[] = [
    { geo: makeCrystalGeo(0.34, 1.02, 1.1, 5), mat: copperChunkMat, lx: 0.68, ly: 0.82, lz: 0.46, rx: 0.52, ry: 0.3, rz: -0.55, skipTint: true },
    { geo: makeCrystalGeo(0.3, 0.92, 2.4, 5), mat: ironChunkMat, lx: -0.66, ly: 0.8, lz: 0.42, rx: 0.44, ry: -0.4, rz: 0.58, skipTint: true },
    { geo: makeCrystalGeo(0.32, 0.98, 3.7, 6), mat: copperChunkMat, lx: 0.1, ly: 1.08, lz: -0.34, rx: -0.46, rz: 0.16, skipTint: true },
    { geo: makeCrystalGeo(0.28, 0.82, 4.9, 5), mat: ironChunkMat, lx: 0.84, ly: 0.56, lz: -0.4, rx: -0.32, rz: -0.78, skipTint: true },
    { geo: makeCrystalGeo(0.26, 0.78, 5.7, 5), mat: copperChunkMat, lx: -0.3, ly: 1.06, lz: 0.52, rx: 0.58, rz: 0.22, skipTint: true },
  ];
  registerSet(
    'metal',
    metalGlbParts
      ? [...metalGlbParts, ...metalCrystalParts]
      : [
          { geo: makeLowPolyBoulder(1.15, 2.8, 0.25, 1), mat: oreHostMat, ly: 0.62, sx: 1.14, sy: 0.86, sz: 1.08, castShadow: true },
          ...metalCrystalParts,
        ]
  );

  // SULFUR: GLB rock + bright yellow hexagonal crystals
  const sulfurMatA = new THREE.MeshStandardMaterial({ color: 0xe6d03b, emissive: 0x362e00, emissiveIntensity: 0.22, flatShading: true, roughness: 0.4, metalness: 0.08 });
  const sulfurMatB = new THREE.MeshStandardMaterial({ color: 0xf5e35c, emissive: 0x2e2700, emissiveIntensity: 0.18, flatShading: true, roughness: 0.38, metalness: 0.08 });
  const sulfurGlbParts = glbToParts('rock_sulfur', { targetHeight: 2.05, sinkY: 0.25, castShadow: true, tintHex: 0xebe09b });
  const sulfurCrystalParts: PartSpec[] = [
    { geo: makeCrystalGeo(0.32, 1.15, 5.1, 6), mat: sulfurMatA, lx: 0.58, ly: 0.84, lz: 0.44, rx: 0.48, ry: 0.4, rz: -0.5, skipTint: true },
    { geo: makeCrystalGeo(0.28, 1.02, 6.4, 6), mat: sulfurMatB, lx: -0.6, ly: 0.8, lz: 0.36, rx: 0.4, ry: -0.25, rz: 0.56, skipTint: true },
    { geo: makeCrystalGeo(0.3, 1.12, 7.2, 6), mat: sulfurMatA, lx: 0.04, ly: 1.12, lz: -0.32, rx: -0.44, rz: 0.12, skipTint: true },
    { geo: makeCrystalGeo(0.25, 0.84, 8.1, 5), mat: sulfurMatB, lx: 0.82, ly: 0.52, lz: -0.38, rx: -0.26, rz: -0.74, skipTint: true },
    { geo: makeCrystalGeo(0.24, 0.82, 9.0, 5), mat: sulfurMatB, lx: -0.28, ly: 1.02, lz: 0.64, rx: 0.62, rz: 0.2, skipTint: true },
  ];
  registerSet(
    'sulfur',
    sulfurGlbParts
      ? [...sulfurGlbParts, ...sulfurCrystalParts]
      : [
          { geo: makeLowPolyBoulder(1.14, 3.9, 0.24, 1), mat: oreHostMat, ly: 0.62, sx: 1.12, sy: 0.85, sz: 1.06, castShadow: true },
          ...sulfurCrystalParts,
        ]
  );

  // --- HEMP (GLB Plant.glb with procedural fallback) ---
  const hempGlbParts = glbToParts('plant_hemp', { targetHeight: 1.35, sinkY: 0.04, castShadow: true });
  if (hempGlbParts) {
    registerSet('hemp', hempGlbParts);
  } else {
    const hempStemMat = new THREE.MeshStandardMaterial({ color: 0x457d30, flatShading: true, roughness: 0.88 });
    const hempLeafMatA = new THREE.MeshStandardMaterial({
      color: 0x5ba63e,
      flatShading: true,
      roughness: 0.82,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const hempLeafMatB = new THREE.MeshStandardMaterial({
      color: 0x72be4e,
      flatShading: true,
      roughness: 0.8,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const hempLeafGeo = makeCurvedHempLeafGeo();
    const hempBranchGeo = new THREE.CylinderGeometry(0.015, 0.024, 0.36, 5);
    hempBranchGeo.translate(0, 0.18, 0);
    const hempParts: PartSpec[] = [
      {
        geo: makeCurvedTaperedTube(
          [
            new THREE.Vector3(0, -0.02, 0),
            new THREE.Vector3(0.04, 0.42, -0.02),
            new THREE.Vector3(-0.02, 0.92, 0.04),
            new THREE.Vector3(0.03, 1.32, 0.01),
          ],
          0.048,
          0.018,
          8,
          5
        ),
        mat: hempStemMat,
        ly: 0,
        castShadow: true,
      },
    ];
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2 + 0.35;
      const by = 0.42 + b * 0.14;
      hempParts.push({
        geo: hempBranchGeo,
        mat: hempStemMat,
        lx: 0,
        ly: by,
        lz: 0,
        rx: 0.72,
        ry: ba,
        order: 'YXZ',
      });
    }
    const hempTiers = [
      { count: 5, y: 0.46, r: 0.14, tilt: 1.06, scale: 1.18, offset: 0.1 },
      { count: 5, y: 0.78, r: 0.12, tilt: 0.86, scale: 1.0, offset: 0.72 },
      { count: 4, y: 1.12, r: 0.07, tilt: 0.56, scale: 0.8, offset: 0.35 },
    ];
    hempTiers.forEach((tier, ti) => {
      for (let i = 0; i < tier.count; i++) {
        const a = (i / tier.count) * Math.PI * 2 + tier.offset;
        const sc = tier.scale * (0.92 + ((i * 3 + ti) % 3) * 0.07);
        hempParts.push({
          geo: hempLeafGeo,
          mat: (i + ti) % 2 === 0 ? hempLeafMatA : hempLeafMatB,
          lx: Math.sin(a) * tier.r,
          ly: tier.y + (i % 2) * 0.06,
          lz: Math.cos(a) * tier.r,
          rx: tier.tilt + ((i % 2) - 0.5) * 0.16,
          ry: a,
          order: 'YXZ',
          sx: sc,
          sy: sc,
          sz: sc,
        });
      }
    });
    registerSet('hemp', hempParts);
  }

  // --- PUMPKIN (GLB Pumpkin.glb with procedural fallback) ---
  const pumpkinGlbParts = glbToParts('pumpkin', { targetHeight: 0.72, sinkY: 0.04, castShadow: false });
  if (pumpkinGlbParts) {
    registerSet('pumpkin', pumpkinGlbParts);
  } else {
    registerSet('pumpkin', [
      { geo: new THREE.IcosahedronGeometry(0.42, 0), mat: new THREE.MeshStandardMaterial({ color: 0xe37c2b, flatShading: true, roughness: 0.78 }), ly: 0.32, sx: 1.15, sy: 0.82, sz: 1.0, skipTint: true },
      { geo: new THREE.CylinderGeometry(0.05, 0.08, 0.28, 5), mat: new THREE.MeshStandardMaterial({ color: 0x4b7d31, flatShading: true, roughness: 0.88 }), lx: 0.02, ly: 0.68, rz: 0.24, skipTint: true },
    ]);
  }

  // --- CORN (GLB Corn.glb with procedural fallback) ---
  const cornGlbParts = glbToParts('corn', { targetHeight: 1.55, sinkY: 0.04, castShadow: false });
  if (cornGlbParts) {
    registerSet('corn', cornGlbParts);
  } else {
    const cornLeafGeo = new THREE.PlaneGeometry(0.18, 0.85);
    cornLeafGeo.translate(0, 0.42, 0);
    const cornLeafMat = new THREE.MeshStandardMaterial({ color: 0x6ea340, flatShading: true, roughness: 0.85, side: THREE.DoubleSide });
    registerSet('corn', [
      { geo: new THREE.CylinderGeometry(0.05, 0.07, 1.45, 5), mat: cornLeafMat, ly: 0.72 },
      { geo: new THREE.CylinderGeometry(0.1, 0.09, 0.48, 6), mat: new THREE.MeshStandardMaterial({ color: 0xf0cc3a, flatShading: true, roughness: 0.68 }), lx: 0.12, ly: 0.92, rz: -0.22, skipTint: true },
      { geo: cornLeafGeo, mat: cornLeafMat, ly: 0.55, rx: 0.85, ry: 0.4 },
      { geo: cornLeafGeo, mat: cornLeafMat, ly: 0.72, rx: 0.9, ry: 2.5 },
      { geo: cornLeafGeo, mat: cornLeafMat, ly: 0.88, rx: 0.85, ry: 4.4 },
    ]);
  }

  // --- POTATO (GLB Potato.glb with procedural fallback) ---
  const potatoGlbParts = glbToParts('potato', { targetHeight: 0.42, sinkY: 0.02, castShadow: false });
  if (potatoGlbParts) {
    registerSet('potato', potatoGlbParts);
  } else {
    registerSet('potato', [
      { geo: makeLowPolyBoulder(0.22, 1, 0.2, 0), mat: new THREE.MeshStandardMaterial({ color: 0xb38b56, flatShading: true, roughness: 0.9 }), lx: 0.14, ly: 0.16, lz: 0.08, skipTint: true },
      { geo: makeLowPolyBoulder(0.19, 2, 0.2, 0), mat: new THREE.MeshStandardMaterial({ color: 0x9e7747, flatShading: true, roughness: 0.9 }), lx: -0.14, ly: 0.14, lz: -0.05, skipTint: true },
      { geo: new THREE.ConeGeometry(0.32, 0.42, 6), mat: new THREE.MeshStandardMaterial({ color: 0x5d913a, flatShading: true, roughness: 0.88 }), ly: 0.42 },
    ]);
  }

  // --- MUSHROOM (GLB Mushroom.glb with procedural fallback) ---
  const mushGlbParts = glbToParts('mushroom', { targetHeight: 0.55, sinkY: 0.02, castShadow: false });
  if (mushGlbParts) {
    registerSet('mushroom', mushGlbParts);
  } else {
    registerSet('mushroom', [
      { geo: new THREE.CylinderGeometry(0.08, 0.11, 0.34, 6), mat: new THREE.MeshStandardMaterial({ color: 0xeadec6, flatShading: true, roughness: 0.9 }), ly: 0.17, skipTint: true },
      { geo: new THREE.SphereGeometry(0.28, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.58), mat: new THREE.MeshStandardMaterial({ color: 0xc94732, flatShading: true, roughness: 0.72 }), ly: 0.28, skipTint: true },
    ]);
  }

  // --- BERRY (GLB Berry Bush.glb with procedural fallback) ---
  const berryGlbParts = glbToParts('berry_bush', { targetHeight: 0.92, sinkY: 0.04, castShadow: false });
  if (berryGlbParts) {
    registerSet('berry', berryGlbParts);
  } else {
    registerSet('berry', [
      { geo: makeLowPolyBoulder(0.36, 3, 0.22, 0), mat: new THREE.MeshStandardMaterial({ color: 0x45783a, flatShading: true, roughness: 0.88 }), ly: 0.28 },
      { geo: new THREE.IcosahedronGeometry(0.11, 0), mat: new THREE.MeshStandardMaterial({ color: 0xd63154, flatShading: true, roughness: 0.48 }), lx: 0.18, ly: 0.44, lz: 0.14, skipTint: true },
      { geo: new THREE.IcosahedronGeometry(0.1, 0), mat: new THREE.MeshStandardMaterial({ color: 0xd63154, flatShading: true, roughness: 0.48 }), lx: -0.14, ly: 0.42, lz: -0.12, skipTint: true },
    ]);
  }

  // --- BARRELS (GLB Barrel 1.glb with distinct tint for regular vs oil, fallback to drums) ---
  const barrelGlbParts = glbToParts('barrel', { targetHeight: 1.24, castShadow: true, tintHex: 0x6ea0d4 });
  const oilBarrelGlbParts = glbToParts('barrel', { targetHeight: 1.24, castShadow: true, tintHex: 0xd95645 });
  const hoopGeo = new THREE.TorusGeometry(0.455, 0.032, 6, 14).rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x262c32, roughness: 0.42, metalness: 0.78 });
  const bungGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.06, 6);

  if (barrelGlbParts) {
    registerSet('barrel', barrelGlbParts);
  } else {
    registerSet('barrel', [
      { geo: new THREE.CylinderGeometry(0.44, 0.44, 1.24, 14), mat: new THREE.MeshStandardMaterial({ map: tex.barrelBlueColor, color: 0xffffff, roughness: 0.56, metalness: 0.48 }), ly: 0.62, castShadow: true },
      { geo: hoopGeo, mat: rimMat, ly: 0.12, skipTint: true },
      { geo: hoopGeo, mat: rimMat, ly: 0.62, skipTint: true },
      { geo: hoopGeo, mat: rimMat, ly: 1.12, skipTint: true },
      { geo: bungGeo, mat: rimMat, lx: 0.2, ly: 1.26, lz: 0.12, skipTint: true },
    ]);
  }

  if (oilBarrelGlbParts) {
    registerSet('oil_barrel', oilBarrelGlbParts);
  } else {
    registerSet('oil_barrel', [
      { geo: new THREE.CylinderGeometry(0.44, 0.44, 1.24, 14), mat: new THREE.MeshStandardMaterial({ map: tex.barrelRedColor, color: 0xffffff, roughness: 0.5, metalness: 0.5 }), ly: 0.62, castShadow: true },
      { geo: hoopGeo, mat: rimMat, ly: 0.12, skipTint: true },
      { geo: hoopGeo, mat: rimMat, ly: 0.62, skipTint: true },
      { geo: hoopGeo, mat: rimMat, ly: 1.12, skipTint: true },
      { geo: bungGeo, mat: rimMat, lx: -0.18, ly: 1.26, lz: 0.16, skipTint: true },
    ]);
  }
  if (barrelGlbParts && oilBarrelGlbParts) {
    hoopGeo.dispose();
    rimMat.dispose();
    bungGeo.dispose();
  }

  return {
    terrainMesh,
    oceanMesh,
    oceanMaterial,
    skyGroup,
    skyDome,
    skyMaterial,
    sunDisc,
    moonDisc,
    stars,
    clouds,
    rainPoints,
    grassUniforms,
    resourceSets,
    allNodes,
    nodeLookup,
    decorGroup,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
