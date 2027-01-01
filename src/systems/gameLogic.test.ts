import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addItemToSlots,
  calculateArmorStats,
  countItem,
  removeItemFromSlots,
  splitSlot,
  transferSlot,
} from './inventoryUtils';
import {
  calculateRaidDamage,
  calculateUpkeepCost,
  createBuildingPiece,
  findUnstablePieces,
  isSoftSideHit,
  recalculateStability,
  snapBuildingPlacement,
} from './building';
import { appendCombatLog, calculateHitDamage, getRecoilStep } from './combat';
import {
  findBeachSpawn,
  generateMonumentSites,
  getGridLabel,
  getTerrainHeight,
} from '../world/terrainMath';
import { InventorySlot } from '../types/game';

test('inventoryUtils: add, stack, split, transfer, remove', () => {
  const slots: (InventorySlot | null)[] = new Array(6).fill(null);
  const leftover = addItemToSlots(slots, 'wood', 1300);
  assert.equal(leftover, 0);
  assert.equal(countItem(slots, 'wood'), 1300);

  // Split first slot
  assert.equal(splitSlot(slots, 0, 200), true);
  assert.equal(countItem(slots, 'wood'), 1300);

  // Transfer/stack back into slot 0
  const other: (InventorySlot | null)[] = new Array(2).fill(null);
  transferSlot(slots, 0, other, 0);
  assert.equal(other[0]?.itemId, 'wood');
  assert.ok(removeItemFromSlots(slots, 'wood', 100));
  assert.equal(countItem(slots, 'wood') + countItem(other, 'wood'), 1200);
});

test('inventoryUtils: calculateArmorStats caps resistances properly', () => {
  const armor: (InventorySlot | null)[] = [
    { itemId: 'metal_facemask', count: 1 },
    { itemId: 'metal_chestplate', count: 1 },
    { itemId: 'roadsign_kilt', count: 1 },
    { itemId: 'boots', count: 1 },
    { itemId: 'leather_gloves', count: 1 },
    null,
    null,
  ];
  const stats = calculateArmorStats(armor);
  assert.ok(stats.projectile > 0 && stats.projectile <= 85);
  assert.ok(stats.melee > 0 && stats.melee <= 85);
  assert.ok(stats.radiation >= 0 && stats.radiation <= 90);
});

test('building: stability BFS collapses unsupported walls when foundation removed', () => {
  const f = createBuildingPiece('f1', 'foundation', 0, 5, 0, 0, 'stone');
  const w = createBuildingPiece('w1', 'wall', 0, 5, -1.5, 0, 'stone');
  const roof = createBuildingPiece('r1', 'floor', 0, 8, 0, 0, 'stone');
  const list = [f, w, roof];
  recalculateStability(list);
  assert.equal(f.stability, 100);
  assert.ok(w.stability > 50);
  assert.ok(roof.stability > 30);
  assert.equal(findUnstablePieces(list).length, 0);

  // Remove foundation -> wall & roof must collapse
  const after = [w, roof];
  recalculateStability(after);
  assert.equal(findUnstablePieces(after).length, 2);
});

test('building: snapping, soft-side detection, upkeep, raid damage', () => {
  const f = createBuildingPiece('f1', 'foundation', 0, 5, 0, 0, 'wood');
  const snapWall = snapBuildingPlacement(0, 5, -1.4, 'wall', 0, [f]);
  assert.equal(snapWall.supported, true);
  assert.equal(snapWall.z, -1.5);

  assert.equal(isSoftSideHit(0, 0, 0, 0, -2), true);
  assert.equal(isSoftSideHit(0, 0, 0, 0, 2), false);

  const upkeep = calculateUpkeepCost([f]);
  assert.equal(upkeep.length, 1);
  assert.equal(upkeep[0].id, 'wood');
  assert.equal(upkeep[0].count, 20);

  assert.ok(calculateRaidDamage('stone', 'melee', true, 20) > calculateRaidDamage('stone', 'melee', false, 20));
  assert.ok(calculateRaidDamage('wood', 'c4', false) >= 500);
});

test('combat: hitbox multipliers, armor mitigation, recoil, combatlog ring buffer', () => {
  const noArmor = { projectile: 0, melee: 0, explosion: 0, cold: 0, radiation: 0, wet: 0 };
  const halfArmor = { projectile: 50, melee: 0, explosion: 0, cold: 0, radiation: 0, wet: 0 };
  assert.equal(calculateHitDamage(40, 'head', noArmor, 'projectile'), 80);
  assert.equal(calculateHitDamage(40, 'chest', noArmor, 'projectile'), 40);
  assert.equal(calculateHitDamage(40, 'limb', noArmor, 'projectile'), 30);
  assert.equal(calculateHitDamage(40, 'chest', halfArmor, 'projectile'), 20);

  const stand = getRecoilStep('ak47', 2, 1.5, 2.0, false, false);
  const crouch = getRecoilStep('ak47', 2, 1.5, 2.0, true, true);
  assert.ok(Math.abs(crouch.dy) < Math.abs(stand.dy));

  let log: ReturnType<typeof appendCombatLog> = [];
  for (let i = 0; i < 75; i++) {
    log = appendCombatLog(log, {
      timeSec: i,
      attacker: 'Вы',
      target: 'Бот',
      weapon: 'ak47',
      zone: 'chest',
      distance: 15,
      damage: 25,
      oldHp: 100,
      newHp: 75,
      killed: false,
    });
  }
  assert.equal(log.length, 60);
});

