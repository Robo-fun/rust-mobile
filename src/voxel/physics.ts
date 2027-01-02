import * as THREE from 'three';
import { buildVoxelRegionGeometry, SharedVoxelMaterials } from './mesher';
import { VoxelPalette } from './palette';
import { FloatingCluster, VoxelWorld } from './world';

export interface RigidDebrisBody {
  group: THREE.Group;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  halfExtents: THREE.Vector3;
  age: number;
  sleeping: boolean;
  mass: number;
}

interface ShardParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  isSmoke?: boolean;
}

export class VoxelPhysicsSystem {
  public readonly debrisGroup = new THREE.Group();
  public readonly fxGroup = new THREE.Group();

  private debris: RigidDebrisBody[] = [];
  private particles: ShardParticle[] = [];
  private flashLight: THREE.PointLight;
  private flashTimer = 0;
  private readonly maxDebris = 28;
  private readonly maxParticles = 180;
  private readonly cubeGeo = new THREE.BoxGeometry(1, 1, 1);

  constructor(
    private readonly palette: VoxelPalette,
    private readonly mats: SharedVoxelMaterials
  ) {
    this.flashLight = new THREE.PointLight(0xffa042, 0, 26, 1.5);
    this.fxGroup.add(this.flashLight);
  }

  public getDebrisCount(): number {
    return this.debris.length;
  }

