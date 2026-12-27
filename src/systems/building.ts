import {
  BUILDING_TIER_MAX_HP,
  BuildingMaterialTier,
  BuildingPieceState,
  BuildingPieceType,
} from '../types/game';

export const BUILD_GRID = 3.0; // standard Rust foundation width = 3m
export const WALL_HEIGHT = 3.0;

/** Resource cost to place/upgrade a building piece to a tier */
export function getUpgradeCost(
  tier: BuildingMaterialTier
): { itemId: string; count: number } {
  switch (tier) {
    case 'twig':
      return { itemId: 'wood', count: 10 };
    case 'wood':
      return { itemId: 'wood', count: 200 };
    case 'stone':
      return { itemId: 'stone', count: 300 };
    case 'metal':
      return { itemId: 'metal_frag', count: 200 };
    case 'armored':
      return { itemId: 'hqm', count: 25 };
  }
}

/** 24-hour upkeep cost per building piece (standard Rust base 10% fraction) */
export function calculateUpkeepCost(pieces: BuildingPieceState[]): Array<{ id: string; count: number }> {
  const totals: Record<string, number> = {};
  for (const p of pieces) {
    if (p.tier === 'twig') continue;
    const base = getUpgradeCost(p.tier);
    const daily = Math.ceil(base.count * 0.1);
    totals[base.itemId] = (totals[base.itemId] ?? 0) + daily;
  }
  return Object.entries(totals).map(([id, count]) => ({ id, count }));
}

/** Compute building stability (0..100%) using BFS from foundations */
export function recalculateStability(pieces: BuildingPieceState[]): void {
  const byId = new Map<string, BuildingPieceState>();
  const queue: BuildingPieceState[] = [];

  for (const p of pieces) {
    byId.set(p.id, p);
    if (p.type === 'foundation' || p.type === 'foundation_tri' || p.type === 'foundation_steps') {
      p.stability = 100;
      queue.push(p);
    } else {
      p.stability = 0;
    }
  }

  // BFS propagation based on proximity & elevation
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const other of pieces) {
      if (other.stability >= cur.stability) continue;
      const dx = Math.abs(other.x - cur.x);
      const dz = Math.abs(other.z - cur.z);
      const horiz = Math.hypot(dx, dz);
      const dy = other.y - cur.y;

      let nextStab = 0;
      // Directly stacked above (vertical support)
      if (horiz < 2.2 && dy > 0.4 && dy <= WALL_HEIGHT + 0.5) {
        nextStab = Math.max(0, cur.stability - (other.type.includes('wall') ? 8 : 12));
      } else if (horiz < BUILD_GRID + 0.7 && Math.abs(dy) < 0.8) {
        // Horizontal cantilever (floors/roofs)
        nextStab = Math.max(0, cur.stability - 22);
      } else if (horiz < 2.1 && Math.abs(dy) <= 1.8 && cur.type.includes('foundation')) {
        // Wall mounted directly on foundation edge
        nextStab = 92;
      }

      if (nextStab > other.stability && nextStab >= 12) {
        other.stability = nextStab;
        queue.push(other);
      }
    }
  }
}

/** Return pieces that collapsed due to stability === 0 */
export function findUnstablePieces(pieces: BuildingPieceState[]): BuildingPieceState[] {
  return pieces.filter((p) => p.stability <= 0);
}

