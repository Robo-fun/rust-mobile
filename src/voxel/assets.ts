import { PAL } from './palette';
import { VoxelAssetDoc, VoxelTuple } from './types';

function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, pal: number): VoxelTuple[] {
  const out: VoxelTuple[] = [];
  for (let y = y0; y <= y1; y++) {
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        out.push([x, y, z, pal]);
      }
    }
  }
  return out;
}

function mergeVoxels(...lists: VoxelTuple[][]): VoxelTuple[] {
  const map = new Map<string, VoxelTuple>();
  for (const list of lists) {
    for (const v of list) {
      map.set(`${v[0]},${v[1]},${v[2]}`, v);
    }
  }
  return Array.from(map.values());
}

/** Rigged Humanoid Survivor ("Рейдер") — 9 bones, 4 smooth clips */
export function createSoldierAsset(): VoxelAssetDoc {
  return {
    id: 'soldier_rig',
    name: 'Рейдер (человек)',
    kind: 'character',
    voxelSize: 0.13,
    bones: [
      { id: 'root', name: 'Корень', parentId: null, pivot: [0, 0, 0], voxels: [] },
      {
        id: 'pelvis',
        name: 'Таз',
        parentId: 'root',
        pivot: [0, 6, 0],
        voxels: mergeVoxels(box(-2, 0, -1, 1, 1, 1, PAL.PANTS_CHARCOAL), box(-2, 1, -1, 1, 1, 1, PAL.BOOTS_BROWN)),
      },
      {
        id: 'torso',
        name: 'Торс',
        parentId: 'pelvis',
        pivot: [0, 2, 0],
        voxels: mergeVoxels(
          box(-2, 0, -1, 1, 4, 1, PAL.JACKET_OLIVE),
          // Tactical vest plate
          box(-2, 1, -1, 1, 3, 1, PAL.VEST_TAN),
          // Shoulder straps
          [[-2, 4, 0, PAL.VEST_TAN], [1, 4, 0, PAL.VEST_TAN]],
          // Front pouch accents
          [[-2, 1, 2, PAL.BOOTS_BROWN], [1, 1, 2, PAL.BOOTS_BROWN]]
        ),
      },
      {
        id: 'backpack',
        name: 'Рюкзак',
        parentId: 'torso',
        pivot: [0, 2, -2],
        voxels: mergeVoxels(
          box(-2, -1, -1, 1, 2, 0, PAL.VEST_TAN),
          box(-1, 0, -2, 0, 1, -2, PAL.BOOTS_BROWN),
          [[-1, 2, -1, PAL.CAUTION_YELLOW]]
        ),
      },
      {
        id: 'head',
        name: 'Голова',
        parentId: 'torso',
        pivot: [0, 5, 0],
        voxels: mergeVoxels(
          // Face block
          box(-2, 0, -1, 1, 3, 2, PAL.SKIN_LIGHT),
          // Helmet dome
          box(-2, 3, -2, 1, 4, 2, PAL.JACKET_OLIVE),
          box(-2, 1, -2, 1, 3, -1, PAL.JACKET_OLIVE),
          // Crisp amber tactical visor across eyes
          [[-2, 2, 2, PAL.STEEL_DARK], [-1, 2, 2, PAL.VISOR_AMBER], [0, 2, 2, PAL.VISOR_AMBER], [1, 2, 2, PAL.STEEL_DARK]],
          // Chin/jaw shade
          box(-1, 0, 2, 0, 0, 2, PAL.SKIN_SHADE),
          // Neck shadow
          box(-1, 0, 0, 0, 0, 1, PAL.SKIN_SHADE)
        ),
      },
      {
        id: 'arm_L',
        name: 'Рука Л',
        parentId: 'torso',
        pivot: [2.0, 4, 0],
        voxelOffset: [0, -4, 0],
        voxels: mergeVoxels(
          box(0, 1, -1, 1, 4, 0, PAL.JACKET_OLIVE),
          box(0, 0, -1, 1, 1, 0, PAL.SKIN_LIGHT),
          [[0, 4, -1, PAL.VEST_TAN], [0, 4, 0, PAL.VEST_TAN]]
        ),
      },
      {
        id: 'arm_R',
        name: 'Рука П',
        parentId: 'torso',
        pivot: [-2.0, 4, 0],
        voxelOffset: [-2, -4, 0],
        voxels: mergeVoxels(
          box(0, 1, -1, 1, 4, 0, PAL.JACKET_OLIVE),
          box(0, 0, -1, 1, 1, 0, PAL.SKIN_LIGHT),
          [[1, 4, -1, PAL.VEST_TAN], [1, 4, 0, PAL.VEST_TAN]]
        ),
      },
      {
        id: 'leg_L',
        name: 'Нога Л',
        parentId: 'pelvis',
        pivot: [1, 0, 0],
        voxelOffset: [-1, -6, 0],
        voxels: mergeVoxels(
          box(0, 2, -1, 1, 5, 1, PAL.PANTS_CHARCOAL),
          box(0, 0, -1, 1, 1, 2, PAL.BOOTS_BROWN)
        ),
      },
      {
        id: 'leg_R',
        name: 'Нога П',
        parentId: 'pelvis',
        pivot: [-1, 0, 0],
        voxelOffset: [-1, -6, 0],
        voxels: mergeVoxels(
          box(0, 2, -1, 1, 5, 1, PAL.PANTS_CHARCOAL),
          box(0, 0, -1, 1, 1, 2, PAL.BOOTS_BROWN)
        ),
      },
    ],
    clips: [
      {
        id: 'idle',
        name: 'Ожидание',
        duration: 2.0,
        loop: true,
        tracks: [
          {
            boneId: 'torso',
            keys: [
              { time: 0, rot: [0, 0, 0], pos: [0, 0, 0] },
              { time: 1.0, rot: [2, 0, 0], pos: [0, -0.15, 0] },
              { time: 2.0, rot: [0, 0, 0], pos: [0, 0, 0] },
            ],
          },
          {
            boneId: 'head',
            keys: [
              { time: 0, rot: [0, -6, 0] },
              { time: 1.0, rot: [-3, 8, 0] },
              { time: 2.0, rot: [0, -6, 0] },
            ],
          },
          {
            boneId: 'arm_L',
            keys: [
              { time: 0, rot: [3, 0, 6] },
              { time: 1.0, rot: [-4, 0, 9] },
              { time: 2.0, rot: [3, 0, 6] },
            ],
          },
          {
            boneId: 'arm_R',
            keys: [
              { time: 0, rot: [-3, 0, -6] },
              { time: 1.0, rot: [4, 0, -9] },
              { time: 2.0, rot: [-3, 0, -6] },
            ],
          },
        ],
      },
      {
        id: 'walk',
        name: 'Ходьба',
        duration: 1.0,
        loop: true,
        tracks: [
          {
            boneId: 'pelvis',
            keys: [
              { time: 0, rot: [0, -5, 0], pos: [0, 0.2, 0] },
              { time: 0.25, rot: [0, 0, 0], pos: [0, -0.25, 0] },
              { time: 0.5, rot: [0, 5, 0], pos: [0, 0.2, 0] },
              { time: 0.75, rot: [0, 0, 0], pos: [0, -0.25, 0] },
              { time: 1.0, rot: [0, -5, 0], pos: [0, 0.2, 0] },
            ],
          },
          {
            boneId: 'leg_L',
            keys: [
              { time: 0, rot: [-34, 0, 0] },
              { time: 0.5, rot: [34, 0, 0] },
              { time: 1.0, rot: [-34, 0, 0] },
            ],
          },
          {
            boneId: 'leg_R',
            keys: [
              { time: 0, rot: [34, 0, 0] },
              { time: 0.5, rot: [-34, 0, 0] },
              { time: 1.0, rot: [34, 0, 0] },
            ],
          },
          {
            boneId: 'arm_L',
            keys: [
              { time: 0, rot: [28, 0, 4] },
              { time: 0.5, rot: [-28, 0, 4] },
              { time: 1.0, rot: [28, 0, 4] },
            ],
          },
          {
            boneId: 'arm_R',
            keys: [
              { time: 0, rot: [-28, 0, -4] },
              { time: 0.5, rot: [28, 0, -4] },
              { time: 1.0, rot: [-28, 0, -4] },
            ],
          },
        ],
      },
      {
        id: 'run',
        name: 'Бег',
        duration: 0.6,
        loop: true,
        tracks: [
          {
            boneId: 'torso',
            keys: [
              { time: 0, rot: [16, -8, 0] },
              { time: 0.3, rot: [16, 8, 0] },
              { time: 0.6, rot: [16, -8, 0] },
            ],
          },
          {
            boneId: 'leg_L',
            keys: [
              { time: 0, rot: [-52, 0, 0] },
              { time: 0.3, rot: [48, 0, 0] },
              { time: 0.6, rot: [-52, 0, 0] },
            ],
          },
          {
            boneId: 'leg_R',
            keys: [
              { time: 0, rot: [48, 0, 0] },
              { time: 0.3, rot: [-52, 0, 0] },
              { time: 0.6, rot: [48, 0, 0] },
            ],
          },
          {
            boneId: 'arm_L',
            keys: [
              { time: 0, rot: [45, 0, 10] },
              { time: 0.3, rot: [-45, 0, 10] },
              { time: 0.6, rot: [45, 0, 10] },
            ],
          },
          {
            boneId: 'arm_R',
            keys: [
              { time: 0, rot: [-45, 0, -10] },
              { time: 0.3, rot: [45, 0, -10] },
              { time: 0.6, rot: [-45, 0, -10] },
            ],
          },
        ],
      },
      {
        id: 'wave',
        name: 'Приветствие',
        duration: 1.4,
        loop: true,
        tracks: [
          {
            boneId: 'arm_L',
            keys: [
              { time: 0, rot: [-145, 0, 22] },
              { time: 0.35, rot: [-145, 0, 42] },
              { time: 0.7, rot: [-145, 0, 18] },
              { time: 1.05, rot: [-145, 0, 42] },
              { time: 1.4, rot: [-145, 0, 22] },
            ],
          },
          {
            boneId: 'head',
            keys: [
              { time: 0, rot: [-4, 10, 4] },
              { time: 0.7, rot: [-4, 10, -4] },
              { time: 1.4, rot: [-4, 10, 4] },
            ],
          },
        ],
      },
    ],
  };
}

