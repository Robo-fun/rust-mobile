import * as THREE from 'three';
import { VoxelPalette } from './palette';
import { VoxelMaterialKind } from './types';

export type VoxelSampler = (x: number, y: number, z: number) => number;
export type ScorchSampler = (x: number, y: number, z: number) => number; // 0..15

interface FaceDef {
  dir: [number, number, number];
  /** 4 CCW corners around the outward normal */
  corners: Array<[number, number, number]>;
  /** Tangent axis U and V offsets for AO corner neighbors */
  aoNeighbors: Array<{ s1: [number, number, number]; s2: [number, number, number]; c: [number, number, number] }>;
  shade: number;
}

const FACES: FaceDef[] = [
  {
    // +Y (top)
    dir: [0, 1, 0],
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
    aoNeighbors: [
      { s1: [-1, 1, 0], s2: [0, 1, 1], c: [-1, 1, 1] },
      { s1: [1, 1, 0], s2: [0, 1, 1], c: [1, 1, 1] },
      { s1: [1, 1, 0], s2: [0, 1, -1], c: [1, 1, -1] },
      { s1: [-1, 1, 0], s2: [0, 1, -1], c: [-1, 1, -1] },
    ],
    shade: 1.05,
  },
  {
    // -Y (bottom)
    dir: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    aoNeighbors: [
      { s1: [-1, -1, 0], s2: [0, -1, -1], c: [-1, -1, -1] },
      { s1: [1, -1, 0], s2: [0, -1, -1], c: [1, -1, -1] },
      { s1: [1, -1, 0], s2: [0, -1, 1], c: [1, -1, 1] },
      { s1: [-1, -1, 0], s2: [0, -1, 1], c: [-1, -1, 1] },
    ],
    shade: 0.62,
  },
  {
    // +X (right)
    dir: [1, 0, 0],
    corners: [
      [1, 0, 1],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
    ],
    aoNeighbors: [
      { s1: [1, -1, 0], s2: [1, 0, 1], c: [1, -1, 1] },
      { s1: [1, -1, 0], s2: [1, 0, -1], c: [1, -1, -1] },
      { s1: [1, 1, 0], s2: [1, 0, -1], c: [1, 1, -1] },
      { s1: [1, 1, 0], s2: [1, 0, 1], c: [1, 1, 1] },
    ],
    shade: 0.92,
  },
  {
    // -X (left)
    dir: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    aoNeighbors: [
      { s1: [-1, -1, 0], s2: [-1, 0, -1], c: [-1, -1, -1] },
      { s1: [-1, -1, 0], s2: [-1, 0, 1], c: [-1, -1, 1] },
      { s1: [-1, 1, 0], s2: [-1, 0, 1], c: [-1, 1, 1] },
      { s1: [-1, 1, 0], s2: [-1, 0, -1], c: [-1, 1, -1] },
    ],
    shade: 0.84,
  },
  {
    // +Z (front)
    dir: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    aoNeighbors: [
      { s1: [-1, 0, 1], s2: [0, -1, 1], c: [-1, -1, 1] },
      { s1: [1, 0, 1], s2: [0, -1, 1], c: [1, -1, 1] },
      { s1: [1, 0, 1], s2: [0, 1, 1], c: [1, 1, 1] },
      { s1: [-1, 0, 1], s2: [0, 1, 1], c: [-1, 1, 1] },
    ],
    shade: 0.95,
  },
  {
    // -Z (back)
    dir: [0, 0, -1],
    corners: [
      [1, 0, 0],
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
    aoNeighbors: [
      { s1: [1, 0, -1], s2: [0, -1, -1], c: [1, -1, -1] },
      { s1: [-1, 0, -1], s2: [0, -1, -1], c: [-1, -1, -1] },
      { s1: [-1, 0, -1], s2: [0, 1, -1], c: [-1, 1, -1] },
      { s1: [1, 0, -1], s2: [0, 1, -1], c: [1, 1, -1] },
    ],
    shade: 0.8,
  },
];

const AO_CURVE = [0.42, 0.64, 0.83, 1.0];

function voxelHash(x: number, y: number, z: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

type RenderBucket = 'solid' | 'metal' | 'glass' | 'emissive';

function getBucket(mat: VoxelMaterialKind): RenderBucket {
  if (mat === 'metal') return 'metal';
  if (mat === 'glass') return 'glass';
  if (mat === 'emissive') return 'emissive';
  return 'solid';
}

interface PassBuffers {
  pos: number[];
  norm: number[];
  col: number[];
  idx: number[];
}

export interface SharedVoxelMaterials {
  solid: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  emissive: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedVoxelMaterials(): SharedVoxelMaterials {
  const solid = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  const metal = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.72,
  });
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.44,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const emissive = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  return {
    solid,
    metal,
    glass,
    emissive,
    dispose: () => {
      solid.dispose();
      metal.dispose();
      glass.dispose();
      emissive.dispose();
    },
  };
}

export interface BuiltVoxelGeometries {
  solid: THREE.BufferGeometry | null;
  metal: THREE.BufferGeometry | null;
  glass: THREE.BufferGeometry | null;
  emissive: THREE.BufferGeometry | null;
  faceCount: number;
}

/**
 * High-craft baked Ambient Occlusion voxel mesher.
 * Used identically for world chunks, rigid falling debris, and animated bone limbs!
 */
export function buildVoxelRegionGeometry(
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
  voxelSize: number,
  getVoxel: VoxelSampler,
  palette: VoxelPalette,
  getScorch?: ScorchSampler,
  originOffsetX = 0,
  originOffsetY = 0,
  originOffsetZ = 0
): BuiltVoxelGeometries {
  const buckets: Record<RenderBucket, PassBuffers> = {
    solid: { pos: [], norm: [], col: [], idx: [] },
    metal: { pos: [], norm: [], col: [], idx: [] },
    glass: { pos: [], norm: [], col: [], idx: [] },
    emissive: { pos: [], norm: [], col: [], idx: [] },
  };

  const isOpaqueOccluder = (x: number, y: number, z: number): number => {
    const id = getVoxel(x, y, z);
    if (id === 0) return 0;
    const p = palette.get(id);
    if (!p || p.material === 'glass' || p.material === 'emissive') return 0;
    return 1;
  };

  const _tmpCol = new THREE.Color();
  let faceCount = 0;

  for (let y = minY; y < maxY; y++) {
    for (let z = minZ; z < maxZ; z++) {
      for (let x = minX; x < maxX; x++) {
        const id = getVoxel(x, y, z);
        if (id === 0) continue;
        const entry = palette.get(id);
        if (!entry) continue;

        const bucket = getBucket(entry.material);
        const isGlass = entry.material === 'glass';
        const isEmissive = entry.material === 'emissive';
        const pass = buckets[bucket];

        // Subtle per-voxel color grain so surfaces read rich & crafted like MagicaVoxel/Teardown
        const h = voxelHash(x, y, z) - 0.5;
        const grain = 1 + h * 2 * (entry.noiseAmt ?? 0.04);

        // Explosion scorch / soot darkening (0..15)
        const scorch = getScorch ? getScorch(x, y, z) : 0;
        const scorchT = Math.min(0.84, (scorch / 15) * 0.84);

        for (let f = 0; f < 6; f++) {
          const face = FACES[f];
          const nx = x + face.dir[0];
          const ny = y + face.dir[1];
          const nz = z + face.dir[2];

          const nId = getVoxel(nx, ny, nz);
          if (nId !== 0) {
            const np = palette.get(nId);
            if (np) {
              if (isGlass) {
                if (np.material === 'glass') continue;
              } else if (np.material !== 'glass') {
                continue;
              }
            }
          }

          const baseVert = pass.pos.length / 3;
          const aoLevels: [number, number, number, number] = [3, 3, 3, 3];

          for (let ci = 0; ci < 4; ci++) {
            const corner = face.corners[ci];
            pass.pos.push(
              (x - originOffsetX + corner[0]) * voxelSize,
              (y - originOffsetY + corner[1]) * voxelSize,
              (z - originOffsetZ + corner[2]) * voxelSize
            );
            pass.norm.push(face.dir[0], face.dir[1], face.dir[2]);

            let aoMult = 1.0;
            if (!isEmissive && !isGlass) {
              const nb = face.aoNeighbors[ci];
              const s1 = isOpaqueOccluder(x + nb.s1[0], y + nb.s1[1], z + nb.s1[2]);
              const s2 = isOpaqueOccluder(x + nb.s2[0], y + nb.s2[1], z + nb.s2[2]);
              const cr = isOpaqueOccluder(x + nb.c[0], y + nb.c[1], z + nb.c[2]);
              const ao = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
              aoLevels[ci] = ao;
              aoMult = AO_CURVE[ao];
            }

            const shade = isEmissive ? 1.0 : face.shade * aoMult * grain;
            let r = Math.min(1, entry.r * shade);
            let g = Math.min(1, entry.g * shade);
            let b = Math.min(1, entry.b * shade);

            if (scorchT > 0 && !isEmissive) {
              r = r * (1 - scorchT) + 0.09 * scorchT;
              g = g * (1 - scorchT) + 0.08 * scorchT;
              b = b * (1 - scorchT) + 0.07 * scorchT;
            }

            if (isEmissive) {
              pass.col.push(r, g, b);
            } else {
              // Convert sRGB vertex color properly into Three.js linear space
              _tmpCol.setRGB(r, g, b, THREE.SRGBColorSpace);
              pass.col.push(_tmpCol.r, _tmpCol.g, _tmpCol.b);
            }
          }

          // Anisotropy-free quad diagonal flip based on AO
          if (aoLevels[0] + aoLevels[2] > aoLevels[1] + aoLevels[3]) {
            pass.idx.push(
              baseVert,
              baseVert + 1,
              baseVert + 2,
              baseVert,
              baseVert + 2,
              baseVert + 3
            );
          } else {
            pass.idx.push(
              baseVert + 1,
              baseVert + 2,
              baseVert + 3,
              baseVert + 1,
              baseVert + 3,
              baseVert
            );
          }
          faceCount++;
        }
      }
    }
  }

  const finalize = (buf: PassBuffers): THREE.BufferGeometry | null => {
    if (buf.idx.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
    geo.setIndex(buf.idx);
    geo.computeBoundingSphere();
    return geo;
  };

  return {
    solid: finalize(buckets.solid),
    metal: finalize(buckets.metal),
    glass: finalize(buckets.glass),
    emissive: finalize(buckets.emissive),
    faceCount,
  };
}
