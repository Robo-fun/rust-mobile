import { ArmorStats, BiomeType, PlayerVitals, StatusFlags, WeatherType } from '../types/game';
import { getBaseBiomeTemp } from '../world/terrainMath';

export interface SurvivalEnv {
  biome: BiomeType;
  timeOfDay: number;
  weather: WeatherType;
  inWater: boolean;
  underwater: boolean;
  nearFire: boolean;
  inShelter: boolean;
  radiationStrength: number; // rads/sec
  armor: ArmorStats;
  sprinting: boolean;
  godMode: boolean;
  safeZone: boolean;
  buildingPrivilege: boolean;
  buildingBlocked: boolean;
  craftingCount: number;
  workbenchLevel: 0 | 1 | 2 | 3;
  ridingHorse: boolean;
}

/** Pure survival simulation step. Returns updated vitals, flags, and optional death reason. */
export function stepSurvival(
  vitals: PlayerVitals,
  env: SurvivalEnv,
  dt: number
): { vitals: PlayerVitals; status: StatusFlags; deathReason: string | null } {
  const v = { ...vitals };

  // Temperature calculation
  let targetTemp = getBaseBiomeTemp(env.biome, env.timeOfDay);
  if (env.weather === 'rain') targetTemp -= 5;
  if (env.weather === 'cloudy') targetTemp -= 2;
  if (env.inWater) targetTemp -= 8;
  targetTemp += env.armor.cold;
  if (env.nearFire) targetTemp += 22;
  if (env.inShelter) targetTemp += 6;

  // Wetness
  if (env.inWater) {
    const wetGain = (1 - env.armor.wet / 100) * 35 * dt;
    v.wet = Math.min(100, v.wet + wetGain);
  } else if (env.weather === 'rain' && !env.inShelter) {
    const wetGain = (1 - env.armor.wet / 100) * 10 * dt;
    v.wet = Math.min(100, v.wet + wetGain);
  } else {
    const dryRate = env.nearFire ? 14 : 3.5;
    v.wet = Math.max(0, v.wet - dryRate * dt);
  }

  targetTemp -= (v.wet / 100) * 8;
  v.temperature = v.temperature + (targetTemp - v.temperature) * Math.min(1, dt * 0.45);

  // Comfort
  let targetComfort = 0;
  if (env.nearFire) targetComfort += 65;
  if (env.inShelter) targetComfort += 35;
  targetComfort = Math.min(100, targetComfort);
  v.comfort = v.comfort + (targetComfort - v.comfort) * Math.min(1, dt * 0.8);

  // Hunger & Thirst drain (slowed base water drain 2.5× so players don't dehydrate on spawn)
  const actMult = env.sprinting ? 1.8 : 1.0;
  v.calories = Math.max(0, v.calories - 0.35 * actMult * dt);
  v.hydration = Math.max(0, v.hydration - 0.1 * actMult * dt);
  if (v.temperature > 35) {
    v.hydration = Math.max(0, v.hydration - 0.18 * dt);
  }

  // Oxygen
  if (env.underwater) {
    v.oxygen = Math.max(0, v.oxygen - 12 * dt);
  } else {
    v.oxygen = Math.min(100, v.oxygen + 28 * dt);
  }

  // Radiation
  if (env.radiationStrength > 0) {
    const mitigation = 1 - Math.min(0.95, env.armor.radiation / 100);
    v.radiation = Math.min(500, v.radiation + env.radiationStrength * mitigation * dt);
  } else {
    v.radiation = Math.max(0, v.radiation - 3.5 * dt);
  }

  // Bleed & Poison decay (balanced so bleeding never insta-kills)
  if (v.bleeding > 0) {
    v.bleeding = Math.max(0, v.bleeding - 0.55 * dt);
  }
  if (v.poison > 0) {
    v.poison = Math.max(0, v.poison - 1.5 * dt);
  }

  // Health effects (skipped in godMode)
  let deathReason: string | null = null;
  if (!env.godMode) {
    let hpDelta = 0;
    let mainCause = '';

    if (v.oxygen <= 0) {
      hpDelta -= 12 * dt;
      mainCause = 'Утонул';
    }
    if (v.bleeding > 0) {
      hpDelta -= Math.min(1.4, 0.35 + v.bleeding * 0.025) * dt;
      if (!mainCause) mainCause = 'Кровотечение';
    }
    if (v.radiation > 100) {
      hpDelta -= ((v.radiation - 100) / 80) * 2.4 * dt;
      if (!mainCause) mainCause = 'Радиация';
    }
    if (v.poison > 10) {
      hpDelta -= 1.2 * dt;
      if (!mainCause) mainCause = 'Отравление';
    }
    if (v.calories <= 0) {
      hpDelta -= 0.7 * dt;
      if (!mainCause) mainCause = 'Голод';
    }
    if (v.hydration <= 0) {
      hpDelta -= 0.7 * dt;
      if (!mainCause) mainCause = 'Обезвоживание';
    }
    if (v.temperature < -2) {
      hpDelta -= Math.min(2.5, (-2 - v.temperature) * 0.14) * dt;
      if (!mainCause) mainCause = 'Переохлаждение';
    }

    // Comfort passive regen
    if (v.comfort >= 50 && v.calories >= 60 && v.hydration >= 40 && v.bleeding <= 0 && v.radiation < 50) {
      hpDelta += 0.9 * dt;
    }

    v.hp = Math.max(0, Math.min(v.maxHp, v.hp + hpDelta));
    if (v.hp <= 0) {
      deathReason = mainCause || 'Выживание';
    }
  } else {
    v.hp = v.maxHp;
    v.bleeding = 0;
    v.poison = 0;
    v.radiation = 0;
  }

  const status: StatusFlags = {
    cold: v.temperature < 6,
    hot: v.temperature > 34,
    wet: v.wet > 15,
    radiation: v.radiation > 5,
    bleeding: v.bleeding > 0.5,
    comfort: v.comfort >= 50,
    poison: v.poison > 1,
    buildingPrivilege: env.buildingPrivilege,
    buildingBlocked: env.buildingBlocked,
    safeZone: env.safeZone,
    crafting: env.craftingCount > 0,
    hungry: v.calories < 60,
    thirsty: v.hydration < 40,
    workbenchLevel: env.workbenchLevel,
    underwater: env.underwater,
    ridingHorse: env.ridingHorse,
  };

  return { vitals: v, status, deathReason };
}
