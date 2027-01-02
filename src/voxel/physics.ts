import * as THREE from 'three';
import { buildVoxelRegionGeometry, SharedVoxelMaterials } from './mesher';
import { VoxelPalette } from './palette';
import { FloatingCluster, VoxelWorld } from './world';

interface HullSample {
  lx: number; // local meters from COM
  ly: number;
  lz: number;
  hex: string;
}

export interface RigidDebrisBody {
  group: THREE.Group;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  halfExtents: THREE.Vector3;
  boundRadius: number;
  hull: HullSample[]; // exposed surface voxels in local meters (for exact per-voxel collisions!)
  invInertia: number;
  age: number;
  sleeping: boolean;
  mass: number;
  voxelSize: number;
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

const _tmpV = new THREE.Vector3();
const _tmpR = new THREE.Vector3();
const _tmpVp = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
const _tmpTorque = new THREE.Vector3();
const _qStep = new THREE.Quaternion();
const _eStep = new THREE.Euler();

export class VoxelPhysicsSystem {
  public readonly debrisGroup = new THREE.Group();
  public readonly fxGroup = new THREE.Group();

  private debris: RigidDebrisBody[] = [];
  private particles: ShardParticle[] = [];
  private flashLight: THREE.PointLight;
  private flashTimer = 0;
  private readonly maxDebris = 28;
  private readonly maxParticles = 150;
  private readonly cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  public onImpact?: (speed: number) => void;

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

  /** Solid collision check for player capsule against fallen debris chunks */
  public isPointInsideDebris(wx: number, wy: number, wz: number, radius = 0.28): boolean {
    const _local = new THREE.Vector3();
    for (const d of this.debris) {
      const dx = wx - d.group.position.x;
      const dy = wy - d.group.position.y;
      const dz = wz - d.group.position.z;
      if (dx * dx + dy * dy + dz * dz > (d.boundRadius + radius) ** 2) continue;
      _local.set(wx, wy, wz);
      d.group.worldToLocal(_local);
      if (
        Math.abs(_local.x) < d.halfExtents.x + radius * 0.5 &&
        Math.abs(_local.y) < d.halfExtents.y + radius * 0.3 &&
        Math.abs(_local.z) < d.halfExtents.z + radius * 0.5
      ) {
        return true;
      }
    }
    return false;
  }

