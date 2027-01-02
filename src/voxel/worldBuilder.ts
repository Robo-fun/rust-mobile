import { PAL } from './palette';
import { VoxelWorld } from './world';

/** Build a crisp, bright Teardown-style destructible courtyard sandbox! */
export function buildTestSandboxWorld(world: VoxelWorld): void {
  world.clear();

  // 1. Ground slab (y=0 static anchor) with concrete courtyard grid + grassy perimeter
  for (let z = 0; z < world.sz; z++) {
    for (let x = 0; x < world.sx; x++) {
      const inCourt = x >= 14 && x < world.sx - 14 && z >= 14 && z < world.sz - 14;
      if (inCourt) {
        const isGrid = (x - 14) % 10 === 0 || (z - 14) % 10 === 0;
        world.setVoxel(x, 0, z, isGrid ? PAL.GROUND_GRID : PAL.GROUND_CONCRETE);
      } else {
        const dither = (x * 7 + z * 13) % 5 === 0;
        world.setVoxel(x, 0, z, dither ? PAL.GROUND_GRASS_DARK : PAL.GROUND_GRASS);
      }
    }
  }

  // Low courtyard perimeter wall (with front entry gap)
  for (let x = 14; x < world.sx - 14; x++) {
    world.fillBox(x, 1, 14, x, 3, 14, PAL.CONCRETE_LIGHT);
    if (x < 56 || x > 72) {
      world.fillBox(x, 1, world.sz - 15, x, 3, world.sz - 15, PAL.CONCRETE_LIGHT);
    }
  }
  for (let z = 14; z < world.sz - 14; z++) {
    world.fillBox(14, 1, z, 14, 3, z, PAL.CONCRETE_LIGHT);
    world.fillBox(world.sx - 15, 1, z, world.sx - 15, 3, z, PAL.CONCRETE_LIGHT);
  }

  // 2. Hero Destructible 2-Story Brick & Timber House (center-left)
  buildBrickHouse(world, 34, 30);

  // 3. Tall Steel & Wood Watchtower / Water Tower (right side — super fun to topple legs!)
  buildWatchtower(world, 82, 34);

  // 4. Destructible Blue Voxel Pickup Truck (front right courtyard)
  buildPickupTruck(world, 86, 62);

  // 5. Explosive Red Barrel clusters & Wooden Crate Stacks (chain reactions!)
  buildCrateAndBarrelStack(world, 46, 62);
  buildBarrelCluster(world, 64, 48);
  buildBarrelCluster(world, 86, 42); // right next to watchtower leg!
  buildCrateAndBarrelStack(world, 28, 70);

  // 6. Concrete Jersey Barriers (test small cover blasts)
  buildBarrier(world, 56, 76, 8);
  buildBarrier(world, 68, 78, 6);

  // 7. Stylized Voxel Trees around courtyard perimeter
  buildVoxelTree(world, 20, 22, 12);
  buildVoxelTree(world, 102, 24, 14);
  buildVoxelTree(world, 22, 92, 11);
  buildVoxelTree(world, 100, 90, 13);
  buildVoxelTree(world, 108, 60, 12);

  world.rebuildAllDirty();
}

