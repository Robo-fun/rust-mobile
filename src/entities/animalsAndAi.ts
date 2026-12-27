import * as THREE from 'three';
import {
  BuildingPieceState,
  DeployableState,
  GameDifficulty,
  MonumentInfo,
} from '../types/game';
import { createBuildingPiece, recalculateStability } from '../systems/building';
import { createRng } from '../world/noise';
import { findBeachSpawn, getBiomeAt, getGridLabel, getTerrainHeight, MonumentSite } from '../world/terrainMath';
import { AnimalKind, AnimalRig, buildAnimalRig } from './animalRig';
import { buildHumanoidMesh } from './proceduralModels';

export interface AnimalEntity {
  id: string;
  kind: AnimalKind;
  mesh: THREE.Group;
  rig: AnimalRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  state: 'idle' | 'wander' | 'flee' | 'warn' | 'chase' | 'dead';
  timer: number;
  targetYaw: number;
  attackCooldown: number;
  warnTimer: number;
  provoked: boolean;
  animPhase: number;
  attackAnim: number;
  deathAnim: number;
  warnedOnce?: boolean;
  ridden?: boolean;
  despawnAt?: number;
}

export interface BotEntity {
  id: string;
  name: string;
  role: 'scientist' | 'survivor';
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  fireCooldown: number;
  alive: boolean;
  respawnAt: number;
}

export function spawnAnimals(seed: number, sites: MonumentSite[]): AnimalEntity[] {
  const rng = createRng(seed + 777);
  const kinds: AnimalKind[] = ['chicken', 'boar', 'deer', 'wolf', 'bear', 'horse'];
  const list: AnimalEntity[] = [];
  const counts: Record<AnimalKind, number> = { chicken: 7, boar: 6, deer: 6, wolf: 5, bear: 3, horse: 5 };
  const hps: Record<AnimalKind, number> = { chicken: 25, boar: 100, deer: 75, wolf: 120, bear: 250, horse: 180 };

  const isInsideMonument = (x: number, z: number, pad: number) =>
    sites.some((m) => Math.hypot(x - m.x, z - m.z) < m.radius + pad);

  const spawnPoints = [0, 1, 2, 3, 4].map((offset) => findBeachSpawn(seed + offset, sites));
  const isNearPlayerSpawn = (x: number, z: number, minRadius: number) =>
    spawnPoints.some((sp) => Math.hypot(x - sp.x, z - sp.z) < minRadius);
  const isStartingBeachCell = (x: number, z: number) => {
    const g = getGridLabel(x, z);
    return g === 'G7' || g === 'G8' || g === 'H8';
  };

  let id = 1;
  for (const kind of kinds) {
    const isPredator = kind === 'bear' || kind === 'wolf';
    for (let i = 0; i < counts[kind]; i++) {
      let x = 0, z = 0, y = 0;
      let found = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        const tx = (rng() - 0.5) * 1020;
        const tz = (rng() - 0.5) * 1020;
        if (isInsideMonument(tx, tz, isPredator ? 32 : 18)) continue;
        if (isPredator && (isNearPlayerSpawn(tx, tz, 140) || isStartingBeachCell(tx, tz))) continue;
        const ty = getTerrainHeight(tx, tz, seed, sites);
        if (ty <= (isPredator ? 5.8 : 2.4)) continue;
        if (isPredator && getBiomeAt(tx, tz, ty, seed) === 'beach') continue;
        x = tx;
        z = tz;
        y = ty;
        found = true;
        break;
      }
      if (!found) continue;
      const rig = buildAnimalRig(kind);
      const mesh = rig.root;
      mesh.position.set(x, y, z);
      mesh.userData.entityType = 'animal';
      mesh.userData.entityId = `ani_${id}`;
      mesh.userData.rig = rig;
      list.push({
        id: `ani_${id}`,
        kind,
        mesh,
        rig,
        x, y, z,
        yaw: rng() * Math.PI * 2,
        hp: hps[kind],
        maxHp: hps[kind],
        state: 'wander',
        timer: 2 + rng() * 5,
        targetYaw: rng() * Math.PI * 2,
        attackCooldown: 0,
        warnTimer: 0,
        provoked: false,
        animPhase: rng() * Math.PI * 2,
        attackAnim: 0,
        deathAnim: 0,
      });
      id++;
    }
  }
  return list;
}

