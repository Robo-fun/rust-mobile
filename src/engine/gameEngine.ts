import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio/soundEngine';
import { animateAnimalRig, disposeAnimalTextures } from '../entities/animalRig';
import {
  AnimalEntity,
  BotEntity,
  shouldBotAttackPlayer,
  spawnAiBases,
  spawnAnimals,
  spawnBots,
} from '../entities/animalsAndAi';
import { WorldEventsController } from '../entities/events';
import {
  BradleyApc,
  OceanShark,
  createBradleyEliteCrates,
  spawnBradleyApc,
  spawnOceanSharks,
} from '../entities/bosses';
import {
  VEHICLE_SPECS,
  VehicleEntity,
  createVehicleEntity,
  spawnWorldVehicles,
  updateVehiclePhysics,
} from '../systems/vehicles';
import { type ShopOffer } from '../ui/ShopModal';
import {
  buildBuildingGeometry,
  buildDeployableMesh,
  buildLowPolyExplosiveMesh,
  createBuildingTierMaterial,
} from '../entities/proceduralModels';
import {
  buildViewModelRig,
  createViewModelAnimState,
  disposeViewModelTextures,
  updateViewModelRig,
  type ViewModelRig,
} from '../entities/viewModelRig';
import {
  tryBuildGlbViewModel,
  updateGlbViewModel,
  type GlbViewModelRig,
} from '../entities/glbViewModel';
import { cloneNormalizedModel, preloadGameAssets } from './assetLoader';
import { getDefaultBlueprints, getItem } from '../items/itemDb';
import { getRecipeById } from '../items/recipes';
import { TECH_TREE_NODES } from '../items/techTree';
import { deleteWorld, loadWorld, saveWorld } from '../storage/saveManager';
import {
  calculateRaidDamage,
  calculateUpkeepCost,
  createBuildingPiece,
  findUnstablePieces,
  getUpgradeCost,
  isSoftSideHit,
  recalculateStability,
  snapBuildingPlacement,
} from '../systems/building';
import { appendCombatLog, calculateHitDamage, getRecoilStep } from '../systems/combat';
import { computeElectricPower, tickRecycler, tickSmelter } from '../systems/craftingAndSmelting';
import {
  addItemToSlots,
  calculateArmorStats,
  countItem,
  removeItemFromSlots,
  splitSlot,
  transferSlot,
} from '../systems/inventoryUtils';
import { stepSurvival } from '../systems/survival';
import {
  BUILDING_TIER_MAX_HP,
  BuildingMaterialTier,
  BuildingPieceState,
  BuildingPieceType,
  CombatLogEntry,
  ContainerContext,
  CraftQueueEntry,
  DeathInfo,
  DeployableState,
  GamePhase,
  GameSettings,
  HitZone,
  HudSnapshot,
  InventorySlot,
  MapMarker,
  MonumentInfo,
  PlayerVitals,
  SaveData,
  WeatherType,
  WireConnection,
  WorldConfig,
} from '../types/game';
import { buildMonuments, type MonumentWalkable } from '../world/monuments';
import {
  buildMonumentInfos,
  findBeachSpawn,
  generateMonumentSites,
  getBiomeAt,
  getGridLabel,
  getTerrainHeight,
  MonumentSite,
  WATER_LEVEL,
  WORLD_SIZE,
} from '../world/terrainMath';
import { createProceduralTextures, ProceduralTexturePack } from '../world/textures';
import { buildProceduralWorld, WorldBuildResult } from '../world/worldBuilder';

const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'medium',
  shadows: true,
  viewDistance: 360,
  showFps: true,
  masterVolume: 0.7,
  muted: false,
  controlMode: 'auto',
  sensitivity: 1.0,
  invertY: false,
  hudScale: 1.0,
  hudOpacity: 0.85,
};

const DEFAULT_WORLD_CONFIG: WorldConfig = {
  seed: 2026,
  gatherRate: 2,
  difficulty: 'normal',
  botCount: 8,
  dayLength: '30',
  decayEnabled: true,
};

function createFreshVitals(): PlayerVitals {
  return {
    hp: 60,
    maxHp: 100,
    calories: 220,
    maxCalories: 500,
    hydration: 120,
    maxHydration: 250,
    temperature: 19,
    comfort: 0,
    radiation: 0,
    bleeding: 0,
    poison: 0,
    oxygen: 100,
    wet: 0,
  };
}

interface PlacedExplosive {
  id: string;
  kind: 'beancan' | 'satchel' | 'c4';
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  fuse: number;
  totalFuse: number;
  beepTimer: number;
  ledMat?: THREE.MeshBasicMaterial;
  ledFlash: number;
  dud?: boolean;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  ammoType: string;
  owner: 'player' | 'bot';
  life: number;
  isRocket?: boolean;
}

interface PooledParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

interface ActiveSweetSpot {
  nodeId: string;
  pos: THREE.Vector3;
  combo: number;
}

const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();

