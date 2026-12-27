import { getItem } from '../items/itemDb';
import { ArmorStats, InventorySlot } from '../types/game';

/** Calculate combined armor protection stats from all 7 equipped armor slots */
export function calculateArmorStats(armor: (InventorySlot | null)[]): ArmorStats {
  const stats: ArmorStats = {
    projectile: 0,
    melee: 0,
    explosion: 0,
    cold: 0,
    radiation: 0,
    wet: 0,
  };
  for (const slot of armor) {
    if (!slot) continue;
    const def = getItem(slot.itemId);
    if (!def.armor) continue;
    stats.projectile += def.armor.projectile;
    stats.melee += def.armor.melee;
    stats.explosion += def.armor.explosion;
    stats.cold += def.armor.cold;
    stats.radiation += def.armor.radiation;
    stats.wet += def.armor.wet;
  }
  stats.projectile = Math.min(85, stats.projectile);
  stats.melee = Math.min(85, stats.melee);
  stats.explosion = Math.min(75, stats.explosion);
  stats.radiation = Math.min(90, stats.radiation);
  stats.wet = Math.min(100, stats.wet);
  return stats;
}

/** Count total quantity of itemId across arrays of slots */
export function countItem(slots: (InventorySlot | null)[], itemId: string): number {
  let sum = 0;
  for (const s of slots) {
    if (s && s.itemId === itemId) sum += s.count;
  }
  return sum;
}

/** Add item to slots array, stacking when possible. Returns leftover count. */
export function addItemToSlots(
  slots: (InventorySlot | null)[],
  itemId: string,
  amount: number,
  extra?: Partial<InventorySlot>
): number {
  const def = getItem(itemId);
  let remaining = Math.floor(amount);
  if (remaining <= 0) return 0;

  // Stack into existing slots if stackable
  if (def.maxStack > 1) {
    for (let i = 0; i < slots.length && remaining > 0; i++) {
      const s = slots[i];
      if (s && s.itemId === itemId && s.count < def.maxStack) {
        const take = Math.min(remaining, def.maxStack - s.count);
        s.count += take;
        remaining -= take;
      }
    }
  }

  // Fill empty slots
  for (let i = 0; i < slots.length && remaining > 0; i++) {
    if (!slots[i]) {
      const take = Math.min(remaining, def.maxStack);
      slots[i] = {
        itemId,
        count: take,
        durability: extra?.durability ?? def.maxDurability,
        maxDurability: extra?.maxDurability ?? def.maxDurability,
        ammo: extra?.ammo ?? (def.weapon?.magSize ? def.weapon.magSize : undefined),
        ammoType: extra?.ammoType ?? def.weapon?.ammoType,
        attachments: extra?.attachments ? [...extra.attachments] : undefined,
      };
      remaining -= take;
    }
  }

  return remaining;
}

/** Remove exact count of itemId from slots array. Returns true if full amount was removed. */
export function removeItemFromSlots(
  slots: (InventorySlot | null)[],
  itemId: string,
  amount: number
): boolean {
  if (countItem(slots, itemId) < amount) return false;
  let remaining = amount;
  for (let i = 0; i < slots.length && remaining > 0; i++) {
    const s = slots[i];
    if (s && s.itemId === itemId) {
      const take = Math.min(remaining, s.count);
      s.count -= take;
      remaining -= take;
      if (s.count <= 0) {
        slots[i] = null;
      }
    }
  }
  return true;
}

/** Split slot into an empty slot in targetSlots (or same array) */
export function splitSlot(
  slots: (InventorySlot | null)[],
  index: number,
  splitAmount: number
): boolean {
  const src = slots[index];
  if (!src || src.count <= 1) return false;
  const amount = Math.max(1, Math.min(src.count - 1, Math.floor(splitAmount)));
  const emptyIdx = slots.findIndex((s) => s === null);
  if (emptyIdx === -1) return false;
  src.count -= amount;
  slots[emptyIdx] = { ...src, count: amount };
  return true;
}

/** Move or swap slot between two arrays */
export function transferSlot(
  from: (InventorySlot | null)[],
  fromIdx: number,
  to: (InventorySlot | null)[],
  toIdx: number
): void {
  const src = from[fromIdx];
  if (!src) return;
  const dst = to[toIdx];
  if (!dst) {
    to[toIdx] = src;
    from[fromIdx] = null;
    return;
  }
  const def = getItem(src.itemId);
  if (dst.itemId === src.itemId && def.maxStack > 1 && dst.count < def.maxStack) {
    const space = def.maxStack - dst.count;
    const move = Math.min(space, src.count);
    dst.count += move;
    src.count -= move;
    if (src.count <= 0) from[fromIdx] = null;
    return;
  }
  // Swap
  from[fromIdx] = dst;
  to[toIdx] = src;
}
