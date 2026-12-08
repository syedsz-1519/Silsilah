import {
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type ThreeStageModelId = 'astrolabe' | 'observatory' | 'masjid-core';

interface HotspotInfo {
  id: string;
  label: string;
  detail: string;
  position: THREE.Vector3;
}

interface ThreeStageViewportProps {
  onCaptureToReel?: (dataUrl: string) => void;
  onCaptureToGenieSeed?: (dataUrl: string) => void;
}

const MODELS: { id: ThreeStageModelId; name: string; subtitle: string }[] = [
  {
    id: 'astrolabe',
    name: 'Brass Celestial Astrolabe',
    subtitle: 'Engraved meridian rings · 14-point lunar rete · basalt plinth',
  },
  {
    id: 'observatory',
    name: 'Sacred Geometry Observatory',
    subtitle: 'Counter-rotating Khatam octagrams · emerald quartz core · orb nodes',
  },
  {
    id: 'masjid-core',
    name: 'Masjid Circuit Core',
    subtitle: 'Ribbed sanctuary dome · twin minarets · luminous PCB floor trace',
  },
];

const CAMERA_PRESETS: Record<
  string,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  hero: { pos: [4.2, 2.7, 5.2], target: [0, 0.85, 0], label: 'Hero' },
  front: { pos: [0, 1.35, 6.2], target: [0, 0.9, 0], label: 'Front' },
  aerial: { pos: [0.4, 6.6, 3.6], target: [0, 0.5, 0], label: 'Aerial' },
  closeup: { pos: [2.1, 1.65, 2.5], target: [0, 1.15, 0], label: 'Detail' },
};

function makeCalligraphyRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#b48a3e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#3b280c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(1024, 14);
    ctx.moveTo(0, 114);
    ctx.lineTo(1024, 114);
    ctx.stroke();

    for (let i = 0; i < 64; i += 1) {
      const x = (i / 64) * 1024;
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.lineTo(x, i % 4 === 0 ? 34 : 24);
      ctx.stroke();
    }

    ctx.fillStyle = '#2d1c05';
    ctx.font = 'bold 28px Amiri, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const phrases = ['وَقُل رَّبِّ زِدْنِي عِلْمًا', 'بِسْمِ اللَّهِ', 'إِتْقَانُ العَمَلِ', 'سِلْسِلَة'];
    for (let i = 0; i < 4; i += 1) {
      ctx.fillText(phrases[i], i * 256 + 128, 66);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCircuitFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c141d';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 2;
    for (let r = 48; r <= 230; r += 36) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(245, 196, 87, 0.42)';
    for (let a = 0; a < 12; a += 1) {
      const rad = (a / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(rad) * 48, 256 + Math.sin(rad) * 48);
      ctx.lineTo(256 + Math.cos(rad) * 230, 256 + Math.sin(rad) * 230);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(256 + Math.cos(rad) * 192, 256 + Math.sin(rad) * 192, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildAstrolabeStage(
  brassTex: THREE.CanvasTexture,
): { group: THREE.Group; animate: (t: number) => void; hotspots: HotspotInfo[] } {
  const root = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    map: brassTex,
    metalness: 0.88,
    roughness: 0.24,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    metalness: 0.65,
    roughness: 0.42,
  });
  const emeraldCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x10b981,
    emissive: 0x064e3b,
    emissiveIntensity: 0.45,
    metalness: 0.15,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });

  // Plinth pedestal
  const baseDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.8, 0.28, 32),
    darkMetalMat,
  );
  baseDisc.position.y = 0.14;
  baseDisc.receiveShadow = true;
  baseDisc.castShadow = true;
  root.add(baseDisc);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.055, 16, 48),
    brassMat,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.3;
  root.add(collar);

  const cradleStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.22, 0.72, 16),
    brassMat,
  );
  cradleStem.position.y = 0.62;
  cradleStem.castShadow = true;
  root.add(cradleStem);

  const assembly = new THREE.Group();
  assembly.position.y = 1.68;
  root.add(assembly);

  // Outer meridian ring
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.085, 24, 96),
    brassMat,
  );
  outerRing.castShadow = true;
  assembly.add(outerRing);

  // Inner ecliptic rete ring
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.06, 0.055, 20, 72),
    brassMat,
  );
  innerRing.rotation.y = 0.55;
  innerRing.castShadow = true;
  assembly.add(innerRing);

  // Crossbar + star pointers
  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 2.7, 12),
    darkMetalMat,
  );
  crossbar.rotation.z = Math.PI / 2;
  assembly.add(crossbar);

  const pointerRing = new THREE.Group();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.26, 8),
      brassMat,
    );
    cone.position.set(Math.cos(angle) * 0.88, Math.sin(angle) * 0.88, 0);
    cone.rotation.z = angle - Math.PI / 2;
    pointerRing.add(cone);
  }
  assembly.add(pointerRing);

  // Central luminous orb
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 1),
    emeraldCrystalMat,
  );
  orb.castShadow = true;
  assembly.add(orb);

  // Throne (Kursi) crown
  const kursi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.34, 0.26, 6),
    brassMat,
  );
  kursi.position.y = 1.54;
  assembly.add(kursi);

  const ringLoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.03, 12, 32),
    brassMat,
  );
  ringLoop.position.y = 1.78;
  assembly.add(ringLoop);

  const hotspots: HotspotInfo[] = [
    {
      id: 'kursi',
      label: 'Al-Kursi Throne',
      detail: 'Engraved suspension crown aligning celestial longitude with local horizon.',
      position: new THREE.Vector3(0, 3.25, 0),
    },
    {
      id: 'rete',
      label: 'Ecliptic Rete Ring',
      detail: 'Counter-rotating star-pointer lattice tracking lunar & solar coordinates.',
      position: new THREE.Vector3(0.95, 1.75, 0.2),
    },
    {
      id: 'core',
      label: 'Emerald Meridian Core',
      detail: 'Refractive crystal anchor symbolizing sacred knowledge & precision craft.',
      position: new THREE.Vector3(0, 1.68, 0.35),
    },
  ];

  return {
    group: root,
    hotspots,
    animate: (t: number) => {
      innerRing.rotation.y = t * 0.42;
      innerRing.rotation.x = Math.sin(t * 0.35) * 0.25;
      pointerRing.rotation.z = -t * 0.28;
      orb.rotation.y = t * 0.7;
      orb.rotation.x = Math.sin(t * 0.6) * 0.2;
      assembly.rotation.y = Math.sin(t * 0.18) * 0.28;
    },
  };
}

