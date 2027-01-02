import * as THREE from 'three';
import { buildVoxelRegionGeometry, SharedVoxelMaterials } from './mesher';
import { VoxelPalette } from './palette';
import { BoneKeyframe, Vec3Tuple, VoxelAnimClip, VoxelAssetDoc, VoxelBoneDef } from './types';

const DEG2RAD = Math.PI / 180;

export interface BoneRuntime {
  def: VoxelBoneDef;
  pivotGroup: THREE.Group; // placed at bone.pivot relative to parent; animated rot/pos live here
  meshGroup: THREE.Group; // contains voxel meshes for this bone
  jointMarker: THREE.Mesh; // glowing pivot sphere for Editor overlay
  parentLine?: THREE.Line; // line connecting parent joint -> this joint
  currentRot: Vec3Tuple; // degrees
  currentPos: Vec3Tuple; // voxels
}

export class VoxelRigInstance {
  public readonly root = new THREE.Group();
  public readonly skeletonOverlay = new THREE.Group();
  public readonly bones = new Map<string, BoneRuntime>();
  public readonly boneOrder: BoneRuntime[] = [];

  private jointGeo = new THREE.SphereGeometry(0.048, 10, 8);
  private lineMatDefault = new THREE.LineBasicMaterial({
    color: 0xffd166,
    depthTest: false,
    transparent: true,
    opacity: 0.92,
  });
  private lineMatSelected = new THREE.LineBasicMaterial({
    color: 0x38f2ff,
    depthTest: false,
    transparent: true,
    opacity: 1.0,
  });
  private selectedBoneId: string | null = null;
  private activeClipId: string | null = null;
  private animTime = 0;

  constructor(
    public doc: VoxelAssetDoc,
    private readonly palette: VoxelPalette,
    private readonly mats: SharedVoxelMaterials,
    showSkeleton = false
  ) {
    this.skeletonOverlay.visible = showSkeleton;
    this.root.add(this.skeletonOverlay);
    this.rebuildAllBones();
    if (doc.clips.length > 0) {
      this.activeClipId = doc.clips[0].id;
      this.applyClipTime(this.activeClipId, 0);
    }
  }

  public setShowSkeleton(show: boolean): void {
    this.skeletonOverlay.visible = show;
    if (show) this.updateSkeletonOverlay();
  }

  public setSelectedBone(boneId: string | null): void {
    this.selectedBoneId = boneId;
    for (const br of this.boneOrder) {
      const sel = br.def.id === boneId;
      (br.jointMarker.material as THREE.MeshBasicMaterial).color.setHex(sel ? 0x38f2ff : 0xffb703);
      br.jointMarker.scale.setScalar(sel ? 1.45 : 1.0);
      if (br.parentLine) {
        br.parentLine.material = sel ? this.lineMatSelected : this.lineMatDefault;
      }
    }
  }

  public getActiveClip(): VoxelAnimClip | null {
    if (!this.activeClipId) return this.doc.clips[0] ?? null;
    return this.doc.clips.find((c) => c.id === this.activeClipId) ?? this.doc.clips[0] ?? null;
  }

  public setActiveClip(clipId: string): void {
    this.activeClipId = clipId;
    this.animTime = 0;
    this.applyClipTime(clipId, 0);
  }

  public update(dt: number, speed = 1): void {
    const clip = this.getActiveClip();
    if (!clip || clip.duration <= 0) return;
    this.animTime += dt * speed;
    if (clip.loop) {
      this.animTime = this.animTime % clip.duration;
    } else if (this.animTime > clip.duration) {
      this.animTime = clip.duration;
    }
    this.applyClipTime(clip.id, this.animTime);
  }

  public getAnimTime(): number {
    return this.animTime;
  }

