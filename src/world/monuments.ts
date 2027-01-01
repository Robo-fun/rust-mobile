import * as THREE from 'three';
import { cloneNormalizedModel } from '../engine/assetLoader';
import { DeployableState, MonumentInfo } from '../types/game';
import { ProceduralTexturePack } from './textures';

export type MonumentWalkable =
  | { kind: 'disc'; x: number; z: number; radius: number; y: number }
  | {
      kind: 'ramp';
      x0: number;
      y0: number;
      z0: number;
      x1: number;
      y1: number;
      z1: number;
      halfWidth: number;
    };

export interface MonumentBuildResult {
  group: THREE.Group;
  colliders: THREE.Box3[];
  walkables: MonumentWalkable[];
  deployables: DeployableState[];
  radiationZones: Array<{ x: number; z: number; radius: number; strength: number }>;
  bunkerDoors: Map<string, { mesh: THREE.Object3D; info: MonumentInfo; opened: boolean }>;
  rotatingBeacons: THREE.Object3D[];
  vendorPositions: Array<{ x: number; y: number; z: number; kind: 'outpost' | 'bandit'; label: string }>;
}

/** Builds 14 detailed recognizable composite 3D Rust Monuments & Safe Zones with loot, recyclers, vendors & puzzles */
export function buildMonuments(
  monuments: MonumentInfo[],
  tex: ProceduralTexturePack
): MonumentBuildResult {
  const group = new THREE.Group();
  const colliders: THREE.Box3[] = [];
  const walkables: MonumentWalkable[] = [];
  const deployables: DeployableState[] = [];
  const radiationZones: Array<{ x: number; z: number; radius: number; strength: number }> = [];
  const bunkerDoors = new Map<string, { mesh: THREE.Object3D; info: MonumentInfo; opened: boolean }>();
  const rotatingBeacons: THREE.Object3D[] = [];
  const vendorPositions: Array<{ x: number; y: number; z: number; kind: 'outpost' | 'bandit'; label: string }> = [];

  const loadMonTex = (fname: string, rx = 3, ry = 3): THREE.Texture | null => {
    if (typeof window === 'undefined') return null;
    const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
    const cleanBase = base.endsWith('/') ? base : `${base}/`;
    const t = new THREE.TextureLoader().load(`${cleanBase}textures/${fname}`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const concreteMat = new THREE.MeshStandardMaterial({
    map: loadMonTex('concrete_pad.jpg', 3, 3) ?? tex.concreteColor,
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.04,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: loadMonTex('asphalt_road.jpg', 4, 4) ?? tex.asphaltColor,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.02,
  });
  const rustSteelMat = new THREE.MeshStandardMaterial({
    map: loadMonTex('metal_rust.jpg', 2, 2),
    color: 0x9c6e58,
    roughness: 0.68,
    metalness: 0.52,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x353b40,
    roughness: 0.48,
    metalness: 0.72,
  });
  const fenceMat = new THREE.MeshStandardMaterial({
    color: 0x4b5054,
    roughness: 0.6,
    metalness: 0.65,
    wireframe: true,
  });
  const stripeRedMat = new THREE.MeshStandardMaterial({ color: 0xa83226, roughness: 0.56, metalness: 0.14 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xdfd5c0, roughness: 0.78 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xc99c2c, roughness: 0.55, metalness: 0.18 });
  const containerBlue = new THREE.MeshStandardMaterial({ map: tex.metalColor, color: 0x2d6285, roughness: 0.62, metalness: 0.48 });
  const containerRed = new THREE.MeshStandardMaterial({ map: tex.metalColor, color: 0x9c3a2b, roughness: 0.62, metalness: 0.48 });
  const containerGreen = new THREE.MeshStandardMaterial({ map: tex.metalColor, color: 0x3d6641, roughness: 0.62, metalness: 0.48 });
  const containerOrange = new THREE.MeshStandardMaterial({ map: tex.metalColor, color: 0xc26e28, roughness: 0.62, metalness: 0.48 });
  const greenDoorMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.42, metalness: 0.48 });
  const redDoorMat = new THREE.MeshStandardMaterial({ color: 0x962b24, roughness: 0.42, metalness: 0.48 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x8bb0c2, transparent: true, opacity: 0.35, roughness: 0.12, metalness: 0.4 });
  const glowBeaconMat = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffc857, emissiveIntensity: 2.2, roughness: 0.2 });

  // Clean flat-shaded low-poly materials exclusively for The Dome & Oxum's Gas Station
  const lpConcrete = new THREE.MeshStandardMaterial({ color: 0xa2a8ae, roughness: 0.92, metalness: 0.02, flatShading: true });
  const lpConcreteDark = new THREE.MeshStandardMaterial({ color: 0x737b82, roughness: 0.94, metalness: 0.03, flatShading: true });
  const lpAsphalt = new THREE.MeshStandardMaterial({ color: 0x3d4248, roughness: 0.95, metalness: 0.02, flatShading: true });
  const lpSteel = new THREE.MeshStandardMaterial({ color: 0x454e58, roughness: 0.56, metalness: 0.52, flatShading: true });
  const lpSteelDark = new THREE.MeshStandardMaterial({ color: 0x2d333b, roughness: 0.48, metalness: 0.62, flatShading: true });
  const lpRustA = new THREE.MeshStandardMaterial({ color: 0xa85538, roughness: 0.74, metalness: 0.34, flatShading: true });
  const lpRustB = new THREE.MeshStandardMaterial({ color: 0x89432d, roughness: 0.78, metalness: 0.36, flatShading: true });
  const lpYellow = new THREE.MeshStandardMaterial({ color: 0xe3b432, roughness: 0.58, metalness: 0.14, flatShading: true });
  const lpRed = new THREE.MeshStandardMaterial({ color: 0xc93b2d, roughness: 0.56, metalness: 0.12, flatShading: true });
  const lpBlue = new THREE.MeshStandardMaterial({ color: 0x2c6db0, roughness: 0.56, metalness: 0.12, flatShading: true });
  const lpWhite = new THREE.MeshStandardMaterial({ color: 0xebe6db, roughness: 0.76, metalness: 0.02, flatShading: true });
  const lpCream = new THREE.MeshStandardMaterial({ color: 0xe1d7c3, roughness: 0.84, metalness: 0.02, flatShading: true });
  const lpGlass = new THREE.MeshStandardMaterial({ color: 0x86b8d4, transparent: true, opacity: 0.42, roughness: 0.14, metalness: 0.35, flatShading: true });
  const lpScreen = new THREE.MeshBasicMaterial({ color: 0x3ed4a0 });
  const lpRedGlow = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
  const lpWarmLight = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });

  const addStrut = (
    parent: THREE.Group,
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    mat: THREE.Material,
    sides = 6
  ) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.05) return null;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, sides), mat);
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const addBox = (
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    lx: number,
    ly: number,
    lz: number,
    mat: THREE.Material,
    solid = true,
    rotY = 0
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(lx, ly + h / 2, lz);
    mesh.rotation.y = rotY;
    mesh.castShadow = solid;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (solid) {
      mesh.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(mesh);
      colliders.push(box);
    }
    return mesh;
  };

  const makeCrate = (
    id: string,
    type: 'loot_crate' | 'military_crate' | 'elite_crate' | 'food_crate',
    x: number,
    y: number,
    z: number
  ) => {
    const inv: DeployableState['inventory'] = new Array(6).fill(null);
    if (type === 'food_crate') {
      inv[0] = { itemId: 'can_tuna', count: 2 };
      inv[1] = { itemId: 'water_bottle', count: 2 };
      inv[2] = { itemId: 'mushroom', count: 3 };
    } else if (type === 'loot_crate') {
      inv[0] = { itemId: 'scrap', count: 14 };
      inv[1] = { itemId: 'pipe', count: 2 };
      inv[2] = { itemId: 'gear', count: 2 };
      inv[3] = { itemId: 'sewing_kit', count: 1 };
    } else if (type === 'military_crate') {
      inv[0] = { itemId: 'scrap', count: 30 };
      inv[1] = { itemId: 'smg_body', count: 1 };
      inv[2] = { itemId: 'spring', count: 2 };
      inv[3] = { itemId: 'syringe', count: 1 };
      inv[4] = { itemId: 'ammo_pistol', count: 18 };
      inv[5] = { itemId: 'card_green', count: 1, durability: 4, maxDurability: 4 };
    } else {
      inv[0] = { itemId: 'scrap', count: 65 };
      inv[1] = { itemId: 'rifle_body', count: 1 };
      inv[2] = { itemId: 'tech_trash', count: 3 };
      inv[3] = { itemId: 'ammo_556', count: 24 };
      inv[4] = { itemId: 'c4', count: 1 };
      inv[5] = { itemId: 'card_blue', count: 1, durability: 4, maxDurability: 4 };
    }
    deployables.push({
      id,
      type,
      x,
      y,
      z,
      rotY: Math.random() * Math.PI * 2,
      hp: 100,
      maxHp: 100,
      ownerId: 'world',
      placedAt: 0,
      lastDamagedAt: 0,
      inventory: inv,
    });
  };

  for (const m of monuments) {
    const mg = new THREE.Group();
    mg.position.set(m.x, m.y, m.z);
    group.add(mg);
    mg.updateMatrixWorld(true);

    if (m.radiation > 0) {
      radiationZones.push({ x: m.x, z: m.z, radius: m.radius * 0.72, strength: m.radiation });
    }

    if (m.hasRecycler && m.recyclerPos) {
      deployables.push({
        id: `rec_${m.id}`,
        type: 'recycler',
        x: m.recyclerPos.x,
        y: m.recyclerPos.y,
        z: m.recyclerPos.z,
        rotY: 0,
        hp: 9999,
        maxHp: 9999,
        ownerId: 'world',
        placedAt: 0,
        lastDamagedAt: 0,
        active: false,
        progress: 0,
        inventory: new Array(12).fill(null),
      });
    }

    if (m.type === 'gas_station') {
      // -------------------------------------------------------------------
      // OXUM'S GAS STATION — Clean low-poly canopy, pumps, shop & recycler
      // -------------------------------------------------------------------
      // Crisp asphalt pad + concrete border curb + painted parking lines
      addBox(mg, 32, 0.24, 30, 0, -0.12, 0, lpAsphalt, false);
      addBox(mg, 32.5, 0.12, 0.45, 0, 0.02, 14.9, lpConcreteDark, false);
      addBox(mg, 32.5, 0.12, 0.45, 0, 0.02, -14.9, lpConcreteDark, false);
      addBox(mg, 0.45, 0.12, 30, -16.1, 0.02, 0, lpConcreteDark, false);
      addBox(mg, 0.45, 0.12, 30, 16.1, 0.02, 0, lpConcreteDark, false);
      // Yellow painted lane markings & parking stalls
      for (const lx of [-10, -5, 0, 5]) {
        addBox(mg, 2.2, 0.03, 0.24, lx, 0.12, 8.8, lpYellow, false);
      }
      for (const sx of [-11.5, -7.8, -4.1]) {
        addBox(mg, 0.2, 0.03, 3.6, sx, 0.12, -2.6, lpWhite, false);
      }

      // Elevated concrete service apron beneath canopy (clear bay around recycler at +7, +2!)
      addBox(mg, 21.5, 0.16, 11.8, -0.2, 0.06, 1.5, lpConcrete, false);

      // Tall Oxum's roadside sign pylon
      addBox(mg, 0.65, 8.6, 0.65, -13.2, 0, 10.6, lpSteelDark, true);
      addBox(mg, 1.25, 0.65, 1.25, -13.2, 0, 10.6, lpConcreteDark, false);
      const signFrame = addBox(mg, 4.4, 3.6, 0.48, -13.2, 6.2, 10.6, lpSteelDark, false, 0.24);
      const signFace = new THREE.Mesh(
        new THREE.BoxGeometry(3.9, 3.1, 0.56),
        new THREE.MeshStandardMaterial({ map: tex.oxumSignTex, roughness: 0.58 })
      );
      signFace.position.set(0, 0, 0);
      signFrame.add(signFace);

      // 4 sturdy canopy pillars spaced wide so recycler at (+7, +2) has full clearance
      for (const px of [-8.8, 8.8]) {
        for (const pz of [-2.8, 5.8]) {
          addBox(mg, 0.68, 5.4, 0.68, px, 0.1, pz, lpSteel, true);
          addBox(mg, 1.05, 1.15, 1.05, px, 0.1, pz, lpYellow, false);
          addBox(mg, 1.12, 0.18, 1.12, px, 1.2, pz, lpSteelDark, false);
        }
      }
      // Elongated low-poly canopy with signature Red / White / Blue fascia stripes!
      addBox(mg, 20.6, 0.34, 11.8, 0, 5.25, 1.5, lpBlue, false);
      addBox(mg, 20.8, 0.38, 12.0, 0, 5.59, 1.5, lpWhite, false);
      addBox(mg, 21.0, 0.44, 12.2, 0, 5.97, 1.5, lpRed, false);
      addBox(mg, 20.5, 0.22, 11.7, 0, 6.41, 1.5, lpSteelDark, false);
      // Recessed warm LED ceiling strips under canopy
      for (const lx of [-5.2, 0, 5.2]) {
        const lampFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.72), lpSteelDark);
        lampFrame.position.set(lx, 5.2, 1.5);
        mg.add(lampFrame);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.46), lpWarmLight);
        lamp.position.set(lx, 5.14, 1.5);
        mg.add(lamp);
      }

      // 2 Detailed low-poly Fuel Pumps on beveled concrete islands with displays & curved hoses
      for (const fx of [-3.6, 1.6]) {
        addBox(mg, 2.5, 0.22, 1.45, fx, 0.14, 1.5, lpConcreteDark, false);
        addBox(mg, 2.6, 0.08, 1.55, fx, 0.32, 1.5, lpYellow, false);
        // Pump body: red lower skirt, white center, red cap
        addBox(mg, 1.02, 0.92, 0.68, fx, 0.36, 1.5, lpRed, true);
        addBox(mg, 1.0, 0.88, 0.66, fx, 1.28, 1.5, lpWhite, false);
        addBox(mg, 1.12, 0.22, 0.78, fx, 2.16, 1.5, lpRed, false);
        addBox(mg, 0.96, 0.18, 0.64, fx, 2.38, 1.5, lpBlue, false);
        // Dark screen bezel + glowing digital liter/price display on BOTH front & back!
        for (const sz of [-0.34, 0.34]) {
          const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.48, 0.06), lpSteelDark);
          bezel.position.set(fx, 1.72, 1.5 + sz);
          mg.add(bezel);
          const screen = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.075), lpScreen);
          screen.position.set(fx, 1.78, 1.5 + sz);
          mg.add(screen);
          const btnBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.075), lpYellow);
          btnBar.position.set(fx, 1.56, 1.5 + sz);
          mg.add(btnBar);
        }
        // Nozzle holster + curved rubber fuel hose (TubeGeometry) + nozzle grip
        const holster = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.2), lpSteelDark);
        holster.position.set(fx + 0.56, 1.38, 1.5);
        mg.add(holster);
        const hoseCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(fx + 0.54, 1.92, 1.5),
          new THREE.Vector3(fx + 0.82, 1.62, 1.56),
          new THREE.Vector3(fx + 0.76, 0.96, 1.52),
          new THREE.Vector3(fx + 0.58, 1.24, 1.5),
        ]);
        const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.048, 6, false), lpSteelDark);
        hose.castShadow = true;
        mg.add(hose);
        const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.09), lpSteel);
        nozzle.position.set(fx + 0.62, 1.36, 1.5);
        nozzle.rotation.z = -0.35;
        mg.add(nozzle);
      }

      // Rusted car wreck parked on side apron (GLB with procedural fallback)
      const carGlb = cloneNormalizedModel('broken_car', {
        targetMaxXZ: 4.6,
        alignFloor: true,
        centerXZ: true,
        castShadow: true,
        receiveShadow: true,
        cloneMaterials: true,
      });
      if (carGlb) {
        carGlb.group.position.set(11.6, 0.12, 8.2);
        carGlb.group.rotation.y = -0.58;
        mg.add(carGlb.group);
        carGlb.group.updateMatrixWorld(true);
        colliders.push(new THREE.Box3().setFromObject(carGlb.group));
      } else {
        const wreck = new THREE.Group();
        wreck.position.set(11.6, 0.12, 8.2);
        wreck.rotation.y = -0.58;
        const carBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.76, 4.3), lpRustA);
        carBody.position.y = 0.62;
        carBody.castShadow = true;
        wreck.add(carBody);
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.66, 2.0), lpRustB);
        cabin.position.set(0, 1.32, -0.25);
        cabin.castShadow = true;
        wreck.add(cabin);
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.44, 0.08), lpGlass);
        windshield.position.set(0, 1.28, 0.76);
        windshield.rotation.x = -0.26;
        wreck.add(windshield);
        for (const wx of [-1.02, 1.02]) {
          for (const wz of [-1.28, 1.28]) {
            const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 7).rotateZ(Math.PI / 2), lpSteelDark);
            wh.position.set(wx, 0.4, wz);
            wreck.add(wh);
          }
        }
        mg.add(wreck);
      }

      // Convenience Store building behind canopy (clean low-poly stucco + trim + framed windows!)
      addBox(mg, 16.4, 0.26, 8.8, 0, 0, -9.4, lpConcrete, false);
      addBox(mg, 16.4, 4.6, 0.52, 0, 0.1, -13.55, lpCream, true);
      addBox(mg, 0.52, 4.6, 8.8, -7.94, 0.1, -9.4, lpCream, true);
      addBox(mg, 0.52, 4.6, 8.8, 7.94, 0.1, -9.4, lpCream, true);

      // Front wall: left framed glass window + wide central open doorway + right garage wing
      addBox(mg, 5.2, 1.05, 0.48, -5.2, 0.1, -5.24, lpCream, true);
      addBox(mg, 5.2, 1.05, 0.48, -5.2, 3.65, -5.24, lpCream, false);
      // Dark window frame & mullions around translucent glass pane
      addBox(mg, 4.8, 0.16, 0.56, -5.2, 1.12, -5.24, lpSteelDark, false);
      addBox(mg, 4.8, 0.16, 0.56, -5.2, 3.52, -5.24, lpSteelDark, false);
      for (const mx of [-7.55, -5.2, -2.85]) {
        addBox(mg, 0.16, 2.52, 0.56, mx, 1.12, -5.24, lpSteelDark, false);
      }
      addBox(mg, 4.7, 2.38, 0.1, -5.2, 1.24, -5.24, lpGlass, false);

      // Doorway header & side frame posts (open walkable main entrance x = -2.6..-0.6!)
      addBox(mg, 2.4, 1.35, 0.52, -1.6, 3.35, -5.24, lpCream, false);
      addBox(mg, 0.18, 3.35, 0.56, -2.65, 0.1, -5.24, lpSteelDark, false);
      addBox(mg, 0.18, 3.35, 0.56, -0.55, 0.1, -5.24, lpSteelDark, false);

      // Right front wall with green keycard door opening
      addBox(mg, 4.6, 4.6, 0.52, 5.7, 0.1, -5.24, lpCream, true);
      addBox(mg, 3.6, 1.55, 0.52, 1.5, 3.15, -5.24, lpCream, false);
      addBox(mg, 0.22, 3.15, 0.56, 3.35, 0.1, -5.24, lpSteelDark, false);

      // Roof overhang + Red/Blue store fascia stripe
      addBox(mg, 17.2, 0.28, 9.5, 0, 4.68, -9.4, lpBlue, false);
      addBox(mg, 17.4, 0.34, 9.7, 0, 4.96, -9.4, lpRed, false);
      addBox(mg, 17.0, 0.22, 9.3, 0, 5.3, -9.4, lpSteelDark, false);

      // Storefront interior: checkout counter + cash register + stocked supply shelves + ceiling light
      addBox(mg, 3.8, 1.02, 0.92, -4.4, 0.25, -8.4, lpWhite, true);
      addBox(mg, 3.9, 0.12, 1.02, -4.4, 1.24, -8.4, lpRed, false);
      addBox(mg, 0.58, 0.42, 0.48, -5.4, 1.36, -8.4, lpSteelDark, false); // cash register
      const regScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), lpScreen);
      regScreen.position.set(-5.4, 1.66, -8.24);
      mg.add(regScreen);

      // Tall low-poly retail shelf unit stocked with bright colored goods boxes
      addBox(mg, 0.92, 2.5, 4.8, 4.5, 0.25, -9.8, lpSteel, true);
      const goodsMats = [lpRed, lpBlue, lpYellow, lpWhite];
      for (let row = 0; row < 3; row++) {
        for (let k = 0; k < 4; k++) {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(0.62, 0.42, 0.72),
            goodsMats[(row + k) % goodsMats.length]
          );
          box.position.set(4.5, 0.8 + row * 0.72, -11.4 + k * 1.05);
          mg.add(box);
        }
      }
      const shopLamp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.55), lpWarmLight);
      shopLamp.position.set(-1.8, 4.52, -9.2);
      mg.add(shopLamp);

      // Tidy steel side perimeter fence posts + rails (no messy wireframe box!)
      for (const sx of [-15.2, 15.2]) {
        for (const sz of [-11, -6, -1, 4]) {
          addBox(mg, 0.22, 2.35, 0.22, sx, 0, sz, lpSteelDark, true);
        }
        addBox(mg, 0.12, 0.12, 15.4, sx, 2.15, -3.5, lpSteel, false);
        addBox(mg, 0.12, 0.12, 15.4, sx, 1.25, -3.5, lpSteel, false);
        addBox(mg, 0.12, 0.12, 15.4, sx, 0.45, -3.5, lpSteel, false);
      }

      // Dedicated small yellow-striped concrete bay right under the Recycler (m.x+7, m.z+2)
      addBox(mg, 3.0, 0.06, 2.8, 7.0, 0.22, 2.0, lpYellow, false);

      // Green keycard door into storage room
      const dMesh = addBox(mg, 1.65, 3.0, 0.24, 1.35, 0.12, -5.24, greenDoorMat, true);
      bunkerDoors.set(m.id, { mesh: dMesh, info: m, opened: false });

      // Crates
      makeCrate(`${m.id}_c1`, 'loot_crate', m.x - 4.4, m.y + 0.28, m.z - 11.2);
      makeCrate(`${m.id}_c2`, 'food_crate', m.x + 1.8, m.y + 0.28, m.z - 11.0);
      makeCrate(`${m.id}_c3`, 'military_crate', m.x + 6.1, m.y + 0.28, m.z - 8.2);
    } else if (m.type === 'supermarket') {
      addBox(mg, 30, 0.22, 24, 0, -0.1, 0, asphaltMat, false);
      // Store walls with wide front entrance & side loading bay
      addBox(mg, 20, 5.2, 0.55, 0, 0, -8.2, concreteMat, true);
      addBox(mg, 0.55, 5.2, 13.6, -9.8, 0, -1.6, concreteMat, true);
      addBox(mg, 0.55, 5.2, 13.6, 9.8, 0, -1.6, concreteMat, true);
      addBox(mg, 6.8, 5.2, 0.55, -6.5, 0, 5.2, concreteMat, true);
      addBox(mg, 6.8, 5.2, 0.55, 6.5, 0, 5.2, concreteMat, true);
      addBox(mg, 6.4, 1.8, 0.55, 0, 3.4, 5.2, concreteMat, false);
      addBox(mg, 20.8, 0.65, 14.4, 0, 5.2, -1.6, darkMetalMat, false);
      // Sign fascia with custom canvas sign
      const mSign = new THREE.Mesh(
        new THREE.BoxGeometry(10.5, 2.2, 0.38),
        new THREE.MeshStandardMaterial({ map: tex.marketSignTex, roughness: 0.58 })
      );
      mSign.position.set(0, 6.3, 5.5);
      mg.add(mSign);
      // Interior aisles & checkout
      for (const ax of [-4.6, 0, 4.6]) {
        addBox(mg, 0.95, 2.5, 6.2, ax, 0.2, -2.5, rustSteelMat, true);
      }
      addBox(mg, 3.4, 1.0, 0.9, -4.5, 0.2, 2.4, creamMat, true);
      // Back dumpsters
      addBox(mg, 2.4, 1.4, 1.5, -12.5, 0, -5, containerGreen, true);
      addBox(mg, 2.4, 1.4, 1.5, -12.5, 0, -2.5, containerBlue, true);
      // Green door
      const dMesh = addBox(mg, 1.6, 2.8, 0.26, 7.2, 0, -7.8, greenDoorMat, true);
      bunkerDoors.set(m.id, { mesh: dMesh, info: m, opened: false });

      makeCrate(`${m.id}_c1`, 'food_crate', m.x - 2.3, m.y + 0.2, m.z - 5.2);
      makeCrate(`${m.id}_c2`, 'food_crate', m.x + 2.3, m.y + 0.2, m.z - 5.2);
      makeCrate(`${m.id}_c3`, 'loot_crate', m.x + 7.2, m.y + 0.2, m.z - 4.8);
      makeCrate(`${m.id}_c4`, 'military_crate', m.x - 7.2, m.y + 0.2, m.z - 4.8);
    } else if (m.type === 'lighthouse') {
      // Rocky coastal foundation + striped tower + spiral walkway + rotating light beacon
      const base = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 7.2, 4.5, 14), concreteMat);
      base.position.y = 2.25;
      base.castShadow = true;
      base.receiveShadow = true;
      mg.add(base);
      const mid1 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.4, 7.5, 14), creamMat);
      mid1.position.y = 8.2;
      mid1.castShadow = true;
      mg.add(mid1);
      const band1 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 5.2, 14), stripeRedMat);
      band1.position.y = 14.5;
      mg.add(band1);
      const mid2 = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.8, 5.2, 14), creamMat);
      mid2.position.y = 19.7;
      mg.add(mid2);
      // Gallery deck + railing
      const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.0, 0.55, 14), darkMetalMat);
      gallery.position.y = 22.5;
      mg.add(gallery);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.6, 12), glowBeaconMat);
      lantern.position.y = 24.5;
      mg.add(lantern);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.4, 12), stripeRedMat);
      cap.position.y = 28.0;
      mg.add(cap);

      // Rotating light beam pivot!
      const beaconPivot = new THREE.Group();
      beaconPivot.position.y = 24.5;
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffeaa8,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beamGeo = new THREE.ConeGeometry(6.5, 42, 10, 1, true);
      beamGeo.rotateZ(Math.PI / 2);
      beamGeo.translate(21, 0, 0);
      const beam1 = new THREE.Mesh(beamGeo, beamMat);
      const beam2 = new THREE.Mesh(beamGeo, beamMat);
      beam2.rotation.y = Math.PI;
      beaconPivot.add(beam1, beam2);
      mg.add(beaconPivot);
      rotatingBeacons.push(beaconPivot);

      // Spiral walkway + rail posts
      for (let i = 0; i < 8; i++) {
        const ang = i * 0.65;
        addBox(mg, 2.4, 0.3, 3.2, Math.cos(ang) * 7.8, i * 1.15, Math.sin(ang) * 7.8, rustSteelMat, false, -ang);
      }
      // Keeper hut
      addBox(mg, 7.6, 3.6, 6.2, 11.2, 0, 2.2, concreteMat, true);
      addBox(mg, 8.2, 0.45, 6.8, 11.2, 3.6, 2.2, stripeRedMat, false);

      colliders.push(
        new THREE.Box3(
          new THREE.Vector3(m.x - 4.8, m.y, m.z - 4.8),
          new THREE.Vector3(m.x + 4.8, m.y + 27, m.z + 4.8)
        )
      );
      makeCrate(`${m.id}_c1`, 'loot_crate', m.x + 9.4, m.y + 0.25, m.z + 6.5);
      makeCrate(`${m.id}_c2`, 'military_crate', m.x + 12.6, m.y + 0.25, m.z + 6.5);
    } else if (m.type === 'dome') {
      // -------------------------------------------------------------------
      // THE DOME (СФЕРА) — Clean low-poly geodesic sphere monument!
      // 6 braced piers, open arch entrance, true geodesic shell + truss struts,
      // and continuous connected spiral steel ramps with guardrails up to roof.
      // -------------------------------------------------------------------
      const domeY = 19.6;
      const shellR = 12.6;
      const roofY = 31.65;
      const roofR = 8.8;
      const apronY = 0.25;

      // Octagonal concrete apron slab + yellow safety edge ring
      const apron = new THREE.Mesh(new THREE.CylinderGeometry(21.8, 22.8, 0.5, 12), lpConcrete);
      apron.position.y = apronY - 0.25;
      apron.receiveShadow = true;
      mg.add(apron);
      const apronRim = new THREE.Mesh(new THREE.TorusGeometry(21.6, 0.22, 5, 12).rotateX(Math.PI / 2), lpYellow);
      apronRim.position.y = apronY + 0.02;
      mg.add(apronRim);
      walkables.push({ kind: 'disc', x: m.x, z: m.z, radius: 22.0, y: m.y + apronY });

      // 6 solid concrete pier plinths + angled steel support legs + X-bracing
      const legBasePts: THREE.Vector3[] = [];
      const legTopPts: THREE.Vector3[] = [];
      const legRBase = 14.8;
      const legRTop = 11.4;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const bx = Math.cos(a) * legRBase;
        const bz = Math.sin(a) * legRBase;
        const tx = Math.cos(a) * legRTop;
        const tz = Math.sin(a) * legRTop;

        // Tapered concrete pedestal plinth (solid collider!)
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.35, 3.0, 6), lpConcreteDark);
        plinth.position.set(bx, 1.5, bz);
        plinth.rotation.y = a;
        plinth.castShadow = true;
        plinth.receiveShadow = true;
        mg.add(plinth);
        plinth.updateMatrixWorld(true);
        colliders.push(new THREE.Box3().setFromObject(plinth));

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.85, 0.35, 6), lpYellow);
        cap.position.set(bx, 3.05, bz);
        cap.rotation.y = a;
        mg.add(cap);

        const pBase = new THREE.Vector3(bx, 2.9, bz);
        const pTop = new THREE.Vector3(tx, 13.8, tz);
        legBasePts.push(pBase);
        legTopPts.push(pTop);

        // Heavy angled structural steel leg column
        addStrut(mg, pBase, pTop, 0.88, lpSteel, 6);
        // Gusset collar at dome equator junction
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.05, 1.4, 6), lpSteelDark);
        collar.position.copy(pTop);
        mg.add(collar);
      }

      // Cross-bracing X-struts between adjacent piers (leave span 1 facing +Z WIDE OPEN as entry arch!)
      for (let i = 0; i < 6; i++) {
        const next = (i + 1) % 6;
        const midZ = (legBasePts[i].z + legBasePts[next].z) * 0.5;
        if (midZ > 10.5) {
          // Framed wide south entry arch with yellow hazard header beam
          addStrut(mg, legTopPts[i], legTopPts[next], 0.52, lpYellow, 6);
          continue;
        }
        addStrut(mg, legBasePts[i].clone().add(new THREE.Vector3(0, 1.2, 0)), legTopPts[next], 0.28, lpSteelDark, 5);
        addStrut(mg, legBasePts[next].clone().add(new THREE.Vector3(0, 1.2, 0)), legTopPts[i], 0.28, lpSteelDark, 5);
        addStrut(mg, legTopPts[i], legTopPts[next], 0.42, lpSteel, 6);
      }

      // Equator & top structural tension rings hugging the geodesic shell
      const eqRing = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.48, 6, 18).rotateX(Math.PI / 2), lpSteelDark);
      eqRing.position.y = 13.8;
      mg.add(eqRing);
      const midRing = new THREE.Mesh(new THREE.TorusGeometry(12.85, 0.34, 6, 18).rotateX(Math.PI / 2), lpSteel);
      midRing.position.y = domeY;
      mg.add(midRing);

      // True faceted hollow Geodesic Rust-Steel Dome Shell (per-triangle weathered oxide colors + open entry & top!)
      const rawGeo = new THREE.IcosahedronGeometry(shellR, 1);
      const nonIdx = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
      const srcPos = nonIdx.attributes.position as THREE.BufferAttribute;
      const keptPos: number[] = [];
      const keptCol: number[] = [];
      const rustPalette = [
        new THREE.Color(0xa85538),
        new THREE.Color(0x93472f),
        new THREE.Color(0xbc6642),
        new THREE.Color(0x7d4635),
        new THREE.Color(0x63574f),
      ];
      const edgeMap = new Map<string, [THREE.Vector3, THREE.Vector3]>();
      const addEdge = (v1: THREE.Vector3, v2: THREE.Vector3) => {
        const key1 = `${Math.round(v1.x * 10)}_${Math.round(v1.y * 10)}_${Math.round(v1.z * 10)}`;
        const key2 = `${Math.round(v2.x * 10)}_${Math.round(v2.y * 10)}_${Math.round(v2.z * 10)}`;
        const key = key1 < key2 ? `${key1}|${key2}` : `${key2}|${key1}`;
        if (!edgeMap.has(key)) edgeMap.set(key, [v1.clone(), v2.clone()]);
      };

      const vA = new THREE.Vector3();
      const vB = new THREE.Vector3();
      const vC = new THREE.Vector3();
      for (let i = 0; i < srcPos.count; i += 3) {
        vA.fromBufferAttribute(srcPos, i);
        vB.fromBufferAttribute(srcPos, i + 1);
        vC.fromBufferAttribute(srcPos, i + 2);
        const cx = (vA.x + vB.x + vC.x) / 3;
        const cy = (vA.y + vB.y + vC.y) / 3 + domeY;
        const cz = (vA.z + vB.z + vC.z) / 3;
        // Cut open wide bottom arch (south +Z) & flat roof deck crown!
        const isBottomEntry = cy < 14.2 && cz > 5.0;
        const isBottomHole = cy < 9.5;
        const isRoofOpening = cy > roofY - 1.2;
        if (isRoofOpening || isBottomHole) continue;
        if (!isBottomEntry) {
          keptPos.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);
          const pick = Math.abs(Math.floor(Math.sin(cx * 0.7 + cy * 1.1 + cz * 0.5) * 100)) % rustPalette.length;
          const col = rustPalette[pick];
          keptCol.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
        }
        // Always keep truss steel edges so the entrance arch looks framed by industrial girders!
        addEdge(vA, vB);
        addEdge(vB, vC);
        addEdge(vC, vA);
      }
      rawGeo.dispose();

      const shellGeo = new THREE.BufferGeometry();
      shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(keptPos, 3));
      shellGeo.setAttribute('color', new THREE.Float32BufferAttribute(keptCol, 3));
      shellGeo.computeVertexNormals();
      const shellMesh = new THREE.Mesh(
        shellGeo,
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.78,
          metalness: 0.28,
          flatShading: true,
          side: THREE.DoubleSide,
        })
      );
      shellMesh.position.y = domeY;
      shellMesh.castShadow = true;
      shellMesh.receiveShadow = true;
      mg.add(shellMesh);

      // Physical 3D geodesic steel truss frame along every triangle edge (zero 1px wireframe!)
      const trussGroup = new THREE.Group();
      trussGroup.position.y = domeY;
      mg.add(trussGroup);
      edgeMap.forEach(([p1, p2]) => {
        const s1 = p1.clone().multiplyScalar(1.028);
        const s2 = p2.clone().multiplyScalar(1.028);
        addStrut(trussGroup, s1, s2, 0.2, lpSteelDark, 5);
      });

      // Central ground service dais + industrial columns inside bottom hall
      const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.45, 8), lpConcreteDark);
      dais.position.y = apronY + 0.1;
      dais.receiveShadow = true;
      mg.add(dais);
      // Yellow hazard bollards flanking the ground entrance arch
      for (const bx of [-3.4, 3.4]) {
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.35, 6), lpYellow);
        bol.position.set(bx, apronY + 0.65, 16.5);
        bol.castShadow = true;
        mg.add(bol);
      }

      // -------------------------------------------------------------------
      // CONTINUOUS CONNECTED SPIRAL STEEL RAMPS (Ground -> Top Roof Deck!)
      // 36 tightly overlapping steel ramp segments with side stringers,
      // yellow outer guardrails, stanchion posts, and structural tie-in braces.
      // -------------------------------------------------------------------
      const rampSegments = 36;
      const rampR = 17.4;
      const rampW = 3.2;
      const rampHalfW = rampW * 0.5;
      const startAngle = Math.PI * 0.5 + 0.48; // begins cleanly on south-east front apron
      const totalSweep = Math.PI * 3.0; // 1.5 full turns => gentle ~11 deg walkable climb!

      let lastTopPos = new THREE.Vector3();
      for (let i = 0; i < rampSegments; i++) {
        const t0 = i / rampSegments;
        const t1 = (i + 1) / rampSegments;
        const a0 = startAngle + t0 * totalSweep;
        const a1 = startAngle + t1 * totalSweep;
        const y0 = apronY + t0 * (roofY - apronY);
        const y1 = apronY + t1 * (roofY - apronY);

        const p0 = new THREE.Vector3(Math.cos(a0) * rampR, y0, Math.sin(a0) * rampR);
        const p1 = new THREE.Vector3(Math.cos(a1) * rampR, y1, Math.sin(a1) * rampR);
        const mid = p0.clone().add(p1).multiplyScalar(0.5);
        const dir = p1.clone().sub(p0);
        const horizLen = Math.hypot(dir.x, dir.z);
        const segLen = dir.length();
        const pitch = Math.atan2(dir.y, horizLen);
        const yaw = Math.atan2(dir.x, dir.z);

        const segGroup = new THREE.Group();
        segGroup.position.copy(mid);
        segGroup.rotation.order = 'YXZ';
        segGroup.rotation.set(-pitch, yaw, 0);

        // Main steel tread deck (overlaps neighboring segments cleanly — zero gaps!)
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(rampW, 0.28, segLen + 0.48),
          i % 2 === 0 ? lpRustA : lpRustB
        );
        deck.position.y = -0.14;
        deck.castShadow = true;
        deck.receiveShadow = true;
        segGroup.add(deck);

        // Side steel I-beam stringers
        for (const sx of [-rampHalfW + 0.14, rampHalfW - 0.14]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, segLen + 0.44), lpSteelDark);
          beam.position.set(sx, -0.3, 0);
          segGroup.add(beam);
        }

        // Outer bright yellow handrail + mid rail + vertical posts (local +X is outward!)
        const postOut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.18, 0.14), lpSteelDark);
        postOut.position.set(rampHalfW - 0.1, 0.56, 0);
        segGroup.add(postOut);
        const topRailOut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, segLen + 0.48), lpYellow);
        topRailOut.position.set(rampHalfW - 0.1, 1.1, 0);
        segGroup.add(topRailOut);
        const midRailOut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, segLen + 0.48), lpSteel);
        midRailOut.position.set(rampHalfW - 0.1, 0.62, 0);
        segGroup.add(midRailOut);

        // Inner guardrail (leave final top segment open on inner side for the bridge!)
        if (i < rampSegments - 1) {
          const innerRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, segLen + 0.46), lpSteel);
          innerRail.position.set(-rampHalfW + 0.1, 0.92, 0);
          segGroup.add(innerRail);
        }

        mg.add(segGroup);

        // Support bracket tying ramp cleanly to the dome/ground every 3rd segment (NO floating planks!)
        if (i > 0 && i % 3 === 0) {
          const aMid = (a0 + a1) * 0.5;
          const anchor =
            mid.y < 10.5
              ? new THREE.Vector3(Math.cos(aMid) * rampR, apronY, Math.sin(aMid) * rampR)
              : new THREE.Vector3(
                  Math.cos(aMid) * Math.max(7.2, Math.sqrt(Math.max(1, shellR * shellR - (mid.y - domeY) * (mid.y - domeY))) * 0.96),
                  mid.y - 0.4,
                  Math.sin(aMid) * Math.max(7.2, Math.sqrt(Math.max(1, shellR * shellR - (mid.y - domeY) * (mid.y - domeY))) * 0.96)
                );
          addStrut(mg, mid.clone().add(new THREE.Vector3(0, -0.35, 0)), anchor, 0.24, lpSteel, 6);
        }

        // Exact analytical walkable segment for smooth ground->roof climbing!
        walkables.push({
          kind: 'ramp',
          x0: m.x + p0.x,
          y0: m.y + p0.y,
          z0: m.z + p0.z,
          x1: m.x + p1.x,
          y1: m.y + p1.y,
          z1: m.z + p1.z,
          halfWidth: rampHalfW + 0.25,
        });

        lastTopPos = p1;
      }

      // Top radial steel catwalk bridge connecting end of spiral straight onto Top Roof Platform!
      const bridgeAngle = Math.atan2(lastTopPos.z, lastTopPos.x);
      const bridgeInner = new THREE.Vector3(Math.cos(bridgeAngle) * (roofR - 0.6), roofY, Math.sin(bridgeAngle) * (roofR - 0.6));
      const bridgeMid = lastTopPos.clone().add(bridgeInner).multiplyScalar(0.5);
      const bridgeLen = lastTopPos.distanceTo(bridgeInner);
      const bridgeYaw = Math.atan2(bridgeInner.x - lastTopPos.x, bridgeInner.z - lastTopPos.z);
      const bridgeGrp = new THREE.Group();
      bridgeGrp.position.copy(bridgeMid);
      bridgeGrp.rotation.y = bridgeYaw;
      const bDeck = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.34, bridgeLen + 1.4), lpSteelDark);
      bDeck.position.y = -0.17;
      bDeck.castShadow = true;
      bridgeGrp.add(bDeck);
      for (const sx of [-rampHalfW + 0.12, rampHalfW - 0.12]) {
        const bRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, bridgeLen + 0.8), lpYellow);
        bRail.position.set(sx, 1.05, 0);
        bridgeGrp.add(bRail);
        for (const rz of [-bridgeLen * 0.35, bridgeLen * 0.35]) {
          const bp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.14), lpSteelDark);
          bp.position.set(sx, 0.55, rz);
          bridgeGrp.add(bp);
        }
      }
      mg.add(bridgeGrp);
      // Diagonal structural support braces anchoring the top catwalk bridge into the upper geodesic shell
      const bridgeOuterLow = lastTopPos.clone().add(new THREE.Vector3(0, -0.35, 0));
      const shellAnchorR = 10.8;
      const braceAnchorL = new THREE.Vector3(
        Math.cos(bridgeAngle - 0.16) * shellAnchorR,
        roofY - 5.2,
        Math.sin(bridgeAngle - 0.16) * shellAnchorR
      );
      const braceAnchorR = new THREE.Vector3(
        Math.cos(bridgeAngle + 0.16) * shellAnchorR,
        roofY - 5.2,
        Math.sin(bridgeAngle + 0.16) * shellAnchorR
      );
      addStrut(mg, bridgeOuterLow, braceAnchorL, 0.28, lpSteelDark, 6);
      addStrut(mg, bridgeOuterLow, braceAnchorR, 0.28, lpSteelDark, 6);
      walkables.push({
        kind: 'ramp',
        x0: m.x + lastTopPos.x,
        y0: m.y + lastTopPos.y,
        z0: m.z + lastTopPos.z,
        x1: m.x + bridgeInner.x,
        y1: m.y + bridgeInner.y,
        z1: m.z + bridgeInner.z,
        halfWidth: rampHalfW + 0.25,
      });

      // Top Roof Platform deck + steel skirt + perimeter yellow railing (gap at bridge!)
      const topDeck = new THREE.Mesh(new THREE.CylinderGeometry(roofR, roofR + 0.4, 0.72, 12), lpSteelDark);
      topDeck.position.y = roofY - 0.36;
      topDeck.castShadow = true;
      topDeck.receiveShadow = true;
      mg.add(topDeck);
      walkables.push({ kind: 'disc', x: m.x, z: m.z, radius: roofR + 0.2, y: m.y + roofY });

      // Roof yellow railing segments + posts (leave clean doorway open where bridge meets roof)
      const railSegs = 12;
      for (let i = 0; i < railSegs; i++) {
        const ra = ((i + 0.5) / railSegs) * Math.PI * 2;
        const diff = Math.abs(Math.atan2(Math.sin(ra - bridgeAngle), Math.cos(ra - bridgeAngle)));
        if (diff < 0.32) continue;
        const rPostA = (i / railSegs) * Math.PI * 2;
        const pR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), lpSteelDark);
        pR.position.set(Math.cos(rPostA) * (roofR - 0.22), roofY + 0.58, Math.sin(rPostA) * (roofR - 0.22));
        mg.add(pR);
        const railBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, (Math.PI * 2 * roofR) / railSegs), lpYellow);
        railBar.position.set(Math.cos(ra) * (roofR - 0.22), roofY + 1.1, Math.sin(ra) * (roofR - 0.22));
        railBar.rotation.y = -ra;
        mg.add(railBar);
      }

      // Red aviation warning mast beacon on far edge of roof deck
      const mastAngle = bridgeAngle + Math.PI;
      const mastX = Math.cos(mastAngle) * (roofR - 1.1);
      const mastZ = Math.sin(mastAngle) * (roofR - 1.1);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 4.4, 6), lpSteelDark);
      mast.position.set(mastX, roofY + 2.2, mastZ);
      mg.add(mast);
      const beacon = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), lpRedGlow);
      beacon.position.set(mastX, roofY + 4.55, mastZ);
      mg.add(beacon);

      // Loot Crates: 1 inside bottom entrance hall, 2 Military + 1 Elite on the TOP ROOF!
      makeCrate(`${m.id}_c1`, 'military_crate', m.x, m.y + apronY + 0.32, m.z);
      makeCrate(`${m.id}_c2`, 'military_crate', m.x - 4.0, m.y + roofY, m.z + 2.4);
      makeCrate(`${m.id}_c3`, 'military_crate', m.x + 3.6, m.y + roofY, m.z - 2.8);
      makeCrate(`${m.id}_c4`, 'elite_crate', m.x, m.y + roofY, m.z);
    } else if (m.type === 'launch_site') {
      // Water Treatment / Military Base: checkpoint, hangar, concrete tanks, pipes, towers, red door, refinery
      addBox(mg, 62, 0.35, 56, 0, -0.1, 0, asphaltMat, false);
      // Perimeter walls with wide south checkpoint entrance (GLB Stone Wall accent + collider)
      const addWallRun = (w: number, h: number, d: number, lx: number, lz: number, rotY = 0) => {
        const segLen = Math.max(w, d);
        const segCount = Math.max(1, Math.round(segLen / 11));
        const step = segLen / segCount;
        let placedAny = false;
        for (let i = 0; i < segCount; i++) {
          const offset = -segLen / 2 + step * (i + 0.5);
          const wx = rotY === 0 ? lx + offset : lx;
          const wz = rotY === 0 ? lz : lz + offset;
          const sw = cloneNormalizedModel('stone_wall', {
            fitSize: [step + 0.15, h, Math.min(w, d) + 0.35],
            alignFloor: true,
            centerXZ: true,
            castShadow: true,
            receiveShadow: true,
            cloneMaterials: true,
          });
          if (!sw) break;
          placedAny = true;
          sw.group.position.set(wx, 0, wz);
          sw.group.rotation.y = rotY;
          mg.add(sw.group);
        }
        if (placedAny) {
          const colMesh = new THREE.Box3(
            new THREE.Vector3(m.x + lx - w / 2, m.y, m.z + lz - d / 2),
            new THREE.Vector3(m.x + lx + w / 2, m.y + h, m.z + lz + d / 2)
          );
          colliders.push(colMesh);
        } else {
          addBox(mg, w, h, d, lx, 0, lz, concreteMat, true);
        }
      };
      addWallRun(62, 3.8, 0.8, 0, -27.5, 0);
      addWallRun(0.8, 3.8, 56, -30.5, 0, Math.PI / 2);
      addWallRun(0.8, 3.8, 56, 30.5, 0, Math.PI / 2);
      addWallRun(22, 3.8, 0.8, -19.5, 27.5, 0);
      addWallRun(22, 3.8, 0.8, 19.5, 27.5, 0);
      // Checkpoint guard booth & barrier arm
      addBox(mg, 3.2, 3.1, 3.2, -7.5, 0, 25.0, concreteMat, true);
      addBox(mg, 9.5, 0.22, 0.22, -1.2, 1.35, 27.2, yellowMat, false);

      // Large Industrial Hangar
      addBox(mg, 22, 7.6, 0.65, -14, 0, -14, concreteMat, true);
      addBox(mg, 0.65, 7.6, 16, -24.7, 0, -6, concreteMat, true);
      addBox(mg, 0.65, 7.6, 16, -3.3, 0, -6, concreteMat, true);
      addBox(mg, 22.8, 0.8, 17, -14, 7.6, -6, darkMetalMat, false);

      // Twin Concrete Water Treatment Silos + Pipes
      for (const tx of [14, 22]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 9.5, 16), concreteMat);
        tank.position.set(tx, 4.75, -14);
        tank.castShadow = true;
        mg.add(tank);
        colliders.push(new THREE.Box3(new THREE.Vector3(m.x + tx - 4.3, m.y, m.z - 18.3), new THREE.Vector3(m.x + tx + 4.3, m.y + 9.5, m.z - 9.7)));
      }
      // Connecting elevated steel pipe
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 18, 8).rotateZ(Math.PI / 2), rustSteelMat);
      pipe.position.set(6, 5.2, -14);
      mg.add(pipe);

      // Rocket gantry landmark (GLB Rocket Ship with procedural fallback)
      const rocketGlb = cloneNormalizedModel('rocket_ship', {
        targetHeight: 34,
        alignFloor: true,
        centerXZ: true,
        castShadow: true,
        receiveShadow: true,
        cloneMaterials: true,
      });
      if (rocketGlb) {
        rocketGlb.group.position.set(2, 0.2, -12);
        mg.add(rocketGlb.group);
      } else {
        const rocketBody = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 30, 12), creamMat);
        rocketBody.position.set(2, 15, -12);
        rocketBody.castShadow = true;
        mg.add(rocketBody);
        const rocketNose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6.2, 12), stripeRedMat);
        rocketNose.position.set(2, 33, -12);
        mg.add(rocketNose);
      }
      addBox(mg, 3.8, 32, 3.8, -3.5, 0, -12, rustSteelMat, true);

      const waterTower = cloneNormalizedModel('water_tower', {
        targetHeight: 15,
        alignFloor: true,
        centerXZ: true,
        castShadow: true,
        receiveShadow: true,
      });
      if (waterTower) {
        waterTower.group.position.set(-22, 0.2, -18);
        mg.add(waterTower.group);
      }
      const beacon = cloneNormalizedModel('warning_beacon', {
        targetHeight: 4.5,
        alignFloor: true,
        centerXZ: true,
      });
      if (beacon) {
        beacon.group.position.set(14, 5.75, 6);
        mg.add(beacon.group);
        rotatingBeacons.push(beacon.group);
      }

      // Control bunker + Red Keycard Door
      addBox(mg, 14, 5.2, 11, 14, 0, 6, concreteMat, true);
      addBox(mg, 15, 0.55, 12, 14, 5.2, 6, darkMetalMat, false);
      const redDoor = addBox(mg, 2.6, 3.2, 0.4, 14, 0, 11.7, redDoorMat, true);
      bunkerDoors.set(m.id, { mesh: redDoor, info: m, opened: false });

      // Watchtower
      addBox(mg, 4.2, 8.8, 4.2, -23, 0, 18, rustSteelMat, true);
      addBox(mg, 5.4, 0.5, 5.4, -23, 8.8, 18, darkMetalMat, false);

      deployables.push({
        id: `ref_${m.id}`, type: 'oil_refinery',
        x: m.x - 14, y: m.y + 0.25, z: m.z + 10, rotY: 0,
        hp: 9999, maxHp: 9999, ownerId: 'world', placedAt: 0, lastDamagedAt: 0, active: false, inventory: new Array(6).fill(null),
      });
      deployables.push({
        id: `rep_${m.id}`, type: 'repair_bench',
        x: m.x + 18, y: m.y + 0.25, z: m.z + 16, rotY: 0,
        hp: 9999, maxHp: 9999, ownerId: 'world', placedAt: 0, lastDamagedAt: 0, inventory: new Array(2).fill(null),
      });

      // Military truck & camp tent accents at Launch Site
      const truck = cloneNormalizedModel('m939_truck', {
        targetMaxXZ: 7.5,
        alignFloor: true,
        centerXZ: true,
        castShadow: true,
        receiveShadow: true,
        cloneMaterials: true,
      });
      if (truck) {
        truck.group.position.set(16, 0.2, 6);
        truck.group.rotation.y = -0.35;
        mg.add(truck.group);
        truck.group.updateMatrixWorld(true);
        colliders.push(new THREE.Box3().setFromObject(truck.group));
      }
      const tent = cloneNormalizedModel('canvas_tent', {
        targetMaxXZ: 4.8,
        alignFloor: true,
        centerXZ: true,
        castShadow: true,
        receiveShadow: true,
        cloneMaterials: true,
      });
      if (tent) {
        tent.group.position.set(-18, 0.2, 14);
        tent.group.rotation.y = 0.5;
        mg.add(tent.group);
      }

      makeCrate(`${m.id}_c1`, 'elite_crate', m.x + 12, m.y + 0.3, m.z + 14);
      makeCrate(`${m.id}_c2`, 'elite_crate', m.x - 14, m.y + 0.3, m.z - 6);
      makeCrate(`${m.id}_c3`, 'military_crate', m.x - 5, m.y + 0.3, m.z + 11);
      makeCrate(`${m.id}_c4`, 'military_crate', m.x - 12, m.y + 0.3, m.z + 16);
    } else if (m.type === 'harbor') {
      // Concrete coastal pier + colorful shipping containers + crane + docked boat + warehouse
      addBox(mg, 46, 0.6, 36, 0, -0.1, 0, concreteMat, false);
      // Stacked corrugated shipping containers (GLB with procedural fallback)
      const addContainer = (lx: number, ly: number, lz: number, mat: THREE.Material, tintHex: number, rotY = 0) => {
        const contGlb = cloneNormalizedModel('shipping_container', {
          fitSize: [6.2, 2.6, 2.5],
          yawOffset: Math.PI / 2,
          alignFloor: true,
          centerXZ: true,
          castShadow: true,
          receiveShadow: true,
          cloneMaterials: true,
          tintHex,
        });
        if (contGlb) {
          contGlb.group.position.set(lx, ly, lz);
          contGlb.group.rotation.y = rotY;
          mg.add(contGlb.group);
          contGlb.group.updateMatrixWorld(true);
          colliders.push(new THREE.Box3().setFromObject(contGlb.group));
        } else {
          addBox(mg, 6.2, 2.6, 2.5, lx, ly, lz, mat, true, rotY);
        }
      };
      addContainer(-12, 0.5, -8, containerBlue, 0x5c96bd);
      addContainer(-12, 3.1, -8, containerOrange, 0xe09652);
      addContainer(-4.5, 0.5, -8, containerRed, 0xc96455);
      addContainer(-12, 0.5, -4.5, containerGreen, 0x6ea172);
      addContainer(12, 0.5, -9, containerOrange, 0xe09652, Math.PI / 2);
      addContainer(15.2, 0.5, -9, containerBlue, 0x5c96bd, Math.PI / 2);

      // Harbor tower crane (GLB Factory Crane with procedural fallback)
      const craneGlb = cloneNormalizedModel('factory_crane', {
        targetHeight: 19,
        alignFloor: true,
        centerXZ: true,
        castShadow: true,
        receiveShadow: true,
        cloneMaterials: true,
      });
      if (craneGlb) {
        craneGlb.group.position.set(4, 0.4, -10);
        mg.add(craneGlb.group);
        craneGlb.group.updateMatrixWorld(true);
        colliders.push(new THREE.Box3(new THREE.Vector3(m.x + 2, m.y, m.z - 12), new THREE.Vector3(m.x + 6, m.y + 18, m.z - 8)));
      } else {
        addBox(mg, 2.2, 18, 2.2, 2, 0.4, -10, yellowMat, true);
        addBox(mg, 22, 1.3, 1.5, 6, 17.5, -10, yellowMat, false);
        addBox(mg, 4, 2.2, 2.5, -4, 17.2, -10, darkMetalMat, false);
      }

      // Harbor cargo shed
      addBox(mg, 14, 4.8, 0.5, -9, 0.4, 10, concreteMat, true);
      addBox(mg, 0.5, 4.8, 8.5, -15.8, 0.4, 6, concreteMat, true);
      addBox(mg, 0.5, 4.8, 8.5, -2.2, 0.4, 6, concreteMat, true);
      addBox(mg, 14.6, 0.5, 9.2, -9, 5.2, 6, darkMetalMat, false);

      // Docked cargo ship beside pier (GLB Cargo Ship with procedural fallback)
      const shipGlb = cloneNormalizedModel('cargo_ship', {
        targetMaxXZ: 24,
        alignFloor: true,
        centerXZ: true,
        castShadow: true,
        receiveShadow: true,
        cloneMaterials: true,
      });
      if (shipGlb) {
        shipGlb.group.position.set(18, -0.4, 12);
        shipGlb.group.rotation.y = Math.PI * 0.08;
        mg.add(shipGlb.group);
      } else {
        const boat = new THREE.Group();
        boat.position.set(16, -0.2, 12);
        const hull = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.8, 16), rustSteelMat);
        hull.position.y = 1.4;
        hull.castShadow = true;
        boat.add(hull);
        const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 4.2), creamMat);
        wheelhouse.position.set(0, 4.4, -4);
        boat.add(wheelhouse);
        mg.add(boat);
      }

      makeCrate(`${m.id}_c1`, 'military_crate', m.x - 9, m.y + 0.5, m.z + 6);
      makeCrate(`${m.id}_c2`, 'loot_crate', m.x - 4, m.y + 0.5, m.z - 4.5);
      makeCrate(`${m.id}_c3`, 'military_crate', m.x + 8, m.y + 0.5, m.z - 4);
      makeCrate(`${m.id}_c4`, 'food_crate', m.x + 4, m.y + 0.5, m.z + 6);
    } else if (m.type === 'warehouse') {
      // Crossroads salvage warehouse with recycler & crates
      addBox(mg, 24, 0.25, 20, 0, -0.1, 0, concreteMat, false);
      addBox(mg, 16, 4.8, 0.5, 0, 0, -7, concreteMat, true);
      addBox(mg, 0.5, 4.8, 11, -7.8, 0, -1.5, concreteMat, true);
      addBox(mg, 0.5, 4.8, 11, 7.8, 0, -1.5, concreteMat, true);
      addBox(mg, 4.2, 4.8, 0.5, -5.8, 0, 4, concreteMat, true);
      addBox(mg, 4.2, 4.8, 0.5, 5.8, 0, 4, concreteMat, true);
      addBox(mg, 16.8, 0.6, 11.8, 0, 4.8, -1.5, rustSteelMat, false);
      // Stacked wooden pallet racks
      addBox(mg, 3.2, 2.2, 1.4, -4.5, 0.2, -4.5, containerOrange, true);
      addBox(mg, 3.2, 2.2, 1.4, 4.5, 0.2, -4.5, containerBlue, true);

      makeCrate(`${m.id}_c1`, 'loot_crate', m.x - 2, m.y + 0.25, m.z - 4.5);
      makeCrate(`${m.id}_c2`, 'loot_crate', m.x + 2, m.y + 0.25, m.z - 4.5);
      makeCrate(`${m.id}_c3`, 'military_crate', m.x, m.y + 0.25, m.z - 2.2);
    } else if (m.type === 'outpost') {
      // Safe Zone: Outpost (Compound) with Vending Machines, Workbench T1, Research Table, Oil Refinery, Fences
      addBox(mg, 44, 0.3, 40, 0, -0.1, 0, concreteMat, false);
      // Perimeter fences
      for (const sx of [-20, 20]) {
        const fence = cloneNormalizedModel('iron_fence', { targetMaxXZ: 18, alignFloor: true, centerXZ: true, castShadow: true });
        if (fence) {
          fence.group.position.set(sx, 0.2, -16);
          fence.group.rotation.y = Math.PI / 2;
          mg.add(fence.group);
        }
      }
      // Main compound shed
      addBox(mg, 18, 4.6, 0.5, 0, 0, -12, concreteMat, true);
      addBox(mg, 0.5, 4.6, 12, -8.8, 0, -6, concreteMat, true);
      addBox(mg, 0.5, 4.6, 12, 8.8, 0, -6, concreteMat, true);
      addBox(mg, 18.6, 0.5, 12.8, 0, 4.6, -6, darkMetalMat, false);

      // Vending machines (Shop!)
      for (const [vx, vz] of [[-4, -10.2], [4, -10.2]]) {
        const vm = cloneNormalizedModel('vending_machine', { targetHeight: 2.3, alignFloor: true, centerXZ: true, castShadow: true });
        if (vm) {
          vm.group.position.set(vx, 0.2, vz);
          mg.add(vm.group);
        } else {
          addBox(mg, 1.3, 2.2, 0.9, vx, 0.2, vz, lpBlue, true);
        }
      }
      vendorPositions.push({ x: m.x, y: m.y + 0.2, z: m.z - 8.5, kind: 'outpost', label: 'Торговый автомат (Outpost)' });

      // Workbench T1, Research Table, Repair Bench, Oil Refinery
      deployables.push(
        { id: `wb1_${m.id}`, type: 'workbench_1', x: m.x - 12, y: m.y + 0.2, z: m.z + 2, rotY: 0, hp: 9999, maxHp: 9999, ownerId: 'world', placedAt: 0, lastDamagedAt: 0 },
        { id: `rt_${m.id}`, type: 'research_table', x: m.x - 12, y: m.y + 0.2, z: m.z + 7, rotY: 0, hp: 9999, maxHp: 9999, ownerId: 'world', placedAt: 0, lastDamagedAt: 0 },
        { id: `ref_${m.id}`, type: 'oil_refinery', x: m.x + 14, y: m.y + 0.2, z: m.z + 6, rotY: 0, hp: 9999, maxHp: 9999, ownerId: 'world', placedAt: 0, lastDamagedAt: 0, active: false, inventory: new Array(6).fill(null) }
      );

      // Safe zone green sign
      addBox(mg, 6, 1.6, 0.3, 0, 5.2, 0.1, greenDoorMat, false);
      const beacon = cloneNormalizedModel('warning_beacon', { targetHeight: 3.5, alignFloor: true, centerXZ: true });
      if (beacon) {
        beacon.group.position.set(14, 0.2, -12);
        mg.add(beacon.group);
        rotatingBeacons.push(beacon.group);
      }
      // Friendly security turret pedestal
      addBox(mg, 1.2, 3.2, 1.2, -15, 0.2, -12, darkMetalMat, true);
      addBox(mg, 1.2, 3.2, 1.2, 15, 0.2, 12, darkMetalMat, true);
    } else if (m.type === 'bandit_camp') {
      // Safe Zone: Bandit Camp with Canvas Tents, Campfire, Wooden Fences & Vehicle/Gear Vendor
      addBox(mg, 38, 0.25, 36, 0, -0.1, 0, asphaltMat, false);
      for (const [tx, tz, ry] of [[-9, -8, 0.3], [9, -9, -0.5], [-10, 9, 1.8]]) {
        const tent = cloneNormalizedModel('canvas_tent', { targetMaxXZ: 6.2, alignFloor: true, centerXZ: true, castShadow: true });
        if (tent) {
          tent.group.position.set(tx, 0.2, tz);
          tent.group.rotation.y = ry;
          mg.add(tent.group);
        } else {
          addBox(mg, 5, 2.8, 4, tx, 0.2, tz, rustSteelMat, true, ry);
        }
      }
      const fence = cloneNormalizedModel('wooden_fence', { targetMaxXZ: 16, alignFloor: true, centerXZ: true, castShadow: true });
      if (fence) {
        fence.group.position.set(0, 0.2, -15);
        mg.add(fence.group);
      }
      const vm = cloneNormalizedModel('vending_machine', { targetHeight: 2.3, alignFloor: true, centerXZ: true, castShadow: true, tintHex: 0xd9822b });
      if (vm) {
        vm.group.position.set(0, 0.2, -6);
        mg.add(vm.group);
      } else {
        addBox(mg, 1.4, 2.2, 1.0, 0, 0.2, -6, yellowMat, true);
      }
      vendorPositions.push({ x: m.x, y: m.y + 0.2, z: m.z - 4.2, kind: 'bandit', label: 'Лавка бандитов (Техника)' });
      deployables.push({
        id: `cf_${m.id}`, type: 'campfire',
        x: m.x, y: m.y + 0.2, z: m.z + 2, rotY: 0,
        hp: 9999, maxHp: 9999, ownerId: 'world', placedAt: 0, lastDamagedAt: 0, active: true,
        inventory: new Array(4).fill(null),
      });
    } else if (m.type === 'satellite') {
      addBox(mg, 42, 0.25, 42, 0, -0.1, 0, concreteMat, false);
      const dishBig = cloneNormalizedModel('sat_dish_large', { targetHeight: 22, alignFloor: true, centerXZ: true, castShadow: true, receiveShadow: true });
      if (dishBig) {
        dishBig.group.position.set(-9, 0.2, -8);
        mg.add(dishBig.group);
      } else {
        addBox(mg, 10, 14, 10, -9, 0.2, -8, creamMat, true);
      }
      for (const [dx, dz, ry] of [[12, -10, -0.6], [10, 10, 2.2]]) {
        const dSmall = cloneNormalizedModel('sat_dish', { targetHeight: 10, alignFloor: true, centerXZ: true, castShadow: true });
        if (dSmall) {
          dSmall.group.position.set(dx, 0.2, dz);
          dSmall.group.rotation.y = ry;
          mg.add(dSmall.group);
        }
      }
      // Puzzle shack + green door
      addBox(mg, 8, 3.8, 7, -5, 0.2, 6, concreteMat, true);
      const gDoor = addBox(mg, 2.2, 2.8, 0.4, -5, 0.2, 9.7, greenDoorMat, true);
      bunkerDoors.set(m.id, { mesh: gDoor, info: m, opened: false });

      makeCrate(`${m.id}_c1`, 'military_crate', m.x - 5, m.y + 0.3, m.z + 6);
      makeCrate(`${m.id}_c2`, 'loot_crate', m.x + 12, m.y + 0.3, m.z - 6);
      makeCrate(`${m.id}_c3`, 'military_crate', m.x - 10, m.y + 0.3, m.z - 2);
      makeCrate(`${m.id}_c4`, 'food_crate', m.x + 4, m.y + 0.3, m.z + 10);
    } else if (m.type === 'airfield') {
      // Asphalt runway + 2 large hangars + control tower
      addBox(mg, 68, 0.25, 20, 0, -0.1, 14, asphaltMat, false);
      // Runway white stripes
      for (let rx = -28; rx <= 28; rx += 9) {
        addBox(mg, 4.2, 0.05, 0.7, rx, 0.16, 14, creamMat, false);
      }
      // Hangars
      for (const hx of [-18, 12]) {
        addBox(mg, 18, 7.5, 0.6, hx, 0, -18, rustSteelMat, true);
        addBox(mg, 0.6, 7.5, 16, hx - 8.7, 0, -10, rustSteelMat, true);
        addBox(mg, 0.6, 7.5, 16, hx + 8.7, 0, -10, rustSteelMat, true);
        addBox(mg, 18.6, 0.6, 16.6, hx, 7.5, -10, darkMetalMat, false);
      }
      // Control tower
      addBox(mg, 6, 14, 6, -1, 0, -16, concreteMat, true);
      addBox(mg, 8.2, 3.2, 8.2, -1, 14, -16, glassMat, false);
      addBox(mg, 8.6, 0.5, 8.6, -1, 17.2, -16, darkMetalMat, false);
      const afDoor = addBox(mg, 2.2, 2.8, 0.4, -1, 0.2, -12.9, redDoorMat, true);
      bunkerDoors.set(m.id, { mesh: afDoor, info: m, opened: false });

      makeCrate(`${m.id}_c1`, 'military_crate', m.x - 18, m.y + 0.3, m.z - 12);
      makeCrate(`${m.id}_c2`, 'military_crate', m.x + 12, m.y + 0.3, m.z - 12);
      makeCrate(`${m.id}_c3`, 'elite_crate', m.x - 1, m.y + 0.3, m.z - 14);
      makeCrate(`${m.id}_c4`, 'loot_crate', m.x + 18, m.y + 0.3, m.z + 2);
      makeCrate(`${m.id}_c5`, 'food_crate', m.x - 20, m.y + 0.3, m.z + 2);
    } else if (m.type === 'power_plant') {
      addBox(mg, 50, 0.28, 44, 0, -0.1, 0, concreteMat, false);
      for (const tx of [-13, 10]) {
        const ct = cloneNormalizedModel('cooling_tower', { targetHeight: 26, alignFloor: true, centerXZ: true, castShadow: true, receiveShadow: true });
        if (ct) {
          ct.group.position.set(tx, 0.2, -10);
          mg.add(ct.group);
        } else {
          const cyl = new THREE.Mesh(new THREE.CylinderGeometry(5, 8, 24, 12), concreteMat);
          cyl.position.set(tx, 12, -10);
          cyl.castShadow = true;
          mg.add(cyl);
        }
        colliders.push(new THREE.Box3(new THREE.Vector3(m.x + tx - 7, m.y, m.z - 17), new THREE.Vector3(m.x + tx + 7, m.y + 24, m.z - 3)));
      }
      // Turbine building
      addBox(mg, 24, 8, 12, 0, 0, 12, concreteMat, true);
      addBox(mg, 24.8, 0.6, 12.8, 0, 8, 12, darkMetalMat, false);
      const pDoor = addBox(mg, 2.5, 3.0, 0.4, 0, 0.2, 5.8, redDoorMat, true);
      bunkerDoors.set(m.id, { mesh: pDoor, info: m, opened: false });

      makeCrate(`${m.id}_c1`, 'elite_crate', m.x - 6, m.y + 0.3, m.z + 12);
      makeCrate(`${m.id}_c2`, 'military_crate', m.x + 6, m.y + 0.3, m.z + 12);
      makeCrate(`${m.id}_c3`, 'military_crate', m.x, m.y + 0.3, m.z - 2);
      makeCrate(`${m.id}_c4`, 'loot_crate', m.x + 14, m.y + 0.3, m.z + 4);
    } else if (m.type === 'train_yard') {
      addBox(mg, 56, 0.26, 38, 0, -0.1, 0, asphaltMat, false);
      // Rail cars
      const cars: Array<[string, number, number, number]> = [
        ['subway_train', -8, -8, 0],
        ['rail_tank_car', 10, -8, 0],
        ['gondola_rail_car', -6, 6, 0],
      ];
      for (const [key, cx, cz, ry] of cars) {
        const car = cloneNormalizedModel(key as 'subway_train' | 'rail_tank_car' | 'gondola_rail_car', {
          targetMaxXZ: 13.5,
          alignFloor: true,
          centerXZ: true,
          castShadow: true,
          receiveShadow: true,
        });
        if (car) {
          car.group.position.set(cx, 0.25, cz);
          car.group.rotation.y = ry;
          mg.add(car.group);
          car.group.updateMatrixWorld(true);
          colliders.push(new THREE.Box3().setFromObject(car.group));
        } else {
          addBox(mg, 12, 3.6, 3.2, cx, 0.25, cz, rustSteelMat, true);
        }
      }
      // Control building
      addBox(mg, 10, 6.2, 8, 12, 0, 10, concreteMat, true);
      const tDoor = addBox(mg, 2.2, 2.8, 0.4, 12, 0.2, 5.8, redDoorMat, true);
      bunkerDoors.set(m.id, { mesh: tDoor, info: m, opened: false });

      makeCrate(`${m.id}_c1`, 'military_crate', m.x + 12, m.y + 0.3, m.z + 10);
      makeCrate(`${m.id}_c2`, 'military_crate', m.x - 14, m.y + 0.3, m.z + 2);
      makeCrate(`${m.id}_c3`, 'loot_crate', m.x + 2, m.y + 0.3, m.z + 12);
      makeCrate(`${m.id}_c4`, 'elite_crate', m.x + 15, m.y + 0.3, m.z - 2);
    } else if (m.type === 'oil_rig') {
      // Offshore steel platform standing in deep ocean! m.y = WATER_LEVEL + 6.5
      const rigY = m.y;
      // 4 massive steel legs descending to seabed
      for (const sx of [-14, 14]) {
        for (const sz of [-14, 14]) {
          addBox(mg, 2.8, 22, 2.8, sx, -21.5, sz, darkMetalMat, true);
        }
      }
      // Main steel deck (local y=0 means world y = m.y)
      addBox(mg, 36, 0.8, 36, 0, -0.4, 0, rustSteelMat, false);
      walkables.push({ kind: 'disc', x: m.x, z: m.z, radius: 22, y: rigY + 0.4 });

      // Broad boarding ramp descending toward sea level so swimmers/boats can climb up
      addBox(mg, 5.5, 0.4, 16, -21, -3.2, 0, darkMetalMat, false, 0);
      walkables.push({
        kind: 'ramp',
        x0: m.x - 28,
        y0: 0.2,
        z0: m.z,
        x1: m.x - 14,
        y1: rigY + 0.4,
        z1: m.z,
        halfWidth: 3.5,
      });

      // Central Drilling Rig GLB landmark
      const rigGlb = cloneNormalizedModel('drilling_rig', {
        targetHeight: 28,
        alignFloor: true,
        centerXZ: true,
        castShadow: true,
        receiveShadow: true,
      });
      if (rigGlb) {
        rigGlb.group.position.set(4, 0.4, -4);
        mg.add(rigGlb.group);
      } else {
        addBox(mg, 8, 24, 8, 4, 0.4, -4, rustSteelMat, true);
      }
      // Helipad H-marking
      addBox(mg, 14, 0.2, 14, -9, 0.35, 9, darkMetalMat, false);
      addBox(mg, 1.0, 0.08, 6.0, -11.5, 0.56, 9, yellowMat, false);
      addBox(mg, 1.0, 0.08, 6.0, -6.5, 0.56, 9, yellowMat, false);
      addBox(mg, 5.0, 0.08, 1.0, -9, 0.56, 9, yellowMat, false);

      // Warning beacon
      const beacon = cloneNormalizedModel('warning_beacon', { targetHeight: 4.0, alignFloor: true, centerXZ: true });
      if (beacon) {
        beacon.group.position.set(14, 0.4, 14);
        mg.add(beacon.group);
        rotatingBeacons.push(beacon.group);
      }

      // Locked Crate + Elite/Military loot!
      deployables.push({
        id: `locked_rig_${m.id}`, type: 'locked_crate',
        x: m.x + 10, y: rigY + 0.4, z: m.z + 6, rotY: 0,
        hp: 9999, maxHp: 9999, ownerId: 'world', placedAt: Date.now(), lastDamagedAt: 0, progress: 0,
        inventory: [
          { itemId: 'm249', count: 1, durability: 500, maxDurability: 500, ammo: 100, ammoType: 'ammo_556' },
          { itemId: 'c4', count: 2 },
          { itemId: 'ammo_556_exp', count: 64 },
          { itemId: 'scrap', count: 300 },
          { itemId: 'tech_trash', count: 8 },
          { itemId: 'hqm', count: 45 },
          null, null, null, null, null, null,
        ],
      });
      makeCrate(`${m.id}_c1`, 'elite_crate', m.x - 10, rigY + 0.45, m.z - 10);
      makeCrate(`${m.id}_c2`, 'military_crate', m.x + 12, rigY + 0.45, m.z - 10);
      makeCrate(`${m.id}_c3`, 'military_crate', m.x, rigY + 0.45, m.z + 12);
    }
  }

  return { group, colliders, walkables, deployables, radiationZones, bunkerDoors, rotatingBeacons, vendorPositions };
}
