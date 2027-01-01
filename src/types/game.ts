export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type ControlMode = 'auto' | 'mobile' | 'pc';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'fog';
export type BiomeType = 'beach' | 'forest' | 'desert' | 'snow';
export type GameDifficulty = 'peaceful' | 'normal' | 'hardcore';
export type DayLengthPreset = 'always_day' | '15' | '30' | '60';
export type GatherRate = 1 | 2 | 5 | 10;

export type ItemCategory =
  | 'resources'
  | 'construction'
  | 'items'
  | 'clothing'
  | 'tools'
  | 'medical'
  | 'weapons'
  | 'ammo'
  | 'traps'
  | 'food'
  | 'components'
  | 'electrical'
  | 'misc';

export type CraftCategory =
  | 'favorites'
  | 'construction'
  | 'items'
  | 'resources'
  | 'clothing'
  | 'tools'
  | 'medical'
  | 'weapons'
  | 'ammo'
  | 'traps'
  | 'misc'
  | 'electrical';

export type ArmorSlotType = 'head' | 'chest' | 'legs' | 'feet' | 'hands' | 'suit' | 'backpack';

export type BuildingMaterialTier = 'twig' | 'wood' | 'stone' | 'metal' | 'armored';

export type BuildingPieceType =
  | 'foundation'
  | 'foundation_tri'
  | 'wall'
  | 'wall_half'
  | 'wall_low'
  | 'wall_doorway'
  | 'wall_window'
  | 'wall_frame'
  | 'floor'
  | 'floor_tri'
  | 'floor_frame'
  | 'roof'
  | 'stairs_l'
  | 'foundation_steps';

export type DeployableType =
  | 'door_wood'
  | 'door_metal'
  | 'door_garage'
  | 'door_armored'
  | 'double_door_wood'
  | 'double_door_metal'
  | 'window_bars'
  | 'ladder_hatch'
  | 'high_wall_wood'
  | 'high_wall_stone'
  | 'tc'
  | 'sleeping_bag'
  | 'bed'
  | 'box_small'
  | 'box_large'
  | 'furnace'
  | 'large_furnace'
  | 'workbench_1'
  | 'workbench_2'
  | 'workbench_3'
  | 'research_table'
  | 'repair_bench'
  | 'campfire'
  | 'planter'
  | 'water_catcher'
  | 'oil_refinery'
  | 'recycler'
  | 'spikes'
  | 'bear_trap'
  | 'shotgun_trap'
  | 'flame_turret'
  | 'auto_turret'
  | 'solar_panel'
  | 'wind_turbine'
  | 'generator'
  | 'battery'
  | 'switch'
  | 'ceiling_light'
  | 'door_controller'
  | 'key_lock'
  | 'code_lock'
  | 'corpse'
  | 'loot_crate'
  | 'military_crate'
  | 'elite_crate'
  | 'food_crate'
  | 'airdrop_crate'
  | 'locked_crate'
  | 'heli_crate';

export type MonumentType =
  | 'gas_station'
  | 'supermarket'
  | 'lighthouse'
  | 'dome'
  | 'launch_site'
  | 'harbor'
  | 'warehouse'
  | 'outpost'
  | 'bandit_camp'
  | 'satellite'
  | 'airfield'
  | 'power_plant'
  | 'train_yard'
  | 'oil_rig';

export type HitZone = 'head' | 'chest' | 'limb';

export interface ArmorStats {
  projectile: number; // 0..100 %
  melee: number;
  explosion: number;
  cold: number; // °C offset
  radiation: number; // %
  wet: number; // % resistance
}

export interface WeaponStats {
  damage: number;
  fireRate: number; // shots per second
  reloadTime: number; // seconds
  magSize: number;
  range: number;
  velocity: number; // m/s
  spread: number; // radians
  recoilY: number; // degrees
  recoilX: number; // degrees
  auto: boolean;
  ammoType: string;
  pellets?: number;
  isBow?: boolean;
  isEoka?: boolean;
  isFlamethrower?: boolean;
  isRocket?: boolean;
  isMelee?: boolean;
  isThrowable?: boolean;
  gatherWood?: number;
  gatherStone?: number;
  gatherMetal?: number;
  gatherFlesh?: number;
  raidMult?: number;
  adsFov?: number;
  supportsAttachments?: boolean;
}