function buildBrickHouse(world: VoxelWorld, ox: number, oz: number): void {
  const w = 26;
  const d = 22;
  const h1 = 10; // ground floor height
  const h2 = 10; // second floor height

  // Foundation slab
  world.fillBox(ox - 1, 1, oz - 1, ox + w, 1, oz + d, PAL.FOUNDATION);

  // Ground floor carpet + wooden plank interior
  world.fillBox(ox + 1, 1, oz + 1, ox + w - 2, 1, oz + d - 2, PAL.WOOD_PLANK);
  world.fillBox(ox + 5, 1, oz + 5, ox + 13, 1, oz + 12, PAL.CARPET_SAND);

  // Exterior Brick Walls (with alternating warm brick texture)
  const paintWallBox = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const isCorner =
            (x === ox || x === ox + w - 1) && (z === oz || z === oz + d - 1);
          if (isCorner) {
            world.setVoxel(x, y, z, y % 2 === 0 ? PAL.PLASTER_CREAM : PAL.CONCRETE_LIGHT);
          } else {
            const pick = (x + y * 3 + z * 5) % 7 === 0 ? PAL.BRICK_DARK : (x + y * 2) % 3 === 0 ? PAL.BRICK_WARM : PAL.BRICK_RED;
            world.setVoxel(x, y, z, pick);
          }
        }
      }
    }
  };

  // Floor 1 shell
  paintWallBox(ox, 2, oz, ox + w - 1, 1 + h1, oz);
  paintWallBox(ox, 2, oz + d - 1, ox + w - 1, 1 + h1, oz + d - 1);
  paintWallBox(ox, 2, oz, ox, 1 + h1, oz + d - 1);
  paintWallBox(ox + w - 1, 2, oz, ox + w - 1, 1 + h1, oz + d - 1);

  // Floor 2 slab (wood joists)
  world.fillBox(ox, 2 + h1, oz, ox + w - 1, 2 + h1, oz + d - 1, PAL.WOOD_DARK);
  world.fillBox(ox + 1, 2 + h1, oz + 1, ox + w - 2, 2 + h1, oz + d - 2, PAL.WOOD_PLANK);

  // Floor 2 shell (cream plaster upper floor for gorgeous architectural contrast!)
  const y2 = 3 + h1;
  world.fillBox(ox, y2, oz, ox + w - 1, y2 + h2 - 2, oz, PAL.PLASTER_CREAM);
  world.fillBox(ox, y2, oz + d - 1, ox + w - 1, y2 + h2 - 2, oz + d - 1, PAL.PLASTER_CREAM);
  world.fillBox(ox, y2, oz, ox, y2 + h2 - 2, oz + d - 1, PAL.PLASTER_CREAM);
  world.fillBox(ox + w - 1, y2, oz, ox + w - 1, y2 + h2 - 2, oz + d - 1, PAL.PLASTER_CREAM);
  // Corner timber posts on upper floor
  for (const cx of [ox, ox + w - 1]) {
    for (const cz of [oz, oz + d - 1]) {
      world.fillBox(cx, y2, cz, cx, y2 + h2 - 2, cz, PAL.WOOD_DARK);
    }
  }

  // Front doorway (+Z side)
  world.fillBox(ox + 11, 2, oz + d - 1, ox + 14, 8, oz + d - 1, PAL.DOOR_TEAL);
  world.setVoxel(ox + 14, 5, oz + d - 1, PAL.LAMP_WARM); // brass handle glint
  // Door awning
  world.fillBox(ox + 10, 9, oz + d, ox + 15, 9, oz + d + 2, PAL.WOOD_ROOF);

  // Helper to punch framed glass windows
  const addWindowZ = (wx: number, wy: number, wz: number, ww: number, wh: number) => {
    world.fillBox(wx, wy, wz, wx + ww - 1, wy + wh - 1, wz, PAL.GLASS_SKY);
    world.fillBox(wx - 1, wy - 1, wz, wx + ww, wy - 1, wz, PAL.CONCRETE_LIGHT); // sill
    world.fillBox(wx, wy + wh, wz, wx + ww - 1, wy + wh, wz, PAL.WOOD_DARK); // lintel
  };
  const addWindowX = (wx: number, wy: number, wz: number, wd: number, wh: number) => {
    world.fillBox(wx, wy, wz, wx, wy + wh - 1, wz + wd - 1, PAL.GLASS_SKY);
    world.fillBox(wx, wy - 1, wz - 1, wx, wy - 1, wz + wd, PAL.CONCRETE_LIGHT);
    world.fillBox(wx, wy + wh, wz, wx, wy + wh, wz + wd - 1, PAL.WOOD_DARK);
  };

  // Floor 1 windows
  addWindowZ(ox + 4, 4, oz + d - 1, 4, 4);
  addWindowZ(ox + 18, 4, oz + d - 1, 4, 4);
  addWindowZ(ox + 6, 4, oz, 5, 4);
  addWindowZ(ox + 16, 4, oz, 5, 4);
  addWindowX(ox, 4, oz + 8, 5, 4);
  addWindowX(ox + w - 1, 4, oz + 8, 5, 4);

  // Floor 2 windows
  addWindowZ(ox + 4, y2 + 2, oz + d - 1, 5, 4);
  addWindowZ(ox + 17, y2 + 2, oz + d - 1, 5, 4);
  addWindowZ(ox + 10, y2 + 2, oz, 6, 4);
  addWindowX(ox, y2 + 2, oz + 7, 6, 4);
  addWindowX(ox + w - 1, y2 + 2, oz + 7, 6, 4);

  // Interior warm glowing ceiling lamps
  world.fillBox(ox + 12, h1, oz + 10, ox + 13, h1 + 1, oz + 11, PAL.LAMP_WARM);
  world.fillBox(ox + 12, y2 + h2 - 3, oz + 10, ox + 13, y2 + h2 - 2, oz + 11, PAL.LAMP_WARM);

  // Interior sofa & table
  world.fillBox(ox + 4, 2, oz + 6, ox + 9, 3, oz + 8, PAL.SOFA_BURGUNDY);
  world.fillBox(ox + 4, 4, oz + 6, ox + 9, 4, oz + 6, PAL.SOFA_BURGUNDY);
  world.fillBox(ox + 17, 2, oz + 6, ox + 21, 2, oz + 9, PAL.WOOD_DARK);
  world.fillBox(ox + 17, 3, oz + 6, ox + 21, 3, oz + 9, PAL.WOOD_PLANK);

  // Interior stairwell cutout & steps
  for (let s = 0; s < 10; s++) {
    world.fillBox(ox + 19, 2 + s, oz + 12 + s * 1 - 1, ox + 23, 2 + s, oz + 12 + s * 1, PAL.WOOD_DARK);
    if (s > 3) {
      world.fillBox(ox + 19, 2 + h1, oz + 12 + s - 1, ox + 23, 2 + h1, oz + 12 + s, PAL.AIR);
    }
  }

  // Pitched Terracotta & Slate Roof with overhangs + gable walls!
  const roofBaseY = y2 + h2 - 1;
  const maxStep = Math.floor(d / 2) + 2;
  for (let step = 0; step <= maxStep; step++) {
    const ry = roofBaseY + step;
    if (ry >= world.sy - 2) break;
    const z0 = oz - 2 + step;
    const z1 = oz + d + 1 - step;
    if (z0 > z1) break;
    // Terracotta shingle slopes
    world.fillBox(ox - 2, ry, z0, ox + w + 1, ry, z0, PAL.ROOF_TERRACOTTA);
    world.fillBox(ox - 2, ry, z1, ox + w + 1, ry, z1, PAL.ROOF_TERRACOTTA);
    if (z0 + 1 <= z1 - 1) {
      // Exposed gable plaster ends + wooden fascia
      world.fillBox(ox, ry, z0 + 1, ox, ry, z1 - 1, PAL.WOOD_ROOF);
      world.fillBox(ox + w - 1, ry, z0 + 1, ox + w - 1, ry, z1 - 1, PAL.WOOD_ROOF);
    }
  }

  // Tall Brick Chimney
  world.fillBox(ox + 4, roofBaseY - 2, oz + 3, ox + 7, Math.min(world.sy - 2, roofBaseY + 13), oz + 6, PAL.BRICK_DARK);
  world.fillBox(ox + 5, Math.min(world.sy - 2, roofBaseY + 10), oz + 4, ox + 6, Math.min(world.sy - 2, roofBaseY + 13), oz + 5, PAL.AIR);
}

