import * as THREE from 'three';
import { getItem } from '../items/itemDb';
import { BuildingMaterialTier, BuildingPieceType, DeployableType } from '../types/game';
import { ProceduralTexturePack } from '../world/textures';

import { cloneNormalizedModel } from '../engine/assetLoader';
import { AnimalKind, buildAnimalRig } from './animalRig';
import { buildViewModelRig } from './viewModelRig';

export type { AnimalKind };
export { buildViewModelRig };

export function buildBuildingGeometry(type: BuildingPieceType): THREE.BufferGeometry {
  switch (type) {
    case 'foundation':
      return new THREE.BoxGeometry(3.0, 0.45, 3.0);
    case 'foundation_tri': {
      const s = new THREE.Shape();
      s.moveTo(-1.5, -1.3);
      s.lineTo(1.5, -1.3);
      s.lineTo(0, 1.3);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false });
      g.rotateX(Math.PI / 2);
      g.translate(0, 0.22, 0);
      return g;
    }
    case 'foundation_steps':
      return new THREE.BoxGeometry(3.0, 0.4, 1.6);
    case 'wall':
      return new THREE.BoxGeometry(3.0, 3.0, 0.26);
    case 'wall_half':
      return new THREE.BoxGeometry(3.0, 1.5, 0.26);
    case 'wall_low':
      return new THREE.BoxGeometry(3.0, 0.9, 0.26);
    case 'wall_doorway': {
      const s = new THREE.Shape();
      s.moveTo(-1.5, 0);
      s.lineTo(1.5, 0);
      s.lineTo(1.5, 3);
      s.lineTo(-1.5, 3);
      s.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-0.62, 0);
      hole.lineTo(0.62, 0);
      hole.lineTo(0.62, 2.2);
      hole.lineTo(-0.62, 2.2);
      hole.closePath();
      s.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false });
      g.translate(0, -1.5, -0.13);
      return g;
    }
    case 'wall_window': {
      const s = new THREE.Shape();
      s.moveTo(-1.5, 0);
      s.lineTo(1.5, 0);
      s.lineTo(1.5, 3);
      s.lineTo(-1.5, 3);
      s.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-0.78, 1.0);
      hole.lineTo(0.78, 1.0);
      hole.lineTo(0.78, 2.25);
      hole.lineTo(-0.78, 2.25);
      hole.closePath();
      s.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false });
      g.translate(0, -1.5, -0.13);
      return g;
    }
    case 'wall_frame': {
      const s = new THREE.Shape();
      s.moveTo(-1.5, 0);
      s.lineTo(1.5, 0);
      s.lineTo(1.5, 3);
      s.lineTo(-1.5, 3);
      s.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-1.18, 0);
      hole.lineTo(1.18, 0);
      hole.lineTo(1.18, 2.6);
      hole.lineTo(-1.18, 2.6);
      hole.closePath();
      s.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false });
      g.translate(0, -1.5, -0.13);
      return g;
    }
    case 'floor':
      return new THREE.BoxGeometry(3.0, 0.22, 3.0);
    case 'floor_tri': {
      const s = new THREE.Shape();
      s.moveTo(-1.5, -1.3);
      s.lineTo(1.5, -1.3);
      s.lineTo(0, 1.3);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false });
      g.rotateX(Math.PI / 2);
      g.translate(0, 0.11, 0);
      return g;
    }
    case 'floor_frame': {
      const s = new THREE.Shape();
      s.moveTo(-1.5, -1.5);
      s.lineTo(1.5, -1.5);
      s.lineTo(1.5, 1.5);
      s.lineTo(-1.5, 1.5);
      s.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-1.1, -1.1);
      hole.lineTo(1.1, -1.1);
      hole.lineTo(1.1, 1.1);
      hole.lineTo(-1.1, 1.1);
      hole.closePath();
      s.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false });
      g.rotateX(Math.PI / 2);
      g.translate(0, 0.11, 0);
      return g;
    }
    case 'roof': {
      const g = new THREE.BoxGeometry(3.0, 0.22, 3.9);
      g.rotateX(Math.PI / 4.2);
      return g;
    }
    case 'stairs_l': {
      const g = new THREE.BoxGeometry(2.6, 0.28, 3.8);
      g.rotateX(-Math.PI / 4.6);
      return g;
    }
    default:
      return new THREE.BoxGeometry(3.0, 0.3, 3.0);
  }
}

