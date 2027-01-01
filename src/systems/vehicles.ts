import * as THREE from 'three';
import { cloneNormalizedModel } from '../engine/assetLoader';
import { getRiverMask, getTerrainHeight, MonumentSite, WATER_LEVEL } from '../world/terrainMath';

export type VehicleKind = 'rowboat' | 'speedboat' | 'truck' | 'minicopter';

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  maxHp: number;
  maxSpeed: number;
  accel: number;
  turnSpeed: number;
  maxFuel: number;
  fuelBurnPerSec: number; // at full throttle
  isWater: boolean;
  isAir: boolean;
  seatHeight: number;
  seatForward: number;
  radius: number;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  rowboat: {
    kind: 'rowboat',
    name: 'Гребная лодка',
    maxHp: 300,
    maxSpeed: 11,
    accel: 7,
    turnSpeed: 1.55,
    maxFuel: 100,
    fuelBurnPerSec: 0.35,
    isWater: true,
    isAir: false,
    seatHeight: 0.85,
    seatForward: -0.4,
    radius: 2.2,
  },
  speedboat: {
    kind: 'speedboat',
    name: 'Скоростная лодка (RHIB)',
    maxHp: 500,
    maxSpeed: 21,
    accel: 13,
    turnSpeed: 1.85,
    maxFuel: 200,
    fuelBurnPerSec: 0.65,
    isWater: true,
    isAir: false,
    seatHeight: 1.15,
    seatForward: -0.6,
    radius: 2.8,
  },
  truck: {
    kind: 'truck',
    name: 'Грузовик',
    maxHp: 800,
    maxSpeed: 22,
    accel: 12,
    turnSpeed: 1.6,
    maxFuel: 250,
    fuelBurnPerSec: 0.55,
    isWater: false,
    isAir: false,
    seatHeight: 1.75,
    seatForward: 0.55,
    radius: 2.7,
  },
  minicopter: {
    kind: 'minicopter',
    name: 'Миникоптер',
    maxHp: 450,
    maxSpeed: 28,
    accel: 15,
    turnSpeed: 1.9,
    maxFuel: 200,
    fuelBurnPerSec: 0.85,
    isWater: false,
    isAir: true,
    seatHeight: 1.05,
    seatForward: 0.3,
    radius: 2.2,
  },
};

export interface VehicleEntity {
  id: string;
  kind: VehicleKind;
  name: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  hp: number;
  maxHp: number;
  fuel: number;
  maxFuel: number;
  bobPhase: number;
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
}

export interface VehicleInput {
  throttle: number; // -1..1 (forward/back)
  steer: number; // -1..1 (left/right)
  lift: number; // -1..1 (for minicopter)
  brake: boolean;
}

function buildMinicopterComposite(): { group: THREE.Group; mainRotor: THREE.Object3D; tailRotor: THREE.Object3D } {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b4147, roughness: 0.5, metalness: 0.7 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x8f563b, roughness: 0.68, metalness: 0.45 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x26221f, roughness: 0.9 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xd9a82b, roughness: 0.5, metalness: 0.25 });

  // Skids
  for (const sx of [-0.75, 0.75]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 2.7), steelMat);
    skid.position.set(sx, 0.08, 0);
    skid.castShadow = true;
    g.add(skid);
    for (const sz of [-0.7, 0.7]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), steelMat);
      strut.position.set(sx * 0.85, 0.35, sz);
      strut.rotation.z = sx > 0 ? 0.3 : -0.3;
      g.add(strut);
    }
  }

  // Open frame chassis & engine block
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 2.2), rustMat);
  frame.position.set(0, 0.62, -0.05);
  frame.castShadow = true;
  g.add(frame);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.7), rustMat);
  nose.position.set(0, 0.82, 0.95);
  g.add(nose);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.55), seatMat);
  seat.position.set(0, 0.95, 0.15);
  g.add(seat);

  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.68, 0.75), steelMat);
  engine.position.set(0, 1.05, -0.68);
  engine.castShadow = true;
  g.add(engine);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.15, 8), steelMat);
  mast.position.set(0, 1.85, -0.45);
  g.add(mast);

  // Fuel tank (red canister behind engine)
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.48, 8),
    new THREE.MeshStandardMaterial({ color: 0xb83526, roughness: 0.5 })
  );
  tank.position.set(0.38, 1.05, -0.82);
  g.add(tank);

  // Tail boom
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 2.4, 8), rustMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 1.05, -1.9);
  tailBoom.castShadow = true;
  g.add(tailBoom);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.42), yellowMat);
  tailFin.position.set(0, 1.3, -2.95);
  g.add(tailFin);

  // Main rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.45, -0.45);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 8), yellowMat);
  mainRotor.add(hub);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.04, 0.24), steelMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 5.6), steelMat);
  mainRotor.add(blade1, blade2);
  g.add(mainRotor);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.12, 1.15, -3.02);
  const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.05, 0.12), yellowMat);
  tailRotor.add(tBlade);
  g.add(tailRotor);

  return { group: g, mainRotor, tailRotor };
}