  /** Wake nearby debris when explosions occur nearby */
  public wakeNear(pos: THREE.Vector3, radius: number, pushStrength = 10): void {
    const r2 = radius * radius;
    for (const d of this.debris) {
      const diff = _tmpV.copy(d.group.position).sub(pos);
      const d2 = diff.lengthSq();
      if (d2 < r2 && d2 > 0.0001) {
        d.sleeping = false;
        d.age = 0;
        const dist = Math.sqrt(d2);
        diff.divideScalar(dist);
        const imp = (1 - dist / radius) * pushStrength;
        d.vel.addScaledVector(diff, imp);
        d.vel.y += imp * 0.38;
        d.angVel.x += (Math.random() - 0.5) * imp * 0.6;
        d.angVel.z += (Math.random() - 0.5) * imp * 0.6;
      }
    }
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
   * Turn a disconnected floating voxel cluster into a live per-voxel-colliding rigid-body chunk!
   */
  public spawnRigidCluster(
    cluster: FloatingCluster,
    voxelSize: number,
    blastCenter?: THREE.Vector3,
    blastStrength = 10
  ): void {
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

    // Extract exposed hull voxel centers for exact per-voxel world collision!
    const allHull: HullSample[] = [];
    let maxR2 = 0;
    for (const [x, y, z, id] of cluster.voxels) {
      const exposed =
        !map.has(`${x + 1},${y},${z}`) ||
        !map.has(`${x - 1},${y},${z}`) ||
        !map.has(`${x},${y + 1},${z}`) ||
        !map.has(`${x},${y - 1},${z}`) ||
        !map.has(`${x},${y},${z + 1}`) ||
        !map.has(`${x},${y},${z - 1}`);
      if (!exposed) continue;
      const lx = (x + 0.5 - cx) * voxelSize;
      const ly = (y + 0.5 - cy) * voxelSize;
      const lz = (z + 0.5 - cz) * voxelSize;
      const r2 = lx * lx + ly * ly + lz * lz;
      if (r2 > maxR2) maxR2 = r2;
      const entry = this.palette.get(id);
      allHull.push({ lx, ly, lz, hex: entry?.hex ?? '#998877' });
    }
    // Cap hull points to max 140 while keeping extreme outer corners evenly sampled
    const step = Math.max(1, Math.ceil(allHull.length / 140));
    const hull = step === 1 ? allHull : allHull.filter((_, idx) => idx % step === 0);

    const worldPos = new THREE.Vector3(
      (cluster.worldMinX + cx) * voxelSize,
      (cluster.worldMinY + cy) * voxelSize,
      (cluster.worldMinZ + cz) * voxelSize
    );
    group.position.copy(worldPos);
    this.debrisGroup.add(group);

    const vel = new THREE.Vector3(0, 0.35, 0);
    const angVel = new THREE.Vector3(
      (Math.random() - 0.5) * 1.9,
      (Math.random() - 0.5) * 1.5,
      (Math.random() - 0.5) * 1.9
    );
    if (blastCenter) {
      const push = worldPos.clone().sub(blastCenter);
      const dist = Math.max(0.8, push.length());
      push.normalize();
      const impulse = Math.min(10.5, (blastStrength / (dist * 0.45 + 1)) * (1 / Math.sqrt(cluster.mass * 0.08 + 1)));
      vel.addScaledVector(push, impulse);
      vel.y += impulse * 0.38;
      angVel.multiplyScalar(1 + impulse * 0.12);
    }

    const halfExtents = new THREE.Vector3(cx * voxelSize, cy * voxelSize, cz * voxelSize);
    const inertia = Math.max(0.18, (cluster.mass * (halfExtents.lengthSq())) / 3.0);

    this.debris.push({
      group,
      vel,
      angVel,
      halfExtents,
      boundRadius: Math.sqrt(maxR2) + voxelSize * 0.5,
      hull,
      invInertia: 1 / inertia,
      age: 0,
      sleeping: false,
      mass: cluster.mass,
      voxelSize,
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
    mesh.castShadow = false;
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
      maxLife: 1.2 + Math.random() * 1.2,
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
      opacity: 0.65,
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
        (Math.random() - 0.5) * 1.6,
        1.5 + Math.random() * 2.0,
        (Math.random() - 0.5) * 1.6
      ),
      angVel: new THREE.Vector3(0.4, 0.7, 0.3),
      life: 0,
      maxLife: 1.1 + Math.random() * 0.85,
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
    const s = world.voxelSize;
    const floorTopY = s; // top of y=0 concrete slab

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.flashLight.intensity = Math.max(0, (this.flashTimer / 0.24) * 42);
    }

    // 3 physics substeps -> ZERO floor sinking, rock-solid tipping & resting!
    const subSteps = 3;
    const subDt = dt / subSteps;

    for (let step = 0; step < subSteps; step++) {
      for (const d of this.debris) {
        if (d.sleeping) continue;
        d.age += subDt;

        // Integrate gravity & motion
        d.vel.y -= gravity * subDt;
        d.group.position.addScaledVector(d.vel, subDt);

        _eStep.set(d.angVel.x * subDt, d.angVel.y * subDt, d.angVel.z * subDt);
        _qStep.setFromEuler(_eStep);
        d.group.quaternion.premultiply(_qStep).normalize();

        // Exact PER-VOXEL collision against world floor (y=0 slab top) AND solid world voxels!
        const halfV = d.voxelSize * 0.5;
        let maxFloorPen = 0;
        let avgRx = 0, avgRy = 0, avgRz = 0;
        let contactCount = 0;
        let wallPushX = 0, wallPushZ = 0;
        let wallHits = 0;
        let impactSpeed = 0;
        let impactHex = '#9e8870';
        let impactPosX = d.group.position.x;
        let impactPosY = floorTopY;
        let impactPosZ = d.group.position.z;

        for (let i = 0; i < d.hull.length; i++) {
          const hs = d.hull[i];
          _tmpR.set(hs.lx, hs.ly, hs.lz).applyQuaternion(d.group.quaternion);
          const wx = d.group.position.x + _tmpR.x;
          const wy = d.group.position.y + _tmpR.y;
          const wz = d.group.position.z + _tmpR.z;

          // 1) Floor plane contact (exact voxel bottom wy - halfV vs concrete slab top!)
          const fPen = floorTopY - (wy - halfV);
          if (fPen > 0) {
            if (fPen > maxFloorPen) maxFloorPen = fPen;
            avgRx += _tmpR.x;
            avgRy += _tmpR.y;
            avgRz += _tmpR.z;
            contactCount++;
            impactHex = hs.hex;
            impactPosX = wx;
            impactPosY = floorTopY;
            impactPosZ = wz;
          } else {
            // 2) Check against elevated static world voxels (walls, barriers, crates, roof!)
            const vx = Math.floor(wx / s);
            const vy = Math.floor((wy - halfV * 0.6) / s);
            const vz = Math.floor(wz / s);
            if (vy >= 1 && world.getVoxel(vx, vy, vz) !== 0) {
              // If falling onto top of a crate/barrier/wall
              const topY = (vy + 1) * s;
              const topPen = topY - (wy - halfV);
              if (topPen > 0 && topPen < s * 1.1 && d.vel.y <= 0.5) {
                if (topPen > maxFloorPen) maxFloorPen = topPen;
                avgRx += _tmpR.x;
                avgRy += _tmpR.y;
                avgRz += _tmpR.z;
                contactCount++;
                impactHex = hs.hex;
                impactPosX = wx;
                impactPosY = topY;
                impactPosZ = wz;
              } else {
                // Side wall push-out toward body center
                const dx = d.group.position.x - (vx + 0.5) * s;
                const dz = d.group.position.z - (vz + 0.5) * s;
                if (Math.abs(dx) > Math.abs(dz)) wallPushX += Math.sign(dx) * s * 0.35;
                else wallPushZ += Math.sign(dz) * s * 0.35;
                wallHits++;
              }
            }
          }
        }

        // Apply side wall push & bounce
        if (wallHits > 0) {
          d.group.position.x += Math.max(-s * 0.8, Math.min(s * 0.8, wallPushX / wallHits));
          d.group.position.z += Math.max(-s * 0.8, Math.min(s * 0.8, wallPushZ / wallHits));
          if (Math.abs(wallPushX) > Math.abs(wallPushZ)) d.vel.x *= -0.25;
          else d.vel.z *= -0.25;
          d.angVel.multiplyScalar(0.75);
        }

        // Resolve vertical ground/surface contact with REAL TORQUE (so corners tip flat!)
        if (contactCount > 0) {
          d.group.position.y += maxFloorPen;
          _tmpR.set(avgRx / contactCount, avgRy / contactCount, avgRz / contactCount);
          _tmpVp.copy(d.vel).add(_tmpTorque.crossVectors(d.angVel, _tmpR));
          const vn = _tmpVp.y;

          if (vn < 0) {
            impactSpeed = -vn;
            const restitution = impactSpeed > 2.4 ? 0.22 : 0.0;
            const rCrossN = _tmpNormal.set(-_tmpR.z, 0, _tmpR.x); // r × (0,1,0)
            const denom = 1 + d.mass * d.invInertia * rCrossN.lengthSq() * 0.35;
            const j = (-(1 + restitution) * vn) / denom;

            d.vel.y += j;
            // Torque tips the body flat around the supporting corner!
            d.angVel.x += (-_tmpR.z) * j * d.invInertia * d.mass * 0.55;
            d.angVel.z += (_tmpR.x) * j * d.invInertia * d.mass * 0.55;

            // Strong Coulomb friction so rubble slides & settles crisply
            d.vel.x *= Math.max(0, 1 - subDt * 9.5);
            d.vel.z *= Math.max(0, 1 - subDt * 9.5);
            d.angVel.multiplyScalar(Math.max(0, 1 - subDt * 6.5));
          } else {
            d.vel.x *= Math.max(0, 1 - subDt * 6.0);
            d.vel.z *= Math.max(0, 1 - subDt * 6.0);
            d.angVel.multiplyScalar(Math.max(0, 1 - subDt * 5.0));
          }

          // When 3+ voxels touch the floor cleanly, gently damp remaining wobble & sleep!
          if (contactCount >= 3 && d.vel.lengthSq() < 0.14 && d.angVel.lengthSq() < 0.18 && d.age > 0.45) {
            d.vel.set(0, 0, 0);
            d.angVel.set(0, 0, 0);
            d.sleeping = true;
          }

          // Real impact FX & debris chipping on heavy slams!
          if (step === 0 && impactSpeed > 4.2) {
            this.onImpact?.(impactSpeed);
            this.spawnSmokePuff(new THREE.Vector3(impactPosX, impactPosY + 0.1, impactPosZ), '#9a9084', 0.28);
            const shardCount = impactSpeed > 7.5 ? 4 : 2;
            for (let k = 0; k < shardCount; k++) {
              this.spawnVoxelShard(
                new THREE.Vector3(impactPosX, impactPosY + 0.12, impactPosZ),
                impactHex,
                new THREE.Vector3((Math.random() - 0.5) * 4.5, 1.5 + Math.random() * 2.8, (Math.random() - 0.5) * 4.5),
                0.09
              );
            }
          }
        }

        // World clamp safety
        if (d.group.position.y < floorTopY + halfV * 0.5) {
          d.group.position.y = floorTopY + halfV * 0.5;
          if (d.vel.y < 0) d.vel.y = 0;
        }
      }

      // Solid inter-debris separation so chunks never ghost through each other
      if (step === 0) {
        for (let i = 0; i < this.debris.length; i++) {
          const a = this.debris[i];
          for (let j = i + 1; j < this.debris.length; j++) {
            const b = this.debris[j];
            if (a.sleeping && b.sleeping) continue;
            const diff = _tmpV.copy(b.group.position).sub(a.group.position);
            const minD = (a.boundRadius + b.boundRadius) * 0.58;
            const d2 = diff.lengthSq();
            if (d2 > 0.0001 && d2 < minD * minD) {
              const dist = Math.sqrt(d2);
              const overlap = (minD - dist) * 0.45;
              diff.divideScalar(dist);
              if (!a.sleeping) a.group.position.addScaledVector(diff, -overlap);
              if (!b.sleeping) b.group.position.addScaledVector(diff, overlap);
              // Gentle momentum exchange
              const rel = b.vel.clone().sub(a.vel).dot(diff);
              if (rel < 0) {
                if (!a.sleeping) a.vel.addScaledVector(diff, rel * 0.35);
                if (!b.sleeping) b.vel.addScaledVector(diff, -rel * 0.35);
              }
            }
          }
        }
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
        p.mesh.scale.setScalar(p.size * (1 + t * 2.1));
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - t) * 0.6;
      } else {
        p.vel.y -= gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.angVel.x * dt;
        p.mesh.rotation.y += p.angVel.y * dt;
        p.mesh.rotation.z += p.angVel.z * dt;
        const floorY = world.getSupportY(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y + 0.12);
        if (p.mesh.position.y <= floorY + p.size * 0.5) {
          p.mesh.position.y = floorY + p.size * 0.5;
          p.vel.y = -p.vel.y * 0.32;
          p.vel.x *= 0.62;
          p.vel.z *= 0.62;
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