export interface FoodStats {
  calories: number;
  hydration: number;
  hp?: number;
  poison?: number;
  rad?: number;
  bleedStop?: boolean;
  healOverTime?: number;
}

export interface ItemDef {
  id: string;
  name: string;
  shortName: string;
  description: string;
  category: ItemCategory;
  maxStack: number;
  maxDurability?: number;
  iconKey: string;
  accentColor: string;
  tier?: 0 | 1 | 2 | 3;
  blueprintDefault?: boolean;
  scrapResearchCost?: number;
  weapon?: WeaponStats;
  armorSlot?: ArmorSlotType;
  armor?: ArmorStats;
  food?: FoodStats;
  deployable?: DeployableType;
  isBuildingPlan?: boolean;
  isHammer?: boolean;
  isWireTool?: boolean;
  isAttachment?: 'sight_handmade' | 'sight_holo' | 'sight_8x' | 'silencer' | 'flashlight' | 'laser';
  isExplosive?: 'beancan' | 'satchel' | 'c4' | 'rocket' | 'inc_rocket';
  isKeycard?: 'green' | 'blue' | 'red';
  isFuse?: boolean;
  isSmeltable?: { output: string; ratio: number; timeSec: number; burntOutput?: string };
  isFuel?: { charcoalRatio: number; burnTime: number };
  recycleYield?: Array<{ id: string; count: number }>;
  repairCost?: Array<{ id: string; count: number }>;
  electricPower?: { produces?: number; consumes?: number; storage?: number };
}

export interface InventorySlot {
  itemId: string;
  count: number;
  durability?: number;
  maxDurability?: number;
  ammo?: number;
  ammoType?: string;
  attachments?: string[];
}

export interface Recipe {
  id: string;
  itemId: string;
  outputCount: number;
  category: CraftCategory;
  workbenchLevel: 0 | 1 | 2 | 3;
  craftTime: number; // seconds
  ingredients: Array<{ id: string; count: number }>;
  blueprintRequired: boolean;
}

export interface CraftQueueEntry {
  uid: string;
  recipeId: string;
  itemId: string;
  outputCount: number;
  totalTime: number;
  remainingTime: number;
  ingredients: Array<{ id: string; count: number }>;
}

export interface TechNode {
  id: string;
  tier: 1 | 2 | 3;
  itemId: string;
  scrapCost: number;
  parentId: string | null;
  x: number; // 0..1000 layout coords
  y: number; // 0..560 layout coords
}

export interface GameSettings {
  graphics: GraphicsQuality;
  shadows: boolean;
  viewDistance: number; // 180..520
  showFps: boolean;
  masterVolume: number; // 0..1
  muted: boolean;
  controlMode: ControlMode;
  sensitivity: number; // 0.3..3.0
  invertY: boolean;
  hudScale: number; // 0.75..1.35
  hudOpacity: number; // 0.35..1.0
}

export interface WorldConfig {
  seed: number;
  gatherRate: GatherRate;
  difficulty: GameDifficulty;
  botCount: number; // 0..16
  dayLength: DayLengthPreset;
  decayEnabled: boolean;
}

export interface BuildingPieceState {
  id: string;
  type: BuildingPieceType;
  tier: BuildingMaterialTier;
  x: number;
  y: number;
  z: number;
  rotY: number; // radians
  hp: number;
  maxHp: number;
  stability: number; // 0..100
  placedAt: number; // game time ms
  lastDamagedAt: number; // game time ms
  ownerId: string;
  tcId: string | null;
  isAi?: boolean;
}

export interface LockState {
  type: 'key' | 'code';
  locked: boolean;
  code: string;
  guestCode: string;
  ownerId: string;
  authorizedIds: string[];
}