function buildWatchtower(world: VoxelWorld, ox: number, oz: number): void {
  // 4 steel support legs (2x2 voxels thick, 18 voxels tall)
  const legOffs = [
    [0, 0],
    [10, 0],
    [0, 10],
    [10, 10],
  ];
  for (const [lx, lz] of legOffs) {
    world.fillBox(ox + lx, 1, oz + lz, ox + lx + 1, 18, oz + lz + 1, PAL.STEEL_DARK);
  }
  // Cross braces (yellow caution accents)
  for (const by of [6, 12]) {
    world.fillBox(ox, by, oz, ox + 11, by, oz, PAL.CAUTION_YELLOW);
    world.fillBox(ox, by, oz + 11, ox + 11, by, oz + 11, PAL.CAUTION_YELLOW);
    world.fillBox(ox, by, oz, ox, by, oz + 11, PAL.CAUTION_YELLOW);
    world.fillBox(ox + 11, by, oz, ox + 11, by, oz + 11, PAL.CAUTION_YELLOW);
  }

  // Elevated wooden deck
  world.fillBox(ox - 1, 19, oz - 1, ox + 12, 19, oz + 12, PAL.WOOD_DARK);
  world.fillBox(ox, 20, oz, ox + 11, 20, oz + 11, PAL.WOOD_PLANK);

  // Guard rails
  for (let i = 0; i <= 11; i++) {
    world.setVoxel(ox + i, 21, oz, PAL.WOOD_DARK);
    world.setVoxel(ox + i, 21, oz + 11, PAL.WOOD_DARK);
    world.setVoxel(ox, 21, oz + i, PAL.WOOD_DARK);
    world.setVoxel(ox + 11, 21, oz + i, PAL.WOOD_DARK);
  }

  // Lookout cabin
  world.fillBox(ox + 2, 21, oz + 2, ox + 9, 27, oz + 9, PAL.WOOD_PLANK);
  world.fillBox(ox + 3, 21, oz + 3, ox + 8, 26, oz + 8, PAL.AIR);
  // Glass panoramic windows
  world.fillBox(ox + 3, 24, oz + 2, ox + 8, 26, oz + 2, PAL.GLASS_SKY);
  world.fillBox(ox + 3, 24, oz + 9, ox + 8, 26, oz + 9, PAL.GLASS_SKY);
  world.fillBox(ox + 2, 24, oz + 3, ox + 2, 26, oz + 8, PAL.GLASS_SKY);
  world.fillBox(ox + 9, 24, oz + 3, ox + 9, 26, oz + 8, PAL.GLASS_SKY);
  // Cabin roof & glowing beacon
  world.fillBox(ox + 1, 28, oz + 1, ox + 10, 28, oz + 10, PAL.ROOF_SLATE);
  world.fillBox(ox + 5, 29, oz + 5, ox + 6, 30, oz + 6, PAL.LAMP_WARM);
}