import { stepSurvival } from './survival';
import { getRiverMask, WORLD_SIZE, HALF_WORLD } from '../world/terrainMath';
import { PlayerVitals } from '../types/game';

test('terrainMath: deterministic 1560m island, 14 monuments, rivers, grid labels, valid dry beach spawn', () => {
  const sites = generateMonumentSites(2026);
  assert.equal(WORLD_SIZE, 1560);
  assert.equal(sites.length, 14);
  assert.equal(getTerrainHeight(0, 0, 2026, sites), getTerrainHeight(0, 0, 2026, sites));
  assert.equal(getGridLabel(-HALF_WORLD + 10, -HALF_WORLD + 10), 'A1');
  assert.equal(getGridLabel(HALF_WORLD - 10, HALF_WORLD - 10), 'J10');

  // Verify inland lake carved cleanly
  assert.ok(getRiverMask(-175, 85) > 0.9);

  const sp = findBeachSpawn(2026, sites);
  const ground = getTerrainHeight(sp.x, sp.z, 2026, sites);
  assert.ok(ground >= 1.5, `Expected dry spawn, got ${ground}`);
  assert.ok(Number.isFinite(sp.yaw));
});

test('survival: balanced bleed rate does not instant-kill player', () => {
  const v: PlayerVitals = {
    hp: 100,
    maxHp: 100,
    hydration: 150,
    maxHydration: 250,
    calories: 250,
    maxCalories: 500,
    radiation: 0,
    bleeding: 8,
    wet: 0,
    comfort: 0,
    temperature: 20,
    poison: 0,
    oxygen: 100,
  };
  const res = stepSurvival(
    v,
    {
      biome: 'forest',
      timeOfDay: 12,
      weather: 'clear',
      inWater: false,
      underwater: false,
      nearFire: false,
      inShelter: false,
      radiationStrength: 0,
      armor: { projectile: 0, melee: 0, explosion: 0, cold: 0, radiation: 0, wet: 0 },
      sprinting: false,
      godMode: false,
      safeZone: false,
      buildingPrivilege: false,
      buildingBlocked: false,
      craftingCount: 0,
      workbenchLevel: 0,
      ridingHorse: false,
    },
    1.0
  );
  assert.ok(res.vitals.hp > 98, `Expected gentle bleed drain (<2 HP/s), got ${100 - res.vitals.hp}`);
  assert.ok(res.vitals.bleeding < 8, 'Expected bleeding to decay naturally');
});

import { getBaseBiomeTemp, getBiomeAt } from '../world/terrainMath';
import { spawnAnimals } from '../entities/animalsAndAi';

test('temperature: starting beach G7/G8/H8 stays 22-28C day while deep desert hits 38-42C', () => {
  const sites = generateMonumentSites(2026);
  const sp = findBeachSpawn(2026, sites);
  const beachBiome = getBiomeAt(sp.x, sp.z, sp.y, 2026);
  assert.equal(beachBiome, 'beach', `Expected beach biome at spawn (${getGridLabel(sp.x, sp.z)}), got ${beachBiome}`);

  const beachNoon = getBaseBiomeTemp('beach', 14);
  const beachMorning = getBaseBiomeTemp('beach', 10.5);
  assert.ok(beachNoon >= 22 && beachNoon <= 28, `Expected comfortable beach noon temp 22-28C, got ${beachNoon}`);
  assert.ok(beachMorning >= 22 && beachMorning <= 28, `Expected comfortable beach morning temp 22-28C, got ${beachMorning}`);

  const desertNoon = getBaseBiomeTemp('desert', 14);
  assert.ok(desertNoon >= 38 && desertNoon <= 42, `Expected hot desert peak 38-42C, got ${desertNoon}`);
});

test('spawnAnimals: no bears or wolves within 140m of beach spawns or in G7/G8/H8', () => {
  const sites = generateMonumentSites(2026);
  const spawns = [0, 1, 2, 3, 4].map((off) => findBeachSpawn(2026 + off, sites));
  const animals = spawnAnimals(2026, sites);
  for (const ani of animals) {
    if (ani.kind !== 'bear' && ani.kind !== 'wolf') continue;
    const grid = getGridLabel(ani.x, ani.z);
    assert.ok(grid !== 'G7' && grid !== 'G8' && grid !== 'H8', `${ani.kind} spawned in starting beach cell ${grid}`);
    for (const sp of spawns) {
      const dist = Math.hypot(ani.x - sp.x, ani.z - sp.z);
      assert.ok(dist >= 140, `${ani.kind} spawned only ${dist.toFixed(1)}m from player spawn`);
    }
  }
});

