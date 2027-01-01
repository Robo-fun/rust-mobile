import { BiomeType, MonumentInfo, MonumentType } from '../types/game';
import { fbm2D } from './noise';

export const WORLD_SIZE = 1560; // ~2.32x larger area than original 1024x1024
export const HALF_WORLD = WORLD_SIZE / 2;
export const WATER_LEVEL = 0;
export const RING_ROAD_RADIUS = 285;

export interface MonumentSite {
  id: string;
  type: MonumentType;
  name: string;
  x: number;
  z: number;
  radius: number;
  radiation: number;
  hasRecycler: boolean;
  safeZone?: boolean;
}

/** 14 iconic Rust monuments & safe zones arranged across biomes and ocean */
export function generateMonumentSites(seed: number): MonumentSite[] {
  const s = ((seed % 1000) / 1000) * 0.22;
  const place = (
    id: string,
    type: MonumentType,
    name: string,
    angle: number,
    dist: number,
    radius: number,
    radiation: number,
    hasRecycler: boolean,
    safeZone = false
  ): MonumentSite => ({
    id,
    type,
    name,
    x: Math.round(Math.cos(angle + s) * dist),
    z: Math.round(Math.sin(angle + s) * dist),
    radius,
    radiation,
    hasRecycler,
    safeZone,
  });

  return [
    place('mon_dome', 'dome', 'Сфера (The Dome)', -0.3, 145, 36, 4, false),
    place('mon_gas', 'gas_station', 'Заправка (Oxum\'s)', 1.2, 265, 28, 0, true),
    place('mon_market', 'supermarket', 'Супермаркет', 2.65, 275, 28, 0, true),
    place('mon_lighthouse', 'lighthouse', 'Маяк (Lighthouse)', 2.12, 485, 24, 0, true),
    place('mon_launch', 'launch_site', 'Космодром (Launch Site)', -1.85, 270, 48, 16, true),
    place('mon_harbor', 'harbor', 'Порт (Harbor)', 0.55, 495, 36, 0, true),
    place('mon_warehouse', 'warehouse', 'Склад (Перекрёсток)', -0.75, 315, 24, 0, true),
    // Safe zones & expanded monuments
    place('mon_outpost', 'outpost', 'Город Учёных (Outpost)', 1.85, 255, 34, 0, true, true),
    place('mon_bandit', 'bandit_camp', 'Лагерь Бандитов', -1.22, 360, 32, 0, true, true),
    place('mon_satellite', 'satellite', 'Спутниковые тарелки', 0.14, 375, 34, 4, true),
    place('mon_airfield', 'airfield', 'Аэродром (Airfield)', -2.55, 360, 46, 6, true),
    place('mon_power', 'power_plant', 'Электростанция', -0.52, 420, 38, 14, true),
    place('mon_train', 'train_yard', 'Ж/Д Депо (Train Yard)', 3.08, 390, 38, 6, true),
    place('mon_oilrig', 'oil_rig', 'Нефтевышка (Oil Rig)', 0.88, 685, 26, 10, true),
  ];
}

/** Convert world X/Z to Rust grid label (A1–J10) */
export function getGridLabel(x: number, z: number): string {
  const cols = 'ABCDEFGHIJ';
  const nx = Math.max(0, Math.min(0.9999, (x + HALF_WORLD) / WORLD_SIZE));
  const nz = Math.max(0, Math.min(0.9999, (z + HALF_WORLD) / WORLD_SIZE));
  const col = Math.floor(nx * 10);
  const row = Math.floor(nz * 10) + 1;
  return `${cols[col]}${row}`;
}

/** Biome classification: north snow tundra, SE deep desert interior, central/west forest, coast beach */
export function getBiomeAt(x: number, z: number, height: number, seed: number): BiomeType {
  if (height < 5.6) return 'beach';
  const grid = getGridLabel(x, z);
  if (grid === 'G7' || grid === 'H7' || grid === 'G8' || grid === 'H8') return 'beach';
  if (grid === 'F6') return 'forest';
  const warp = fbm2D(x * 0.0028, z * 0.0028, seed + 501, 2) * 0.24;
  const lat = z / HALF_WORLD + warp; // -1 = north (snow), +1 = south
  const lon = x / HALF_WORLD + warp * 0.78; // +1 = east (desert)

  if (lat < -0.24 || height > 36) return 'snow';
  if (lon > 0.42 && lat > -0.05 && lat < 0.48) return 'desert';
  return 'forest';
}

