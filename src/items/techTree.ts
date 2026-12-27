import { TechNode } from '../types/game';

/** Clean vertical top-down mobile-friendly layout (4 compact columns, width ~520, zero empty top void) */
export const TECH_TREE_NODES: TechNode[] = [
  // ===== TIER 1 (Workbench 1) =====
  { id: 't1_hatchet', tier: 1, itemId: 'metal_hatchet', scrapCost: 20, parentId: null, x: 260, y: 58 },
  { id: 't1_pick', tier: 1, itemId: 'metal_pickaxe', scrapCost: 20, parentId: 't1_hatchet', x: 160, y: 158 },
  { id: 't1_sword', tier: 1, itemId: 'salvaged_sword', scrapCost: 20, parentId: 't1_hatchet', x: 360, y: 158 },

  { id: 't1_bed', tier: 1, itemId: 'bed', scrapCost: 20, parentId: 't1_pick', x: 75, y: 264 },
  { id: 't1_crossbow', tier: 1, itemId: 'crossbow', scrapCost: 50, parentId: 't1_pick', x: 198, y: 264 },
  { id: 't1_db', tier: 1, itemId: 'double_barrel', scrapCost: 125, parentId: 't1_sword', x: 322, y: 264 },
  { id: 't1_cleaver', tier: 1, itemId: 'salvaged_cleaver', scrapCost: 40, parentId: 't1_sword', x: 445, y: 264 },

  { id: 't1_solar', tier: 1, itemId: 'solar_panel', scrapCost: 40, parentId: 't1_bed', x: 75, y: 372 },
  { id: 't1_compound', tier: 1, itemId: 'bow_compound', scrapCost: 75, parentId: 't1_crossbow', x: 198, y: 372 },
  { id: 't1_buck', tier: 1, itemId: 'ammo_buckshot', scrapCost: 50, parentId: 't1_db', x: 322, y: 372 },
  { id: 't1_beancan', tier: 1, itemId: 'beancan', scrapCost: 75, parentId: 't1_cleaver', x: 445, y: 372 },

  { id: 't1_battery', tier: 1, itemId: 'battery', scrapCost: 40, parentId: 't1_solar', x: 75, y: 480 },
  { id: 't1_revolver', tier: 1, itemId: 'revolver', scrapCost: 75, parentId: 't1_compound', x: 198, y: 480 },
  { id: 't1_hoodie', tier: 1, itemId: 'hoodie', scrapCost: 40, parentId: 't1_buck', x: 322, y: 480 },
  { id: 't1_satchel', tier: 1, itemId: 'satchel', scrapCost: 125, parentId: 't1_beancan', x: 445, y: 480 },

  { id: 't1_high_wood', tier: 1, itemId: 'high_wall_wood', scrapCost: 75, parentId: 't1_battery', x: 75, y: 588 },
  { id: 't1_ammo_p', tier: 1, itemId: 'ammo_pistol', scrapCost: 50, parentId: 't1_revolver', x: 198, y: 588 },
  { id: 't1_pants', tier: 1, itemId: 'pants', scrapCost: 40, parentId: 't1_hoodie', x: 322, y: 588 },

  // ===== TIER 2 (Workbench 2) =====
  { id: 't2_syringe', tier: 2, itemId: 'syringe', scrapCost: 75, parentId: null, x: 260, y: 58 },
  { id: 't2_medkit', tier: 2, itemId: 'medkit', scrapCost: 125, parentId: 't2_syringe', x: 115, y: 158 },
  { id: 't2_sar', tier: 2, itemId: 'sar', scrapCost: 125, parentId: 't2_syringe', x: 260, y: 158 },
  { id: 't2_garage', tier: 2, itemId: 'door_garage', scrapCost: 125, parentId: 't2_syringe', x: 405, y: 158 },

  { id: 't2_large_f', tier: 2, itemId: 'large_furnace', scrapCost: 125, parentId: 't2_medkit', x: 75, y: 264 },
  { id: 't2_rs_j', tier: 2, itemId: 'roadsign_jacket', scrapCost: 125, parentId: 't2_medkit', x: 185, y: 264 },
  { id: 't2_ammo_556', tier: 2, itemId: 'ammo_556', scrapCost: 75, parentId: 't2_sar', x: 295, y: 264 },
  { id: 't2_pump', tier: 2, itemId: 'pump_shotgun', scrapCost: 125, parentId: 't2_garage', x: 405, y: 264 },

  { id: 't2_turbine', tier: 2, itemId: 'wind_turbine', scrapCost: 125, parentId: 't2_large_f', x: 75, y: 372 },
  { id: 't2_hazmat', tier: 2, itemId: 'hazmat', scrapCost: 125, parentId: 't2_rs_j', x: 185, y: 372 },
  { id: 't2_thompson', tier: 2, itemId: 'thompson', scrapCost: 125, parentId: 't2_ammo_556', x: 295, y: 372 },
  { id: 't2_flame', tier: 2, itemId: 'flamethrower', scrapCost: 200, parentId: 't2_pump', x: 405, y: 372 },

  { id: 't2_hatch', tier: 2, itemId: 'ladder_hatch', scrapCost: 125, parentId: 't2_turbine', x: 75, y: 480 },
  { id: 't2_holo', tier: 2, itemId: 'sight_holo', scrapCost: 125, parentId: 't2_thompson', x: 198, y: 480 },
  { id: 't2_custom', tier: 2, itemId: 'custom_smg', scrapCost: 125, parentId: 't2_thompson', x: 315, y: 480 },
  { id: 't2_shot_trap', tier: 2, itemId: 'shotgun_trap', scrapCost: 125, parentId: 't2_flame', x: 430, y: 480 },

  { id: 't2_high_stone', tier: 2, itemId: 'high_wall_stone', scrapCost: 125, parentId: 't2_hatch', x: 135, y: 584 },

  // ===== TIER 3 (Workbench 3) =====
  { id: 't3_fm', tier: 3, itemId: 'metal_facemask', scrapCost: 300, parentId: null, x: 260, y: 58 },
  { id: 't3_mc', tier: 3, itemId: 'metal_chestplate', scrapCost: 300, parentId: 't3_fm', x: 115, y: 162 },
  { id: 't3_ak', tier: 3, itemId: 'ak47', scrapCost: 500, parentId: 't3_fm', x: 260, y: 162 },
  { id: 't3_door_arm', tier: 3, itemId: 'door_armored', scrapCost: 300, parentId: 't3_fm', x: 405, y: 162 },

  { id: 't3_mp5', tier: 3, itemId: 'mp5', scrapCost: 300, parentId: 't3_mc', x: 95, y: 274 },
  { id: 't3_bolt', tier: 3, itemId: 'bolt_rifle', scrapCost: 500, parentId: 't3_ak', x: 205, y: 274 },
  { id: 't3_exp_ammo', tier: 3, itemId: 'ammo_556_exp', scrapCost: 250, parentId: 't3_ak', x: 315, y: 274 },
  { id: 't3_c4', tier: 3, itemId: 'c4', scrapCost: 500, parentId: 't3_door_arm', x: 425, y: 274 },

  { id: 't3_8x', tier: 3, itemId: 'sight_8x', scrapCost: 125, parentId: 't3_bolt', x: 145, y: 386 },
  { id: 't3_exp', tier: 3, itemId: 'explosives', scrapCost: 500, parentId: 't3_exp_ammo', x: 280, y: 386 },
  { id: 't3_turret', tier: 3, itemId: 'auto_turret', scrapCost: 350, parentId: 't3_c4', x: 405, y: 386 },

  { id: 't3_rl', tier: 3, itemId: 'rocket_launcher', scrapCost: 500, parentId: 't3_exp', x: 280, y: 496 },
  { id: 't3_rocket', tier: 3, itemId: 'rocket', scrapCost: 500, parentId: 't3_rl', x: 410, y: 496 },
];
