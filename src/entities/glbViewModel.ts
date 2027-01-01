import * as THREE from 'three';
import {
  cloneNormalizedModel,
  ModelAnimator,
  type ModelKey,
} from '../engine/assetLoader';
import type { ViewModelAnimInput, ViewModelAnimState } from './viewModelRig';

export interface GlbViewModelRig {
  itemId: string;
  key: ModelKey;
  kind: 'fps_rig' | 'gun' | 'tool' | 'torch' | 'explosive';
  root: THREE.Group;
  inner: THREE.Group;
  animator: ModelAnimator | null;
  torchFlame: THREE.Object3D | null;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  adsPos: THREE.Vector3;
  adsRot: THREE.Euler;
  wasReloading: boolean;
  wasMuzzle: boolean;
}

interface GlbVmSpec {
  key: ModelKey;
  kind: GlbViewModelRig['kind'];
  targetMaxDim: number;
  yawOffset: number;
  basePos: [number, number, number];
  baseRot: [number, number, number];
  adsPos: [number, number, number];
  adsRot: [number, number, number];
}

const ITEM_VM_MAP: Record<string, GlbVmSpec> = {
  // Animated FPS Rifle Rig (AKM) — near=0.01 prevents clipping!
  ak47: {
    key: 'fps_akm',
    kind: 'fps_rig',
    targetMaxDim: 1.02,
    yawOffset: Math.PI / 2,
    basePos: [0.16, -0.22, -0.44],
    baseRot: [0.02, 0.03, 0],
    adsPos: [0.0, -0.155, -0.36],
    adsRot: [0, 0, 0],
  },
  lr300: {
    key: 'fps_akm',
    kind: 'fps_rig',
    targetMaxDim: 1.0,
    yawOffset: Math.PI / 2,
    basePos: [0.16, -0.22, -0.44],
    baseRot: [0.02, 0.03, 0],
    adsPos: [0.0, -0.155, -0.36],
    adsRot: [0, 0, 0],
  },
  sar: {
    key: 'fps_akm',
    kind: 'fps_rig',
    targetMaxDim: 1.0,
    yawOffset: Math.PI / 2,
    basePos: [0.16, -0.22, -0.44],
    baseRot: [0.02, 0.03, 0],
    adsPos: [0.0, -0.155, -0.36],
    adsRot: [0, 0, 0],
  },

  // Animated FPS Pistol Rig (Glock 19)
  sap: {
    key: 'fps_glock',
    kind: 'fps_rig',
    targetMaxDim: 0.78,
    yawOffset: Math.PI / 2,
    basePos: [0.14, -0.22, -0.4],
    baseRot: [0.02, 0.02, 0],
    adsPos: [0.0, -0.15, -0.34],
    adsRot: [0, 0, 0],
  },
  revolver: {
    key: 'fps_glock',
    kind: 'fps_rig',
    targetMaxDim: 0.78,
    yawOffset: Math.PI / 2,
    basePos: [0.14, -0.22, -0.4],
    baseRot: [0.02, 0.02, 0],
    adsPos: [0.0, -0.15, -0.34],
    adsRot: [0, 0, 0],
  },
  python: {
    key: 'fps_glock',
    kind: 'fps_rig',
    targetMaxDim: 0.82,
    yawOffset: Math.PI / 2,
    basePos: [0.14, -0.22, -0.42],
    baseRot: [0.02, 0.02, 0],
    adsPos: [0.0, -0.15, -0.35],
    adsRot: [0, 0, 0],
  },

  // Shotgun (static Mossberg 590A1)
  pump_shotgun: {
    key: 'shotgun',
    kind: 'gun',
    targetMaxDim: 0.92,
    yawOffset: Math.PI / 2,
    basePos: [0.22, -0.2, -0.48],
    baseRot: [0.03, 0.06, 0],
    adsPos: [0.0, -0.135, -0.42],
    adsRot: [0, 0, 0],
  },
  double_barrel: {
    key: 'shotgun',
    kind: 'gun',
    targetMaxDim: 0.86,
    yawOffset: Math.PI / 2,
    basePos: [0.22, -0.2, -0.46],
    baseRot: [0.03, 0.06, 0],
    adsPos: [0.0, -0.135, -0.4],
    adsRot: [0, 0, 0],
  },
  waterpipe: {
    key: 'shotgun',
    kind: 'gun',
    targetMaxDim: 0.82,
    yawOffset: Math.PI / 2,
    basePos: [0.22, -0.2, -0.44],
    baseRot: [0.03, 0.06, 0],
    adsPos: [0.0, -0.135, -0.38],
    adsRot: [0, 0, 0],
  },

  // Melee Tools
  stone_hatchet: {
    key: 'axe',
    kind: 'tool',
    targetMaxDim: 0.56,
    yawOffset: Math.PI / 2,
    basePos: [0.29, -0.34, -0.42],
    baseRot: [0.2, -0.35, 0.14],
    adsPos: [0.29, -0.34, -0.42],
    adsRot: [0.2, -0.35, 0.14],
  },
  metal_hatchet: {
    key: 'axe',
    kind: 'tool',
    targetMaxDim: 0.58,
    yawOffset: Math.PI / 2,
    basePos: [0.29, -0.34, -0.42],
    baseRot: [0.2, -0.35, 0.14],
    adsPos: [0.29, -0.34, -0.42],
    adsRot: [0.2, -0.35, 0.14],
  },
  salvaged_axe: {
    key: 'axe',
    kind: 'tool',
    targetMaxDim: 0.62,
    yawOffset: Math.PI / 2,
    basePos: [0.29, -0.34, -0.44],
    baseRot: [0.2, -0.35, 0.14],
    adsPos: [0.29, -0.34, -0.44],
    adsRot: [0.2, -0.35, 0.14],
  },
  stone_pickaxe: {
    key: 'pickaxe',
    kind: 'tool',
    targetMaxDim: 0.6,
    yawOffset: Math.PI / 2,
    basePos: [0.3, -0.34, -0.44],
    baseRot: [0.22, -0.32, 0.16],
    adsPos: [0.3, -0.34, -0.44],
    adsRot: [0.22, -0.32, 0.16],
  },
  metal_pickaxe: {
    key: 'pickaxe',
    kind: 'tool',
    targetMaxDim: 0.62,
    yawOffset: Math.PI / 2,
    basePos: [0.3, -0.34, -0.44],
    baseRot: [0.22, -0.32, 0.16],
    adsPos: [0.3, -0.34, -0.44],
    adsRot: [0.22, -0.32, 0.16],
  },
  salvaged_icepick: {
    key: 'pickaxe',
    kind: 'tool',
    targetMaxDim: 0.6,
    yawOffset: Math.PI / 2,
    basePos: [0.3, -0.34, -0.44],
    baseRot: [0.22, -0.32, 0.16],
    adsPos: [0.3, -0.34, -0.44],
    adsRot: [0.22, -0.32, 0.16],
  },
  bone_knife: {
    key: 'knife',
    kind: 'tool',
    targetMaxDim: 0.44,
    yawOffset: 0,
    basePos: [0.26, -0.28, -0.38],
    baseRot: [0.35, -0.28, 0.18],
    adsPos: [0.26, -0.28, -0.38],
    adsRot: [0.35, -0.28, 0.18],
  },
  machete: {
    key: 'knife',
    kind: 'tool',
    targetMaxDim: 0.56,
    yawOffset: 0,
    basePos: [0.26, -0.28, -0.4],
    baseRot: [0.35, -0.28, 0.18],
    adsPos: [0.26, -0.28, -0.4],
    adsRot: [0.35, -0.28, 0.18],
  },
  salvaged_sword: {
    key: 'sword',
    kind: 'tool',
    targetMaxDim: 0.72,
    yawOffset: 0,
    basePos: [0.28, -0.32, -0.44],
    baseRot: [0.32, -0.26, 0.18],
    adsPos: [0.28, -0.32, -0.44],
    adsRot: [0.32, -0.26, 0.18],
  },
  salvaged_cleaver: {
    key: 'sword',
    kind: 'tool',
    targetMaxDim: 0.62,
    yawOffset: 0,
    basePos: [0.28, -0.32, -0.42],
    baseRot: [0.34, -0.28, 0.2],
    adsPos: [0.28, -0.32, -0.42],
    adsRot: [0.34, -0.28, 0.2],
  },

  // Primitive Weapons & Tools (Bow, Spear, Hammer, Rock)
  bow_hunting: {
    key: 'bow',
    kind: 'tool',
    targetMaxDim: 0.85,
    yawOffset: Math.PI / 2,
    basePos: [0.18, -0.42, -0.48],
    baseRot: [0.08, -0.15, 0.08],
    adsPos: [0.06, -0.4, -0.44],
    adsRot: [0.05, 0, 0.15],
  },
  bow_compound: {
    key: 'bow',
    kind: 'tool',
    targetMaxDim: 0.88,
    yawOffset: Math.PI / 2,
    basePos: [0.18, -0.42, -0.48],
    baseRot: [0.08, -0.15, 0.08],
    adsPos: [0.06, -0.4, -0.44],
    adsRot: [0.05, 0, 0.15],
  },
  crossbow: {
    key: 'bow',
    kind: 'gun',
    targetMaxDim: 0.82,
    yawOffset: Math.PI / 2,
    basePos: [0.18, -0.24, -0.48],
    baseRot: [0.05, 0, Math.PI / 2],
    adsPos: [0.0, -0.18, -0.42],
    adsRot: [0.0, 0, Math.PI / 2],
  },
  spear_wood: {
    key: 'spear',
    kind: 'tool',
    targetMaxDim: 1.05,
    yawOffset: 0,
    basePos: [0.32, -0.48, -0.46],
    baseRot: [0.85, -0.18, 0.08],
    adsPos: [0.32, -0.48, -0.46],
    adsRot: [0.85, -0.18, 0.08],
  },
  spear_stone: {
    key: 'spear',
    kind: 'tool',
    targetMaxDim: 1.08,
    yawOffset: 0,
    basePos: [0.32, -0.48, -0.46],
    baseRot: [0.85, -0.18, 0.08],
    adsPos: [0.32, -0.48, -0.46],
    adsRot: [0.85, -0.18, 0.08],
  },
  hammer: {
    key: 'hammer',
    kind: 'tool',
    targetMaxDim: 0.48,
    yawOffset: Math.PI / 2,
    basePos: [0.28, -0.32, -0.4],
    baseRot: [0.22, -0.3, 0.14],
    adsPos: [0.28, -0.32, -0.4],
    adsRot: [0.22, -0.3, 0.14],
  },
  rock: {
    key: 'stone_hammer',
    kind: 'tool',
    targetMaxDim: 0.44,
    yawOffset: Math.PI / 2,
    basePos: [0.28, -0.32, -0.38],
    baseRot: [0.24, -0.32, 0.14],
    adsPos: [0.28, -0.32, -0.38],
    adsRot: [0.24, -0.32, 0.14],
  },

  // Torch, Explosives & Medical
  torch: {
    key: 'torch',
    kind: 'torch',
    targetMaxDim: 0.56,
    yawOffset: 0,
    basePos: [0.28, -0.36, -0.44],
    baseRot: [-0.22, 0.1, 0.08],
    adsPos: [0.28, -0.36, -0.44],
    adsRot: [-0.22, 0.1, 0.08],
  },
  c4: {
    key: 'c4',
    kind: 'explosive',
    targetMaxDim: 0.28,
    yawOffset: 0,
    basePos: [0.22, -0.22, -0.42],
    baseRot: [-0.3, 0.35, 0],
    adsPos: [0.22, -0.22, -0.42],
    adsRot: [-0.3, 0.35, 0],
  },
  beancan: {
    key: 'grenade',
    kind: 'explosive',
    targetMaxDim: 0.22,
    yawOffset: 0,
    basePos: [0.22, -0.26, -0.38],
    baseRot: [0.1, 0.3, 0.1],
    adsPos: [0.22, -0.26, -0.38],
    adsRot: [0.1, 0.3, 0.1],
  },
  satchel: {
    key: 'c4',
    kind: 'explosive',
    targetMaxDim: 0.3,
    yawOffset: 0,
    basePos: [0.22, -0.24, -0.42],
    baseRot: [-0.25, 0.32, 0],
    adsPos: [0.22, -0.24, -0.42],
    adsRot: [-0.25, 0.32, 0],
  },
  bandage: {
    key: 'bandage',
    kind: 'explosive',
    targetMaxDim: 0.22,
    yawOffset: 0,
    basePos: [0.2, -0.24, -0.36],
    baseRot: [0.2, 0.4, 0],
    adsPos: [0.2, -0.24, -0.36],
    adsRot: [0.2, 0.4, 0],
  },
  medkit: {
    key: 'first_aid_kit',
    kind: 'explosive',
    targetMaxDim: 0.28,
    yawOffset: 0,
    basePos: [0.22, -0.26, -0.4],
    baseRot: [-0.15, 0.35, 0],
    adsPos: [0.22, -0.26, -0.4],
    adsRot: [-0.15, 0.35, 0],
  },
  syringe: {
    key: 'health_pack',
    kind: 'explosive',
    targetMaxDim: 0.24,
    yawOffset: 0,
    basePos: [0.2, -0.26, -0.38],
    baseRot: [0.1, 0.3, 0],
    adsPos: [0.2, -0.26, -0.38],
    adsRot: [0.1, 0.3, 0],
  },
};