  public applyClipTime(clipId: string, time: number): void {
    const clip = this.doc.clips.find((c) => c.id === clipId);
    if (!clip) return;
    this.activeClipId = clipId;
    this.animTime = time;

    // Reset all bones to rest
    for (const br of this.boneOrder) {
      this.setBoneTransform(br, [0, 0, 0], [0, 0, 0]);
    }

    for (const track of clip.tracks) {
      const br = this.bones.get(track.boneId);
      if (!br || track.keys.length === 0) continue;
      const sampled = sampleTrack(track.keys, time);
      this.setBoneTransform(br, sampled.rot, sampled.pos);
    }

    if (this.skeletonOverlay.visible) {
      this.updateSkeletonOverlay();
    }
  }

  public setBoneTransform(br: BoneRuntime, rotDeg: Vec3Tuple, posVox: Vec3Tuple): void {
    br.currentRot = [rotDeg[0], rotDeg[1], rotDeg[2]];
    br.currentPos = [posVox[0], posVox[1], posVox[2]];
    const s = this.doc.voxelSize;
    br.pivotGroup.position.set(
      (br.def.pivot[0] + posVox[0]) * s,
      (br.def.pivot[1] + posVox[1]) * s,
      (br.def.pivot[2] + posVox[2]) * s
    );
    br.pivotGroup.rotation.set(
      rotDeg[0] * DEG2RAD,
      rotDeg[1] * DEG2RAD,
      rotDeg[2] * DEG2RAD,
      'XYZ'
    );
  }