function buildPickupTruck(world: VoxelWorld, ox: number, oz: number): void {
  // Wheels
  for (const [wx, wz] of [
    [0, 1],
    [7, 1],
    [0, 12],
    [7, 12],
  ]) {
    world.fillBox(ox + wx, 1, oz + wz, ox + wx + 1, 3, oz + wz + 2, PAL.TIRE_BLACK);
    world.setVoxel(ox + (wx === 0 ? wx : wx + 1), 2, oz + wz + 1, PAL.STEEL_LIGHT); // rim
  }
  // Chassis & frame
  world.fillBox(ox + 1, 2, oz, ox + 6, 2, oz + 15, PAL.STEEL_DARK);
  // Hood & engine bay
  world.fillBox(ox + 1, 3, oz, ox + 6, 5, oz + 5, PAL.TRUCK_BLUE);
  world.fillBox(ox + 2, 3, oz, ox + 5, 4, oz, PAL.STEEL_LIGHT); // grille
  // Headlights
  world.setVoxel(ox + 1, 4, oz, PAL.HEADLIGHT);
  world.setVoxel(ox + 6, 4, oz, PAL.HEADLIGHT);
  // Cab
  world.fillBox(ox + 1, 3, oz + 6, ox + 6, 5, oz + 10, PAL.TRUCK_BLUE);
  world.fillBox(ox + 1, 6, oz + 6, ox + 6, 8, oz + 10, PAL.GLASS_SKY);
  world.fillBox(ox + 1, 9, oz + 6, ox + 6, 9, oz + 10, PAL.TRUCK_TRIM); // roof
  world.fillBox(ox + 2, 6, oz + 7, ox + 5, 8, oz + 9, PAL.AIR); // interior
  // Cargo bed
  world.fillBox(ox + 1, 3, oz + 11, ox + 6, 5, oz + 15, PAL.TRUCK_BLUE);
  world.fillBox(ox + 2, 4, oz + 11, ox + 5, 5, oz + 14, PAL.WOOD_PLANK); // bed floor
  // Taillights
  world.setVoxel(ox + 1, 4, oz + 15, PAL.TAILLIGHT);
  world.setVoxel(ox + 6, 4, oz + 15, PAL.TAILLIGHT);
}