/** Spawn Scientists patrolling monuments and AI Survivors across the island */
export function spawnBots(
  seed: number,
  sites: MonumentSite[],
  monuments: MonumentInfo[],
  botCount: number
): BotEntity[] {
  const rng = createRng(seed + 888);
  const bots: BotEntity[] = [];
  let idx = 1;

  // Scientists patrolling OUTSIDE core buildings at Launch Site, Dome, and Harbor
  for (const m of monuments) {
    const count = m.type === 'launch_site' ? 4 : m.type === 'dome' ? 2 : m.type === 'harbor' ? 2 : 0;
    const patrolDist = m.type === 'launch_site' ? 30 : m.type === 'dome' ? 22 : 24;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.35;
      const x = m.x + Math.cos(a) * patrolDist;
      const z = m.z + Math.sin(a) * patrolDist;
      const y = getTerrainHeight(x, z, seed, sites);
      const mesh = buildHumanoidMesh(true);
      mesh.position.set(x, y, z);
      mesh.userData.entityType = 'bot';
      mesh.userData.entityId = `sci_${idx}`;
      bots.push({
        id: `sci_${idx}`,
        name: 'Учёный',
        role: 'scientist',
        mesh,
        x, y, z, yaw: a,
        hp: 140, maxHp: 140,
        homeX: m.x, homeZ: m.z,
        patrolAngle: a,
        fireCooldown: 1.2 + rng() * 1.4,
        alive: true,
        respawnAt: 0,
      });
      idx++;
    }
  }

  // AI Survivors — strictly outside every monument so they never shoot from inside walls!
  const shirts = [0x8c5a3c, 0x4d6b53, 0x6b5c4d, 0x4d5b6b, 0x8a3f38];
  const names = ['Кочевник', 'Сталкер', 'Бродяга', 'Строитель', 'Одиночка', 'Рейдер'];
  for (let i = 0; i < botCount; i++) {
    let x = 0;
    let z = 0;
    let y = 2;
    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = (i / Math.max(1, botCount)) * Math.PI * 2 + 0.4 + attempt * 0.25;
      const dist = 165 + rng() * 270;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      if (sites.some((m) => Math.hypot(tx - m.x, tz - m.z) < m.radius + 24)) continue;
      const ty = getTerrainHeight(tx, tz, seed, sites);
      if (ty < 2.2) continue;
      x = tx;
      z = tz;
      y = ty;
      break;
    }
    const mesh = buildHumanoidMesh(false, shirts[i % shirts.length]);
    mesh.position.set(x, y, z);
    mesh.userData.entityType = 'bot';
    mesh.userData.entityId = `bot_${idx}`;
    bots.push({
      id: `bot_${idx}`,
      name: `${names[i % names.length]} #${i + 1}`,
      role: 'survivor',
      mesh,
      x, y, z, yaw: rng() * Math.PI * 2,
      hp: 100, maxHp: 100,
      homeX: x, homeZ: z,
      patrolAngle: rng() * Math.PI * 2,
      fireCooldown: 1.4 + rng(),
      alive: true,
      respawnAt: 0,
    });
    idx++;
  }

  return bots;
}