/** Rigged Quadruped Wolf ("Волк") — 8 bones, 3 smooth clips */
export function createWolfAsset(): VoxelAssetDoc {
  return {
    id: 'wolf_rig',
    name: 'Волк (животное)',
    kind: 'creature',
    voxelSize: 0.13,
    bones: [
      { id: 'root', name: 'Корень', parentId: null, pivot: [0, 0, 0], voxels: [] },
      {
        id: 'body',
        name: 'Корпус',
        parentId: 'root',
        pivot: [0, 5, 0],
        voxels: mergeVoxels(
          box(-2, 0, -4, 1, 3, 4, PAL.WOLF_FUR),
          box(-2, 2, -3, 1, 3, 3, PAL.WOLF_DARK),
          box(-1, 0, -3, 0, 0, 3, PAL.WOLF_BELLY),
          // Ruff around chest
          box(-2, 0, 3, 1, 3, 4, PAL.WOLF_BELLY)
        ),
      },
      {
        id: 'head',
        name: 'Голова',
        parentId: 'body',
        pivot: [0, 3, 4.5],
        voxelOffset: [-0.5, -1, 0],
        voxels: mergeVoxels(
          box(-2, 0, 0, 2, 3, 3, PAL.WOLF_FUR),
          // Snout
          box(-1, 0, 4, 1, 1, 6, PAL.WOLF_BELLY),
          [[0, 1, 6, PAL.TIRE_BLACK]],
          // Ears
          [[-2, 4, 1, PAL.WOLF_DARK], [2, 4, 1, PAL.WOLF_DARK]],
          // Glowing amber eyes
          [[-2, 2, 3, PAL.WOLF_EYE], [2, 2, 3, PAL.WOLF_EYE]]
        ),
      },
      {
        id: 'tail',
        name: 'Хвост',
        parentId: 'body',
        pivot: [-0.5, 2.5, -4],
        voxels: mergeVoxels(
          box(0, 0, -4, 0, 1, -1, PAL.WOLF_DARK),
          [[0, 0, -5, PAL.WOLF_BELLY]]
        ),
      },
      {
        id: 'leg_FL',
        name: 'Лапа ПЛ',
        parentId: 'body',
        pivot: [1, 0, 3],
        voxelOffset: [0, -5, -1],
        voxels: mergeVoxels(box(0, 1, 0, 0, 4, 1, PAL.WOLF_FUR), [[0, 0, 0, PAL.WOLF_BELLY], [0, 0, 1, PAL.WOLF_BELLY]]),
      },
      {
        id: 'leg_FR',
        name: 'Лапа ПП',
        parentId: 'body',
        pivot: [-2, 0, 3],
        voxelOffset: [0, -5, -1],
        voxels: mergeVoxels(box(0, 1, 0, 0, 4, 1, PAL.WOLF_FUR), [[0, 0, 0, PAL.WOLF_BELLY], [0, 0, 1, PAL.WOLF_BELLY]]),
      },
      {
        id: 'leg_BL',
        name: 'Лапа ЗЛ',
        parentId: 'body',
        pivot: [1, 0, -3],
        voxelOffset: [0, -5, -1],
        voxels: mergeVoxels(box(0, 1, 0, 0, 4, 1, PAL.WOLF_DARK), [[0, 0, 0, PAL.WOLF_BELLY], [0, 0, 1, PAL.WOLF_BELLY]]),
      },
      {
        id: 'leg_BR',
        name: 'Лапа ЗП',
        parentId: 'body',
        pivot: [-2, 0, -3],
        voxelOffset: [0, -5, -1],
        voxels: mergeVoxels(box(0, 1, 0, 0, 4, 1, PAL.WOLF_DARK), [[0, 0, 0, PAL.WOLF_BELLY], [0, 0, 1, PAL.WOLF_BELLY]]),
      },
    ],
    clips: [
      {
        id: 'idle',
        name: 'Ожидание',
        duration: 1.8,
        loop: true,
        tracks: [
          {
            boneId: 'tail',
            keys: [
              { time: 0, rot: [-18, -22, 0] },
              { time: 0.9, rot: [-18, 22, 0] },
              { time: 1.8, rot: [-18, -22, 0] },
            ],
          },
          {
            boneId: 'head',
            keys: [
              { time: 0, rot: [0, -8, 0] },
              { time: 0.9, rot: [4, 8, 0] },
              { time: 1.8, rot: [0, -8, 0] },
            ],
          },
        ],
      },
      {
        id: 'walk',
        name: 'Бег',
        duration: 0.7,
        loop: true,
        tracks: [
          {
            boneId: 'body',
            keys: [
              { time: 0, rot: [3, 0, 0], pos: [0, 0.25, 0] },
              { time: 0.35, rot: [-3, 0, 0], pos: [0, -0.15, 0] },
              { time: 0.7, rot: [3, 0, 0], pos: [0, 0.25, 0] },
            ],
          },
          {
            boneId: 'leg_FL',
            keys: [
              { time: 0, rot: [-38, 0, 0] },
              { time: 0.35, rot: [38, 0, 0] },
              { time: 0.7, rot: [-38, 0, 0] },
            ],
          },
          {
            boneId: 'leg_BR',
            keys: [
              { time: 0, rot: [-38, 0, 0] },
              { time: 0.35, rot: [38, 0, 0] },
              { time: 0.7, rot: [-38, 0, 0] },
            ],
          },
          {
            boneId: 'leg_FR',
            keys: [
              { time: 0, rot: [38, 0, 0] },
              { time: 0.35, rot: [-38, 0, 0] },
              { time: 0.7, rot: [38, 0, 0] },
            ],
          },
          {
            boneId: 'leg_BL',
            keys: [
              { time: 0, rot: [38, 0, 0] },
              { time: 0.35, rot: [-38, 0, 0] },
              { time: 0.7, rot: [38, 0, 0] },
            ],
          },
          {
            boneId: 'tail',
            keys: [
              { time: 0, rot: [-10, -18, 0] },
              { time: 0.35, rot: [-10, 18, 0] },
              { time: 0.7, rot: [-10, -18, 0] },
            ],
          },
        ],
      },
      {
        id: 'attack',
        name: 'Бросок',
        duration: 0.8,
        loop: true,
        tracks: [
          {
            boneId: 'body',
            keys: [
              { time: 0, rot: [12, 0, 0], pos: [0, -0.5, 0] },
              { time: 0.3, rot: [-18, 0, 0], pos: [0, 1.2, 1.2] },
              { time: 0.8, rot: [12, 0, 0], pos: [0, -0.5, 0] },
            ],
          },
          {
            boneId: 'head',
            keys: [
              { time: 0, rot: [15, 0, 0] },
              { time: 0.3, rot: [-22, 0, 0] },
              { time: 0.8, rot: [15, 0, 0] },
            ],
          },
        ],
      },
    ],
  };
}