/** Natural winding ring road mask (0..1) — no giant straight black cross! */
export function getRoadMask(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  const wobble = Math.sin(ang * 3 + 0.6) * 26 + Math.cos(ang * 5 - 0.8) * 14;
  const ringR = RING_ROAD_RADIUS + wobble;
  const ringDist = Math.abs(r - ringR);
  let mask = ringDist < 6.5 ? 1 : ringDist < 10.5 ? 1 - (ringDist - 6.5) / 4 : 0;

  // One curved dirt connector to The Dome & Harbor
  if (r > 135 && r < 510) {
    const harborAngle = 0.55;
    const dAng = Math.abs(Math.atan2(Math.sin(ang - harborAngle), Math.cos(ang - harborAngle)));
    const perp = r * dAng;
    if (r > ringR - 5 && r < 480) {
      const m = perp < 5 ? 0.9 : perp < 8 ? (1 - (perp - 5) / 3) * 0.9 : 0;
      if (m > mask) mask = m;
    }
  }
  return mask;
}

/** Two winding freshwater rivers/lakes cutting smoothly across the island */
export function getRiverMask(x: number, z: number): number {
  // River 1: flows gently from western hills to southwest beach
  const r1Center = -210 + Math.sin(z * 0.009) * 58;
  const d1 = Math.abs(x - r1Center);
  const m1 = z > -160 && z < 430 ? (d1 < 13 ? 1 : d1 < 24 ? 1 - (d1 - 13) / 11 : 0) : 0;

  // River 2: northern-east oasis bend feeding lake
  const r2Center = 90 + Math.cos(x * 0.0085) * 44;
  const d2 = Math.abs(z - r2Center);
  const m2 = x > 140 && x < 540 ? (d2 < 10 ? 1 : d2 < 20 ? 1 - (d2 - 10) / 10 : 0) : 0;

  // Inland scenic lake
  const lakeD = Math.hypot(x + 175, z - 85);
  const mLake = lakeD < 48 ? 1 : lakeD < 68 ? 1 - (lakeD - 48) / 20 : 0;

  return Math.max(m1, m2, mLake);
}

/** Raw island height before road/river/monument flattening */
function rawIslandHeight(x: number, z: number, seed: number): number {
  const dist = Math.hypot(x, z);
  const coastNoise = fbm2D(x * 0.0032, z * 0.0032, seed + 17, 3) * 95;
  const islandRadius = 610 + coastNoise;
  const edge = dist / islandRadius;

  if (edge >= 1.24) return -16;

  // Smooth falloff to ocean floor
  const falloff = Math.max(0, 1 - Math.pow(Math.max(0, edge), 2.45));
  const detail = fbm2D(x * 0.0055, z * 0.0055, seed, 4);
  const ridge = Math.abs(fbm2D(x * 0.011, z * 0.011, seed + 303, 3));

  let h = -13 + falloff * (26 + (detail * 0.5 + 0.5) * 18);

  // Northern snow mountains & rocky ridges
  const north = Math.max(0, -z / HALF_WORLD - 0.14);
  h += north * north * (1 - Math.min(1, edge)) * 56 * (0.45 + ridge * 0.9);

  // Central valley gentle ridges
  const valley = fbm2D(x * 0.009, z * 0.009, seed + 709, 2);
  h += Math.max(0, valley) * 4.5 * falloff;

  return h;
}