/** Generate raidable AI survivor 2x1 / 2x2 starter bases with TC, door, furnace, and loot boxes! */
export function spawnAiBases(
  seed: number,
  sites: MonumentSite[],
  count: number
): { buildings: BuildingPieceState[]; deployables: DeployableState[] } {
  const rng = createRng(seed + 1234);
  const buildings: BuildingPieceState[] = [];
  const deployables: DeployableState[] = [];
  const baseCount = Math.max(2, Math.min(4, Math.ceil(count / 3)));

  for (let i = 0; i < baseCount; i++) {
    const a = (i / baseCount) * Math.PI * 2 + 0.85;
    const dist = 145 + rng() * 85;
    const bx = Math.round(Math.cos(a) * dist);
    const bz = Math.round(Math.sin(a) * dist);
    if (sites.some((m) => Math.hypot(bx - m.x, bz - m.z) < m.radius + 20)) continue;
    const by = getTerrainHeight(bx, bz, seed, sites);
    if (by < 2.2) continue;

    const owner = `ai_base_${i}`;
    const tier = i === 0 ? 'wood' : 'stone';
    const is2x2 = i % 2 === 1;
    const cols = is2x2 ? [0, 3] : [0, 3];
    const rows = is2x2 ? [0, 3] : [0];

    for (const cx of cols) {
      for (const cz of rows) {
        buildings.push(createBuildingPiece(`${owner}_f_${cx}_${cz}`, 'foundation', bx + cx, by, bz + cz, 0, tier, owner, 0, true));
        buildings.push(createBuildingPiece(`${owner}_c_${cx}_${cz}`, 'floor', bx + cx, by + 3, bz + cz, 0, tier, owner, 0, true));
      }
    }

    // Perimeter walls with doorway on front
    const maxZ = is2x2 ? 4.5 : 1.5;
    buildings.push(createBuildingPiece(`${owner}_wn0`, 'wall', bx, by, bz - 1.5, 0, tier, owner, 0, true));
    buildings.push(createBuildingPiece(`${owner}_wn1`, 'wall', bx + 3, by, bz - 1.5, 0, tier, owner, 0, true));
    buildings.push(createBuildingPiece(`${owner}_ws0`, 'wall_doorway', bx, by, bz + maxZ, Math.PI, tier, owner, 0, true));
    buildings.push(createBuildingPiece(`${owner}_ws1`, 'wall', bx + 3, by, bz + maxZ, Math.PI, tier, owner, 0, true));
    for (const cz of rows) {
      buildings.push(createBuildingPiece(`${owner}_ww_${cz}`, 'wall', bx - 1.5, by, bz + cz, Math.PI / 2, tier, owner, 0, true));
      buildings.push(createBuildingPiece(`${owner}_we_${cz}`, 'wall', bx + 4.5, by, bz + cz, -Math.PI / 2, tier, owner, 0, true));
    }

    // Door
    deployables.push({
      id: `${owner}_door`,
      type: i === 0 ? 'door_wood' : 'door_metal',
      x: bx, y: by + 0.22, z: bz + maxZ, rotY: Math.PI,
      hp: i === 0 ? 200 : 250, maxHp: i === 0 ? 200 : 250,
      ownerId: owner, isAi: true, placedAt: 0, lastDamagedAt: 0, doorOpen: false,
      lock: { type: 'code', locked: true, code: '1234', guestCode: '0000', ownerId: owner, authorizedIds: [owner] },
    });

    // TC with upkeep loot
    deployables.push({
      id: `${owner}_tc`,
      type: 'tc',
      x: bx + 3.2, y: by + 0.22, z: bz - 0.6, rotY: 0,
      hp: 100, maxHp: 100, ownerId: owner, isAi: true, placedAt: 0, lastDamagedAt: 0,
      authorizedIds: [owner],
      inventory: [
        { itemId: 'wood', count: 800 },
        { itemId: 'stone', count: 650 },
        { itemId: 'metal_frag', count: 280 },
        { itemId: 'scrap', count: 95 },
        null, null, null, null, null, null, null, null,
      ],
    });

    // Loot box inside raidable base
    deployables.push({
      id: `${owner}_loot`,
      type: 'box_large',
      x: bx + 2.8, y: by + 0.22, z: bz + 0.7, rotY: 0,
      hp: 150, maxHp: 150, ownerId: owner, isAi: true, placedAt: 0, lastDamagedAt: 0,
      inventory: [
        { itemId: 'scrap', count: 140 },
        { itemId: 'sulfur', count: 420 },
        { itemId: 'low_grade', count: 60 },
        { itemId: 'sar', count: 1, durability: 220, maxDurability: 260, ammo: 16, ammoType: 'ammo_556' },
        { itemId: 'ammo_556', count: 48 },
        { itemId: 'satchel', count: 2 },
        ...new Array(12).fill(null),
      ],
    });

    deployables.push({
      id: `${owner}_furn`,
      type: 'furnace',
      x: bx + 1.4, y: by + 0.22, z: bz - 0.5, rotY: 0,
      hp: 500, maxHp: 500, ownerId: owner, isAi: true, placedAt: 0, lastDamagedAt: 0, active: false,
      inventory: [{ itemId: 'wood', count: 200 }, { itemId: 'metal_ore', count: 120 }, null, null, null, null],
    });
  }

  recalculateStability(buildings);
  return { buildings, deployables };
}

export function shouldBotAttackPlayer(difficulty: GameDifficulty, role: BotEntity['role']): boolean {
  if (difficulty === 'peaceful') return false;
  return role === 'scientist' || difficulty === 'hardcore' || difficulty === 'normal';
}