export function tryBuildGlbViewModel(itemId: string): GlbViewModelRig | null {
  const spec = ITEM_VM_MAP[itemId];
  if (!spec) return null;

  const built = cloneNormalizedModel(spec.key, {
    targetMaxDim: spec.targetMaxDim,
    yawOffset: spec.yawOffset,
    centerXZ: true,
    alignFloor: true,
    castShadow: false,
    receiveShadow: true,
    cloneMaterials: true,
    disableSkinnedCulling: true,
  });
  if (!built) return null;

  // Ensure every material inside the viewmodel has reasonable depth & culling for near=0.01 camera
  built.group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;
  });

  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(built.group);
  root.add(inner);

  let torchFlame: THREE.Object3D | null = null;
  if (spec.kind === 'torch') {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.16, 6),
      new THREE.MeshBasicMaterial({ color: 0xffa638, transparent: true, opacity: 0.92 })
    );
    flame.position.set(0, spec.targetMaxDim + 0.06, 0);
    built.group.add(flame);
    torchFlame = flame;
  }

  const animator = built.clips.length > 0 ? new ModelAnimator(built.group, built.clips, 'idle') : null;

  const basePos = new THREE.Vector3(...spec.basePos);
  const baseRot = new THREE.Euler(...spec.baseRot, 'YXZ');
  const adsPos = new THREE.Vector3(...spec.adsPos);
  const adsRot = new THREE.Euler(...spec.adsRot, 'YXZ');

  // Slight offset so tools/torches pivot comfortably around their grip handle
  if (spec.kind === 'fps_rig' || spec.kind === 'gun') {
    built.group.position.set(0, -built.size.y * 0.45, 0);
  }

  inner.position.copy(basePos);
  inner.rotation.copy(baseRot);

  return {
    itemId,
    key: spec.key,
    kind: spec.kind,
    root,
    inner,
    animator,
    torchFlame,
    basePos,
    baseRot,
    adsPos,
    adsRot,
    wasReloading: false,
    wasMuzzle: false,
  };
}

