import { PaletteEntry, VoxelMaterialKind } from './types';

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const DEFAULT_STRENGTH: Record<VoxelMaterialKind, number> = {
  glass: 0.25,
  foliage: 0.45,
  explosive: 0.55,
  organic: 0.65,
  wood: 0.9,
  brick: 1.15,
  concrete: 1.35,
  emissive: 0.7,
  metal: 2.1,
};

const DEFAULT_NOISE: Record<VoxelMaterialKind, number> = {
  concrete: 0.05,
  brick: 0.075,
  wood: 0.06,
  metal: 0.03,
  glass: 0.02,
  emissive: 0.01,
  foliage: 0.085,
  organic: 0.04,
  explosive: 0.04,
};

/** Named palette constants for super readable AI/human world & model authoring */
export const PAL = {
  AIR: 0,
  GROUND_CONCRETE: 1,
  GROUND_GRID: 2,
  GROUND_GRASS: 3,
  GROUND_GRASS_DARK: 4,
  GROUND_DIRT: 5,
  FOUNDATION: 6,
  CONCRETE_LIGHT: 7,
  CONCRETE_DARK: 8,
  BRICK_RED: 9,
  BRICK_WARM: 10,
  BRICK_DARK: 11,
  PLASTER_CREAM: 12,
  WOOD_PLANK: 13,
  WOOD_DARK: 14,
  WOOD_ROOF: 15,
  WOOD_LOG: 16,
  ROOF_SLATE: 17,
  ROOF_TERRACOTTA: 18,
  STEEL_DARK: 19,
  STEEL_MID: 20,
  STEEL_LIGHT: 21,
  GLASS_SKY: 22,
  LAMP_WARM: 23,
  LAMP_CYAN: 24,
  BARREL_RED: 25,
  BARREL_STRIPE: 26,
  CRATE_WOOD: 27,
  LEAVES_GREEN: 28,
  LEAVES_LIGHT: 29,
  // Vehicle & props
  TRUCK_BLUE: 30,
  TRUCK_TRIM: 31,
  TIRE_BLACK: 32,
  HEADLIGHT: 33,
  TAILLIGHT: 34,
  DOOR_TEAL: 35,
  SOFA_BURGUNDY: 36,
  CARPET_SAND: 37,
  // Character / Soldier ("Рейдер")
  SKIN_LIGHT: 38,
  SKIN_SHADE: 39,
  HAIR_DARK: 40,
  JACKET_OLIVE: 41,
  VEST_TAN: 42,
  PANTS_CHARCOAL: 43,
  BOOTS_BROWN: 44,
  VISOR_AMBER: 45,
  // Creature / Wolf ("Волк")
  WOLF_FUR: 46,
  WOLF_DARK: 47,
  WOLF_BELLY: 48,
  WOLF_EYE: 49,
  // RPG Weapon
  RPG_TUBE: 50,
  RPG_WOOD: 51,
  RPG_WARHEAD: 52,
  // Accent
  CAUTION_YELLOW: 53,
  HAZARD_ORANGE: 54,
} as const;

export class VoxelPalette {
  private entries: Array<PaletteEntry | null> = new Array(256).fill(null);
  private lookup = new Map<string, number>();

