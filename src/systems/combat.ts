import { ArmorStats, CombatLogEntry, HitZone } from '../types/game';

/** Calculate final hit damage using Rust hitbox multipliers and armor mitigation */
export function calculateHitDamage(
  baseDamage: number,
  zone: HitZone,
  armor: ArmorStats,
  kind: 'projectile' | 'melee' | 'explosion' = 'projectile'
): number {
  const zoneMult = zone === 'head' ? 2.0 : zone === 'limb' ? 0.75 : 1.0;
  const resistPct =
    kind === 'explosion' ? armor.explosion : kind === 'melee' ? armor.melee : armor.projectile;
  const dmg = baseDamage * zoneMult * (1 - Math.min(0.85, resistPct / 100));
  return Math.max(1, Math.round(dmg * 10) / 10);
}

/** Deterministic weapon recoil kick pattern (AK/SAR/Thompson style) */
export function getRecoilStep(
  itemId: string,
  shotIndex: number,
  baseX: number,
  baseY: number,
  crouching: boolean,
  hasHoloOrLaser: boolean
): { dx: number; dy: number } {
  const crouchMult = crouching ? 0.58 : 1.0;
  const attachMult = hasHoloOrLaser ? 0.78 : 1.0;
  let dirX = 1;
  if (itemId === 'ak47') {
    // Classic S-curve sway
    dirX = shotIndex < 4 ? 0.3 : shotIndex < 10 ? -0.9 : shotIndex < 18 ? 0.85 : -0.5;
  } else {
    dirX = shotIndex % 2 === 0 ? 0.5 : -0.5;
  }
  return {
    dx: baseX * dirX * crouchMult * attachMult,
    dy: baseY * (0.85 + Math.sin(shotIndex * 0.6) * 0.15) * crouchMult * attachMult,
  };
}

/** Push a combatlog entry into a bounded ring buffer (max 60 entries) */
export function appendCombatLog(
  log: CombatLogEntry[],
  entry: Omit<CombatLogEntry, 'id'>
): CombatLogEntry[] {
  const nextId = log.length > 0 ? log[log.length - 1].id + 1 : 1;
  const next = [...log, { ...entry, id: nextId }];
  return next.length > 60 ? next.slice(next.length - 60) : next;
}