export function updateGlbViewModel(
  rig: GlbViewModelRig,
  state: ViewModelAnimState,
  input: ViewModelAnimInput
): void {
  const { dt, timeSec, moveSpeed, bobPhase, isAds, isSprinting, lookDeltaX, lookDeltaY } = input;

  // Smooth spring sway from camera look
  const targetSwayX = THREE.MathUtils.clamp(-lookDeltaX * 0.00055, -0.045, 0.045);
  const targetSwayY = THREE.MathUtils.clamp(lookDeltaY * 0.00045, -0.035, 0.035);
  state.swayX = THREE.MathUtils.damp(state.swayX, targetSwayX, 11, dt);
  state.swayY = THREE.MathUtils.damp(state.swayY, targetSwayY, 11, dt);

  // ADS blend (safely clamp minimum Z distance from near=0.01 camera!)
  const allowAds = rig.kind === 'fps_rig' || rig.kind === 'gun';
  const targetAds = allowAds && isAds && !input.reloading && !isSprinting ? 1 : 0;
  state.adsBlend = THREE.MathUtils.damp(state.adsBlend, targetAds, 14, dt);

  // Walking / breathing bob
  const moveFactor = Math.min(1, moveSpeed / 5.5) * (1 - state.adsBlend * 0.8);
  const bobX = Math.sin(bobPhase * 0.5) * 0.012 * moveFactor;
  const bobY = Math.abs(Math.sin(bobPhase)) * -0.014 * moveFactor + Math.sin(timeSec * 1.9) * 0.003;

  // Base interpolated pose
  const px = THREE.MathUtils.lerp(rig.basePos.x, rig.adsPos.x, state.adsBlend);
  const py = THREE.MathUtils.lerp(rig.basePos.y, rig.adsPos.y, state.adsBlend);
  const pz = THREE.MathUtils.lerp(rig.basePos.z, rig.adsPos.z, state.adsBlend);
  const rx = THREE.MathUtils.lerp(rig.baseRot.x, rig.adsRot.x, state.adsBlend);
  const ry = THREE.MathUtils.lerp(rig.baseRot.y, rig.adsRot.y, state.adsBlend);
  const rz = THREE.MathUtils.lerp(rig.baseRot.z, rig.adsRot.z, state.adsBlend);

  // Equip raise, sprint tilt, recoil kick, and melee swing
  const equipDrop = -input.equipProgress * 0.24;
  const sprintRotX = isSprinting && !allowAds ? -0.18 : isSprinting ? -0.22 : 0;
  const sprintRotY = isSprinting && allowAds ? -0.35 : 0;
  const recoilZ = input.recoilImpulse * 0.055;
  const recoilRotX = input.recoilImpulse * 0.085;

  let swingRx = 0;
  let swingRy = 0;
  let swingZ = 0;
  if (input.swingActive && rig.kind === 'tool') {
    const p = 1 - input.swingProgress; // 0 -> 1
    if (p < 0.28) {
      const t = p / 0.28;
      swingRx = -0.35 * t;
      swingRy = -0.18 * t;
    } else if (p < 0.56) {
      const t = (p - 0.28) / 0.28;
      swingRx = THREE.MathUtils.lerp(-0.35, 1.05, t);
      swingRy = THREE.MathUtils.lerp(-0.18, 0.28, t);
      swingZ = -0.14 * t;
    } else {
      const t = (p - 0.56) / 0.44;
      swingRx = THREE.MathUtils.lerp(1.05, 0, t);
      swingRy = THREE.MathUtils.lerp(0.28, 0, t);
      swingZ = THREE.MathUtils.lerp(-0.14, 0, t);
    }
  }

  // Clamp z <= -0.28 so camera (near=0.01) NEVER clips inside the receiver or hands
  const finalZ = Math.min(-0.28, pz + recoilZ + swingZ);
  rig.inner.position.set(px + bobX + state.swayX, py + bobY + state.swayY + equipDrop, finalZ);
  rig.inner.rotation.set(rx + recoilRotX + sprintRotX + swingRx, ry + sprintRotY + swingRy, rz - state.swayX * 0.6);

  // Embedded GLB animations for Fps Rig AKM / Glock
  if (rig.animator) {
    if (input.reloading && !rig.wasReloading) {
      rig.animator.play('reload', 0.12, 1.0);
    } else if (input.muzzleVisible && !rig.wasMuzzle && !input.reloading) {
      rig.animator.play('shoot', 0.04, 1.35);
    } else if (!input.reloading && !input.muzzleVisible) {
      rig.animator.play('idle', 0.2, 1.0);
    }
    rig.animator.update(dt);
  }
  rig.wasReloading = input.reloading;
  rig.wasMuzzle = input.muzzleVisible;

  if (rig.torchFlame) {
    const f = 0.88 + Math.sin(timeSec * 19) * 0.14 + Math.cos(timeSec * 31) * 0.1;
    rig.torchFlame.scale.set(1, f, 1);
  }
}