  constructor() {
    this.entries[PAL.AIR] = {
      id: 0,
      name: 'Воздух',
      hex: '#000000',
      r: 0,
      g: 0,
      b: 0,
      material: 'glass',
      strength: 0,
      isAir: true,
      noiseAmt: 0,
    };
    this.register(PAL.GROUND_CONCRETE, 'Бетон двора', '#b8b2a6', 'concrete', 99, true);
    this.register(PAL.GROUND_GRID, 'Плиты двора', '#a59f92', 'concrete', 99, true);
    this.register(PAL.GROUND_GRASS, 'Трава', '#6b9446', 'foliage', 99, true);
    this.register(PAL.GROUND_GRASS_DARK, 'Трава тёмная', '#587c3a', 'foliage', 99, true);
    this.register(PAL.GROUND_DIRT, 'Земля', '#7f6246', 'concrete', 99, true);

    this.register(PAL.FOUNDATION, 'Фундамент', '#7c7e80', 'concrete', 1.8);
    this.register(PAL.CONCRETE_LIGHT, 'Бетон светлый', '#ccc7bc', 'concrete', 1.3);
    this.register(PAL.CONCRETE_DARK, 'Бетон тёмный', '#666b70', 'concrete', 1.5);
    this.register(PAL.BRICK_RED, 'Кирпич красный', '#b5563c', 'brick', 1.15);
    this.register(PAL.BRICK_WARM, 'Кирпич тёплый', '#c86c4b', 'brick', 1.15);
    this.register(PAL.BRICK_DARK, 'Кирпич жжёный', '#8e3f2d', 'brick', 1.2);
    this.register(PAL.PLASTER_CREAM, 'Штукатурка', '#e5dccb', 'concrete', 1.0);

    this.register(PAL.WOOD_PLANK, 'Доска', '#b07e4f', 'wood', 0.85);
    this.register(PAL.WOOD_DARK, 'Брус тёмный', '#6e492a', 'wood', 0.95);
    this.register(PAL.WOOD_ROOF, 'Обрешётка', '#8c5e38', 'wood', 0.85);
    this.register(PAL.WOOD_LOG, 'Ствол', '#664329', 'wood', 0.9);
    this.register(PAL.ROOF_SLATE, 'Шифер', '#46525e', 'concrete', 1.0);
    this.register(PAL.ROOF_TERRACOTTA, 'Черепица', '#9d4332', 'brick', 0.95);

    this.register(PAL.STEEL_DARK, 'Сталь тёмная', '#383f47', 'metal', 2.2);
    this.register(PAL.STEEL_MID, 'Сталь', '#646e78', 'metal', 2.0);
    this.register(PAL.STEEL_LIGHT, 'Алюминий', '#a5b0ba', 'metal', 1.7);

    this.register(PAL.GLASS_SKY, 'Стекло', '#88cce8', 'glass', 0.2);
    this.register(PAL.LAMP_WARM, 'Лампа тёплая', '#ffdc80', 'emissive', 0.5);
    this.register(PAL.LAMP_CYAN, 'Неон циан', '#5ceeff', 'emissive', 0.5);

    this.register(PAL.BARREL_RED, 'Бочка (взрыв!)', '#d93829', 'explosive', 0.4);
    this.register(PAL.BARREL_STRIPE, 'Полоса бочки', '#f2e8cf', 'explosive', 0.4);
    this.register(PAL.CRATE_WOOD, 'Ящик', '#c48f50', 'wood', 0.7);
    this.register(PAL.LEAVES_GREEN, 'Листва', '#4f8236', 'foliage', 0.4);
    this.register(PAL.LEAVES_LIGHT, 'Листва светлая', '#6ba346', 'foliage', 0.4);

    this.register(PAL.TRUCK_BLUE, 'Кузов синий', '#376f9c', 'metal', 1.6);
    this.register(PAL.TRUCK_TRIM, 'Отделка кузова', '#e4e6e8', 'metal', 1.4);
    this.register(PAL.TIRE_BLACK, 'Шина', '#25272a', 'organic', 1.1);
    this.register(PAL.HEADLIGHT, 'Фара', '#fff5cc', 'emissive', 0.4);
    this.register(PAL.TAILLIGHT, 'Стоп-сигнал', '#ff3b30', 'emissive', 0.4);
    this.register(PAL.DOOR_TEAL, 'Дверь', '#3a6e6c', 'wood', 0.85);
    this.register(PAL.SOFA_BURGUNDY, 'Диван', '#8b3a3a', 'organic', 0.65);
    this.register(PAL.CARPET_SAND, 'Ковёр', '#d4be96', 'organic', 0.5);

    this.register(PAL.SKIN_LIGHT, 'Кожа', '#e6b894', 'organic', 0.6);
    this.register(PAL.SKIN_SHADE, 'Кожа тень', '#cc966e', 'organic', 0.6);
    this.register(PAL.HAIR_DARK, 'Волосы', '#3c2e24', 'organic', 0.6);
    this.register(PAL.JACKET_OLIVE, 'Куртка олива', '#4f6642', 'organic', 0.7);
    this.register(PAL.VEST_TAN, 'Разгрузка', '#a88f64', 'organic', 0.8);
    this.register(PAL.PANTS_CHARCOAL, 'Брюки', '#363b42', 'organic', 0.7);
    this.register(PAL.BOOTS_BROWN, 'Ботинки', '#4a3222', 'organic', 0.8);
    this.register(PAL.VISOR_AMBER, 'Визор', '#f5a623', 'emissive', 0.6);

    this.register(PAL.WOLF_FUR, 'Мех волка', '#8e9296', 'organic', 0.6);
    this.register(PAL.WOLF_DARK, 'Мех тёмный', '#4c5157', 'organic', 0.6);
    this.register(PAL.WOLF_BELLY, 'Брюхо волка', '#d4d6d9', 'organic', 0.6);
    this.register(PAL.WOLF_EYE, 'Глаз волка', '#ffcc33', 'emissive', 0.6);

    this.register(PAL.RPG_TUBE, 'Труба RPG', '#515e45', 'metal', 2.0);
    this.register(PAL.RPG_WOOD, 'Приклад RPG', '#8b5732', 'wood', 1.0);
    this.register(PAL.RPG_WARHEAD, 'Заряд RPG', '#c93a2b', 'explosive', 0.5);

    this.register(PAL.CAUTION_YELLOW, 'Жёлтый акцент', '#e8b931', 'metal', 1.4);
    this.register(PAL.HAZARD_ORANGE, 'Оранжевый', '#e06e28', 'concrete', 1.1);
  }

