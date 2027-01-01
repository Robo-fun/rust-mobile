import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const MODEL_MANIFEST = {
  // Animated / Wildlife & NPCs
  bear: 'Black bear by Poly by Google - 56ym_pyVnel.glb',
  wolf: 'Wolf by Quaternius - P1gU3Qkr9r.glb',
  man: 'Man by Quaternius - HMnuH5geEG.glb',
  boar: 'Boar.glb',
  deer: 'Deer.glb',
  horse: 'Horse.glb',
  chicken: 'Chicken.glb',

  // Nature & Gathering
  tree_pine: 'Pine.glb',
  tree_common: 'Tree.glb',
  palm_tree: 'Palm Tree.glb',
  cactus: 'Cactus.glb',
  rock_stone: 'Rock Medium.glb',
  rock_metal: 'Rock Medium-s1OJ3bBzqc.glb',
  rock_sulfur: 'Rock Medium-JQxF95498B.glb',
  plant_hemp: 'Plant.glb',
  pumpkin: 'Pumpkin.glb',
  corn: 'Corn.glb',
  potato: 'Potato.glb',
  berry_bush: 'Berry Bush.glb',
  mushroom: 'Mushroom.glb',
  tall_grass: 'Tall Grass.glb',
  bush: 'Bush.glb',
  fern: 'Fern.glb',
  fallen_log: 'Fallen Log.glb',
  barrel: 'Barrel 1.glb',

  // Props & Monuments
  crate_wood: 'Crate by Quaternius - 3VGWnZPXmG.glb',
  crate_loot: 'Crate 1.glb',
  crate_mil: 'Crate 2.glb',
  broken_car: 'Broken Car by Quaternius - Y67erogmR9.glb',
  m939_truck: 'M939 Truck.glb',
  shipping_container: 'Shipping Container by Clint Chilcott - dlBoC4Wkzp2.glb',
  stone_wall: 'Stone Wall by Quaternius - tdeAOh3LQV.glb',
  cargo_ship: 'Cargo Ship.glb',
  factory_crane: 'Factory Crane.glb',
  canvas_tent: 'Canvas Tent.glb',
  storage_tank: 'Storage Tank.glb',
  ladder: 'Ladder.glb',

  // Deployables & Base
  fire_pit: 'Fire Pit 1.glb',
  table: 'Table 1.glb',
  bedroll: 'Bedroll.glb',
  bed: 'Bed.glb',
  workbench: 'Workbench.glb',
  workbench_anvil: 'Workbench Anvil.glb',
  stove: 'Stove.glb',
  generator: 'Generator.glb',
  solar_panel: 'Solar Panel.glb',
  windmill: 'Windmill.glb',
  battery: 'Battery.glb',
  turret: 'Turret.glb',
  bear_trap: 'Bear Trap.glb',
  spike_trap: 'Spike Trap.glb',
  backpack: 'Backpack.glb',
  ceiling_lamp: 'Ceiling Lamp.glb',

  // Building
  wood_frame: 'Wood Base 1.glb',
  wood_doorway: 'Wood Doorway 1.glb',

  // FPS Weapons, Tools & Medical
  fps_akm: 'Fps Rig AKM.glb',
  fps_glock: 'Fps Rig.glb',
  shotgun: 'Mossberg 590A1.glb',
  axe: 'Axe 1.glb',
  pickaxe: 'Pickaxe 1.glb',
  knife: 'Combat Knife.glb',
  sword: 'Sword.glb',
  bow: 'Bow.glb',
  spear: 'Spear.glb',
  hammer: 'Hammer.glb',
  stone_hammer: 'Stone Hammer.glb',
  torch: 'Torch 1.glb',
  c4: 'C4.glb',
  grenade: 'Grenade.glb',
  bandage: 'Bandage.glb',
  first_aid_kit: 'First Aid Kit.glb',
  health_pack: 'Health.glb',
  gas_can: 'Gas Can.glb',

  // Vehicles, Safe Zones, Offshore & Extra Monuments
  rowboat: 'Rowboat.glb',
  speedboat: 'Speedboat.glb',
  raft: 'Raft.glb',
  green_truck: 'Green Truck.glb',
  flatbed_truck: 'Flatbed Truck.glb',
  vending_machine: 'Vending Machine.glb',
  sat_dish_large: 'Satellite Dish Large.glb',
  sat_dish: 'Satellite Dish.glb',
  rocket_ship: 'Rocket Ship.glb',
  cooling_tower: 'Cooling Tower.glb',
  drilling_rig: 'Drilling Rig.glb',
  shark: 'Shark.glb',
  rail_tank_car: 'Rail Tank Car.glb',
  gondola_rail_car: 'Gondola Rail Car.glb',
  water_tower: 'Water Tower.glb',
  warning_beacon: 'Warning Beacon.glb',
  subway_train: 'Subway Train.glb',
  wooden_fence: 'Wooden Fence.glb',
  iron_fence: 'Iron Fence.glb',
} as const;