function buildBoatFallback(isSpeed: boolean): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: isSpeed ? 0x2c343b : 0x7c5438, roughness: 0.65 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(isSpeed ? 2.4 : 1.7, 0.75, isSpeed ? 5.2 : 3.8), hullMat);
  hull.position.y = 0.35;
  hull.castShadow = true;
  g.add(hull);
  if (isSpeed) {
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.85, 0.6), new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.4 }));
    motor.position.set(0, 0.75, -2.55);
    g.add(motor);
  }
  return g;
}

function buildTruckFallback(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 5.2), new THREE.MeshStandardMaterial({ color: 0x456b43, roughness: 0.6 }));
  body.position.y = 1.15;
  body.castShadow = true;
  g.add(body);
  return g;
}

export function createVehicleEntity(
  id: string,
  kind: VehicleKind,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  fuelOverride?: number
): VehicleEntity {
  const spec = VEHICLE_SPECS[kind];
  const root = new THREE.Group();
  let mainRotor: THREE.Object3D | undefined;
  let tailRotor: THREE.Object3D | undefined;

  if (kind === 'minicopter') {
    const built = buildMinicopterComposite();
    root.add(built.group);
    mainRotor = built.mainRotor;
    tailRotor = built.tailRotor;
  } else if (kind === 'rowboat') {
    const glb = cloneNormalizedModel('rowboat', {
      targetMaxXZ: 4.2,
      alignFloor: true,
      centerXZ: true,
      castShadow: true,
      receiveShadow: true,
    });
    root.add(glb ? glb.group : buildBoatFallback(false));
  } else if (kind === 'speedboat') {
    const glb = cloneNormalizedModel('speedboat', {
      targetMaxXZ: 5.6,
      alignFloor: true,
      centerXZ: true,
      castShadow: true,
      receiveShadow: true,
    });
    root.add(glb ? glb.group : buildBoatFallback(true));
  } else {
    const glb = cloneNormalizedModel('green_truck', {
      targetMaxXZ: 5.5,
      alignFloor: true,
      centerXZ: true,
      castShadow: true,
      receiveShadow: true,
    });
    root.add(glb ? glb.group : buildTruckFallback());
  }

  root.position.set(x, y, z);
  root.rotation.y = yaw;
  root.userData.entityType = 'vehicle';
  root.userData.entityId = id;
  root.traverse((o) => {
    o.userData.entityType = 'vehicle';
    o.userData.entityId = id;
  });

  return {
    id,
    kind,
    name: spec.name,
    mesh: root,
    x,
    y,
    z,
    yaw,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 0,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    fuel: fuelOverride !== undefined ? fuelOverride : Math.round(spec.maxFuel * 0.45),
    maxFuel: spec.maxFuel,
    bobPhase: Math.random() * Math.PI * 2,
    mainRotor,
    tailRotor,
  };
}