function buildObservatoryStage(
  circuitTex: THREE.CanvasTexture,
): { group: THREE.Group; animate: (t: number) => void; hotspots: HotspotInfo[] } {
  const root = new THREE.Group();

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x161b26,
    map: circuitTex,
    metalness: 0.45,
    roughness: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe5c457,
    metalness: 0.9,
    roughness: 0.2,
  });
  const emeraldGlass = new THREE.MeshPhysicalMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.38,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
  });

  // Octagonal platform
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.3, 0.24, 8),
    obsidianMat,
  );
  floor.position.y = 0.12;
  floor.receiveShadow = true;
  root.add(floor);

  const octagramA = new THREE.Group();
  const octagramB = new THREE.Group();
  octagramA.position.y = 1.55;
  octagramB.position.y = 1.55;

  const makeSquareFrame = (size: number, thickness: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    const half = size / 2;
    const barGeoH = new THREE.BoxGeometry(size, thickness, thickness);
    const barGeoV = new THREE.BoxGeometry(thickness, size, thickness);
    const top = new THREE.Mesh(barGeoH, mat);
    top.position.y = half;
    const bot = new THREE.Mesh(barGeoH, mat);
    bot.position.y = -half;
    const left = new THREE.Mesh(barGeoV, mat);
    left.position.x = -half;
    const right = new THREE.Mesh(barGeoV, mat);
    right.position.x = half;
    g.add(top, bot, left, right);
    return g;
  };

  // Khatam 8-pointed star (two 45deg rotated square frames)
  const sq1 = makeSquareFrame(2.05, 0.09, goldMat);
  const sq2 = makeSquareFrame(2.05, 0.09, goldMat);
  sq2.rotation.z = Math.PI / 4;
  octagramA.add(sq1, sq2);

  const innerSq1 = makeSquareFrame(1.42, 0.07, goldMat);
  const innerSq2 = makeSquareFrame(1.42, 0.07, goldMat);
  innerSq2.rotation.z = Math.PI / 4;
  octagramB.add(innerSq1, innerSq2);

  root.add(octagramA, octagramB);

  // Floating crystal dodecahedron
  const core = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.46, 0),
    emeraldGlass,
  );
  core.position.y = 1.55;
  core.castShadow = true;
  root.add(core);

  // Orbiting data nodes
  const orbitNodes = new THREE.Group();
  orbitNodes.position.y = 1.55;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const node = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 16, 16),
      i % 2 === 0 ? emeraldGlass : goldMat,
    );
    node.position.set(Math.cos(a) * 1.62, 0, Math.sin(a) * 1.62);
    orbitNodes.add(node);
  }
  root.add(orbitNodes);

  const hotspots: HotspotInfo[] = [
    {
      id: 'khatam',
      label: 'Khatam Octagram Frame',
      detail: 'Intersecting sacred squares representing order, symmetry, and algorithmic balance.',
      position: new THREE.Vector3(1.15, 2.35, 0),
    },
    {
      id: 'quartz',
      label: 'Harmonic Core',
      detail: 'Central refractive dodecahedron glowing with synchronized emerald illumination.',
      position: new THREE.Vector3(0, 1.55, 0.45),
    },
  ];

  return {
    group: root,
    hotspots,
    animate: (t: number) => {
      octagramA.rotation.y = t * 0.24;
      octagramB.rotation.y = -t * 0.36;
      octagramB.rotation.x = Math.sin(t * 0.45) * 0.22;
      core.rotation.y = t * 0.55;
      core.position.y = 1.55 + Math.sin(t * 1.4) * 0.08;
      orbitNodes.rotation.y = -t * 0.5;
    },
  };
}