/** Deterministic terrain height at world coordinates (x, z) */
export function getTerrainHeight(x: number, z: number, seed: number, sites?: MonumentSite[]): number {
  let h = rawIslandHeight(x, z, seed);

  // Carve rivers & inland lake slightly below water level
  const riv = getRiverMask(x, z);
  if (riv > 0 && h > -3.5) {
    const targetBed = -2.2;
    h = h + (targetBed - h) * riv * 0.85;
  }

  // Smooth roadbed
  const roadM = getRoadMask(x, z);
  if (roadM > 0 && h > 1.0) {
    const target = Math.max(4.8, Math.min(16, h * 0.72 + 3.0));
    h = h + (target - h) * roadM * 0.62;
  }

  const list = sites ?? generateMonumentSites(seed);
  for (const m of list) {
    if (m.type === 'oil_rig') continue; // offshore platform stays over deep ocean
    const d = Math.hypot(x - m.x, z - m.z);
    const padR = m.radius + 16;
    if (d < padR) {
      const targetY =
        m.type === 'lighthouse' || m.type === 'harbor'
          ? 3.8
          : Math.max(6.0, Math.min(15.5, rawIslandHeight(m.x, m.z, seed)));
      const t = d <= m.radius ? 1 : 1 - (d - m.radius) / 16;
      const smooth = t * t * (3 - 2 * t);
      h = h + (targetY - h) * smooth;
    }
  }

  return h;
}

/** Approximate terrain normal slope (0 = flat, 1 = vertical cliff) */
export function getTerrainSlope(x: number, z: number, seed: number, sites?: MonumentSite[]): number {
  const e = 2.5;
  const hL = getTerrainHeight(x - e, z, seed, sites);
  const hR = getTerrainHeight(x + e, z, seed, sites);
  const hD = getTerrainHeight(x, z - e, seed, sites);
  const hU = getTerrainHeight(x, z + e, seed, sites);
  const dx = (hR - hL) / (2 * e);
  const dz = (hU - hD) / (2 * e);
  const grad = Math.hypot(dx, dz);
  return Math.min(1, grad / 2.2);
}

/** Guaranteed dry flat beach spawn looking inland toward The Dome */
export function findBeachSpawn(seed: number, sites: MonumentSite[]): { x: number; y: number; z: number; yaw: number } {
  const dome = sites.find((s) => s.type === 'dome') ?? { x: 0, z: 0 };
  const startAngle = 1.02;
  for (let i = 0; i < 80; i++) {
    const r = 560 - i * 5.0;
    const x = Math.cos(startAngle) * r;
    const z = Math.sin(startAngle) * r;
    const h = getTerrainHeight(x, z, seed, sites);
    if (h >= 1.8 && h <= 6.2 && getRiverMask(x, z) < 0.1) {
      const yaw = Math.atan2(-(dome.x - x), -(dome.z - z));
      return { x, y: h, z, yaw };
    }
  }
  const fallbackY = Math.max(2.2, getTerrainHeight(220, 340, seed, sites));
  return { x: 220, y: fallbackY, z: 340, yaw: Math.atan2(-(dome.x - 220), -(dome.z - 340)) };
}

/** Full MonumentInfo list with elevation */
export function buildMonumentInfos(seed: number): MonumentInfo[] {
  const sites = generateMonumentSites(seed);
  return sites.map((s) => {
    const y = s.type === 'oil_rig' ? WATER_LEVEL + 6.5 : getTerrainHeight(s.x, s.z, seed, sites);
    return {
      ...s,
      y,
      recyclerPos: s.hasRecycler ? { x: s.x + (s.type === 'harbor' ? 12 : 7), y, z: s.z + 2 } : undefined,
      puzzlePos:
        s.type === 'launch_site' || s.type === 'power_plant' || s.type === 'airfield' || s.type === 'train_yard'
          ? { x: s.x, y, z: s.z + 14 }
          : s.type === 'gas_station' || s.type === 'supermarket' || s.type === 'lighthouse' || s.type === 'satellite'
          ? { x: s.x - 5, y, z: s.z + 3 }
          : undefined,
      puzzleUnlocked: false,
    };
  });
}

/** Ambient biome temperature (°C) — daytime peaks around 14:00 (nightFactor = +1) */
export function getBaseBiomeTemp(biome: BiomeType, timeOfDay: number): number {
  const nightFactor = Math.cos(((timeOfDay - 14) / 24) * Math.PI * 2);
  switch (biome) {
    case 'desert':
      return 26 + nightFactor * 13; // ~13°C night, ~39°C deep desert midday
    case 'snow':
      return -10 + nightFactor * 8;
    case 'beach':
      return 22 + nightFactor * 5; // ~17°C night, ~27°C comfortable beach day
    case 'forest':
    default:
      return 20 + nightFactor * 5; // ~15°C night, ~25°C comfortable forest midday
  }
}