/** Deterministic spawns for boats near Harbor/Lighthouse/beaches, trucks near monuments/roads, minicopters at Airfield/Bandit Camp */
export function spawnWorldVehicles(seed: number, sites: MonumentSite[]): VehicleEntity[] {
  const list: VehicleEntity[] = [];
  const findSite = (t: MonumentSite['type']) => sites.find((s) => s.type === t);

  const harbor = findSite('harbor');
  if (harbor) {
    // Push boat gently off the harbor pier into water
    const outAngle = Math.atan2(harbor.z, harbor.x);
    const rx = harbor.x + Math.cos(outAngle) * 38;
    const rz = harbor.z + Math.sin(outAngle) * 38;
    list.push(createVehicleEntity('veh_harbor_row', 'rowboat', rx, WATER_LEVEL - 0.15, rz, outAngle));
    const sx = harbor.x + Math.cos(outAngle + 0.14) * 44;
    const sz = harbor.z + Math.sin(outAngle + 0.14) * 44;
    list.push(createVehicleEntity('veh_harbor_rhib', 'speedboat', sx, WATER_LEVEL - 0.18, sz, outAngle));
  }

  const lighthouse = findSite('lighthouse');
  if (lighthouse) {
    const outAngle = Math.atan2(lighthouse.z, lighthouse.x);
    const bx = lighthouse.x + Math.cos(outAngle) * 36;
    const bz = lighthouse.z + Math.sin(outAngle) * 36;
    list.push(createVehicleEntity('veh_lh_row', 'rowboat', bx, WATER_LEVEL - 0.15, bz, outAngle + 1.2));
  }

  const oilRig = findSite('oil_rig');
  if (oilRig) {
    list.push(createVehicleEntity('veh_rig_rhib', 'speedboat', oilRig.x - 24, WATER_LEVEL - 0.18, oilRig.z + 18, Math.PI * 0.6));
  }

  // Trucks along Gas Station, Outpost, Warehouse, Launch Site
  const truckSites: Array<[string, MonumentSite['type'], number, number, number]> = [
    ['veh_gas_truck', 'gas_station', 16, 10, 0.5],
    ['veh_outpost_truck', 'outpost', 24, -14, -1.2],
    ['veh_ware_truck', 'warehouse', -14, 14, 2.0],
  ];
  for (const [id, st, ox, oz, yaw] of truckSites) {
    const s = findSite(st);
    if (!s) continue;
    const tx = s.x + ox;
    const tz = s.z + oz;
    const ty = getTerrainHeight(tx, tz, seed, sites);
    if (ty > 0.8) list.push(createVehicleEntity(id, 'truck', tx, ty, tz, yaw));
  }

  // Minicopters at Airfield & Bandit Camp
  const airfield = findSite('airfield');
  if (airfield) {
    const ty = getTerrainHeight(airfield.x + 12, airfield.z - 8, seed, sites);
    list.push(createVehicleEntity('veh_airfield_mini', 'minicopter', airfield.x + 12, ty + 0.1, airfield.z - 8, 0.4));
  }
  const bandit = findSite('bandit_camp');
  if (bandit) {
    const ty = getTerrainHeight(bandit.x - 16, bandit.z + 14, seed, sites);
    list.push(createVehicleEntity('veh_bandit_mini', 'minicopter', bandit.x - 16, ty + 0.1, bandit.z + 14, 1.8));
  }

  return list;
}