function loadCc0TileTexture(filename: string, repeatX = 2, repeatY = 2): THREE.Texture | null {
  if (typeof window === 'undefined') return null;
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const tex = new THREE.TextureLoader().load(`${cleanBase}textures/${filename}`);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuildingTierMaterial(
  tier: BuildingMaterialTier,
  tex: ProceduralTexturePack
): THREE.MeshStandardMaterial {
  switch (tier) {
    case 'twig':
      return new THREE.MeshStandardMaterial({ map: tex.twigColor, color: 0xffffff, roughness: 0.96, metalness: 0.0 });
    case 'wood':
      return new THREE.MeshStandardMaterial({
        map: loadCc0TileTexture('wood_planks.jpg', 1.5, 1.5) ?? tex.woodColor,
        bumpMap: tex.woodBump,
        bumpScale: 0.08,
        color: 0xffffff,
        roughness: 0.86,
        metalness: 0.02,
      });
    case 'stone':
      return new THREE.MeshStandardMaterial({
        map: loadCc0TileTexture('stone_masonry.jpg', 1.5, 1.5) ?? tex.stoneColor,
        bumpMap: tex.stoneBump,
        bumpScale: 0.12,
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0.04,
      });
    case 'metal':
      return new THREE.MeshStandardMaterial({
        map: loadCc0TileTexture('metal_rust.jpg', 1.5, 1.5) ?? tex.metalColor,
        bumpMap: tex.metalBump,
        bumpScale: 0.12,
        color: 0xd0d8e0,
        roughness: 0.52,
        metalness: 0.68,
      });
    case 'armored':
      return new THREE.MeshStandardMaterial({
        map: loadCc0TileTexture('metal_rust.jpg', 2, 2) ?? tex.armoredColor,
        color: 0x707b87,
        roughness: 0.36,
        metalness: 0.85,
      });
  }
}

/** Stylized organic 3D rigged models for all 6 animals (pivoted at ground bottom-center) */
export function buildAnimalMesh(kind: AnimalKind): THREE.Group {
  const rig = buildAnimalRig(kind);
  rig.root.userData.rig = rig;
  return rig.root;
}

/** Composite humanoid model for Scientists (bright glowing blue visor!) and AI Survivors */
export function buildHumanoidMesh(isScientist: boolean, shirtColor = 0x5d6e54): THREE.Group {
  const g = new THREE.Group();
  const bodyColor = isScientist ? 0x226296 : shirtColor;
  const pantsColor = isScientist ? 0x194870 : 0x3c4045;
  const skinMat = new THREE.MeshStandardMaterial({ color: isScientist ? 0x1c2126 : 0xc9a082, roughness: 0.65 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.85 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x2c3035, roughness: 0.35, metalness: 0.8 });

  for (const sx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.22), pantsMat);
    leg.position.set(sx, 0.39, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.3), bodyMat);
  torso.position.set(0, 1.12, 0);
  torso.castShadow = true;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), skinMat);
  head.position.set(0, 1.65, 0);
  head.castShadow = true;
  g.add(head);

  if (isScientist) {
    // High-visibility cyan hazmat visor so scientists are unmistakable even in shadow
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.14, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x5be3ff })
    );
    visor.position.set(0, 1.68, 0.17);
    g.add(visor);
    // Air tank on back
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.45, 7), new THREE.MeshStandardMaterial({ color: 0xd9a82b, roughness: 0.45 }));
    tank.position.set(0, 1.16, -0.22);
    g.add(tank);
  }

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), bodyMat);
  armL.position.set(-0.34, 1.12, 0.1);
  armL.rotation.x = -0.65;
  g.add(armL);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), bodyMat);
  armR.position.set(0.34, 1.12, 0.14);
  armR.rotation.x = -0.9;
  g.add(armR);

  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.78), gunMat);
  gun.position.set(0.26, 1.16, 0.48);
  g.add(gun);

  return g;
}

