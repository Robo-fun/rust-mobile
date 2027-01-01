import * as THREE from 'three';
import { cloneNormalizedModel } from '../engine/assetLoader';
import { DeployableState } from '../types/game';
import { getTerrainHeight, MonumentSite, WATER_LEVEL } from '../world/terrainMath';

export interface BradleyApc {
  mesh: THREE.Group;
  turret: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnAt: number;
  fireCooldown: number;
}

export interface OceanShark {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  swimAngle: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnAt: number;
  attackCooldown: number;
}

export function spawnBradleyApc(sites: MonumentSite[], seed: number): BradleyApc | null {
  const launch = sites.find((s) => s.type === 'launch_site');
  if (!launch) return null;

  const root = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x525748, roughness: 0.72, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.5, metalness: 0.65 });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 6.2), hullMat);
  base.position.y = 1.15;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  // Treads
  for (const sx of [-1.75, 1.75]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.05, 6.4), darkMat);
    tread.position.set(sx, 0.55, 0);
    tread.castShadow = true;
    root.add(tread);
  }

  // Headlight glow
  for (const sx of [-1.1, 1.1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.12), new THREE.MeshBasicMaterial({ color: 0xfff0c2 }));
    lamp.position.set(sx, 1.35, 3.12);
    root.add(lamp);
  }

  // Rotating turret
  const turret = new THREE.Group();
  turret.position.set(0, 1.9, 0.2);
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 2.5), hullMat);
  tBody.position.y = 0.48;
  tBody.castShadow = true;
  turret.add(tBody);

  const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.2, 8), darkMat);
  cannon.rotation.x = Math.PI / 2;
  cannon.position.set(0, 0.56, 2.4);
  turret.add(cannon);

  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.28), redMat);
  sensor.position.set(0.6, 1.05, 0.6);
  turret.add(sensor);

  root.add(turret);

  const x = launch.x + 22;
  const z = launch.z;
  const y = getTerrainHeight(x, z, seed, sites);
  root.position.set(x, y, z);
  root.userData.entityType = 'bradley';
  root.userData.entityId = 'bradley_apc';
  root.traverse((o) => {
    o.userData.entityType = 'bradley';
    o.userData.entityId = 'bradley_apc';
  });

  return {
    mesh: root,
    turret,
    x,
    y,
    z,
    yaw: 0,
    homeX: launch.x,
    homeZ: launch.z,
    patrolAngle: 0,
    hp: 1000,
    maxHp: 1000,
    alive: true,
    respawnAt: 0,
    fireCooldown: 2,
  };
}

export function spawnOceanSharks(sites: MonumentSite[]): OceanShark[] {
  const sharks: OceanShark[] = [];
  const oilRig = sites.find((s) => s.type === 'oil_rig');
  const harbor = sites.find((s) => s.type === 'harbor');

  const anchors: Array<[string, number, number]> = [];
  if (oilRig) {
    anchors.push(['shark_rig_1', oilRig.x, oilRig.z]);
    anchors.push(['shark_rig_2', oilRig.x + 35, oilRig.z - 25]);
  }
  if (harbor) {
    const ang = Math.atan2(harbor.z, harbor.x);
    anchors.push(['shark_harbor', harbor.x + Math.cos(ang) * 95, harbor.z + Math.sin(ang) * 95]);
  }
  anchors.push(['shark_west', -620, 120]);
  anchors.push(['shark_east', 610, -240]);

  for (const [id, hx, hz] of anchors) {
    const root = new THREE.Group();
    const glb = cloneNormalizedModel('shark', {
      targetMaxXZ: 4.8,
      alignFloor: false,
      centerXZ: true,
      castShadow: false,
      receiveShadow: false,
    });
    if (glb) {
      root.add(glb.group);
    } else {
      const body = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 3.6, 6),
        new THREE.MeshStandardMaterial({ color: 0x455a66, roughness: 0.4 })
      );
      body.rotation.x = Math.PI / 2;
      root.add(body);
    }
    root.position.set(hx + 28, WATER_LEVEL - 0.55, hz);
    root.userData.entityType = 'shark';
    root.userData.entityId = id;
    root.traverse((o) => {
      o.userData.entityType = 'shark';
      o.userData.entityId = id;
    });
    sharks.push({
      id,
      mesh: root,
      x: hx + 28,
      y: WATER_LEVEL - 0.55,
      z: hz,
      yaw: 0,
      homeX: hx,
      homeZ: hz,
      swimAngle: Math.random() * Math.PI * 2,
      hp: 150,
      maxHp: 150,
      alive: true,
      respawnAt: 0,
      attackCooldown: 0,
    });
  }

  return sharks;
}

export function createBradleyEliteCrates(x: number, y: number, z: number): DeployableState[] {
  const now = Date.now();
  return [0, 1].map((idx) => ({
    id: `bradley_crate_${now}_${idx}`,
    type: 'elite_crate',
    x: x + (idx === 0 ? -2.2 : 2.2),
    y: y + 0.1,
    z: z + (idx === 0 ? 1.5 : -1.5),
    rotY: idx * 0.8,
    hp: 9999,
    maxHp: 9999,
    ownerId: 'world',
    placedAt: now,
    lastDamagedAt: 0,
    inventory: [
      { itemId: idx === 0 ? 'ak47' : 'm249', count: 1, durability: 350, maxDurability: 350, ammo: 30, ammoType: 'ammo_556' },
      { itemId: 'c4', count: 1 },
      { itemId: 'ammo_556_exp', count: 48 },
      { itemId: 'scrap', count: 140 },
      { itemId: 'tech_trash', count: 4 },
      { itemId: 'hqm', count: 25 },
      null, null, null, null, null, null,
    ],
  }));
}
