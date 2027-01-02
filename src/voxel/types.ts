export type VoxelMaterialKind =
  | 'concrete'
  | 'brick'
  | 'wood'
  | 'metal'
  | 'glass'
  | 'emissive'
  | 'foliage'
  | 'organic'
  | 'explosive';

export interface PaletteEntry {
  id: number; // 1..255 (0 = air)
  name: string;
  hex: string;
  r: number; // 0..1 linear-ish sRGB byte normalized
  g: number;
  b: number;
  material: VoxelMaterialKind;
  strength: number; // blast resistance (0.25 glass .. 2.2 metal)
  isStaticAnchor?: boolean; // ground plane anchor
  isAir?: boolean; // explicit air voxel (slot 0)
  noiseAmt?: number; // subtle per-voxel brightness grain (0..0.12)
}

export type ToolKind = 'rpg' | 'rifle' | 'c4' | 'hammer' | 'build' | 'inspect';
export type AppMode = 'play' | 'editor';
export type EditorTab = 'voxel' | 'rig';
export type EditorPaintTool = 'add' | 'erase' | 'paint' | 'pick';

export type Vec3Tuple = [number, number, number];

/** Single voxel entry in a bone or model: [localX, localY, localZ, paletteId] */
export type VoxelTuple = [number, number, number, number];

/** AI- & Human-readable hierarchical bone definition */
export interface VoxelBoneDef {
  id: string;
  name: string;
  parentId: string | null;
  /** Joint pivot position in bone's parent space (voxel units) */
  pivot: Vec3Tuple;
  /** Resting visual offset of this bone's voxel grid relative to its pivot */
  voxelOffset?: Vec3Tuple;
  /** Voxels belonging to this rigid bone segment */
  voxels: VoxelTuple[];
}

export interface BoneKeyframe {
  /** Keyframe timestamp in seconds */
  time: number;
  /** Euler rotation in degrees [rx, ry, rz] (XYZ) */
  rot: Vec3Tuple;
  /** Optional local translation offset in voxel units [px, py, pz] */
  pos?: Vec3Tuple;
}

export interface VoxelAnimTrack {
  boneId: string;
  keys: BoneKeyframe[];
}

export interface VoxelAnimClip {
  id: string;
  name: string;
  duration: number;
  loop: boolean;
  tracks: VoxelAnimTrack[];
}

/** Complete self-contained rigged & animated voxel asset JSON document */
export interface VoxelAssetDoc {
  id: string;
  name: string;
  kind: 'character' | 'creature' | 'weapon' | 'prop';
  voxelSize: number; // meters per voxel (e.g., 0.14m)
  bones: VoxelBoneDef[];
  clips: VoxelAnimClip[];
}

export interface VoxelHit {
  wx: number; // world voxel coord
  wy: number;
  wz: number;
  nx: number; // hit face normal
  ny: number;
  nz: number;
  paletteId: number;
  distance: number;
}

export interface EngineSnapshot {
  mode: AppMode;
  tool: ToolKind;
  fps: number;
  hp: number;
  maxHp: number;
  damageFlash: number;
  lastFallDamage: number;
  isFullscreen: boolean;
  voxelCount: number;
  activeChunks: number;
  debrisCount: number;
  c4Count: number;
  lastDestroyCount: number;
  buildPaletteId: number;
  buildMaterial: VoxelMaterialKind;
  inspectInfo: {
    x: number;
    y: number;
    z: number;
    name: string;
    hex: string;
    material: VoxelMaterialKind;
    strength: number;
    scorch: number;
  } | null;
  pointerLocked: boolean;
  contextLost: boolean;
  // Editor state
  editorTab: EditorTab;
  editorAssetId: string;
  editorAssetList: Array<{ id: string; name: string; kind: VoxelAssetDoc['kind'] }>;
  editorBoneId: string;
  editorBones: Array<{ id: string; name: string; parentId: string | null; pivot: Vec3Tuple; voxelCount: number }>;
  editorPaintTool: EditorPaintTool;
  editorColorHex: string;
  editorMaterial: VoxelMaterialKind;
  editorSymmetryX: boolean;
  editorShowBones: boolean;
  editorClipId: string;
  editorClips: Array<{ id: string; name: string; duration: number; loop: boolean }>;
  editorClipDuration: number;
  editorTime: number;
  editorPlaying: boolean;
  editorSpeed: number;
  editorBoneRot: Vec3Tuple;
  editorBonePos: Vec3Tuple;
  editorHasKeyAtTime: boolean;
  editorKeyframeTimes: number[];
  editorTotalKeys: number;
  editorSavedAt: number | null;
  editorCanUndo: boolean;
  editorCanRedo: boolean;
  editorVoxelTotal: number;
}