/** Composite 3D model for placed Deployables & detailed textured Loot Crates */
export function buildDeployableMesh(
  type: DeployableType,
  tex: ProceduralTexturePack
): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.42, metalness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: 0.55, metalness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodColor, color: 0xffffff, roughness: 0.85 });

  if (type.includes('door')) {
    const isArm = type.includes('armored');
    const isGar = type.includes('garage');
    const isWood = type.includes('wood');
    const w = type.startsWith('double') ? 2.35 : 1.24;
    const h = type.startsWith('double') ? 2.55 : 2.18;
    const mat = isWood
      ? woodMat
      : isArm
      ? new THREE.MeshStandardMaterial({ map: tex.armoredColor, color: 0xffffff, roughness: 0.35, metalness: 0.85 })
      : new THREE.MeshStandardMaterial({ color: isGar ? 0x4f6475 : 0x6c7a85, roughness: 0.45, metalness: 0.7 });
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), mat);
    leaf.position.set(w / 2, h / 2, 0);
    leaf.castShadow = true;
    g.add(leaf);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.24), darkMat);
    knob.position.set(w - 0.18, 1.05, 0);
    g.add(knob);
    g.children.forEach((c) => (c.position.x -= w / 2));
    return g;
  }

  switch (type) {
    case 'tc': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.75, 0.65), woodMat);
      box.position.y = 0.875;
      box.castShadow = true;
      g.add(box);
      const doorLine = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.65, 0.68), darkMat);
      doorLine.position.y = 0.875;
      g.add(doorLine);
      break;
    }
    case 'box_small': {
      const glb = cloneNormalizedModel('crate_wood', {
        fitSize: [1.0, 0.58, 0.65],
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 0.65), woodMat);
        b.position.y = 0.275;
        b.castShadow = true;
        g.add(b);
      }
      break;
    }
    case 'box_large': {
      const glb = cloneNormalizedModel('crate_loot', {
        fitSize: [1.55, 0.72, 0.85],
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.68, 0.85), woodMat);
        b.position.y = 0.34;
        b.castShadow = true;
        g.add(b);
      }
      break;
    }
    case 'furnace':
    case 'large_furnace': {
      const s = type === 'large_furnace' ? 1.85 : 1.0;
      const glb = cloneNormalizedModel('stove', {
        targetHeight: 1.48 * s,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42 * s, 0.62 * s, 1.45 * s, 9),
          new THREE.MeshStandardMaterial({ map: tex.stoneColor, color: 0xffffff, roughness: 0.92 })
        );
        body.position.y = 0.72 * s;
        body.castShadow = true;
        g.add(body);
      }
      const ember = new THREE.Mesh(
        new THREE.SphereGeometry(0.24 * s, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xff7b29, emissive: 0xff5a12, emissiveIntensity: 1.5 })
      );
      ember.position.set(0, 0.38 * s, 0.32 * s);
      ember.name = 'flame';
      g.add(ember);
      break;
    }
    case 'campfire': {
      const glb = cloneNormalizedModel('fire_pit', {
        targetMaxXZ: 1.15,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const logGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.0, 6);
        for (let i = 0; i < 4; i++) {
          const l = new THREE.Mesh(logGeo, woodMat);
          l.position.y = 0.1;
          l.rotation.z = Math.PI / 2;
          l.rotation.y = (i * Math.PI) / 4;
          g.add(l);
        }
      }
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.65, 6),
        new THREE.MeshStandardMaterial({ color: 0xff8c2b, emissive: 0xff6b12, emissiveIntensity: 1.8 })
      );
      flame.position.y = 0.42;
      flame.name = 'flame';
      g.add(flame);
      break;
    }
    case 'sleeping_bag':
    case 'bed': {
      const isBed = type === 'bed';
      const glb = cloneNormalizedModel(isBed ? 'bed' : 'bedroll', {
        targetMaxXZ: isBed ? 2.15 : 1.95,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(isBed ? 1.25 : 0.95, isBed ? 0.42 : 0.14, isBed ? 2.1 : 1.95),
          new THREE.MeshStandardMaterial({ color: isBed ? 0xb83c2b : 0x5c7a38, roughness: 0.92 })
        );
        pad.position.y = isBed ? 0.3 : 0.07;
        g.add(pad);
        const pillow = new THREE.Mesh(
          new THREE.BoxGeometry(isBed ? 0.95 : 0.75, 0.16, 0.38),
          new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.95 })
        );
        pillow.position.set(0, isBed ? 0.56 : 0.18, -0.68);
        g.add(pillow);
      }
      break;
    }
    case 'workbench_1':
    case 'workbench_2':
    case 'workbench_3':
    case 'research_table':
    case 'repair_bench': {
      const tint =
        type === 'workbench_3' ? 0xd97360 : type === 'workbench_2' ? 0x7ca2c9 : type === 'research_table' ? 0x62b0de : undefined;
      const glbKey =
        type === 'workbench_1'
          ? 'workbench'
          : type === 'workbench_2' || type === 'workbench_3' || type === 'repair_bench'
          ? 'workbench_anvil'
          : 'table';
      const glb = cloneNormalizedModel(glbKey, {
        fitSize: [1.75, 1.05, 0.95],
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
        tintHex: tint,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const topColor =
          type === 'workbench_3' ? 0xb84c35 : type === 'workbench_2' ? 0x4d6b8a : type === 'research_table' ? 0x3b7ca6 : 0x8f6236;
        const top = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.14, 0.9),
          new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.65, metalness: type.includes('workbench_3') ? 0.45 : 0.15 })
        );
        top.position.y = 0.88;
        top.castShadow = true;
        g.add(top);
        for (const lx of [-0.75, 0.75]) {
          for (const lz of [-0.35, 0.35]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), darkMat);
            leg.position.set(lx, 0.425, lz);
            g.add(leg);
          }
        }
      }
      break;
    }
    case 'recycler':
    case 'generator': {
      const glb = cloneNormalizedModel('generator', {
        fitSize: type === 'recycler' ? [1.65, 1.55, 1.2] : [1.4, 1.15, 1.0],
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
        tintHex: type === 'recycler' ? 0xd9c28a : undefined,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 1.15), new THREE.MeshStandardMaterial({ color: 0x705c38, roughness: 0.58, metalness: 0.55 }));
        base.position.y = 0.675;
        base.castShadow = true;
        g.add(base);
        const hopper = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.85), metalMat);
        hopper.position.y = 1.55;
        g.add(hopper);
      }
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0x52c41a }));
      light.position.set(0.45, 1.1, 0.58);
      g.add(light);
      break;
    }
    case 'oil_refinery': {
      const glb = cloneNormalizedModel('storage_tank', {
        targetHeight: 2.3,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
        tintHex: 0xb38a6e,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.9, 10), new THREE.MeshStandardMaterial({ color: 0x594438, roughness: 0.55, metalness: 0.6 }));
        tank.position.y = 0.95;
        tank.castShadow = true;
        g.add(tank);
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.8, 8), darkMat);
        pipe.position.set(0.55, 1.4, 0);
        g.add(pipe);
      }
      break;
    }
    case 'auto_turret':
    case 'shotgun_trap':
    case 'flame_turret': {
      const glb = cloneNormalizedModel('turret', {
        targetHeight: 1.35,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
        tintHex: type === 'flame_turret' ? 0xd98052 : type === 'shotgun_trap' ? 0xa3a38c : undefined,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 0.9, 6), darkMat);
        base.position.y = 0.45;
        g.add(base);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.7), metalMat);
        head.position.y = 1.05;
        g.add(head);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
      eye.position.set(0, 1.02, 0.42);
      g.add(eye);
      break;
    }
    case 'solar_panel': {
      const glb = cloneNormalizedModel('solar_panel', {
        targetMaxXZ: 2.2,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 6), darkMat);
        pole.position.y = 0.6;
        g.add(pole);
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.08, 1.2),
          new THREE.MeshStandardMaterial({ color: 0x1e4f78, roughness: 0.22, metalness: 0.7 })
        );
        panel.position.y = 1.28;
        panel.rotation.x = 0.42;
        g.add(panel);
      }
      break;
    }
    case 'wind_turbine': {
      const glb = cloneNormalizedModel('windmill', {
        targetHeight: 7.4,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, 6.5, 6), metalMat);
        tower.position.y = 3.25;
        g.add(tower);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.32, 0.08), new THREE.MeshStandardMaterial({ color: 0xd9d4c7 }));
        blade.position.set(0, 6.5, 0.24);
        blade.name = 'blades';
        g.add(blade);
      }
      break;
    }
    case 'airdrop_crate':
    case 'locked_crate':
    case 'heli_crate':
    case 'military_crate':
    case 'elite_crate':
    case 'loot_crate':
    case 'food_crate': {
      const w = type === 'airdrop_crate' ? 1.55 : type === 'locked_crate' ? 1.38 : type === 'military_crate' ? 1.18 : 0.96;
      const h = type === 'airdrop_crate' ? 1.18 : type === 'locked_crate' ? 0.92 : type === 'military_crate' ? 0.62 : 0.74;
      const d = type === 'airdrop_crate' ? 1.25 : type === 'locked_crate' ? 0.95 : type === 'military_crate' ? 0.72 : 0.82;
      const glbKey =
        type === 'military_crate' || type === 'elite_crate' || type === 'locked_crate' || type === 'heli_crate'
          ? 'crate_mil'
          : type === 'food_crate'
          ? 'crate_loot'
          : 'crate_wood';
      const tint =
        type === 'military_crate'
          ? 0x708c62
          : type === 'elite_crate' || type === 'locked_crate'
          ? 0xd4a44a
          : type === 'airdrop_crate'
          ? 0x6ea0cf
          : type === 'heli_crate'
          ? 0x636e78
          : type === 'food_crate'
          ? 0xb8cf8a
          : undefined;
      const glb = cloneNormalizedModel(glbKey, {
        fitSize: [w, h, d],
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
        tintHex: tint,
      });
      if (glb) {
        g.add(glb.group);
        // Subtle glowing beacon trim for elite / airdrop / locked crates so they read from afar
        if (type === 'elite_crate' || type === 'locked_crate' || type === 'airdrop_crate') {
          const trim = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.04, 0.07, d + 0.04),
            new THREE.MeshBasicMaterial({ color: type === 'airdrop_crate' ? 0x56b4ff : 0xffc83d })
          );
          trim.position.y = h + 0.03;
          g.add(trim);
        }
      } else {
        const texMap =
          type === 'military_crate' ? tex.crateMilitaryColor :
          type === 'elite_crate' || type === 'locked_crate' ? tex.crateEliteColor :
          type === 'food_crate' ? tex.crateFoodColor :
          tex.crateColor;
        const bodyTint = type === 'airdrop_crate' ? 0x5c8fb8 : type === 'heli_crate' ? 0x454e57 : 0xffffff;
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          new THREE.MeshStandardMaterial({
            map: texMap,
            color: bodyTint,
            roughness: type.includes('military') || type.includes('elite') || type === 'heli_crate' ? 0.52 : 0.8,
            metalness: type.includes('elite') || type === 'heli_crate' || type === 'locked_crate' ? 0.55 : 0.14,
          })
        );
        body.position.y = h / 2;
        body.castShadow = true;
        g.add(body);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.09, d + 0.05), darkMat);
        lid.position.y = h + 0.01;
        g.add(lid);
        for (const sx of [-w * 0.34, w * 0.34]) {
          const latch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, d + 0.06), metalMat);
          latch.position.set(sx, h * 0.78, 0);
          g.add(latch);
        }
      }
      break;
    }
    case 'corpse': {
      const packGlb = cloneNormalizedModel('backpack', {
        targetHeight: 0.65,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (packGlb) {
        g.add(packGlb.group);
        break;
      }
      // Compact low-poly canvas backpack fallback
      const canvasMat = new THREE.MeshStandardMaterial({ color: 0x7c6f52, roughness: 0.9, flatShading: true });
      const flapMat = new THREE.MeshStandardMaterial({ color: 0x62563e, roughness: 0.92, flatShading: true });
      const strapMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1d, roughness: 0.85, flatShading: true });
      const bedrollMat = new THREE.MeshStandardMaterial({ color: 0x5c7a52, roughness: 0.92, flatShading: true });
      const buckleMat = new THREE.MeshStandardMaterial({ color: 0xd4a947, roughness: 0.38, metalness: 0.65, flatShading: true });

      const pack = new THREE.Group();
      pack.rotation.y = 0.28;
      const bodyGeo = new THREE.IcosahedronGeometry(0.28, 1);
      bodyGeo.scale(1.18, 0.72, 0.92);
      const body = new THREE.Mesh(bodyGeo, canvasMat);
      body.position.set(0, 0.19, 0);
      body.castShadow = true;
      pack.add(body);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.34), flapMat);
      flap.position.set(0, 0.32, 0.02);
      flap.rotation.x = 0.16;
      flap.castShadow = true;
      pack.add(flap);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.12), flapMat);
      pocket.position.set(0, 0.15, 0.23);
      pocket.rotation.x = -0.1;
      pack.add(pocket);
      for (const sx of [-0.3, 0.3]) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.22), flapMat);
        sp.position.set(sx, 0.16, 0.02);
        pack.add(sp);
      }
      for (const sx of [-0.12, 0.12]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.03), strapMat);
        strap.position.set(sx, 0.26, 0.195);
        strap.rotation.x = -0.22;
        pack.add(strap);
        const strapTop = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.03, 0.34), strapMat);
        strapTop.position.set(sx, 0.378, 0.02);
        strapTop.rotation.x = 0.16;
        pack.add(strapTop);
        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.045, 0.038), buckleMat);
        buckle.position.set(sx, 0.22, 0.225);
        pack.add(buckle);
      }
      const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.44, 7), bedrollMat);
      bedroll.rotation.z = Math.PI / 2;
      bedroll.position.set(0, 0.4, -0.09);
      bedroll.castShadow = true;
      pack.add(bedroll);
      g.add(pack);
      break;
    }
    case 'high_wall_wood':
    case 'high_wall_stone': {
      if (type === 'high_wall_stone') {
        const sw = cloneNormalizedModel('stone_wall', {
          fitSize: [5.5, 4.2, 0.75],
          alignFloor: true,
          centerXZ: true,
          cloneMaterials: true,
        });
        if (sw) {
          g.add(sw.group);
          break;
        }
      }
      const hw = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 4.2, 0.55),
        type === 'high_wall_stone'
          ? new THREE.MeshStandardMaterial({ map: tex.stoneColor, color: 0xffffff, roughness: 0.9 })
          : woodMat
      );
      hw.position.y = 2.1;
      hw.castShadow = true;
      g.add(hw);
      break;
    }
    case 'battery': {
      const glb = cloneNormalizedModel('battery', {
        targetHeight: 0.88,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.82, 0.55), new THREE.MeshStandardMaterial({ color: 0x3b4852, roughness: 0.5, metalness: 0.6 }));
        b.position.y = 0.41;
        g.add(b);
      }
      break;
    }
    case 'bear_trap': {
      const glb = cloneNormalizedModel('bear_trap', {
        targetMaxXZ: 0.95,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 10), darkMat);
        t.position.y = 0.07;
        g.add(t);
      }
      break;
    }
    case 'spikes': {
      const glb = cloneNormalizedModel('spike_trap', {
        targetMaxXZ: 1.55,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const s = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.4), woodMat);
        s.position.y = 0.2;
        g.add(s);
      }
      break;
    }
    case 'ceiling_light': {
      const glb = cloneNormalizedModel('ceiling_lamp', {
        targetHeight: 0.42,
        alignFloor: true,
        centerXZ: true,
        cloneMaterials: true,
      });
      if (glb) {
        g.add(glb.group);
      } else {
        const lamp = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.38, 0.16, 8),
          new THREE.MeshStandardMaterial({ color: 0xfff0b3, emissive: 0xffcf54, emissiveIntensity: 1.6 })
        );
        lamp.position.y = 0.1;
        g.add(lamp);
      }
      break;
    }
    default: {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.65, 0.75),
        new THREE.MeshStandardMaterial({ color: 0x706c65, roughness: 0.65, metalness: 0.35 })
      );
      box.position.y = 0.325;
      g.add(box);
      break;
    }
  }
  return g;
}