export interface DeployableState {
  id: string;
  type: DeployableType;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  ownerId: string;
  isAi?: boolean;
  placedAt: number;
  lastDamagedAt: number;
  doorOpen?: boolean;
  lock?: LockState;
  name?: string; // sleeping bag name
  color?: string;
  cooldownUntil?: number; // timestamp
  active?: boolean; // furnace/campfire/recycler/switch/turret
  inventory?: (InventorySlot | null)[];
  authorizedIds?: string[]; // TC authorized ids
  upkeepHours?: number;
  progress?: number; // planter growth / recycler / locked crate hack timer
  energy?: number; // battery stored rW-sec
  wiredTo?: string[]; // electrical output ids
  despawnAt?: number; // corpses/crates
  fuelBurnTimer?: number;
  smeltTimer?: number;
  keycardLevel?: 'green' | 'blue' | 'red';
  fuseSlot?: boolean;
  linkedDoorId?: string;
}

export interface WireConnection {
  fromId: string;
  toId: string;
}

export interface ResourceNodeRecord {
  id: string;
  kind: 'pine' | 'birch' | 'palm' | 'cactus' | 'stone' | 'metal' | 'sulfur' | 'hemp' | 'pumpkin' | 'corn' | 'potato' | 'mushroom' | 'berry' | 'barrel' | 'oil_barrel';
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  hp: number;
  maxHp: number;
  respawnAt: number | null; // null = alive, timestamp = respawn
  sweetSpot?: { angle: number; height: number; offset: number };
}

export interface MonumentInfo {
  id: string;
  type: MonumentType;
  name: string;
  x: number;
  z: number;
  y: number;
  radius: number;
  radiation: number; // rads/sec inside core
  hasRecycler: boolean;
  safeZone?: boolean;
  recyclerPos?: { x: number; y: number; z: number };
  puzzlePos?: { x: number; y: number; z: number };
  puzzleUnlocked?: boolean;
}

export interface MapMarker {
  id: string;
  x: number;
  z: number;
  label: string;
  color: string;
}

export interface CombatLogEntry {
  id: number;
  timeSec: number;
  attacker: string;
  target: string;
  weapon: string;
  zone: HitZone;
  distance: number;
  damage: number;
  oldHp: number;
  newHp: number;
  killed: boolean;
}

export interface PlayerVitals {
  hp: number;
  maxHp: number;
  calories: number;
  maxCalories: number;
  hydration: number;
  maxHydration: number;
  temperature: number; // °C
  comfort: number; // 0..100
  radiation: number; // 0..500
  bleeding: number; // 0..100
  poison: number; // 0..100
  oxygen: number; // 0..100
  wet: number; // 0..100
}

export interface StatusFlags {
  cold: boolean;
  hot: boolean;
  wet: boolean;
  radiation: boolean;
  bleeding: boolean;
  comfort: boolean;
  poison: boolean;
  buildingPrivilege: boolean;
  buildingBlocked: boolean;
  safeZone: boolean;
  crafting: boolean;
  hungry: boolean;
  thirsty: boolean;
  workbenchLevel: 0 | 1 | 2 | 3;
  underwater: boolean;
  ridingHorse: boolean;
}

export interface DeathInfo {
  reason: string;
  killer: string;
  distance: number;
  x: number;
  y: number;
  z: number;
  timestamp: number;
}

export interface ContainerContext {
  id: string;
  type: DeployableType;
  title: string;
  slots: (InventorySlot | null)[];
  active?: boolean;
  upkeepHours?: number;
  upkeepCost?: Array<{ id: string; count: number }>;
  authorizedIds?: string[];
  progress?: number;
  maxProgress?: number;
  powerIn?: number;
  powerOut?: number;
  energy?: number;
}

export interface WorldEventSnapshot {
  airdrop: { active: boolean; x: number; z: number; crateX?: number; crateZ?: number; falling?: boolean };
  heli: { active: boolean; x: number; z: number; hp: number; maxHp: number };
  chinook: { active: boolean; x: number; z: number; crateX?: number; crateZ?: number; hackRemaining?: number };
}

