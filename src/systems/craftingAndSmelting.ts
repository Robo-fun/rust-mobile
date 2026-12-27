import { getItem } from '../items/itemDb';
import { DeployableState, WireConnection } from '../types/game';
import { addItemToSlots, removeItemFromSlots } from './inventoryUtils';

/** Step furnace/campfire/oil refinery smelting in the background */
export function tickSmelter(dep: DeployableState, dt: number, rainExposed: boolean): void {
  if (!dep.active || !dep.inventory) return;
  if (dep.type === 'campfire' && rainExposed) {
    dep.active = false;
    return;
  }

  const speedMult = dep.type === 'large_furnace' ? 3.2 : 1.0;

  // Check fuel (wood)
  const hasWood = dep.inventory.some((s) => s && s.itemId === 'wood' && s.count > 0);
  if (!hasWood) {
    dep.active = false;
    return;
  }

  dep.fuelBurnTimer = (dep.fuelBurnTimer ?? 0) + dt * speedMult;
  if (dep.fuelBurnTimer >= 2.0) {
    dep.fuelBurnTimer -= 2.0;
    removeItemFromSlots(dep.inventory, 'wood', 1);
    if (Math.random() < 0.75) {
      addItemToSlots(dep.inventory, 'charcoal', 1);
    }
  }

  // Smelt ores / crude oil / meat
  dep.smeltTimer = (dep.smeltTimer ?? 0) + dt * speedMult;
  if (dep.smeltTimer >= 2.2) {
    dep.smeltTimer -= 2.2;
    for (const s of dep.inventory) {
      if (!s) continue;
      const def = getItem(s.itemId);
      if (def.isSmeltable) {
        if (dep.type === 'oil_refinery' && s.itemId !== 'crude_oil') continue;
        if (dep.type === 'campfire' && s.itemId !== 'raw_meat') continue;
        removeItemFromSlots(dep.inventory, s.itemId, 1);
        addItemToSlots(dep.inventory, def.isSmeltable.output, def.isSmeltable.ratio);
        break;
      }
    }
  }
}

/** Step monument Recycler processing components into scrap/metal/cloth/HQM */
export function tickRecycler(dep: DeployableState, dt: number): boolean {
  if (!dep.active || !dep.inventory) return false;
  dep.progress = (dep.progress ?? 0) + dt;
  if (dep.progress < 3.0) return false;
  dep.progress = 0;

  for (let i = 0; i < 6; i++) {
    const s = dep.inventory[i];
    if (!s) continue;
    const def = getItem(s.itemId);
    if (def.recycleYield && def.recycleYield.length > 0) {
      removeItemFromSlots(dep.inventory, s.itemId, 1);
      for (const y of def.recycleYield) {
        addItemToSlots(dep.inventory, y.id, y.count);
      }
      return true;
    }
  }
  dep.active = false;
  return false;
}

/** Calculate electric power flow (rW) across connected deployables */
export function computeElectricPower(
  deployables: DeployableState[],
  wires: WireConnection[],
  timeOfDay: number,
  dt: number
): Map<string, { powerIn: number; powered: boolean }> {
  const map = new Map<string, DeployableState>();
  const state = new Map<string, { powerIn: number; powered: boolean }>();
  const sunFactor = Math.max(0, Math.sin(((timeOfDay - 6) / 12) * Math.PI));

  for (const d of deployables) {
    map.set(d.id, d);
    state.set(d.id, { powerIn: 0, powered: false });
  }

  // Pass 1: generators & batteries supply outputs
  for (const d of deployables) {
    let out = 0;
    if (d.type === 'solar_panel') out = Math.round(20 * sunFactor);
    else if (d.type === 'wind_turbine') out = Math.round(Math.min(100, 25 + Math.max(0, d.y) * 2.5));
    else if (d.type === 'generator' && d.active) out = 40;
    else if (d.type === 'battery' && (d.energy ?? 0) > 1) out = 25;

    if (out <= 0) continue;
    const outs = wires.filter((w) => w.fromId === d.id);
    if (outs.length === 0) continue;
    const share = Math.floor(out / outs.length);

    for (const w of outs) {
      const target = map.get(w.toId);
      const st = state.get(w.toId);
      if (!target || !st) continue;
      st.powerIn += share;
      if (target.type === 'switch' && !target.active) continue;
      if (target.type === 'battery') {
        target.energy = Math.min(1000, (target.energy ?? 0) + share * dt);
        st.powered = true;
      } else {
        const req = getItem(target.type).electricPower?.consumes ?? 1;
        st.powered = st.powerIn >= req;
      }
      if (d.type === 'battery') {
        d.energy = Math.max(0, (d.energy ?? 0) - share * dt * 0.5);
      }
    }
  }

  return state;
}