/** Expressive First-person viewmodels delegated to modular viewModelRig.ts */
export function buildViewModel(itemId: string | null, tex?: ProceduralTexturePack): THREE.Group {
  if (!itemId) return new THREE.Group();
  return buildViewModelRig(itemId, tex).root;
}

/** Build Cargo Plane / Patrol Helicopter / Chinook event aircraft */
export function buildAircraftMesh(kind: 'plane' | 'heli' | 'chinook'): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: kind === 'plane' ? 0x6f7568 : kind === 'heli' ? 0x3b4240 : 0x5c6652,
    roughness: 0.5,
    metalness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.4, metalness: 0.8 });

  if (kind === 'plane') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.2, 22), bodyMat);
    g.add(hull);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(28, 0.7, 5.2), bodyMat);
    wing.position.y = 1.6;
    g.add(wing);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 3.2), bodyMat);
    tail.position.set(0, 1.5, -9.8);
    g.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.2, 3.5), bodyMat);
    fin.position.set(0, 3.8, -9.5);
    g.add(fin);
  } else {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, kind === 'chinook' ? 12 : 8.5), bodyMat);
    g.add(hull);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.14, 0.55), darkMat);
    rotor.position.y = 1.9;
    rotor.name = 'rotor';
    g.add(rotor);
    if (kind === 'chinook') {
      const rotor2 = rotor.clone();
      rotor2.position.set(0, 2.1, -4.8);
      rotor2.name = 'rotor2';
      g.add(rotor2);
    } else {
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 6.5), bodyMat);
      boom.position.set(0, 0.4, -7);
      g.add(boom);
    }
  }
  return g;
}

