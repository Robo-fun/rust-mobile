import * as THREE from 'three';
import { createDefaultAssets } from '../voxel/assets';
import { VoxelAudio } from '../voxel/audio';
import { createSharedVoxelMaterials, SharedVoxelMaterials } from '../voxel/mesher';
import { PAL, sharedPalette, VoxelPalette } from '../voxel/palette';
import { VoxelPhysicsSystem } from '../voxel/physics';
import { VoxelRigInstance } from '../voxel/rig';
import { clearSavedAssets, loadAssetsFromStorage, saveAssetsToStorage } from '../voxel/storage';
import {
  AppMode,
  EditorPaintTool,
  EditorTab,
  EngineSnapshot,
  ToolKind,
  Vec3Tuple,
  VoxelAssetDoc,
  VoxelHit,
  VoxelMaterialKind,
  VoxelTuple,
} from '../voxel/types';
import { buildTestSandboxWorld } from '../voxel/worldBuilder';
import { VoxelWorld, WORLD_VOXEL_SIZE } from '../voxel/world';

interface RocketEntity {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  smokeTimer: number;
}

interface BulletEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

interface C4Entity {
  mesh: THREE.Group;
  led: THREE.Mesh;
  pos: THREE.Vector3;
  age: number;
  beepTimer: number;
}

function deepCloneDoc(doc: VoxelAssetDoc): VoxelAssetDoc {
  return JSON.parse(JSON.stringify(doc)) as VoxelAssetDoc;
}

function createSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(220, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#3b82c4') },
      uMid: { value: new THREE.Color('#8ec5eb') },
      uHorizon: { value: new THREE.Color('#f7dfbf') },
      uSunDir: { value: new THREE.Vector3(0.55, 0.42, 0.72).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        sky = mix(sky, uTop, smoothstep(0.22, 0.85, h));
        float sunAmt = max(0.0, dot(normalize(vDir), uSunDir));
        sky += vec3(1.0, 0.88, 0.62) * pow(sunAmt, 160.0) * 1.4;
        sky += vec3(1.0, 0.76, 0.45) * pow(sunAmt, 14.0) * 0.24;
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export class VoxelEngine {
  private container: HTMLElement;
  private onSnap: (snap: EngineSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private palette: VoxelPalette = sharedPalette;
  private mats: SharedVoxelMaterials;
  private audio = new VoxelAudio();

  // Play scene
  private playScene = new THREE.Scene();
  private playCam: THREE.PerspectiveCamera;
  private vmScene = new THREE.Scene();
  private vmCam: THREE.PerspectiveCamera;
  private world: VoxelWorld;
  private physics: VoxelPhysicsSystem;
  private rockets: RocketEntity[] = [];
  private bullets: BulletEntity[] = [];
  private c4s: C4Entity[] = [];
  private hoverBox: THREE.LineSegments;
  private worldSoldierRig!: VoxelRigInstance;
  private worldWolfRig!: VoxelRigInstance;
  private vmRpgRig!: VoxelRigInstance;
  private vmRpgFireTimer = 0;

  // Editor scene
  private editorScene = new THREE.Scene();
  private editorCam: THREE.PerspectiveCamera;
  private editorRig: VoxelRigInstance | null = null;
  private editorOrbitYaw = 0.65;
  private editorOrbitPitch = 0.32;
  private editorOrbitDist = 4.2;
  private editorTarget = new THREE.Vector3(0, 1.15, 0);

  // Asset library (shared live between Play & Editor, persisted in localStorage!)
  private assets: VoxelAssetDoc[] = createDefaultAssets();
  private editorSavedAt: number | null = null;
  private editorAssetId = 'soldier_rig';
  private editorTab: EditorTab = 'voxel';
  private editorBoneId = 'head';
  private editorPaintTool: EditorPaintTool = 'add';
  private editorColorHex = '#e06e28';
  private editorMaterial: VoxelMaterialKind = 'concrete';
  private editorSymmetryX = true;
  private editorShowBones = false;
  private editorClipId = 'idle';
  private editorTime = 0;
  private editorPlaying = true;
  private editorSpeed = 1.0;
  private undoStack: string[] = [];
  private redoStack: string[] = [];

  // Mode & player state
  private mode: AppMode = 'play';
  private tool: ToolKind = 'rpg';
  private buildPaletteId: number = PAL.BRICK_RED;
  private lastDestroyCount = 0;
  private inspectInfo: EngineSnapshot['inspectInfo'] = null;
  private px = 16.0;
  private py = 0.25;
  private pz = 23.2;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private yaw = 0.08;
  private pitch = 0.05;
  private grounded = true;
  private hp = 100;
  private readonly maxHp = 100;
  private damageFlash = 0;
  private lastFallDamage = 0;
  private peakFallSpeed = 0;
  private isFullscreen = false;
  private autoFsPending = false;
  private screenShake = 0;
  private fireCooldown = 0;
  private keys = new Set<string>();
  private mobileMove = { x: 0, y: 0 };
  private pointerLocked = false;
  private contextLost = false;
  private hidden = false;
  private pendingBarrelBlasts: Array<{ x: number; y: number; z: number; delay: number }> = [];

  // Loop & stats
  private rafId = 0;
  private lastFrameMs = performance.now();
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fps = 60;
  private snapTimer = 0;
  private disposed = false;

  // Reusable math
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();

  constructor(container: HTMLElement, onSnap: (snap: EngineSnapshot) => void) {
    this.container = container;
    this.onSnap = onSnap;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;
    container.appendChild(this.renderer.domElement);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.playCam = new THREE.PerspectiveCamera(68, aspect, 0.1, 320);
    this.vmCam = new THREE.PerspectiveCamera(60, aspect, 0.01, 20);
    this.editorCam = new THREE.PerspectiveCamera(50, aspect, 0.05, 80);

    this.mats = createSharedVoxelMaterials();
    this.world = new VoxelWorld(this.palette, this.mats);
    this.physics = new VoxelPhysicsSystem(this.palette, this.mats);
    this.physics.onImpact = () => {
      this.audio.playHammer(false);
    };

    const saved = loadAssetsFromStorage(this.palette);
    if (saved) {
      this.assets = saved.assets;
      this.editorSavedAt = saved.savedAt;
    }

    // Build voxel hover wireframe box
    const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(WORLD_VOXEL_SIZE + 0.015, WORLD_VOXEL_SIZE + 0.015, WORLD_VOXEL_SIZE + 0.015));
    this.hoverBox = new THREE.LineSegments(
      edgeGeo,
      new THREE.LineBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9 })
    );
    this.hoverBox.visible = false;

    this.setupPlayScene();
    this.setupEditorScene();
    this.rebuildWorld();
    this.spawnShowcaseRigs();
    this.loadEditorAsset(this.editorAssetId);

    this.bindEvents();
    this.emitSnap();
    this.lastFrameMs = performance.now();
    this.tick(this.lastFrameMs);
  }

  private setupPlayScene(): void {
    this.playScene.fog = new THREE.Fog('#e6d7c3', 28, 125);
    this.playScene.add(createSkyDome());

    // Infinite grass apron beyond destructible courtyard
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({ color: '#5c853c', roughness: 0.98 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(16, 0.12, 16);
    apron.receiveShadow = true;
    this.playScene.add(apron);

    // Golden-hour crisp sun lighting
    const hemi = new THREE.HemisphereLight('#b8deff', '#8a735b', 0.85);
    this.playScene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff0d2', 1.85);
    sun.position.set(34, 42, 36);
    sun.target.position.set(16, 0, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 120;
    const d = 26;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.playScene.add(sun, sun.target);

    this.playScene.add(this.world.group, this.physics.debrisGroup, this.physics.fxGroup, this.hoverBox);

    // Viewmodel studio lighting
    const vmHemi = new THREE.HemisphereLight('#dceeff', '#5e5042', 0.95);
    const vmKey = new THREE.DirectionalLight('#fff2da', 1.5);
    vmKey.position.set(2, 4, 3);
    this.vmScene.add(vmHemi, vmKey);
  }

  private setupEditorScene(): void {
    this.editorScene.background = new THREE.Color('#181c22');
    const grid = new THREE.GridHelper(12, 24, '#3c4a5e', '#262f3b');
    this.editorScene.add(grid);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 48),
      new THREE.MeshStandardMaterial({ color: '#1f252e', roughness: 0.92 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.005;
    floor.receiveShadow = true;
    this.editorScene.add(floor);

    const hemi = new THREE.HemisphereLight('#d6eaff', '#3b3733', 0.95);
    const key = new THREE.DirectionalLight('#fff1d6', 1.65);
    key.position.set(5, 8, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const rim = new THREE.DirectionalLight('#6cb8ff', 0.6);
    rim.position.set(-5, 4, -5);
    this.editorScene.add(hemi, key, rim);
  }

  private spawnShowcaseRigs(): void {
    // Clean up old instances
    for (const r of [this.worldSoldierRig, this.worldWolfRig, this.vmRpgRig]) {
      if (r) {
        r.root.parent?.remove(r.root);
        r.dispose();
      }
    }

    const soldierDoc = this.getAsset('soldier_rig');
    this.worldSoldierRig = new VoxelRigInstance(deepCloneDoc(soldierDoc), this.palette, this.mats, false);
    this.worldSoldierRig.root.position.set(16.2, WORLD_VOXEL_SIZE, 16.0);
    this.worldSoldierRig.root.rotation.y = 0.0;
    this.worldSoldierRig.setActiveClip('wave');
    this.playScene.add(this.worldSoldierRig.root);

    const wolfDoc = this.getAsset('wolf_rig');
    this.worldWolfRig = new VoxelRigInstance(deepCloneDoc(wolfDoc), this.palette, this.mats, false);
    this.worldWolfRig.root.position.set(18.6, WORLD_VOXEL_SIZE, 16.8);
    this.worldWolfRig.root.rotation.y = -0.6;
    this.worldWolfRig.setActiveClip('idle');
    this.playScene.add(this.worldWolfRig.root);

    const rpgDoc = this.getAsset('rpg_rig');
    this.vmRpgRig = new VoxelRigInstance(deepCloneDoc(rpgDoc), this.palette, this.mats, false);
    this.vmRpgRig.root.position.set(0.42, -0.22, -0.82);
    this.vmRpgRig.root.rotation.set(0.06, Math.PI + 0.16, 0);
    this.vmRpgRig.setActiveClip('idle');
    this.vmScene.add(this.vmRpgRig.root);
  }

  private getAsset(id: string): VoxelAssetDoc {
    return this.assets.find((a) => a.id === id) ?? this.assets[0];
  }

  public rebuildWorld(): void {
    this.physics.clear();
    for (const r of this.rockets) this.playScene.remove(r.mesh);
    this.rockets = [];
    for (const c of this.c4s) this.playScene.remove(c.mesh);
    this.c4s = [];
    for (const b of this.bullets) this.playScene.remove(b.mesh);
    this.bullets = [];
    this.pendingBarrelBlasts = [];
    this.lastDestroyCount = 0;
    this.hp = this.maxHp;
    this.damageFlash = 0;
    this.lastFallDamage = 0;
    this.peakFallSpeed = 0;

    buildTestSandboxWorld(this.world);
    this.px = 14.0;
    this.pz = 25.0;
    this.py = this.world.getSupportY(this.px, this.pz, 10);
    this.vx = this.vy = this.vz = 0;
    this.yaw = -0.18;
    this.pitch = 0.04;
    this.emitSnap();
  }

  public async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen?.();
      }
    } catch {
      // Chrome Android blocks un-gestured fullscreen; next tap retries automatically
    }
    this.isFullscreen = Boolean(document.fullscreenElement);
    this.emitSnap();
  }

  // ===== PUBLIC UI API =====
  public setMode(mode: AppMode): void {
    this.audio.unlock();
    this.mode = mode;
    if (mode === 'editor') {
      if (document.pointerLockElement) document.exitPointerLock();
      this.loadEditorAsset(this.editorAssetId);
    } else {
      // Sync live edited assets right back into the Play world!
      this.spawnShowcaseRigs();
    }
    this.emitSnap();
  }

  public setTool(tool: ToolKind): void {
    this.audio.unlock();
    this.tool = tool;
    this.inspectInfo = null;
    this.emitSnap();
  }

  public setBuildPalette(paletteId: number): void {
    this.buildPaletteId = paletteId;
    this.emitSnap();
  }

  public setMobileMove(x: number, y: number): void {
    this.mobileMove.x = Math.max(-1, Math.min(1, x));
    this.mobileMove.y = Math.max(-1, Math.min(1, y));
  }

  public addLookDelta(dx: number, dy: number): void {
    const sens = this.mode === 'editor' ? 0.0085 : 0.0042;
    if (this.mode === 'editor') {
      this.editorOrbitYaw -= dx * sens;
      this.editorOrbitPitch = THREE.MathUtils.clamp(this.editorOrbitPitch + dy * sens, -0.35, 1.35);
      this.updateEditorCamera();
    } else {
      this.yaw -= dx * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.32, 1.32);
    }
  }

  public zoomEditor(delta: number): void {
    this.editorOrbitDist = THREE.MathUtils.clamp(this.editorOrbitDist + delta * 0.004, 1.6, 9.5);
    this.updateEditorCamera();
  }

  public jump(): void {
    this.audio.unlock();
    if (this.mode === 'play' && this.grounded) {
      this.vy = 7.4;
      this.grounded = false;
    }
  }

  public triggerPrimary(): void {
    this.audio.unlock();
    if (this.autoFsPending && !document.fullscreenElement) {
      this.autoFsPending = false;
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
    if (this.mode !== 'play' || this.fireCooldown > 0) return;

    if (this.tool === 'rpg') {
      this.fireRocket();
      this.fireCooldown = 0.52;
    } else if (this.tool === 'rifle') {
      this.fireBullet();
      this.fireCooldown = 0.11;
    } else if (this.tool === 'c4') {
      this.throwC4();
      this.fireCooldown = 0.35;
    } else if (this.tool === 'hammer') {
      this.swingHammer();
      this.fireCooldown = 0.22;
    } else if (this.tool === 'build') {
      this.placeVoxel();
      this.fireCooldown = 0.14;
    } else if (this.tool === 'inspect') {
      this.inspectVoxel();
      this.fireCooldown = 0.12;
    }
  }

  private fireBullet(): void {
    const { origin, dir } = this.getAimRay();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.04, 0.28),
      new THREE.MeshBasicMaterial({ color: '#ffe57f', toneMapped: false })
    );
    const spawn = origin.clone().addScaledVector(dir, 0.38);
    mesh.position.copy(spawn);
    mesh.lookAt(spawn.clone().add(dir));
    this.playScene.add(mesh);

    this.bullets.push({
      mesh,
      pos: spawn,
      vel: dir.clone().multiplyScalar(86),
      life: 1.4,
    });
    this.screenShake = Math.min(1, this.screenShake + 0.045);
    this.audio.playBeep(260 + Math.random() * 90);
  }

  public detonateAllC4(): void {
    this.audio.unlock();
    if (this.c4s.length === 0) return;
    const list = [...this.c4s];
    this.c4s = [];
    for (const c of list) {
      this.playScene.remove(c.mesh);
      this.explodeAt(c.pos.x, c.pos.y, c.pos.z, 2.35, 14);
    }
    this.emitSnap();
  }

  // ===== WEAPONS & TEARDOWN DESTRUCTION =====
  private getAimRay(): { origin: THREE.Vector3; dir: THREE.Vector3 } {
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')).normalize();
    const origin = new THREE.Vector3(this.px, this.py + 1.55, this.pz);
    return { origin, dir };
  }

  private fireRocket(): void {
    const { origin, dir } = this.getAimRay();
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.42, 6).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#c93a2b', roughness: 0.45 })
    );
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.16, 6).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffcc33', toneMapped: false })
    );
    tip.position.z = 0.25;
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#ff8a24', toneMapped: false })
    );
    glow.position.z = -0.25;
    g.add(body, tip, glow);

    const spawn = origin.clone().addScaledVector(dir, 0.65);
    g.position.copy(spawn);
    g.lookAt(spawn.clone().add(dir));
    this.playScene.add(g);

    this.rockets.push({
      mesh: g,
      pos: spawn,
      vel: dir.clone().multiplyScalar(32),
      life: 3.5,
      smokeTimer: 0,
    });

    this.vmRpgRig.setActiveClip('fire');
    this.vmRpgFireTimer = 0.45;
    this.screenShake = Math.min(1, this.screenShake + 0.18);
    this.audio.playRocketLaunch();
  }

  private throwC4(): void {
    const { origin, dir } = this.getAimRay();
    const hit = this.world.raycast(origin, dir, 14);
    if (!hit) return;
    const s = WORLD_VOXEL_SIZE;
    const pos = new THREE.Vector3(
      (hit.wx + 0.5 + hit.nx * 0.65) * s,
      (hit.wy + 0.5 + hit.ny * 0.65) * s,
      (hit.wz + 0.5 + hit.nz * 0.65) * s
    );
    const g = new THREE.Group();
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.14),
      new THREE.MeshStandardMaterial({ color: '#3b4238', roughness: 0.7 })
    );
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#ff2b2b', toneMapped: false })
    );
    led.position.set(0.06, 0.05, 0.075);
    g.add(pack, led);
    g.position.copy(pos);
    g.lookAt(pos.clone().add(new THREE.Vector3(hit.nx, hit.ny, hit.nz)));
    this.playScene.add(g);

    this.c4s.push({ mesh: g, led, pos, age: 0, beepTimer: 0.1 });
    this.audio.playBeep(760);
    this.emitSnap();
  }

  private swingHammer(): void {
    const { origin, dir } = this.getAimRay();
    const hit = this.world.raycast(origin, dir, 7.5);
    if (!hit) return;
    const entry = this.palette.get(hit.paletteId);
    if (!entry || entry.isStaticAnchor) return;

    if (entry.material === 'explosive') {
      this.pendingBarrelBlasts.push({
        x: (hit.wx + 0.5) * WORLD_VOXEL_SIZE,
        y: (hit.wy + 0.5) * WORLD_VOXEL_SIZE,
        z: (hit.wz + 0.5) * WORLD_VOXEL_SIZE,
        delay: 0.02,
      });
      return;
    }

    const seeds: Array<[number, number, number]> = [];
    let destroyed = 0;
    const r = entry.material === 'glass' ? 2 : 1;
    for (let dy = -r; dy <= r; dy++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy + dz * dz > r * r + 0.5) continue;
          const tx = hit.wx + dx;
          const ty = hit.wy + dy;
          const tz = hit.wz + dz;
          const id = this.world.getVoxel(tx, ty, tz);
          if (id === 0) continue;
          const p = this.palette.get(id);
          if (!p || p.isStaticAnchor) continue;
          this.world.setVoxel(tx, ty, tz, 0, 0);
          destroyed++;
          if (destroyed <= 10) {
            this.physics.spawnVoxelShard(
              new THREE.Vector3((tx + 0.5) * WORLD_VOXEL_SIZE, (ty + 0.5) * WORLD_VOXEL_SIZE, (tz + 0.5) * WORLD_VOXEL_SIZE),
              p.hex,
              new THREE.Vector3((Math.random() - 0.5) * 4 + dir.x * 2, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 4 + dir.z * 2),
              0.12
            );
          }
          for (const [ox, oy, oz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
            if (this.world.getVoxel(tx + ox, ty + oy, tz + oz) !== 0) {
              seeds.push([tx + ox, ty + oy, tz + oz]);
            }
          }
        }
      }
    }

    if (destroyed > 0) {
      this.audio.playHammer(entry.material === 'glass');
      const clusters = this.world.extractFloatingClusters(seeds);
      for (const cl of clusters) {
        this.physics.spawnRigidCluster(cl, WORLD_VOXEL_SIZE, origin, 3);
      }
      this.world.rebuildAllDirty();
      this.lastDestroyCount += destroyed;
      this.screenShake = Math.min(1, this.screenShake + 0.08);
      this.emitSnap();
    }
  }

  private placeVoxel(): void {
    const { origin, dir } = this.getAimRay();
    const hit = this.world.raycast(origin, dir, 12);
    if (!hit) return;
    const tx = hit.wx + hit.nx;
    const ty = hit.wy + hit.ny;
    const tz = hit.wz + hit.nz;
    if (!this.world.inBounds(tx, ty, tz)) return;
    this.world.setVoxel(tx, ty, tz, this.buildPaletteId, 0);
    this.world.rebuildAllDirty();
    this.audio.playPlace();
    this.emitSnap();
  }

  private inspectVoxel(): void {
    const { origin, dir } = this.getAimRay();
    const hit = this.world.raycast(origin, dir, 25);
    if (!hit) {
      this.inspectInfo = null;
    } else {
      const p = this.palette.get(hit.paletteId);
      if (p) {
        this.inspectInfo = {
          x: hit.wx,
          y: hit.wy,
          z: hit.wz,
          name: p.name,
          hex: p.hex,
          material: p.material,
          strength: p.strength,
          scorch: this.world.getScorch(hit.wx, hit.wy, hit.wz),
        };
      }
    }
    this.audio.playBeep(1120);
    this.emitSnap();
  }

  /**
   * CORE TEARDOWN-STYLE EXPLOSION:
   * - Carves material-strength weighted 3D crater
   * - Triggers chain-reaction red barrels
   * - Adds soot/scorch ring around crater
   * - Runs BFS structural integrity collapse -> spawns spinning rigid-body voxel chunks!
   * - Spawns voxel shards, fiery flash, and rising smoke plumes!
   */
  public explodeAt(wx: number, wy: number, wz: number, radiusMeters = 1.95, blastForce = 12): void {
    const s = WORLD_VOXEL_SIZE;
    const cx = Math.floor(wx / s);
    const cy = Math.floor(wy / s);
    const cz = Math.floor(wz / s);
    const rVox = Math.ceil((radiusMeters * 1.6) / s);
    const seeds: Array<[number, number, number]> = [];
    const blastCenter = new THREE.Vector3(wx, wy, wz);
    let destroyed = 0;

    for (let dy = -rVox; dy <= rVox; dy++) {
      for (let dz = -rVox; dz <= rVox; dz++) {
        for (let dx = -rVox; dx <= rVox; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          const tz = cz + dz;
          if (!this.world.inBounds(tx, ty, tz)) continue;
          const id = this.world.getVoxel(tx, ty, tz);
          if (id === 0) continue;
          const p = this.palette.get(id);
          if (!p) continue;

          const distM = Math.hypot(dx, dy, dz) * s;
          if (p.isStaticAnchor) {
            // Leave ground intact, apply realistic charcoal scorch mark!
            if (distM < radiusMeters * 1.35) {
              this.world.addScorch(tx, ty, tz, Math.round((1 - distM / (radiusMeters * 1.35)) * 11));
            }
            continue;
          }

          const effectiveR = radiusMeters / Math.max(0.35, Math.sqrt(p.strength));
          if (distM <= effectiveR) {
            this.world.setVoxel(tx, ty, tz, 0, 0);
            destroyed++;

            // Chain-reaction explosive barrels!
            if (p.material === 'explosive' && this.pendingBarrelBlasts.length < 10) {
              this.pendingBarrelBlasts.push({
                x: (tx + 0.5) * s,
                y: (ty + 0.5) * s,
                z: (tz + 0.5) * s,
                delay: 0.08 + Math.random() * 0.14,
              });
            }

            if (destroyed % 3 === 0 && destroyed < 95) {
              const out = new THREE.Vector3(dx + 0.1, dy + 0.5, dz + 0.1).normalize();
              this.physics.spawnVoxelShard(
                new THREE.Vector3((tx + 0.5) * s, (ty + 0.5) * s, (tz + 0.5) * s),
                p.hex,
                out.multiplyScalar(5 + Math.random() * 9),
                p.material === 'glass' ? 0.09 : 0.15
              );
            }
          } else if (distM <= effectiveR * 1.48) {
            // Scorch & collect structural collapse seeds
            const amt = Math.max(2, Math.round((1 - (distM - effectiveR) / (effectiveR * 0.48)) * 12));
            this.world.addScorch(tx, ty, tz, amt);
            if (distM <= effectiveR + s * 2.2) {
              seeds.push([tx, ty, tz]);
            }
          }
        }
      }
    }

    // BFS structural collapse: detach floating roofs, upper floors, watchtower tops!
    const clusters = this.world.extractFloatingClusters(seeds, 1600);
    for (const cl of clusters) {
      this.physics.spawnRigidCluster(cl, s, blastCenter, blastForce);
    }
    this.physics.wakeNear(blastCenter, radiusMeters * 2.8, blastForce * 0.85);

    this.world.rebuildAllDirty();
    this.lastDestroyCount += destroyed;

    // Fireball shards + smoke puffs + flash light + audio + screen shake
    this.physics.triggerFlash(blastCenter, 52);
    for (let i = 0; i < 14; i++) {
      this.physics.spawnVoxelShard(
        blastCenter.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6)),
        i % 2 === 0 ? '#ffae33' : '#ff5a1f',
        new THREE.Vector3((Math.random() - 0.5) * 14, Math.random() * 10 + 3, (Math.random() - 0.5) * 14),
        0.18 + Math.random() * 0.12,
        true
      );
    }
    for (let i = 0; i < 10; i++) {
      this.physics.spawnSmokePuff(
        blastCenter.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.8, (Math.random() - 0.5) * 1.2)),
        i % 3 === 0 ? '#3a3531' : '#736c66',
        0.42 + Math.random() * 0.25
      );
    }

    this.screenShake = Math.min(1, this.screenShake + 0.68);
    this.audio.playExplosion(Math.min(1.4, radiusMeters / 1.8));
    this.emitSnap();
  }

  // ===== EDITOR API (VOXELS + BONES + KEYFRAME ANIMATION) =====
  public loadEditorAsset(assetId: string): void {
    this.editorAssetId = assetId;
    const doc = this.getAsset(assetId);
    if (this.editorRig) {
      this.editorScene.remove(this.editorRig.root);
      this.editorRig.dispose();
    }
    this.editorRig = new VoxelRigInstance(deepCloneDoc(doc), this.palette, this.mats, this.editorShowBones);
    this.editorScene.add(this.editorRig.root);

    this.editorBoneId = doc.bones.find((b) => b.voxels.length > 0)?.id ?? doc.bones[0]?.id ?? '';
    this.editorClipId = doc.clips[0]?.id ?? '';
    this.editorTime = 0;
    this.editorRig.setSelectedBone(this.editorBoneId);
    this.editorRig.setActiveClip(this.editorClipId);
    this.editorTarget.set(doc.kind === 'weapon' ? 0.25 : 0.45, doc.kind === 'weapon' ? 0 : doc.kind === 'creature' ? 0.65 : 1.08, 0);
    this.editorOrbitDist = doc.kind === 'weapon' ? 2.2 : doc.kind === 'creature' ? 3.5 : 4.9;
    this.undoStack = [];
    this.redoStack = [];
    this.updateEditorCamera();
    this.emitSnap();
  }

  public setEditorTab(tab: EditorTab): void {
    this.editorTab = tab;
    if (tab === 'rig' && !this.editorShowBones) {
      this.editorShowBones = true;
      this.editorRig?.setShowSkeleton(true);
    }
    this.emitSnap();
  }

  public setEditorBone(boneId: string): void {
    this.editorBoneId = boneId;
    this.editorRig?.setSelectedBone(boneId);
    this.emitSnap();
  }

  public setEditorPaintTool(t: EditorPaintTool): void {
    this.editorPaintTool = t;
    this.emitSnap();
  }

  public setEditorColor(hex: string, mat?: VoxelMaterialKind): void {
    this.editorColorHex = hex;
    if (mat) this.editorMaterial = mat;
    this.emitSnap();
  }

  public setEditorMaterial(mat: VoxelMaterialKind): void {
    this.editorMaterial = mat;
    this.emitSnap();
  }

  public setEditorSymmetryX(v: boolean): void {
    this.editorSymmetryX = v;
    this.emitSnap();
  }

  public setEditorShowBones(v: boolean): void {
    this.editorShowBones = v;
    this.editorRig?.setShowSkeleton(v);
    this.emitSnap();
  }

  public setEditorClip(clipId: string): void {
    this.editorClipId = clipId;
    this.editorTime = 0;
    this.editorRig?.setActiveClip(clipId);
    this.emitSnap();
  }

  public setEditorPlaying(playing: boolean): void {
    this.editorPlaying = playing;
    this.emitSnap();
  }

  public setEditorSpeed(speed: number): void {
    this.editorSpeed = Math.max(0.2, Math.min(2.5, speed));
    this.emitSnap();
  }

  public setEditorTime(t: number): void {
    const clip = this.editorRig?.getActiveClip();
    if (!clip) return;
    this.editorTime = Math.max(0, Math.min(clip.duration, t));
    this.editorPlaying = false;
    this.editorRig?.applyClipTime(clip.id, this.editorTime);
    this.emitSnap();
  }

  private pushUndo(): void {
    if (!this.editorRig) return;
    this.undoStack.push(JSON.stringify(this.editorRig.doc));
    if (this.undoStack.length > 30) this.undoStack.shift();
    this.redoStack = [];
  }

  private commitEditorDocToLibrary(): void {
    if (!this.editorRig) return;
    const idx = this.assets.findIndex((a) => a.id === this.editorAssetId);
    if (idx >= 0) this.assets[idx] = deepCloneDoc(this.editorRig.doc);
    this.editorSavedAt = saveAssetsToStorage(this.assets, this.palette);
  }

  public captureFullPose(): void {
    if (!this.editorRig) return;
    this.pushUndo();
    this.editorRig.captureFullPoseAt(this.editorClipId, this.editorTime);
    this.commitEditorDocToLibrary();
    this.audio.playBeep(1040);
    this.emitSnap();
  }

  public smoothBakeCurrentClip(): void {
    if (!this.editorRig) return;
    this.pushUndo();
    this.editorRig.smoothBakeClip(this.editorClipId, 0.05);
    this.commitEditorDocToLibrary();
    this.audio.playBeep(1320);
    this.emitSnap();
  }

  public stepEditorFrame(deltaFrames: number): void {
    const clip = this.editorRig?.getActiveClip();
    if (!clip) return;
    this.editorPlaying = false;
    const next = Math.round((this.editorTime + deltaFrames * 0.05) * 20) / 20;
    this.editorTime = Math.max(0, Math.min(clip.duration, next));
    this.editorRig?.applyClipTime(clip.id, this.editorTime);
    this.emitSnap();
  }

  public resetAssetsToDefaults(): void {
    clearSavedAssets();
    this.assets = createDefaultAssets();
    this.editorSavedAt = null;
    this.loadEditorAsset(this.editorAssetId);
    this.spawnShowcaseRigs();
    this.emitSnap();
  }

  public editorUndo(): void {
    if (!this.editorRig || this.undoStack.length === 0) return;
    this.redoStack.push(JSON.stringify(this.editorRig.doc));
    const prev = JSON.parse(this.undoStack.pop()!) as VoxelAssetDoc;
    this.editorRig.doc = prev;
    this.editorRig.rebuildAllBones();
    this.editorRig.applyClipTime(this.editorClipId, this.editorTime);
    this.commitEditorDocToLibrary();
    this.emitSnap();
  }

  public editorRedo(): void {
    if (!this.editorRig || this.redoStack.length === 0) return;
    this.undoStack.push(JSON.stringify(this.editorRig.doc));
    const next = JSON.parse(this.redoStack.pop()!) as VoxelAssetDoc;
    this.editorRig.doc = next;
    this.editorRig.rebuildAllBones();
    this.editorRig.applyClipTime(this.editorClipId, this.editorTime);
    this.commitEditorDocToLibrary();
    this.emitSnap();
  }

  /** Edit selected bone's transform directly & auto-update keyframe at current time! */
  public setEditorBonePose(rotDeg: Vec3Tuple, posVox: Vec3Tuple): void {
    if (!this.editorRig) return;
    const br = this.editorRig.bones.get(this.editorBoneId);
    if (!br) return;
    this.editorPlaying = false;
    this.editorRig.setBoneTransform(br, rotDeg, posVox);
    this.editorRig.updateSkeletonOverlay();
    this.upsertKeyframe(this.editorBoneId, this.editorTime, rotDeg, posVox);
    this.commitEditorDocToLibrary();
    this.emitSnap();
  }

  public setEditorBonePivot(pivot: Vec3Tuple): void {
    if (!this.editorRig) return;
    const bone = this.editorRig.doc.bones.find((b) => b.id === this.editorBoneId);
    if (!bone) return;
    this.pushUndo();
    bone.pivot = [pivot[0], pivot[1], pivot[2]];
    this.editorRig.rebuildAllBones();
    this.editorRig.applyClipTime(this.editorClipId, this.editorTime);
    this.commitEditorDocToLibrary();
    this.emitSnap();
  }

  public addOrUpdateKeyframe(): void {
    if (!this.editorRig) return;
    const br = this.editorRig.bones.get(this.editorBoneId);
    if (!br) return;
    this.pushUndo();
    this.upsertKeyframe(this.editorBoneId, this.editorTime, br.currentRot, br.currentPos);
    this.commitEditorDocToLibrary();
    this.audio.playBeep(980);
    this.emitSnap();
  }

  public deleteKeyframeAtCurrentTime(): void {
    if (!this.editorRig) return;
    const clip = this.editorRig.doc.clips.find((c) => c.id === this.editorClipId);
    if (!clip) return;
    const track = clip.tracks.find((t) => t.boneId === this.editorBoneId);
    if (!track) return;
    this.pushUndo();
    track.keys = track.keys.filter((k) => Math.abs(k.time - this.editorTime) > 0.04);
    this.editorRig.applyClipTime(this.editorClipId, this.editorTime);
    this.commitEditorDocToLibrary();
    this.emitSnap();
  }

  private upsertKeyframe(boneId: string, time: number, rot: Vec3Tuple, pos: Vec3Tuple): void {
    if (!this.editorRig) return;
    const clip = this.editorRig.doc.clips.find((c) => c.id === this.editorClipId);
    if (!clip) return;
    let track = clip.tracks.find((t) => t.boneId === boneId);
    if (!track) {
      track = { boneId, keys: [] };
      clip.tracks.push(track);
    }
    const tRounded = Math.round(time * 20) / 20;
    const existing = track.keys.find((k) => Math.abs(k.time - tRounded) <= 0.04);
    const keyRot: Vec3Tuple = [Math.round(rot[0]), Math.round(rot[1]), Math.round(rot[2])];
    const keyPos: Vec3Tuple = [Math.round(pos[0] * 10) / 10, Math.round(pos[1] * 10) / 10, Math.round(pos[2] * 10) / 10];
    if (existing) {
      existing.rot = keyRot;
      existing.pos = keyPos;
    } else {
      track.keys.push({ time: tRounded, rot: keyRot, pos: keyPos });
      track.keys.sort((a, b) => a.time - b.time);
    }
  }

  public exportEditorJson(): string {
    if (!this.editorRig) return '{}';
    return JSON.stringify(
      {
        customPalette: this.palette.exportCustom(),
        asset: this.editorRig.doc,
      },
      null,
      2
    );
  }

  public importEditorJson(raw: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(raw);
      const doc: VoxelAssetDoc = parsed.asset ?? parsed;
      if (!doc || !Array.isArray(doc.bones) || !Array.isArray(doc.clips)) {
        return { ok: false, error: 'Неверная структура JSON (нужны bones и clips).' };
      }
      if (Array.isArray(parsed.customPalette)) {
        for (const c of parsed.customPalette) {
          this.palette.register(c.id, c.hex, c.hex, c.material);
        }
      }
      this.pushUndo();
      const idx = this.assets.findIndex((a) => a.id === this.editorAssetId);
      if (idx >= 0) this.assets[idx] = doc;
      this.loadEditorAsset(doc.id);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String(err) };
    }
  }

  /** Handle tap/click on the 3D Editor canvas (select joint sphere OR paint/add/erase voxel on any bone!) */
  public handleEditorClick(clientX: number, clientY: number): void {
    if (this.mode !== 'editor' || !this.editorRig) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.ndc, this.editorCam);

    // 1. Check joint pivot spheres first in Rig tab
    if (this.editorTab === 'rig' && this.editorShowBones) {
      const markers = this.editorRig.boneOrder.map((b) => b.jointMarker);
      const jHits = this.raycaster.intersectObjects(markers, false);
      if (jHits.length > 0) {
        const bid = jHits[0].object.userData.boneId as string;
        this.setEditorBone(bid);
        this.audio.playBeep(920);
        return;
      }
    }

    // 2. Raycast voxel meshes
    const hits = this.raycaster.intersectObjects(this.editorRig.getRaycastTargets(), false);
    if (hits.length === 0) return;
    const h = hits[0];
    const hitBoneId = (h.object.userData.boneId as string) || this.editorBoneId;
    const normal = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize() : new THREE.Vector3(0, 1, 0);
    const eps = this.editorRig.doc.voxelSize * 0.25;

    if (this.editorTab === 'rig') {
      this.setEditorBone(hitBoneId);
      this.audio.playBeep(780);
      return;
    }

    const samplePt =
      this.editorPaintTool === 'add'
        ? h.point.clone().addScaledVector(normal, eps)
        : h.point.clone().addScaledVector(normal, -eps);

    const vox = this.editorRig.worldToBoneVoxel(hitBoneId, samplePt);
    if (!vox) return;
    const bone = this.editorRig.doc.bones.find((b) => b.id === hitBoneId);
    if (!bone) return;

    const applyToBone = (x: number, y: number, z: number, palId: number) => {
      const idx = bone.voxels.findIndex((t) => t[0] === x && t[1] === y && t[2] === z);
      if (palId === 0) {
        if (idx >= 0) bone.voxels.splice(idx, 1);
      } else if (idx >= 0) {
        bone.voxels[idx] = [x, y, z, palId];
      } else {
        bone.voxels.push([x, y, z, palId]);
      }
    };

    if (this.editorPaintTool === 'pick') {
      const found = bone.voxels.find((t) => t[0] === vox[0] && t[1] === vox[1] && t[2] === vox[2]);
      if (found) {
        const entry = this.palette.get(found[3]);
        if (entry) {
          this.editorColorHex = entry.hex;
          this.editorMaterial = entry.material;
          this.editorBoneId = hitBoneId;
          this.editorRig.setSelectedBone(hitBoneId);
          this.audio.playBeep(1160);
          this.emitSnap();
        }
      }
      return;
    }

    this.pushUndo();
    const targetPal = this.editorPaintTool === 'erase' ? 0 : this.palette.getOrAdd(this.editorColorHex, this.editorMaterial);
    applyToBone(vox[0], vox[1], vox[2], targetPal);

    if (this.editorSymmetryX) {
      // Mirror across bone local X center (-x - 1 or -x)
      const mx = -vox[0] - 1;
      if (mx !== vox[0]) applyToBone(mx, vox[1], vox[2], targetPal);
    }

    this.editorBoneId = hitBoneId;
    this.editorRig.rebuildBoneMesh(hitBoneId);
    this.commitEditorDocToLibrary();
    this.audio.playPlace();
    this.emitSnap();
  }

  private updateEditorCamera(): void {
    const cx = this.editorTarget.x + Math.sin(this.editorOrbitYaw) * Math.cos(this.editorOrbitPitch) * this.editorOrbitDist;
    const cy = this.editorTarget.y + Math.sin(this.editorOrbitPitch) * this.editorOrbitDist;
    const cz = this.editorTarget.z + Math.cos(this.editorOrbitYaw) * Math.cos(this.editorOrbitPitch) * this.editorOrbitDist;
    this.editorCam.position.set(cx, Math.max(0.25, cy), cz);
    this.editorCam.lookAt(this.editorTarget);
  }

  // ===== MAIN LOOP =====
  private tick = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    if (this.hidden || this.contextLost) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.mode === 'play') {
      this.updatePlay(dt);
      this.renderPlay();
    } else {
      if (this.editorRig && this.editorPlaying) {
        this.editorRig.update(dt, this.editorSpeed);
        this.editorTime = this.editorRig.getAnimTime();
      }
      this.renderer.clear();
      this.renderer.render(this.editorScene, this.editorCam);
    }

    this.snapTimer += dt;
    if (this.snapTimer >= (this.mode === 'editor' ? 0.12 : 0.2)) {
      this.snapTimer = 0;
      this.emitSnap();
    }
  };

  private updatePlay(dt: number): void {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 2.8);

    // 1. Player movement
    const fwdIn = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) + this.mobileMove.y;
    const strIn = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) + this.mobileMove.x;
    const spd = this.keys.has('ShiftLeft') ? 9.5 : 6.2;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const moveDir = new THREE.Vector3().addScaledVector(fwd, fwdIn).addScaledVector(right, strIn);
    if (moveDir.lengthSq() > 1) moveDir.normalize();

    this.vx = THREE.MathUtils.lerp(this.vx, moveDir.x * spd, Math.min(1, dt * 14));
    this.vz = THREE.MathUtils.lerp(this.vz, moveDir.z * spd, Math.min(1, dt * 14));

    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.9);

    const nx = THREE.MathUtils.clamp(this.px + this.vx * dt, 1.5, this.world.sx * WORLD_VOXEL_SIZE - 1.5);
    const nz = THREE.MathUtils.clamp(this.pz + this.vz * dt, 1.5, this.world.sz * WORLD_VOXEL_SIZE - 1.5);
    const isBlocked = (wx: number, wz: number): boolean => {
      if (
        this.world.isSolidAtWorld(wx, this.py + 0.55, wz) ||
        this.world.isSolidAtWorld(wx, this.py + 1.3, wz)
      ) {
        return true;
      }
      // Solid voxel collision against animated Soldier & Wolf rigs!
      if (
        this.worldSoldierRig?.isSolidAtWorld(wx, this.py + 0.7, wz, 0.24) ||
        this.worldSoldierRig?.isSolidAtWorld(wx, this.py + 1.3, wz, 0.24) ||
        this.worldWolfRig?.isSolidAtWorld(wx, this.py + 0.55, wz, 0.24)
      ) {
        return true;
      }
      // Solid collision against fallen rigid-body debris chunks!
      if (this.physics.isPointInsideDebris(wx, this.py + 0.65, wz, 0.26)) {
        return true;
      }
      return false;
    };
    if (!isBlocked(nx, this.pz)) this.px = nx;
    if (!isBlocked(this.px, nz)) this.pz = nz;

    this.vy -= 19.5 * dt;
    if (this.vy < -this.peakFallSpeed) this.peakFallSpeed = -this.vy;
    this.py += this.vy * dt;
    const supportY = this.world.getSupportY(this.px, this.pz, this.py + 0.45);
    if (this.py <= supportY) {
      this.py = supportY;
      // Real fall damage on hard landings!
      if (!this.grounded && this.peakFallSpeed > 11.2) {
        const dmg = Math.min(80, Math.round((this.peakFallSpeed - 10.2) * 5.2));
        this.hp = Math.max(0, this.hp - dmg);
        this.lastFallDamage = dmg;
        this.damageFlash = 0.72;
        this.screenShake = Math.min(1, this.screenShake + 0.35);
        this.audio.playHammer(false);
        this.emitSnap();
      }
      this.vy = 0;
      this.peakFallSpeed = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // 2. Camera with subtle blast shake
    const sx = (Math.random() - 0.5) * this.screenShake * 0.22;
    const sy = (Math.random() - 0.5) * this.screenShake * 0.22;
    this.playCam.position.set(this.px + sx, this.py + 1.55 + sy, this.pz);
    this.playCam.rotation.order = 'YXZ';
    this.playCam.rotation.set(this.pitch, this.yaw, 0);

    // 3. Hover wireframe highlight for aimed voxel
    const { origin, dir } = this.getAimRay();
    const hit: VoxelHit | null = this.world.raycast(origin, dir, this.tool === 'hammer' ? 7.5 : 32);
    if (hit && (this.tool === 'hammer' || this.tool === 'build' || this.tool === 'inspect')) {
      const tx = this.tool === 'build' ? hit.wx + hit.nx : hit.wx;
      const ty = this.tool === 'build' ? hit.wy + hit.ny : hit.wy;
      const tz = this.tool === 'build' ? hit.wz + hit.nz : hit.wz;
      this.hoverBox.position.set((tx + 0.5) * WORLD_VOXEL_SIZE, (ty + 0.5) * WORLD_VOXEL_SIZE, (tz + 0.5) * WORLD_VOXEL_SIZE);
      (this.hoverBox.material as THREE.LineBasicMaterial).color.setHex(
        this.tool === 'build' ? 0x5ceeff : this.tool === 'inspect' ? 0x8eff7a : 0xffe066
      );
      this.hoverBox.visible = true;
    } else {
      this.hoverBox.visible = false;
    }

    // 4A. Physical Rockets with 5-point SWEPT CROSS VOLUME (radius = 0.20m — CANNOT squeeze through 1-voxel 0.25m slit!)
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      const stepDist = r.vel.length() * dt;
      const rDir = r.vel.clone().normalize();
      const right = new THREE.Vector3(1, 0, 0);
      if (Math.abs(rDir.x) > 0.8) right.set(0, 0, 1);
      right.cross(rDir).normalize();
      const up = new THREE.Vector3().crossVectors(rDir, right).normalize();
      const rad = 0.19; // blocks cleanly on 1-voxel slit!
      const offsets = [
        new THREE.Vector3(0, 0, 0),
        right.clone().multiplyScalar(rad),
        right.clone().multiplyScalar(-rad),
        up.clone().multiplyScalar(rad),
        up.clone().multiplyScalar(-rad),
      ];
      let rh: VoxelHit | null = null;
      for (const off of offsets) {
        const probe = this.world.raycast(r.pos.clone().add(off), rDir, stepDist + 0.22);
        if (probe && (!rh || probe.distance < rh.distance)) rh = probe;
      }
      if (rh || r.life <= 0) {
        const hitPt = rh
          ? new THREE.Vector3((rh.wx + 0.5) * WORLD_VOXEL_SIZE, (rh.wy + 0.5) * WORLD_VOXEL_SIZE, (rh.wz + 0.5) * WORLD_VOXEL_SIZE)
          : r.pos;
        this.playScene.remove(r.mesh);
        this.rockets.splice(i, 1);
        this.explodeAt(hitPt.x, hitPt.y, hitPt.z, 1.95, 13);
        continue;
      }
      r.pos.addScaledVector(r.vel, dt);
      r.mesh.position.copy(r.pos);
      r.smokeTimer -= dt;
      if (r.smokeTimer <= 0) {
        r.smokeTimer = 0.025;
        this.physics.spawnSmokePuff(r.pos.clone(), '#dcd6ce', 0.16);
      }
    }

    // 4B. Fast sub-voxel Rifle Bullets (thin single ray — CAN fly cleanly through a 1-voxel slit!)
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      const stepDist = b.vel.length() * dt;
      const bDir = b.vel.clone().normalize();
      const bh = this.world.raycast(b.pos, bDir, stepDist + 0.08);
      if (bh || b.life <= 0) {
        if (bh) {
          const p = this.palette.get(bh.paletteId);
          const hp = new THREE.Vector3((bh.wx + 0.5) * WORLD_VOXEL_SIZE, (bh.wy + 0.5) * WORLD_VOXEL_SIZE, (bh.wz + 0.5) * WORLD_VOXEL_SIZE);
          if (p?.material === 'explosive') {
            this.pendingBarrelBlasts.push({ x: hp.x, y: hp.y, z: hp.z, delay: 0.02 });
          } else if (p && !p.isStaticAnchor && (p.material === 'glass' || p.material === 'foliage')) {
            this.world.setVoxel(bh.wx, bh.wy, bh.wz, 0, 0);
            this.world.rebuildAllDirty();
            this.lastDestroyCount++;
            this.audio.playHammer(p.material === 'glass');
            for (let k = 0; k < 5; k++) {
              this.physics.spawnVoxelShard(
                hp,
                p.hex,
                new THREE.Vector3((Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4),
                0.08
              );
            }
          } else if (p) {
            this.world.addScorch(bh.wx, bh.wy, bh.wz, 3);
            this.world.rebuildAllDirty();
            for (let k = 0; k < 3; k++) {
              this.physics.spawnVoxelShard(
                hp.clone().addScaledVector(new THREE.Vector3(bh.nx, bh.ny, bh.nz), 0.16),
                p.material === 'metal' ? '#ffd166' : p.hex,
                new THREE.Vector3(bh.nx * 3 + (Math.random() - 0.5) * 3, Math.random() * 2.5, bh.nz * 3 + (Math.random() - 0.5) * 3),
                0.07,
                p.material === 'metal'
              );
            }
          }
        }
        (b.mesh.material as THREE.Material).dispose();
        b.mesh.geometry.dispose();
        this.playScene.remove(b.mesh);
        this.bullets.splice(i, 1);
        continue;
      }
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);
    }

    // 5. Sticky C4 blink
    for (const c of this.c4s) {
      c.age += dt;
      c.beepTimer -= dt;
      const blink = Math.sin(c.age * 14) > 0;
      (c.led.material as THREE.MeshBasicMaterial).color.setHex(blink ? 0xff2b2b : 0x420a0a);
      if (c.beepTimer <= 0) {
        c.beepTimer = 1.0;
        this.audio.playBeep(820);
      }
    }

    // 6. Chain-reaction barrels
    for (let i = this.pendingBarrelBlasts.length - 1; i >= 0; i--) {
      this.pendingBarrelBlasts[i].delay -= dt;
      if (this.pendingBarrelBlasts[i].delay <= 0) {
        const b = this.pendingBarrelBlasts.splice(i, 1)[0];
        this.explodeAt(b.x, b.y, b.z, 2.25, 14);
      }
    }

    // 7. Physics, shards, smoke
    this.physics.update(dt, this.world);

    // 8. Live rigged animations in Play courtyard
    this.worldSoldierRig.update(dt, 1);
    this.worldWolfRig.update(dt, 1);
    if (this.vmRpgFireTimer > 0) {
      this.vmRpgFireTimer -= dt;
      if (this.vmRpgFireTimer <= 0) this.vmRpgRig.setActiveClip('idle');
    }
    this.vmRpgRig.update(dt, 1);
    this.vmRpgRig.root.visible = this.tool === 'rpg';
  }

  private renderPlay(): void {
    this.renderer.clear();
    this.renderer.render(this.playScene, this.playCam);
    if (this.tool === 'rpg') {
      this.renderer.clearDepth();
      this.renderer.render(this.vmScene, this.vmCam);
    }
  }

  private emitSnap(): void {
    const clip = this.editorRig?.getActiveClip() ?? null;
    const br = this.editorRig?.bones.get(this.editorBoneId) ?? null;
    const track = clip?.tracks.find((t) => t.boneId === this.editorBoneId) ?? null;
    const hasKey = Boolean(track?.keys.some((k) => Math.abs(k.time - this.editorTime) <= 0.04));
    const totalKeys = clip ? clip.tracks.reduce((sum, tr) => sum + tr.keys.length, 0) : 0;

    this.onSnap({
      mode: this.mode,
      tool: this.tool,
      fps: this.fps,
      hp: this.hp,
      maxHp: this.maxHp,
      damageFlash: this.damageFlash,
      lastFallDamage: this.lastFallDamage,
      isFullscreen: this.isFullscreen,
      voxelCount: this.world.getVoxelCount(),
      activeChunks: this.world.getActiveChunkCount(),
      debrisCount: this.physics.getDebrisCount(),
      c4Count: this.c4s.length,
      lastDestroyCount: this.lastDestroyCount,
      buildPaletteId: this.buildPaletteId,
      buildMaterial: this.palette.get(this.buildPaletteId)?.material ?? 'brick',
      inspectInfo: this.inspectInfo,
      pointerLocked: this.pointerLocked,
      contextLost: this.contextLost,
      editorTab: this.editorTab,
      editorAssetId: this.editorAssetId,
      editorAssetList: this.assets.map((a) => ({ id: a.id, name: a.name, kind: a.kind })),
      editorBoneId: this.editorBoneId,
      editorBones: (this.editorRig?.doc.bones ?? []).map((b) => ({
        id: b.id,
        name: b.name,
        parentId: b.parentId,
        pivot: b.pivot,
        voxelCount: b.voxels.length,
      })),
      editorPaintTool: this.editorPaintTool,
      editorColorHex: this.editorColorHex,
      editorMaterial: this.editorMaterial,
      editorSymmetryX: this.editorSymmetryX,
      editorShowBones: this.editorShowBones,
      editorClipId: this.editorClipId,
      editorClips: (this.editorRig?.doc.clips ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        duration: c.duration,
        loop: c.loop,
      })),
      editorClipDuration: clip?.duration ?? 1,
      editorTime: this.editorTime,
      editorPlaying: this.editorPlaying,
      editorSpeed: this.editorSpeed,
      editorBoneRot: br ? [...br.currentRot] : [0, 0, 0],
      editorBonePos: br ? [...br.currentPos] : [0, 0, 0],
      editorHasKeyAtTime: hasKey,
      editorKeyframeTimes: track ? track.keys.map((k) => k.time) : [],
      editorTotalKeys: totalKeys,
      editorSavedAt: this.editorSavedAt,
      editorCanUndo: this.undoStack.length > 0,
      editorCanRedo: this.redoStack.length > 0,
      editorVoxelTotal: this.editorRig?.getTotalVoxels() ?? 0,
    });
  }

  // ===== EVENTS =====
  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    const aspect = w / h;
    this.playCam.aspect = aspect;
    this.playCam.updateProjectionMatrix();
    this.vmCam.aspect = aspect;
    this.vmCam.updateProjectionMatrix();
    this.editorCam.aspect = aspect;
    this.editorCam.updateProjectionMatrix();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
    this.keys.add(e.code);
    if (e.code === 'Space') this.jump();
    if (e.code === 'Digit1') this.setTool('rpg');
    if (e.code === 'Digit2') this.setTool('rifle');
    if (e.code === 'Digit3') this.setTool('c4');
    if (e.code === 'Digit4') this.setTool('hammer');
    if (e.code === 'Digit5') this.setTool('build');
    if (e.code === 'Digit6') this.setTool('inspect');
    if (e.code === 'KeyE') this.setMode(this.mode === 'play' ? 'editor' : 'play');
    if (e.code === 'KeyR' && this.mode === 'play') this.rebuildWorld();
  };

  private handleFullscreenChange = (): void => {
    this.isFullscreen = Boolean(document.fullscreenElement);
    this.emitSnap();
  };

  private handleOrientation = (): void => {
    const isLandscape = window.innerWidth > window.innerHeight;
    if (isLandscape && !document.fullscreenElement && window.matchMedia?.('(pointer: coarse)').matches) {
      this.autoFsPending = true;
      document.documentElement.requestFullscreen?.().catch(() => {
        // Will trigger smoothly on next user tap!
      });
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitSnap();
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.mode === 'play' && this.pointerLocked) {
      this.addLookDelta(e.movementX, e.movementY);
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.target !== this.renderer.domElement) return;
    this.audio.unlock();
    if (this.mode !== 'play') return;
    if (e.button === 2) {
      this.detonateAllC4();
      return;
    }
    if (!this.pointerLocked && !window.matchMedia('(pointer: coarse)').matches) {
      this.renderer.domElement.requestPointerLock?.();
    }
    this.triggerPrimary();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleVisibility = (): void => {
    this.hidden = document.hidden;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.emitSnap();
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.emitSnap();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('visibilitychange', this.handleVisibility);
    document.addEventListener('fullscreenchange', this.handleFullscreenChange);
    window.addEventListener('orientationchange', this.handleOrientation);
    const el = this.renderer.domElement;
    el.addEventListener('mousemove', this.handleMouseMove);
    el.addEventListener('mousedown', this.handleMouseDown);
    el.addEventListener('contextmenu', this.handleContextMenu);
    el.addEventListener('webglcontextlost', this.handleContextLost);
    el.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    document.removeEventListener('fullscreenchange', this.handleFullscreenChange);
    window.removeEventListener('orientationchange', this.handleOrientation);
    const el = this.renderer.domElement;
    el.removeEventListener('mousemove', this.handleMouseMove);
    el.removeEventListener('mousedown', this.handleMouseDown);
    el.removeEventListener('contextmenu', this.handleContextMenu);
    el.removeEventListener('webglcontextlost', this.handleContextLost);
    el.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.world.dispose();
    this.physics.dispose();
    this.worldSoldierRig?.dispose();
    this.worldWolfRig?.dispose();
    this.vmRpgRig?.dispose();
    this.editorRig?.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (el.parentNode) el.parentNode.removeChild(el);
  }
}
