import * as THREE from 'three';
import { DeployableState, WorldEventSnapshot } from '../types/game';
import { getTerrainHeight, MonumentSite } from '../world/terrainMath';
import { buildAircraftMesh } from './proceduralModels';

export interface EventCallbacks {
  onSpawnCrate: (dep: DeployableState) => void;
  onNotify: (msg: string, color?: string) => void;
}

export class WorldEventsController {
  public group = new THREE.Group();
  private planeMesh: THREE.Group;
  private heliMesh: THREE.Group;
  private chinookMesh: THREE.Group;
  private dropCrateMesh: THREE.Mesh;

  private airdrop = { active: false, x: -450, z: 0, targetX: 0, targetZ: 0, dropped: false, falling: false, crateY: 95 };
  private heli = { active: false, angle: 0, x: 0, z: 0, hp: 1200, maxHp: 1200, timer: 0 };
  private chinook = { active: false, x: 450, z: 60, dropped: false, timer: 0, crateId: '' };
  private autoTimer = 180; // spawn event every 3 minutes

  constructor() {
    this.planeMesh = buildAircraftMesh('plane');
    this.planeMesh.visible = false;
    this.heliMesh = buildAircraftMesh('heli');
    this.heliMesh.visible = false;
    this.chinookMesh = buildAircraftMesh('chinook');
    this.chinookMesh.visible = false;
    this.dropCrateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.3, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x3b6e9c, roughness: 0.55 })
    );
    const chute = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 2.4, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xe6dfd3, side: THREE.DoubleSide })
    );
    chute.position.y = 4.6;
    this.dropCrateMesh.add(chute);
    this.dropCrateMesh.visible = false;

    this.group.add(this.planeMesh, this.heliMesh, this.chinookMesh, this.dropCrateMesh);
  }

  public triggerAirdrop(seed: number, sites: MonumentSite[], cb: EventCallbacks): void {
    const targetX = (Math.random() - 0.5) * 260;
    const targetZ = (Math.random() - 0.5) * 260;
    this.airdrop = {
      active: true,
      x: -440,
      z: targetZ,
      targetX,
      targetZ,
      dropped: false,
      falling: false,
      crateY: 95,
    };
    this.planeMesh.visible = true;
    this.planeMesh.rotation.y = Math.PI / 2;
    cb.onNotify('Грузовой самолёт вошёл в зону острова! (Аирдроп)', '#3d8eb9');
    void seed;
    void sites;
  }

  public triggerHeli(cb: EventCallbacks): void {
    this.heli = { active: true, angle: 0, x: 180, z: 0, hp: 1200, maxHp: 1200, timer: 180 };
    this.heliMesh.visible = true;
    cb.onNotify('Патрульный вертолёт появился над островом!', '#cd412b');
  }

  public triggerChinook(cb: EventCallbacks): void {
    this.chinook = { active: true, x: 420, z: 40, dropped: false, timer: 0, crateId: '' };
    this.chinookMesh.visible = true;
    this.chinookMesh.rotation.y = -Math.PI / 2;
    cb.onNotify('Chinook CH-47 летит с закрытым ящиком!', '#d9822b');
  }

  public update(dt: number, seed: number, sites: MonumentSite[], cb: EventCallbacks): void {
    this.autoTimer -= dt;
    if (this.autoTimer <= 0) {
      this.autoTimer = 240;
      if (!this.airdrop.active) this.triggerAirdrop(seed, sites, cb);
      else if (!this.heli.active) this.triggerHeli(cb);
    }

    // Airdrop plane
    if (this.airdrop.active) {
      this.airdrop.x += 42 * dt;
      this.planeMesh.position.set(this.airdrop.x, 95, this.airdrop.z);
      if (!this.airdrop.dropped && this.airdrop.x >= this.airdrop.targetX) {
        this.airdrop.dropped = true;
        this.airdrop.falling = true;
        this.airdrop.crateY = 92;
        this.dropCrateMesh.visible = true;
        cb.onNotify('Груз сброшен на парашюте!', '#5fa3cc');
      }
      if (this.airdrop.falling) {
        const ground = getTerrainHeight(this.airdrop.targetX, this.airdrop.targetZ, seed, sites);
        this.airdrop.crateY -= 8.5 * dt;
        this.dropCrateMesh.position.set(this.airdrop.targetX, this.airdrop.crateY, this.airdrop.targetZ);
        if (this.airdrop.crateY <= ground) {
          this.airdrop.falling = false;
          this.dropCrateMesh.visible = false;
          cb.onSpawnCrate({
            id: `airdrop_${Date.now()}`,
            type: 'airdrop_crate',
            x: this.airdrop.targetX,
            y: ground,
            z: this.airdrop.targetZ,
            rotY: 0,
            hp: 9999,
            maxHp: 9999,
            ownerId: 'world',
            placedAt: Date.now(),
            lastDamagedAt: 0,
            inventory: [
              { itemId: 'ak47', count: 1, durability: 350, maxDurability: 350, ammo: 30, ammoType: 'ammo_556' },
              { itemId: 'ammo_556', count: 96 },
              { itemId: 'c4', count: 1 },
              { itemId: 'metal_facemask', count: 1 },
              { itemId: 'syringe', count: 4 },
              { itemId: 'scrap', count: 120 },
              null, null, null, null, null, null,
            ],
          });
          cb.onNotify('Аирдроп приземлился! Проверьте карту.', '#4da851');
        }
      }
      if (this.airdrop.x > 520 && !this.airdrop.falling) {
        this.airdrop.active = false;
        this.planeMesh.visible = false;
      }
    }

    // Patrol Heli
    if (this.heli.active) {
      this.heli.angle += 0.16 * dt;
      this.heli.timer -= dt;
      this.heli.x = Math.cos(this.heli.angle) * 165;
      this.heli.z = Math.sin(this.heli.angle) * 165;
      this.heliMesh.position.set(this.heli.x, 58, this.heli.z);
      this.heliMesh.rotation.y = -this.heli.angle;
      const rotor = this.heliMesh.getObjectByName('rotor');
      if (rotor) rotor.rotation.y += 18 * dt;
      if (this.heli.timer <= 0) {
        this.heli.active = false;
        this.heliMesh.visible = false;
      }
    }

    // Chinook
    if (this.chinook.active) {
      this.chinook.x -= 36 * dt;
      this.chinookMesh.position.set(this.chinook.x, 66, this.chinook.z);
      const r1 = this.chinookMesh.getObjectByName('rotor');
      const r2 = this.chinookMesh.getObjectByName('rotor2');
      if (r1) r1.rotation.y += 16 * dt;
      if (r2) r2.rotation.y -= 16 * dt;
      if (!this.chinook.dropped && this.chinook.x < 10) {
        this.chinook.dropped = true;
        const gy = getTerrainHeight(10, 40, seed, sites);
        cb.onSpawnCrate({
          id: `locked_${Date.now()}`,
          type: 'locked_crate',
          x: 10, y: gy, z: 40, rotY: 0,
          hp: 9999, maxHp: 9999,
          ownerId: 'world', placedAt: Date.now(), lastDamagedAt: 0,
          progress: 0,
          inventory: [
            { itemId: 'm249', count: 1, durability: 500, maxDurability: 500, ammo: 100, ammoType: 'ammo_556' },
            { itemId: 'ammo_556_exp', count: 64 },
            { itemId: 'c4', count: 2 },
            { itemId: 'scrap', count: 250 },
            { itemId: 'tech_trash', count: 6 },
            { itemId: 'hqm', count: 40 },
            null, null, null, null, null, null,
          ],
        });
        cb.onNotify('Chinook сбросил закрытый ящик!', '#d9822b');
      }
      if (this.chinook.x < -480) {
        this.chinook.active = false;
        this.chinookMesh.visible = false;
      }
    }
  }

  public getSnapshot(): WorldEventSnapshot {
    return {
      airdrop: {
        active: this.airdrop.active,
        x: this.airdrop.x,
        z: this.airdrop.z,
        crateX: this.airdrop.falling ? this.airdrop.targetX : undefined,
        crateZ: this.airdrop.falling ? this.airdrop.targetZ : undefined,
        falling: this.airdrop.falling,
      },
      heli: {
        active: this.heli.active,
        x: this.heli.x,
        z: this.heli.z,
        hp: this.heli.hp,
        maxHp: this.heli.maxHp,
      },
      chinook: {
        active: this.chinook.active,
        x: this.chinook.x,
        z: this.chinook.z,
      },
    };
  }
}