  public rebuildAllBones(): void {
    // Clear previous bone hierarchy & markers
    for (const br of this.boneOrder) {
      this.disposeMeshGroup(br.meshGroup);
      (br.jointMarker.material as THREE.Material).dispose();
      this.skeletonOverlay.remove(br.jointMarker);
      if (br.parentLine) {
        br.parentLine.geometry.dispose();
        this.skeletonOverlay.remove(br.parentLine);
      }
      if (br.pivotGroup.parent) br.pivotGroup.parent.remove(br.pivotGroup);
    }
    this.bones.clear();
    this.boneOrder.length = 0;

    // 1. Create pivot groups
    for (const def of this.doc.bones) {
      const pivotGroup = new THREE.Group();
      pivotGroup.name = `bone_${def.id}`;
      const meshGroup = new THREE.Group();
      meshGroup.userData.boneId = def.id;
      pivotGroup.add(meshGroup);

      const jMat = new THREE.MeshBasicMaterial({
        color: def.id === this.selectedBoneId ? 0x38f2ff : 0xffb703,
        depthTest: false,
        transparent: true,
        opacity: 0.95,
      });
      const jointMarker = new THREE.Mesh(this.jointGeo, jMat);
      jointMarker.renderOrder = 999;
      jointMarker.userData.boneId = def.id;
      jointMarker.userData.isJointMarker = true;
      jointMarker.scale.setScalar(def.id === this.selectedBoneId ? 1.45 : 1.0);
      this.skeletonOverlay.add(jointMarker);

      const br: BoneRuntime = {
        def,
        pivotGroup,
        meshGroup,
        jointMarker,
        currentRot: [0, 0, 0],
        currentPos: [0, 0, 0],
      };
      this.bones.set(def.id, br);
      this.boneOrder.push(br);
    }

    // 2. Link parent/child hierarchy + bone connector lines
    const s = this.doc.voxelSize;
    for (const br of this.boneOrder) {
      const parent = br.def.parentId ? this.bones.get(br.def.parentId) : null;
      if (parent) {
        parent.pivotGroup.add(br.pivotGroup);
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(),
          new THREE.Vector3(),
        ]);
        const line = new THREE.Line(
          lineGeo,
          br.def.id === this.selectedBoneId ? this.lineMatSelected : this.lineMatDefault
        );
        line.renderOrder = 998;
        br.parentLine = line;
        this.skeletonOverlay.add(line);
      } else {
        this.root.add(br.pivotGroup);
      }
      br.pivotGroup.position.set(br.def.pivot[0] * s, br.def.pivot[1] * s, br.def.pivot[2] * s);
      this.rebuildBoneMesh(br.def.id);
    }

    if (this.skeletonOverlay.visible) {
      this.updateSkeletonOverlay();
    }
  }

  public rebuildBoneMesh(boneId: string): void {
    const br = this.bones.get(boneId);
    if (!br) return;
    this.disposeMeshGroup(br.meshGroup);
    if (br.def.voxels.length === 0) return;

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const map = new Map<string, number>();
    for (const [x, y, z, id] of br.def.voxels) {
      map.set(`${x},${y},${z}`, id);
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }

    const off = br.def.voxelOffset ?? [0, 0, 0];
    const geos = buildVoxelRegionGeometry(
      minX,
      minY,
      minZ,
      maxX + 1,
      maxY + 1,
      maxZ + 1,
      this.doc.voxelSize,
      (x, y, z) => map.get(`${x},${y},${z}`) ?? 0,
      this.palette,
      undefined,
      -off[0],
      -off[1],
      -off[2]
    );

    const addPart = (geo: THREE.BufferGeometry | null, mat: THREE.Material, cast: boolean) => {
      if (!geo) return;
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = cast;
      m.receiveShadow = cast;
      m.userData.boneId = boneId;
      br.meshGroup.add(m);
    };
    addPart(geos.solid, this.mats.solid, true);
    addPart(geos.metal, this.mats.metal, true);
    addPart(geos.glass, this.mats.glass, false);
    addPart(geos.emissive, this.mats.emissive, false);
  }

  public updateSkeletonOverlay(): void {
    this.root.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();

    for (const br of this.boneOrder) {
      br.pivotGroup.getWorldPosition(pB);
      pB.applyMatrix4(invRoot);
      br.jointMarker.position.copy(pB);

      if (br.parentLine && br.def.parentId) {
        const parent = this.bones.get(br.def.parentId);
        if (parent) {
          parent.pivotGroup.getWorldPosition(pA);
          pA.applyMatrix4(invRoot);
          const posAttr = br.parentLine.geometry.attributes.position as THREE.BufferAttribute;
          posAttr.setXYZ(0, pA.x, pA.y, pA.z);
          posAttr.setXYZ(1, pB.x, pB.y, pB.z);
          posAttr.needsUpdate = true;
        }
      }
    }
  }

  /** Get all bone voxel meshes for raycasting in the 3D Editor */
  public getRaycastTargets(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const br of this.boneOrder) {
      br.meshGroup.children.forEach((c) => out.push(c));
    }
    return out;
  }

  /** Convert a world-space point into integer local voxel coords inside a bone */
  public worldToBoneVoxel(boneId: string, worldPt: THREE.Vector3): Vec3Tuple | null {
    const br = this.bones.get(boneId);
    if (!br) return null;
    br.pivotGroup.updateMatrixWorld(true);
    const local = worldPt.clone();
    br.pivotGroup.worldToLocal(local);
    const s = this.doc.voxelSize;
    const off = br.def.voxelOffset ?? [0, 0, 0];
    return [
      Math.floor(local.x / s - off[0]),
      Math.floor(local.y / s - off[1]),
      Math.floor(local.z / s - off[2]),
    ];
  }

  public getTotalVoxels(): number {
    let sum = 0;
    for (const b of this.doc.bones) sum += b.voxels.length;
    return sum;
  }

  /** Fast exact solid collision test against every non-air voxel of every animated bone */
  public isSolidAtWorld(wx: number, wy: number, wz: number, padMeters = 0.16): boolean {
    // Quick root bounding sphere reject
    const dx = wx - this.root.position.x;
    const dy = wy - this.root.position.y;
    const dz = wz - this.root.position.z;
    if (dx * dx + dz * dz > 3.2 || dy < -0.5 || dy > 3.2) return false;

    const s = this.doc.voxelSize;
    const pt = new THREE.Vector3(wx, wy, wz);
    const local = new THREE.Vector3();
    for (const br of this.boneOrder) {
      if (br.def.voxels.length === 0) continue;
      br.pivotGroup.updateMatrixWorld(true);
      local.copy(pt);
      br.pivotGroup.worldToLocal(local);
      const off = br.def.voxelOffset ?? [0, 0, 0];
      const lx = local.x / s - off[0];
      const ly = local.y / s - off[1];
      const lz = local.z / s - off[2];
      const padV = padMeters / s;
      for (let i = 0; i < br.def.voxels.length; i++) {
        const v = br.def.voxels[i];
        if (v[3] === 0) continue; // skip explicit air voxels
        if (
          lx >= v[0] - padV && lx <= v[0] + 1 + padV &&
          ly >= v[1] - padV && ly <= v[1] + 1 + padV &&
          lz >= v[2] - padV && lz <= v[2] + 1 + padV
        ) {
          return true;
        }
      }
    }
    return false;
  }

  /** Save the current rotation & position of ALL bones as one named Control Point at `time` */
  public captureFullPoseAt(clipId: string, time: number): number {
    const clip = this.doc.clips.find((c) => c.id === clipId);
    if (!clip) return 0;
    const tRounded = Math.round(time * 20) / 20;
    let added = 0;
    for (const br of this.boneOrder) {
      if (br.def.id === 'root') continue;
      let track = clip.tracks.find((tr) => tr.boneId === br.def.id);
      if (!track) {
        track = { boneId: br.def.id, keys: [] };
        clip.tracks.push(track);
      }
      const keyRot: Vec3Tuple = [
        Math.round(br.currentRot[0] * 10) / 10,
        Math.round(br.currentRot[1] * 10) / 10,
        Math.round(br.currentRot[2] * 10) / 10,
      ];
      const keyPos: Vec3Tuple = [
        Math.round(br.currentPos[0] * 100) / 100,
        Math.round(br.currentPos[1] * 100) / 100,
        Math.round(br.currentPos[2] * 100) / 100,
      ];
      const existing = track.keys.find((k) => Math.abs(k.time - tRounded) <= 0.03);
      if (existing) {
        existing.rot = keyRot;
        existing.pos = keyPos;
      } else {
        track.keys.push({ time: tRounded, rot: keyRot, pos: keyPos });
        track.keys.sort((a, b) => a.time - b.time);
      }
      added++;
    }
    return added;
  }

  /**
   * "DLSS-style" Catmull-Rom cubic spline baker!
   * Takes sparse user control points (e.g. 5–10 poses) and generates smooth dense keyframes
   * across every animated bone track so motion looks silky-smooth & editable frame-by-frame.
   */
  public smoothBakeClip(clipId: string, stepSec = 0.05): number {
    const clip = this.doc.clips.find((c) => c.id === clipId);
    if (!clip || clip.duration <= 0) return 0;

    const frameCount = Math.max(4, Math.min(80, Math.round(clip.duration / stepSec)));
    let totalKeys = 0;

    for (const track of clip.tracks) {
      if (track.keys.length < 2) {
        totalKeys += track.keys.length;
        continue;
      }
      const sorted = [...track.keys].sort((a, b) => a.time - b.time);
      const baked: BoneKeyframe[] = [];
      for (let i = 0; i <= frameCount; i++) {
        const t = Math.min(clip.duration, Math.round(((i / frameCount) * clip.duration) * 100) / 100);
        const sampled = sampleTrackCatmullRom(sorted, t, clip.loop, clip.duration);
        baked.push({
          time: t,
          rot: [
            Math.round(sampled.rot[0] * 10) / 10,
            Math.round(sampled.rot[1] * 10) / 10,
            Math.round(sampled.rot[2] * 10) / 10,
          ],
          pos: [
            Math.round(sampled.pos[0] * 100) / 100,
            Math.round(sampled.pos[1] * 100) / 100,
            Math.round(sampled.pos[2] * 100) / 100,
          ],
        });
      }
      track.keys = baked;
      totalKeys += baked.length;
    }

    this.applyClipTime(clipId, this.animTime);
    return totalKeys;
  }

  private disposeMeshGroup(g: THREE.Group): void {
    for (let i = g.children.length - 1; i >= 0; i--) {
      const m = g.children[i] as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      g.remove(m);
    }
  }

  public dispose(): void {
    for (const br of this.boneOrder) {
      this.disposeMeshGroup(br.meshGroup);
      (br.jointMarker.material as THREE.Material).dispose();
      if (br.parentLine) br.parentLine.geometry.dispose();
    }
    this.jointGeo.dispose();
    this.lineMatDefault.dispose();
    this.lineMatSelected.dispose();
  }
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleTrackCatmullRom(
  sorted: BoneKeyframe[],
  time: number,
  loop: boolean,
  duration: number
): { rot: Vec3Tuple; pos: Vec3Tuple } {
  const n = sorted.length;
  if (n === 1) {
    return { rot: [...sorted[0].rot], pos: sorted[0].pos ? [...sorted[0].pos] : [0, 0, 0] };
  }
  let idx = 0;
  for (let i = 0; i < n - 1; i++) {
    if (time >= sorted[i].time && time <= sorted[i + 1].time) {
      idx = i;
      break;
    }
    if (time > sorted[n - 1].time) idx = n - 1;
  }
  const k1 = sorted[idx];
  const k2 = sorted[Math.min(n - 1, idx + 1)];
  const k0 = idx > 0 ? sorted[idx - 1] : loop && n > 2 ? sorted[n - 2] : k1;
  const k3 = idx + 2 < n ? sorted[idx + 2] : loop && n > 2 ? sorted[1] : k2;

  const span = Math.max(0.0001, k2.time - k1.time || duration);
  const t = Math.max(0, Math.min(1, (time - k1.time) / span));

  const p0 = k0.pos ?? [0, 0, 0];
  const p1 = k1.pos ?? [0, 0, 0];
  const p2 = k2.pos ?? [0, 0, 0];
  const p3 = k3.pos ?? [0, 0, 0];

  return {
    rot: [
      catmullRom(k0.rot[0], k1.rot[0], k2.rot[0], k3.rot[0], t),
      catmullRom(k0.rot[1], k1.rot[1], k2.rot[1], k3.rot[1], t),
      catmullRom(k0.rot[2], k1.rot[2], k2.rot[2], k3.rot[2], t),
    ],
    pos: [
      catmullRom(p0[0], p1[0], p2[0], p3[0], t),
      catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      catmullRom(p0[2], p1[2], p2[2], p3[2], t),
    ],
  };
}