export type ModelKey = keyof typeof MODEL_MANIFEST;

export interface AssetLoadProgress {
  loaded: number;
  total: number;
  percent: number;
  currentKey: ModelKey | null;
}

export interface NormalizeOptions {
  targetHeight?: number;
  targetMaxXZ?: number;
  targetMaxDim?: number;
  fitSize?: [number, number, number];
  yawOffset?: number;
  centerXZ?: boolean;
  alignFloor?: boolean;
  castShadow?: boolean;
  receiveShadow?: boolean;
  cloneMaterials?: boolean;
  disableSkinnedCulling?: boolean;
  tintHex?: number;
}

export interface InstancedPartSpec {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  castShadow?: boolean;
  skipTint?: boolean;
}

export type AnimClipCategory =
  | 'idle'
  | 'walk'
  | 'run'
  | 'attack'
  | 'death'
  | 'shoot'
  | 'reload'
  | 'grip';

const _loader = typeof window !== 'undefined' ? new GLTFLoader() : null;
const _gltfCache = new Map<ModelKey, GLTF>();
const _failedKeys = new Set<ModelKey>();
const _animNameCache = new Map<ModelKey, string[]>();
let _preloadPromise: Promise<void> | null = null;
let _lastProgress: AssetLoadProgress = { loaded: 0, total: 0, percent: 0, currentKey: null };
let _assetsReady = false;

const _FOLIAGE_REGEX = /leave|leaf|grass|fern|plant|bush|petal|flower|pine/i;