/** Shared crisp low-poly explosive charge mesh for both viewmodel hand & planted wall charges */
export function buildLowPolyExplosiveMesh(
  kind: 'beancan' | 'satchel' | 'c4',
  scale = 1
): { group: THREE.Group; ledMat?: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();

  if (kind === 'c4') {
    const blockA = new THREE.MeshStandardMaterial({ color: 0xb1b484, roughness: 0.88, flatShading: true });
    const blockB = new THREE.MeshStandardMaterial({ color: 0x9aa070, roughness: 0.9, flatShading: true });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x25282e, roughness: 0.72, flatShading: true });
    const timerMat = new THREE.MeshStandardMaterial({ color: 0x2f353d, roughness: 0.46, metalness: 0.45, flatShading: true });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x45d6a4 });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });

    // Two strapped olive-beige explosive blocks (facing +Z away from wall normal)
    const leftBlock = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.21, 0.085), blockA);
    leftBlock.position.set(-0.078, 0, 0.042);
    leftBlock.castShadow = true;
    const rightBlock = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.21, 0.085), blockB);
    rightBlock.position.set(0.078, 0, 0.042);
    rightBlock.castShadow = true;
    group.add(leftBlock, rightBlock);

    // Dark nylon binding straps around both blocks
    for (const sy of [-0.062, 0.062]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.312, 0.026, 0.098), strapMat);
      strap.position.set(0, sy, 0.042);
      group.add(strap);
    }

    // Top digital timer block with glowing cyan LCD strip + blinking red LED
    const timer = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.095, 0.056), timerMat);
    timer.position.set(0, 0.022, 0.098);
    group.add(timer);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.042, 0.012), screenMat);
    screen.position.set(-0.014, 0.032, 0.125);
    group.add(screen);

    // Compact keypad bar
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.01), strapMat);
    pad.position.set(-0.014, -0.008, 0.125);
    group.add(pad);

    // Blinking red LED diode dome
    const led = new THREE.Mesh(new THREE.IcosahedronGeometry(0.016, 1), ledMat);
    led.position.set(0.056, 0.036, 0.128);
    group.add(led);

    // Three vivid curved TubeGeometry jumper wires (red / blue / yellow)
    const wireSpecs: Array<{ color: number; pts: THREE.Vector3[] }> = [
      {
        color: 0xe33b2e,
        pts: [
          new THREE.Vector3(-0.058, 0.07, 0.096),
          new THREE.Vector3(-0.085, 0.125, 0.12),
          new THREE.Vector3(-0.035, 0.135, 0.068),
          new THREE.Vector3(-0.018, 0.098, 0.052),
        ],
      },
      {
        color: 0x2f8ce6,
        pts: [
          new THREE.Vector3(0.004, 0.07, 0.096),
          new THREE.Vector3(0.032, 0.132, 0.125),
          new THREE.Vector3(0.078, 0.12, 0.08),
          new THREE.Vector3(0.064, 0.098, 0.048),
        ],
      },
      {
        color: 0xf0c637,
        pts: [
          new THREE.Vector3(0.046, 0.07, 0.095),
          new THREE.Vector3(0.095, 0.095, 0.118),
          new THREE.Vector3(0.115, 0.04, 0.092),
          new THREE.Vector3(0.092, 0.012, 0.08),
        ],
      },
    ];
    for (const w of wireSpecs) {
      const curve = new THREE.CatmullRomCurve3(w.pts);
      const wire = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 8, 0.008, 5, false),
        new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.62, flatShading: true })
      );
      group.add(wire);
    }

    group.scale.setScalar(scale);
    return { group, ledMat };
  }

  if (kind === 'satchel') {
    const pouchMat = new THREE.MeshStandardMaterial({ color: 0x8f7a53, roughness: 0.9, flatShading: true });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1d, roughness: 0.86, flatShading: true });
    const canMat = new THREE.MeshStandardMaterial({ color: 0x707880, roughness: 0.45, metalness: 0.55, flatShading: true });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xff8c24 });

    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.1), pouchMat);
    pouch.position.z = 0.05;
    pouch.castShadow = true;
    group.add(pouch);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.032, 0.112), strapMat);
    band.position.z = 0.05;
    group.add(band);
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 7), canMat);
    can.position.set(0.04, 0.02, 0.11);
    group.add(can);
    const spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 0), ledMat);
    spark.position.set(0.04, 0.11, 0.11);
    group.add(spark);
    group.scale.setScalar(scale);
    return { group, ledMat };
  }

  // Beancan grenade
  const tinMat = new THREE.MeshStandardMaterial({ color: 0x8b929a, roughness: 0.42, metalness: 0.65, flatShading: true });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xb08a58, roughness: 0.85, flatShading: true });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffa630 });
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.18, 9), tinMat);
  can.position.z = 0.068;
  can.castShadow = true;
  group.add(can);
  const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.073, 0.065, 9), tapeMat);
  tape.position.z = 0.068;
  group.add(tape);
  const wick = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018, 0), ledMat);
  wick.position.set(0, 0.11, 0.068);
  group.add(wick);
  group.scale.setScalar(scale);
  return { group, ledMat };
}