function buildMasjidCircuitStage(
  circuitTex: THREE.CanvasTexture,
  brassTex: THREE.CanvasTexture,
): { group: THREE.Group; animate: (t: number) => void; hotspots: HotspotInfo[] } {
  const root = new THREE.Group();

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x111927,
    map: circuitTex,
    metalness: 0.4,
    roughness: 0.45,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xe9e7f1,
    metalness: 0.12,
    roughness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    map: brassTex,
    metalness: 0.88,
    roughness: 0.22,
  });
  const glowEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });

  // Circuit foundation
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.5, 0.22, 32),
    floorMat,
  );
  plinth.position.y = 0.11;
  plinth.receiveShadow = true;
  root.add(plinth);

  // Sanctuary drum + arched pillars
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.2, 0.92, 24),
    marbleMat,
  );
  drum.position.y = 0.68;
  drum.castShadow = true;
  drum.receiveShadow = true;
  root.add(drum);

  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.95, 12),
      goldMat,
    );
    pillar.position.set(Math.cos(angle) * 1.24, 0.68, Math.sin(angle) * 1.24);
    pillar.castShadow = true;
    root.add(pillar);
  }

  // Ribbed sanctuary dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.12, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.56),
    marbleMat,
  );
  dome.position.y = 1.12;
  dome.castShadow = true;
  root.add(dome);

  const collarBand = new THREE.Mesh(
    new THREE.TorusGeometry(1.13, 0.045, 16, 48),
    goldMat,
  );
  collarBand.rotation.x = Math.PI / 2;
  collarBand.position.y = 1.14;
  root.add(collarBand);

  // Finial spire
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.05, 0.52, 12),
    goldMat,
  );
  spire.position.y = 2.48;
  root.add(spire);

  const crescent = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.025, 12, 32, Math.PI * 1.45),
    goldMat,
  );
  crescent.position.y = 2.86;
  crescent.rotation.z = Math.PI * 0.28;
  root.add(crescent);

  // Twin circuit minarets
  const minarets: THREE.Group[] = [];
  [-1.65, 1.65].forEach((xOffset) => {
    const m = new THREE.Group();
    m.position.set(xOffset, 0.22, -0.55);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.2, 2.15, 16),
      marbleMat,
    );
    shaft.position.y = 1.07;
    shaft.castShadow = true;
    m.add(shaft);

    const balcony = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.035, 12, 24),
      goldMat,
    );
    balcony.rotation.x = Math.PI / 2;
    balcony.position.y = 1.68;
    m.add(balcony);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      glowEmeraldMat,
    );
    beacon.position.y = 2.34;
    m.add(beacon);

    root.add(m);
    minarets.push(m);
  });

  // Animated floating circuit pulse ring
  const pulseRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.68, 0.025, 12, 64),
    glowEmeraldMat,
  );
  pulseRing.rotation.x = Math.PI / 2;
  pulseRing.position.y = 0.28;
  root.add(pulseRing);

  const hotspots: HotspotInfo[] = [
    {
      id: 'dome',
      label: 'Acoustic Sanctuary Dome',
      detail: 'Seamless marble cupola crowned by a calligraphic meridian ring and crescent finial.',
      position: new THREE.Vector3(0, 2.25, 0.5),
    },
    {
      id: 'minaret',
      label: 'Telemetry Minarets',
      detail: 'Twin spires fitted with clean-energy beacons illuminating the circuit terrace.',
      position: new THREE.Vector3(1.65, 2.55, -0.55),
    },
  ];

  return {
    group: root,
    hotspots,
    animate: (t: number) => {
      pulseRing.position.y = 0.35 + ((t * 0.45) % 1.4);
      const scale = 1 - ((t * 0.45) % 1.4) * 0.28;
      pulseRing.scale.setScalar(Math.max(0.55, scale));
      crescent.rotation.y = t * 0.45;
      minarets.forEach((m, idx) => {
        const beacon = m.children[2];
        if (beacon) {
          beacon.rotation.y = t * (idx === 0 ? 0.9 : -0.9);
        }
      });
    },
  };
}