/** Physics update for driven and idle vehicles */
export function updateVehiclePhysics(
  v: VehicleEntity,
  input: VehicleInput | null,
  dt: number,
  seed: number,
  sites: MonumentSite[],
  timeSec: number
): void {
  const spec = VEHICLE_SPECS[v.kind];
  const hasFuel = v.fuel > 0.05;
  const active = input !== null && hasFuel && v.hp > 0;

  if (active && input) {
    const throttle = Math.abs(input.throttle) > 0.05 ? input.throttle : 0;
    const steer = Math.abs(input.steer) > 0.05 ? input.steer : 0;

    if (spec.isAir) {
      // Friendly mobile-stabilized helicopter physics
      const burn = (Math.abs(input.lift) > 0.05 || throttle !== 0 ? 1 : 0.35) * spec.fuelBurnPerSec * dt;
      v.fuel = Math.max(0, v.fuel - burn);

      v.yaw -= steer * spec.turnSpeed * dt;
      const fx = Math.sin(v.yaw);
      const fz = Math.cos(v.yaw);
      const targetVx = fx * throttle * spec.maxSpeed;
      const targetVz = fz * throttle * spec.maxSpeed;
      v.vx += (targetVx - v.vx) * Math.min(1, dt * 2.4);
      v.vz += (targetVz - v.vz) * Math.min(1, dt * 2.4);

      const groundY = Math.max(WATER_LEVEL, getTerrainHeight(v.x, v.z, seed, sites));
      let targetVy = 0;
      if (input.lift > 0.05) targetVy = 12 * input.lift;
      else if (input.lift < -0.05) targetVy = 10 * input.lift;
      else if (v.y > groundY + 0.6) targetVy = -0.35; // gentle hover sink
      v.vy += (targetVy - v.vy) * Math.min(1, dt * 4.5);

      v.x = Math.max(-740, Math.min(740, v.x + v.vx * dt));
      v.z = Math.max(-740, Math.min(740, v.z + v.vz * dt));
      v.y = Math.max(groundY, Math.min(110, v.y + v.vy * dt));
      v.speed = Math.hypot(v.vx, v.vz);

      // Gentle pitch/roll visual lean
      v.mesh.rotation.x = THREE.MathUtils.lerp(v.mesh.rotation.x, throttle * 0.16, Math.min(1, dt * 5));
      v.mesh.rotation.z = THREE.MathUtils.lerp(v.mesh.rotation.z, -steer * 0.2, Math.min(1, dt * 5));
    } else if (spec.isWater) {
      if (throttle !== 0) {
        v.fuel = Math.max(0, v.fuel - Math.abs(throttle) * spec.fuelBurnPerSec * dt);
      }
      const turnFactor = 0.55 + Math.min(0.65, Math.abs(v.speed) / spec.maxSpeed);
      v.yaw -= steer * spec.turnSpeed * turnFactor * dt;
      if (input.brake) v.speed *= Math.max(0, 1 - dt * 3.5);
      else v.speed += throttle * spec.accel * dt;
      v.speed *= Math.max(0, 1 - dt * 0.9);
      v.speed = Math.max(-spec.maxSpeed * 0.45, Math.min(spec.maxSpeed, v.speed));

      const nx = Math.max(-740, Math.min(740, v.x + Math.sin(v.yaw) * v.speed * dt));
      const nz = Math.max(-740, Math.min(740, v.z + Math.cos(v.yaw) * v.speed * dt));
      const bedH = getTerrainHeight(nx, nz, seed, sites);
      const isRiver = getRiverMask(nx, nz) > 0.35;
      if (bedH < WATER_LEVEL + 0.35 || isRiver) {
        v.x = nx;
        v.z = nz;
      } else {
        v.speed *= -0.15;
      }
      v.y = WATER_LEVEL - 0.15 + Math.sin(timeSec * 2.2 + v.bobPhase) * 0.08;
      v.mesh.rotation.z = THREE.MathUtils.lerp(v.mesh.rotation.z, -steer * 0.12, Math.min(1, dt * 5));
      v.mesh.rotation.x = THREE.MathUtils.lerp(v.mesh.rotation.x, -throttle * 0.05, Math.min(1, dt * 5));
    } else {
      // Ground vehicle (truck)
      if (throttle !== 0) {
        v.fuel = Math.max(0, v.fuel - Math.abs(throttle) * spec.fuelBurnPerSec * dt);
      }
      const turnDir = v.speed >= -0.2 ? 1 : -1;
      const steerStrength = Math.min(1, Math.abs(v.speed) / 4.5 + 0.25);
      v.yaw -= steer * spec.turnSpeed * steerStrength * turnDir * dt;
      if (input.brake) v.speed *= Math.max(0, 1 - dt * 5.0);
      else v.speed += throttle * spec.accel * dt;
      v.speed *= Math.max(0, 1 - dt * 1.15);
      v.speed = Math.max(-spec.maxSpeed * 0.4, Math.min(spec.maxSpeed, v.speed));

      const nx = Math.max(-740, Math.min(740, v.x + Math.sin(v.yaw) * v.speed * dt));
      const nz = Math.max(-740, Math.min(740, v.z + Math.cos(v.yaw) * v.speed * dt));
      const groundH = getTerrainHeight(nx, nz, seed, sites);
      if (groundH > WATER_LEVEL - 0.6) {
        v.x = nx;
        v.z = nz;
        v.y = THREE.MathUtils.lerp(v.y, groundH, Math.min(1, dt * 10));
      } else {
        v.speed *= -0.15;
      }

      // Align pitch/roll slightly to slope
      const fx = Math.sin(v.yaw) * 1.6;
      const fz = Math.cos(v.yaw) * 1.6;
      const hFront = getTerrainHeight(v.x + fx, v.z + fz, seed, sites);
      const hBack = getTerrainHeight(v.x - fx, v.z - fz, seed, sites);
      const pitch = Math.atan2(hBack - hFront, 3.2);
      v.mesh.rotation.x = THREE.MathUtils.lerp(v.mesh.rotation.x, pitch, Math.min(1, dt * 6));
      v.mesh.rotation.z = THREE.MathUtils.lerp(v.mesh.rotation.z, 0, Math.min(1, dt * 6));
    }
  } else {
    // Unpiloted coast / settle
    v.speed *= Math.max(0, 1 - dt * 2.5);
    v.vx *= Math.max(0, 1 - dt * 2.5);
    v.vz *= Math.max(0, 1 - dt * 2.5);
    if (spec.isWater) {
      v.y = WATER_LEVEL - 0.15 + Math.sin(timeSec * 1.8 + v.bobPhase) * 0.07;
      v.mesh.rotation.x = THREE.MathUtils.lerp(v.mesh.rotation.x, 0, Math.min(1, dt * 3));
      v.mesh.rotation.z = THREE.MathUtils.lerp(v.mesh.rotation.z, Math.sin(timeSec * 1.3 + v.bobPhase) * 0.025, Math.min(1, dt * 3));
    } else if (spec.isAir) {
      const groundY = Math.max(WATER_LEVEL, getTerrainHeight(v.x, v.z, seed, sites));
      if (v.y > groundY + 0.05) {
        v.vy = Math.max(-18, v.vy - 9.8 * dt);
        v.y = Math.max(groundY, v.y + v.vy * dt);
      } else {
        v.vy = 0;
        v.y = groundY;
      }
      v.mesh.rotation.x = THREE.MathUtils.lerp(v.mesh.rotation.x, 0, Math.min(1, dt * 4));
      v.mesh.rotation.z = THREE.MathUtils.lerp(v.mesh.rotation.z, 0, Math.min(1, dt * 4));
    } else {
      const gy = getTerrainHeight(v.x, v.z, seed, sites);
      v.y = THREE.MathUtils.lerp(v.y, gy, Math.min(1, dt * 8));
    }
  }

  // Spin rotors for minicopter
  if (v.mainRotor && v.tailRotor) {
    const spin = active ? 24 : 0.4 * Math.min(1, Math.abs(v.vy) + 0);
    v.mainRotor.rotation.y += spin * dt;
    v.tailRotor.rotation.x += spin * 1.6 * dt;
  }

  v.mesh.position.set(v.x, v.y, v.z);
  v.mesh.rotation.y = v.yaw;
}