/** First-Person Voxel RPG-7 Launcher ("Ракетница") */
export function createRpgAsset(): VoxelAssetDoc {
  return {
    id: 'rpg_rig',
    name: 'Ракетница (RPG)',
    kind: 'weapon',
    voxelSize: 0.042,
    bones: [
      {
        id: 'body',
        name: 'Корпус',
        parentId: null,
        pivot: [0, 0, 0],
        voxels: mergeVoxels(
          // Metal launch tube
          box(-1, -1, -6, 1, 1, 7, PAL.RPG_TUBE),
          // Rear flared exhaust bell
          box(-1, -1, -8, 1, 1, -7, PAL.STEEL_DARK),
          // Wooden heat shield
          box(-1, -1, -1, 1, 1, 3, PAL.RPG_WOOD),
          // Rear & front iron sights
          [[0, 2, 1, PAL.STEEL_DARK], [0, 2, 6, PAL.STEEL_DARK]],
          // Grip handle
          box(0, -4, 3, 0, -2, 4, PAL.RPG_WOOD),
          [[0, -3, 0, PAL.STEEL_DARK]]
        ),
      },
      {
        id: 'warhead',
        name: 'Боеголовка',
        parentId: 'body',
        pivot: [0, 0, 8],
        voxels: mergeVoxels(
          box(-1, -1, 0, 1, 1, 2, PAL.RPG_WARHEAD),
          [[0, 0, 3, PAL.CAUTION_YELLOW], [0, 0, 4, PAL.STEEL_LIGHT]]
        ),
      },
    ],
    clips: [
      {
        id: 'idle',
        name: 'Покой',
        duration: 2.0,
        loop: true,
        tracks: [
          {
            boneId: 'body',
            keys: [
              { time: 0, rot: [0, 0, 0], pos: [0, 0, 0] },
              { time: 1.0, rot: [-1.5, 0.8, 0], pos: [0, -0.25, 0] },
              { time: 2.0, rot: [0, 0, 0], pos: [0, 0, 0] },
            ],
          },
        ],
      },
      {
        id: 'fire',
        name: 'Выстрел',
        duration: 0.45,
        loop: false,
        tracks: [
          {
            boneId: 'body',
            keys: [
              { time: 0, rot: [0, 0, 0], pos: [0, 0, 0] },
              { time: 0.08, rot: [-10, 0, 0], pos: [0, 0.4, -2.5] },
              { time: 0.45, rot: [0, 0, 0], pos: [0, 0, 0] },
            ],
          },
        ],
      },
    ],
  };
}

export function createDefaultAssets(): VoxelAssetDoc[] {
  return [createSoldierAsset(), createWolfAsset(), createRpgAsset()];
}