/** Sample keyframe track with smooth cubic interpolation + quaternion slerp for angles */
function sampleTrack(keys: BoneKeyframe[], time: number): { rot: Vec3Tuple; pos: Vec3Tuple } {
  const sorted = keys.length > 1 ? [...keys].sort((a, b) => a.time - b.time) : keys;
  if (time <= sorted[0].time) {
    return {
      rot: [...sorted[0].rot],
      pos: sorted[0].pos ? [...sorted[0].pos] : [0, 0, 0],
    };
  }
  const last = sorted[sorted.length - 1];
  if (time >= last.time) {
    return {
      rot: [...last.rot],
      pos: last.pos ? [...last.pos] : [0, 0, 0],
    };
  }

  let k0 = sorted[0];
  let k1 = sorted[1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (time >= sorted[i].time && time <= sorted[i + 1].time) {
      k0 = sorted[i];
      k1 = sorted[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, k1.time - k0.time);
  const t = smoothstep((time - k0.time) / span);

  const q0 = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(k0.rot[0] * DEG2RAD, k0.rot[1] * DEG2RAD, k0.rot[2] * DEG2RAD, 'XYZ')
  );
  const q1 = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(k1.rot[0] * DEG2RAD, k1.rot[1] * DEG2RAD, k1.rot[2] * DEG2RAD, 'XYZ')
  );
  q0.slerp(q1, t);
  const e = new THREE.Euler().setFromQuaternion(q0, 'XYZ');

  const p0 = k0.pos ?? [0, 0, 0];
  const p1 = k1.pos ?? [0, 0, 0];

  return {
    rot: [e.x / DEG2RAD, e.y / DEG2RAD, e.z / DEG2RAD],
    pos: [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, p0[2] + (p1[2] - p0[2]) * t],
  };
}