  public clear(): void {
    for (const d of this.debris) {
      d.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.geometry) m.geometry.dispose();
      });
      this.debrisGroup.remove(d.group);
    }
    this.debris = [];

    for (const p of this.particles) {
      (p.mesh.material as THREE.Material).dispose();
      this.fxGroup.remove(p.mesh);
    }
    this.particles = [];
    this.flashLight.intensity = 0;
    this.flashTimer = 0;
  }

  /**
   * Turn a disconnected floating voxel cluster into a live spinning/falling rigid-body chunk!
   */
  public spawnRigidCluster(
    cluster: FloatingCluster,
    voxelSize: number,
    blastCenter?: THREE.Vector3,
    blastStrength = 10
  ): void {
    // Enforce cap for silky mobile 60 FPS
    if (this.debris.length >= this.maxDebris) {
      const oldest = this.debris.shift();
      if (oldest) {
        oldest.group.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh && m.geometry) m.geometry.dispose();
        });
        this.debrisGroup.remove(oldest.group);
      }
    }

    let maxX = 0, maxY = 0, maxZ = 0;
    const map = new Map<string, number>();
    for (const [x, y, z, id] of cluster.voxels) {
      map.set(`${x},${y},${z}`, id);
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }

    const cx = (maxX + 1) * 0.5;
    const cy = (maxY + 1) * 0.5;
    const cz = (maxZ + 1) * 0.5;

    const geos = buildVoxelRegionGeometry(
      0,
      0,
      0,
      maxX + 1,
      maxY + 1,
      maxZ + 1,
      voxelSize,
      (x, y, z) => map.get(`${x},${y},${z}`) ?? 0,
      this.palette,
      undefined,
      cx,
      cy,
      cz
    );

    const group = new THREE.Group();
    if (geos.solid) {
      const m = new THREE.Mesh(geos.solid, this.mats.solid);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    if (geos.metal) {
      const m = new THREE.Mesh(geos.metal, this.mats.metal);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    if (geos.glass) group.add(new THREE.Mesh(geos.glass, this.mats.glass));
    if (geos.emissive) group.add(new THREE.Mesh(geos.emissive, this.mats.emissive));

    const worldPos = new THREE.Vector3(
      (cluster.worldMinX + cx) * voxelSize,
      (cluster.worldMinY + cy) * voxelSize,
      (cluster.worldMinZ + cz) * voxelSize
    );
    group.position.copy(worldPos);
    this.debrisGroup.add(group);

    const vel = new THREE.Vector3(0, 0.5, 0);
    const angVel = new THREE.Vector3(
      (Math.random() - 0.5) * 2.2,
      (Math.random() - 0.5) * 1.8,
      (Math.random() - 0.5) * 2.2
    );
    if (blastCenter) {
      const push = worldPos.clone().sub(blastCenter);
      const dist = Math.max(0.8, push.length());
      push.normalize();
      const impulse = Math.min(11, (blastStrength / (dist * 0.45 + 1)) * (1 / Math.sqrt(cluster.mass * 0.08 + 1)));
      vel.addScaledVector(push, impulse);
      vel.y += impulse * 0.42;
      angVel.multiplyScalar(1 + impulse * 0.14);
    }

    this.debris.push({
      group,
      vel,
      angVel,
      halfExtents: new THREE.Vector3(cx * voxelSize, cy * voxelSize, cz * voxelSize),
      age: 0,
      sleeping: false,
      mass: cluster.mass,
    });
  }

  public spawnVoxelShard(
    pos: THREE.Vector3,
    hex: string,
    vel: THREE.Vector3,
    size = 0.14,
    isEmissive = false
  ): void {
    if (this.particles.length >= this.maxParticles) {
      const old = this.particles.shift();
      if (old) {
        (old.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(old.mesh);
      }
    }
    const mat = isEmissive
      ? new THREE.MeshBasicMaterial({ color: hex, toneMapped: false })
      : new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78, metalness: 0.08 });
    const mesh = new THREE.Mesh(this.cubeGeo, mat);
    mesh.scale.setScalar(size);
    mesh.position.copy(pos);
    mesh.castShadow = !isEmissive && size > 0.12;
    this.fxGroup.add(mesh);

    this.particles.push({
      mesh,
      vel: vel.clone(),
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      ),
      life: 0,
      maxLife: 1.4 + Math.random() * 1.4,
      size,
      isSmoke: false,
    });
  }

  public spawnSmokePuff(pos: THREE.Vector3, colorHex = '#595552', size = 0.36): void {
    if (this.particles.length >= this.maxParticles) {
      const old = this.particles.shift();
      if (old) {
        (old.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(old.mesh);
      }
    }
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.cubeGeo, mat);
    mesh.scale.setScalar(size);
    mesh.position.copy(pos);
    mesh.rotation.set(Math.random(), Math.random(), Math.random());
    this.fxGroup.add(mesh);
    this.particles.push({
      mesh,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 1.8,
        1.6 + Math.random() * 2.2,
        (Math.random() - 0.5) * 1.8
      ),
      angVel: new THREE.Vector3(0.4, 0.7, 0.3),
      life: 0,
      maxLife: 1.2 + Math.random() * 0.9,
      size,
      isSmoke: true,
    });
  }

  public triggerFlash(pos: THREE.Vector3, intensity = 42): void {
    this.flashLight.position.copy(pos);
    this.flashLight.intensity = intensity;
    this.flashTimer = 0.24;
  }

  public update(dt: number, world: VoxelWorld): void {
    const gravity = 20.5;

    // Flash decay
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.flashLight.intensity = Math.max(0, (this.flashTimer / 0.24) * 42);
    }

    // Rigid debris chunks physics
    const _qStep = new THREE.Quaternion();
    const _eStep = new THREE.Euler();
    for (const d of this.debris) {
      if (d.sleeping) continue;
      d.age += dt;
      d.vel.y -= gravity * dt;
      d.group.position.addScaledVector(d.vel, dt);

      _eStep.set(d.angVel.x * dt, d.angVel.y * dt, d.angVel.z * dt);
      _qStep.setFromEuler(_eStep);
      d.group.quaternion.premultiply(_qStep);

      // Compute effective half height accounting for tilt
      const m = Math.max(d.halfExtents.x, d.halfExtents.z) * 0.45 + d.halfExtents.y * 0.7;
      const floorY = world.getSupportY(d.group.position.x, d.group.position.z, d.group.position.y);
      const minY = floorY + m * 0.68;

      if (d.group.position.y <= minY) {
        d.group.position.y = minY;
        if (d.vel.y < -3.2) {
          // Bounce + dust puff!
          d.vel.y = -d.vel.y * 0.28;
          d.vel.x *= 0.68;
          d.vel.z *= 0.68;
          d.angVel.multiplyScalar(0.55);
          this.spawnSmokePuff(
            new THREE.Vector3(d.group.position.x, floorY + 0.15, d.group.position.z),
            '#9c9286',
            0.34
          );
        } else {
          d.vel.y = 0;
          d.vel.x *= Math.max(0, 1 - dt * 5.2);
          d.vel.z *= Math.max(0, 1 - dt * 5.2);
          d.angVel.multiplyScalar(Math.max(0, 1 - dt * 6.0));
          if (d.vel.lengthSq() < 0.06 && d.angVel.lengthSq() < 0.08 && d.age > 0.6) {
            d.sleeping = true;
          }
        }
      }

      // World boundary safety
      if (d.group.position.y < -5) {
        d.sleeping = true;
      }
    }

    // Shard & smoke particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        (p.mesh.material as THREE.Material).dispose();
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      if (p.isSmoke) {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(Math.max(0, 1 - dt * 1.4));
        p.mesh.scale.setScalar(p.size * (1 + t * 2.2));
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - t) * 0.62;
      } else {
        p.vel.y -= gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.angVel.x * dt;
        p.mesh.rotation.y += p.angVel.y * dt;
        p.mesh.rotation.z += p.angVel.z * dt;
        const floorY = world.getSupportY(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y + 0.15);
        if (p.mesh.position.y <= floorY + p.size * 0.5) {
          p.mesh.position.y = floorY + p.size * 0.5;
          p.vel.y = -p.vel.y * 0.35;
          p.vel.x *= 0.65;
          p.vel.z *= 0.65;
          p.angVel.multiplyScalar(0.6);
        }
        if (t > 0.72) {
          p.mesh.scale.setScalar(p.size * (1 - (t - 0.72) / 0.28));
        }
      }
    }
  }

  public dispose(): void {
    this.clear();
    this.cubeGeo.dispose();
  }
}