  public register(
    id: number,
    name: string,
    hex: string,
    material: VoxelMaterialKind,
    strength?: number,
    isStaticAnchor = false
  ): void {
    const [r, g, b] = hexToRgb01(hex);
    this.entries[id] = {
      id,
      name,
      hex: hex.toLowerCase(),
      r,
      g,
      b,
      material,
      strength: strength ?? DEFAULT_STRENGTH[material],
      isStaticAnchor,
      noiseAmt: isStaticAnchor ? 0.035 : DEFAULT_NOISE[material],
    };
    this.lookup.set(`${hex.toLowerCase()}|${material}`, id);
  }

  public get(id: number): PaletteEntry | null {
    return id > 0 && id < 256 ? this.entries[id] : null;
  }

  /** Find existing palette slot matching hex+material, or allocate a free slot (64..255) */
  public getOrAdd(hex: string, material: VoxelMaterialKind): number {
    const key = `${hex.toLowerCase()}|${material}`;
    const existing = this.lookup.get(key);
    if (existing !== undefined) return existing;
    for (let i = 64; i < 256; i++) {
      if (!this.entries[i]) {
        this.register(i, hex.toUpperCase(), hex, material);
        return i;
      }
    }
    return PAL.CONCRETE_LIGHT;
  }

  public getEditorSwatches(): PaletteEntry[] {
    const out: PaletteEntry[] = [];
    for (let i = 6; i < 55; i++) {
      const e = this.entries[i];
      if (e) out.push(e);
    }
    return out;
  }

  public exportCustom(): Array<{ id: number; hex: string; material: VoxelMaterialKind }> {
    const out: Array<{ id: number; hex: string; material: VoxelMaterialKind }> = [];
    for (let i = 64; i < 256; i++) {
      const e = this.entries[i];
      if (e) out.push({ id: i, hex: e.hex, material: e.material });
    }
    return out;
  }
}

export const sharedPalette = new VoxelPalette();
