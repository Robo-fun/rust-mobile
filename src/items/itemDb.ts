import { ItemDef } from '../types/game';

const ITEMS_LIST: ItemDef[] = [
  // ===== RESOURCES =====
  {
    id: 'wood', name: 'Дерево', shortName: 'Дерево', description: 'Основной строительный материал и топливо.',
    category: 'resources', maxStack: 1000, iconKey: 'wood', accentColor: '#8f5d32', blueprintDefault: true,
    isFuel: { charcoalRatio: 0.75, burnTime: 2.0 },
  },
  {
    id: 'stone', name: 'Камень', shortName: 'Камень', description: 'Прочный материал для стен и инструментов.',
    category: 'resources', maxStack: 1000, iconKey: 'stone', accentColor: '#8f9399', blueprintDefault: true,
  },
  {
    id: 'metal_ore', name: 'Металлическая руда', shortName: 'Мет. руда', description: 'Переплавляется в печи в фрагменты металла.',
    category: 'resources', maxStack: 1000, iconKey: 'metal_ore', accentColor: '#a86d52', blueprintDefault: true,
    isSmeltable: { output: 'metal_frag', ratio: 1, timeSec: 2.5 },
  },
  {
    id: 'metal_frag', name: 'Фрагменты металла', shortName: 'Металл', description: 'Используется для дверей, оружия и улучшения стен.',
    category: 'resources', maxStack: 1000, iconKey: 'metal_frag', accentColor: '#8fa0ad', blueprintDefault: true,
  },
  {
    id: 'sulfur_ore', name: 'Серная руда', shortName: 'Серн. руда', description: 'Переплавляется в печи в серу для пороха.',
    category: 'resources', maxStack: 1000, iconKey: 'sulfur_ore', accentColor: '#d1b93f', blueprintDefault: true,
    isSmeltable: { output: 'sulfur', ratio: 1, timeSec: 2.0 },
  },
  {
    id: 'sulfur', name: 'Сера', shortName: 'Сера', description: 'Основной компонент для пороха и взрывчатки.',
    category: 'resources', maxStack: 1000, iconKey: 'sulfur', accentColor: '#e0cb4a', blueprintDefault: true,
  },
  {
    id: 'hqm_ore', name: 'Руда МВК (HQM)', shortName: 'МВК руда', description: 'Редкая руда для бронированных стен и топ-оружия.',
    category: 'resources', maxStack: 100, iconKey: 'hqm_ore', accentColor: '#566475', blueprintDefault: true,
    isSmeltable: { output: 'hqm', ratio: 1, timeSec: 4.5 },
  },
  {
    id: 'hqm', name: 'МВК (HQM)', shortName: 'МВК', description: 'Металл высокого качества.',
    category: 'resources', maxStack: 100, iconKey: 'hqm', accentColor: '#768ca8', blueprintDefault: true,
  },
  {
    id: 'charcoal', name: 'Уголь', shortName: 'Уголь', description: 'Образуется при сгорании дерева в печи.',
    category: 'resources', maxStack: 1000, iconKey: 'charcoal', accentColor: '#363434', blueprintDefault: true,
  },
  {
    id: 'gunpowder', name: 'Порох', shortName: 'Порох', description: 'Необходим для патронов и взрывчатки.',
    category: 'resources', maxStack: 1000, iconKey: 'gunpowder', accentColor: '#595954', blueprintDefault: true,
  },
  {
    id: 'explosives', name: 'Взрывчатое вещество', shortName: 'Взрывч.', description: 'Компонент для C4 и ракет.',
    category: 'resources', maxStack: 100, iconKey: 'explosives', accentColor: '#c94c38', tier: 3, scrapResearchCost: 500,
  },
  {
    id: 'cloth', name: 'Ткань', shortName: 'Ткань', description: 'Добывается из конопли и животных.',
    category: 'resources', maxStack: 1000, iconKey: 'cloth', accentColor: '#c2b59b', blueprintDefault: true,
  },
  {
    id: 'leather', name: 'Кожа', shortName: 'Кожа', description: 'Срезается с животных для брони и одежды.',
    category: 'resources', maxStack: 1000, iconKey: 'leather', accentColor: '#7d4c2a', blueprintDefault: true,
  },
  {
    id: 'fat', name: 'Животный жир', shortName: 'Жир', description: 'Используется для создания топлива низкого качества.',
    category: 'resources', maxStack: 500, iconKey: 'fat', accentColor: '#e8d9aa', blueprintDefault: true,
  },
  {
    id: 'crude_oil', name: 'Сырая нефть', shortName: 'Нефть', description: 'Перегоняется в НПЗ в топливо низкого качества.',
    category: 'resources', maxStack: 500, iconKey: 'crude_oil', accentColor: '#26211c', blueprintDefault: true,
    isSmeltable: { output: 'low_grade', ratio: 3, timeSec: 2.0 },
  },
  {
    id: 'low_grade', name: 'Топливо (LG)', shortName: 'Топливо', description: 'Для печей, бензопилы, шприцов и огнемёта.',
    category: 'resources', maxStack: 500, iconKey: 'low_grade', accentColor: '#b83f2a', blueprintDefault: true,
  },
  {
    id: 'bone_frag', name: 'Кости', shortName: 'Кости', description: 'Для костяного ножа и брони.',
    category: 'resources', maxStack: 1000, iconKey: 'bone', accentColor: '#d9d3c5', blueprintDefault: true,
  },
  {
    id: 'skull', name: 'Череп', shortName: 'Череп', description: 'Трофей с животных и врагов.',
    category: 'resources', maxStack: 20, iconKey: 'skull', accentColor: '#ded7c8', blueprintDefault: true,
  },
  {
    id: 'scrap', name: 'Скрап (Металлолом)', shortName: 'Скрап', description: 'Главная валюта для верстаков и изучения чертежей.',
    category: 'resources', maxStack: 1000, iconKey: 'scrap', accentColor: '#d9822b', blueprintDefault: true,
  },
  {
    id: 'hemp_seed', name: 'Семя конопли', shortName: 'Семя', description: 'Можно посадить в грядку.',
    category: 'resources', maxStack: 50, iconKey: 'seed', accentColor: '#6c8e3c', blueprintDefault: true,
  },

  // ===== COMPONENTS =====
  {
    id: 'rope', name: 'Верёвка', shortName: 'Верёвка', description: 'Компонент для одежды, луков и ловушек.',
    category: 'components', maxStack: 50, iconKey: 'rope', accentColor: '#b59a6e',
    recycleYield: [{ id: 'cloth', count: 15 }],
  },
  {
    id: 'tarp', name: 'Брезент', shortName: 'Брезент', description: 'Плотный водостойкий материал.',
    category: 'components', maxStack: 20, iconKey: 'tarp', accentColor: '#3d749c',
    recycleYield: [{ id: 'cloth', count: 50 }],
  },
  {
    id: 'sewing_kit', name: 'Швейный набор', shortName: 'Швейный', description: 'Нужен для продвинутой одежды и брони.',
    category: 'components', maxStack: 20, iconKey: 'sewing_kit', accentColor: '#6d9b60',
    recycleYield: [{ id: 'cloth', count: 10 }, { id: 'rope', count: 2 }],
  },
  {
    id: 'pipe', name: 'Металлическая труба', shortName: 'Труба', description: 'Основа для стволов и ракетниц.',
    category: 'components', maxStack: 20, iconKey: 'pipe', accentColor: '#7b8794',
    recycleYield: [{ id: 'scrap', count: 5 }, { id: 'hqm', count: 1 }],
  },
  {
    id: 'gear', name: 'Шестерёнка', shortName: 'Шестерня', description: 'Нужна для дверей, турелей и арбалетов.',
    category: 'components', maxStack: 20, iconKey: 'gear', accentColor: '#8d7d6a',
    recycleYield: [{ id: 'scrap', count: 10 }, { id: 'metal_frag', count: 13 }],
  },
  {
    id: 'spring', name: 'Пружина', shortName: 'Пружина', description: 'Деталь для огнестрельного оружия.',
    category: 'components', maxStack: 20, iconKey: 'spring', accentColor: '#98a0a6',
    recycleYield: [{ id: 'scrap', count: 10 }, { id: 'hqm', count: 1 }],
  },
  {
    id: 'blade', name: 'Металлическое лезвие', shortName: 'Лезвие', description: 'Для холодного оружия и инструментов.',
    category: 'components', maxStack: 20, iconKey: 'blade', accentColor: '#a6aeb5',
    recycleYield: [{ id: 'scrap', count: 2 }, { id: 'metal_frag', count: 15 }],
  },
  {
    id: 'road_sign', name: 'Дорожный знак', shortName: 'Знак', description: 'Материал для брони дорожного знака.',
    category: 'components', maxStack: 20, iconKey: 'road_sign', accentColor: '#c9a63a',
    recycleYield: [{ id: 'scrap', count: 5 }, { id: 'hqm', count: 1 }],
  },
  {
    id: 'smg_body', name: 'Корпус ПП', shortName: 'Корпус ПП', description: 'Основная часть для пистолетов-пулемётов.',
    category: 'components', maxStack: 10, iconKey: 'gun_body', accentColor: '#66717d',
    recycleYield: [{ id: 'scrap', count: 15 }, { id: 'hqm', count: 2 }],
  },
  {
    id: 'semi_body', name: 'Корпус полуавтомата', shortName: 'Корп. ПА', description: 'Нужен для SAR и SAP.',
    category: 'components', maxStack: 10, iconKey: 'gun_body', accentColor: '#756f68',
    recycleYield: [{ id: 'scrap', count: 15 }, { id: 'hqm', count: 2 }, { id: 'metal_frag', count: 75 }],
  },
  {
    id: 'rifle_body', name: 'Корпус винтовки', shortName: 'Корп. винт.', description: 'Нужен для АК-47 и болтовки.',
    category: 'components', maxStack: 10, iconKey: 'rifle_body', accentColor: '#565f6b',
    recycleYield: [{ id: 'scrap', count: 25 }, { id: 'hqm', count: 2 }],
  },
  {
    id: 'tech_trash', name: 'Микросхемы', shortName: 'Микросх.', description: 'Редкая электроника для C4 и турелей.',
    category: 'components', maxStack: 50, iconKey: 'tech_trash', accentColor: '#3f8c5c',
    recycleYield: [{ id: 'scrap', count: 20 }, { id: 'hqm', count: 1 }],
  },
  {
    id: 'fuse', name: 'Предохранитель', shortName: 'Предохр.', description: 'Вставляется в щитки на РТ для открытия бункера.',
    category: 'components', maxStack: 10, iconKey: 'fuse', accentColor: '#d9a441', isFuse: true,
    recycleYield: [{ id: 'scrap', count: 20 }],
  },
  {
    id: 'card_green', name: 'Зелёная ключ-карта', shortName: 'Зел. карта', description: 'Открывает двери уровня 1 на РТ.',
    category: 'misc', maxStack: 1, maxDurability: 4, iconKey: 'keycard', accentColor: '#4da851', isKeycard: 'green',
  },
  {
    id: 'card_blue', name: 'Синяя ключ-карта', shortName: 'Син. карта', description: 'Открывает двери уровня 2 на Маяке и Военной базе.',
    category: 'misc', maxStack: 1, maxDurability: 4, iconKey: 'keycard', accentColor: '#3887cc', isKeycard: 'blue',
  },
  {
    id: 'card_red', name: 'Красная ключ-карта', shortName: 'Крас. карта', description: 'Открывает главный бункер Военной базы.',
    category: 'misc', maxStack: 1, maxDurability: 4, iconKey: 'keycard', accentColor: '#cc3b38', isKeycard: 'red',
  },

  // ===== CONSTRUCTION TOOLS =====
  {
    id: 'building_plan', name: 'План строительства', shortName: 'План стр.', description: 'Размещает соломенные блоки с привязкой к сетке.',
    category: 'construction', maxStack: 1, iconKey: 'blueprint', accentColor: '#3d8eb9', blueprintDefault: true, isBuildingPlan: true,
  },
  {
    id: 'hammer', name: 'Киянка', shortName: 'Киянка', description: 'Улучшает, чинит, поворачивает и сносит постройки.',
    category: 'construction', maxStack: 1, iconKey: 'hammer', accentColor: '#a87d4b', blueprintDefault: true, isHammer: true,
  },
  {
    id: 'wire_tool', name: 'Инструмент для проводов', shortName: 'Провода', description: 'Соединяет генераторы, батареи, лампы и турели.',
    category: 'electrical', maxStack: 1, iconKey: 'wire_tool', accentColor: '#e08b36', blueprintDefault: true, isWireTool: true,
  },

  // ===== TOOLS =====
  {
    id: 'rock', name: 'Камень (инструмент)', shortName: 'Камень', description: 'Стартовый инструмент для выживания.',
    category: 'tools', maxStack: 1, maxDurability: 100, iconKey: 'rock_tool', accentColor: '#8e8d8a', blueprintDefault: true,
    weapon: { damage: 10, fireRate: 1.5, reloadTime: 0, magSize: 0, range: 2.8, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 10, gatherStone: 12, gatherMetal: 8, gatherFlesh: 6 },
  },
  {
    id: 'torch', name: 'Факел', shortName: 'Факел', description: 'Освещает дорогу ночью и немного греет.',
    category: 'tools', maxStack: 1, maxDurability: 100, iconKey: 'torch', accentColor: '#eb8334', blueprintDefault: true,
    weapon: { damage: 8, fireRate: 1.4, reloadTime: 0, magSize: 0, range: 2.7, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 2, gatherStone: 1, gatherMetal: 1, gatherFlesh: 2 },
  },
  {
    id: 'bone_knife', name: 'Костяной нож', shortName: 'Кост. нож', description: 'Отлично подходит для разделки туш животных.',
    category: 'tools', maxStack: 1, maxDurability: 120, iconKey: 'knife', accentColor: '#d9d3c5', blueprintDefault: true,
    weapon: { damage: 18, fireRate: 2.4, reloadTime: 0, magSize: 0, range: 2.8, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 5, gatherStone: 4, gatherMetal: 3, gatherFlesh: 28 },
  },
  {
    id: 'stone_hatchet', name: 'Каменный топор', shortName: 'Каменный топор', description: 'Надёжный инструмент для рубки деревьев.',
    category: 'tools', maxStack: 1, maxDurability: 150, iconKey: 'hatchet', accentColor: '#9c968b', blueprintDefault: true,
    weapon: { damage: 16, fireRate: 1.8, reloadTime: 0, magSize: 0, range: 3.0, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 24, gatherStone: 10, gatherMetal: 8, gatherFlesh: 16 },
  },
  {
    id: 'stone_pickaxe', name: 'Каменная кирка', shortName: 'Каменная кирка', description: 'Добывает камень, металл и серу быстрее камня.',
    category: 'tools', maxStack: 1, maxDurability: 150, iconKey: 'pickaxe', accentColor: '#8d9299', blueprintDefault: true,
    weapon: { damage: 16, fireRate: 1.7, reloadTime: 0, magSize: 0, range: 3.0, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 8, gatherStone: 26, gatherMetal: 22, gatherFlesh: 10, raidMult: 0.25 },
  },
  {
    id: 'metal_hatchet', name: 'Металлический топор', shortName: 'Металл. топор', description: 'Быстро валит деревья и рубит деревянные двери.',
    category: 'tools', maxStack: 1, maxDurability: 250, iconKey: 'hatchet_metal', accentColor: '#7892a8', tier: 1, scrapResearchCost: 75,
    weapon: { damage: 22, fireRate: 2.0, reloadTime: 0, magSize: 0, range: 3.1, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 42, gatherStone: 12, gatherMetal: 12, gatherFlesh: 24, raidMult: 0.35 },
    repairCost: [{ id: 'metal_frag', count: 30 }],
  },
  {
    id: 'metal_pickaxe', name: 'Металлическая кирка', shortName: 'Металл. кирка', description: 'Высокая скорость добычи руды и эко-рейда мягкой стороны.',
    category: 'tools', maxStack: 1, maxDurability: 250, iconKey: 'pickaxe_metal', accentColor: '#69859e', tier: 1, scrapResearchCost: 75,
    weapon: { damage: 22, fireRate: 1.9, reloadTime: 0, magSize: 0, range: 3.1, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 10, gatherStone: 46, gatherMetal: 40, gatherFlesh: 12, raidMult: 0.55 },
    repairCost: [{ id: 'metal_frag', count: 40 }],
  },
  {
    id: 'salvaged_axe', name: 'Самодельный топор', shortName: 'Самод. топор', description: 'Тяжёлый топор из металлолома.',
    category: 'tools', maxStack: 1, maxDurability: 300, iconKey: 'hatchet_metal', accentColor: '#b85c38', tier: 2, scrapResearchCost: 125,
    weapon: { damage: 30, fireRate: 1.6, reloadTime: 0, magSize: 0, range: 3.2, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 62, gatherStone: 14, gatherMetal: 12, gatherFlesh: 30, raidMult: 0.5 },
  },
  {
    id: 'salvaged_icepick', name: 'Самодельный ледоруб', shortName: 'Ледоруб', description: 'Максимальная ручная добыча руды.',
    category: 'tools', maxStack: 1, maxDurability: 300, iconKey: 'pickaxe_metal', accentColor: '#b85c38', tier: 2, scrapResearchCost: 125,
    weapon: { damage: 28, fireRate: 1.6, reloadTime: 0, magSize: 0, range: 3.2, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherWood: 12, gatherStone: 64, gatherMetal: 58, gatherFlesh: 14, raidMult: 0.8 },
  },
  {
    id: 'chainsaw', name: 'Бензопила', shortName: 'Бензопила', description: 'Работает на топливе. Срезает лес за секунды.',
    category: 'tools', maxStack: 1, maxDurability: 350, iconKey: 'chainsaw', accentColor: '#d9702b', tier: 2, scrapResearchCost: 250,
    weapon: { damage: 15, fireRate: 7.5, reloadTime: 2.0, magSize: 50, range: 3.2, velocity: 0, spread: 0, recoilX: 0.3, recoilY: 0.5, auto: true, ammoType: 'low_grade', isMelee: true, gatherWood: 38, gatherStone: 4, gatherMetal: 4, gatherFlesh: 22 },
  },
  {
    id: 'jackhammer', name: 'Отбойный молоток', shortName: 'Отбойник', description: 'Молниеносно ломает руду и мягкую сторону камня.',
    category: 'tools', maxStack: 1, maxDurability: 400, iconKey: 'jackhammer', accentColor: '#d9a42b', tier: 2, scrapResearchCost: 250,
    weapon: { damage: 18, fireRate: 8.0, reloadTime: 0, magSize: 0, range: 3.0, velocity: 0, spread: 0, recoilX: 0.3, recoilY: 0.4, auto: true, ammoType: '', isMelee: true, gatherWood: 6, gatherStone: 48, gatherMetal: 44, gatherFlesh: 8, raidMult: 0.65 },
  },

  // ===== WEAPONS (MELEE + RANGED) =====
  {
    id: 'spear_wood', name: 'Деревянное копьё', shortName: 'Копьё', description: 'Хорошая дальность удара. Можно метать.',
    category: 'weapons', maxStack: 1, maxDurability: 100, iconKey: 'spear', accentColor: '#9c7040', blueprintDefault: true,
    weapon: { damage: 25, fireRate: 1.3, reloadTime: 0, magSize: 0, range: 4.0, velocity: 28, spread: 0.01, recoilX: 0, recoilY: 0, auto: false, ammoType: '', isMelee: true, isThrowable: true, gatherWood: 4, gatherStone: 2, gatherMetal: 1, gatherFlesh: 14 },
  },
  {
    id: 'spear_stone', name: 'Каменное копьё', shortName: 'Кам. копьё', description: 'Усиленное копьё с каменным наконечником.',
    category: 'weapons', maxStack: 1, maxDurability: 120, iconKey: 'spear_stone', accentColor: '#8d9299', blueprintDefault: true,
    weapon: { damage: 35, fireRate: 1.35, reloadTime: 0, magSize: 0, range: 4.2, velocity: 30, spread: 0.01, recoilX: 0, recoilY: 0, auto: false, ammoType: '', isMelee: true, isThrowable: true, gatherWood: 5, gatherStone: 3, gatherMetal: 2, gatherFlesh: 18 },
  },
  {
    id: 'bone_club', name: 'Костяная дубина', shortName: 'Дубина', description: 'Простое и быстрое оружие ближнего боя.',
    category: 'weapons', maxStack: 1, maxDurability: 120, iconKey: 'club', accentColor: '#d9d3c5', blueprintDefault: true,
    weapon: { damage: 16, fireRate: 2.3, reloadTime: 0, magSize: 0, range: 2.8, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherFlesh: 14 },
  },
  {
    id: 'machete', name: 'Мачете', shortName: 'Мачете', description: 'Быстрые режущие удары.',
    category: 'weapons', maxStack: 1, maxDurability: 160, iconKey: 'sword', accentColor: '#8f9aa3', tier: 1, scrapResearchCost: 20,
    weapon: { damage: 32, fireRate: 2.2, reloadTime: 0, magSize: 0, range: 3.1, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherFlesh: 24 },
  },
  {
    id: 'salvaged_sword', name: 'Меч из рессоры', shortName: 'Меч', description: 'Сильный урон в ближнем бою.',
    category: 'weapons', maxStack: 1, maxDurability: 200, iconKey: 'sword', accentColor: '#b36b3b', tier: 1, scrapResearchCost: 75,
    weapon: { damage: 45, fireRate: 1.6, reloadTime: 0, magSize: 0, range: 3.4, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherFlesh: 28 },
  },
  {
    id: 'salvaged_cleaver', name: 'Тесак', shortName: 'Тесак', description: 'Максимальный урон и разделка в ближнем бою.',
    category: 'weapons', maxStack: 1, maxDurability: 200, iconKey: 'cleaver', accentColor: '#c95c38', tier: 1, scrapResearchCost: 75,
    weapon: { damage: 55, fireRate: 1.25, reloadTime: 0, magSize: 0, range: 3.3, velocity: 0, spread: 0, recoilX: 0, recoilY: 0, auto: true, ammoType: '', isMelee: true, gatherFlesh: 36 },
  },
  {
    id: 'bow_hunting', name: 'Охотничий лук', shortName: 'Лук', description: 'Удерживайте атаку, чтобы натянуть тетиву.',
    category: 'weapons', maxStack: 1, maxDurability: 100, iconKey: 'bow', accentColor: '#8f6236', blueprintDefault: true,
    weapon: { damage: 50, fireRate: 0.9, reloadTime: 0.9, magSize: 1, range: 90, velocity: 50, spread: 0.015, recoilX: 0.5, recoilY: 1.2, auto: false, ammoType: 'arrow_wood', isBow: true, adsFov: 56 },
  },
  {
    id: 'bow_compound', name: 'Составной лук', shortName: 'Сост. лук', description: 'При удержании натяжения резко растёт урон.',
    category: 'weapons', maxStack: 1, maxDurability: 150, iconKey: 'bow_compound', accentColor: '#4e5964', tier: 1, scrapResearchCost: 75,
    weapon: { damage: 85, fireRate: 0.7, reloadTime: 1.0, magSize: 1, range: 140, velocity: 72, spread: 0.006, recoilX: 0.4, recoilY: 1.0, auto: false, ammoType: 'arrow_wood', isBow: true, adsFov: 52 },
  },
  {
    id: 'crossbow', name: 'Арбалет', shortName: 'Арбалет', description: 'Мощное примитивное оружие с высокой скоростью стрелы.',
    category: 'weapons', maxStack: 1, maxDurability: 160, iconKey: 'crossbow', accentColor: '#755336', tier: 1, scrapResearchCost: 75,
    weapon: { damage: 60, fireRate: 0.8, reloadTime: 2.4, magSize: 1, range: 130, velocity: 75, spread: 0.008, recoilX: 0.6, recoilY: 1.8, auto: false, ammoType: 'arrow_wood', adsFov: 52, supportsAttachments: true },
  },
  {
    id: 'eoka', name: 'Самопал (Eoka)', shortName: 'Eoka', description: 'Высекает искру и стреляет картечью — с шансом осечки!',
    category: 'weapons', maxStack: 1, maxDurability: 60, iconKey: 'eoka', accentColor: '#73573d', blueprintDefault: true,
    weapon: { damage: 16, fireRate: 1.2, reloadTime: 3.0, magSize: 1, range: 25, velocity: 90, spread: 0.14, recoilX: 4, recoilY: 9, auto: false, ammoType: 'ammo_buckshot', pellets: 8, isEoka: true, adsFov: 60 },
  },
  {
    id: 'waterpipe', name: 'Водопроводный дробовик', shortName: 'Водопров.', description: 'Однозарядный дробовик из трубы.',
    category: 'weapons', maxStack: 1, maxDurability: 100, iconKey: 'shotgun', accentColor: '#69727d', blueprintDefault: true,
    weapon: { damage: 18, fireRate: 0.8, reloadTime: 2.8, magSize: 1, range: 30, velocity: 100, spread: 0.12, recoilX: 3.5, recoilY: 8.5, auto: false, ammoType: 'ammo_buckshot', pellets: 9, adsFov: 58 },
  },
  {
    id: 'revolver', name: 'Револьвер', shortName: 'Револьв.', description: 'Быстрый 8-зарядный пистолет первого уровня.',
    category: 'weapons', maxStack: 1, maxDurability: 150, iconKey: 'pistol', accentColor: '#707780', tier: 1, scrapResearchCost: 75,
    weapon: { damage: 35, fireRate: 5.5, reloadTime: 2.4, magSize: 8, range: 85, velocity: 170, spread: 0.025, recoilX: 1.1, recoilY: 3.0, auto: false, ammoType: 'ammo_pistol', adsFov: 56, supportsAttachments: true },
  },
  {
    id: 'double_barrel', name: 'Двустволка', shortName: 'Двуств.', description: 'Смертоносна вблизи за два быстрых выстрела.',
    category: 'weapons', maxStack: 1, maxDurability: 150, iconKey: 'db', accentColor: '#7a593a', tier: 1, scrapResearchCost: 125,
    weapon: { damage: 19, fireRate: 3.2, reloadTime: 3.2, magSize: 2, range: 28, velocity: 105, spread: 0.13, recoilX: 3.0, recoilY: 9.0, auto: false, ammoType: 'ammo_buckshot', pellets: 9, adsFov: 58 },
  },
  {
    id: 'python', name: 'Питон', shortName: 'Питон', description: 'Тяжёлый револьвер с огромным уроном.',
    category: 'weapons', maxStack: 1, maxDurability: 200, iconKey: 'revolver', accentColor: '#9aa3ad', tier: 2, scrapResearchCost: 125,
    weapon: { damage: 55, fireRate: 4.5, reloadTime: 2.7, magSize: 6, range: 110, velocity: 190, spread: 0.015, recoilX: 1.8, recoilY: 5.2, auto: false, ammoType: 'ammo_pistol', adsFov: 52, supportsAttachments: true },
  },
  {
    id: 'sap', name: 'Полуавтом. пистолет (SAP)', shortName: 'SAP', description: 'Скорострельный надёжный пистолет.',
    category: 'weapons', maxStack: 1, maxDurability: 220, iconKey: 'pistol', accentColor: '#565c63', tier: 2, scrapResearchCost: 125,
    weapon: { damage: 40, fireRate: 6.5, reloadTime: 2.2, magSize: 10, range: 95, velocity: 185, spread: 0.018, recoilX: 1.0, recoilY: 2.6, auto: false, ammoType: 'ammo_pistol', adsFov: 54, supportsAttachments: true },
  },
  {
    id: 'sar', name: 'Полуавтом. винтовка (SAR)', shortName: 'SAR', description: 'Лучшая рабочая винтовка 2-го тира.',
    category: 'weapons', maxStack: 1, maxDurability: 260, iconKey: 'rifle', accentColor: '#6d7569', tier: 2, scrapResearchCost: 125,
    weapon: { damage: 40, fireRate: 5.5, reloadTime: 2.8, magSize: 16, range: 170, velocity: 260, spread: 0.009, recoilX: 0.9, recoilY: 2.8, auto: false, ammoType: 'ammo_556', adsFov: 48, supportsAttachments: true },
  },
  {
    id: 'thompson', name: 'Томпсон', shortName: 'Томпсон', description: 'Классический ПП с мягкой отдачей.',
    category: 'weapons', maxStack: 1, maxDurability: 240, iconKey: 'smg', accentColor: '#78573a', tier: 2, scrapResearchCost: 125,
    weapon: { damage: 37, fireRate: 7.7, reloadTime: 2.6, magSize: 20, range: 100, velocity: 175, spread: 0.022, recoilX: 1.1, recoilY: 2.1, auto: true, ammoType: 'ammo_pistol', adsFov: 52, supportsAttachments: true },
  },
  {
    id: 'custom_smg', name: 'Самодельный ПП', shortName: 'Сам. ПП', description: 'Безумная скорострельность вблизи.',
    category: 'weapons', maxStack: 1, maxDurability: 240, iconKey: 'smg', accentColor: '#666b70', tier: 2, scrapResearchCost: 125,
    weapon: { damage: 30, fireRate: 10.0, reloadTime: 2.5, magSize: 24, range: 85, velocity: 165, spread: 0.032, recoilX: 1.4, recoilY: 2.3, auto: true, ammoType: 'ammo_pistol', adsFov: 54, supportsAttachments: true },
  },
  {
    id: 'pump_shotgun', name: 'Помповый дробовик', shortName: 'Помпа', description: 'Надёжный дробовик на 6 патронов.',
    category: 'weapons', maxStack: 1, maxDurability: 220, iconKey: 'shotgun', accentColor: '#4c5259', tier: 2, scrapResearchCost: 125,
    weapon: { damage: 17, fireRate: 1.0, reloadTime: 3.4, magSize: 6, range: 36, velocity: 120, spread: 0.095, recoilX: 2.2, recoilY: 6.5, auto: false, ammoType: 'ammo_buckshot', pellets: 10, adsFov: 56, supportsAttachments: true },
  },
  {
    id: 'flamethrower', name: 'Огнемёт', shortName: 'Огнемёт', description: 'Поджигает врагов и деревянные постройки!',
    category: 'weapons', maxStack: 1, maxDurability: 250, iconKey: 'flamethrower', accentColor: '#d95b2b', tier: 2, scrapResearchCost: 250,
    weapon: { damage: 16, fireRate: 10, reloadTime: 2.5, magSize: 100, range: 11, velocity: 22, spread: 0.08, recoilX: 0.2, recoilY: 0.3, auto: true, ammoType: 'low_grade', isFlamethrower: true, raidMult: 1.4, adsFov: 64 },
  },
  {
    id: 'ak47', name: 'Штурмовая винтовка (AK-47)', shortName: 'AK-47', description: 'Легендарный автомат с высоким уроном и фирменной отдачей.',
    category: 'weapons', maxStack: 1, maxDurability: 350, iconKey: 'ak47', accentColor: '#8c5332', tier: 3, scrapResearchCost: 500,
    weapon: { damage: 50, fireRate: 7.5, reloadTime: 3.0, magSize: 30, range: 220, velocity: 290, spread: 0.011, recoilX: 1.7, recoilY: 3.1, auto: true, ammoType: 'ammo_556', adsFov: 46, supportsAttachments: true },
  },
  {
    id: 'lr300', name: 'LR-300', shortName: 'LR-300', description: 'Высокоточная штурмовая винтовка с мягкой отдачей.',
    category: 'weapons', maxStack: 1, maxDurability: 350, iconKey: 'rifle', accentColor: '#3f454d', tier: 3, scrapResearchCost: 500,
    weapon: { damage: 42, fireRate: 8.3, reloadTime: 2.6, magSize: 30, range: 210, velocity: 285, spread: 0.008, recoilX: 0.9, recoilY: 2.1, auto: true, ammoType: 'ammo_556', adsFov: 46, supportsAttachments: true },
  },
  {
    id: 'mp5', name: 'MP5A4', shortName: 'MP5A4', description: 'Элитный ПП на 30 патронов.',
    category: 'weapons', maxStack: 1, maxDurability: 300, iconKey: 'smg', accentColor: '#454a52', tier: 3, scrapResearchCost: 500,
    weapon: { damage: 35, fireRate: 10.0, reloadTime: 2.5, magSize: 30, range: 115, velocity: 195, spread: 0.018, recoilX: 1.0, recoilY: 2.0, auto: true, ammoType: 'ammo_pistol', adsFov: 50, supportsAttachments: true },
  },
  {
    id: 'bolt_rifle', name: 'Болтовка (Bolt Action)', shortName: 'Болтовка', description: 'Дальнобойная снайперская винтовка.',
    category: 'weapons', maxStack: 1, maxDurability: 300, iconKey: 'sniper', accentColor: '#697068', tier: 3, scrapResearchCost: 500,
    weapon: { damage: 80, fireRate: 0.7, reloadTime: 3.4, magSize: 4, range: 380, velocity: 420, spread: 0.002, recoilX: 1.0, recoilY: 6.0, auto: false, ammoType: 'ammo_556', adsFov: 28, supportsAttachments: true },
  },
  {
    id: 'l96', name: 'L96 Rifle', shortName: 'L96', description: 'Сверхдальняя армейская снайперская винтовка.',
    category: 'weapons', maxStack: 1, maxDurability: 350, iconKey: 'sniper', accentColor: '#4a5d4b', tier: 3,
    weapon: { damage: 90, fireRate: 0.8, reloadTime: 3.0, magSize: 5, range: 480, velocity: 520, spread: 0.001, recoilX: 0.8, recoilY: 5.5, auto: false, ammoType: 'ammo_556', adsFov: 22, supportsAttachments: true },
  },
  {
    id: 'm249', name: 'Пулемёт M249', shortName: 'M249', description: 'Короб на 100 патронов. Падает с вертолёта и ящиков.',
    category: 'weapons', maxStack: 1, maxDurability: 500, iconKey: 'lmg', accentColor: '#52575c', tier: 3,
    weapon: { damage: 65, fireRate: 8.3, reloadTime: 4.8, magSize: 100, range: 280, velocity: 330, spread: 0.012, recoilX: 1.6, recoilY: 2.9, auto: true, ammoType: 'ammo_556', adsFov: 46, supportsAttachments: true },
  },
  {
    id: 'spas12', name: 'SPAS-12', shortName: 'SPAS-12', description: 'Полуавтоматический тактический дробовик.',
    category: 'weapons', maxStack: 1, maxDurability: 280, iconKey: 'shotgun', accentColor: '#3a3d42', tier: 3,
    weapon: { damage: 18, fireRate: 3.0, reloadTime: 3.2, magSize: 6, range: 38, velocity: 125, spread: 0.09, recoilX: 2.0, recoilY: 5.5, auto: false, ammoType: 'ammo_buckshot', pellets: 9, adsFov: 54, supportsAttachments: true },
  },
  {
    id: 'rocket_launcher', name: 'Ракетница', shortName: 'Ракетница', description: 'Наносит огромный сплэш-урон постройкам.',
    category: 'weapons', maxStack: 1, maxDurability: 200, iconKey: 'rocket_launcher', accentColor: '#697057', tier: 3, scrapResearchCost: 500,
    weapon: { damage: 250, fireRate: 0.4, reloadTime: 3.8, magSize: 1, range: 160, velocity: 38, spread: 0.015, recoilX: 1.5, recoilY: 7.0, auto: false, ammoType: 'rocket', isRocket: true, adsFov: 56 },
  },

  // ===== EXPLOSIVES =====
  {
    id: 'beancan', name: 'Бобовая граната', shortName: 'Боб. гран.', description: 'Нестабильная самодельная граната для рейдов.',
    category: 'weapons', maxStack: 10, iconKey: 'beancan', accentColor: '#b55635', tier: 1, scrapResearchCost: 75, isExplosive: 'beancan',
  },
  {
    id: 'satchel', name: 'Сачель (Satchel Charge)', shortName: 'Сачель', description: 'Липнет к стенам. Может затухнуть — можно переподжечь!',
    category: 'weapons', maxStack: 10, iconKey: 'satchel', accentColor: '#9e6b3f', tier: 1, scrapResearchCost: 125, isExplosive: 'satchel',
  },
  {
    id: 'c4', name: 'C4 (Заряд с таймером)', shortName: 'C4', description: 'Надёжная мощная взрывчатка с таймером 10 сек.',
    category: 'weapons', maxStack: 10, iconKey: 'c4', accentColor: '#8f4739', tier: 3, scrapResearchCost: 500, isExplosive: 'c4',
  },

  // ===== AMMO =====
  { id: 'arrow_wood', name: 'Деревянная стрела', shortName: 'Стрела', description: 'Обычная стрела для лука и арбалета.', category: 'ammo', maxStack: 64, iconKey: 'arrow', accentColor: '#9c7040', blueprintDefault: true },
  { id: 'arrow_bone', name: 'Костяная стрела', shortName: 'Кост. стр.', description: 'Увеличенный хитбокс попадания.', category: 'ammo', maxStack: 64, iconKey: 'arrow', accentColor: '#d9d3c5', blueprintDefault: true },
  { id: 'arrow_hv', name: 'Скоростная стрела', shortName: 'Скор. стр.', description: 'Летит быстрее и дальше.', category: 'ammo', maxStack: 64, iconKey: 'arrow', accentColor: '#5fa3cc', tier: 1, scrapResearchCost: 20 },
  { id: 'arrow_fire', name: 'Огненная стрела', shortName: 'Огн. стр.', description: 'Поджигает деревянные стены и врагов.', category: 'ammo', maxStack: 64, iconKey: 'arrow_fire', accentColor: '#eb6c34', tier: 1, scrapResearchCost: 75 },
  { id: 'ammo_pistol', name: 'Пистолетный патрон', shortName: 'Патрон пист.', description: 'Калибр для револьверов, пистолетов и ПП.', category: 'ammo', maxStack: 128, iconKey: 'ammo', accentColor: '#c9a63a', tier: 1, scrapResearchCost: 75 },
  { id: 'ammo_pistol_hv', name: 'Скоростной пистолетный', shortName: 'Скор. пист.', description: 'Повышенная скорость пули.', category: 'ammo', maxStack: 128, iconKey: 'ammo', accentColor: '#5fa3cc', tier: 2, scrapResearchCost: 125 },
  { id: 'ammo_pistol_inc', name: 'Зажигательный пистолетный', shortName: 'Заж. пист.', description: 'Поджигает цель.', category: 'ammo', maxStack: 128, iconKey: 'ammo_fire', accentColor: '#e05f2b', tier: 2, scrapResearchCost: 125 },
  { id: 'ammo_556', name: 'Патрон 5.56', shortName: '5.56 мм', description: 'Для штурмовых и снайперских винтовок.', category: 'ammo', maxStack: 128, iconKey: 'ammo_rifle', accentColor: '#b58d3f', tier: 2, scrapResearchCost: 125 },
  { id: 'ammo_556_hv', name: 'Скоростной 5.56', shortName: '5.56 HV', description: 'Высокая скорость и настильность.', category: 'ammo', maxStack: 128, iconKey: 'ammo_rifle', accentColor: '#5fa3cc', tier: 2, scrapResearchCost: 125 },
  { id: 'ammo_556_inc', name: 'Зажигательный 5.56', shortName: '5.56 Заж.', description: 'Доп. урон огнём.', category: 'ammo', maxStack: 128, iconKey: 'ammo_fire', accentColor: '#e05f2b', tier: 3, scrapResearchCost: 125 },
  { id: 'ammo_556_exp', name: 'Разрывной 5.56', shortName: '5.56 Разр.', description: 'Классика бесшумного рейда дверей и стен!', category: 'ammo', maxStack: 128, iconKey: 'ammo_exp', accentColor: '#d9382b', tier: 3, scrapResearchCost: 125 },
  { id: 'ammo_buckshot', name: 'Картечь 12 калибра', shortName: 'Картечь', description: 'Стандартный заряд дроби.', category: 'ammo', maxStack: 64, iconKey: 'shell', accentColor: '#b83b2c', tier: 1, scrapResearchCost: 75 },
  { id: 'ammo_slug', name: 'Жакан (Slug)', shortName: 'Жакан', description: 'Одна тяжёлая пуля для средней дистанции.', category: 'ammo', maxStack: 64, iconKey: 'shell', accentColor: '#3b82b8', tier: 2, scrapResearchCost: 75 },
  { id: 'rocket', name: 'Ракета', shortName: 'Ракета', description: 'Сплэш-урон по 4 соседним стенам.', category: 'ammo', maxStack: 4, iconKey: 'rocket', accentColor: '#7a875d', tier: 3, scrapResearchCost: 500, isExplosive: 'rocket' },
  { id: 'rocket_inc', name: 'Зажигательная ракета', shortName: 'Заж. ракета', description: 'Заливает место попадания огнём.', category: 'ammo', maxStack: 4, iconKey: 'rocket_fire', accentColor: '#eb6c34', tier: 3, scrapResearchCost: 250, isExplosive: 'inc_rocket' },

  // ===== ATTACHMENTS =====
  { id: 'sight_handmade', name: 'Самодельный прицел', shortName: 'Сам. приц.', description: 'Простое железное кольцо с мушкой.', category: 'items', maxStack: 1, iconKey: 'sight', accentColor: '#8d9299', tier: 1, scrapResearchCost: 75, isAttachment: 'sight_handmade' },
  { id: 'sight_holo', name: 'Коллиматор (Holo)', shortName: 'Holo', description: 'Чёткая красная марка и снижение отдачи.', category: 'items', maxStack: 1, iconKey: 'sight_holo', accentColor: '#cd412b', tier: 2, scrapResearchCost: 125, isAttachment: 'sight_holo' },
  { id: 'sight_8x', name: 'Оптический прицел 8x', shortName: '8x Опт.', description: 'Мощный зум для снайперской стрельбы.', category: 'items', maxStack: 1, iconKey: 'scope', accentColor: '#4a5259', tier: 3, scrapResearchCost: 125, isAttachment: 'sight_8x' },
  { id: 'silencer', name: 'Глушитель', shortName: 'Глушит.', description: 'Снижает шум выстрелов и вспышку.', category: 'items', maxStack: 1, iconKey: 'silencer', accentColor: '#3f4247', tier: 2, scrapResearchCost: 125, isAttachment: 'silencer' },
  { id: 'weapon_flashlight', name: 'Оружейный фонарик', shortName: 'Фонарик', description: 'Освещает цель ночью.', category: 'items', maxStack: 1, iconKey: 'flashlight', accentColor: '#e0c653', tier: 1, scrapResearchCost: 75, isAttachment: 'flashlight' },
  { id: 'weapon_laser', name: 'Лазерный целеуказатель', shortName: 'Лазер', description: 'Уменьшает разброс и отдачу.', category: 'items', maxStack: 1, iconKey: 'laser', accentColor: '#d9382b', tier: 2, scrapResearchCost: 125, isAttachment: 'laser' },

  // ===== CLOTHING & ARMOR =====
  { id: 'burlap_shirt', name: 'Рубаха из мешковины', shortName: 'Рубаха', description: 'Базовая защита от холода.', category: 'clothing', maxStack: 1, iconKey: 'shirt', accentColor: '#a69172', blueprintDefault: true, armorSlot: 'chest', armor: { projectile: 10, melee: 10, explosion: 0, cold: 5, radiation: 2, wet: 5 } },
  { id: 'burlap_trousers', name: 'Штаны из мешковины', shortName: 'Штаны меш.', description: 'Спасают от холода и крапивы.', category: 'clothing', maxStack: 1, iconKey: 'pants', accentColor: '#a69172', blueprintDefault: true, armorSlot: 'legs', armor: { projectile: 10, melee: 10, explosion: 0, cold: 5, radiation: 2, wet: 5 } },
  { id: 'burlap_shoes', name: 'Обмотки', shortName: 'Обмотки', description: 'Простая обувь.', category: 'clothing', maxStack: 1, iconKey: 'boots', accentColor: '#a69172', blueprintDefault: true, armorSlot: 'feet', armor: { projectile: 5, melee: 5, explosion: 0, cold: 3, radiation: 1, wet: 5 } },
  { id: 'wood_chest', name: 'Деревянный нагрудник', shortName: 'Дер. броня', description: 'Простая защита на старте.', category: 'clothing', maxStack: 1, iconKey: 'armor_chest', accentColor: '#8f6236', blueprintDefault: true, armorSlot: 'chest', armor: { projectile: 18, melee: 22, explosion: 0, cold: 3, radiation: 3, wet: 0 } },
  { id: 'bone_armor', name: 'Костяная броня', shortName: 'Кост. бр.', description: 'Защищает корпус и ноги.', category: 'clothing', maxStack: 1, iconKey: 'armor_chest', accentColor: '#d9d3c5', blueprintDefault: true, armorSlot: 'suit', armor: { projectile: 25, melee: 30, explosion: 5, cold: 6, radiation: 5, wet: 0 } },
  { id: 'leather_gloves', name: 'Кожаные перчатки', shortName: 'Перчатки', description: 'Хорошая защита рук и тепло.', category: 'clothing', maxStack: 1, iconKey: 'gloves', accentColor: '#7d4c2a', blueprintDefault: true, armorSlot: 'hands', armor: { projectile: 8, melee: 10, explosion: 0, cold: 6, radiation: 3, wet: 10 } },
  { id: 'hoodie', name: 'Толстовка', shortName: 'Толстовка', description: 'Тёплая одежда для севера и защиты.', category: 'clothing', maxStack: 1, iconKey: 'hoodie', accentColor: '#4c5966', tier: 1, scrapResearchCost: 75, armorSlot: 'chest', armor: { projectile: 15, melee: 15, explosion: 0, cold: 10, radiation: 5, wet: 10 } },
  { id: 'pants', name: 'Штаны', shortName: 'Штаны', description: 'Крепкая повседневная одежда.', category: 'clothing', maxStack: 1, iconKey: 'pants', accentColor: '#4c5966', tier: 1, scrapResearchCost: 75, armorSlot: 'legs', armor: { projectile: 15, melee: 15, explosion: 0, cold: 8, radiation: 5, wet: 10 } },
  { id: 'boots', name: 'Кожаные ботинки', shortName: 'Ботинки', description: 'Защита и тепло в снегу.', category: 'clothing', maxStack: 1, iconKey: 'boots', accentColor: '#5c3f28', tier: 1, scrapResearchCost: 75, armorSlot: 'feet', armor: { projectile: 10, melee: 12, explosion: 0, cold: 8, radiation: 3, wet: 20 } },
  { id: 'coffee_can', name: 'Кофейная банка (шлем)', shortName: 'Коф. банка', description: 'Крепкий шлем второго уровня.', category: 'clothing', maxStack: 1, iconKey: 'helmet', accentColor: '#788491', tier: 2, scrapResearchCost: 125, armorSlot: 'head', armor: { projectile: 35, melee: 40, explosion: 8, cold: -1, radiation: 4, wet: 0 } },
  { id: 'roadsign_jacket', name: 'Нагрудник из дорожных знаков', shortName: 'Дорожка', description: 'Лучшая броня 2-го тира.', category: 'clothing', maxStack: 1, iconKey: 'armor_chest', accentColor: '#c9a63a', tier: 2, scrapResearchCost: 125, armorSlot: 'chest', armor: { projectile: 20, melee: 25, explosion: 8, cold: 0, radiation: 5, wet: 0 } },
  { id: 'roadsign_kilt', name: 'Килт из дорожных знаков', shortName: 'Килт', description: 'Защита ног из металла знаков.', category: 'clothing', maxStack: 1, iconKey: 'kilt', accentColor: '#c9a63a', tier: 2, scrapResearchCost: 125, armorSlot: 'legs', armor: { projectile: 20, melee: 25, explosion: 8, cold: 0, radiation: 5, wet: 0 } },
  { id: 'metal_facemask', name: 'Металлическая маска', shortName: 'Мет. маска', description: 'Максимальная защита головы.', category: 'clothing', maxStack: 1, iconKey: 'facemask', accentColor: '#5d6875', tier: 3, scrapResearchCost: 500, armorSlot: 'head', armor: { projectile: 50, melee: 55, explosion: 15, cold: -2, radiation: 8, wet: 0 } },
  { id: 'metal_chestplate', name: 'Металлический нагрудник', shortName: 'Мет. нагруд.', description: 'Максимальная защита торса.', category: 'clothing', maxStack: 1, iconKey: 'armor_hqm', accentColor: '#5d6875', tier: 3, scrapResearchCost: 500, armorSlot: 'chest', armor: { projectile: 25, melee: 30, explosion: 12, cold: -2, radiation: 8, wet: 0 } },
  { id: 'hazmat', name: 'Противорадиационный костюм', shortName: 'Хазмат', description: '50% защиты от радиации и водонепроницаем.', category: 'clothing', maxStack: 1, iconKey: 'hazmat', accentColor: '#d9a42b', tier: 2, scrapResearchCost: 125, armorSlot: 'suit', armor: { projectile: 30, melee: 30, explosion: 5, cold: 8, radiation: 50, wet: 100 } },
  { id: 'small_backpack', name: 'Рюкзак выжившего', shortName: 'Рюкзак', description: 'Символический подсумок для комфорта.', category: 'clothing', maxStack: 1, iconKey: 'backpack', accentColor: '#697057', blueprintDefault: true, armorSlot: 'backpack', armor: { projectile: 2, melee: 4, explosion: 0, cold: 4, radiation: 2, wet: 10 } },

  // ===== MEDICAL & FOOD =====
  { id: 'bandage', name: 'Бинт', shortName: 'Бинт', description: 'Останавливает кровотечение и лечит +5 HP.', category: 'medical', maxStack: 3, iconKey: 'bandage', accentColor: '#dcd7cd', blueprintDefault: true, food: { calories: 0, hydration: 0, hp: 5, bleedStop: true } },
  { id: 'syringe', name: 'Медицинский шприц', shortName: 'Шприц', description: 'Быстро восстанавливает +15 HP и +20 постепенно.', category: 'medical', maxStack: 2, iconKey: 'syringe', accentColor: '#5cb85c', tier: 2, scrapResearchCost: 125, food: { calories: 0, hydration: 0, hp: 15, healOverTime: 20, bleedStop: true } },
  { id: 'medkit', name: 'Большая аптечка', shortName: 'Аптечка', description: 'Мгновенно спасает жизнь (+40 HP, стоп кровь).', category: 'medical', maxStack: 1, iconKey: 'medkit', accentColor: '#cd412b', tier: 2, scrapResearchCost: 125, food: { calories: 0, hydration: 0, hp: 40, healOverTime: 35, bleedStop: true } },
  { id: 'anti_rad', name: 'Таблетки от радиации', shortName: 'Антирад', description: 'Снимает 250 ед. радиации.', category: 'medical', maxStack: 10, iconKey: 'pills', accentColor: '#e8d84a', blueprintDefault: true, food: { calories: 0, hydration: -25, rad: -250 } },
  { id: 'raw_meat', name: 'Сырое мясо', shortName: 'Сыр. мясо', description: 'Лучше пожарить на костре или в печи!', category: 'food', maxStack: 20, iconKey: 'meat_raw', accentColor: '#b84242', food: { calories: 40, hydration: 5, poison: 20 }, isSmeltable: { output: 'cooked_meat', ratio: 1, timeSec: 4, burntOutput: 'burnt_meat' } },
  { id: 'cooked_meat', name: 'Жареное мясо', shortName: 'Жар. мясо', description: 'Сытное и вкусное мясо.', category: 'food', maxStack: 20, iconKey: 'meat_cooked', accentColor: '#96562e', food: { calories: 140, hydration: 20, hp: 12 } },
  { id: 'burnt_meat', name: 'Сгоревшее мясо', shortName: 'Сгор. мясо', description: 'Вызывает отравление.', category: 'food', maxStack: 20, iconKey: 'meat_burnt', accentColor: '#362e29', food: { calories: 25, hydration: -10, poison: 15 } },
  { id: 'mushroom', name: 'Лесной гриб', shortName: 'Гриб', description: 'Полезен на старте: +HP, еда и вода.', category: 'food', maxStack: 10, iconKey: 'mushroom', accentColor: '#b87b48', food: { calories: 35, hydration: 15, hp: 5 } },
  { id: 'pumpkin', name: 'Тыква', shortName: 'Тыква', description: 'Отлично утоляет голод и жажду.', category: 'food', maxStack: 20, iconKey: 'pumpkin', accentColor: '#d9762b', food: { calories: 100, hydration: 40, hp: 8 } },
  { id: 'corn', name: 'Кукуруза', shortName: 'Кукуруза', description: 'Сытный початок.', category: 'food', maxStack: 20, iconKey: 'corn', accentColor: '#e0bd38', food: { calories: 60, hydration: 20, hp: 4 } },
  { id: 'potato', name: 'Картофель', shortName: 'Картоф.', description: 'Хороший источник калорий.', category: 'food', maxStack: 20, iconKey: 'potato', accentColor: '#a68255', food: { calories: 75, hydration: 10, hp: 3 } },
  { id: 'berry', name: 'Лесные ягоды', shortName: 'Ягоды', description: 'Освежают и утоляют жажду.', category: 'food', maxStack: 20, iconKey: 'berry', accentColor: '#c93855', food: { calories: 30, hydration: 30, hp: 4 } },
  { id: 'water_bottle', name: 'Бутылка воды', shortName: 'Вода', description: 'Чистая питьевая вода.', category: 'food', maxStack: 5, iconKey: 'water', accentColor: '#3d8eb9', blueprintDefault: true, food: { calories: 0, hydration: 100, rad: -20 } },
  { id: 'can_tuna', name: 'Консервы тунец', shortName: 'Тунец', description: 'Армейский паёк из ящиков.', category: 'food', maxStack: 5, iconKey: 'can', accentColor: '#5685a8', food: { calories: 120, hydration: 30, hp: 5 } },

  // ===== DEPLOYABLES =====
  { id: 'tc', name: 'Шкаф с инструментами (TC)', shortName: 'Шкаф (TC)', description: 'Защищает базу в радиусе 20 м и считает содержание.', category: 'construction', maxStack: 1, iconKey: 'tc', accentColor: '#9c7040', blueprintDefault: true, deployable: 'tc' },
  { id: 'door_wood', name: 'Деревянная дверь', shortName: 'Дер. дверь', description: 'Простая дверь (200 HP).', category: 'construction', maxStack: 1, iconKey: 'door_wood', accentColor: '#8f5d32', blueprintDefault: true, deployable: 'door_wood' },
  { id: 'door_metal', name: 'Металлическая дверь', shortName: 'Мет. дверь', description: 'Крепкая дверь (250 HP, взрывоустойчива).', category: 'construction', maxStack: 1, iconKey: 'door_metal', accentColor: '#6f7e8a', blueprintDefault: true, deployable: 'door_metal' },
  { id: 'door_garage', name: 'Гаражная дверь', shortName: 'Гар. дверь', description: 'Очень крепкая дверь (600 HP).', category: 'construction', maxStack: 1, iconKey: 'door_garage', accentColor: '#5a6e7d', tier: 2, scrapResearchCost: 125, deployable: 'door_garage' },
  { id: 'door_armored', name: 'Бронированная дверь', shortName: 'Брон. дверь', description: 'Максимальная защита входа (1000 HP).', category: 'construction', maxStack: 1, iconKey: 'door_armored', accentColor: '#48525c', tier: 3, scrapResearchCost: 500, deployable: 'door_armored' },
  { id: 'double_door_wood', name: 'Двойная дер. дверь', shortName: 'Дв. дер. дв.', description: 'Для каркасов стен (Wall Frame).', category: 'construction', maxStack: 1, iconKey: 'door_wood', accentColor: '#8f5d32', blueprintDefault: true, deployable: 'double_door_wood' },
  { id: 'double_door_metal', name: 'Двойная мет. дверь', shortName: 'Дв. мет. дв.', description: 'Прочная двойная металлическая дверь.', category: 'construction', maxStack: 1, iconKey: 'door_metal', accentColor: '#6f7e8a', blueprintDefault: true, deployable: 'double_door_metal' },
  { id: 'window_bars', name: 'Оконная решётка', shortName: 'Решётка', description: 'Защищает оконный проём, но позволяет стрелять.', category: 'construction', maxStack: 2, iconKey: 'bars', accentColor: '#5d6875', blueprintDefault: true, deployable: 'window_bars' },
  { id: 'ladder_hatch', name: 'Люк с лестницей', shortName: 'Люк', description: 'Вертикальный проход в каркасе пола.', category: 'construction', maxStack: 1, iconKey: 'hatch', accentColor: '#66737d', tier: 2, scrapResearchCost: 125, deployable: 'ladder_hatch' },
  { id: 'high_wall_wood', name: 'Высокая дер. стена', shortName: 'Выс. дер. ст.', description: 'Огораживает территорию вокруг базы.', category: 'construction', maxStack: 2, iconKey: 'high_wall', accentColor: '#8f5d32', tier: 1, scrapResearchCost: 125, deployable: 'high_wall_wood' },
  { id: 'high_wall_stone', name: 'Высокая кам. стена', shortName: 'Выс. кам. ст.', description: 'Каменный периметр с колючей проволокой.', category: 'construction', maxStack: 2, iconKey: 'high_wall_stone', accentColor: '#8f9399', tier: 2, scrapResearchCost: 125, deployable: 'high_wall_stone' },
  { id: 'key_lock', name: 'Ключевой замок', shortName: 'Ключ. замок', description: 'Простой замок для соло-игры.', category: 'construction', maxStack: 5, iconKey: 'lock', accentColor: '#9c7040', blueprintDefault: true, deployable: 'key_lock' },
  { id: 'code_lock', name: 'Кодовый замок', shortName: 'Код. замок', description: '4-значный PIN-код, гостевой доступ, удар током.', category: 'construction', maxStack: 5, iconKey: 'codelock', accentColor: '#4da851', blueprintDefault: true, deployable: 'code_lock' },
  { id: 'sleeping_bag', name: 'Спальный мешок', shortName: 'Спальник', description: 'Точка возрождения (кулдаун 180 сек).', category: 'items', maxStack: 1, iconKey: 'bag', accentColor: '#6e8c45', blueprintDefault: true, deployable: 'sleeping_bag' },
  { id: 'bed', name: 'Кровать', shortName: 'Кровать', description: 'Быстрая точка возрождения (кулдаун 90 сек).', category: 'items', maxStack: 1, iconKey: 'bed', accentColor: '#cd412b', tier: 1, scrapResearchCost: 75, deployable: 'bed' },
  { id: 'box_small', name: 'Малый ящик', shortName: 'Мал. ящик', description: 'Хранилище на 12 слотов.', category: 'items', maxStack: 2, iconKey: 'box', accentColor: '#9c7040', blueprintDefault: true, deployable: 'box_small' },
  { id: 'box_large', name: 'Большой ящик', shortName: 'Бол. ящик', description: 'Вместительный ящик на 30 слотов.', category: 'items', maxStack: 1, iconKey: 'box_large', accentColor: '#8f5d32', blueprintDefault: true, deployable: 'box_large' },
  { id: 'campfire', name: 'Костёр', shortName: 'Костёр', description: 'Даёт тепло, комфорт и жарит мясо. Гаснет под дождём.', category: 'items', maxStack: 2, iconKey: 'campfire', accentColor: '#eb8334', blueprintDefault: true, deployable: 'campfire' },
  { id: 'furnace', name: 'Печь', shortName: 'Печь', description: 'Переплавляет руду в металл, серу и МВК.', category: 'items', maxStack: 1, iconKey: 'furnace', accentColor: '#9e8d7f', blueprintDefault: true, deployable: 'furnace' },
  { id: 'large_furnace', name: 'Большая печь', shortName: 'Бол. печь', description: 'Ускоренная промышленная плавка.', category: 'items', maxStack: 1, iconKey: 'large_furnace', accentColor: '#7a7570', tier: 2, scrapResearchCost: 125, deployable: 'large_furnace' },
  { id: 'workbench_1', name: 'Верстак Ур. 1', shortName: 'Верстак 1', description: 'Открывает крафт и дерево технологий T1.', category: 'items', maxStack: 1, iconKey: 'wb1', accentColor: '#8f5d32', blueprintDefault: true, deployable: 'workbench_1' },
  { id: 'workbench_2', name: 'Верстак Ур. 2', shortName: 'Верстак 2', description: 'Открывает крафт и дерево технологий T2.', category: 'items', maxStack: 1, iconKey: 'wb2', accentColor: '#5c7891', blueprintDefault: true, deployable: 'workbench_2' },
  { id: 'workbench_3', name: 'Верстак Ур. 3', shortName: 'Верстак 3', description: 'Открывает крафт и дерево технологий T3.', category: 'items', maxStack: 1, iconKey: 'wb3', accentColor: '#b55635', blueprintDefault: true, deployable: 'workbench_3' },
  { id: 'research_table', name: 'Исследовательский стол', shortName: 'Иссл. стол', description: 'Изучает любой найденный предмет за скрап.', category: 'items', maxStack: 1, iconKey: 'research', accentColor: '#3d8eb9', blueprintDefault: true, deployable: 'research_table' },
  { id: 'repair_bench', name: 'Ремонтный верстак', shortName: 'Рем. стол', description: 'Восстанавливает прочность оружия и инструментов.', category: 'items', maxStack: 1, iconKey: 'repair', accentColor: '#708270', blueprintDefault: true, deployable: 'repair_bench' },
  { id: 'planter', name: 'Грядка', shortName: 'Грядка', description: 'Посади семя конопли и собирай урожай!', category: 'items', maxStack: 2, iconKey: 'planter', accentColor: '#5e7d3c', blueprintDefault: true, deployable: 'planter' },
  { id: 'water_catcher', name: 'Собиратель воды', shortName: 'Водосбор', description: 'Накапливает чистую воду из дождя и тумана.', category: 'items', maxStack: 1, iconKey: 'water_catcher', accentColor: '#3d8eb9', blueprintDefault: true, deployable: 'water_catcher' },
  { id: 'oil_refinery', name: 'Нефтеперерабатывающий завод', shortName: 'НПЗ', description: 'Перегоняет сырую нефть в топливо.', category: 'items', maxStack: 1, iconKey: 'refinery', accentColor: '#59504a', tier: 2, scrapResearchCost: 125, deployable: 'oil_refinery' },

  // ===== TRAPS & DEFENSE =====
  { id: 'spikes', name: 'Деревянные колья', shortName: 'Колья', description: 'Наносят урон и кровотечение нарушителям.', category: 'traps', maxStack: 5, iconKey: 'spikes', accentColor: '#8f5d32', blueprintDefault: true, deployable: 'spikes' },
  { id: 'bear_trap', name: 'Медвежий капкан', shortName: 'Капкан', description: 'Сильно ранит и обездвиживает врага.', category: 'traps', maxStack: 3, iconKey: 'trap', accentColor: '#5f676e', blueprintDefault: true, deployable: 'bear_trap' },
  { id: 'shotgun_trap', name: 'Гантрап (Дробовик-ловушка)', shortName: 'Гантрап', description: 'Стреляет по неавторизованным в TC целям.', category: 'traps', maxStack: 1, iconKey: 'shotgun_trap', accentColor: '#a65c38', tier: 2, scrapResearchCost: 125, deployable: 'shotgun_trap' },
  { id: 'flame_turret', name: 'Огненная турель', shortName: 'Огн. турель', description: 'Оборонительный огнемёт.', category: 'traps', maxStack: 1, iconKey: 'flame_turret', accentColor: '#d9682b', tier: 2, scrapResearchCost: 125, deployable: 'flame_turret' },
  { id: 'auto_turret', name: 'Автотурель', shortName: 'Автотурель', description: 'Автоматически атакует врагов (нужны 10 rW энергии).', category: 'traps', maxStack: 1, iconKey: 'auto_turret', accentColor: '#4e6375', tier: 3, scrapResearchCost: 500, deployable: 'auto_turret', electricPower: { consumes: 10 } },

  // ===== ELECTRICAL =====
  { id: 'solar_panel', name: 'Солнечная панель', shortName: 'Солн. пан.', description: 'Вырабатывает до 20 rW в зависимости от солнца.', category: 'electrical', maxStack: 1, iconKey: 'solar', accentColor: '#2d6896', tier: 1, scrapResearchCost: 75, deployable: 'solar_panel', electricPower: { produces: 20 } },
  { id: 'wind_turbine', name: 'Ветряк', shortName: 'Ветряк', description: 'Вырабатывает до 100 rW (выше — мощнее!).', category: 'electrical', maxStack: 1, iconKey: 'turbine', accentColor: '#8d969e', tier: 2, scrapResearchCost: 125, deployable: 'wind_turbine', electricPower: { produces: 100 } },
  { id: 'generator', name: 'Топливный генератор', shortName: 'Генератор', description: 'Вырабатывает 40 rW при включении.', category: 'electrical', maxStack: 1, iconKey: 'generator', accentColor: '#b55635', tier: 2, scrapResearchCost: 75, deployable: 'generator', electricPower: { produces: 40 } },
  { id: 'battery', name: 'Аккумулятор', shortName: 'Батарея', description: 'Накапливает энергию для ночи.', category: 'electrical', maxStack: 1, iconKey: 'battery', accentColor: '#3f7553', tier: 1, scrapResearchCost: 75, deployable: 'battery', electricPower: { storage: 1000, consumes: 5 } },
  { id: 'switch', name: 'Переключатель', shortName: 'Выключ.', description: 'Включает и отключает цепь.', category: 'electrical', maxStack: 3, iconKey: 'switch', accentColor: '#a6a198', blueprintDefault: true, deployable: 'switch', electricPower: { consumes: 1 } },
  { id: 'ceiling_light', name: 'Потолочная лампа', shortName: 'Лампа', description: 'Освещает базу от электричества.', category: 'electrical', maxStack: 3, iconKey: 'lamp', accentColor: '#e8c448', blueprintDefault: true, deployable: 'ceiling_light', electricPower: { consumes: 2 } },
  { id: 'door_controller', name: 'Дверной контроллер', shortName: 'Контрол. дв.', description: 'Открывает и закрывает дверь по сигналу.', category: 'electrical', maxStack: 2, iconKey: 'controller', accentColor: '#5fa3cc', tier: 1, scrapResearchCost: 75, deployable: 'door_controller', electricPower: { consumes: 1 } },
];

export const ITEMS: Record<string, ItemDef> = {};
for (const item of ITEMS_LIST) {
  ITEMS[item.id] = item;
}

export const ALL_ITEMS: ItemDef[] = ITEMS_LIST;

export function getItem(id: string): ItemDef {
  return ITEMS[id] ?? ITEMS.rock;
}

export function getDefaultBlueprints(): string[] {
  return ITEMS_LIST.filter((i) => i.blueprintDefault).map((i) => i.id);
}