function getModelUrl(filename: string): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}models/${encodeURIComponent(filename)}`;
}

/**
 * Clean native GLB materials: preserve textures & PBR maps, fix alpha-mapped foliage
 * so cutout leaves never flicker or z-fight on mobile WebGL.
 */
function prepareNativeMaterial(raw: THREE.Material, clone: boolean): THREE.Material {
  const mat = clone ? raw.clone() : raw;
  const std = mat as THREE.MeshStandardMaterial;
  const name = std.name || '';
  if (std.isMeshStandardMaterial) {
    if (_FOLIAGE_REGEX.test(name)) {
      if (std.map && std.transparent) {
        std.alphaTest = 0.45;
        std.transparent = false;
        std.depthWrite = true;
      }
      if (std.map) {
        std.side = THREE.DoubleSide;
      }
      std.envMapIntensity = Math.min(std.envMapIntensity ?? 1, 0.35);
    } else if (/bark|wood|rock|stone|trunk|dirt|rust/i.test(name)) {
      std.envMapIntensity = Math.min(std.envMapIntensity ?? 1, 0.42);
    }
    if (std.map) {
      std.map.colorSpace = THREE.SRGBColorSpace;
    }
  }
  return mat;
}

/** Clean up a loaded GLTF scene's materials once right after load */
function sanitizeLoadedGltf(gltf: GLTF): void {
  const seen = new Set<THREE.Material>();
  gltf.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!seen.has(m)) {
        seen.add(m);
        prepareNativeMaterial(m, false);
      }
    }
  });
}

async function loadSingleModel(key: ModelKey): Promise<void> {
  if (!_loader || _gltfCache.has(key) || _failedKeys.has(key)) return;
  const url = getModelUrl(MODEL_MANIFEST[key]);
  try {
    const gltf = await _loader.loadAsync(url);
    sanitizeLoadedGltf(gltf);
    _gltfCache.set(key, gltf);
    _animNameCache.set(
      key,
      gltf.animations.map((c) => c.name || 'unnamed')
    );
  } catch (err) {
    _failedKeys.add(key);
    console.warn(`[assetLoader] Fallback enabled — failed to load "${key}" (${url}):`, err);
  }
}

/**
 * Preload curated GLB models once with concurrency cap for mobile stability.
 * Emits percentage progress callbacks and gracefully ignores missing/broken files.
 */
export function preloadGameAssets(
  onProgress?: (progress: AssetLoadProgress) => void,
  concurrency = 4
): Promise<void> {
  if (typeof window === 'undefined') {
    _assetsReady = true;
    return Promise.resolve();
  }
  if (_preloadPromise) {
    if (onProgress) onProgress(_lastProgress);
    return _preloadPromise;
  }

  const keys = Object.keys(MODEL_MANIFEST) as ModelKey[];
  const total = keys.length;
  let loaded = 0;
  let cursor = 0;

  _lastProgress = { loaded: 0, total, percent: 0, currentKey: keys[0] ?? null };
  onProgress?.(_lastProgress);

  const worker = async (): Promise<void> => {
    while (cursor < keys.length) {
      const idx = cursor++;
      const key = keys[idx];
      await loadSingleModel(key);
      loaded++;
      _lastProgress = {
        loaded,
        total,
        percent: total > 0 ? Math.round((loaded / total) * 100) : 100,
        currentKey: key,
      };
      onProgress?.(_lastProgress);
    }
  };

  _preloadPromise = Promise.all(
    Array.from({ length: Math.min(concurrency, keys.length) }, () => worker())
  ).then(() => {
    _assetsReady = true;
    _lastProgress = { loaded: total, total, percent: 100, currentKey: null };
    onProgress?.(_lastProgress);
  });

  return _preloadPromise;
}

export function areAssetsLoaded(): boolean {
  return _assetsReady;
}

export function hasModel(key: ModelKey): boolean {
  return _gltfCache.has(key);
}

export function getLoadedModelKeys(): ModelKey[] {
  return Array.from(_gltfCache.keys());
}

export function getModelAnimations(key: ModelKey): string[] {
  return _animNameCache.get(key) ?? [];
}

export function getModelClips(key: ModelKey): THREE.AnimationClip[] {
  return _gltfCache.get(key)?.animations ?? [];
}

/**
 * Clone a cached GLB model using SkeletonUtils.clone (safe for both skinned rigs & static meshes),
 * normalize its scale via Box3, align bottom to min.y = 0, orient forward, and enable shadows.
 * Returns null if the model failed or hasn't finished loading so callers use fallback cleanly.
 */
export function cloneNormalizedModel(
  key: ModelKey,
  opts: NormalizeOptions = {}
): { group: THREE.Group; clips: THREE.AnimationClip[]; size: THREE.Vector3 } | null {
  const gltf = _gltfCache.get(key);
  if (!gltf) return null;

  const {
    targetHeight,
    targetMaxXZ,
    targetMaxDim,
    fitSize,
    yawOffset = 0,
    centerXZ = true,
    alignFloor = true,
    castShadow = true,
    receiveShadow = true,
    cloneMaterials = false,
    disableSkinnedCulling = true,
    tintHex,
  } = opts;

  const wrapper = new THREE.Group();
  const orientGroup = new THREE.Group();
  const cloned = SkeletonUtils.clone(gltf.scene);

  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    if (disableSkinnedCulling && (mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }
    if (cloneMaterials || tintHex !== undefined) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const next = mats.map((m) => {
        const cm = prepareNativeMaterial(m, true);
        if (tintHex !== undefined && (cm as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          (cm as THREE.MeshStandardMaterial).color.multiply(new THREE.Color(tintHex));
        }
        return cm;
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    }
  });

  orientGroup.add(cloned);
  if (yawOffset !== 0) {
    orientGroup.rotation.y = yawOffset;
  }
  wrapper.add(orientGroup);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(orientGroup);
  const rawSize = new THREE.Vector3();
  box.getSize(rawSize);

  if (fitSize) {
    const sx = rawSize.x > 1e-5 ? fitSize[0] / rawSize.x : 1;
    const sy = rawSize.y > 1e-5 ? fitSize[1] / rawSize.y : 1;
    const sz = rawSize.z > 1e-5 ? fitSize[2] / rawSize.z : 1;
    orientGroup.scale.set(sx, sy, sz);
  } else {
    let scale = 1;
    if (targetHeight !== undefined && rawSize.y > 1e-5) {
      scale = targetHeight / rawSize.y;
    } else if (targetMaxXZ !== undefined) {
      const maxXZ = Math.max(rawSize.x, rawSize.z);
      if (maxXZ > 1e-5) scale = targetMaxXZ / maxXZ;
    } else if (targetMaxDim !== undefined) {
      const maxD = Math.max(rawSize.x, rawSize.y, rawSize.z);
      if (maxD > 1e-5) scale = targetMaxDim / maxD;
    }
    orientGroup.scale.setScalar(scale);
  }

  wrapper.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(orientGroup);
  const center = new THREE.Vector3();
  const finalSize = new THREE.Vector3();
  scaledBox.getCenter(center);
  scaledBox.getSize(finalSize);

  if (centerXZ) {
    orientGroup.position.x -= center.x;
    orientGroup.position.z -= center.z;
  }
  if (alignFloor) {
    orientGroup.position.y -= scaledBox.min.y;
  }
  wrapper.updateMatrixWorld(true);

  return { group: wrapper, clips: gltf.animations, size: finalSize };
}

/**
 * Extract baked, Box3-normalized static geometry+material parts from a GLB model
 * so worldBuilder.ts can render thousands of real GLB trees/rocks/plants/barrels
 * in single-draw-call InstancedMeshes with native clean textures.
 */
export function extractInstancedParts(
  key: ModelKey,
  opts: {
    targetHeight?: number;
    targetMaxXZ?: number;
    yawOffset?: number;
    sinkY?: number;
    tintHex?: number;
    castShadow?: boolean;
    skipTint?: boolean;
    cloneMaterial?: boolean;
    onMaterial?: (mat: THREE.Material, index: number) => THREE.Material;
  } = {}
): InstancedPartSpec[] | null {
  const gltf = _gltfCache.get(key);
  if (!gltf) return null;

  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const rawParts: Array<{ geo: THREE.BufferGeometry; mat: THREE.Material }> = [];
  const totalBox = new THREE.Box3();
  const rotMat = opts.yawOffset ? new THREE.Matrix4().makeRotationY(opts.yawOffset) : null;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (Array.isArray(mesh.material)) {
      const matList = mesh.material;
      // Multi-material primitive groups rarely occur in glTF, handle safely
      const groups = mesh.geometry.groups;
      if (groups.length > 0) {
        groups.forEach((grp) => {
          const m = matList[grp.materialIndex ?? 0];
          if (!m) return;
          const g = mesh.geometry.clone();
          g.applyMatrix4(mesh.matrixWorld);
          if (rotMat) g.applyMatrix4(rotMat);
          g.computeBoundingBox();
          if (g.boundingBox) totalBox.union(g.boundingBox);
          rawParts.push({ geo: g, mat: m });
        });
        return;
      }
    }
    const g = mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    if (rotMat) g.applyMatrix4(rotMat);
    g.computeBoundingBox();
    if (g.boundingBox) totalBox.union(g.boundingBox);
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (mat) rawParts.push({ geo: g, mat });
  });

  if (rawParts.length === 0 || totalBox.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  totalBox.getSize(size);
  totalBox.getCenter(center);

  let scale = 1;
  if (opts.targetHeight !== undefined && size.y > 1e-5) {
    scale = opts.targetHeight / size.y;
  } else if (opts.targetMaxXZ !== undefined) {
    const maxXZ = Math.max(size.x, size.z);
    if (maxXZ > 1e-5) scale = opts.targetMaxXZ / maxXZ;
  }

  const sink = opts.sinkY ?? 0;
  const normMatrix = new THREE.Matrix4()
    .makeTranslation(0, -totalBox.min.y * scale - sink, 0)
    .multiply(new THREE.Matrix4().makeScale(scale, scale, scale))
    .multiply(new THREE.Matrix4().makeTranslation(-center.x, 0, -center.z));

  return rawParts.map((rp, idx) => {
    rp.geo.applyMatrix4(normMatrix);
    if (!rp.geo.attributes.normal) {
      rp.geo.computeVertexNormals();
    }
    rp.geo.computeBoundingSphere();

    const shouldClone = opts.cloneMaterial !== false;
    let mat = prepareNativeMaterial(rp.mat, shouldClone || opts.tintHex !== undefined || Boolean(opts.onMaterial));
    if (opts.tintHex !== undefined && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      (mat as THREE.MeshStandardMaterial).color.multiply(new THREE.Color(opts.tintHex));
    }
    if (opts.onMaterial) {
      mat = opts.onMaterial(mat, idx);
    }
    return {
      geo: rp.geo,
      mat,
      castShadow: opts.castShadow ?? true,
      skipTint: opts.skipTint ?? false,
    };
  });
}

/**
 * Match a GLB's embedded animation clip list to logical gameplay states
 * (idle, walk, run, attack, death, shoot, reload, grip).
 */
function findClipForCategory(
  clips: THREE.AnimationClip[],
  cat: AnimClipCategory
): THREE.AnimationClip | null {
  if (clips.length === 0) return null;
  const patterns: Record<AnimClipCategory, RegExp[]> = {
    idle: [/^idle$/i, /\|.*idle$/i, /^static$/i, /idle_2/i, /standing/i, /idle/i],
    walk: [/^walk$/i, /\|.*walk$/i, /walk/i],
    run: [/gallop/i, /^run$/i, /\|.*run$/i, /run/i, /walk/i],
    attack: [/^attack$/i, /\|.*attack$/i, /punch/i, /slash/i, /bite/i, /attack/i],
    death: [/^death$/i, /\|.*death$/i, /die/i, /death/i],
    shoot: [/shoot/i, /fire/i],
    reload: [/reload/i],
    grip: [/grip/i, /idle/i],
  };

  for (const rx of patterns[cat]) {
    // Prefer unprefixed clean clips first if duplicates exist, then armature-prefixed
    const match = clips.find((c) => rx.test(c.name));
    if (match) return match;
  }
  return null;
}

/**
 * Lightweight AnimationMixer controller that smoothly crossfades between embedded GLB clips
 * based on AI or FPS viewmodel state.
 */
export class ModelAnimator {
  public readonly mixer: THREE.AnimationMixer;
  public readonly actions = new Map<AnimClipCategory, THREE.AnimationAction>();
  private currentCat: AnimClipCategory | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private oneShotLock = 0;

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[], startState: AnimClipCategory = 'idle') {
    this.mixer = new THREE.AnimationMixer(root);
    const categories: AnimClipCategory[] = ['idle', 'walk', 'run', 'attack', 'death', 'shoot', 'reload', 'grip'];
    for (const cat of categories) {
      const clip = findClipForCategory(clips, cat);
      if (!clip) continue;
      const action = this.mixer.clipAction(clip);
      if (cat === 'death') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else if (cat === 'attack' || cat === 'shoot' || cat === 'reload') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = false;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.actions.set(cat, action);
    }

    const initial = this.actions.get(startState) ?? this.actions.get('idle');
    if (initial) {
      initial.play();
      this.currentCat = this.actions.get(startState) ? startState : 'idle';
      this.currentAction = initial;
    }
  }

  public hasState(cat: AnimClipCategory): boolean {
    return this.actions.has(cat);
  }

  public play(cat: AnimClipCategory, fadeSec = 0.2, timeScale = 1): void {
    if (this.currentCat === 'death' && cat !== 'death') return;
    if (this.oneShotLock > 0 && cat !== 'death' && cat !== 'attack' && cat !== 'shoot' && cat !== 'reload') {
      return;
    }
    const next = this.actions.get(cat);
    if (!next) return;
    if (this.currentCat === cat && cat !== 'attack' && cat !== 'shoot' && cat !== 'reload') {
      next.timeScale = timeScale;
      return;
    }

    next.reset();
    next.timeScale = timeScale;
    next.setEffectiveWeight(1);
    if (this.currentAction && this.currentAction !== next) {
      next.crossFadeFrom(this.currentAction, fadeSec, false);
    }
    next.play();
    this.currentAction = next;
    this.currentCat = cat;

    if (cat === 'attack' || cat === 'shoot' || cat === 'reload') {
      const dur = next.getClip().duration / Math.max(0.1, timeScale);
      this.oneShotLock = Math.max(0.15, dur * 0.85);
    }
  }

  /** Force reset from death (e.g. when a bot respawns) */
  public resetTo(cat: AnimClipCategory = 'idle'): void {
    this.oneShotLock = 0;
    this.mixer.stopAllAction();
    this.currentCat = null;
    this.currentAction = null;
    this.play(cat, 0.05, 1);
  }

  public update(dt: number): void {
    if (this.oneShotLock > 0) {
      this.oneShotLock = Math.max(0, this.oneShotLock - dt);
    }
    this.mixer.update(dt);
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}
