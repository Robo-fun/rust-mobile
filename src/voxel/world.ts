import * as THREE from 'three';
import { buildVoxelRegionGeometry, SharedVoxelMaterials } from './mesher';
import { VoxelPalette } from './palette';
import { VoxelHit, VoxelTuple } from './types';

export const WORLD_VOX_X = 128;
export const WORLD_VOX_Y = 48;
export const WORLD_VOX_Z = 128;
export const CHUNK_SIZE = 16;
export const WORLD_VOXEL_SIZE = 0.25; // 128 * 0.25 = 32m x 12m x 32m crisp Teardown scale

export interface FloatingCluster {
  voxels: VoxelTuple[]; // stored relative to min corner
  worldMinX: number;
  worldMinY: number;
  worldMinZ: number;
  centerWorld: THREE.Vector3;
  mass: number;
}

interface ChunkRenderEntry {
  cx: number;
  cy: number;
  cz: number;
  group: THREE.Group;
  solid?: THREE.Mesh;
  metal?: THREE.Mesh;
  glass?: THREE.Mesh;
  emissive?: THREE.Mesh;
}

const DIRS6: Array<[number, number, number]> = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

export class VoxelWorld {
  public readonly sx = WORLD_VOX_X;
  public readonly sy = WORLD_VOX_Y;
  public readonly sz = WORLD_VOX_Z;
  public readonly voxelSize = WORLD_VOXEL_SIZE;
  public readonly group = new THREE.Group();

  private data: Uint8Array;
  private scorch: Uint8Array;
  private dirtyChunks = new Set<string>();
  private chunks = new Map<string, ChunkRenderEntry>();
  private totalVoxels = 0;

  constructor(
    public readonly palette: VoxelPalette,
    private readonly mats: SharedVoxelMaterials
  ) {
    this.data = new Uint8Array(this.sx * this.sy * this.sz);
    this.scorch = new Uint8Array(this.sx * this.sy * this.sz);
  }

  public clear(): void {
    this.data.fill(0);
    this.scorch.fill(0);
    this.totalVoxels = 0;
    this.dirtyChunks.clear();
    for (const c of this.chunks.values()) {
      this.disposeChunkMeshes(c);
      this.group.remove(c.group);
    }
    this.chunks.clear();
  }