export class RustGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private torchLight: THREE.PointLight;
  private sound = new SoundEngine();
  private texPack: ProceduralTexturePack;
  private events = new WorldEventsController();

  private world: WorldBuildResult | null = null;
  private monumentGroup: THREE.Group | null = null;
  private monumentColliders: THREE.Box3[] = [];
  private monumentWalkables: MonumentWalkable[] = [];
  private rotatingBeacons: THREE.Object3D[] = [];
  private radiationZones: Array<{ x: number; z: number; radius: number; strength: number }> = [];
  private sites: MonumentSite[] = [];
  private monuments: MonumentInfo[] = [];

  // Dynamic groups
  private buildingGroup = new THREE.Group();
  private deployableGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private resourceGroup = new THREE.Group();
  private wireGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private buildingMeshes = new Map<string, THREE.Mesh>();
  private deployableMeshes = new Map<string, THREE.Group>();
  private buildingMats: Record<BuildingMaterialTier, THREE.MeshStandardMaterial>;
  private buildingGeos = new Map<BuildingPieceType, THREE.BufferGeometry>();

  // Ghost preview & sweet spot indicator
  private ghostMesh: THREE.Mesh;
  private ghostMatOk = new THREE.MeshBasicMaterial({ color: 0x2e86ff, transparent: true, opacity: 0.48, depthWrite: false });
  private ghostMatBad = new THREE.MeshBasicMaterial({ color: 0xe63b2e, transparent: true, opacity: 0.48, depthWrite: false });
  private sweetSpotXMesh: THREE.Mesh;
  private sweetSpotStarMesh: THREE.Mesh;
  private activeSweetSpot: ActiveSweetSpot | null = null;

  // Viewmodel (rendered on dedicated depth-cleared near=0.01 pass so ADS/walls never clip!)
  private viewModelScene = new THREE.Scene();
  private viewModelCamera!: THREE.PerspectiveCamera;
  private viewModelGroup = new THREE.Group();
  private viewModelItemId: string | null = null;
  private viewModelRig: ViewModelRig | null = null;
  private glbViewModel: GlbViewModelRig | null = null;
  private loadingAssets = true;
  private loadingProgress = 0;
  private loadingLabel = '';
  private documentHidden = false;
  private vmAnimState = createViewModelAnimState();
  private vmHemiLight!: THREE.HemisphereLight;
  private vmKeyLight!: THREE.DirectionalLight;
  private vmTorchLight!: THREE.PointLight;
  private vmRimLight!: THREE.PointLight;
  private swingAnim = 0;
  private swingDuration = 0.36;
  private recoilAnim = 0;
  private healAnimTimer = 0;
  private healAnimDur = 1.15;
  private reloadTotalDur = 1.6;
  private pendingLookX = 0;
  private pendingLookY = 0;
  private equipAnim = 0;
  private muzzleTimer = 0;
  private bobPhase = 0;

  // Pools
  private particles: PooledParticle[] = [];
  private projectiles: ActiveProjectile[] = [];
  private explosives: PlacedExplosive[] = [];
  private shellCasings: ShellCasing[] = [];
  private readonly casingGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.052, 6);
  private readonly casingMat = new THREE.MeshStandardMaterial({ color: 0xdfb14b, roughness: 0.3, metalness: 0.85, flatShading: true });

  // State
  private phase: GamePhase = 'title';
  private worldConfig: WorldConfig = { ...DEFAULT_WORLD_CONFIG };
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private timeOfDay = 10.5;
  private weather: WeatherType = 'clear';
  private weatherTimer = 180;
  private buildings: BuildingPieceState[] = [];
  private deployables: DeployableState[] = [];
  private wires: WireConnection[] = [];
  private animals: AnimalEntity[] = [];
  private bots: BotEntity[] = [];
  private vehicles: VehicleEntity[] = [];
  private activeVehicleId: string | null = null;
  private vehicleLiftInput = 0;
  private bradley: BradleyApc | null = null;
  private sharks: OceanShark[] = [];
  private vendorPositions: Array<{ x: number; y: number; z: number; kind: 'outpost' | 'bandit'; label: string }> = [];
  private shopKind: 'outpost' | 'bandit' | null = null;
  private wasInWater = false;
  private markers: MapMarker[] = [];
  private combatLog: CombatLogEntry[] = [];
  private notifications: Array<{ id: number; text: string; color: string; ts: number }> = [];
  private notifId = 1;

  // Player state
  private px = 0;
  private py = 10;
  private pz = 0;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private yaw = 0;
  private pitch = 0;
  private grounded = false;
  private altYawOffset = 0;
  private altLookActive = false;
  private isCrouching = false;
  private isSprinting = false;
  private isAutoRun = false;
  private isAds = false;
  private ridingAnimalId: string | null = null;
  private godMode = false;
  private noclip = false;
  private vitals: PlayerVitals = createFreshVitals();
  private inventory: (InventorySlot | null)[] = new Array(24).fill(null);
  private hotbar: (InventorySlot | null)[] = new Array(6).fill(null);
  private armor: (InventorySlot | null)[] = new Array(7).fill(null);
  private selectedHotbar = 0;
  private unlockedBlueprints = new Set<string>(getDefaultBlueprints());
  private favorites = new Set<string>(['bandage', 'stone_hatchet', 'stone_pickaxe', 'building_plan', 'hammer', 'campfire']);
  private craftQueue: CraftQueueEntry[] = [];
  private activeContainerId: string | null = null;
  private corpsePos: { x: number; z: number } | null = null;
  private deathInfo: DeathInfo | null = null;
  private codeLockPrompt: HudSnapshot['codeLockPrompt'] = null;
  private hitMarker: HudSnapshot['hitMarker'] = null;
  private damageFlash = 0;
  private screenShake = 0;
  private hitstopTimer = 0;
  private lastAttackerName: string | null = null;
  private lastDamageAt = 0;
  private lastSavedAt: number | null = null;
  private hasSave = false;
  private autoSaveTimer = 30;

  // Combat / tool state
  private buildPiece: BuildingPieceType = 'foundation';
  private buildRot = 0;
  private hammerMode: HudSnapshot['hammerMode'] = 'upgrade_wood';
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private sprayCount = 0;
  private wireSourceId: string | null = null;
  private footstepTimer = 0;

  // Input state
  private keys = new Set<string>();
  private mouseFireHeld = false;
  private mobileMove = { x: 0, y: 0 };
  private mobileFireHeld = false;
  private pointerLocked = false;
  private menuOpen = false;

  // Loop & GPU stability
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private isMobileDevice = false;
  private lastCanvasW = 0;
  private lastCanvasH = 0;
  private lastShadowSunAngle = -999;
  private lastShadowPx = -9999;
  private lastShadowPz = -9999;
  private _skyCol = new THREE.Color();
  private _skyTopCol = new THREE.Color();
  private _skyMidCol = new THREE.Color();
  private _sunsetCol = new THREE.Color('#FFBA7A');
  private _sunsetTopCol = new THREE.Color('#3F5999');
  private _sunDir = new THREE.Vector3();
  private _envTexture: THREE.Texture | null = null;
  private particleGeo: THREE.BoxGeometry;
  private lastTime = 0;
  private hudEmitTimer = 0;
  private fpsFrames = 0;
  private fpsClock = 0;
  private currentFps = 60;
  private titleOrbitAngle = 0;
  private simTimeSec = 0;
  private fallingTrees: Array<{ nodeId: string; timer: number; axis: THREE.Vector3 }> = [];

  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isMobileDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || window.innerWidth < 900);

    // Software WebGL guard
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileDevice,
      powerPreference: this.isMobileDevice ? 'default' : 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    const initDprCap = 1.5;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, initDprCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadows;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.lastCanvasW = container.clientWidth || window.innerWidth;
    this.lastCanvasH = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(this.lastCanvasW, this.lastCanvasH);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#DCEEFF');
    this.scene.fog = new THREE.FogExp2(0xdceeff, 0.0014);

    // Mandatory studio environment reflections via RoomEnvironment + PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this._envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this._envTexture;
    roomEnv.dispose();
    pmrem.dispose();

    this.renderer.autoClear = false;
    const aspect = this.lastCanvasW / Math.max(1, this.lastCanvasH);
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.12, 1350);
    this.scene.add(this.camera);

    // Dedicated viewmodel layer (near=0.01 prevents AK-47 ADS receiver & finger clipping!)
    this.viewModelCamera = new THREE.PerspectiveCamera(64, aspect, 0.01, 4.0);
    this.viewModelScene.environment = this._envTexture;
    this.viewModelScene.add(this.viewModelCamera);
    this.viewModelCamera.add(this.viewModelGroup);

    // Warm sun key light (#FFE5B8) + cool sky/warm ground HemisphereLight (#9FD3FF / #A68E68)
    this.hemiLight = new THREE.HemisphereLight(0x9fd3ff, 0xa68e68, 0.62);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe5b8, 1.85);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = this.isMobileDevice ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    const d = 90;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 420;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Torch dynamic point light (world + viewmodel mirror) + dedicated viewmodel light rig
    this.torchLight = new THREE.PointLight(0xff9b42, 0, 18, 2);
    this.torchLight.position.set(0.24, 0.25, -0.58);
    this.camera.add(this.torchLight);

    this.vmHemiLight = new THREE.HemisphereLight(0x9fd3ff, 0xa68e68, 0.85);
    this.viewModelScene.add(this.vmHemiLight);
    this.vmKeyLight = new THREE.DirectionalLight(0xffe5b8, 1.85);
    this.vmKeyLight.position.set(2.5, 4.0, 2.0);
    this.viewModelScene.add(this.vmKeyLight);
    this.vmTorchLight = new THREE.PointLight(0xff9b42, 0, 3.2, 1.8);
    this.vmTorchLight.position.set(0.24, 0.25, -0.52);
    this.viewModelCamera.add(this.vmTorchLight);
    this.vmRimLight = new THREE.PointLight(0xd9e8ff, 1.25, 3.6, 1.5);
    this.vmRimLight.position.set(-0.6, 0.55, -0.35);
    this.viewModelCamera.add(this.vmRimLight);

    this.texPack = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.buildingMats = {
      twig: createBuildingTierMaterial('twig', this.texPack),
      wood: createBuildingTierMaterial('wood', this.texPack),
      stone: createBuildingTierMaterial('stone', this.texPack),
      metal: createBuildingTierMaterial('metal', this.texPack),
      armored: createBuildingTierMaterial('armored', this.texPack),
    };

    // Ghost mesh & sweet spot X marker
    this.ghostMesh = new THREE.Mesh(this.getBuildingGeo('foundation'), this.ghostMatOk);
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);

    // Compact Rust harvest sweet-spot markers: red X on trunks + twinkling gold-white star on ores
    this.sweetSpotXMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.28),
      new THREE.MeshBasicMaterial({
        map: this.texPack.sweetSpotXTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.sweetSpotXMesh.visible = false;
    this.sweetSpotXMesh.renderOrder = 20;
    this.scene.add(this.sweetSpotXMesh);

    this.sweetSpotStarMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.24),
      new THREE.MeshBasicMaterial({
        map: this.texPack.sweetSpotStarTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.sweetSpotStarMesh.visible = false;
    this.sweetSpotStarMesh.renderOrder = 21;
    this.scene.add(this.sweetSpotStarMesh);

    this.scene.add(this.resourceGroup, this.buildingGroup, this.deployableGroup, this.entityGroup, this.wireGroup, this.fxGroup, this.events.group);

    // Pre-allocate pooled particles (zero GC in loop)
    this.particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(this.particleGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.visible = false;
      this.fxGroup.add(m);
      this.particles.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 0.4, active: false });
    }

    // Build initial preview world immediately (procedural fallback) so screen is never blank
    this.generateWorld(this.worldConfig.seed, false);

    // Preload curated GLB assets once with % progress bar and upgrade visuals seamlessly when ready
    preloadGameAssets((progress) => {
      if (this.disposed) return;
      this.loadingProgress = progress.percent;
      this.loadingLabel = progress.currentKey ?? '';
      this.loadingAssets = progress.percent < 100;
      this.emitHud();
    }).then(() => {
      if (this.disposed) return;
      this.loadingAssets = false;
      this.loadingProgress = 100;
      this.loadingLabel = '';
      this.refreshVisualsAfterAssetsLoad();
      this.emitHud();
    });

    // Check existing save asynchronously
    loadWorld().then((saved) => {
      this.hasSave = saved !== null;
      if (saved?.settings) {
        this.settings = { ...DEFAULT_SETTINGS, ...saved.settings };
        this.applySettings();
      }
      this.emitHud();
    });

    // Bind events
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Support ?autostart=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startNewGame(this.worldConfig);
    } else {
      document.body.dataset.state = 'title';
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private refreshVisualsAfterAssetsLoad(): void {
    if (this.phase === 'title') {
      this.generateWorld(this.worldConfig.seed, false);
      return;
    }
    // If already playing, preserve player state/buildings/inventory while upgrading animals, bots, deployables & viewmodel
    this.disposeEntityAnimators();
    this.clearGroup(this.entityGroup, true);
    this.animals = spawnAnimals(this.worldConfig.seed, this.sites);
    for (const a of this.animals) this.entityGroup.add(a.mesh);
    this.bots = spawnBots(this.worldConfig.seed, this.sites, this.monuments, this.worldConfig.botCount);
    for (const b of this.bots) this.entityGroup.add(b.mesh);
    this.vehicles = spawnWorldVehicles(this.worldConfig.seed, this.sites);
    for (const v of this.vehicles) this.entityGroup.add(v.mesh);
    this.bradley = spawnBradleyApc(this.sites, this.worldConfig.seed);
    if (this.bradley) this.entityGroup.add(this.bradley.mesh);
    this.sharks = spawnOceanSharks(this.sites);
    for (const sh of this.sharks) this.entityGroup.add(sh.mesh);

    // Refresh current viewmodel immediately with GLB weapon/tool if matched
    this.viewModelItemId = null;
    this.rebuildViewModel();
    this.renderer.shadowMap.needsUpdate = true;
  }

  private disposeEntityAnimators(): void {
    for (const a of this.animals) a.animator?.dispose();
    for (const b of this.bots) b.animator?.dispose();
  }

  private getBuildingGeo(type: BuildingPieceType): THREE.BufferGeometry {
    let g = this.buildingGeos.get(type);
    if (!g) {
      g = buildBuildingGeometry(type);
      this.buildingGeos.set(type, g);
    }
    return g;
  }

  private handleResize(): void {
    if (this.disposed || this.contextLost) return;
    // Avoid resizing WebGL drawing buffer when soft keyboard opens inside Console/menus
    if (this.menuOpen && this.isMobileDevice) return;
    const w = Math.floor(this.container.clientWidth || window.innerWidth);
    const h = Math.floor(this.container.clientHeight || window.innerHeight);
    if (w < 64 || h < 64) return;
    if (Math.abs(w - this.lastCanvasW) < 2 && Math.abs(h - this.lastCanvasH) < 2) return;
    this.lastCanvasW = w;
    this.lastCanvasH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewModelCamera.aspect = w / h;
    this.viewModelCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (!this.menuOpen) {
      this.renderFrame();
    }
  }

  private renderFrame(): void {
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.viewModelGroup.visible) {
      this.renderer.clearDepth();
      this.renderer.render(this.viewModelScene, this.viewModelCamera);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.documentHidden || this.contextLost) {
      this.frameId = window.setTimeout(() => this.tick(), 250);
    } else if (this.phase === 'playing' && this.menuOpen) {
      // Keep simulation alive on a lightweight JS timer while WebGL GPU is completely paused
      this.frameId = window.setTimeout(() => this.tick(), 150);
    } else if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  public notify(text: string, color = '#ede6da'): void {
    this.notifications = [
      ...this.notifications.slice(-4),
      { id: this.notifId++, text, color, ts: Date.now() },
    ];
    this.emitHud();
  }

  private disposeObjectResources(obj: THREE.Object3D, skipSharedGeos = false, skipSharedMats = false): void {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!skipSharedGeos && mesh.geometry) {
        mesh.geometry.dispose();
      }
      if (!skipSharedMats && mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          m.dispose();
        }
      }
    });
  }

  private clearGroup(g: THREE.Group, disposeResources = false, skipSharedGeos = false, skipSharedMats = false): void {
    while (g.children.length > 0) {
      const child = g.children[0];
      g.remove(child);
      if (disposeResources) {
        this.disposeObjectResources(child, skipSharedGeos, skipSharedMats);
      }
    }
  }

  public generateWorld(seed: number, resetPlayer = true): void {
    if (this.world) {
      this.scene.remove(this.world.terrainMesh, this.world.oceanMesh, this.world.skyGroup, this.world.rainPoints, this.world.decorGroup);
      this.world.dispose();
    }
    if (this.monumentGroup) {
      this.scene.remove(this.monumentGroup);
      this.disposeObjectResources(this.monumentGroup, false, false);
      this.monumentGroup = null;
    }
    this.disposeEntityAnimators();
    this.clearGroup(this.buildingGroup, false); // uses shared buildingGeos & buildingMats
    this.clearGroup(this.deployableGroup, true);
    this.clearGroup(this.entityGroup, true);
    this.clearGroup(this.wireGroup, true);
    this.buildingMeshes.clear();
    this.deployableMeshes.clear();
    this.buildings = [];
    this.deployables = [];
    this.wires = [];
    this.explosives = [];
    this.projectiles = [];
    this.shellCasings = [];
    this.fallingTrees = [];
    this.rotatingBeacons = [];
    this.activeSweetSpot = null;
    this.sweetSpotXMesh.visible = false;
    this.sweetSpotStarMesh.visible = false;
    this.lastAttackerName = null;

    this.clearGroup(this.resourceGroup);
    this.sites = generateMonumentSites(seed);
    this.monuments = buildMonumentInfos(seed);
    this.world = buildProceduralWorld(seed, this.sites, this.texPack);
    this.scene.add(this.world.terrainMesh, this.world.oceanMesh, this.world.skyGroup, this.world.rainPoints, this.world.decorGroup);
    this.world.resourceSets.forEach((set) => {
      set.meshes.forEach((im) => this.resourceGroup.add(im));
    });

    const mon = buildMonuments(this.monuments, this.texPack);
    this.monumentGroup = mon.group;
    this.monumentColliders = mon.colliders;
    this.monumentWalkables = mon.walkables;
    this.rotatingBeacons = mon.rotatingBeacons;
    this.radiationZones = mon.radiationZones;
    this.vendorPositions = mon.vendorPositions;
    this.scene.add(mon.group);

    for (const d of mon.deployables) {
      this.addDeployableInternal(d);
    }

    // Spawn AI raidable bases & clear trees/rocks/ores within 8m of every foundation
    const aiBases = spawnAiBases(seed, this.sites, this.worldConfig.botCount);
    for (const b of aiBases.buildings) this.addBuildingInternal(b);
    for (const d of aiBases.deployables) this.addDeployableInternal(d);
    const aiFoundations = aiBases.buildings.filter((b) => b.type === 'foundation');
    if (this.world && aiFoundations.length > 0) {
      for (const rec of this.world.allNodes) {
        if (rec.respawnAt !== null) continue;
        const tooClose = aiFoundations.some((f) => Math.hypot(rec.x - f.x, rec.z - f.z) < 8.0);
        if (tooClose) {
          const ref = this.world.nodeLookup.get(rec.id);
          if (ref) {
            rec.hp = 0;
            rec.respawnAt = Number.MAX_SAFE_INTEGER;
            ref.set.updateRecordMatrix(ref.index, 0.001);
          }
        }
      }
    }

    // Spawn animals, bots, vehicles, Bradley APC & Ocean Sharks
    this.animals = spawnAnimals(seed, this.sites);
    for (const a of this.animals) this.entityGroup.add(a.mesh);

    this.bots = spawnBots(seed, this.sites, this.monuments, this.worldConfig.botCount);
    for (const b of this.bots) this.entityGroup.add(b.mesh);

    this.vehicles = spawnWorldVehicles(seed, this.sites);
    this.activeVehicleId = null;
    for (const v of this.vehicles) this.entityGroup.add(v.mesh);

    this.bradley = spawnBradleyApc(this.sites, seed);
    if (this.bradley) this.entityGroup.add(this.bradley.mesh);

    this.sharks = spawnOceanSharks(this.sites);
    for (const sh of this.sharks) this.entityGroup.add(sh.mesh);

    if (resetPlayer) {
      this.spawnOnRandomBeach();
    }
    this.lastShadowSunAngle = -999;
    this.renderer.shadowMap.needsUpdate = true;
  }

  private spawnOnRandomBeach(): void {
    const sp = findBeachSpawn(this.worldConfig.seed + Math.floor(Math.random() * 5), this.sites);
    this.px = sp.x;
    this.py = sp.y + 0.2;
    this.pz = sp.z;
    this.yaw = sp.yaw;
    this.pitch = 0.02;
    this.vx = this.vy = this.vz = 0;
  }

  public startNewGame(config: WorldConfig): void {
    this.sound.unlock();
    this.worldConfig = { ...config };
    this.vitals = createFreshVitals();
    this.inventory = new Array(24).fill(null);
    this.hotbar = new Array(6).fill(null);
    this.armor = new Array(7).fill(null);
    this.unlockedBlueprints = new Set(getDefaultBlueprints());
    this.craftQueue = [];
    this.markers = [];
    this.combatLog = [];
    this.corpsePos = null;
    this.deathInfo = null;
    this.timeOfDay = 10.5;
    this.weather = 'clear';
    this.selectedHotbar = 0;

    // Classic Rust starting kit (plus a Building Plan & Hammer & Wood so building works immediately!)
    this.hotbar[0] = { itemId: 'rock', count: 1, durability: 100, maxDurability: 100 };
    this.hotbar[1] = { itemId: 'torch', count: 1, durability: 100, maxDurability: 100 };
    this.hotbar[2] = { itemId: 'building_plan', count: 1 };
    this.hotbar[3] = { itemId: 'hammer', count: 1 };
    this.hotbar[4] = { itemId: 'bandage', count: 2 };
    this.inventory[0] = { itemId: 'wood', count: 350 };
    this.inventory[1] = { itemId: 'stone', count: 150 };
    this.inventory[2] = { itemId: 'cloth', count: 30 };

    this.generateWorld(config.seed, true);
    this.rebuildViewModel();
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.clearHeldInputs();
    this.notify('Добро пожаловать на остров! Нажмите Tab — инвентарь, M — карта.', '#d9822b');
    this.emitHud();
  }

  public async continueGame(): Promise<void> {
    this.sound.unlock();
    const saved = await loadWorld();
    if (!saved) {
      this.startNewGame(this.worldConfig);
      return;
    }
    this.worldConfig = { ...DEFAULT_WORLD_CONFIG, ...saved.worldConfig };
    this.settings = { ...DEFAULT_SETTINGS, ...saved.settings };
    this.timeOfDay = saved.timeOfDay;
    this.weather = saved.weather;
    this.applySettings();

    this.generateWorld(this.worldConfig.seed, false);

    // Replace default AI/world deployables with saved ones
    this.clearGroup(this.buildingGroup);
    this.clearGroup(this.deployableGroup);
    this.buildingMeshes.clear();
    this.deployableMeshes.clear();
    this.buildings = [];
    this.deployables = [];

    for (const b of saved.buildings) this.addBuildingInternal(b);
    for (const d of saved.deployables) this.addDeployableInternal(d);
    this.wires = saved.wires ?? [];
    this.rebuildWires();

    // Restore harvested nodes
    if (this.world) {
      for (const hn of saved.harvestedNodes) {
        const ref = this.world.nodeLookup.get(hn.id);
        if (ref) {
          ref.set.records[ref.index].respawnAt = hn.respawnAt;
          ref.set.records[ref.index].hp = 0;
          ref.set.updateRecordMatrix(ref.index, 0.001);
        }
      }
    }

    this.px = saved.player.x;
    this.py = saved.player.y;
    this.pz = saved.player.z;
    this.yaw = saved.player.yaw;
    this.pitch = saved.player.pitch;
    this.vitals = saved.player.vitals;
    this.inventory = saved.player.inventory;
    this.hotbar = saved.player.hotbar;
    this.armor = saved.player.armor;
    this.unlockedBlueprints = new Set(saved.player.unlockedBlueprints);
    this.favorites = new Set(saved.player.favorites);
    this.corpsePos = saved.player.lastCorpsePos;
    this.markers = saved.markers ?? [];
    this.combatLog = saved.combatLog ?? [];
    this.lastSavedAt = saved.savedAt;
    this.rebuildViewModel();

    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.clearHeldInputs();
    this.notify('Сохранение загружено!', '#4da851');
    this.emitHud();
  }

  public async saveGame(silent = false): Promise<void> {
    const harvestedNodes: SaveData['harvestedNodes'] = [];
    if (this.world) {
      for (const n of this.world.allNodes) {
        if (n.respawnAt !== null) {
          harvestedNodes.push({ id: n.id, respawnAt: n.respawnAt });
        }
      }
    }
    const data: SaveData = {
      version: 1,
      savedAt: Date.now(),
      worldConfig: this.worldConfig,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      player: {
        x: this.px, y: this.py, z: this.pz, yaw: this.yaw, pitch: this.pitch,
        vitals: this.vitals,
        inventory: this.inventory,
        hotbar: this.hotbar,
        armor: this.armor,
        unlockedBlueprints: Array.from(this.unlockedBlueprints),
        favorites: Array.from(this.favorites),
        lastCorpsePos: this.corpsePos,
      },
      harvestedNodes,
      buildings: this.buildings,
      deployables: this.deployables,
      wires: this.wires,
      markers: this.markers,
      combatLog: this.combatLog,
      settings: this.settings,
    };
    const ok = await saveWorld(data);
    if (ok) {
      this.lastSavedAt = data.savedAt;
      this.hasSave = true;
      if (!silent) {
        this.sound.playSave();
        this.notify('Мир сохранён (IndexedDB)', '#4da851');
      }
    }
    this.emitHud();
  }

  public async resetSave(): Promise<void> {
    await deleteWorld();
    this.hasSave = false;
    this.lastSavedAt = null;
    this.notify('Сохранение удалено', '#cd412b');
    this.emitHud();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
    if (phase !== 'playing') {
      this.exitPointerLock();
      this.clearHeldInputs();
    }
    this.emitHud();
  }

  public setMenuOpen(open: boolean): void {
    const wasOpen = this.menuOpen;
    this.menuOpen = open;
    if (open) {
      this.exitPointerLock();
      this.clearHeldInputs();
    } else if (wasOpen && !this.disposed) {
      // Immediately re-sync canvas size & restart rAF smoothly after closing modal/keyboard
      this.lastTime = performance.now();
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.handleResize();
      this.renderer.shadowMap.needsUpdate = true;
      this.scheduleNextTick();
    }
  }

  public requestPointerLock(): void {
    if (this.phase === 'playing' && !this.menuOpen && this.settings.controlMode !== 'mobile') {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public clearHeldInputs(): void {
    this.keys.clear();
    this.mouseFireHeld = false;
    this.mobileFireHeld = false;
    this.mobileMove.x = 0;
    this.mobileMove.y = 0;
    this.isAds = false;
    this.altLookActive = false;
    this.altYawOffset = 0;
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.applySettings();
    this.emitHud();
  }

  private applySettings(): void {
    this.sound.setSettings(this.settings.masterVolume, this.settings.muted);
    const maxDpr = 1.5;
    const pr = this.isSoftwareGl
      ? 1
      : this.settings.graphics === 'high'
      ? Math.min(window.devicePixelRatio || 1, maxDpr)
      : this.settings.graphics === 'medium'
      ? Math.min(window.devicePixelRatio || 1, 1.35)
      : 1;
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadows && this.settings.graphics !== 'low';
    this.sunLight.castShadow = this.renderer.shadowMap.enabled;
    this.renderer.shadowMap.needsUpdate = true;
    this.camera.far = Math.max(1250, this.settings.viewDistance + 750);
    this.camera.updateProjectionMatrix();
  }

  private syncWoodGlbAccent(mesh: THREE.Mesh, b: BuildingPieceState): void {
    // Remove any existing wood GLB accent first
    for (let i = mesh.children.length - 1; i >= 0; i--) {
      if (mesh.children[i].userData.isWoodGlbAccent) {
        const old = mesh.children[i];
        mesh.remove(old);
        this.disposeObjectResources(old, false, false);
      }
    }
    if (b.tier !== 'wood') return;
    if (b.type !== 'wall_frame' && b.type !== 'wall_doorway') return;
    const key = b.type === 'wall_doorway' ? 'wood_doorway' : 'wood_frame';
    const glb = cloneNormalizedModel(key, {
      fitSize: b.type === 'wall_doorway' ? [3.02, 3.02, 0.3] : [3.0, 3.0, 0.3],
      alignFloor: false,
      centerXZ: true,
      castShadow: true,
      receiveShadow: true,
      cloneMaterials: true,
    });
    if (!glb) return;
    // Center vertically around wall midpoint (wall mesh is centered at y=1.5)
    const box = new THREE.Box3().setFromObject(glb.group);
    const center = new THREE.Vector3();
    box.getCenter(center);
    glb.group.position.y -= center.y;
    glb.group.userData.isWoodGlbAccent = true;
    glb.group.traverse((c) => {
      c.userData.entityType = 'building';
      c.userData.entityId = b.id;
      c.userData.isWoodGlbAccent = true;
    });
    mesh.add(glb.group);
  }

  // ===== BUILDING & DEPLOYABLES =====
  private addBuildingInternal(b: BuildingPieceState): void {
    this.buildings.push(b);
    const mesh = new THREE.Mesh(this.getBuildingGeo(b.type), this.buildingMats[b.tier]);
    const yOff = b.type.startsWith('wall') ? 1.5 : 0;
    mesh.position.set(b.x, b.y + yOff, b.z);
    mesh.rotation.y = b.rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.entityType = 'building';
    mesh.userData.entityId = b.id;
    this.syncWoodGlbAccent(mesh, b);
    this.buildingGroup.add(mesh);
    this.buildingMeshes.set(b.id, mesh);
  }

  private removeBuildingById(id: string): void {
    const idx = this.buildings.findIndex((b) => b.id === id);
    if (idx === -1) return;
    this.buildings.splice(idx, 1);
    const mesh = this.buildingMeshes.get(id);
    if (mesh) {
      this.buildingGroup.remove(mesh);
      this.buildingMeshes.delete(id);
    }
    // Check stability collapse
    recalculateStability(this.buildings);
    const fallen = findUnstablePieces(this.buildings);
    for (const f of fallen) {
      this.spawnBurst(f.x, f.y + 1.5, f.z, 0x9c8b73, 10);
      this.removeBuildingById(f.id);
    }
  }

  private addDeployableInternal(d: DeployableState): void {
    this.deployables.push(d);
    const grp = buildDeployableMesh(d.type, this.texPack);
    grp.position.set(d.x, d.y, d.z);
    grp.rotation.y = d.rotY + (d.doorOpen ? Math.PI * 0.52 : 0);
    grp.userData.entityType = 'deployable';
    grp.userData.entityId = d.id;
    grp.traverse((c) => {
      c.userData.entityType = 'deployable';
      c.userData.entityId = d.id;
    });
    this.deployableGroup.add(grp);
    this.deployableMeshes.set(d.id, grp);
  }

  private removeDeployableById(id: string): void {
    const idx = this.deployables.findIndex((d) => d.id === id);
    if (idx === -1) return;
    const dep = this.deployables[idx];
    this.deployables.splice(idx, 1);
    const mesh = this.deployableMeshes.get(id);
    if (mesh) {
      this.deployableGroup.remove(mesh);
      this.deployableMeshes.delete(id);
    }
    // Drop loot as corpse bag when storage destroyed
    if (dep.inventory && dep.inventory.some((s) => s !== null) && dep.type !== 'corpse') {
      this.addDeployableInternal({
        id: `lootbag_${Date.now()}_${Math.random()}`,
        type: 'corpse',
        x: dep.x, y: dep.y, z: dep.z, rotY: 0, hp: 50, maxHp: 50,
        ownerId: 'world', placedAt: Date.now(), lastDamagedAt: 0,
        inventory: dep.inventory,
        despawnAt: Date.now() + 300000,
      });
    }
    this.wires = this.wires.filter((w) => w.fromId !== id && w.toId !== id);
    this.rebuildWires();
  }

  private rebuildWires(): void {
    this.clearGroup(this.wireGroup);
    const mat = new THREE.LineBasicMaterial({ color: 0x222222 });
    for (const w of this.wires) {
      const a = this.deployables.find((d) => d.id === w.fromId);
      const b = this.deployables.find((d) => d.id === w.toId);
      if (!a || !b) continue;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(a.x, a.y + 1.0, a.z),
        new THREE.Vector3((a.x + b.x) / 2, Math.max(a.y, b.y) + 0.6, (a.z + b.z) / 2),
        new THREE.Vector3(b.x, b.y + 1.0, b.z),
      ]);
      this.wireGroup.add(new THREE.Line(geo, mat));
    }
  }

  // ===== ACTIONS CALLED FROM UI =====
  public selectHotbar(idx: number): void {
    if (idx < 0 || idx > 5) return;
    if (this.selectedHotbar !== idx) {
      this.equipAnim = 1.0;
    }
    this.selectedHotbar = idx;
    this.reloading = false;
    this.sprayCount = 0;
    this.rebuildViewModel();
    this.emitHud();
  }

  public setBuildPiece(piece: BuildingPieceType): void {
    this.buildPiece = piece;
    this.ghostMesh.geometry = this.getBuildingGeo(piece);
    this.emitHud();
  }

  public rotateAction(): void {
    this.buildRot = (this.buildRot + Math.PI / 2) % (Math.PI * 2);
  }

  public setHammerMode(mode: HudSnapshot['hammerMode']): void {
    this.hammerMode = mode;
    this.emitHud();
  }

  public setMobileMove(x: number, y: number): void {
    this.mobileMove.x = Math.max(-1, Math.min(1, x));
    this.mobileMove.y = Math.max(-1, Math.min(1, y));
  }

  public addLookDelta(dx: number, dy: number): void {
    const sens = 0.0028 * this.settings.sensitivity;
    const inv = this.settings.invertY ? -1 : 1;
    if (this.altLookActive) {
      this.altYawOffset = Math.max(-1.6, Math.min(1.6, this.altYawOffset - dx * sens));
    } else {
      this.yaw -= dx * sens;
      this.pendingLookX += dx;
    }
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * sens * inv));
    this.pendingLookY += dy * inv;
  }

  public setMobileFire(held: boolean): void {
    this.mobileFireHeld = held;
    if (held) this.triggerPrimaryAction();
  }

  public toggleAds(): void {
    this.isAds = !this.isAds;
    this.emitHud();
  }

  public toggleCrouch(): void {
    this.isCrouching = !this.isCrouching;
    this.emitHud();
  }

  public toggleAutoRun(): void {
    this.isAutoRun = !this.isAutoRun;
    this.emitHud();
  }

  public setAltLook(active: boolean): void {
    this.altLookActive = active;
    if (!active) this.altYawOffset = 0;
  }

  public jumpAction(): void {
    if (this.grounded || this.py <= WATER_LEVEL + 0.5) {
      this.vy = 7.4;
      this.grounded = false;
    }
  }

  public reloadAction(): void {
    const slot = this.hotbar[this.selectedHotbar];
    if (!slot) return;
    const def = getItem(slot.itemId);
    if (!def.weapon || !def.weapon.magSize || this.reloading) return;
    if ((slot.ammo ?? 0) >= def.weapon.magSize) return;
    const avail = countItem(this.inventory, def.weapon.ammoType) + countItem(this.hotbar, def.weapon.ammoType);
    if (avail <= 0) {
      this.notify('Нет патронов!', '#cd412b');
      return;
    }
    this.reloading = true;
    this.reloadTotalDur = Math.max(0.4, def.weapon.reloadTime);
    this.reloadTimer = this.reloadTotalDur;
    this.sound.playReload();
    this.emitHud();
  }

  // ===== INVENTORY / CRAFT / TECH / CONTAINERS =====
  public useItem(source: 'inv' | 'hotbar', idx: number): void {
    const arr = source === 'inv' ? this.inventory : this.hotbar;
    const slot = arr[idx];
    if (!slot) return;
    const def = getItem(slot.itemId);

    if (def.food) {
      this.vitals.calories = Math.min(this.vitals.maxCalories, this.vitals.calories + def.food.calories);
      this.vitals.hydration = Math.min(this.vitals.maxHydration, Math.max(0, this.vitals.hydration + def.food.hydration));
      if (def.food.hp) this.vitals.hp = Math.min(this.vitals.maxHp, this.vitals.hp + def.food.hp);
      if (def.food.bleedStop) this.vitals.bleeding = 0;
      if (def.food.poison) this.vitals.poison = Math.min(100, this.vitals.poison + def.food.poison);
      if (def.food.rad) this.vitals.radiation = Math.max(0, this.vitals.radiation + def.food.rad);
      if (def.food.healOverTime) this.vitals.hp = Math.min(this.vitals.maxHp, this.vitals.hp + def.food.healOverTime * 0.5);
      slot.count -= 1;
      if (slot.count <= 0) arr[idx] = null;
      if (def.id === 'medkit' || def.id === 'bandage' || def.id === 'syringe') {
        this.healAnimDur = def.id === 'medkit' ? 1.25 : 0.95;
        this.healAnimTimer = this.healAnimDur;
      }
      this.sound.playHeal();
      this.notify(`Использовано: ${def.shortName}`, '#6c8e3c');
    } else if (def.armorSlot) {
      const slotMap: Record<string, number> = { head: 0, chest: 1, legs: 2, feet: 3, hands: 4, suit: 5, backpack: 6 };
      const targetIdx = slotMap[def.armorSlot];
      transferSlot(arr, idx, this.armor, targetIdx);
      this.sound.playPickup();
    } else if (def.deployable) {
      // Place deployable in front of player
      if (this.isBuildingBlockedAt(this.px, this.pz)) {
        this.notify('Запрет строительства (чужой TC)!', '#cd412b');
        return;
      }
      const dist = def.deployable.includes('door') ? 2.4 : 2.8;
      const fx = this.px - Math.sin(this.yaw) * dist;
      const fz = this.pz - Math.cos(this.yaw) * dist;
      const fy = this.getGroundYAt(fx, fz);
      const dep: DeployableState = {
        id: `dep_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        type: def.deployable,
        x: fx, y: fy, z: fz, rotY: this.yaw + Math.PI,
        hp: def.deployable.includes('armored') ? 1000 : def.deployable.includes('garage') ? 600 : 250,
        maxHp: def.deployable.includes('armored') ? 1000 : def.deployable.includes('garage') ? 600 : 250,
        ownerId: 'player', placedAt: Date.now(), lastDamagedAt: 0,
        doorOpen: false,
        name: def.deployable === 'sleeping_bag' ? 'Спальник' : def.deployable === 'bed' ? 'Кровать' : undefined,
        color: '#cd412b',
        cooldownUntil: 0,
        active: false,
        authorizedIds: def.deployable === 'tc' ? ['player'] : undefined,
        inventory: ['box_large'].includes(def.deployable)
          ? new Array(30).fill(null)
          : ['box_small', 'tc', 'recycler'].includes(def.deployable)
          ? new Array(12).fill(null)
          : ['furnace', 'large_furnace', 'campfire', 'oil_refinery'].includes(def.deployable)
          ? new Array(6).fill(null)
          : ['research_table', 'repair_bench'].includes(def.deployable)
          ? new Array(2).fill(null)
          : undefined,
      };
      this.addDeployableInternal(dep);
      slot.count -= 1;
      if (slot.count <= 0) arr[idx] = null;
      this.sound.playBuild(false);
      this.notify(`Установлено: ${def.shortName}`, '#6c8e3c');
    } else if (def.isExplosive && def.isExplosive !== 'rocket' && def.isExplosive !== 'inc_rocket') {
      this.throwExplosive(def.isExplosive);
      slot.count -= 1;
      if (slot.count <= 0) arr[idx] = null;
    }
    this.rebuildViewModel();
    this.emitHud();
  }

  public dropItem(source: 'inv' | 'hotbar', idx: number): void {
    const arr = source === 'inv' ? this.inventory : this.hotbar;
    const slot = arr[idx];
    if (!slot) return;
    arr[idx] = null;
    const fx = this.px - Math.sin(this.yaw) * 1.6;
    const fz = this.pz - Math.cos(this.yaw) * 1.6;
    this.addDeployableInternal({
      id: `drop_${Date.now()}_${Math.random()}`,
      type: 'corpse',
      x: fx, y: this.getGroundYAt(fx, fz), z: fz, rotY: 0,
      hp: 50, maxHp: 50, ownerId: 'world', placedAt: Date.now(), lastDamagedAt: 0,
      inventory: [slot], despawnAt: Date.now() + 300000,
    });
    this.rebuildViewModel();
    this.notify('Предмет выброшен', '#9f9688');
    this.emitHud();
  }

  public splitItem(source: 'inv' | 'hotbar', idx: number, amount?: number): void {
    const arr = source === 'inv' ? this.inventory : this.hotbar;
    const slot = arr[idx];
    if (!slot) return;
    splitSlot(arr, idx, amount ?? Math.floor(slot.count / 2));
    this.emitHud();
  }

  public moveSlot(
    fromType: 'inv' | 'hotbar' | 'armor' | 'container',
    fromIdx: number,
    toType: 'inv' | 'hotbar' | 'armor' | 'container',
    toIdx: number
  ): void {
    const getArr = (t: typeof fromType): (InventorySlot | null)[] | null => {
      if (t === 'inv') return this.inventory;
      if (t === 'hotbar') return this.hotbar;
      if (t === 'armor') return this.armor;
      const c = this.deployables.find((d) => d.id === this.activeContainerId);
      return c?.inventory ?? null;
    };
    const from = getArr(fromType);
    const to = getArr(toType);
    if (!from || !to) return;
    transferSlot(from, fromIdx, to, toIdx);
    this.rebuildViewModel();
    this.emitHud();
  }

  public takeAllFromContainer(): void {
    const c = this.deployables.find((d) => d.id === this.activeContainerId);
    if (!c?.inventory) return;
    for (let i = 0; i < c.inventory.length; i++) {
      const s = c.inventory[i];
      if (!s) continue;
      const left = addItemToSlots(this.inventory, s.itemId, s.count, s);
      if (left <= 0) c.inventory[i] = null;
      else s.count = left;
    }
    this.sound.playPickup();
    this.emitHud();
  }

  public toggleContainerActive(): void {
    const c = this.deployables.find((d) => d.id === this.activeContainerId);
    if (!c) return;
    c.active = !c.active;
    this.sound.playCodeBeep(c.active);
    this.emitHud();
  }

  public researchActiveItem(): void {
    const c = this.deployables.find((d) => d.id === this.activeContainerId);
    if (!c?.inventory || c.type !== 'research_table') return;
    const itemSlot = c.inventory[0];
    if (!itemSlot) {
      this.notify('Положите предмет в 1-й слот', '#d9822b');
      return;
    }
    const def = getItem(itemSlot.itemId);
    if (this.unlockedBlueprints.has(def.id)) {
      this.notify('Чертёж уже изучен!', '#6c8e3c');
      return;
    }
    const cost = def.scrapResearchCost ?? 75;
    if (countItem(this.inventory, 'scrap') + countItem(this.hotbar, 'scrap') < cost) {
      this.notify(`Нужно ${cost} скрапа!`, '#cd412b');
      return;
    }
    this.consumeFromPlayer('scrap', cost);
    c.inventory[0] = null;
    this.unlockedBlueprints.add(def.id);
    this.sound.playCodeBeep(true);
    this.notify(`Чертёж изучен: ${def.name}!`, '#4da851');
    this.emitHud();
  }

  public clearTcAuth(): void {
    const c = this.deployables.find((d) => d.id === this.activeContainerId && d.type === 'tc');
    if (!c) return;
    c.authorizedIds = ['player'];
    this.notify('Авторизация в TC сброшена (только вы)', '#d9822b');
    this.emitHud();
  }

  public closeContainer(): void {
    this.activeContainerId = null;
    this.emitHud();
  }

  private consumeFromPlayer(itemId: string, count: number): void {
    let rem = count;
    const inInv = Math.min(rem, countItem(this.inventory, itemId));
    if (inInv > 0) {
      removeItemFromSlots(this.inventory, itemId, inInv);
      rem -= inInv;
    }
    if (rem > 0) removeItemFromSlots(this.hotbar, itemId, rem);
  }

  private getPlayerItemCount(itemId: string): number {
    return countItem(this.inventory, itemId) + countItem(this.hotbar, itemId);
  }

  public craftRecipe(recipeId: string, qty = 1): void {
    const recipe = getRecipeById(recipeId);
    if (!recipe) return;
    if (recipe.blueprintRequired && !this.unlockedBlueprints.has(recipe.itemId)) {
      this.notify('Требуется изучить чертёж!', '#cd412b');
      return;
    }
    const wb = this.getNearbyWorkbenchLevel();
    if (recipe.workbenchLevel > wb) {
      this.notify(`Нужен Верстак Ур. ${recipe.workbenchLevel}`, '#cd412b');
      return;
    }
    for (const ing of recipe.ingredients) {
      if (this.getPlayerItemCount(ing.id) < ing.count * qty) {
        this.notify(`Не хватает: ${getItem(ing.id).shortName}`, '#cd412b');
        return;
      }
    }
    for (const ing of recipe.ingredients) {
      this.consumeFromPlayer(ing.id, ing.count * qty);
    }
    for (let i = 0; i < qty; i++) {
      this.craftQueue.push({
        uid: `cq_${Date.now()}_${Math.random()}`,
        recipeId: recipe.id,
        itemId: recipe.itemId,
        outputCount: recipe.outputCount,
        totalTime: recipe.craftTime,
        remainingTime: recipe.craftTime,
        ingredients: recipe.ingredients,
      });
    }
    this.notify(`В очереди: ${getItem(recipe.itemId).shortName} x${recipe.outputCount * qty}`, '#6c8e3c');
    this.emitHud();
  }

  public cancelCraft(uid: string): void {
    const idx = this.craftQueue.findIndex((q) => q.uid === uid);
    if (idx === -1) return;
    const entry = this.craftQueue.splice(idx, 1)[0];
    for (const ing of entry.ingredients) {
      addItemToSlots(this.inventory, ing.id, ing.count);
    }
    this.notify('Крафт отменён (ресурсы возвращены)', '#9f9688');
    this.emitHud();
  }

  public unlockTechNode(nodeId: string): void {
    const node = TECH_TREE_NODES.find((n) => n.id === nodeId);
    if (!node) return;
    if (this.unlockedBlueprints.has(node.itemId)) return;
    if (node.parentId) {
      const parent = TECH_TREE_NODES.find((n) => n.id === node.parentId);
      if (parent && !this.unlockedBlueprints.has(parent.itemId)) {
        this.notify('Сначала изучите предыдущий узел!', '#d9822b');
        return;
      }
    }
    if (this.getPlayerItemCount('scrap') < node.scrapCost) {
      this.notify(`Не хватает скрапа (${node.scrapCost})`, '#cd412b');
      return;
    }
    this.consumeFromPlayer('scrap', node.scrapCost);
    this.unlockedBlueprints.add(node.itemId);
    this.sound.playCodeBeep(true);
    this.notify(`Изучено: ${getItem(node.itemId).name}`, '#4da851');
    this.emitHud();
  }

  public toggleFavorite(itemId: string): void {
    if (this.favorites.has(itemId)) this.favorites.delete(itemId);
    else this.favorites.add(itemId);
    this.emitHud();
  }

  public toggleMarker(x: number, z: number): void {
    const existing = this.markers.findIndex((m) => Math.hypot(m.x - x, m.z - z) < 28);
    if (existing !== -1) {
      this.markers.splice(existing, 1);
    } else {
      this.markers.push({
        id: `mk_${Date.now()}`,
        x, z,
        label: `Метка (${getGridLabel(x, z)})`,
        color: '#e08b36',
      });
    }
    this.emitHud();
  }

  public renameBag(bagId: string, name: string): void {
    const b = this.deployables.find((d) => d.id === bagId);
    if (b) {
      b.name = name.trim().slice(0, 20) || 'Спальник';
      this.emitHud();
    }
  }

  public deleteBag(bagId: string): void {
    this.removeDeployableById(bagId);
    this.emitHud();
  }

  public respawnAt(bagId: string | null): void {
    this.vitals = createFreshVitals();
    this.vitals.hp = 60;
    this.deathInfo = null;
    this.hotbar[0] = { itemId: 'rock', count: 1, durability: 100, maxDurability: 100 };
    this.hotbar[1] = { itemId: 'torch', count: 1, durability: 100, maxDurability: 100 };

    if (bagId) {
      const bag = this.deployables.find((d) => d.id === bagId);
      if (bag && (!bag.cooldownUntil || bag.cooldownUntil <= Date.now())) {
        this.px = bag.x;
        this.py = bag.y + 0.5;
        this.pz = bag.z;
        bag.cooldownUntil = Date.now() + (bag.type === 'bed' ? 90000 : 180000);
      } else {
        this.spawnOnRandomBeach();
      }
    } else {
      this.spawnOnRandomBeach();
    }
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.rebuildViewModel();
    this.emitHud();
  }

  public submitCodeLock(pin: string): void {
    if (!this.codeLockPrompt) return;
    const dep = this.deployables.find((d) => d.id === this.codeLockPrompt!.deployableId);
    if (!dep || !dep.lock) {
      this.codeLockPrompt = null;
      this.emitHud();
      return;
    }
    if (this.codeLockPrompt.mode === 'set_code') {
      dep.lock.code = pin;
      dep.lock.locked = true;
      dep.lock.authorizedIds = ['player'];
      this.sound.playCodeBeep(true);
      this.notify('Код установлен!', '#4da851');
      this.codeLockPrompt = null;
    } else if (pin === dep.lock.code || pin === dep.lock.guestCode) {
      if (!dep.lock.authorizedIds.includes('player')) dep.lock.authorizedIds.push('player');
      dep.lock.locked = false;
      this.sound.playCodeBeep(true);
      this.notify('Доступ разрешён!', '#4da851');
      this.codeLockPrompt = null;
    } else {
      this.sound.playCodeBeep(false);
      this.vitals.hp = Math.max(0, this.vitals.hp - 10);
      this.damageFlash = 0.8;
      this.notify('Неверный код! Удар током -10 HP', '#cd412b');
      this.codeLockPrompt = { ...this.codeLockPrompt, wrongFlash: true };
    }
    this.emitHud();
  }

  public closeCodeLock(): void {
    this.codeLockPrompt = null;
    this.emitHud();
  }

  // ===== CONSOLE COMMANDS =====
  public runConsoleCommand(raw: string): string {
    const parts = raw.trim().split(/\s+/);
    const cmd = (parts[0] || '').toLowerCase();
    if (!cmd) return '';
    switch (cmd) {
      case 'help':
        return 'Команды: help, combatlog, kill, time.set <0-24>, weather.set <clear|cloudy|rain|fog>, event.airdrop, event.heli, event.chinook, give <item> <count>, god, noclip, save, fps';
      case 'fps':
        return `FPS: ${Math.round(this.currentFps)}`;
      case 'save':
        this.saveGame(false);
        return 'Мир сохранён.';
      case 'god':
        this.godMode = !this.godMode;
        this.emitHud();
        return `God mode: ${this.godMode ? 'ВКЛ' : 'ВЫКЛ'}`;
      case 'noclip':
        this.noclip = !this.noclip;
        this.emitHud();
        return `Noclip: ${this.noclip ? 'ВКЛ' : 'ВЫКЛ'}`;
      case 'kill':
        this.triggerDeath('Самоубийство (консоль)', 'Вы');
        return 'Игрок погиб.';
      case 'time.set': {
        const val = parseFloat(parts[1]);
        if (isNaN(val)) return 'Укажите час 0–24';
        this.timeOfDay = ((val % 24) + 24) % 24;
        return `Время установлено: ${this.timeOfDay.toFixed(1)}`;
      }
      case 'weather.set': {
        const w = parts[1] as WeatherType;
        if (['clear', 'cloudy', 'rain', 'fog'].includes(w)) {
          this.weather = w;
          return `Погода: ${w}`;
        }
        return 'Доступно: clear, cloudy, rain, fog';
      }
      case 'event.airdrop':
        this.events.triggerAirdrop(this.worldConfig.seed, this.sites, {
          onSpawnCrate: (d) => this.addDeployableInternal(d),
          onNotify: (m, c) => this.notify(m, c),
        });
        return 'Аирдроп вызван!';
      case 'event.heli':
        this.events.triggerHeli({
          onSpawnCrate: (d) => this.addDeployableInternal(d),
          onNotify: (m, c) => this.notify(m, c),
        });
        return 'Патрульный вертолёт вызван!';
      case 'event.chinook':
        this.events.triggerChinook({
          onSpawnCrate: (d) => this.addDeployableInternal(d),
          onNotify: (m, c) => this.notify(m, c),
        });
        return 'Chinook вызван!';
      case 'give': {
        const itemId = parts[1];
        const qty = Math.max(1, parseInt(parts[2] || '1', 10) || 1);
        if (!itemId) return 'Пример: give ak47 1 | give scrap 500 | give wood 1000';
        const left = addItemToSlots(this.inventory, itemId, qty);
        this.emitHud();
        return left === 0 ? `Выдано: ${itemId} x${qty}` : `Инвентарь полон (не поместилось ${left})`;
      }
      case 'combatlog': {
        if (this.combatLog.length === 0) return 'Combatlog пуст.';
        return this.combatLog
          .slice(-8)
          .map((e) => `[${e.timeSec.toFixed(0)}s] ${e.attacker} -> ${e.target} (${e.weapon}, ${e.zone}) ${e.distance.toFixed(1)}m -${e.damage} HP (${e.newHp})`)
          .join('\n');
      }
      default:
        return `Неизвестная команда: ${cmd}. Введите help.`;
    }
  }

  // ===== INTERACTION & PRIMARY ACTION =====
  private getLookTarget(maxDist = 5.0): THREE.Intersection | null {
    const raycaster = new THREE.Raycaster();
    raycaster.near = 0.2;
    raycaster.far = maxDist;
    raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);

    const targets: THREE.Object3D[] = [];
    this.deployableGroup.children.forEach((c) => targets.push(c));
    this.buildingGroup.children.forEach((c) => targets.push(c));
    this.entityGroup.children.forEach((c) => targets.push(c));
    if (this.world) {
      this.world.resourceSets.forEach((s) => s.meshes.forEach((im) => targets.push(im)));
    }
    const hits = raycaster.intersectObjects(targets, true);
    return hits.length > 0 ? hits[0] : null;
  }

  public setVehicleLift(val: number): void {
    this.vehicleLiftInput = Math.max(-1, Math.min(1, val));
  }

  public exitVehicle(): void {
    if (!this.activeVehicleId) return;
    const v = this.vehicles.find((x) => x.id === this.activeVehicleId);
    if (v) {
      this.px = v.x + Math.cos(v.yaw) * 2.2;
      this.pz = v.z - Math.sin(v.yaw) * 2.2;
      this.py = Math.max(v.y + 0.3, getTerrainHeight(this.px, this.pz, this.worldConfig.seed, this.sites) + 0.15);
    }
    this.activeVehicleId = null;
    this.vehicleLiftInput = 0;
    this.notify('Вы вышли из техники', '#9f9688');
    this.emitHud();
  }

  public refuelActiveVehicle(): void {
    if (!this.activeVehicleId) return;
    const v = this.vehicles.find((x) => x.id === this.activeVehicleId);
    if (!v) return;
    const need = Math.ceil(v.maxFuel - v.fuel);
    if (need <= 0) {
      this.notify('Бак полон', '#6c8e3c');
      return;
    }
    const avail = countItem(this.inventory, 'low_grade') + countItem(this.hotbar, 'low_grade');
    const take = Math.min(need, avail, 50);
    if (take <= 0) {
      this.notify('Нужен ТНК (Low Grade Fuel)', '#cd412b');
      return;
    }
    let rem = take;
    const fromInv = Math.min(rem, countItem(this.inventory, 'low_grade'));
    if (fromInv > 0) {
      removeItemFromSlots(this.inventory, 'low_grade', fromInv);
      rem -= fromInv;
    }
    if (rem > 0) removeItemFromSlots(this.hotbar, 'low_grade', rem);
    v.fuel = Math.min(v.maxFuel, v.fuel + take);
    this.sound.playPickup();
    this.notify(`+${take} ТНК заправлено`, '#6c8e3c');
    this.emitHud();
  }

  public closeShop(): void {
    this.shopKind = null;
    this.menuOpen = false;
    this.emitHud();
  }

  public buyShopOffer(offer: ShopOffer): void {
    const invScrap = countItem(this.inventory, 'scrap');
    const hbScrap = countItem(this.hotbar, 'scrap');
    if (invScrap + hbScrap < offer.scrapCost) {
      this.notify('Недостаточно скрапа', '#cd412b');
      return;
    }
    let rem = offer.scrapCost;
    const takeInv = Math.min(rem, invScrap);
    if (takeInv > 0) {
      removeItemFromSlots(this.inventory, 'scrap', takeInv);
      rem -= takeInv;
    }
    if (rem > 0) removeItemFromSlots(this.hotbar, 'scrap', rem);

    if (offer.kind === 'item' && offer.itemId) {
      const leftover = addItemToSlots(this.inventory, offer.itemId, offer.count ?? 1);
      if (leftover > 0) addItemToSlots(this.hotbar, offer.itemId, leftover);
      this.notify(`Куплено: ${offer.label}`, '#6c8e3c');
    } else if (offer.kind === 'vehicle' && offer.vehicleKind) {
      const isWater = VEHICLE_SPECS[offer.vehicleKind].isWater;
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      let sx = this.px + fx * 10;
      let sz = this.pz + fz * 10;
      let sy = getTerrainHeight(sx, sz, this.worldConfig.seed, this.sites);
      if (isWater) {
        // Push toward nearest ocean edge along player heading
        const ang = Math.atan2(this.pz, this.px);
        sx = Math.cos(ang) * 580;
        sz = Math.sin(ang) * 580;
        sy = WATER_LEVEL - 0.15;
        this.notify(`${offer.label} доставлена на берег (метка на воде)`, '#5fa3cc');
      } else {
        this.notify(`Получена техника: ${offer.label}`, '#6c8e3c');
      }
      const veh = createVehicleEntity(
        `veh_buy_${Date.now()}`,
        offer.vehicleKind,
        sx,
        Math.max(WATER_LEVEL - 0.15, sy + 0.15),
        sz,
        this.yaw + Math.PI,
        Math.round(VEHICLE_SPECS[offer.vehicleKind].maxFuel * 0.75)
      );
      this.vehicles.push(veh);
      this.entityGroup.add(veh.mesh);
    }
    this.sound.playPurchase();
    this.emitHud();
  }

  private isPlayerInSafeZone(): boolean {
    for (const m of this.monuments) {
      if (m.safeZone && Math.hypot(this.px - m.x, this.pz - m.z) < m.radius) {
        return true;
      }
    }
    return false;
  }

  public interactAction(): void {
    this.sound.unlock();
    if (this.activeVehicleId) {
      this.exitVehicle();
      return;
    }
    if (this.ridingAnimalId) {
      this.ridingAnimalId = null;
      this.notify('Вы спешились с лошади', '#9f9688');
      this.emitHud();
      return;
    }

    // Check nearby safe zone Vending Machine vendor
    const nearVendor = this.vendorPositions.find(
      (vp) => Math.hypot(this.px - vp.x, this.pz - vp.z) < 4.8
    );
    if (nearVendor) {
      this.shopKind = nearVendor.kind;
      this.menuOpen = true;
      this.sound.playPickup();
      this.emitHud();
      return;
    }

    // Check nearby vehicle for easy mobile boarding
    const nearVeh = this.vehicles.find(
      (v) => Math.hypot(this.px - v.x, this.pz - v.z) < 5.0 && Math.abs(this.py - v.y) < 3.5
    );
    if (nearVeh) {
      this.activeVehicleId = nearVeh.id;
      this.ridingAnimalId = null;
      this.sound.playDoor(true);
      this.notify(`${nearVeh.name}: E — выйти`, '#d9822b');
      this.emitHud();
      return;
    }

    const hit = this.getLookTarget(4.5);
    if (!hit) return;

    const type = hit.object.userData.entityType;
    const id = hit.object.userData.entityId as string;

    if (type === 'vehicle') {
      const v = this.vehicles.find((x) => x.id === id);
      if (v) {
        this.activeVehicleId = v.id;
        this.sound.playDoor(true);
        this.notify(`${v.name}: E — выйти`, '#d9822b');
        this.emitHud();
      }
      return;
    }

    if (type === 'animal') {
      const ani = this.animals.find((a) => a.id === id);
      if (ani && ani.kind === 'horse' && ani.state !== 'dead') {
        this.ridingAnimalId = ani.id;
        this.notify('Вы оседлали лошадь! (E — слезть)', '#6c8e3c');
        this.emitHud();
      }
      return;
    }

    if (type === 'deployable') {
      const dep = this.deployables.find((d) => d.id === id);
      if (!dep) return;
      if (dep.type.includes('door')) {
        if (dep.lock && dep.lock.locked && !dep.lock.authorizedIds.includes('player')) {
          this.codeLockPrompt = { deployableId: dep.id, mode: 'unlock' };
          this.emitHud();
          return;
        }
        dep.doorOpen = !dep.doorOpen;
        const m = this.deployableMeshes.get(dep.id);
        if (m) m.rotation.y = dep.rotY + (dep.doorOpen ? Math.PI * 0.52 : 0);
        this.sound.playDoor(dep.doorOpen);
        return;
      }
      if (dep.type === 'switch' || dep.type === 'generator') {
        dep.active = !dep.active;
        this.sound.playCodeBeep(dep.active);
        this.notify(dep.active ? 'Включено' : 'Выключено', '#d9822b');
        return;
      }
      if (dep.inventory) {
        this.activeContainerId = dep.id;
        this.sound.playChestOpen();
        this.emitHud();
      }
      return;
    }

    // Collectible node pickup (hemp, mushroom, pumpkin, corn, potato, berry)
    const rKind = hit.object.userData.resourceKind as string | undefined;
    if (rKind && hit.instanceId !== undefined && this.world) {
      const set = this.world.resourceSets.get(rKind as never);
      if (!set) return;
      const rec = set.records[hit.instanceId];
      if (!rec || rec.respawnAt !== null) return;
      const rate = this.worldConfig.gatherRate;
      if (rec.kind === 'hemp') {
        addItemToSlots(this.inventory, 'cloth', 10 * rate);
        addItemToSlots(this.inventory, 'hemp_seed', 1);
        this.hideNode(set, hit.instanceId, rec);
        this.sound.playPickup();
        this.notify(`+${10 * rate} Ткань`, '#6c8e3c');
      } else if (['mushroom', 'pumpkin', 'corn', 'potato', 'berry'].includes(rec.kind)) {
        addItemToSlots(this.inventory, rec.kind, 1 * rate);
        this.hideNode(set, hit.instanceId, rec);
        this.sound.playPickup();
        this.notify(`+${rate} ${getItem(rec.kind).shortName}`, '#6c8e3c');
      }
      this.emitHud();
    }
  }

  private hideNode(set: { updateRecordMatrix: (idx: number, scale?: number) => void }, index: number, rec: { id: string; respawnAt: number | null; hp: number }): void {
    rec.hp = 0;
    rec.respawnAt = Date.now() + 240000; // 4 min respawn
    set.updateRecordMatrix(index, 0.001);
  }

  public triggerPrimaryAction(): void {
    this.sound.unlock();
    if (this.phase !== 'playing' || this.menuOpen) return;
    if (this.fireCooldown > 0 || this.reloading) return;

    const slot = this.hotbar[this.selectedHotbar];
    if (!slot) return;
    const def = getItem(slot.itemId);

    // Building Plan placement
    if (def.isBuildingPlan) {
      this.tryPlaceBuildingPiece();
      this.fireCooldown = 0.25;
      return;
    }

    // Hammer upgrade / repair / rotate / demolish
    if (def.isHammer) {
      this.swingDuration = 0.34;
      this.swingAnim = 1.0;
      this.tryHammerAction();
      this.fireCooldown = 0.32;
      return;
    }

    // Wire tool
    if (def.isWireTool) {
      const hit = this.getLookTarget(5.5);
      if (hit?.object.userData.entityType === 'deployable') {
        const targetId = hit.object.userData.entityId as string;
        if (!this.wireSourceId) {
          this.wireSourceId = targetId;
          this.notify('Источник выбран. Нажмите на цель.', '#d9822b');
        } else if (this.wireSourceId !== targetId) {
          this.wires.push({ fromId: this.wireSourceId, toId: targetId });
          this.wireSourceId = null;
          this.rebuildWires();
          this.sound.playCodeBeep(true);
          this.notify('Провод подключён!', '#4da851');
        }
        this.emitHud();
      }
      return;
    }

    // Consumables / Explosives / Deployables on primary tap
    if (def.food || def.deployable || def.isExplosive) {
      this.useItem('hotbar', this.selectedHotbar);
      this.fireCooldown = 0.4;
      return;
    }

    // Melee & Harvesting
    if (def.weapon?.isMelee) {
      this.swingDuration = Math.max(0.28, Math.min(0.6, 1 / Math.max(1, def.weapon.fireRate) * 0.9));
      this.swingAnim = 1.0;
      this.fireCooldown = 1 / def.weapon.fireRate;
      this.performMeleeHit(def.id, def.weapon);
      return;
    }

    // Ranged Weapons
    if (def.weapon) {
      if ((slot.ammo ?? 0) <= 0 && !def.weapon.isBow) {
        this.reloadAction();
        return;
      }
      if (def.weapon.isEoka && Math.random() < 0.48) {
        this.sound.playEokaClick();
        this.spawnBurst(this.px, this.py + 1.3, this.pz, 0xffd166, 3);
        this.fireCooldown = 0.45;
        return;
      }
      this.fireRangedWeapon(slot, def.weapon);
    }
  }

  private tryPlaceBuildingPiece(): void {
    const pos = this.computeBuildGhostPos();
    if (!pos.valid) {
      this.notify(pos.reason || 'Нельзя построить здесь', '#cd412b');
      return;
    }
    const cost = getUpgradeCost('twig');
    if (this.getPlayerItemCount(cost.itemId) < cost.count) {
      this.notify('Нужно 10 дерева!', '#cd412b');
      return;
    }
    this.consumeFromPlayer(cost.itemId, cost.count);
    const piece = createBuildingPiece(
      `b_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      this.buildPiece,
      pos.x, pos.y, pos.z, pos.rotY,
      'twig', 'player', Date.now()
    );
    this.addBuildingInternal(piece);
    recalculateStability(this.buildings);
    this.sound.playBuild(false);
    this.emitHud();
  }

  private tryHammerAction(): void {
    const hit = this.getLookTarget(5.5);
    if (!hit || hit.object.userData.entityType !== 'building') return;
    const b = this.buildings.find((p) => p.id === hit.object.userData.entityId);
    if (!b) return;
    if (this.isBuildingBlockedAt(b.x, b.z)) {
      this.notify('Запрет строительства (чужой TC)!', '#cd412b');
      return;
    }

    if (this.hammerMode === 'demolish') {
      if (Date.now() - b.placedAt > 600000 && !this.godMode) {
        this.notify('Снос доступен только в первые 10 мин.', '#d9822b');
        return;
      }
      this.removeBuildingById(b.id);
      this.sound.playBuild(false);
      this.notify('Элемент снесён', '#9f9688');
    } else if (this.hammerMode === 'rotate') {
      b.rotY += Math.PI;
      const m = this.buildingMeshes.get(b.id);
      if (m) m.rotation.y = b.rotY;
      this.sound.playBuild(false);
    } else if (this.hammerMode === 'repair') {
      if (Date.now() - b.lastDamagedAt < 30000) {
        this.notify('Ремонт заблокирован (недавно был урон)', '#d9822b');
        return;
      }
      b.hp = b.maxHp;
      this.sound.playBuild(true);
      this.notify('Отремонтировано!', '#4da851');
    } else {
      const targetTier: BuildingMaterialTier =
        this.hammerMode === 'upgrade_armored' ? 'armored' :
        this.hammerMode === 'upgrade_metal' ? 'metal' :
        this.hammerMode === 'upgrade_stone' ? 'stone' : 'wood';
      const cost = getUpgradeCost(targetTier);
      if (this.getPlayerItemCount(cost.itemId) < cost.count) {
        this.notify(`Нужно ${cost.count} ${getItem(cost.itemId).shortName}`, '#cd412b');
        return;
      }
      this.consumeFromPlayer(cost.itemId, cost.count);
      b.tier = targetTier;
      b.maxHp = BUILDING_TIER_MAX_HP[targetTier];
      b.hp = b.maxHp;
      const m = this.buildingMeshes.get(b.id);
      if (m) {
        m.material = this.buildingMats[targetTier];
        this.syncWoodGlbAccent(m, b);
      }
      this.sound.playBuild(true);
      this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 0xd9a441, 6);
    }
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
    this.screenShake = Math.max(this.screenShake, 0.055);
    this.emitHud();
  }

  private performMeleeHit(itemId: string, weapon: NonNullable<ReturnType<typeof getItem>['weapon']>): void {
    const hit = this.getLookTarget(weapon.range + 0.6);
    if (!hit) return;

    const rate = this.worldConfig.gatherRate;
    const rKind = hit.object.userData.resourceKind as string | undefined;

    if (rKind && hit.instanceId !== undefined && this.world) {
      const set = this.world.resourceSets.get(rKind as never);
      if (!set) return;
      const rec = set.records[hit.instanceId];
      if (!rec || rec.respawnAt !== null) return;

      // Check sweet spot bonus
      let isSweet = false;
      if (this.activeSweetSpot && this.activeSweetSpot.nodeId === rec.id) {
        if (hit.point.distanceTo(this.activeSweetSpot.pos) < 0.72) {
          isSweet = true;
        }
      }
      const combo = isSweet ? (this.activeSweetSpot?.combo ?? 0) + 1 : 0;
      const mult = isSweet ? 1.65 : 1.0;

      if (['pine', 'birch', 'palm', 'cactus'].includes(rec.kind)) {
        const gain = Math.round((weapon.gatherWood ?? 8) * rate * mult);
        addItemToSlots(this.inventory, 'wood', gain);
        rec.hp -= isSweet ? 32 : 20;
        this.sound.playHarvest('wood', isSweet, combo);
        this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 0x9c6e3b, isSweet ? 10 : 5);
        this.notify(`+${gain} Дерево${isSweet ? ' (X!)' : ''}`, isSweet ? '#e0bd38' : '#ede6da');

        if (rec.hp <= 0) {
          this.sound.playTreeFall({ x: rec.x, y: rec.y, z: rec.z });
          const fallDir = new THREE.Vector3(rec.x - this.px, 0, rec.z - this.pz);
          if (fallDir.lengthSq() < 0.0001) {
            this.camera.getWorldDirection(fallDir);
            fallDir.y = 0;
          }
          if (fallDir.lengthSq() < 0.0001) fallDir.set(0, 0, -1);
          fallDir.normalize();
          // Right-hand rule: axis × UP = (-az, 0, ax) === fallDir => axis = (fallDir.z, 0, -fallDir.x)
          const fallAxis = new THREE.Vector3(fallDir.z, 0, -fallDir.x).normalize();
          this.fallingTrees.push({ nodeId: rec.id, timer: 1.4, axis: fallAxis });
          this.activeSweetSpot = null;
          this.sweetSpotXMesh.visible = false;
          this.sweetSpotStarMesh.visible = false;
        } else {
          // Glue compact red X flush against the tree trunk facing the player
          const ang = Math.atan2(this.px - rec.x, this.pz - rec.z) + (Math.random() - 0.5) * 0.72;
          const trunkR = 0.34 * rec.scale + 0.04;
          const sp = new THREE.Vector3(rec.x + Math.sin(ang) * trunkR, rec.y + 1.15 + Math.random() * 0.75, rec.z + Math.cos(ang) * trunkR);
          this.activeSweetSpot = { nodeId: rec.id, pos: sp, combo };
          this.sweetSpotXMesh.position.copy(sp);
          this.sweetSpotXMesh.lookAt(sp.x + Math.sin(ang), sp.y, sp.z + Math.cos(ang));
          this.sweetSpotXMesh.visible = true;
          this.sweetSpotStarMesh.visible = false;
        }
        if (isSweet) {
          this.hitMarker = { kind: 'sweetspot', ts: Date.now() };
          this.hitstopTimer = 0.045;
          this.screenShake = Math.max(this.screenShake, 0.14);
        } else {
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
          this.screenShake = Math.max(this.screenShake, 0.07);
        }
      } else if (['stone', 'metal', 'sulfur'].includes(rec.kind)) {
        const resId = rec.kind === 'stone' ? 'stone' : rec.kind === 'metal' ? 'metal_ore' : 'sulfur_ore';
        const baseG = rec.kind === 'stone' ? weapon.gatherStone ?? 10 : weapon.gatherMetal ?? 8;
        const gain = Math.round(baseG * rate * mult);
        addItemToSlots(this.inventory, resId, gain);
        rec.hp -= isSweet ? 35 : 22;
        this.sound.playHarvest(rec.kind === 'stone' ? 'stone' : 'metal', isSweet, combo);
        this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, rec.kind === 'sulfur' ? 0xd9c23b : 0xb0b8c0, isSweet ? 10 : 5);
        if (rec.hp <= 0) {
          if (rec.kind === 'metal') {
            addItemToSlots(this.inventory, 'hqm_ore', Math.max(1, Math.round(2 * rate)));
            this.notify(`+${Math.round(2 * rate)} МВК руда (бонус!)`, '#768ca8');
          }
          this.hideNode(set, hit.instanceId, rec);
          this.activeSweetSpot = null;
          this.sweetSpotXMesh.visible = false;
          this.sweetSpotStarMesh.visible = false;
        } else {
          const normalOffset = hit.face ? hit.face.normal.clone().multiplyScalar(0.08) : new THREE.Vector3(0, 0.14, 0);
          const sp = hit.point.clone().add(normalOffset);
          sp.x += (Math.random() - 0.5) * 0.42;
          sp.y += (Math.random() - 0.5) * 0.25;
          sp.z += (Math.random() - 0.5) * 0.42;
          this.activeSweetSpot = { nodeId: rec.id, pos: sp, combo };
          this.sweetSpotStarMesh.position.copy(sp);
          this.sweetSpotStarMesh.lookAt(this.camera.position);
          this.sweetSpotStarMesh.visible = true;
          this.sweetSpotXMesh.visible = false;
        }
        if (isSweet) {
          this.hitMarker = { kind: 'sweetspot', ts: Date.now() };
          this.hitstopTimer = 0.045;
          this.screenShake = Math.max(this.screenShake, 0.15);
        } else {
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
          this.screenShake = Math.max(this.screenShake, 0.08);
        }
      } else if (rec.kind === 'barrel' || rec.kind === 'oil_barrel') {
        rec.hp -= weapon.damage;
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
        this.screenShake = Math.max(this.screenShake, 0.11);
        this.sound.playHarvest('metal', false, 0);
        this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, rec.kind === 'oil_barrel' ? 0xd94b2b : 0x5fa3cc, 7);
        if (rec.hp <= 0) {
          if (rec.kind === 'oil_barrel') {
            addItemToSlots(this.inventory, 'crude_oil', 15 * rate);
            addItemToSlots(this.inventory, 'low_grade', 5 * rate);
            this.notify(`+${15 * rate} Нефть, +${5 * rate} Топливо`, '#d9822b');
          } else {
            addItemToSlots(this.inventory, 'scrap', 2 * rate);
            const comps = ['rope', 'pipe', 'gear', 'blade', 'tarp', 'sewing_kit'];
            const c = comps[Math.floor(Math.random() * comps.length)];
            addItemToSlots(this.inventory, c, 1);
            this.notify(`+${2 * rate} Скрап, +1 ${getItem(c).shortName}`, '#d9822b');
          }
          this.hideNode(set, hit.instanceId, rec);
        }
      }
      this.emitHud();
      return;
    }

    // Hit animal / bot / building
    const eType = hit.object.userData.entityType;
    const eId = hit.object.userData.entityId as string;
    if (eType === 'animal') {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
      this.screenShake = Math.max(this.screenShake, 0.065);
      this.damageAnimal(eId, weapon.damage, itemId, 'melee', weapon.gatherFlesh ?? 10);
    } else if (eType === 'bot') {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
      this.screenShake = Math.max(this.screenShake, 0.075);
      const zone: HitZone = hit.point.y > (this.bots.find((b) => b.id === eId)?.y ?? 0) + 1.45 ? 'head' : 'chest';
      this.damageBot(eId, weapon.damage, zone, itemId, 'melee');
    } else if (eType === 'building') {
      const b = this.buildings.find((p) => p.id === eId);
      if (b) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
        this.screenShake = Math.max(this.screenShake, 0.055);
        const soft = isSoftSideHit(b.x, b.z, b.rotY, this.px, this.pz);
        const dmg = calculateRaidDamage(b.tier, 'melee', soft, weapon.damage * (weapon.raidMult ?? 0.35));
        if (dmg > 0) this.applyBuildingDamage(b, dmg);
      }
    }
  }

  private fireRangedWeapon(slot: InventorySlot, weapon: NonNullable<ReturnType<typeof getItem>['weapon']>): void {
    const def = getItem(slot.itemId);
    if (!weapon.isBow) {
      slot.ammo = Math.max(0, (slot.ammo ?? 1) - 1);
    } else {
      if (this.getPlayerItemCount(weapon.ammoType) <= 0) {
        this.notify('Нет стрел!', '#cd412b');
        return;
      }
      this.consumeFromPlayer(weapon.ammoType, 1);
    }

    this.fireCooldown = 1 / weapon.fireRate;
    this.recoilAnim = 1.0;
    this.muzzleTimer = 0.05;
    this.sprayCount = Math.min(30, this.sprayCount + 1);

    const hasSilencer = slot.attachments?.includes('silencer') ?? false;
    const hasLaser = slot.attachments?.includes('weapon_laser') || slot.attachments?.includes('sight_holo') || false;

    const sKind = hasSilencer
      ? 'silenced'
      : weapon.isBow
      ? 'bow'
      : weapon.isRocket
      ? 'rocket'
      : weapon.pellets
      ? 'shotgun'
      : def.id === 'ak47' || def.id === 'sar' || def.id === 'bolt_rifle' || def.id === 'l96'
      ? 'ak'
      : 'pistol';
    this.sound.playGunshot(sKind);

    const rec = getRecoilStep(def.id, this.sprayCount, weapon.recoilX, weapon.recoilY, this.isCrouching, hasLaser);
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch + THREE.MathUtils.degToRad(rec.dy * 0.45)));
    this.yaw += THREE.MathUtils.degToRad(rec.dx * 0.35);
    this.screenShake = Math.min(0.6, this.screenShake + (weapon.pellets ? 0.28 : 0.09));

    const pellets = weapon.pellets ?? 1;
    const dir = new THREE.Vector3();
    for (let i = 0; i < pellets; i++) {
      this.camera.getWorldDirection(dir);
      const sp = weapon.spread * (this.isAds ? 0.45 : 1.0);
      dir.x += (Math.random() - 0.5) * sp;
      dir.y += (Math.random() - 0.5) * sp;
      dir.z += (Math.random() - 0.5) * sp;
      dir.normalize();

      const pMesh = new THREE.Mesh(
        new THREE.BoxGeometry(weapon.isRocket ? 0.14 : 0.05, weapon.isRocket ? 0.14 : 0.05, weapon.isRocket ? 0.55 : 0.45),
        new THREE.MeshBasicMaterial({ color: weapon.isRocket ? 0xff7b29 : 0xffe066 })
      );
      pMesh.position.copy(this.camera.position).addScaledVector(dir, 0.8);
      pMesh.lookAt(pMesh.position.clone().add(dir));
      this.fxGroup.add(pMesh);
      this.projectiles.push({
        mesh: pMesh,
        pos: pMesh.position.clone(),
        vel: dir.clone().multiplyScalar(weapon.velocity || 180),
        damage: weapon.damage,
        ammoType: weapon.ammoType,
        owner: 'player',
        life: 3.0,
        isRocket: weapon.isRocket,
      });
    }

    // Eject spinning brass shell casing from right ejection port for guns
    if (!weapon.isBow && !weapon.isRocket && def.id !== 'eoka') {
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      const right = new THREE.Vector3().crossVectors(fwd, this.camera.up).normalize();
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      const casing = new THREE.Mesh(this.casingGeo, this.casingMat);
      casing.position
        .copy(this.camera.position)
        .addScaledVector(fwd, this.isAds ? 0.34 : 0.42)
        .addScaledVector(right, this.isAds ? 0.08 : 0.2)
        .addScaledVector(up, this.isAds ? -0.05 : -0.09);
      casing.rotation.set(Math.random() * 3, Math.random() * 3, Math.PI / 2);
      const ejectVel = right
        .clone()
        .multiplyScalar(2.1 + Math.random() * 0.9)
        .addScaledVector(up, 1.45 + Math.random() * 0.6)
        .addScaledVector(fwd, -0.35 + (Math.random() - 0.5) * 0.4);
      this.fxGroup.add(casing);
      this.shellCasings.push({
        mesh: casing,
        vel: ejectVel,
        rotVel: new THREE.Vector3(12 + Math.random() * 10, 14 + Math.random() * 8, 9 + Math.random() * 8),
        life: 0.95,
      });
      if (this.shellCasings.length > 24) {
        const old = this.shellCasings.shift();
        if (old) this.fxGroup.remove(old.mesh);
      }
    }

    this.emitHud();
  }

  private throwExplosive(kind: 'beancan' | 'satchel' | 'c4'): void {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const hit = this.getLookTarget(5.0);
    const pos = hit ? hit.point.clone() : this.camera.position.clone().addScaledVector(dir, 3.2);
    const normal = new THREE.Vector3(0, 1, 0);
    if (hit?.face) {
      normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
      if (normal.dot(dir) > 0) normal.negate();
    } else {
      normal.copy(dir).negate();
    }

    const built = buildLowPolyExplosiveMesh(kind, kind === 'c4' ? 1.15 : 1.0);
    built.group.position.copy(pos).addScaledVector(normal, 0.015);
    built.group.lookAt(built.group.position.clone().add(normal));
    this.fxGroup.add(built.group);

    const totalFuse = kind === 'c4' ? 10 : kind === 'satchel' ? 6 + Math.random() * 4 : 4;
    this.explosives.push({
      id: `exp_${Date.now()}_${Math.random()}`,
      kind,
      mesh: built.group,
      x: pos.x, y: pos.y, z: pos.z,
      fuse: totalFuse,
      totalFuse,
      beepTimer: 0.9,
      ledMat: built.ledMat,
      ledFlash: 0.14,
      dud: kind === 'satchel' ? Math.random() < 0.18 : false,
    });
    this.sound.playC4Beep({ x: pos.x, y: pos.y, z: pos.z }, false);
    this.notify(`Установлено: ${kind.toUpperCase()}! Отойдите!`, '#cd412b');
  }

  private detonateExplosion(x: number, y: number, z: number, kind: 'beancan' | 'satchel' | 'c4' | 'rocket' | 'inc_rocket'): void {
    this.sound.playExplosion({ x, y, z });
    this.spawnBurst(x, y + 0.5, z, 0xff7b29, 24);
    this.spawnBurst(x, y + 0.8, z, 0x363434, 18);
    const distP = Math.hypot(this.px - x, this.pz - z);
    this.screenShake = Math.min(1.0, this.screenShake + Math.max(0.15, 1 - distP / 28));
    this.hitstopTimer = 0.04;

    const radius = kind === 'rocket' || kind === 'c4' ? 5.6 : 4.2;
    for (const b of [...this.buildings]) {
      const d = Math.hypot(b.x - x, b.y + 1 - y, b.z - z);
      if (d <= radius) {
        const dmg = calculateRaidDamage(b.tier, kind, false);
        this.applyBuildingDamage(b, dmg * Math.max(0.55, 1 - d / (radius * 1.4)));
      }
    }
    for (const dep of [...this.deployables]) {
      const d = Math.hypot(dep.x - x, dep.y - y, dep.z - z);
      if (d <= radius && dep.ownerId !== 'world' && dep.type !== 'corpse') {
        const dmg = kind === 'c4' ? 500 : kind === 'rocket' ? 280 : 120;
        dep.hp -= dmg;
        if (dep.hp <= 0) this.removeDeployableById(dep.id);
      }
    }
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if (Math.hypot(bot.x - x, bot.z - z) <= radius + 2) {
        this.damageBot(bot.id, 140, 'chest', kind, 'explosion');
      }
    }
    // Bradley APC takes heavy explosive damage -> drops 2 Elite Crates!
    if (this.bradley && this.bradley.alive) {
      const db = Math.hypot(this.bradley.x - x, this.bradley.z - z);
      if (db <= radius + 4.5) {
        const dmg = kind === 'c4' ? 420 : kind === 'rocket' ? 280 : kind === 'satchel' ? 140 : 90;
        this.bradley.hp -= dmg;
        this.hitMarker = { kind: 'normal', ts: Date.now() };
        if (this.bradley.hp <= 0) {
          this.bradley.alive = false;
          this.bradley.mesh.visible = false;
          this.bradley.respawnAt = Date.now() + 600_000;
          this.spawnBurst(this.bradley.x, this.bradley.y + 2.2, this.bradley.z, 0xff7029, 28);
          this.hitMarker = { kind: 'kill', ts: Date.now() };
          for (const cr of createBradleyEliteCrates(this.bradley.x, this.bradley.y, this.bradley.z)) {
            this.addDeployableInternal(cr);
          }
          this.notify('Танк Брэдли уничтожен! Выпали 2 элитных ящика!', '#d9822b');
        }
      }
    }
    for (const sh of this.sharks) {
      if (!sh.alive) continue;
      if (Math.hypot(sh.x - x, sh.z - z) <= radius + 2.5) {
        sh.hp -= 120;
        if (sh.hp <= 0) {
          sh.alive = false;
          sh.mesh.visible = false;
          sh.respawnAt = Date.now() + 300_000;
          this.notify('Акула повержена!', '#6c8e3c');
        }
      }
    }
  }

  private applyBuildingDamage(b: BuildingPieceState, dmg: number): void {
    b.hp -= dmg;
    b.lastDamagedAt = Date.now();
    if (b.hp <= 0) {
      this.spawnBurst(b.x, b.y + 1.5, b.z, 0x8f7c66, 12);
      this.removeBuildingById(b.id);
    }
  }

  private damageAnimal(id: string, baseDmg: number, weapon: string, kind: 'melee' | 'projectile', fleshYield = 10): void {
    const ani = this.animals.find((a) => a.id === id);
    if (!ani) return;
    if (ani.state === 'dead') {
      // Harvest corpse!
      const rate = this.worldConfig.gatherRate;
      addItemToSlots(this.inventory, 'raw_meat', Math.max(1, Math.round(fleshYield * 0.25 * rate)));
      addItemToSlots(this.inventory, 'fat', Math.max(1, Math.round(fleshYield * 0.2 * rate)));
      addItemToSlots(this.inventory, 'cloth', Math.max(1, Math.round(fleshYield * 0.25 * rate)));
      addItemToSlots(this.inventory, 'leather', Math.max(1, Math.round(fleshYield * 0.15 * rate)));
      addItemToSlots(this.inventory, 'bone_frag', Math.max(1, Math.round(fleshYield * 0.3 * rate)));
      this.sound.playHarvest('flesh', false, 0);
      this.notify('Туша разделана: мясо, жир, кожа, кости', '#6c8e3c');
      this.entityGroup.remove(ani.mesh);
      this.animals = this.animals.filter((a) => a.id !== id);
      this.emitHud();
      return;
    }

    const oldHp = ani.hp;
    ani.hp -= baseDmg;
    this.sound.playHitMarker();
    this.hitMarker = { kind: ani.hp <= 0 ? 'kill' : 'normal', ts: Date.now() };
    this.combatLog = appendCombatLog(this.combatLog, {
      timeSec: this.simTimeSec, attacker: 'Вы', target: ani.kind, weapon,
      zone: 'chest', distance: Math.hypot(ani.x - this.px, ani.z - this.pz),
      damage: baseDmg, oldHp, newHp: Math.max(0, ani.hp), killed: ani.hp <= 0,
    });
    if (ani.hp <= 0) {
      ani.state = 'dead';
      ani.deathAnim = 0;
      ani.attackAnim = 0;
      ani.despawnAt = Date.now() + 180000;
      this.notify(`Добыт зверь (${ani.kind})! Подойдите для разделки.`, '#d9822b');
    } else if (ani.kind === 'deer' || ani.kind === 'chicken' || ani.kind === 'horse') {
      ani.state = 'flee';
    } else {
      ani.provoked = true;
      ani.warnTimer = 0;
      ani.state = 'chase';
    }
    this.emitHud();
  }

  private damageBot(id: string, baseDmg: number, zone: HitZone, weapon: string, kind: 'melee' | 'projectile' | 'explosion'): void {
    const bot = this.bots.find((b) => b.id === id);
    if (!bot || !bot.alive) return;
    const oldHp = bot.hp;
    const dmg = calculateHitDamage(baseDmg, zone, { projectile: 15, melee: 10, explosion: 0, cold: 0, radiation: 0, wet: 0 }, kind);
    bot.hp -= dmg;
    if (zone === 'head') {
      this.sound.playHeadshot();
      this.hitMarker = { kind: 'head', ts: Date.now() };
    } else {
      this.sound.playHitMarker();
      this.hitMarker = { kind: bot.hp <= 0 ? 'kill' : 'normal', ts: Date.now() };
    }
    this.spawnBurst(bot.x, bot.y + 1.2, bot.z, 0xc9382b, 6);
    this.combatLog = appendCombatLog(this.combatLog, {
      timeSec: this.simTimeSec, attacker: 'Вы', target: bot.name, weapon,
      zone, distance: Math.hypot(bot.x - this.px, bot.z - this.pz),
      damage: dmg, oldHp, newHp: Math.max(0, bot.hp), killed: bot.hp <= 0,
    });
    if (bot.hp <= 0) {
      bot.alive = false;
      bot.animator?.play('death', 0.1, 1);
      bot.mesh.visible = false;
      bot.respawnAt = Date.now() + 240000;
      this.hitstopTimer = 0.045;
      // Drop loot bag
      const inv: (InventorySlot | null)[] = new Array(12).fill(null);
      if (bot.role === 'scientist') {
        inv[0] = { itemId: 'syringe', count: 2 };
        inv[1] = { itemId: 'ammo_pistol', count: 24 };
        inv[2] = { itemId: 'scrap', count: 35 };
        inv[3] = { itemId: 'card_blue', count: 1, durability: 4, maxDurability: 4 };
      } else {
        inv[0] = { itemId: 'wood', count: 250 };
        inv[1] = { itemId: 'scrap', count: 40 };
        inv[2] = { itemId: 'metal_frag', count: 120 };
        inv[3] = { itemId: 'skull', count: 1 };
      }
      this.addDeployableInternal({
        id: `corpse_${bot.id}_${Date.now()}`,
        type: 'corpse', x: bot.x, y: bot.y, z: bot.z, rotY: 0,
        hp: 50, maxHp: 50, ownerId: 'world', placedAt: Date.now(), lastDamagedAt: 0,
        inventory: inv, despawnAt: Date.now() + 300000,
      });
      this.notify(`Убит: ${bot.name}! Лут в мешке.`, '#4da851');
    }
    this.emitHud();
  }

  private triggerDeath(reason: string, killer: string): void {
    if (this.phase === 'gameover') return;
    // Drop player inventory into corpse bag
    const dropInv: (InventorySlot | null)[] = [];
    for (let i = 0; i < this.inventory.length; i++) {
      if (this.inventory[i]) dropInv.push(this.inventory[i]);
      this.inventory[i] = null;
    }
    for (let i = 0; i < this.hotbar.length; i++) {
      if (this.hotbar[i]) dropInv.push(this.hotbar[i]);
      this.hotbar[i] = null;
    }
    for (let i = 0; i < this.armor.length; i++) {
      if (this.armor[i]) dropInv.push(this.armor[i]);
      this.armor[i] = null;
    }
    this.corpsePos = { x: this.px, z: this.pz };
    if (dropInv.length > 0) {
      this.addDeployableInternal({
        id: `pcorpse_${Date.now()}`,
        type: 'corpse',
        x: this.px, y: this.getGroundYAt(this.px, this.pz), z: this.pz, rotY: 0,
        hp: 100, maxHp: 100, ownerId: 'world', placedAt: Date.now(), lastDamagedAt: 0,
        inventory: dropInv.slice(0, 30),
        despawnAt: Date.now() + 600000,
      });
    }
    this.deathInfo = {
      reason, killer, distance: 0,
      x: this.px, y: this.py, z: this.pz,
      timestamp: Date.now(),
    };
    this.setPhase('gameover');
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.25 + Math.random() * 0.35;
      p.mesh.position.set(x, y, z);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      p.vel.set((Math.random() - 0.5) * 6, 1.5 + Math.random() * 4.5, (Math.random() - 0.5) * 6);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  }

  // ===== SPATIAL HELPERS =====
  private getGroundYAt(x: number, z: number): number {
    let y = getTerrainHeight(x, z, this.worldConfig.seed, this.sites);
    // Support standing on monument aprons, Dome spiral ramps, bridge & roof platform
    for (const w of this.monumentWalkables) {
      if (w.kind === 'disc') {
        if (Math.hypot(x - w.x, z - w.z) <= w.radius) {
          if (w.y > y && this.py >= w.y - 1.35) y = w.y;
        }
      } else {
        const dx = w.x1 - w.x0;
        const dz = w.z1 - w.z0;
        const len2 = dx * dx + dz * dz;
        if (len2 < 0.001) continue;
        const rx = x - w.x0;
        const rz = z - w.z0;
        const t = (rx * dx + rz * dz) / len2;
        if (t < -0.1 || t > 1.1) continue;
        const perp = Math.abs(-rx * dz + rz * dx) / Math.sqrt(len2);
        if (perp <= w.halfWidth) {
          const tc = t < 0 ? 0 : t > 1 ? 1 : t;
          const rampY = w.y0 + tc * (w.y1 - w.y0);
          if (rampY > y && this.py >= rampY - 1.35) y = rampY;
        }
      }
    }
    // Support standing on foundations, floors, and ramps
    for (const b of this.buildings) {
      if (b.type === 'foundation' || b.type === 'foundation_tri' || b.type === 'floor' || b.type === 'floor_tri') {
        if (Math.abs(x - b.x) < 1.55 && Math.abs(z - b.z) < 1.55) {
          const topY = b.y + (b.type.includes('foundation') ? 0.22 : 0.11);
          if (topY > y && this.py >= topY - 1.2) y = topY;
        }
      }
    }
    return y;
  }

  private isBuildingBlockedAt(x: number, z: number): boolean {
    for (const d of this.deployables) {
      if (d.type !== 'tc') continue;
      if (Math.hypot(d.x - x, d.z - z) <= 20) {
        if (!d.authorizedIds?.includes('player')) return true;
      }
    }
    return false;
  }

  private hasBuildingPrivilegeAt(x: number, z: number): boolean {
    for (const d of this.deployables) {
      if (d.type !== 'tc') continue;
      if (Math.hypot(d.x - x, d.z - z) <= 20 && d.authorizedIds?.includes('player')) return true;
    }
    return false;
  }

  private getNearbyWorkbenchLevel(): 0 | 1 | 2 | 3 {
    let max: 0 | 1 | 2 | 3 = 0;
    for (const d of this.deployables) {
      if (!d.type.startsWith('workbench_')) continue;
      if (Math.hypot(d.x - this.px, d.z - this.pz) <= 5.5) {
        const lvl = d.type === 'workbench_3' ? 3 : d.type === 'workbench_2' ? 2 : 1;
        if (lvl > max) max = lvl;
      }
    }
    return max;
  }

  private computeBuildGhostPos(): { x: number; y: number; z: number; rotY: number; valid: boolean; reason?: string } {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const tx = this.px + dir.x * 5.2;
    const tz = this.pz + dir.z * 5.2;
    const ty = getTerrainHeight(tx, tz, this.worldConfig.seed, this.sites);
    const snap = snapBuildingPlacement(tx, Math.max(ty, this.py), tz, this.buildPiece, this.buildRot, this.buildings);
    const blocked = this.isBuildingBlockedAt(snap.x, snap.z);
    if (blocked) return { ...snap, valid: false, reason: 'Чужая привилегия строительства (TC)' };
    if (!snap.supported) return { ...snap, valid: false, reason: 'Нет опоры' };
    return { ...snap, valid: true };
  }

  private rebuildViewModel(): void {
    const slot = this.hotbar[this.selectedHotbar];
    const id = slot && slot.count > 0 ? slot.itemId : null;
    if (id === this.viewModelItemId) return;
    this.viewModelItemId = id;
    this.glbViewModel?.animator?.dispose();
    this.glbViewModel = null;
    this.viewModelRig = null;
    while (this.viewModelGroup.children.length > 0) {
      const child = this.viewModelGroup.children[0];
      this.viewModelGroup.remove(child);
      this.disposeObjectResources(child, false, false);
    }
    if (!id) {
      this.viewModelGroup.visible = false;
      return;
    }
    const glbRig = tryBuildGlbViewModel(id);
    if (glbRig) {
      this.glbViewModel = glbRig;
      this.viewModelGroup.add(glbRig.root);
      this.vmAnimState = createViewModelAnimState();
      this.vmAnimState.posY = -0.22;
      return;
    }
    const rig = buildViewModelRig(id, this.texPack);
    this.viewModelRig = rig;
    this.viewModelGroup.add(rig.root);
    this.vmAnimState = createViewModelAnimState();
    this.vmAnimState.posY = -0.22;
  }

  // ===== MAIN LOOP =====
  private tick(): void {
    if (this.disposed) return;
    if (this.documentHidden || this.contextLost) {
      this.lastTime = performance.now();
      this.scheduleNextTick();
      return;
    }
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const isMenuPaused = this.phase === 'playing' && this.menuOpen;
    const dt = isMenuPaused ? Math.min(Math.max(rawDt, 0.01), 0.25) : Math.min(Math.max(rawDt, 0.001), 0.05);

    if (!isMenuPaused) {
      // FPS tracking only when actively rendering WebGL
      this.fpsFrames++;
      this.fpsClock += rawDt;
      if (this.fpsClock >= 0.5) {
        this.currentFps = this.fpsFrames / this.fpsClock;
        this.fpsFrames = 0;
        this.fpsClock = 0;
      }

      // Update ocean waves & swaying grass wind + lighthouse beacons
      const tSec = now * 0.001;
      if (this.world) {
        this.world.oceanMaterial.uniforms.uTime.value = tSec;
        this.world.grassUniforms.uTime.value = tSec;
      }
      for (const b of this.rotatingBeacons) {
        b.rotation.y += dt * 0.95;
      }
      if (this.sweetSpotStarMesh.visible) {
        const pulse = 0.85 + Math.sin(tSec * 9.5) * 0.25;
        this.sweetSpotStarMesh.scale.setScalar(pulse);
        this.sweetSpotStarMesh.lookAt(this.camera.position);
        this.sweetSpotStarMesh.rotateZ(tSec * 1.8);
      }
    }

    if (this.phase === 'title') {
      // Live scenic orbit flyover around island & The Dome landmark
      this.titleOrbitAngle += dt * 0.075;
      const dome = this.sites.find((s) => s.type === 'dome') ?? { x: 0, z: 0 };
      const rad = 140;
      this.camera.position.set(
        dome.x + Math.cos(this.titleOrbitAngle) * rad,
        62 + Math.sin(this.titleOrbitAngle * 0.5) * 8,
        dome.z + Math.sin(this.titleOrbitAngle) * rad
      );
      this.camera.lookAt(dome.x, 18, dome.z);
      this.viewModelGroup.visible = false;
      this.updateSkyAndWeather(dt);
      if (!this.contextLost) this.renderFrame();
      this.scheduleNextTick();
      return;
    }

    // Keep viewmodel strictly synced with real active slot count (never leave depleted C4/items in hand)
    const activeSlot = this.hotbar[this.selectedHotbar];
    const expectedId = activeSlot && activeSlot.count > 0 ? activeSlot.itemId : null;
    if (expectedId !== this.viewModelItemId) {
      this.rebuildViewModel();
    }
    this.viewModelGroup.visible = this.phase === 'playing' && this.viewModelItemId !== null;

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0 && !isMenuPaused) {
        this.hitstopTimer -= dt;
      } else {
        this.simTimeSec += dt;
        this.updateSkyAndWeather(dt);
        if (!this.menuOpen) {
          this.updatePlayerMovement(dt);
          this.updateWeaponsAndBuildGhost(dt);
        }
        this.updateSurvival(dt);
        this.updateCraftingAndMachines(dt);
        if (!this.menuOpen) {
          this.updateProjectilesAndExplosives(dt);
          this.updateAnimalsAndBots(dt);
          this.updateBossesAndSharks(dt);
          this.updateFallingTrees(dt);
        }
        this.events.update(dt, this.worldConfig.seed, this.sites, {
          onSpawnCrate: (d) => this.addDeployableInternal(d),
          onNotify: (m, c) => this.notify(m, c),
        });
      }
      if (!isMenuPaused) {
        this.updateParticles(dt);
      }

      // Auto-save every 30 sec
      this.autoSaveTimer -= dt;
      if (this.autoSaveTimer <= 0) {
        this.autoSaveTimer = 30;
        this.saveGame(true);
      }
    }

    if (!isMenuPaused && !this.contextLost) {
      this.renderFrame();
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= (isMenuPaused ? 0.25 : 0.12)) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
    this.scheduleNextTick();
  }

  private updateSkyAndWeather(dt: number): void {
    // Time progression
    if (this.worldConfig.dayLength !== 'always_day') {
      const mins = parseFloat(this.worldConfig.dayLength);
      const hoursPerSec = 24 / (mins * 60);
      this.timeOfDay = (this.timeOfDay + dt * hoursPerSec) % 24;
    } else {
      this.timeOfDay = 12.5;
    }

    // Weather change
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 150 + Math.random() * 120;
      const ws: WeatherType[] = ['clear', 'clear', 'cloudy', 'rain', 'fog'];
      this.weather = ws[Math.floor(Math.random() * ws.length)];
    }

    if (this.phase === 'playing' && this.menuOpen) return;

    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const sunCos = Math.cos(sunAngle);
    const dist = 260;

    this.sunLight.position.set(this.px + sunCos * dist, Math.max(15, sunElev * dist), this.pz + 80);
    this.sunLight.target.position.set(this.px, this.py, this.pz);

    // Refresh shadowMap ONLY when sun angle moves noticeably or player travels > 12m
    if (
      this.renderer.shadowMap.enabled &&
      (Math.abs(sunAngle - this.lastShadowSunAngle) > 0.015 ||
        Math.hypot(this.px - this.lastShadowPx, this.pz - this.lastShadowPz) > 12)
    ) {
      this.lastShadowSunAngle = sunAngle;
      this.lastShadowPx = this.px;
      this.lastShadowPz = this.pz;
      this.renderer.shadowMap.needsUpdate = true;
    }

    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.14) / 0.52, 0, 1);
    const isRain = this.weather === 'rain';
    const isFog = this.weather === 'fog';
    const sunsetAmt = sunElev > -0.14 && sunElev < 0.3 ? Math.max(0, 1 - Math.abs(sunElev - 0.08) / 0.22) : 0;

    // Deep blue zenith -> crisp mid-blue -> warm pale blue/golden horizon
    const topCol = this._skyTopCol.setRGB(
      THREE.MathUtils.lerp(0.03, isRain ? 0.28 : 0.13, dayFactor),
      THREE.MathUtils.lerp(0.05, isRain ? 0.36 : 0.44, dayFactor),
      THREE.MathUtils.lerp(0.14, isRain ? 0.46 : 0.81, dayFactor)
    );
    const midCol = this._skyMidCol.setRGB(
      THREE.MathUtils.lerp(0.06, isRain ? 0.38 : 0.42, dayFactor),
      THREE.MathUtils.lerp(0.09, isRain ? 0.46 : 0.72, dayFactor),
      THREE.MathUtils.lerp(0.20, isRain ? 0.54 : 0.93, dayFactor)
    );
    const skyCol = this._skyCol.setRGB(
      THREE.MathUtils.lerp(0.07, isRain ? 0.48 : 0.86, dayFactor),
      THREE.MathUtils.lerp(0.10, isRain ? 0.54 : 0.93, dayFactor),
      THREE.MathUtils.lerp(0.18, isRain ? 0.60 : 0.98, dayFactor)
    );

    if (sunsetAmt > 0) {
      topCol.lerp(this._sunsetTopCol, sunsetAmt * (isRain ? 0.25 : 0.5));
      midCol.lerp(this._sunsetCol, sunsetAmt * (isRain ? 0.2 : 0.35));
      skyCol.lerp(this._sunsetCol, sunsetAmt * (isRain ? 0.3 : 0.58));
    }

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(skyCol);
    } else {
      this.scene.background = skyCol.clone();
    }
    (this.scene.fog as THREE.FogExp2).color.copy(skyCol);
    (this.scene.fog as THREE.FogExp2).density = isFog ? 0.0068 : isRain ? 0.0032 : 0.00135;

    this.sunLight.intensity = dayFactor * (isRain ? 0.85 : 1.85);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.28, isRain ? 0.56 : 0.62, dayFactor);
    this.vmKeyLight.intensity = this.sunLight.intensity * 0.92;
    this.vmHemiLight.intensity = this.hemiLight.intensity * 1.15;

    if (this.world) {
      this._sunDir.set(sunCos * 420, sunElev * 420, 100).normalize();
      this.world.skyDome.position.set(this.px, 0, this.pz);
      this.world.stars.position.set(this.px, 0, this.pz);
      this.world.skyMaterial.uniforms.uTopColor.value.copy(topCol);
      this.world.skyMaterial.uniforms.uMidColor.value.copy(midCol);
      this.world.skyMaterial.uniforms.uHorizonColor.value.copy(skyCol);
      this.world.skyMaterial.uniforms.uSunDir.value.copy(this._sunDir);
      this.world.skyMaterial.uniforms.uGlowStrength.value = (isRain ? 0.14 : 0.38) * Math.max(0.1, dayFactor + sunsetAmt * 0.5);

      this.world.sunDisc.position.set(this.px + sunCos * 420, sunElev * 420, this.pz + 100);
      this.world.moonDisc.position.set(this.px - sunCos * 420, -sunElev * 420, this.pz - 100);
      (this.world.stars.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - dayFactor * 1.4);
      this.world.clouds.rotation.y += dt * 0.003;
      this.world.oceanMaterial.uniforms.uSunDir.value.copy(this._sunDir);
      this.world.oceanMaterial.uniforms.uFogColor.value.copy(skyCol);
      this.world.oceanMaterial.uniforms.uFogDensity.value = (this.scene.fog as THREE.FogExp2).density;
      this.world.oceanMaterial.uniforms.uAmbient.value = Math.max(0.32, dayFactor);
      this.world.rainPoints.visible = isRain;
      if (isRain) {
        this.world.rainPoints.position.set(this.px, this.py, this.pz);
        const rp = this.world.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rp.count; i++) {
          let ry = rp.getY(i) - 24 * dt;
          if (ry < -4) ry = 28;
          rp.setY(i, ry);
        }
        rp.needsUpdate = true;
      }
    }
  }

  private updatePlayerMovement(dt: number): void {
    const forwardInput =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.isAutoRun ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
      this.mobileMove.y;
    const strafeInput =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.mobileMove.x;

    // Drive active vehicle if seated!
    if (this.activeVehicleId) {
      const av = this.vehicles.find((v) => v.id === this.activeVehicleId);
      if (av) {
        const keyLift = (this.keys.has('Space') ? 1 : 0) - (this.keys.has('KeyC') || this.keys.has('ControlLeft') ? 1 : 0);
        const lift = this.vehicleLiftInput !== 0 ? this.vehicleLiftInput : keyLift;
        updateVehiclePhysics(
          av,
          {
            throttle: Math.max(-1, Math.min(1, forwardInput)),
            steer: Math.max(-1, Math.min(1, strafeInput)),
            lift,
            brake: this.keys.has('Space') && !VEHICLE_SPECS[av.kind].isAir,
          },
          dt,
          this.worldConfig.seed,
          this.sites,
          this.simTimeSec
        );
        const spec = VEHICLE_SPECS[av.kind];
        this.px = av.x + Math.sin(av.yaw) * spec.seatForward;
        this.pz = av.z + Math.cos(av.yaw) * spec.seatForward;
        this.py = av.y + spec.seatHeight - 1.55;
        this.yaw = av.yaw + Math.PI;
        this.grounded = !spec.isAir;
        for (const other of this.vehicles) {
          if (other.id !== av.id) {
            updateVehiclePhysics(other, null, dt, this.worldConfig.seed, this.sites, this.simTimeSec);
          }
        }
        return;
      }
      this.activeVehicleId = null;
    }

    // Settle / bob idle vehicles smoothly
    for (const v of this.vehicles) {
      updateVehiclePhysics(v, null, dt, this.worldConfig.seed, this.sites, this.simTimeSec);
    }

    // Water splash audio cue when stepping/jumping into water
    const nowInWater = this.py < WATER_LEVEL - 0.15;
    if (nowInWater && !this.wasInWater) {
      this.sound.playSplash();
    }
    this.wasInWater = nowInWater;

    this.isSprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.isAutoRun) && !this.isCrouching && forwardInput > 0.2;

    const baseSpeed = this.noclip
      ? 24
      : this.ridingAnimalId
      ? 14.5
      : this.isCrouching
      ? 3.1
      : this.isSprinting
      ? 8.4
      : 5.5;

    _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    _v3.set(0, 0, 0).addScaledVector(_fwd, forwardInput).addScaledVector(_right, strafeInput);
    if (_v3.lengthSq() > 1) _v3.normalize();

    const targetVx = _v3.x * baseSpeed;
    const targetVz = _v3.z * baseSpeed;
    const accel = this.grounded ? 14 : 6;
    this.vx = THREE.MathUtils.damp(this.vx, targetVx, accel, dt);
    this.vz = THREE.MathUtils.damp(this.vz, targetVz, accel, dt);

    let nx = this.px + this.vx * dt;
    let nz = this.pz + this.vz * dt;
    // Clamp inside ocean boundary
    const maxCoord = WORLD_SIZE * 0.56;
    nx = THREE.MathUtils.clamp(nx, -maxCoord, maxCoord);
    nz = THREE.MathUtils.clamp(nz, -maxCoord, maxCoord);

    if (!this.noclip) {
      // Slide against monument colliders
      const pr = 0.45;
      for (const box of this.monumentColliders) {
        if (this.py + 1.5 < box.min.y || this.py > box.max.y) continue;
        if (nx + pr > box.min.x && nx - pr < box.max.x && nz + pr > box.min.z && nz - pr < box.max.z) {
          if (this.px + pr <= box.min.x || this.px - pr >= box.max.x) nx = this.px;
          else nz = this.pz;
        }
      }
      // Slide against solid walls
      for (const b of this.buildings) {
        if (!b.type.startsWith('wall') || b.type === 'wall_doorway' || b.type === 'wall_frame') continue;
        if (this.py > b.y + 2.8 || this.py + 1.4 < b.y) continue;
        if (Math.hypot(nx - b.x, nz - b.z) < 1.0) {
          const toOld = Math.hypot(this.px - b.x, this.pz - b.z);
          if (toOld >= 1.0) {
            nx = this.px;
            nz = this.pz;
          }
        }
      }
    }

    this.px = nx;
    this.pz = nz;

    if (this.noclip) {
      const up = (this.keys.has('Space') ? 1 : 0) - (this.keys.has('KeyC') ? 1 : 0);
      this.py += up * 16 * dt;
    } else {
      const groundY = this.getGroundYAt(this.px, this.pz);
      if (this.py <= WATER_LEVEL - 0.5 && groundY < WATER_LEVEL - 0.5) {
        // Swimming buoyancy
        const swimUp = this.keys.has('Space') ? 3.5 : 0;
        this.vy = THREE.MathUtils.damp(this.vy, swimUp - 0.5, 4, dt);
        this.py += this.vy * dt;
        this.py = Math.min(WATER_LEVEL + 0.1, Math.max(groundY, this.py));
        this.grounded = false;
      } else {
        this.vy -= 19.6 * dt;
        this.py += this.vy * dt;
        if (this.py <= groundY) {
          this.py = groundY;
          this.vy = 0;
          this.grounded = true;
        }
      }
    }

    // Move ridden horse under player
    if (this.ridingAnimalId) {
      const horse = this.animals.find((a) => a.id === this.ridingAnimalId);
      if (horse && horse.state !== 'dead') {
        horse.x = this.px;
        horse.y = this.py;
        horse.z = this.pz;
        horse.yaw = this.yaw + Math.PI;
        horse.mesh.position.set(horse.x, horse.y, horse.z);
        horse.mesh.rotation.y = horse.yaw;
      } else {
        this.ridingAnimalId = null;
      }
    }

    // Eye height + bob + camera shake
    const eyeH = this.ridingAnimalId ? 2.45 : this.isCrouching ? 1.15 : 1.72;
    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (horizSpeed > 0.6 && this.grounded) {
      this.bobPhase += horizSpeed * dt * 1.4;
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = this.isSprinting ? 0.3 : 0.45;
        const biome = getBiomeAt(this.px, this.pz, this.py, this.worldConfig.seed);
        const surf =
          this.py < WATER_LEVEL + 0.2 ? 'water' :
          biome === 'snow' ? 'snow' :
          biome === 'beach' || biome === 'desert' ? 'sand' : 'grass';
        this.sound.playFootstep(surf);
      }
    }

    this.screenShake = Math.max(0, this.screenShake - dt * 2.4);
    const sx = (Math.random() - 0.5) * this.screenShake * 0.25;
    const sy = (Math.random() - 0.5) * this.screenShake * 0.25;

    this.camera.position.set(this.px, this.py + eyeH + Math.sin(this.bobPhase) * 0.035, this.pz);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + this.altYawOffset + sx;
    this.camera.rotation.x = this.pitch + sy;
    this.camera.rotation.z = 0;

    // 3D Audio listener sync
    this.sound.updateListener(this.px, this.py + eyeH, this.pz, _fwd.x, _fwd.z);

    // ADS FOV damping
    const held = this.hotbar[this.selectedHotbar];
    const targetFov = this.isAds && held ? getItem(held.itemId).weapon?.adsFov ?? 52 : this.isSprinting ? 78 : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateWeaponsAndBuildGhost(dt: number): void {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.0);
    if (this.hitMarker && Date.now() - this.hitMarker.ts > 190) this.hitMarker = null;

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const slot = this.hotbar[this.selectedHotbar];
        const def = slot ? getItem(slot.itemId) : null;
        if (slot && def?.weapon?.magSize) {
          const need = def.weapon.magSize - (slot.ammo ?? 0);
          const avail = this.getPlayerItemCount(def.weapon.ammoType);
          const take = Math.min(need, avail);
          if (take > 0) {
            this.consumeFromPlayer(def.weapon.ammoType, take);
            slot.ammo = (slot.ammo ?? 0) + take;
          }
        }
        this.emitHud();
      }
    }

    const held = this.hotbar[this.selectedHotbar];
    const def = held ? getItem(held.itemId) : null;

    // Continuous auto fire/harvest when held
    if ((this.mouseFireHeld || this.mobileFireHeld) && this.fireCooldown <= 0 && def?.weapon?.auto) {
      this.triggerPrimaryAction();
    } else if (!this.mouseFireHeld && !this.mobileFireHeld) {
      this.sprayCount = Math.max(0, this.sprayCount - dt * 12);
    }

    // Juicy spring/damp viewmodel animations (breathing, fig-8 bob, sway, 4-phase swing, heal ring, mag reload, bolt kick)
    if (this.swingAnim > 0) {
      this.swingAnim = Math.max(0, this.swingAnim - dt / Math.max(0.24, this.swingDuration));
    }
    this.recoilAnim = Math.max(0, this.recoilAnim - dt * 8.2);
    this.equipAnim = Math.max(0, this.equipAnim - dt * 3.6);
    this.muzzleTimer = Math.max(0, this.muzzleTimer - dt);
    if (this.healAnimTimer > 0) {
      this.healAnimTimer = Math.max(0, this.healAnimTimer - dt);
    }

    const lookDx = this.pendingLookX;
    const lookDy = this.pendingLookY;
    this.pendingLookX = 0;
    this.pendingLookY = 0;

    const isPortrait = this.camera.aspect < 0.88;
    const horizSpeed = Math.hypot(this.vx, this.vz);
    const vmInput = {
      dt,
      timeSec: this.simTimeSec,
      moveSpeed: horizSpeed,
      bobPhase: this.bobPhase,
      isSprinting: this.isSprinting,
      isAds: this.isAds,
      isPortrait,
      lookDeltaX: lookDx,
      lookDeltaY: lookDy,
      swingProgress: this.swingAnim,
      swingActive: this.swingAnim > 0,
      recoilImpulse: this.recoilAnim,
      muzzleVisible: this.muzzleTimer > 0,
      reloading: this.reloading,
      reloadProgress: this.reloading ? 1 - Math.max(0, this.reloadTimer) / Math.max(0.1, this.reloadTotalDur) : 0,
      equipProgress: this.equipAnim,
      healActive: this.healAnimTimer > 0,
      healProgress: this.healAnimTimer > 0 ? 1 - this.healAnimTimer / Math.max(0.1, this.healAnimDur) : 0,
      hitstopActive: this.hitstopTimer > 0,
      bowDraw: this.mouseFireHeld || this.mobileFireHeld ? 0.65 : 0,
    };
    if (this.glbViewModel) {
      updateGlbViewModel(this.glbViewModel, this.vmAnimState, vmInput);
    } else if (this.viewModelRig) {
      updateViewModelRig(this.viewModelRig, this.vmAnimState, vmInput);
    }

    // Dynamic organic warm torch flicker (world + viewmodel light synced)
    if (def?.id === 'torch') {
      const flick = Math.sin(this.simTimeSec * 14) * 0.28 + Math.cos(this.simTimeSec * 29) * 0.16;
      this.torchLight.intensity = 2.6 + flick;
      this.torchLight.color.setHex(flick > 0.1 ? 0xffae52 : 0xff8c30);
      this.vmTorchLight.intensity = 2.2 + flick * 0.8;
      this.vmTorchLight.color.copy(this.torchLight.color);
    } else {
      this.torchLight.intensity = 0;
      this.vmTorchLight.intensity = 0;
    }

    // Building ghost preview
    if (def?.isBuildingPlan) {
      const pos = this.computeBuildGhostPos();
      this.ghostMesh.visible = true;
      const yOff = this.buildPiece.startsWith('wall') ? 1.5 : 0;
      this.ghostMesh.position.set(pos.x, pos.y + yOff, pos.z);
      this.ghostMesh.rotation.y = pos.rotY;
      this.ghostMesh.material = pos.valid ? this.ghostMatOk : this.ghostMatBad;
    } else {
      this.ghostMesh.visible = false;
    }
  }

  private updateSurvival(dt: number): void {
    const biome = getBiomeAt(this.px, this.pz, this.py, this.worldConfig.seed);
    let radStr = 0;
    for (const rz of this.radiationZones) {
      if (Math.hypot(this.px - rz.x, this.pz - rz.z) < rz.radius) {
        radStr = Math.max(radStr, rz.strength);
      }
    }
    if (radStr > 0) this.sound.playGeigerTick(radStr);

    const nearFire = this.deployables.some(
      (d) => (d.type === 'campfire' || d.type === 'furnace') && d.active && Math.hypot(d.x - this.px, d.z - this.pz) < 6
    );
    const inShelter = this.buildings.some(
      (b) => (b.type === 'floor' || b.type === 'roof') && Math.hypot(b.x - this.px, b.z - this.pz) < 2.2 && b.y > this.py
    );

    const res = stepSurvival(
      this.vitals,
      {
        biome,
        timeOfDay: this.timeOfDay,
        weather: this.weather,
        inWater: this.py < WATER_LEVEL - 0.1,
        underwater: this.py + 1.5 < WATER_LEVEL,
        nearFire,
        inShelter,
        radiationStrength: radStr,
        armor: calculateArmorStats(this.armor),
        sprinting: this.isSprinting,
        godMode: this.godMode,
        safeZone: this.isPlayerInSafeZone(),
        buildingPrivilege: this.hasBuildingPrivilegeAt(this.px, this.pz),
        buildingBlocked: this.isBuildingBlockedAt(this.px, this.pz),
        craftingCount: this.craftQueue.length,
        workbenchLevel: this.getNearbyWorkbenchLevel(),
        ridingHorse: this.ridingAnimalId !== null,
      },
      dt
    );
    this.vitals = res.vitals;
    if (res.deathReason) {
      const recentAttacker = this.lastAttackerName && Date.now() - this.lastDamageAt < 90_000 ? this.lastAttackerName : 'Остров';
      this.triggerDeath(res.deathReason, res.deathReason === 'Кровопотеря' ? recentAttacker : 'Остров');
    }
  }

  /** Fast line-of-sight segment check against monument walls so bots cannot shoot through concrete */
  private hasLineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dir = new THREE.Vector3(bx - ax, by - ay, bz - az);
    const maxDist = dir.length();
    if (maxDist < 0.1) return true;
    dir.normalize();
    const ray = new THREE.Ray(new THREE.Vector3(ax, ay, az), dir);
    const hitPt = new THREE.Vector3();
    for (const box of this.monumentColliders) {
      if (ray.intersectBox(box, hitPt)) {
        if (hitPt.distanceTo(ray.origin) < maxDist - 0.35) {
          return false;
        }
      }
    }
    return true;
  }

  private updateCraftingAndMachines(dt: number): void {
    // Craft queue
    if (this.craftQueue.length > 0) {
      const head = this.craftQueue[0];
      const wbBoost = this.getNearbyWorkbenchLevel() > 0 ? 1.45 : 1.0;
      head.remainingTime -= dt * wbBoost;
      if (head.remainingTime <= 0) {
        this.craftQueue.shift();
        addItemToSlots(this.inventory, head.itemId, head.outputCount);
        this.sound.playPickup();
        this.notify(`Скрафчено: ${getItem(head.itemId).shortName} x${head.outputCount}`, '#4da851');
        this.emitHud();
      }
    }

    // Background smelters, recyclers, flames, turbines
    const isRain = this.weather === 'rain';
    for (const d of this.deployables) {
      if (d.type === 'furnace' || d.type === 'large_furnace' || d.type === 'campfire' || d.type === 'oil_refinery') {
        tickSmelter(d, dt, isRain);
        const grp = this.deployableMeshes.get(d.id);
        const fl = grp?.getObjectByName('flame');
        if (fl) fl.visible = !!d.active;
      } else if (d.type === 'recycler') {
        tickRecycler(d, dt);
      } else if (d.type === 'wind_turbine') {
        const grp = this.deployableMeshes.get(d.id);
        const bl = grp?.getObjectByName('blades');
        if (bl) bl.rotation.z += dt * 2.2;
      }
    }

    computeElectricPower(this.deployables, this.wires, this.timeOfDay, dt);

    // Decay check
    if (this.worldConfig.decayEnabled && this.worldConfig.difficulty !== 'peaceful') {
      for (const b of [...this.buildings]) {
        if (b.isAi) continue;
        if (b.tier === 'twig') {
          b.hp -= dt * 0.04;
          if (b.hp <= 0) this.removeBuildingById(b.id);
        }
      }
    }
  }

  private updateProjectilesAndExplosives(dt: number): void {
    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (!p.isRocket) p.vel.y -= 9.8 * dt;
      _v3b.copy(p.pos).addScaledVector(p.vel, dt);

      let hit = false;
      // Check ground
      const gy = getTerrainHeight(_v3b.x, _v3b.z, this.worldConfig.seed, this.sites);
      if (_v3b.y <= gy) hit = true;

      // Check bots
      if (!hit && p.owner === 'player') {
        for (const bot of this.bots) {
          if (!bot.alive) continue;
          const dx = _v3b.x - bot.x;
          const dz = _v3b.z - bot.z;
          const dy = _v3b.y - bot.y;
          if (Math.hypot(dx, dz) < 0.65 && dy >= 0 && dy <= 1.9) {
            const zone: HitZone = dy > 1.45 ? 'head' : dy < 0.6 ? 'limb' : 'chest';
            this.damageBot(bot.id, p.damage, zone, p.ammoType, 'projectile');
            hit = true;
            break;
          }
        }
      }

      // Stop projectiles on monument walls (no shooting through concrete!)
      if (!hit && this.monumentColliders.some((box) => box.containsPoint(_v3b))) {
        hit = true;
      }

      // Check player hit from bot
      if (!hit && p.owner === 'bot' && !this.godMode) {
        if (Math.hypot(_v3b.x - this.px, _v3b.z - this.pz) < 0.65 && Math.abs(_v3b.y - (this.py + 1.0)) < 1.1) {
          const oldHp = Math.round(this.vitals.hp);
          const dmg = calculateHitDamage(p.damage, 'chest', calculateArmorStats(this.armor), 'projectile');
          this.vitals.hp = Math.max(0, this.vitals.hp - dmg);
          const newHp = Math.round(this.vitals.hp);
          this.vitals.bleeding = Math.min(40, this.vitals.bleeding + 3);
          this.damageFlash = 0.72;
          this.screenShake = Math.max(this.screenShake, 0.14);
          this.lastAttackerName = p.ammoType.includes('sci') ? 'Учёный' : 'Бот-выживший';
          this.lastDamageAt = Date.now();
          this.combatLog = appendCombatLog(this.combatLog, {
            timeSec: this.simTimeSec,
            attacker: this.lastAttackerName,
            target: 'Вы',
            weapon: 'Огнестрел',
            zone: 'chest',
            distance: 0,
            damage: Math.round(dmg),
            oldHp,
            newHp,
            killed: newHp <= 0,
          });
          if (this.vitals.hp <= 0) this.triggerDeath('Огнестрельное ранение', this.lastAttackerName);
          hit = true;
        }
      }

      // Check animals
      if (!hit && p.owner === 'player') {
        for (const ani of this.animals) {
          if (ani.state === 'dead') continue;
          if (Math.hypot(_v3b.x - ani.x, _v3b.z - ani.z) < 0.95 && Math.abs(_v3b.y - (ani.y + 0.8)) < 1.0) {
            this.damageAnimal(ani.id, p.damage, p.ammoType, 'projectile');
            hit = true;
            break;
          }
        }
      }

      // Check explosive ammo / rocket vs buildings
      if (!hit && (p.isRocket || p.ammoType === 'ammo_556_exp')) {
        for (const b of this.buildings) {
          if (Math.hypot(_v3b.x - b.x, _v3b.z - b.z) < 1.5 && _v3b.y >= b.y && _v3b.y <= b.y + 3) {
            if (!p.isRocket) this.applyBuildingDamage(b, calculateRaidDamage(b.tier, 'exp_ammo', false));
            hit = true;
            break;
          }
        }
      }

      if (hit || p.life <= 0) {
        if (p.isRocket) {
          this.detonateExplosion(_v3b.x, _v3b.y, _v3b.z, p.ammoType === 'rocket_inc' ? 'inc_rocket' : 'rocket');
        } else if (hit) {
          this.spawnBurst(_v3b.x, _v3b.y, _v3b.z, 0xe8d9aa, 4);
        }
        this.fxGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      } else {
        p.pos.copy(_v3b);
        p.mesh.position.copy(p.pos);
      }
    }

    // Tumbling ejected brass shell casings
    for (let i = this.shellCasings.length - 1; i >= 0; i--) {
      const sc = this.shellCasings[i];
      sc.life -= dt;
      sc.vel.y -= 11.5 * dt;
      sc.mesh.position.addScaledVector(sc.vel, dt);
      sc.mesh.rotation.x += sc.rotVel.x * dt;
      sc.mesh.rotation.y += sc.rotVel.y * dt;
      sc.mesh.rotation.z += sc.rotVel.z * dt;
      if (sc.life <= 0) {
        this.fxGroup.remove(sc.mesh);
        this.shellCasings.splice(i, 1);
      }
    }

    // Placed explosives (accelerating beep & bright red LED pulse as detonation nears!)
    for (let i = this.explosives.length - 1; i >= 0; i--) {
      const ex = this.explosives[i];
      ex.fuse -= dt;
      ex.beepTimer -= dt;
      ex.ledFlash = Math.max(0, ex.ledFlash - dt);
      const ratio = Math.max(0, Math.min(1, ex.fuse / Math.max(1, ex.totalFuse)));
      if (ex.beepTimer <= 0) {
        const nextInterval = Math.max(0.11, ratio * 0.92);
        ex.beepTimer = nextInterval;
        ex.ledFlash = Math.min(0.14, nextInterval * 0.55);
        this.sound.playC4Beep({ x: ex.x, y: ex.y, z: ex.z }, ex.fuse < 2.2);
      }
      if (ex.ledMat) {
        if (ex.kind === 'c4') {
          ex.ledMat.color.setHex(ex.ledFlash > 0 ? 0xff2424 : 0x380808);
        } else {
          ex.ledMat.color.setHex(ex.ledFlash > 0 ? 0xffe066 : 0xff6214);
        }
      }
      if (ex.fuse <= 0) {
        this.fxGroup.remove(ex.mesh);
        this.explosives.splice(i, 1);
        if (ex.dud) {
          this.notify('Сачель затухла (осечка)!', '#d9822b');
        } else {
          this.detonateExplosion(ex.x, ex.y, ex.z, ex.kind);
        }
      }
    }
  }

  private updateBossesAndSharks(dt: number): void {
    const inSafe = this.isPlayerInSafeZone();

    // Bradley APC patrolling Launch Site
    if (this.bradley) {
      const b = this.bradley;
      if (!b.alive) {
        if (Date.now() > b.respawnAt) {
          b.alive = true;
          b.hp = b.maxHp;
          b.mesh.visible = true;
        }
      } else {
        b.patrolAngle += dt * 0.16;
        const px = b.homeX + Math.cos(b.patrolAngle) * 26;
        const pz = b.homeZ + Math.sin(b.patrolAngle) * 24;
        const dx = px - b.x;
        const dz = pz - b.z;
        b.yaw = Math.atan2(dx, dz);
        b.x = px;
        b.z = pz;
        b.y = getTerrainHeight(b.x, b.z, this.worldConfig.seed, this.sites);
        b.mesh.position.set(b.x, b.y, b.z);
        b.mesh.rotation.y = b.yaw;

        const dist = Math.hypot(this.px - b.x, this.pz - b.z);
        if (dist < 52 && !inSafe && !this.godMode && this.worldConfig.difficulty !== 'peaceful') {
          const aimYaw = Math.atan2(this.px - b.x, this.pz - b.z) - b.yaw;
          b.turret.rotation.y = aimYaw;
          b.fireCooldown -= dt;
          if (b.fireCooldown <= 0 && this.hasLineOfSight(b.x, b.y + 2.5, b.z, this.px, this.py + 1.2, this.pz)) {
            b.fireCooldown = 1.9;
            this.sound.playGunshot('rifle', { x: b.x, y: b.y + 2.5, z: b.z });
            const dmg = calculateHitDamage(14, 'chest', calculateArmorStats(this.armor), 'projectile');
            this.vitals.hp = Math.max(0, this.vitals.hp - dmg);
            this.damageFlash = 0.45;
            this.lastAttackerName = 'Танк Брэдли';
            this.lastDamageAt = Date.now();
            if (this.vitals.hp <= 0) this.triggerDeath('Огнестрельное ранение', 'Танк Брэдли');
          }
        }
      }
    }

    // Ocean Sharks patrolling deep water & Oil Rig
    for (const sh of this.sharks) {
      if (!sh.alive) {
        if (Date.now() > sh.respawnAt) {
          sh.alive = true;
          sh.hp = sh.maxHp;
          sh.mesh.visible = true;
        }
        continue;
      }
      sh.attackCooldown = Math.max(0, sh.attackCooldown - dt);
      const playerSwimming = this.py < WATER_LEVEL - 0.1 && !this.activeVehicleId && !inSafe && !this.godMode;
      const distPlayer = Math.hypot(this.px - sh.x, this.pz - sh.z);

      if (playerSwimming && distPlayer < 32 && this.worldConfig.difficulty !== 'peaceful') {
        const dx = this.px - sh.x;
        const dz = this.pz - sh.z;
        const len = Math.hypot(dx, dz) || 1;
        sh.x += (dx / len) * 6.8 * dt;
        sh.z += (dz / len) * 6.8 * dt;
        sh.yaw = Math.atan2(dx, dz);
        if (distPlayer < 2.8 && sh.attackCooldown <= 0) {
          sh.attackCooldown = 1.8;
          this.sound.playSplash();
          const dmg = calculateHitDamage(18, 'chest', calculateArmorStats(this.armor), 'melee');
          this.vitals.hp = Math.max(0, this.vitals.hp - dmg);
          this.damageFlash = 0.5;
          this.lastAttackerName = 'Акула';
          this.lastDamageAt = Date.now();
          this.notify('Акула атакует!', '#cd412b');
          if (this.vitals.hp <= 0) this.triggerDeath('Укус акулы', 'Акула');
        }
      } else {
        sh.swimAngle += dt * 0.25;
        const tx = sh.homeX + Math.cos(sh.swimAngle) * 28;
        const tz = sh.homeZ + Math.sin(sh.swimAngle) * 28;
        sh.yaw = Math.atan2(tx - sh.x, tz - sh.z);
        sh.x = tx;
        sh.z = tz;
      }
      sh.mesh.position.set(sh.x, WATER_LEVEL - 0.55 + Math.sin(this.simTimeSec * 2 + sh.swimAngle) * 0.12, sh.z);
      sh.mesh.rotation.y = sh.yaw + Math.sin(this.simTimeSec * 5 + sh.swimAngle) * 0.08;
    }
  }

  private updateAnimalsAndBots(dt: number): void {
    // Animals (with live hierarchical skeletal rig animations)
    for (const ani of this.animals) {
      if (ani.state === 'dead') {
        if (ani.deathAnim < 1) {
          ani.deathAnim = Math.min(1, ani.deathAnim + dt * 2.1);
          if (ani.animator) {
            ani.animator.play('death', 0.14, 1);
            ani.animator.update(dt);
          } else if (ani.isGlbModel) {
            const inner = ani.mesh.userData.glbInner as THREE.Object3D | undefined;
            if (inner) {
              inner.rotation.z = ani.deathAnim * (Math.PI * 0.48);
              inner.position.y = ani.deathAnim * 0.35;
            }
          } else {
            animateAnimalRig(ani.rig, 'dead', 0, ani.animPhase, this.simTimeSec, 0, ani.deathAnim);
          }
        } else if (ani.animator) {
          ani.animator.update(dt);
        }
        continue;
      }
      if (ani.id === this.ridingAnimalId) {
        ani.animPhase += dt * (this.isSprinting ? 10 : 6);
        animateAnimalRig(ani.rig, 'wander', this.isSprinting ? 8 : 3, ani.animPhase, this.simTimeSec, 0, 0);
        continue;
      }
      ani.timer -= dt;
      ani.attackCooldown = Math.max(0, ani.attackCooldown - dt);
      ani.attackAnim = Math.max(0, ani.attackAnim - dt * 2.4);
      const distP = Math.hypot(this.px - ani.x, this.pz - ani.z);

      let speed = 1.6;
      if (ani.kind === 'bear' || ani.kind === 'wolf') {
        const aggroDist = ani.kind === 'bear' ? 18 : 15;
        if (this.worldConfig.difficulty !== 'peaceful' && distP < aggroDist) {
          if (ani.provoked) {
            ani.state = 'chase';
          } else if (ani.state !== 'warn' && ani.state !== 'chase') {
            // Mandatory 1.5s warning roar / rear-up before attacking unprovoked player
            ani.state = 'warn';
            ani.warnTimer = 1.5;
            if (!ani.warnedOnce) {
              ani.warnedOnce = true;
              this.sound.playPredatorWarn(ani.kind, { x: ani.x, y: ani.y, z: ani.z });
              this.notify(
                ani.kind === 'bear' ? 'Медведь рычит и встаёт на дыбы! Отойдите!' : 'Волк скалится! Отойдите!',
                '#d9822b'
              );
            }
          }
        }
      } else if (ani.kind === 'boar') {
        if (distP < 12 && this.worldConfig.difficulty !== 'peaceful') {
          ani.state = 'chase';
        }
      }

      if (ani.state === 'warn') {
        ani.targetYaw = Math.atan2(this.px - ani.x, this.pz - ani.z);
        ani.warnTimer -= dt;
        speed = 0;
        if (distP > 24 && !ani.provoked) {
          ani.state = 'wander';
          ani.warnedOnce = false;
        } else if (ani.warnTimer <= 0) {
          ani.state = 'chase';
        }
      } else if (ani.state === 'chase' && distP < 34) {
        ani.targetYaw = Math.atan2(this.px - ani.x, this.pz - ani.z);
        speed = ani.kind === 'wolf' ? 5.4 : ani.kind === 'bear' ? 4.4 : 3.9;
        if (distP < 2.2 && ani.attackCooldown <= 0 && !this.godMode && this.hasLineOfSight(ani.x, ani.y + 0.9, ani.z, this.px, this.py + 1.0, this.pz)) {
          ani.attackCooldown = ani.kind === 'bear' ? 1.9 : ani.kind === 'wolf' ? 1.75 : 1.7;
          ani.attackAnim = 1.0;
          const oldHp = Math.round(this.vitals.hp);
          const dmg = ani.kind === 'bear' ? 10 : ani.kind === 'wolf' ? 7 : 5;
          const bleedGain = ani.kind === 'bear' ? 2 : ani.kind === 'wolf' ? 1.5 : 1;
          const aniName = ani.kind === 'bear' ? 'Медведь' : ani.kind === 'wolf' ? 'Волк' : 'Кабан';
          this.vitals.hp = Math.max(0, this.vitals.hp - dmg);
          const newHp = Math.round(this.vitals.hp);
          this.vitals.bleeding = Math.min(35, this.vitals.bleeding + bleedGain);
          this.damageFlash = 0.55;
          this.screenShake = 0.2;
          this.lastAttackerName = aniName;
          this.lastDamageAt = Date.now();
          this.combatLog = appendCombatLog(this.combatLog, {
            timeSec: this.simTimeSec,
            attacker: aniName,
            target: 'Вы',
            weapon: 'Укус',
            zone: 'chest',
            distance: Number(distP.toFixed(1)),
            damage: dmg,
            oldHp,
            newHp,
            killed: newHp <= 0,
          });
          if (this.vitals.hp <= 0) this.triggerDeath(`Растерзан (${aniName})`, aniName);
        }
      } else if (ani.state === 'flee' && distP < 42) {
        ani.targetYaw = Math.atan2(ani.x - this.px, ani.z - this.pz);
        speed = 6.2;
      } else {
        ani.warnedOnce = false;
        if (ani.timer <= 0) {
          ani.timer = 3 + Math.random() * 6;
          ani.state = Math.random() < 0.35 ? 'idle' : 'wander';
          ani.targetYaw = Math.random() * Math.PI * 2;
        }
        speed = ani.state === 'idle' ? 0 : 1.5;
      }

      ani.yaw = ani.targetYaw;
      if (speed > 0) {
        const nx = ani.x + Math.sin(ani.yaw) * speed * dt;
        const nz = ani.z + Math.cos(ani.yaw) * speed * dt;
        const ny = getTerrainHeight(nx, nz, this.worldConfig.seed, this.sites);
        const blockedWall = this.monumentColliders.some((box) => box.containsPoint(_v3.set(nx, ny + 0.8, nz)));
        if (ny > 1.2 && !blockedWall) {
          ani.x = nx;
          ani.z = nz;
          ani.y = ny;
        } else {
          ani.targetYaw += Math.PI * 0.7;
        }
        ani.animPhase += dt * (2.6 + speed * 1.4);
      }
      ani.mesh.position.set(ani.x, ani.y, ani.z);
      ani.mesh.rotation.y = ani.yaw;

      // Update animation only for reasonably visible range
      if (distP < 120) {
        if (ani.animator) {
          if (ani.attackAnim > 0.25) {
            ani.animator.play('attack', 0.1, 1.25);
          } else if (ani.state === 'chase' || ani.state === 'flee') {
            ani.animator.play('run', 0.18, 1.15);
          } else if (ani.state === 'wander' && speed > 0.1) {
            ani.animator.play('walk', 0.22, 1.0);
          } else {
            ani.animator.play('idle', 0.25, 1.0);
          }
          ani.animator.update(dt);
        } else if (ani.isGlbModel) {
          // Subtle procedural gait / rear-up / lunge for static Bear GLB
          const inner = ani.mesh.userData.glbInner as THREE.Object3D | undefined;
          if (inner) {
            if (ani.state === 'warn') {
              inner.rotation.x = THREE.MathUtils.damp(inner.rotation.x, -0.34, 8, dt);
              inner.position.y = THREE.MathUtils.damp(inner.position.y, 0.22, 8, dt);
              inner.rotation.z = Math.sin(this.simTimeSec * 9) * 0.04;
            } else if (ani.attackAnim > 0.1) {
              inner.rotation.x = THREE.MathUtils.damp(inner.rotation.x, 0.24 * ani.attackAnim, 14, dt);
              inner.position.y = THREE.MathUtils.damp(inner.position.y, 0.12 * ani.attackAnim, 14, dt);
            } else if (speed > 0.1) {
              const stride = Math.sin(ani.animPhase * 1.4);
              inner.position.y = Math.abs(stride) * 0.08;
              inner.rotation.z = stride * 0.05;
              inner.rotation.x = THREE.MathUtils.damp(inner.rotation.x, 0.03, 8, dt);
            } else {
              inner.position.y = THREE.MathUtils.damp(inner.position.y, Math.sin(this.simTimeSec * 2 + ani.animPhase) * 0.015, 6, dt);
              inner.rotation.x = THREE.MathUtils.damp(inner.rotation.x, 0, 8, dt);
              inner.rotation.z = THREE.MathUtils.damp(inner.rotation.z, 0, 8, dt);
            }
          }
        } else {
          animateAnimalRig(ani.rig, ani.state, speed, ani.animPhase, this.simTimeSec, ani.attackAnim, ani.deathAnim);
        }
      }
    }

    // Bots (Scientists & AI Survivors) — require true Line of Sight before firing!
    for (const bot of this.bots) {
      if (!bot.alive) {
        if (Date.now() >= bot.respawnAt) {
          bot.alive = true;
          bot.hp = bot.maxHp;
          bot.mesh.visible = true;
          bot.animator?.resetTo('idle');
        }
        continue;
      }
      bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
      const distP = Math.hypot(this.px - bot.x, this.pz - bot.z);
      const hostile = shouldBotAttackPlayer(this.worldConfig.difficulty, bot.role);

      let botMoving = false;
      let botAttacked = false;
      if (hostile && distP < 36 && this.hasLineOfSight(bot.x, bot.y + 1.5, bot.z, this.px, this.py + 1.35, this.pz)) {
        bot.yaw = Math.atan2(this.px - bot.x, this.pz - bot.z);
        if (bot.fireCooldown <= 0) {
          botAttacked = true;
          bot.fireCooldown = bot.role === 'scientist' ? 1.05 : 1.4;
          const dir = new THREE.Vector3(this.px - bot.x, this.py + 1.0 - (bot.y + 1.2), this.pz - bot.z).normalize();
          dir.x += (Math.random() - 0.5) * 0.08;
          dir.y += (Math.random() - 0.5) * 0.05;
          dir.z += (Math.random() - 0.5) * 0.08;
          const pMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 0.06, 0.42),
            new THREE.MeshBasicMaterial({ color: 0xff5e3a })
          );
          pMesh.position.set(bot.x, bot.y + 1.2, bot.z);
          this.fxGroup.add(pMesh);
          this.projectiles.push({
            mesh: pMesh,
            pos: pMesh.position.clone(),
            vel: dir.multiplyScalar(75),
            damage: bot.role === 'scientist' ? 10 : 8,
            ammoType: bot.role === 'scientist' ? 'ammo_sci' : 'ammo_pistol',
            owner: 'bot',
            life: 1.5,
          });
          this.sound.playGunshot('pistol', { x: bot.x, y: bot.y, z: bot.z });
        }
      } else {
        botMoving = true;
        bot.patrolAngle += dt * 0.35;
        const tx = bot.homeX + Math.cos(bot.patrolAngle) * 14;
        const tz = bot.homeZ + Math.sin(bot.patrolAngle) * 14;
        bot.yaw = Math.atan2(tx - bot.x, tz - bot.z);
        bot.x = THREE.MathUtils.lerp(bot.x, tx, dt * 0.35);
        bot.z = THREE.MathUtils.lerp(bot.z, tz, dt * 0.35);
        bot.y = getTerrainHeight(bot.x, bot.z, this.worldConfig.seed, this.sites);
      }
      bot.mesh.position.set(bot.x, bot.y, bot.z);
      bot.mesh.rotation.y = bot.yaw;

      if (bot.animator && distP < 120) {
        if (botAttacked) {
          bot.animator.play('attack', 0.1, 1.3);
        } else if (botMoving) {
          bot.animator.play('walk', 0.22, 1.0);
        } else {
          bot.animator.play('idle', 0.22, 1.0);
        }
        bot.animator.update(dt);
      }
    }
  }

  private updateFallingTrees(dt: number): void {
    if (!this.world) return;
    for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
      const ft = this.fallingTrees[i];
      ft.timer -= dt;
      const ref = this.world.nodeLookup.get(ft.nodeId);
      if (ref) {
        const rec = ref.set.records[ref.index];
        const progress = Math.min(1, 1 - ft.timer / 1.4);
        const eased = progress * progress;
        // Soft dissolve/shrink over the final 45% of the fall so trees vanish smoothly instead of clipping or popping
        const dissolveT = progress > 0.55 ? (progress - 0.55) / 0.45 : 0;
        const scaleMult = Math.max(0.01, 1 - dissolveT * dissolveT * 0.96);
        ref.set.updateRecordMatrix(ref.index, scaleMult, eased * (Math.PI / 2.08), ft.axis);
        if (ft.timer <= 0) {
          // Subtle puff of low-poly leaves & chips along fall direction
          const fallDirX = -ft.axis.z;
          const fallDirZ = ft.axis.x;
          this.spawnBurst(rec.x + fallDirX * 3.2, rec.y + 0.6, rec.z + fallDirZ * 3.2, 0x5ea348, 8);
          this.spawnBurst(rec.x + fallDirX * 2.1, rec.y + 0.4, rec.z + fallDirZ * 2.1, 0x7c5737, 6);
          this.hideNode(ref.set, ref.index, rec);
          this.fallingTrees.splice(i, 1);
        }
      } else {
        this.fallingTrees.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 12 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const s = Math.max(0.01, 1 - p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }
  }

  // ===== EVENTS =====
  private onKeyDown = (e: KeyboardEvent) => {
    if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.startNewGame(this.worldConfig);
      return;
    }
    if (e.code.startsWith('Arrow') || e.code === 'Space') {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (this.phase !== 'playing') return;

    if (e.code === 'Digit1') this.selectHotbar(0);
    else if (e.code === 'Digit2') this.selectHotbar(1);
    else if (e.code === 'Digit3') this.selectHotbar(2);
    else if (e.code === 'Digit4') this.selectHotbar(3);
    else if (e.code === 'Digit5') this.selectHotbar(4);
    else if (e.code === 'Digit6') this.selectHotbar(5);
    else if (e.code === 'KeyE') this.interactAction();
    else if (e.code === 'KeyR') {
      const slot = this.hotbar[this.selectedHotbar];
      if (slot && getItem(slot.itemId).isBuildingPlan) this.rotateAction();
      else this.reloadAction();
    } else if (e.code === 'Space') this.jumpAction();
    else if (e.code === 'KeyC' || e.code === 'ControlLeft') this.toggleCrouch();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || !this.pointerLocked || this.menuOpen) return;
    this.addLookDelta(e.movementX, e.movementY);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.menuOpen) return;
    if (e.target !== this.renderer.domElement) return;
    this.sound.unlock();
    if (!this.pointerLocked && this.settings.controlMode !== 'mobile') {
      this.requestPointerLock();
    }
    if (e.button === 0) {
      this.mouseFireHeld = true;
      this.triggerPrimaryAction();
    } else if (e.button === 2) {
      this.isAds = true;
      this.emitHud();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseFireHeld = false;
    else if (e.button === 2) {
      this.isAds = false;
      this.emitHud();
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onBlur = () => {
    this.clearHeldInputs();
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.clearHeldInputs();
    this.emitHud();
  };

  private onContextRestored = () => {
    this.contextLost = false;
    this.lastCanvasW = 0;
    this.lastCanvasH = 0;
    this.handleResize();
    this.renderer.shadowMap.needsUpdate = true;
    if (!this.menuOpen && !this.documentHidden) {
      this.renderFrame();
    }
    this.emitHud();
  };

  private onVisibilityChange = () => {
    this.documentHidden = document.hidden;
    if (this.documentHidden) {
      this.clearHeldInputs();
    } else if (!this.disposed) {
      this.lastTime = performance.now();
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.scheduleNextTick();
    }
  };

  private onWindowResize = () => {
    this.handleResize();
  };

  private onContextMenu = (e: Event) => e.preventDefault();

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('orientationchange', this.onWindowResize);
    window.visualViewport?.addEventListener('resize', this.onWindowResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('orientationchange', this.onWindowResize);
    window.visualViewport?.removeEventListener('resize', this.onWindowResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.disposeEntityAnimators();
    this.glbViewModel?.animator?.dispose();
    this.glbViewModel = null;
    this.clearGroup(this.deployableGroup, true);
    this.clearGroup(this.entityGroup, true);
    this.clearGroup(this.wireGroup, true);
    this.clearGroup(this.viewModelGroup, true);
    if (this.monumentGroup) {
      this.disposeObjectResources(this.monumentGroup, false, false);
      this.monumentGroup = null;
    }
    this.world?.dispose();
    this.texPack.dispose();
    disposeAnimalTextures();
    disposeViewModelTextures();
    this._envTexture?.dispose();
    this.particleGeo.dispose();
    this.particles.forEach((p) => (p.mesh.material as THREE.Material).dispose());
    this.ghostMatOk.dispose();
    this.ghostMatBad.dispose();
    this.sweetSpotXMesh.geometry.dispose();
    (this.sweetSpotXMesh.material as THREE.Material).dispose();
    this.sweetSpotStarMesh.geometry.dispose();
    (this.sweetSpotStarMesh.material as THREE.Material).dispose();
    Object.values(this.buildingMats).forEach((m) => m.dispose());
    this.buildingGeos.forEach((g) => g.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  // ===== HUD SNAPSHOT =====
  private buildContainerContext(): ContainerContext | null {
    if (!this.activeContainerId) return null;
    const d = this.deployables.find((x) => x.id === this.activeContainerId);
    if (!d || !d.inventory) return null;
    const titles: Record<string, string> = {
      box_small: 'Малый ящик',
      box_large: 'Большой ящик',
      tc: 'Шкаф с инструментами (TC)',
      furnace: 'Печь',
      large_furnace: 'Большая печь',
      campfire: 'Костёр',
      oil_refinery: 'Нефтеперерабатывающий завод',
      recycler: 'Переработчик (Recycler)',
      research_table: 'Исследовательский стол',
      repair_bench: 'Ремонтный верстак',
      corpse: 'Труп / Рюкзак',
      loot_crate: 'Ящик с лутом',
      food_crate: 'Ящик с едой',
      military_crate: 'Военный ящик',
      elite_crate: 'Элитный ящик',
      airdrop_crate: 'Аирдроп',
      locked_crate: 'Закрытый ящик Chinook',
    };
    const upkeepCost = d.type === 'tc' ? calculateUpkeepCost(this.buildings.filter((b) => !b.isAi)) : undefined;
    return {
      id: d.id,
      type: d.type,
      title: titles[d.type] ?? 'Контейнер',
      slots: d.inventory,
      active: d.active,
      upkeepCost,
      upkeepHours: d.type === 'tc' ? 24 : undefined,
      authorizedIds: d.authorizedIds,
      progress: d.progress,
      maxProgress: d.type === 'recycler' ? 3 : 1,
    };
  }

  private getInteractPrompt(): { label: string | null; sub: string | null } {
    if (this.phase !== 'playing' || this.menuOpen) return { label: null, sub: null };
    if (this.activeVehicleId) {
      const av = this.vehicles.find((v) => v.id === this.activeVehicleId);
      return { label: `Выйти: ${av?.name ?? 'техника'} [E]`, sub: null };
    }
    if (this.ridingAnimalId) return { label: 'Слезть с лошади [E]', sub: null };
    const nearVendor = this.vendorPositions.find(
      (vp) => Math.hypot(this.px - vp.x, this.pz - vp.z) < 4.8
    );
    if (nearVendor) return { label: `${nearVendor.label} [E]`, sub: 'Безопасная зона · Обмен на скрап' };
    const nearVeh = this.vehicles.find(
      (v) => Math.hypot(this.px - v.x, this.pz - v.z) < 5.0 && Math.abs(this.py - v.y) < 3.5
    );
    if (nearVeh) return { label: `Сесть: ${nearVeh.name} [E]`, sub: `Топливо: ${Math.round(nearVeh.fuel)}/${nearVeh.maxFuel}` };
    const hit = this.getLookTarget(4.5);
    if (!hit) return { label: null, sub: null };
    const t = hit.object.userData.entityType;
    const id = hit.object.userData.entityId as string;
    if (t === 'vehicle') {
      const v = this.vehicles.find((x) => x.id === id);
      if (v) return { label: `Сесть: ${v.name} [E]`, sub: `Топливо: ${Math.round(v.fuel)}/${v.maxFuel}` };
    }
    if (t === 'animal') {
      const a = this.animals.find((x) => x.id === id);
      if (a?.kind === 'horse' && a.state !== 'dead') return { label: 'Оседлать лошадь [E]', sub: null };
      if (a?.state === 'dead') return { label: 'Разделать тушу [ЛКМ]', sub: null };
    }
    if (t === 'deployable') {
      const d = this.deployables.find((x) => x.id === id);
      if (!d) return { label: null, sub: null };
      if (d.type.includes('door')) return { label: `${d.doorOpen ? 'Закрыть' : 'Открыть'} дверь [E]`, sub: d.lock?.locked ? 'Заперто (Кодовый замок)' : null };
      if (d.type === 'switch' || d.type === 'generator') return { label: `${d.active ? 'Выключить' : 'Включить'} [E]`, sub: null };
      if (d.inventory) return { label: `Открыть [E]`, sub: d.type === 'tc' ? 'Шкаф (TC)' : d.type === 'recycler' ? 'Переработчик' : d.type === 'furnace' ? 'Печь' : null };
    }
    const rKind = hit.object.userData.resourceKind as string | undefined;
    if (rKind && ['hemp', 'mushroom', 'pumpkin', 'corn', 'potato', 'berry'].includes(rKind)) {
      return { label: `Собрать: ${getItem(rKind === 'hemp' ? 'cloth' : rKind).shortName} [E]`, sub: null };
    }
    return { label: null, sub: null };
  }

  public emitHud(): void {
    const biome = getBiomeAt(this.px, this.pz, this.py, this.worldConfig.seed);
    const held = this.hotbar[this.selectedHotbar];
    const def = held ? getItem(held.itemId) : null;
    const armorStats = calculateArmorStats(this.armor);
    const interact = this.getInteractPrompt();
    const now = Date.now();
    const av = this.activeVehicleId ? this.vehicles.find((v) => v.id === this.activeVehicleId) : null;

    const snap: HudSnapshot = {
      phase: this.phase,
      vitals: { ...this.vitals },
      status: {
        cold: this.vitals.temperature < 6,
        hot: this.vitals.temperature > 34,
        wet: this.vitals.wet > 15,
        radiation: this.vitals.radiation > 5,
        bleeding: this.vitals.bleeding > 0.5,
        comfort: this.vitals.comfort >= 50,
        poison: this.vitals.poison > 1,
        buildingPrivilege: this.hasBuildingPrivilegeAt(this.px, this.pz),
        buildingBlocked: this.isBuildingBlockedAt(this.px, this.pz),
        safeZone: this.isPlayerInSafeZone(),
        crafting: this.craftQueue.length > 0,
        hungry: this.vitals.calories < 60,
        thirsty: this.vitals.hydration < 40,
        workbenchLevel: this.getNearbyWorkbenchLevel(),
        underwater: this.py + 1.5 < WATER_LEVEL,
        ridingHorse: this.ridingAnimalId !== null,
      },
      armorStats,
      inventory: this.inventory.map((s) => (s ? { ...s } : null)),
      hotbar: this.hotbar.map((s) => (s ? { ...s } : null)),
      armor: this.armor.map((s) => (s ? { ...s } : null)),
      selectedHotbar: this.selectedHotbar,
      activeAmmo: held?.ammo ?? 0,
      activeMagSize: def?.weapon?.magSize ?? 0,
      reloading: this.reloading,
      isAds: this.isAds,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      isAutoRun: this.isAutoRun,
      buildPiece: this.buildPiece,
      hammerMode: this.hammerMode,
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      playerYaw: this.yaw,
      gridLabel: getGridLabel(this.px, this.pz),
      biome,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      fps: this.currentFps,
      interactPrompt: interact.label,
      interactSubtext: interact.sub,
      activeContainer: this.buildContainerContext(),
      craftQueue: [...this.craftQueue],
      unlockedBlueprints: Array.from(this.unlockedBlueprints),
      favorites: Array.from(this.favorites),
      sleepingBags: this.deployables
        .filter((d) => d.type === 'sleeping_bag' || d.type === 'bed')
        .map((d) => ({
          id: d.id,
          name: d.name ?? (d.type === 'bed' ? 'Кровать' : 'Спальник'),
          color: d.color ?? '#cd412b',
          x: d.x, z: d.z,
          cooldownSec: Math.max(0, Math.ceil(((d.cooldownUntil ?? 0) - now) / 1000)),
          isBed: d.type === 'bed',
        })),
      corpsePos: this.corpsePos,
      markers: [...this.markers],
      monuments: this.monuments,
      events: this.events.getSnapshot(),
      deathInfo: this.deathInfo,
      combatLog: this.combatLog,
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      notifications: this.notifications.filter((n) => now - n.ts < 4200),
      worldConfig: this.worldConfig,
      settings: this.settings,
      godMode: this.godMode,
      noclip: this.noclip,
      codeLockPrompt: this.codeLockPrompt,
      pointerLocked: this.pointerLocked,
      lastSavedAt: this.lastSavedAt,
      hasSave: this.hasSave,
      terrainSize: WORLD_SIZE,
      seed: this.worldConfig.seed,
      activeWeaponRecoil: this.recoilAnim,
      wireSourceId: this.wireSourceId,
      loadingAssets: this.loadingAssets,
      loadingProgress: this.loadingProgress,
      loadingLabel: this.loadingLabel,
      contextLost: this.contextLost,
      activeVehicle: av
        ? {
            id: av.id,
            kind: av.kind,
            name: av.name,
            hp: Math.round(av.hp),
            maxHp: av.maxHp,
            fuel: Math.round(av.fuel),
            maxFuel: av.maxFuel,
            speedKmh: Math.round(Math.abs(av.speed) * 3.6),
            altitude: VEHICLE_SPECS[av.kind].isAir ? Math.round(av.y) : undefined,
            isAir: VEHICLE_SPECS[av.kind].isAir,
          }
        : null,
      shopKind: this.shopKind,
    };

    this.onHudUpdate(snap);
  }
}