function buildCrateAndBarrelStack(world: VoxelWorld, ox: number, oz: number): void {
  const drawCrate = (cx: number, cy: number, cz: number, size: number) => {
    world.fillBox(cx, cy, cz, cx + size - 1, cy + size - 1, cz + size - 1, PAL.CRATE_WOOD);
    // Dark wood trim corners
    for (const [dx, dy, dz] of [
      [0, 0, 0],
      [size - 1, 0, 0],
      [0, size - 1, 0],
      [size - 1, size - 1, 0],
      [0, 0, size - 1],
      [size - 1, 0, size - 1],
      [0, size - 1, size - 1],
      [size - 1, size - 1, size - 1],
    ]) {
      world.setVoxel(cx + dx, cy + dy, cz + dz, PAL.WOOD_DARK);
    }
  };
  drawCrate(ox, 1, oz, 4);
  drawCrate(ox + 4, 1, oz + 1, 4);
  drawCrate(ox + 2, 5, oz, 3);
  buildBarrel(world, ox + 9, 1, oz + 2);
}

function buildBarrel(world: VoxelWorld, ox: number, oy: number, oz: number): void {
  world.fillBox(ox, oy, oz, ox + 1, oy + 3, oz + 1, PAL.BARREL_RED);
  world.fillBox(ox, oy + 2, oz, ox + 1, oy + 2, oz + 1, PAL.BARREL_STRIPE);
}

function buildBarrelCluster(world: VoxelWorld, ox: number, oz: number): void {
  buildBarrel(world, ox, 1, oz);
  buildBarrel(world, ox + 3, 1, oz + 1);
  buildBarrel(world, ox + 1, 1, oz + 3);
}

function buildBarrier(world: VoxelWorld, ox: number, oz: number, len: number): void {
  world.fillBox(ox, 1, oz, ox + len - 1, 1, oz + 1, PAL.CONCRETE_DARK);
  world.fillBox(ox, 2, oz, ox + len - 1, 3, oz, PAL.CONCRETE_LIGHT);
  for (let i = 0; i < len; i += 2) {
    world.setVoxel(ox + i, 3, oz, PAL.HAZARD_ORANGE);
  }
}

function buildVoxelTree(world: VoxelWorld, ox: number, oz: number, height: number): void {
  world.fillBox(ox, 1, oz, ox + 1, height, oz + 1, PAL.WOOD_LOG);
  const topY = height;
  for (let dy = -3; dy <= 3; dy++) {
    const r = dy >= 2 ? 2 : dy <= -2 ? 3 : 4;
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dz * dz + dy * dy * 1.4 > r * r + 1.5) continue;
        if (world.getVoxel(ox + dx, topY + dy, oz + dz) !== 0) continue;
        const light = dy > 0 && (dx + dz) % 2 === 0;
        world.setVoxel(ox + dx, topY + dy, oz + dz, light ? PAL.LEAVES_LIGHT : PAL.LEAVES_GREEN);
      }
    }
  }
}