export function ThreeStageViewport({
  onCaptureToReel,
  onCaptureToGenieSeed,
}: ThreeStageViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [selectedModel, setSelectedModel] = useState<ThreeStageModelId>('astrolabe');
  const [isRotating, setIsRotating] = useState(true);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [activeHotspot, setActiveHotspot] = useState<HotspotInfo | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [captureNotice, setCaptureNotice] = useState<string | null>(null);

  const rotatingRef = useRef(isRotating);
  useEffect(() => {
    rotatingRef.current = isRotating;
  }, [isRotating]);

  const cameraCtrlRef = useRef<{
    setPreset: (key: string) => void;
    reset: () => void;
    capturePng: () => string | null;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL rendering context could not be initialized on this device.');
      return undefined;
    }

    setWebglError(null);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c0f17');
    scene.fog = new THREE.FogExp2('#0c0f17', 0.042);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
    camera.position.set(4.2, 2.7, 5.2);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 0.9, 0);
    controls.minDistance = 2.1;
    controls.maxDistance = 12.5;
    controls.maxPolarAngle = Math.PI * 0.49;

    // 3-point lighting
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
    keyLight.position.set(4.5, 7.5, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x8bb6ff, 0.95);
    fillLight.position.set(-5.0, 3.2, -3.5);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x10b981, 1.4, 12);
    rimLight.position.set(0, 2.4, -3.8);
    scene.add(rimLight);

    // Subtle reflective ground plane
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(14, 64),
      new THREE.MeshStandardMaterial({
        color: 0x0f131d,
        metalness: 0.3,
        roughness: 0.72,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const brassTex = makeCalligraphyRingTexture();
    const circuitTex = makeCircuitFloorTexture();

    const stageData =
      selectedModel === 'astrolabe'
        ? buildAstrolabeStage(brassTex)
        : selectedModel === 'observatory'
          ? buildObservatoryStage(circuitTex)
          : buildMasjidCircuitStage(circuitTex, brassTex);

    scene.add(stageData.group);

    // Hotspot marker sprites
    const hotspotMeshes: THREE.Mesh[] = [];
    const markerGeo = new THREE.SphereGeometry(0.085, 16, 16);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0xf6d365,
      transparent: true,
      opacity: 0.9,
    });
    stageData.hotspots.forEach((h) => {
      const m = new THREE.Mesh(markerGeo, markerMat);
      m.position.copy(h.position);
      m.userData = { hotspot: h };
      scene.add(m);
      hotspotMeshes.push(m);
    });

    setActiveHotspot(stageData.hotspots[0] ?? null);

    // Resize observer
    const updateSize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hotspotMeshes, false);
      if (hits.length > 0) {
        const hs = hits[0].object.userData.hotspot as HotspotInfo | undefined;
        if (hs) setActiveHotspot(hs);
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError('WebGL context lost. Attempting automatic restoration...');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    cameraCtrlRef.current = {
      setPreset: (key: string) => {
        const p = CAMERA_PRESETS[key];
        if (!p) return;
        camera.position.set(...p.pos);
        controls.target.set(...p.target);
        controls.update();
      },
      reset: () => {
        camera.position.set(4.2, 2.7, 5.2);
        controls.target.set(0, 0.9, 0);
        controls.update();
      },
      capturePng: () => {
        renderer.render(scene, camera);
        return canvas.toDataURL('image/png');
      },
    };

    const clock = new THREE.Clock();
    let elapsed = 0;
    let rafId = 0;
    const renderLoop = () => {
      const dt = Math.min(0.05, clock.getDelta());
      if (rotatingRef.current) {
        elapsed += dt;
        stageData.animate(elapsed);
      }
      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });

      brassTex.dispose();
      circuitTex.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [selectedModel]);

  const handleCapture = (target: 'reel' | 'genie') => {
    const dataUrl = cameraCtrlRef.current?.capturePng();
    if (!dataUrl) return;
    if (target === 'reel' && onCaptureToReel) {
      onCaptureToReel(dataUrl);
      setCaptureNotice('3D stage frame sent to Reel Studio avatar/background.');
    } else if (target === 'genie' && onCaptureToGenieSeed) {
      onCaptureToGenieSeed(dataUrl);
      setCaptureNotice('3D frame loaded into Genie 4 reference image.');
    }
    window.setTimeout(() => setCaptureNotice(null), 3500);
  };

  const activeMeta = MODELS.find((m) => m.id === selectedModel) ?? MODELS[0];

  return (
    <div className="flex flex-col gap-3">
      {/* Stage Canvas Container */}
      <div
        ref={containerRef}
        className="relative h-[66vh] min-h-[460px] w-full overflow-hidden rounded-2xl border border-[#C5C5D5] bg-[#0c0f17] dark:border-[#444653]"
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full cursor-grab active:cursor-grabbing"
        />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0c0f17]/90 p-6 text-center text-xs text-rose-300">
            {webglError}
          </div>
        )}

        {/* Top-Left Model Title Overlay (Minimal, no backdrop-filter over WebGL) */}
        <div
          className="pointer-events-none absolute top-3.5 left-3.5 max-w-sm rounded-xl border border-white/10 px-3.5 py-2.5 text-white"
          style={{ backgroundColor: 'rgba(12, 15, 23, 0.84)' }}
        >
          <div className="font-headline text-sm font-bold tracking-tight">
            {activeMeta.name}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-300">
            {activeMeta.subtitle}
          </div>
        </div>

        {/* Top-Right Hotspot Readout */}
        {activeHotspot && (
          <div
            className="absolute top-3.5 right-3.5 max-w-xs rounded-xl border border-amber-400/25 px-3.5 py-2.5 text-white"
            style={{ backgroundColor: 'rgba(12, 15, 23, 0.84)' }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <Sparkles className="h-3 w-3" />
              <span>{activeHotspot.label}</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">
              {activeHotspot.detail}
            </p>
          </div>
        )}

        {captureNotice && (
          <div
            className="absolute top-16 left-3.5 rounded-lg border border-emerald-400/40 px-3 py-1.5 text-[11px] font-semibold text-emerald-300"
            style={{ backgroundColor: 'rgba(6, 40, 30, 0.92)' }}
          >
            {captureNotice}
          </div>
        )}

        {/* Collapsible Compact Bottom Dock (<= 15% height, zero backdrop-filter over WebGL) */}
        <div
          className="absolute right-3 bottom-3 left-3 rounded-xl border border-white/12 px-3 py-2 text-white"
          style={{ backgroundColor: 'rgba(18, 19, 25, 0.86)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedModel(m.id)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    selectedModel === m.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/8 text-zinc-200 hover:bg-white/15'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsRotating((r) => !r)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-100 hover:bg-white/20"
              >
                {isRotating ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{isRotating ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => cameraCtrlRef.current?.reset()}
                aria-label="Reset camera"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-100 hover:bg-white/20"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setDockExpanded((v) => !v)}
                aria-label="Toggle camera dock"
                className="inline-flex cursor-pointer items-center rounded-lg bg-white/10 px-2 py-1 text-[11px] text-zinc-200 hover:bg-white/20"
              >
                {dockExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {dockExpanded && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Camera:
                </span>
                {Object.entries(CAMERA_PRESETS).map(([key, p]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => cameraCtrlRef.current?.setPreset(key)}
                    className="cursor-pointer rounded-md bg-white/8 px-2 py-0.5 text-[11px] text-zinc-200 hover:bg-white/18"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {onCaptureToReel && (
                  <button
                    type="button"
                    onClick={() => handleCapture('reel')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                  >
                    <Camera className="h-3 w-3" />
                    <span>Snap to Reel Studio</span>
                  </button>
                )}
                {onCaptureToGenieSeed && (
                  <button
                    type="button"
                    onClick={() => handleCapture('genie')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-300"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Seed Genie 4</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