export interface HudSnapshot {
  phase: GamePhase;
  vitals: PlayerVitals;
  status: StatusFlags;
  armorStats: ArmorStats;
  inventory: (InventorySlot | null)[]; // 24 main
  hotbar: (InventorySlot | null)[]; // 6 hotbar
  armor: (InventorySlot | null)[]; // 7 armor
  selectedHotbar: number;
  activeAmmo: number;
  activeMagSize: number;
  reloading: boolean;
  isAds: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  isAutoRun: boolean;
  buildPiece: BuildingPieceType;
  hammerMode: 'upgrade_wood' | 'upgrade_stone' | 'upgrade_metal' | 'upgrade_armored' | 'repair' | 'rotate' | 'demolish';
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  gridLabel: string;
  biome: BiomeType;
  timeOfDay: number; // 0..24
  weather: WeatherType;
  fps: number;
  interactPrompt: string | null;
  interactSubtext: string | null;
  activeContainer: ContainerContext | null;
  craftQueue: CraftQueueEntry[];
  unlockedBlueprints: string[];
  favorites: string[];
  sleepingBags: Array<{ id: string; name: string; color: string; x: number; z: number; cooldownSec: number; isBed: boolean }>;
  corpsePos: { x: number; z: number } | null;
  markers: MapMarker[];
  monuments: MonumentInfo[];
  events: WorldEventSnapshot;
  deathInfo: DeathInfo | null;
  combatLog: CombatLogEntry[];
  hitMarker: { kind: 'normal' | 'head' | 'kill' | 'sweetspot'; ts: number } | null;
  damageFlash: number;
  notifications: Array<{ id: number; text: string; color: string; ts: number }>;
  worldConfig: WorldConfig;
  settings: GameSettings;
  godMode: boolean;
  noclip: boolean;
  codeLockPrompt: { deployableId: string; mode: 'unlock' | 'set_code' | 'set_guest'; wrongFlash?: boolean } | null;
  pointerLocked: boolean;
  lastSavedAt: number | null;
  hasSave: boolean;
  terrainSize: number;
  seed: number;
  activeWeaponRecoil: number;
  wireSourceId: string | null;
  salvageCount?: number;
  loadingAssets?: boolean;
  loadingProgress?: number;
  loadingLabel?: string;
  contextLost?: boolean;
  activeVehicle?: {
    id: string;
    kind: 'rowboat' | 'speedboat' | 'truck' | 'minicopter';
    name: string;
    hp: number;
    maxHp: number;
    fuel: number;
    maxFuel: number;
    speedKmh: number;
    altitude?: number;
    isAir: boolean;
  } | null;
  shopKind?: 'outpost' | 'bandit' | null;
}

export interface SaveData {
  version: number;
  savedAt: number;
  worldConfig: WorldConfig;
  timeOfDay: number;
  weather: WeatherType;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    vitals: PlayerVitals;
    inventory: (InventorySlot | null)[];
    hotbar: (InventorySlot | null)[];
    armor: (InventorySlot | null)[];
    unlockedBlueprints: string[];
    favorites: string[];
    lastCorpsePos: { x: number; z: number } | null;
  };
  harvestedNodes: Array<{ id: string; respawnAt: number }>;
  buildings: BuildingPieceState[];
  deployables: DeployableState[];
  wires: WireConnection[];
  markers: MapMarker[];
  combatLog: CombatLogEntry[];
  settings: GameSettings;
}

export const BUILDING_TIER_MAX_HP: Record<BuildingMaterialTier, number> = {
  twig: 10,
  wood: 250,
  stone: 500,
  metal: 1000,
  armored: 2000,
};

export const BUILDING_TIER_NAMES: Record<BuildingMaterialTier, string> = {
  twig: 'Солома',
  wood: 'Дерево',
  stone: 'Камень',
  metal: 'Металл',
  armored: 'МВК (Броня)',
};

export const BUILDING_PIECE_NAMES: Record<BuildingPieceType, string> = {
  foundation: 'Фундамент',
  foundation_tri: 'Треуг. фундамент',
  wall: 'Стена',
  wall_half: 'Полустена',
  wall_low: 'Низкая стена',
  wall_doorway: 'Дверной проём',
  wall_window: 'Оконный проём',
  wall_frame: 'Каркас стены',
  floor: 'Потолок / Пол',
  floor_tri: 'Треуг. пол',
  floor_frame: 'Каркас пола',
  roof: 'Крыша',
  stairs_l: 'Лестница',
  foundation_steps: 'Ступени',
};

export const ARMOR_SLOT_NAMES: Record<ArmorSlotType, string> = {
  head: 'Голова',
  chest: 'Торс',
  legs: 'Ноги',
  feet: 'Обувь',
  hands: 'Перчатки',
  suit: 'Костюм',
  backpack: 'Рюкзак',
};
