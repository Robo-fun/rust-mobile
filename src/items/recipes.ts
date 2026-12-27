import { Recipe } from '../types/game';

export const RECIPES: Recipe[] = [
  // Construction
  { id: 'r_bp', itemId: 'building_plan', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 1, ingredients: [{ id: 'wood', count: 20 }], blueprintRequired: false },
  { id: 'r_hammer', itemId: 'hammer', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 1, ingredients: [{ id: 'wood', count: 100 }], blueprintRequired: false },
  { id: 'r_tc', itemId: 'tc', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 4, ingredients: [{ id: 'wood', count: 1000 }], blueprintRequired: false },
  { id: 'r_door_wood', itemId: 'door_wood', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'wood', count: 300 }], blueprintRequired: false },
  { id: 'r_door_metal', itemId: 'door_metal', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 4, ingredients: [{ id: 'metal_frag', count: 150 }], blueprintRequired: false },
  { id: 'r_ddoor_wood', itemId: 'double_door_wood', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 4, ingredients: [{ id: 'wood', count: 350 }], blueprintRequired: false },
  { id: 'r_ddoor_metal', itemId: 'double_door_metal', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 5, ingredients: [{ id: 'metal_frag', count: 200 }], blueprintRequired: false },
  { id: 'r_door_garage', itemId: 'door_garage', outputCount: 1, category: 'construction', workbenchLevel: 2, craftTime: 6, ingredients: [{ id: 'metal_frag', count: 300 }, { id: 'gear', count: 2 }], blueprintRequired: true },
  { id: 'r_door_armored', itemId: 'door_armored', outputCount: 1, category: 'construction', workbenchLevel: 3, craftTime: 8, ingredients: [{ id: 'hqm', count: 20 }, { id: 'gear', count: 5 }], blueprintRequired: true },
  { id: 'r_window_bars', itemId: 'window_bars', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'metal_frag', count: 25 }], blueprintRequired: false },
  { id: 'r_ladder_hatch', itemId: 'ladder_hatch', outputCount: 1, category: 'construction', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'metal_frag', count: 300 }, { id: 'gear', count: 3 }], blueprintRequired: true },
  { id: 'r_high_wood', itemId: 'high_wall_wood', outputCount: 1, category: 'construction', workbenchLevel: 1, craftTime: 5, ingredients: [{ id: 'wood', count: 1500 }], blueprintRequired: true },
  { id: 'r_high_stone', itemId: 'high_wall_stone', outputCount: 1, category: 'construction', workbenchLevel: 2, craftTime: 6, ingredients: [{ id: 'stone', count: 1500 }], blueprintRequired: true },
  { id: 'r_key_lock', itemId: 'key_lock', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'wood', count: 75 }], blueprintRequired: false },
  { id: 'r_code_lock', itemId: 'code_lock', outputCount: 1, category: 'construction', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'metal_frag', count: 100 }], blueprintRequired: false },

  // Items & Deployables
  { id: 'r_bag', itemId: 'sleeping_bag', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'cloth', count: 30 }], blueprintRequired: false },
  { id: 'r_bed', itemId: 'bed', outputCount: 1, category: 'items', workbenchLevel: 1, craftTime: 4, ingredients: [{ id: 'cloth', count: 40 }, { id: 'metal_frag', count: 100 }], blueprintRequired: true },
  { id: 'r_box_small', itemId: 'box_small', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'wood', count: 100 }], blueprintRequired: false },
  { id: 'r_box_large', itemId: 'box_large', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'wood', count: 250 }, { id: 'metal_frag', count: 50 }], blueprintRequired: false },
  { id: 'r_campfire', itemId: 'campfire', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'wood', count: 100 }], blueprintRequired: false },
  { id: 'r_furnace', itemId: 'furnace', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 4, ingredients: [{ id: 'stone', count: 200 }, { id: 'wood', count: 100 }, { id: 'low_grade', count: 50 }], blueprintRequired: false },
  { id: 'r_large_furnace', itemId: 'large_furnace', outputCount: 1, category: 'items', workbenchLevel: 2, craftTime: 7, ingredients: [{ id: 'stone', count: 500 }, { id: 'wood', count: 500 }, { id: 'low_grade', count: 75 }], blueprintRequired: true },
  { id: 'r_wb1', itemId: 'workbench_1', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 4, ingredients: [{ id: 'wood', count: 500 }, { id: 'metal_frag', count: 100 }, { id: 'scrap', count: 50 }], blueprintRequired: false },
  { id: 'r_wb2', itemId: 'workbench_2', outputCount: 1, category: 'items', workbenchLevel: 1, craftTime: 6, ingredients: [{ id: 'metal_frag', count: 500 }, { id: 'hqm', count: 20 }, { id: 'scrap', count: 250 }], blueprintRequired: false },
  { id: 'r_wb3', itemId: 'workbench_3', outputCount: 1, category: 'items', workbenchLevel: 2, craftTime: 8, ingredients: [{ id: 'metal_frag', count: 1000 }, { id: 'hqm', count: 100 }, { id: 'scrap', count: 750 }], blueprintRequired: false },
  { id: 'r_research', itemId: 'research_table', outputCount: 1, category: 'items', workbenchLevel: 1, craftTime: 4, ingredients: [{ id: 'metal_frag', count: 200 }, { id: 'scrap', count: 75 }], blueprintRequired: false },
  { id: 'r_repair', itemId: 'repair_bench', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'metal_frag', count: 125 }], blueprintRequired: false },
  { id: 'r_planter', itemId: 'planter', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'wood', count: 200 }, { id: 'tarp', count: 1 }], blueprintRequired: false },
  { id: 'r_water_catcher', itemId: 'water_catcher', outputCount: 1, category: 'items', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'wood', count: 150 }, { id: 'tarp', count: 1 }], blueprintRequired: false },
  { id: 'r_oil_refinery', itemId: 'oil_refinery', outputCount: 1, category: 'items', workbenchLevel: 2, craftTime: 6, ingredients: [{ id: 'metal_frag', count: 500 }, { id: 'low_grade', count: 50 }, { id: 'stone', count: 200 }], blueprintRequired: true },

  // Attachments
  { id: 'r_sight_hm', itemId: 'sight_handmade', outputCount: 1, category: 'items', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'hqm', count: 6 }], blueprintRequired: true },
  { id: 'r_sight_holo', itemId: 'sight_holo', outputCount: 1, category: 'items', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'hqm', count: 12 }, { id: 'tech_trash', count: 1 }], blueprintRequired: true },
  { id: 'r_sight_8x', itemId: 'sight_8x', outputCount: 1, category: 'items', workbenchLevel: 3, craftTime: 5, ingredients: [{ id: 'hqm', count: 40 }], blueprintRequired: true },
  { id: 'r_silencer', itemId: 'silencer', outputCount: 1, category: 'items', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'hqm', count: 5 }], blueprintRequired: true },
  { id: 'r_flash', itemId: 'weapon_flashlight', outputCount: 1, category: 'items', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'hqm', count: 3 }], blueprintRequired: true },
  { id: 'r_laser', itemId: 'weapon_laser', outputCount: 1, category: 'items', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'hqm', count: 7 }, { id: 'tech_trash', count: 1 }], blueprintRequired: true },

  // Resources
  { id: 'r_gp', itemId: 'gunpowder', outputCount: 10, category: 'resources', workbenchLevel: 0, craftTime: 1.5, ingredients: [{ id: 'charcoal', count: 30 }, { id: 'sulfur', count: 20 }], blueprintRequired: false },
  { id: 'r_lg', itemId: 'low_grade', outputCount: 4, category: 'resources', workbenchLevel: 0, craftTime: 1.5, ingredients: [{ id: 'fat', count: 3 }, { id: 'cloth', count: 1 }], blueprintRequired: false },
  { id: 'r_exp', itemId: 'explosives', outputCount: 1, category: 'resources', workbenchLevel: 3, craftTime: 3, ingredients: [{ id: 'gunpowder', count: 50 }, { id: 'low_grade', count: 3 }, { id: 'sulfur', count: 10 }, { id: 'metal_frag', count: 10 }], blueprintRequired: true },

  // Tools
  { id: 'r_rock', itemId: 'rock', outputCount: 1, category: 'tools', workbenchLevel: 0, craftTime: 1, ingredients: [{ id: 'stone', count: 10 }], blueprintRequired: false },
  { id: 'r_torch', itemId: 'torch', outputCount: 1, category: 'tools', workbenchLevel: 0, craftTime: 1, ingredients: [{ id: 'wood', count: 30 }, { id: 'cloth', count: 1 }, { id: 'low_grade', count: 1 }], blueprintRequired: false },
  { id: 'r_bone_knife', itemId: 'bone_knife', outputCount: 1, category: 'tools', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'bone_frag', count: 30 }], blueprintRequired: false },
  { id: 'r_st_hatchet', itemId: 'stone_hatchet', outputCount: 1, category: 'tools', workbenchLevel: 0, craftTime: 2.5, ingredients: [{ id: 'wood', count: 200 }, { id: 'stone', count: 100 }], blueprintRequired: false },
  { id: 'r_st_pick', itemId: 'stone_pickaxe', outputCount: 1, category: 'tools', workbenchLevel: 0, craftTime: 2.5, ingredients: [{ id: 'wood', count: 200 }, { id: 'stone', count: 100 }], blueprintRequired: false },
  { id: 'r_mt_hatchet', itemId: 'metal_hatchet', outputCount: 1, category: 'tools', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'wood', count: 100 }, { id: 'metal_frag', count: 75 }], blueprintRequired: true },
  { id: 'r_mt_pick', itemId: 'metal_pickaxe', outputCount: 1, category: 'tools', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'wood', count: 100 }, { id: 'metal_frag', count: 125 }], blueprintRequired: true },
  { id: 'r_salv_axe', itemId: 'salvaged_axe', outputCount: 1, category: 'tools', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'pipe', count: 1 }, { id: 'blade', count: 5 }], blueprintRequired: true },
  { id: 'r_salv_ice', itemId: 'salvaged_icepick', outputCount: 1, category: 'tools', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'pipe', count: 1 }, { id: 'blade', count: 5 }], blueprintRequired: true },

  // Medical
  { id: 'r_bandage', itemId: 'bandage', outputCount: 1, category: 'medical', workbenchLevel: 0, craftTime: 1.5, ingredients: [{ id: 'cloth', count: 4 }], blueprintRequired: false },
  { id: 'r_syringe', itemId: 'syringe', outputCount: 1, category: 'medical', workbenchLevel: 2, craftTime: 3, ingredients: [{ id: 'cloth', count: 15 }, { id: 'metal_frag', count: 10 }, { id: 'low_grade', count: 10 }], blueprintRequired: true },
  { id: 'r_medkit', itemId: 'medkit', outputCount: 1, category: 'medical', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'syringe', count: 2 }, { id: 'low_grade', count: 10 }], blueprintRequired: true },

  // Clothing
  { id: 'r_burlap_s', itemId: 'burlap_shirt', outputCount: 1, category: 'clothing', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'cloth', count: 20 }], blueprintRequired: false },
  { id: 'r_burlap_t', itemId: 'burlap_trousers', outputCount: 1, category: 'clothing', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'cloth', count: 20 }], blueprintRequired: false },
  { id: 'r_burlap_b', itemId: 'burlap_shoes', outputCount: 1, category: 'clothing', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'cloth', count: 10 }], blueprintRequired: false },
  { id: 'r_wood_chest', itemId: 'wood_chest', outputCount: 1, category: 'clothing', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'wood', count: 300 }, { id: 'rope', count: 1 }], blueprintRequired: false },
  { id: 'r_bone_armor', itemId: 'bone_armor', outputCount: 1, category: 'clothing', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'bone_frag', count: 80 }, { id: 'cloth', count: 30 }], blueprintRequired: false },
  { id: 'r_gloves', itemId: 'leather_gloves', outputCount: 1, category: 'clothing', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'leather', count: 20 }], blueprintRequired: false },
  { id: 'r_hoodie', itemId: 'hoodie', outputCount: 1, category: 'clothing', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'cloth', count: 80 }, { id: 'sewing_kit', count: 1 }], blueprintRequired: true },
  { id: 'r_pants', itemId: 'pants', outputCount: 1, category: 'clothing', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'cloth', count: 70 }, { id: 'sewing_kit', count: 1 }], blueprintRequired: true },
  { id: 'r_boots', itemId: 'boots', outputCount: 1, category: 'clothing', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'leather', count: 20 }, { id: 'metal_frag', count: 15 }, { id: 'sewing_kit', count: 1 }], blueprintRequired: true },
  { id: 'r_coffee', itemId: 'coffee_can', outputCount: 1, category: 'clothing', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'cloth', count: 15 }, { id: 'metal_frag', count: 60 }, { id: 'sewing_kit', count: 1 }], blueprintRequired: true },
  { id: 'r_rs_j', itemId: 'roadsign_jacket', outputCount: 1, category: 'clothing', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'leather', count: 40 }, { id: 'road_sign', count: 3 }, { id: 'sewing_kit', count: 2 }], blueprintRequired: true },
  { id: 'r_rs_k', itemId: 'roadsign_kilt', outputCount: 1, category: 'clothing', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'leather', count: 20 }, { id: 'road_sign', count: 2 }, { id: 'sewing_kit', count: 2 }], blueprintRequired: true },
  { id: 'r_fm', itemId: 'metal_facemask', outputCount: 1, category: 'clothing', workbenchLevel: 3, craftTime: 5, ingredients: [{ id: 'hqm', count: 15 }, { id: 'leather', count: 50 }, { id: 'sewing_kit', count: 6 }], blueprintRequired: true },
  { id: 'r_mc', itemId: 'metal_chestplate', outputCount: 1, category: 'clothing', workbenchLevel: 3, craftTime: 5, ingredients: [{ id: 'hqm', count: 25 }, { id: 'leather', count: 50 }, { id: 'sewing_kit', count: 8 }], blueprintRequired: true },
  { id: 'r_hazmat', itemId: 'hazmat', outputCount: 1, category: 'clothing', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'tarp', count: 5 }, { id: 'sewing_kit', count: 2 }, { id: 'hqm', count: 8 }], blueprintRequired: true },

  // Weapons
  { id: 'r_spear_w', itemId: 'spear_wood', outputCount: 1, category: 'weapons', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'wood', count: 300 }], blueprintRequired: false },
  { id: 'r_spear_s', itemId: 'spear_stone', outputCount: 1, category: 'weapons', workbenchLevel: 0, craftTime: 2.5, ingredients: [{ id: 'spear_wood', count: 1 }, { id: 'stone', count: 100 }, { id: 'cloth', count: 5 }], blueprintRequired: false },
  { id: 'r_club', itemId: 'bone_club', outputCount: 1, category: 'weapons', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'bone_frag', count: 20 }], blueprintRequired: false },
  { id: 'r_machete', itemId: 'machete', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'wood', count: 100 }, { id: 'metal_frag', count: 40 }], blueprintRequired: true },
  { id: 'r_sword', itemId: 'salvaged_sword', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'metal_frag', count: 15 }, { id: 'blade', count: 1 }], blueprintRequired: true },
  { id: 'r_cleaver', itemId: 'salvaged_cleaver', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 3.5, ingredients: [{ id: 'metal_frag', count: 50 }, { id: 'blade', count: 2 }], blueprintRequired: true },
  { id: 'r_bow', itemId: 'bow_hunting', outputCount: 1, category: 'weapons', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'wood', count: 200 }, { id: 'cloth', count: 50 }], blueprintRequired: false },
  { id: 'r_cbow_comp', itemId: 'bow_compound', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 4, ingredients: [{ id: 'wood', count: 100 }, { id: 'metal_frag', count: 75 }, { id: 'rope', count: 2 }], blueprintRequired: true },
  { id: 'r_crossbow', itemId: 'crossbow', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 4, ingredients: [{ id: 'wood', count: 200 }, { id: 'metal_frag', count: 75 }, { id: 'rope', count: 2 }], blueprintRequired: true },
  { id: 'r_eoka', itemId: 'eoka', outputCount: 1, category: 'weapons', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'wood', count: 75 }, { id: 'metal_frag', count: 30 }], blueprintRequired: false },
  { id: 'r_waterpipe', itemId: 'waterpipe', outputCount: 1, category: 'weapons', workbenchLevel: 0, craftTime: 3.5, ingredients: [{ id: 'wood', count: 150 }, { id: 'metal_frag', count: 75 }], blueprintRequired: false },
  { id: 'r_revolver', itemId: 'revolver', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 4, ingredients: [{ id: 'metal_frag', count: 125 }, { id: 'pipe', count: 1 }, { id: 'cloth', count: 25 }], blueprintRequired: true },
  { id: 'r_db', itemId: 'double_barrel', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 4, ingredients: [{ id: 'metal_frag', count: 175 }, { id: 'pipe', count: 2 }], blueprintRequired: true },
  { id: 'r_python', itemId: 'python', outputCount: 1, category: 'weapons', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'pipe', count: 3 }, { id: 'spring', count: 1 }, { id: 'hqm', count: 10 }], blueprintRequired: true },
  { id: 'r_sap', itemId: 'sap', outputCount: 1, category: 'weapons', workbenchLevel: 2, craftTime: 4.5, ingredients: [{ id: 'semi_body', count: 1 }, { id: 'pipe', count: 1 }, { id: 'spring', count: 1 }, { id: 'hqm', count: 4 }], blueprintRequired: true },
  { id: 'r_sar', itemId: 'sar', outputCount: 1, category: 'weapons', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'semi_body', count: 1 }, { id: 'metal_frag', count: 450 }, { id: 'spring', count: 1 }, { id: 'hqm', count: 4 }], blueprintRequired: true },
  { id: 'r_thompson', itemId: 'thompson', outputCount: 1, category: 'weapons', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'smg_body', count: 1 }, { id: 'wood', count: 100 }, { id: 'spring', count: 1 }, { id: 'hqm', count: 10 }], blueprintRequired: true },
  { id: 'r_custom', itemId: 'custom_smg', outputCount: 1, category: 'weapons', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'smg_body', count: 1 }, { id: 'spring', count: 1 }, { id: 'hqm', count: 8 }], blueprintRequired: true },
  { id: 'r_pump', itemId: 'pump_shotgun', outputCount: 1, category: 'weapons', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'pipe', count: 2 }, { id: 'spring', count: 1 }, { id: 'hqm', count: 15 }], blueprintRequired: true },
  { id: 'r_flame', itemId: 'flamethrower', outputCount: 1, category: 'weapons', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'pipe', count: 6 }, { id: 'low_grade', count: 100 }, { id: 'hqm', count: 15 }], blueprintRequired: true },
  { id: 'r_ak', itemId: 'ak47', outputCount: 1, category: 'weapons', workbenchLevel: 3, craftTime: 7, ingredients: [{ id: 'rifle_body', count: 1 }, { id: 'hqm', count: 50 }, { id: 'spring', count: 4 }, { id: 'wood', count: 200 }], blueprintRequired: true },
  { id: 'r_bolt', itemId: 'bolt_rifle', outputCount: 1, category: 'weapons', workbenchLevel: 3, craftTime: 7, ingredients: [{ id: 'rifle_body', count: 1 }, { id: 'hqm', count: 20 }, { id: 'pipe', count: 3 }, { id: 'spring', count: 1 }], blueprintRequired: true },
  { id: 'r_mp5', itemId: 'mp5', outputCount: 1, category: 'weapons', workbenchLevel: 3, craftTime: 6, ingredients: [{ id: 'smg_body', count: 1 }, { id: 'hqm', count: 15 }, { id: 'spring', count: 2 }], blueprintRequired: true },
  { id: 'r_rl', itemId: 'rocket_launcher', outputCount: 1, category: 'weapons', workbenchLevel: 3, craftTime: 7, ingredients: [{ id: 'pipe', count: 4 }, { id: 'hqm', count: 40 }], blueprintRequired: true },
  { id: 'r_beancan', itemId: 'beancan', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'gunpowder', count: 60 }, { id: 'metal_frag', count: 20 }], blueprintRequired: true },
  { id: 'r_satchel', itemId: 'satchel', outputCount: 1, category: 'weapons', workbenchLevel: 1, craftTime: 4, ingredients: [{ id: 'beancan', count: 4 }, { id: 'rope', count: 1 }, { id: 'cloth', count: 10 }], blueprintRequired: true },
  { id: 'r_c4', itemId: 'c4', outputCount: 1, category: 'weapons', workbenchLevel: 3, craftTime: 6, ingredients: [{ id: 'explosives', count: 20 }, { id: 'cloth', count: 5 }, { id: 'tech_trash', count: 2 }], blueprintRequired: true },

  // Ammo
  { id: 'r_arrow_w', itemId: 'arrow_wood', outputCount: 2, category: 'ammo', workbenchLevel: 0, craftTime: 1, ingredients: [{ id: 'wood', count: 25 }, { id: 'stone', count: 10 }], blueprintRequired: false },
  { id: 'r_arrow_b', itemId: 'arrow_bone', outputCount: 2, category: 'ammo', workbenchLevel: 0, craftTime: 1, ingredients: [{ id: 'wood', count: 25 }, { id: 'bone_frag', count: 10 }], blueprintRequired: false },
  { id: 'r_arrow_hv', itemId: 'arrow_hv', outputCount: 2, category: 'ammo', workbenchLevel: 1, craftTime: 1.5, ingredients: [{ id: 'wood', count: 25 }, { id: 'metal_frag', count: 10 }], blueprintRequired: true },
  { id: 'r_arrow_f', itemId: 'arrow_fire', outputCount: 2, category: 'ammo', workbenchLevel: 1, craftTime: 1.5, ingredients: [{ id: 'wood', count: 25 }, { id: 'cloth', count: 2 }, { id: 'low_grade', count: 10 }], blueprintRequired: true },
  { id: 'r_ammo_p', itemId: 'ammo_pistol', outputCount: 4, category: 'ammo', workbenchLevel: 1, craftTime: 1.5, ingredients: [{ id: 'metal_frag', count: 10 }, { id: 'gunpowder', count: 5 }], blueprintRequired: true },
  { id: 'r_ammo_556', itemId: 'ammo_556', outputCount: 3, category: 'ammo', workbenchLevel: 2, craftTime: 1.5, ingredients: [{ id: 'metal_frag', count: 10 }, { id: 'gunpowder', count: 5 }], blueprintRequired: true },
  { id: 'r_ammo_556_exp', itemId: 'ammo_556_exp', outputCount: 2, category: 'ammo', workbenchLevel: 3, craftTime: 2, ingredients: [{ id: 'metal_frag', count: 10 }, { id: 'gunpowder', count: 20 }, { id: 'sulfur', count: 10 }], blueprintRequired: true },
  { id: 'r_ammo_buck', itemId: 'ammo_buckshot', outputCount: 2, category: 'ammo', workbenchLevel: 1, craftTime: 1.5, ingredients: [{ id: 'metal_frag', count: 5 }, { id: 'gunpowder', count: 10 }], blueprintRequired: true },
  { id: 'r_ammo_slug', itemId: 'ammo_slug', outputCount: 2, category: 'ammo', workbenchLevel: 2, craftTime: 1.5, ingredients: [{ id: 'metal_frag', count: 10 }, { id: 'gunpowder', count: 10 }], blueprintRequired: true },
  { id: 'r_rocket', itemId: 'rocket', outputCount: 1, category: 'ammo', workbenchLevel: 3, craftTime: 4, ingredients: [{ id: 'pipe', count: 2 }, { id: 'gunpowder', count: 150 }, { id: 'explosives', count: 10 }], blueprintRequired: true },
  { id: 'r_rocket_inc', itemId: 'rocket_inc', outputCount: 1, category: 'ammo', workbenchLevel: 3, craftTime: 4, ingredients: [{ id: 'pipe', count: 2 }, { id: 'gunpowder', count: 100 }, { id: 'low_grade', count: 75 }], blueprintRequired: true },

  // Traps
  { id: 'r_spikes', itemId: 'spikes', outputCount: 1, category: 'traps', workbenchLevel: 0, craftTime: 2, ingredients: [{ id: 'wood', count: 150 }], blueprintRequired: false },
  { id: 'r_bear_trap', itemId: 'bear_trap', outputCount: 1, category: 'traps', workbenchLevel: 0, craftTime: 3, ingredients: [{ id: 'metal_frag', count: 100 }], blueprintRequired: false },
  { id: 'r_shotgun_trap', itemId: 'shotgun_trap', outputCount: 1, category: 'traps', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'wood', count: 500 }, { id: 'metal_frag', count: 250 }, { id: 'gear', count: 2 }], blueprintRequired: true },
  { id: 'r_flame_turret', itemId: 'flame_turret', outputCount: 1, category: 'traps', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'metal_frag', count: 200 }, { id: 'gear', count: 2 }, { id: 'low_grade', count: 50 }], blueprintRequired: true },
  { id: 'r_auto_turret', itemId: 'auto_turret', outputCount: 1, category: 'traps', workbenchLevel: 3, craftTime: 6, ingredients: [{ id: 'hqm', count: 10 }, { id: 'tech_trash', count: 1 }, { id: 'metal_frag', count: 250 }], blueprintRequired: true },

  // Electrical
  { id: 'r_wire_tool', itemId: 'wire_tool', outputCount: 1, category: 'electrical', workbenchLevel: 0, craftTime: 1, ingredients: [{ id: 'hqm', count: 2 }], blueprintRequired: false },
  { id: 'r_solar', itemId: 'solar_panel', outputCount: 1, category: 'electrical', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'hqm', count: 5 }, { id: 'tech_trash', count: 1 }], blueprintRequired: true },
  { id: 'r_turbine', itemId: 'wind_turbine', outputCount: 1, category: 'electrical', workbenchLevel: 2, craftTime: 5, ingredients: [{ id: 'wood', count: 500 }, { id: 'hqm', count: 10 }, { id: 'gear', count: 3 }], blueprintRequired: true },
  { id: 'r_gen', itemId: 'generator', outputCount: 1, category: 'electrical', workbenchLevel: 2, craftTime: 4, ingredients: [{ id: 'hqm', count: 15 }, { id: 'gear', count: 2 }], blueprintRequired: true },
  { id: 'r_battery', itemId: 'battery', outputCount: 1, category: 'electrical', workbenchLevel: 1, craftTime: 3, ingredients: [{ id: 'hqm', count: 5 }, { id: 'metal_frag', count: 50 }], blueprintRequired: true },
  { id: 'r_switch', itemId: 'switch', outputCount: 1, category: 'electrical', workbenchLevel: 0, craftTime: 1.5, ingredients: [{ id: 'metal_frag', count: 25 }], blueprintRequired: false },
  { id: 'r_lamp', itemId: 'ceiling_light', outputCount: 1, category: 'electrical', workbenchLevel: 0, craftTime: 1.5, ingredients: [{ id: 'metal_frag', count: 30 }], blueprintRequired: false },
  { id: 'r_door_ctrl', itemId: 'door_controller', outputCount: 1, category: 'electrical', workbenchLevel: 1, craftTime: 2, ingredients: [{ id: 'metal_frag', count: 75 }], blueprintRequired: true },
];

export function getRecipeById(id: string): Recipe | undefined {
  return RECIPES.find((r) => r.id === id);
}