/** Snap candidate placement to grid and nearby sockets */
export function snapBuildingPlacement(
  hitX: number,
  hitY: number,
  hitZ: number,
  pieceType: BuildingPieceType,
  rotY: number,
  existing: BuildingPieceState[]
): { x: number; y: number; z: number; rotY: number; supported: boolean } {
  const isFoundation =
    pieceType === 'foundation' || pieceType === 'foundation_tri' || pieceType === 'foundation_steps';
  const isWall = pieceType.startsWith('wall');
  const isFloor = pieceType.startsWith('floor') || pieceType === 'roof';

  // First try snapping to existing foundations/walls within 3.6m
  let bestDist = 3.8;
  let snapped: { x: number; y: number; z: number; rotY: number; supported: boolean } | null = null;

  for (const p of existing) {
    const d = Math.hypot(hitX - p.x, hitZ - p.z);
    if (d > bestDist + 2) continue;

    if (isFoundation && (p.type === 'foundation' || p.type === 'foundation_tri')) {
      const dirs = [
        [BUILD_GRID, 0],
        [-BUILD_GRID, 0],
        [0, BUILD_GRID],
        [0, -BUILD_GRID],
      ];
      for (const [ox, oz] of dirs) {
        const tx = p.x + ox;
        const tz = p.z + oz;
        const td = Math.hypot(hitX - tx, hitZ - tz);
        if (td < bestDist) {
          bestDist = td;
          snapped = { x: tx, y: p.y, z: tz, rotY, supported: true };
        }
      }
    } else if (isWall && (p.type === 'foundation' || p.type === 'floor')) {
      const half = BUILD_GRID / 2;
      const edges: Array<[number, number, number]> = [
        [0, -half, 0],
        [0, half, Math.PI],
        [-half, 0, Math.PI / 2],
        [half, 0, -Math.PI / 2],
      ];
      for (const [ox, oz, edgeRot] of edges) {
        const tx = p.x + ox;
        const tz = p.z + oz;
        const td = Math.hypot(hitX - tx, hitZ - tz);
        if (td < bestDist) {
          bestDist = td;
          snapped = { x: tx, y: p.y, z: tz, rotY: edgeRot, supported: true };
        }
      }
    } else if (isFloor) {
      if (p.type.startsWith('wall') && Math.abs(hitY - (p.y + WALL_HEIGHT)) < 2.5) {
        const tx = Math.round(hitX / BUILD_GRID) * BUILD_GRID;
        const tz = Math.round(hitZ / BUILD_GRID) * BUILD_GRID;
        const td = Math.hypot(hitX - p.x, hitZ - p.z);
        if (td < bestDist) {
          bestDist = td;
          snapped = { x: tx, y: p.y + WALL_HEIGHT, z: tz, rotY, supported: true };
        }
      }
      if ((p.type === 'floor' || p.type === 'foundation') && Math.abs(hitY - p.y) < 2.0) {
        const dirs = [
          [BUILD_GRID, 0],
          [-BUILD_GRID, 0],
          [0, BUILD_GRID],
          [0, -BUILD_GRID],
        ];
        for (const [ox, oz] of dirs) {
          const tx = p.x + ox;
          const tz = p.z + oz;
          const td = Math.hypot(hitX - tx, hitZ - tz);
          if (td < bestDist) {
            bestDist = td;
            snapped = { x: tx, y: p.y, z: tz, rotY, supported: true };
          }
        }
      }
    } else if (pieceType === 'stairs_l' && (p.type === 'foundation' || p.type === 'floor')) {
      if (d < bestDist) {
        bestDist = d;
        snapped = { x: p.x, y: p.y, z: p.z, rotY, supported: true };
      }
    }
  }

  if (snapped) return snapped;

  // Free placement for foundations
  if (isFoundation) {
    return { x: hitX, y: hitY - 0.15, z: hitZ, rotY, supported: true };
  }

  return { x: hitX, y: hitY, z: hitZ, rotY, supported: false };
}

/** Determine if damage hit comes from soft side (interior) of a wall */
export function isSoftSideHit(
  wallX: number,
  wallZ: number,
  wallRotY: number,
  attackerX: number,
  attackerZ: number
): boolean {
  // Local +Z is hard side (exterior), local -Z is soft side (interior)
  const fx = Math.sin(wallRotY);
  const fz = Math.cos(wallRotY);
  const dx = attackerX - wallX;
  const dz = attackerZ - wallZ;
  return dx * fx + dz * fz < 0;
}

/** Balanced Rust raid damage against building tiers */
export function calculateRaidDamage(
  tier: BuildingMaterialTier,
  weaponKind: 'c4' | 'satchel' | 'beancan' | 'rocket' | 'inc_rocket' | 'exp_ammo' | 'flame' | 'melee',
  softSide: boolean,
  baseDamage = 20
): number {
  const table: Record<BuildingMaterialTier, Record<typeof weaponKind, number>> = {
    twig: { c4: 500, satchel: 500, beancan: 200, rocket: 500, inc_rocket: 500, exp_ammo: 100, flame: 60, melee: 40 },
    wood: { c4: 500, satchel: 125, beancan: 30, rocket: 250, inc_rocket: 200, exp_ammo: 8, flame: 35, melee: baseDamage * 0.45 },
    stone: { c4: 275, satchel: 55, beancan: 14, rocket: 138, inc_rocket: 8, exp_ammo: 4, flame: 0, melee: softSide ? baseDamage * 0.35 : baseDamage * 0.04 },
    metal: { c4: 275, satchel: 44, beancan: 10, rocket: 138, inc_rocket: 5, exp_ammo: 3, flame: 0, melee: softSide ? baseDamage * 0.15 : 0 },
    armored: { c4: 260, satchel: 40, beancan: 8, rocket: 135, inc_rocket: 3, exp_ammo: 2.5, flame: 0, melee: softSide ? baseDamage * 0.08 : 0 },
  };
  let dmg = table[tier][weaponKind];
  if (softSide && (weaponKind === 'melee' || weaponKind === 'exp_ammo')) {
    dmg *= 1.35;
  }
  return Math.max(0, dmg);
}

export function getNextUpgradeTier(current: BuildingMaterialTier): BuildingMaterialTier | null {
  const order: BuildingMaterialTier[] = ['twig', 'wood', 'stone', 'metal', 'armored'];
  const idx = order.indexOf(current);
  if (idx === -1 || idx >= order.length - 1) return null;
  return order[idx + 1];
}

export function createBuildingPiece(
  id: string,
  type: BuildingPieceType,
  x: number,
  y: number,
  z: number,
  rotY: number,
  tier: BuildingMaterialTier = 'twig',
  ownerId = 'player',
  now = Date.now(),
  isAi = false
): BuildingPieceState {
  const maxHp = BUILDING_TIER_MAX_HP[tier];
  return {
    id,
    type,
    tier,
    x,
    y,
    z,
    rotY,
    hp: maxHp,
    maxHp,
    stability: type.startsWith('foundation') ? 100 : 0,
    placedAt: now,
    lastDamagedAt: 0,
    ownerId,
    tcId: null,
    isAi,
  };
}