  public inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }

  private idx(x: number, y: number, z: number): number {
    return (y * this.sz + z) * this.sx + x;
  }

  public getVoxel(x: number, y: number, z: number): number {
    if (!this.inBounds(x, y, z)) return 0;
    return this.data[this.idx(x, y, z)];
  }

  public getScorch(x: number, y: number, z: number): number {
    if (!this.inBounds(x, y, z)) return 0;
    return this.scorch[this.idx(x, y, z)];
  }

  public setVoxel(x: number, y: number, z: number, paletteId: number, scorchVal = 0): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (!this.inBounds(ix, iy, iz)) return;
    const i = this.idx(ix, iy, iz);
    const prev = this.data[i];
    if (prev === paletteId && this.scorch[i] === scorchVal) return;

    if (prev === 0 && paletteId !== 0) this.totalVoxels++;
    else if (prev !== 0 && paletteId === 0) this.totalVoxels--;

    this.data[i] = paletteId;
    this.scorch[i] = paletteId === 0 ? 0 : Math.max(0, Math.min(15, scorchVal));
    this.markDirtyAround(ix, iy, iz);
  }

  public addScorch(x: number, y: number, z: number, amount: number): void {
    if (!this.inBounds(x, y, z)) return;
    const i = this.idx(x, y, z);
    if (this.data[i] === 0) return;
    const entry = this.palette.get(this.data[i]);
    if (entry?.isStaticAnchor && y === 0) {
      // Allow subtle scorch marks on courtyard concrete!
    }
    const next = Math.min(15, this.scorch[i] + amount);
    if (next !== this.scorch[i]) {
      this.scorch[i] = next;
      this.markDirtyAround(x, y, z);
    }
  }

  public isStaticAnchor(x: number, y: number, z: number): boolean {
    if (y <= 0) return true;
    const id = this.getVoxel(x, y, z);
    if (id === 0) return false;
    return Boolean(this.palette.get(id)?.isStaticAnchor);
  }

  public getVoxelCount(): number {
    return this.totalVoxels;
  }

  public getActiveChunkCount(): number {
    return this.chunks.size;
  }

  private markDirty(cx: number, cy: number, cz: number): void {
    if (cx < 0 || cy < 0 || cz < 0) return;
    if (
      cx >= Math.ceil(this.sx / CHUNK_SIZE) ||
      cy >= Math.ceil(this.sy / CHUNK_SIZE) ||
      cz >= Math.ceil(this.sz / CHUNK_SIZE)
    ) {
      return;
    }
    this.dirtyChunks.add(`${cx},${cy},${cz}`);
  }

  private markDirtyAround(x: number, y: number, z: number): void {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cy = Math.floor(y / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    this.markDirty(cx, cy, cz);
    const lx = x % CHUNK_SIZE;
    const ly = y % CHUNK_SIZE;
    const lz = z % CHUNK_SIZE;
    if (lx === 0) this.markDirty(cx - 1, cy, cz);
    if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cy, cz);
    if (ly === 0) this.markDirty(cx, cy - 1, cz);
    if (ly === CHUNK_SIZE - 1) this.markDirty(cx, cy + 1, cz);
    if (lz === 0) this.markDirty(cx, cy, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cy, cz + 1);
  }

  public rebuildAllDirty(): number {
    if (this.dirtyChunks.size === 0) return 0;
    const list = Array.from(this.dirtyChunks);
    this.dirtyChunks.clear();
    let rebuilt = 0;
    for (const key of list) {
      const [cx, cy, cz] = key.split(',').map(Number);
      this.rebuildChunk(cx, cy, cz);
      rebuilt++;
    }
    return rebuilt;
  }

  private disposeChunkMeshes(entry: ChunkRenderEntry): void {
    for (const m of [entry.solid, entry.metal, entry.glass, entry.emissive]) {
      if (m) {
        m.geometry.dispose();
        entry.group.remove(m);
      }
    }
    entry.solid = undefined;
    entry.metal = undefined;
    entry.glass = undefined;
    entry.emissive = undefined;
  }

  private rebuildChunk(cx: number, cy: number, cz: number): void {
    const key = `${cx},${cy},${cz}`;
    const minX = cx * CHUNK_SIZE;
    const minY = cy * CHUNK_SIZE;
    const minZ = cz * CHUNK_SIZE;
    const maxX = Math.min(this.sx, minX + CHUNK_SIZE);
    const maxY = Math.min(this.sy, minY + CHUNK_SIZE);
    const maxZ = Math.min(this.sz, minZ + CHUNK_SIZE);

    const geos = buildVoxelRegionGeometry(
      minX,
      minY,
      minZ,
      maxX,
      maxY,
      maxZ,
      this.voxelSize,
      (x, y, z) => this.getVoxel(x, y, z),
      this.palette,
      (x, y, z) => this.getScorch(x, y, z),
      0,
      0,
      0
    );

    let entry = this.chunks.get(key);
    if (geos.faceCount === 0) {
      if (entry) {
        this.disposeChunkMeshes(entry);
        this.group.remove(entry.group);
        this.chunks.delete(key);
      }
      return;
    }

    if (!entry) {
      entry = { cx, cy, cz, group: new THREE.Group() };
      this.chunks.set(key, entry);
      this.group.add(entry.group);
    } else {
      this.disposeChunkMeshes(entry);
    }

    if (geos.solid) {
      const m = new THREE.Mesh(geos.solid, this.mats.solid);
      m.castShadow = true;
      m.receiveShadow = true;
      entry.solid = m;
      entry.group.add(m);
    }
    if (geos.metal) {
      const m = new THREE.Mesh(geos.metal, this.mats.metal);
      m.castShadow = true;
      m.receiveShadow = true;
      entry.metal = m;
      entry.group.add(m);
    }
    if (geos.glass) {
      const m = new THREE.Mesh(geos.glass, this.mats.glass);
      entry.glass = m;
      entry.group.add(m);
    }
    if (geos.emissive) {
      const m = new THREE.Mesh(geos.emissive, this.mats.emissive);
      entry.emissive = m;
      entry.group.add(m);
    }
  }

  /** Fast exact Amanatides-Woo 3D DDA voxel raycast */
  public raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDistMeters = 55): VoxelHit | null {
    const s = this.voxelSize;
    let ox = origin.x / s;
    let oy = origin.y / s;
    let oz = origin.z / s;
    const dx = dir.x;
    const dy = dir.y;
    const dz = dir.z;
    const maxV = maxDistMeters / s;

    let x = Math.floor(ox);
    let y = Math.floor(oy);
    let z = Math.floor(oz);

    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
    const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
    const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;

    const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : 1e30;
    const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : 1e30;
    const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : 1e30;

    let tMaxX = dx > 0 ? (x + 1 - ox) * tDeltaX : dx < 0 ? (ox - x) * tDeltaX : 1e30;
    let tMaxY = dy > 0 ? (y + 1 - oy) * tDeltaY : dy < 0 ? (oy - y) * tDeltaY : 1e30;
    let tMaxZ = dz > 0 ? (z + 1 - oz) * tDeltaZ : dz < 0 ? (oz - z) * tDeltaZ : 1e30;

    let nx = 0, ny = 0, nz = 0;
    let dist = 0;

    for (let i = 0; i < 420; i++) {
      if (this.inBounds(x, y, z)) {
        const id = this.data[this.idx(x, y, z)];
        if (id !== 0) {
          return { wx: x, wy: y, wz: z, nx, ny, nz, paletteId: id, distance: dist * s };
        }
      }
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          if (tMaxX > maxV) break;
          x += stepX;
          dist = tMaxX;
          tMaxX += tDeltaX;
          nx = -stepX; ny = 0; nz = 0;
        } else {
          if (tMaxZ > maxV) break;
          z += stepZ;
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          if (tMaxY > maxV) break;
          y += stepY;
          dist = tMaxY;
          tMaxY += tDeltaY;
          nx = 0; ny = -stepY; nz = 0;
        } else {
          if (tMaxZ > maxV) break;
          z += stepZ;
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      }
    }
    return null;
  }

  /**
   * Teardown-style structural integrity collapse!
   * Finds connected voxel components near the blast that are NO LONGER anchored to the ground (y=0/static)
   * and detaches them as rigid-body falling islands.
   */
  public extractFloatingClusters(seeds: Array<[number, number, number]>, maxClusterVoxels = 1400): FloatingCluster[] {
    const visited = new Uint8Array(this.sx * this.sy * this.sz);
    const clusters: FloatingCluster[] = [];

    for (const [sx, sy, sz] of seeds) {
      if (!this.inBounds(sx, sy, sz)) continue;
      const startIdx = this.idx(sx, sy, sz);
      if (visited[startIdx] || this.data[startIdx] === 0) continue;
      if (this.isStaticAnchor(sx, sy, sz)) continue;

      const queue: number[] = [startIdx];
      const component: number[] = [];
      visited[startIdx] = 1;
      let anchored = false;
      let head = 0;

      while (head < queue.length) {
        const cur = queue[head++];
        const y = Math.floor(cur / (this.sx * this.sz));
        const rem = cur - y * this.sx * this.sz;
        const z = Math.floor(rem / this.sx);
        const x = rem - z * this.sx;

        if (this.isStaticAnchor(x, y, z)) {
          anchored = true;
          // Early exit! This component is grounded.
          break;
        }

        component.push(cur);
        if (component.length > maxClusterVoxels) {
          // Very large structure — treat as still grounded/too big for one chunk on mobile
          anchored = true;
          break;
        }

        for (let d = 0; d < 6; d++) {
          const nx = x + DIRS6[d][0];
          const ny = y + DIRS6[d][1];
          const nz = z + DIRS6[d][2];
          if (!this.inBounds(nx, ny, nz)) continue;
          const ni = this.idx(nx, ny, nz);
          if (visited[ni] || this.data[ni] === 0) continue;
          visited[ni] = 1;
          queue.push(ni);
        }
      }

      if (anchored || component.length === 0) continue;

      // Detach this entire floating cluster!
      let minX = this.sx, minY = this.sy, minZ = this.sz;
      let maxX = -1, maxY = -1, maxZ = -1;
      const raw: Array<[number, number, number, number]> = [];
      let sumX = 0, sumY = 0, sumZ = 0;

      for (const ci of component) {
        const y = Math.floor(ci / (this.sx * this.sz));
        const rem = ci - y * this.sx * this.sz;
        const z = Math.floor(rem / this.sx);
        const x = rem - z * this.sx;
        const id = this.data[ci];
        raw.push([x, y, z, id]);
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
        sumX += x + 0.5;
        sumY += y + 0.5;
        sumZ += z + 0.5;
        this.setVoxel(x, y, z, 0, 0);
      }

      const voxels: VoxelTuple[] = raw.map(([x, y, z, id]) => [x - minX, y - minY, z - minZ, id]);
      const n = raw.length;
      clusters.push({
        voxels,
        worldMinX: minX,
        worldMinY: minY,
        worldMinZ: minZ,
        centerWorld: new THREE.Vector3(
          (sumX / n) * this.voxelSize,
          (sumY / n) * this.voxelSize,
          (sumZ / n) * this.voxelSize
        ),
        mass: Math.max(1, n * 0.65),
      });
    }

    return clusters;
  }

  /** Helper: fill an integer box with a palette ID */
  public fillBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, paletteId: number): void {
    const lx0 = Math.max(0, Math.min(x0, x1));
    const lx1 = Math.min(this.sx - 1, Math.max(x0, x1));
    const ly0 = Math.max(0, Math.min(y0, y1));
    const ly1 = Math.min(this.sy - 1, Math.max(y0, y1));
    const lz0 = Math.max(0, Math.min(z0, z1));
    const lz1 = Math.min(this.sz - 1, Math.max(z0, z1));
    for (let y = ly0; y <= ly1; y++) {
      for (let z = lz0; z <= lz1; z++) {
        for (let x = lx0; x <= lx1; x++) {
          this.setVoxel(x, y, z, paletteId, 0);
        }
      }
    }
  }

  /** Check collision against solid non-air voxels at a world-space point */
  public isSolidAtWorld(wx: number, wy: number, wz: number): boolean {
    const vx = Math.floor(wx / this.voxelSize);
    const vy = Math.floor(wy / this.voxelSize);
    const vz = Math.floor(wz / this.voxelSize);
    if (!this.inBounds(vx, vy, vz)) return false;
    return this.data[this.idx(vx, vy, vz)] !== 0;
  }

  /** Find ground height (meters) right beneath world (wx, wz) up to maxWorldY */
  public getSupportY(wx: number, wz: number, startWorldY: number): number {
    const vx = Math.floor(wx / this.voxelSize);
    const vz = Math.floor(wz / this.voxelSize);
    const vyStart = Math.min(this.sy - 1, Math.max(0, Math.floor(startWorldY / this.voxelSize)));
    for (let y = vyStart; y >= 0; y--) {
      if (this.inBounds(vx, y, vz) && this.data[this.idx(vx, y, vz)] !== 0) {
        return (y + 1) * this.voxelSize;
      }
    }
    return this.voxelSize; // top of y=0 slab
  }

  public dispose(): void {
    this.clear();
  }
}
