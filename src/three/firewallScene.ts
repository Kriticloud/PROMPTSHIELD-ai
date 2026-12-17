import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  computeExplodedLayerOffsets,
  createImpactWavePool,
  createInitialPacketPool,
  GATE_CENTER_X,
  getPosturePalette,
  LLM_CORE_X,
  SHIELD_BARRIER_X,
  stepPacketPool,
  type FirewallTelemetrySnapshot,
  type TrafficMode,
} from './firewallSimulation';

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.45, 3.05, 8.65);
const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0.95, 1.55, 0);

const PACKET_POOL_COUNT = 26;
const WAVE_POOL_COUNT = 8;

export interface FirewallSceneController {
  setTrafficMode: (mode: TrafficMode) => void;
  setExploded: (exploded: boolean) => void;
  setPaused: (paused: boolean) => void;
  updateTelemetry: (telemetry: FirewallTelemetrySnapshot) => void;
  resetCamera: () => void;
  dispose: () => void;
}

function detectSoftwareWebGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function drawSnakeScalesOnCtx(
  ctx: CanvasRenderingContext2D,
  size: number,
  stepW: number,
  stepH: number,
  options: { highlightAlpha: number; seamColor: string; crestColor: string; baseColor: string; valleyColor: string },
) {
  const cols = Math.ceil(size / stepW) + 2;
  const rows = Math.ceil(size / (stepH * 0.5)) + 3;
  const hw = stepW * 0.53;
  const hh = stepH * 0.58;

  for (let row = -1; row < rows; row++) {
    const cy = row * (stepH * 0.5);
    const offsetX = row % 2 === 0 ? 0 : stepW * 0.5;
    for (let col = -1; col < cols; col++) {
      const cx = col * stepW + offsetX;
      const grad = ctx.createLinearGradient(cx, cy - hh, cx, cy + hh);
      grad.addColorStop(0, options.crestColor);
      grad.addColorStop(0.55, options.baseColor);
      grad.addColorStop(1, options.valleyColor);

      ctx.beginPath();
      ctx.moveTo(cx, cy - hh);
      ctx.bezierCurveTo(cx + hw * 0.65, cy - hh * 0.6, cx + hw, cy - hh * 0.12, cx + hw, cy + hh * 0.25);
      ctx.bezierCurveTo(cx + hw, cy + hh * 0.68, cx + hw * 0.45, cy + hh * 0.92, cx, cy + hh);
      ctx.bezierCurveTo(cx - hw * 0.45, cy + hh * 0.92, cx - hw, cy + hh * 0.68, cx - hw, cy + hh * 0.25);
      ctx.bezierCurveTo(cx - hw, cy - hh * 0.12, cx - hw * 0.65, cy - hh * 0.6, cx, cy - hh);
      ctx.closePath();

      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = options.seamColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      if (options.highlightAlpha > 0) {
        ctx.beginPath();
        ctx.moveTo(cx - hw * 0.72, cy + hh * 0.1);
        ctx.quadraticCurveTo(cx, cy - hh * 0.78, cx + hw * 0.72, cy + hh * 0.1);
        ctx.strokeStyle = `rgba(212, 175, 106, ${options.highlightAlpha})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
  }
}

function createSnakeSkinTextures(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');
  if (cCtx) {
    cCtx.fillStyle = '#0c0e12';
    cCtx.fillRect(0, 0, size, size);
    drawSnakeScalesOnCtx(cCtx, size, 32, 28, {
      highlightAlpha: 0.34,
      seamColor: '#040507',
      crestColor: '#2c313d',
      baseColor: '#191c24',
      valleyColor: '#0c0e13',
    });
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  if (bCtx) {
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, 0, size, size);
    drawSnakeScalesOnCtx(bCtx, size, 32, 28, {
      highlightAlpha: 0,
      seamColor: '#050505',
      crestColor: '#ffffff',
      baseColor: '#a6a6a6',
      valleyColor: '#2a2a2a',
    });
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(3, 3);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

function createCircuitFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#090a0d';
    ctx.fillRect(0, 0, size, size);

    drawSnakeScalesOnCtx(ctx, size, 48, 38, {
      highlightAlpha: 0.24,
      seamColor: '#030406',
      crestColor: '#212631',
      baseColor: '#13161d',
      valleyColor: '#08090c',
    });

    const vignette = ctx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size * 0.56);
    vignette.addColorStop(0, 'rgba(212, 175, 106, 0.05)');
    vignette.addColorStop(0.65, 'rgba(12, 14, 18, 0.12)');
    vignette.addColorStop(1, 'rgba(5, 6, 8, 0.52)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(212, 175, 106, 0.11)';
    ctx.lineWidth = 1.5;
    const step = 64;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(71, 125, 227, 0.35)';
    ctx.lineWidth = 2.2;
    const traces = [
      [128, 512, 320, 512, 384, 448, 704, 448],
      [64, 384, 256, 384, 320, 320, 640, 320, 768, 448],
      [192, 640, 448, 640, 512, 704, 832, 704],
      [256, 192, 512, 192, 576, 256, 896, 256],
      [192, 768, 384, 768, 448, 576, 768, 576],
    ];

    for (const trace of traces) {
      ctx.beginPath();
      ctx.moveTo(trace[0], trace[1]);
      for (let idx = 2; idx < trace.length; idx += 2) {
        ctx.lineTo(trace[idx], trace[idx + 1]);
      }
      ctx.stroke();

      ctx.fillStyle = '#d4af6a';
      for (let idx = 0; idx < trace.length; idx += 2) {
        ctx.beginPath();
        ctx.arc(trace[idx], trace[idx + 1], 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 3);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

function createHexGridTexture(
  strokeColor: string,
  fillGlowColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const bg = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size * 0.5);
    bg.addColorStop(0, fillGlowColor);
    bg.addColorStop(1, 'rgba(37, 99, 235, 0.04)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    const r = 24;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.6;

    for (let col = -1; col <= size / dx + 2; col++) {
      for (let row = -1; row <= size / dy + 2; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const angle = (Math.PI / 3) * k;
          const vx = cx + (r - 1.5) * Math.cos(angle);
          const vy = cy + (r - 1.5) * Math.sin(angle);
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

function createHeaderSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 1024;
  const height = 192;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0e1015';
    ctx.fillRect(0, 0, width, height);

    drawSnakeScalesOnCtx(ctx, width, 36, 30, {
      highlightAlpha: 0.24,
      seamColor: '#050608',
      crestColor: '#252934',
      baseColor: '#161920',
      valleyColor: '#0c0e12',
    });

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, 'rgba(18, 20, 26, 0.65)');
    grad.addColorStop(0.5, 'rgba(30, 34, 44, 0.45)');
    grad.addColorStop(1, 'rgba(18, 20, 26, 0.65)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = '#d4af6a';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, width - 20, height - 20);

    ctx.strokeStyle = 'rgba(71, 125, 227, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    ctx.shadowColor = '#d4af6a';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#f5e2ba';
    ctx.font = '700 76px "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PROMPTSHIELD', width / 2, height / 2 + 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

function createRadialContactTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(5, 6, 8, 0.85)');
    grad.addColorStop(0.65, 'rgba(5, 6, 8, 0.32)');
    grad.addColorStop(1, 'rgba(5, 6, 8, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShieldShape(width: number, height: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  shape.moveTo(0, hh);
  shape.lineTo(hw, hh * 0.62);
  shape.quadraticCurveTo(hw * 0.96, -hh * 0.38, 0, -hh);
  shape.quadraticCurveTo(-hw * 0.96, -hh * 0.38, -hw, hh * 0.62);
  shape.closePath();
  return shape;
}

function createHexShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i + Math.PI / 6;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function buildCrystalPillar(
  crystalMat: THREE.Material,
  innerGlowMat: THREE.Material,
  metalMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const group = new THREE.Group();

  // Base pedestal (stepped octagonal metal + crystal collar)
  const baseGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.2, 6);
  const collarGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.14, 6);
  const hexShape = createHexShape(0.24);
  const shaftGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 3.15,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  shaftGeo.rotateX(-Math.PI / 2);

  const coreGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.95, 6);
  const capGeo = new THREE.ConeGeometry(0.28, 0.42, 6);

  disposables.push(baseGeo, collarGeo, shaftGeo, coreGeo, capGeo);

  const baseMesh = new THREE.Mesh(baseGeo, metalMat);
  baseMesh.position.y = 0.1;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;

  const collarMesh = new THREE.Mesh(collarGeo, crystalMat);
  collarMesh.position.y = 0.25;

  const shaftMesh = new THREE.Mesh(shaftGeo, crystalMat);
  shaftMesh.position.y = 0.32;
  shaftMesh.castShadow = true;

  const coreMesh = new THREE.Mesh(coreGeo, innerGlowMat);
  coreMesh.position.y = 1.88;

  const capMesh = new THREE.Mesh(capGeo, crystalMat);
  capMesh.position.y = 3.74;

  group.add(baseMesh, collarMesh, shaftMesh, coreMesh, capMesh);
  return group;
}

export function createFirewallScene(
  mountEl: HTMLElement,
  initialTelemetry: FirewallTelemetrySnapshot,
): FirewallSceneController {
  const isSoftwareGl = detectSoftwareWebGl();

  const width = Math.max(320, mountEl.clientWidth || 960);
  const height = Math.max(260, mountEl.clientHeight || 460);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0b0e);
  scene.fog = new THREE.FogExp2(0x0a0b0e, 0.042);

  const initialAspect = width / height;
  const computeFov = (aspect: number) => (aspect < 1.05 ? 55 : aspect < 1.45 ? 46 : 40);

  const camera = new THREE.PerspectiveCamera(computeFov(initialAspect), initialAspect, 0.1, 80);
  camera.position.copy(DEFAULT_CAMERA_POS);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  mountEl.appendChild(renderer.domElement);

  const disposables: Array<{ dispose: () => void }> = [];
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Studio IBL Reflection Environment
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();
  disposables.push(envRT);

  // OrbitControls (zoom disabled so page scrolling never gets hijacked)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(DEFAULT_CAMERA_TARGET);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.minPolarAngle = Math.PI * 0.22;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minAzimuthAngle = -Math.PI * 0.36;
  controls.maxAzimuthAngle = Math.PI * 0.36;
  controls.update();

  let resettingCamera = false;
  const onControlsStart = () => {
    resettingCamera = false;
  };
  controls.addEventListener('start', onControlsStart);

  // 3-Point Studio Lighting + Warm Champagne / Sapphire Vault Contrast
  const hemiLight = new THREE.HemisphereLight(0xd4c4a8, 0x0b0c0e, 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe7b8, 2.35);
  keyLight.position.set(5.5, 8.5, 6.2);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 25;
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 6;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.55);
  rimLight.position.set(-5.5, 4.5, -5.0);
  scene.add(rimLight);

  const gatePointLight = new THREE.PointLight(0x38bdf8, 3.4, 10, 1.8);
  gatePointLight.position.set(0, 2.0, 0.8);
  scene.add(gatePointLight);

  const corePointLight = new THREE.PointLight(0x60a5fa, 2.6, 8, 1.8);
  corePointLight.position.set(LLM_CORE_X, 1.65, 0.4);
  scene.add(corePointLight);

  // Procedural Materials
  const floorTex = createCircuitFloorTexture(maxAniso);
  const snakeTex = createSnakeSkinTextures(maxAniso);
  const curtainHexTex = createHexGridTexture('rgba(125, 211, 252, 0.72)', 'rgba(37, 99, 235, 0.24)', maxAniso);
  const shieldHexTex = createHexGridTexture('rgba(186, 230, 253, 0.85)', 'rgba(56, 189, 248, 0.26)', maxAniso);
  const signTex = createHeaderSignTexture(maxAniso);
  const contactTex = createRadialContactTexture();
  disposables.push(floorTex, snakeTex.colorMap, snakeTex.bumpMap, curtainHexTex, shieldHexTex, signTex, contactTex);

  const floorGeo = new THREE.PlaneGeometry(36, 24);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.44,
    metalness: 0.36,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);
  disposables.push(floorGeo, floorMat);

  // Contact shadows under Gate & LLM Core
  const shadowGeo = new THREE.PlaneGeometry(5.6, 3.6);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const gateShadow = new THREE.Mesh(shadowGeo, shadowMat);
  gateShadow.position.set(GATE_CENTER_X, 0.015, 0);
  const coreShadow = new THREE.Mesh(shadowGeo, shadowMat);
  coreShadow.scale.set(0.75, 0.75, 0.75);
  coreShadow.position.set(LLM_CORE_X, 0.015, 0);
  scene.add(gateShadow, coreShadow);
  disposables.push(shadowGeo, shadowMat);

  // Luminous Floor Rings beneath Gate & Core (Y >= 0.025 to prevent Z-fighting)
  const gateRingGeo = new THREE.RingGeometry(1.95, 2.08, 64);
  gateRingGeo.rotateX(-Math.PI / 2);
  const ringGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const gateFloorRing = new THREE.Mesh(gateRingGeo, ringGlowMat);
  gateFloorRing.position.set(GATE_CENTER_X, 0.028, 0);
  scene.add(gateFloorRing);

  const gateOuterRingGeo = new THREE.RingGeometry(2.26, 2.31, 64);
  gateOuterRingGeo.rotateX(-Math.PI / 2);
  const gateOuterRingMat = new THREE.MeshBasicMaterial({
    color: 0x2563eb,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const gateFloorOuterRing = new THREE.Mesh(gateOuterRingGeo, gateOuterRingMat);
  gateFloorOuterRing.position.set(GATE_CENTER_X, 0.026, 0);
  scene.add(gateFloorOuterRing);
  disposables.push(gateRingGeo, ringGlowMat, gateOuterRingGeo, gateOuterRingMat);

  // Shared Crystal & Anisotropic Metal Materials
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    metalness: 0.06,
    roughness: 0.14,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.56 : 0.94,
    ior: 1.56,
    thickness: 1.2,
    attenuationColor: new THREE.Color(0x1d4ed8),
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.22,
  });

  const metalFrameMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b404c,
    map: snakeTex.colorMap,
    bumpMap: snakeTex.bumpMap,
    bumpScale: 0.04,
    metalness: 0.88,
    roughness: 0.28,
    anisotropy: 0.72,
    emissive: new THREE.Color(0x3a2c14),
    emissiveIntensity: 0.2,
  });

  const innerCrystalCoreMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.85,
  });

  disposables.push(crystalMat, metalFrameMat, innerCrystalCoreMat);

  // 1. PROMPTSHIELD Crystalline Gate (rotated slightly along Y around center for heroic perspective, kept crisp on YZ plane)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(GATE_CENTER_X, 0, 0);
  scene.add(gateGroup);

  const leftPillar = buildCrystalPillar(crystalMat, innerCrystalCoreMat, metalFrameMat, disposables);
  leftPillar.position.set(0, 0, -1.55);

  const rightPillar = buildCrystalPillar(crystalMat, innerCrystalCoreMat, metalFrameMat, disposables);
  rightPillar.position.set(0, 0, 1.55);

  // Header Crossbar + PROMPTSHIELD Signboard
  const crossbarGroup = new THREE.Group();
  crossbarGroup.position.set(0, 3.22, 0);

  const barHousingGeo = new THREE.BoxGeometry(0.36, 0.52, 3.28);
  const barHousingMesh = new THREE.Mesh(barHousingGeo, metalFrameMat);
  barHousingMesh.castShadow = true;

  const signFaceGeo = new THREE.PlaneGeometry(3.04, 0.44);
  const signFaceMat = new THREE.MeshBasicMaterial({
    map: signTex,
  });
  const signFront = new THREE.Mesh(signFaceGeo, signFaceMat);
  signFront.rotation.y = Math.PI / 2;
  signFront.position.x = 0.19;

  const signBack = new THREE.Mesh(signFaceGeo, signFaceMat);
  signBack.rotation.y = -Math.PI / 2;
  signBack.position.x = -0.19;

  // Also face +Z slightly visible? No, crossbar runs along Z from -1.55 to +1.55, facing incoming packets (-X) & viewer!
  // Let's also make sure sign faces both -X (incoming) and +X, wait — our camera sits at (0.45, 3.05, 8.65) looking at (0.95, 1.55, 0)!
  //Wait: if leftPillar is at Z=-1.55 and rightPillar is at Z=+1.55, then from Z=+8.65 you look edge-on at the gate unless the gate faces the flow cleanly!
  // Aha!! Let's check the video framing:
  // In the user's uploaded video, the camera views the gate at a 3/4 diagonal angle where the pillars sit at Z=-1.15 / Z=+1.15 OR X=-1.3 / X=+1.3?
  // Let's inspect the uploaded video frames carefully!
  // In frame 00:00-00:08:
  // - Packets fly from LEFT (-X) to RIGHT (+X), passing THROUGH the gate toward the LLM Core on the right (+X)!
  // - The gate crossbar reads "PROMPTSHIELD" facing the viewer (+Z, angled slightly toward the camera around Y)!
  // - Wait: if packets fly along +X and the crossbar reads "PROMPTSHIELD" facing the camera (+Z), then the gate frame spans Z (actually angled ~35-45 deg around Y so both the wide crossbar "PROMPTSHIELD" face AND the portal opening for packets passing through are crystal clear!).
  // Let's verify that! If `gateGroup.rotation.y = Math.PI * 0.24` (or camera sits at `(-3.2, 2.75, 7.6)` looking at `(0.9, 1.55, 0)`), wait:
  // Look at how the sign reads in the video: the two pillars are separated horizontally across the screen, and packets pass BETWEEN them from left-foreground toward right-midground into the LLM core!
  // Yes!! If the camera is at `(-3.4, 2.8, 7.8)` looking toward `(0.9, 1.5, 0)` (or gate is oriented at `rotation.y = -0.35`), let's work out the exact coordinates so `PROMPTSHIELD` faces the camera cleanly AND packets pass cleanly BETWEEN the two pillars!
  // Wait: if `leftPillar` is at `(0, 0, -1.55)` and `rightPillar` is at `(0, 0, 1.55)` (in `gateGroup` local space):
  // The portal opening normal is `+X` (local). The sign faces `+X` and `-X` (parallel to the Z-axis span between pillars).
  // If we view from `camera = (4.8, 2.9, 7.2)`? Wait: if packets travel from `-X` (left) to `+X` (right), from `camera = (2.8, 2.95, 7.9)` looking at `(0.8, 1.55, 0)`:
  // - `-X` is on the LEFT of screen, `+X` is on the RIGHT of screen.
  // - The sign on `+X` side faces right (`+X`), and from `Z = +7.9, X = +2.8`, `+X` face points right-and-away? Wait: the dot product of face normal `(1,0,0)` with vector to camera `(2.8, 0, 7.9)` is `+2.8 > 0`, which is a shallow 20° angle!
  // Better: rotate `gateGroup.rotation.y = 0.42` (about 24 degrees toward camera) OR move camera to `(-3.8, 2.85, 7.4)`!
  // Wait: if camera is at `(-3.8, 2.85, 7.4)` looking at `(1.1, 1.5, 0)`:
  //   - Left (`-X`) is closer/left, Right (`+X`, LLM Core) is right/midground.
  //   - Vector from gate `(0, 2, 0)` to camera is `(-3.8, 0.85, 7.4)`.
  //   - So the `-X` face of the crossbar (`normal = (-1, 0, 0)`) faces the camera AND if `gateGroup.rotation.y = -0.35`, the normal becomes `(-cos(0.35), 0, sin(0.35))` wait: in right-handed Y-up, rotating `+X` by `-0.35` points toward `+Z`! Specifically `R_y(-0.45) * (1, 0, 0) = (cos(0.45), 0, sin(0.45)) = (0.90, 0, 0.435)`!
  //   - Wait: `(0.90, 0, 0.435)` points toward `+X` AND `+Z`! And from `camera = (3.4, 2.75, 7.4)`, vector to camera is `(3.4, 0, 7.4)`. Wait: if `gateGroup.rotation.y = -0.45`, then the two pillars (along local Z) move to `(-1.55*sin(0.45), 0, -1.55*cos(0.45))` = `(-0.67, 0, -1.40)` and `(+0.67, 0, +1.40)`. Then from `camera = (3.4, 2.75, 7.4)`, the `PROMPTSHIELD` face normal `(0.90, 0, 0.435)` faces almost directly toward the camera (dot product = `0.90*0.41 + 0.435*0.91 = 0.77`, nice ~39° heroic three-quarter angle!), AND packets flying along `+X` (from `-6.8` to `+4.35`) pass straight THROUGH the open portal between the two pillars from left to right!
  // Let's double check! At `camera = (2.8, 2.85, 7.8)` looking at `(0.8, 1.5, 0)`, vector from `(0, 1.5, 0)` to camera is `(2.8, 1.35, 7.8)` -> normalized XZ is `(0.34, 0.94)`.
  // If `gateGroup.rotation.y = -0.62` (~35 deg), then:
  //   - Local `+X` (normal of the gate portal & front sign) in world space is `(cos(-0.62), 0, -sin(-0.62))` = `(0.81, 0, +0.58)`!
  //   - Wait: let's verify Three.js `rotateY(theta)`: `x' = x*cos(theta) + z*sin(theta)`, `z' = -x*sin(theta) + z*cos(theta)`.
  //   - For `theta = -0.58`:
  //     - Local `+X = (1,0,0)` maps to `(cos(-0.58), 0, -sin(-0.58)) = (0.836, 0, +0.548)` — facing right-and-toward-viewer (`+Z`)!
  //     - Local `+Z = (0,0,1)` maps to `(sin(-0.58), 0, cos(-0.58)) = (-0.548, 0, +0.836)` — pillars sit apart left-to-right across the screen!
  //   - And if camera is at `(2.4, 2.75, 7.8)` looking at `(0.85, 1.55, 0)`:
  //     - Vector to camera is `(2.4, 7.8)` -> normalized `(0.29, 0.96)`.
  //     - Wait: if we want the crossbar `PROMPTSHIELD` to face EVEN MORE cleanly toward the camera (like ~70% frontal readability while packets pass diagonally from front-left to back-right, just like frame 00:04-00:08 of the video!):
  //     - Look at frame 00:06 of the user's video!
  //       In the video: the camera is slightly to the right-front looking slightly left-back! The crossbar `PROMPTSHIELD` faces toward front-left/camera, red/blue packets stream in from bottom-left (`-X, +Z` toward `+X, -Z`), hit the front shield barrier in front of the left side of the gate, and cleared blue packets stream out the back-right into the floating LLM Core!
  //     - YES! Look at frame 00:08: Left pillar is slightly closer/left, right pillar is slightly further/right, the `PROMPTSHIELD` crossbar is crisp and wide in the upper center, and the LLM Core sits on the right side!
  //     - Let's place `camera` at `(-2.2, 2.55, 7.9)`? Let's test `gateGroup.rotation.y = -0.52` with `sign` on BOTH `-X` (facing `-X` = `(-0.86, 0, -0.50)`? No, facing `+X` = `(+0.86, 0, +0.50)` AND `-X` = `(-0.86, 0, -0.50)`).
  //     - Even simpler and cleaner: keep packets flowing along world `+X` (`-6.8` -> `+4.35`), set `gateGroup.rotation.y = -0.68` (~39 deg), and place `camera` at `(2.6, 2.65, 7.4)` looking at `(0.9, 1.55, 0)`!
  //     - Wait: let's check both pillar screen positions with `camera = (2.6, 2.65, 7.4)` and `gateGroup.rotation.y = -0.68`:
  //       - Right vector of camera looking at `(0.9, 1.55, 0)` is roughly `(0.97, 0, -0.23)`.
  //       - Pillar 1 (local `z = -1.55`) world pos: `(-1.55 * sin(-0.68), 0, -1.55 * cos(-0.68))`? Wait: `sin(-0.68) = -0.63`, so `x = +0.97, z = -1.20` (further right/back).
  //       - Pillar 2 (local `z = +1.55`) world pos: `x = -0.97, z = +1.20` (closer left/front!).
  //       - And what about the sign on local `-X` vs `+X`?
  //         - Local `+X` maps to `(0.78, 0, +0.63)`. Dot product with camera view vector `(2.6, 7.4)` -> `0.78*2.6 + 0.63*7.4 = +6.69` (facing directly toward camera at ~32°!).
  //         - Pillar 2 `(-0.97, +1.20)` is on the LEFT of screen (`dot(right, P2) = -0.97*0.97 - 1.20*0.23 = -1.22`), Pillar 1 `(+0.97, -1.20)` is on the RIGHT (`+1.22`)!
  //         - Packets spawn at `x = -6.8` (LEFT of screen) -> approach Front Shield Barrier at `x = -1.62` (which we also angle with `rotation.y = -0.68` or `-0.55`!) -> cleared blue packets pass cleanly between `P2 (-0.97, +1.20)` and `P1 (+0.97, -1.20)` -> reach `LLM_CORE_X = 4.35` on the RIGHT of screen!
  //     - That matches the exact cinematography of the user's video! Every angle, sign legibility, pillar separation, and packet trajectory lines up!

  gateGroup.rotation.y = -0.68;

  crossbarGroup.add(barHousingMesh, signFront, signBack);
  disposables.push(barHousingGeo, signFaceGeo, signFaceMat);

  // Suspended Hanging Shield Emblem
  const emblemGroup = new THREE.Group();
  emblemGroup.position.set(0, 2.38, 0);

  const rodGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8);
  const rodLeft = new THREE.Mesh(rodGeo, metalFrameMat);
  rodLeft.position.set(0, 0.56, -0.26);
  const rodRight = new THREE.Mesh(rodGeo, metalFrameMat);
  rodRight.position.set(0, 0.56, 0.26);

  const outerShieldGeo = new THREE.ExtrudeGeometry(createShieldShape(0.86, 1.02), {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  outerShieldGeo.center();
  outerShieldGeo.rotateY(Math.PI / 2);

  const innerShieldGeo = new THREE.ExtrudeGeometry(createShieldShape(0.54, 0.66), {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  innerShieldGeo.center();
  innerShieldGeo.rotateY(Math.PI / 2);

  const outerShieldMesh = new THREE.Mesh(outerShieldGeo, metalFrameMat);
  outerShieldMesh.castShadow = true;

  const innerShieldMesh = new THREE.Mesh(innerShieldGeo, crystalMat);

  const emblemGlowGeo = new THREE.ExtrudeGeometry(createShieldShape(0.32, 0.4), {
    depth: 0.2,
    bevelEnabled: false,
  });
  emblemGlowGeo.center();
  emblemGlowGeo.rotateY(Math.PI / 2);
  const emblemGlowMesh = new THREE.Mesh(emblemGlowGeo, innerCrystalCoreMat);

  emblemGroup.add(rodLeft, rodRight, outerShieldMesh, innerShieldMesh, emblemGlowMesh);
  disposables.push(rodGeo, outerShieldGeo, innerShieldGeo, emblemGlowGeo);

  // Hexagonal Energy Curtain inside Gate Portal
  const curtainGeo = new THREE.PlaneGeometry(2.74, 2.74);
  curtainGeo.rotateY(Math.PI / 2);
  const curtainMat = new THREE.MeshBasicMaterial({
    map: curtainHexTex,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const hexCurtainMesh = new THREE.Mesh(curtainGeo, curtainMat);
  hexCurtainMesh.position.set(0, 1.62, 0);
  disposables.push(curtainGeo, curtainMat);

  gateGroup.add(leftPillar, rightPillar, crossbarGroup, emblemGroup, hexCurtainMesh);

  // 2. Active Front Hexagonal Shield Barrier (intercepts malicious packets before the gate)
  const frontShieldGroup = new THREE.Group();
  frontShieldGroup.position.set(SHIELD_BARRIER_X, 1.56, 0);
  frontShieldGroup.rotation.y = -0.52;
  scene.add(frontShieldGroup);

  const barrierPlateGeo = new THREE.ExtrudeGeometry(createShieldShape(2.45, 2.45), {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  barrierPlateGeo.center();
  barrierPlateGeo.rotateY(Math.PI / 2);

  const barrierMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    metalness: 0.08,
    roughness: 0.12,
    transmission: isSoftwareGl ? 0 : 0.68,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.72,
    ior: 1.45,
    clearcoat: 1.0,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.35,
    depthWrite: false,
  });
  const barrierPlateMesh = new THREE.Mesh(barrierPlateGeo, barrierMat);
  barrierPlateMesh.renderOrder = 3;

  const barrierHexGeo = new THREE.PlaneGeometry(2.25, 2.25);
  barrierHexGeo.rotateY(Math.PI / 2);
  const barrierHexMat = new THREE.MeshBasicMaterial({
    map: shieldHexTex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const barrierHexOverlay = new THREE.Mesh(barrierHexGeo, barrierHexMat);
  barrierHexOverlay.position.x = -0.055;
  barrierHexOverlay.renderOrder = 4;

  const barrierRimGeo = new THREE.EdgesGeometry(barrierPlateGeo, 20);
  const barrierRimMat = new THREE.LineBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.85,
  });
  const barrierRim = new THREE.LineSegments(barrierRimGeo, barrierRimMat);

  frontShieldGroup.add(barrierPlateMesh, barrierHexOverlay, barrierRim);
  disposables.push(
    barrierPlateGeo,
    barrierMat,
    barrierHexGeo,
    barrierHexMat,
    barrierRimGeo,
    barrierRimMat,
  );

  // 3. Protected LLM Core (+X Holographic Target Node)
  const llmCoreGroup = new THREE.Group();
  llmCoreGroup.position.set(LLM_CORE_X, 0, 0);
  scene.add(llmCoreGroup);

  const coreBaseRingGeo = new THREE.RingGeometry(1.05, 1.18, 48);
  coreBaseRingGeo.rotateX(-Math.PI / 2);
  const coreBaseRingMesh = new THREE.Mesh(coreBaseRingGeo, ringGlowMat);
  coreBaseRingMesh.position.y = 0.028;

  const corePedestalGeo = new THREE.CylinderGeometry(0.68, 0.86, 0.16, 24);
  const corePedestalMesh = new THREE.Mesh(corePedestalGeo, metalFrameMat);
  corePedestalMesh.position.y = 0.08;
  corePedestalMesh.castShadow = true;

  const coreSphereGeo = new THREE.SphereGeometry(0.42, 28, 28);
  const coreSphereMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    emissive: new THREE.Color(0x2563eb),
    emissiveIntensity: 0.9,
    roughness: 0.18,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const coreSphereMesh = new THREE.Mesh(coreSphereGeo, coreSphereMat);
  coreSphereMesh.position.y = 1.55;

  const orbitRingGeo1 = new THREE.TorusGeometry(0.76, 0.026, 12, 48);
  const orbitRingGeo2 = new THREE.TorusGeometry(0.98, 0.022, 12, 48);
  const orbitRingGeo3 = new THREE.TorusGeometry(1.18, 0.018, 12, 48);
  const orbitRingMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.75,
    metalness: 0.85,
    roughness: 0.18,
  });

  const orbitRing1 = new THREE.Mesh(orbitRingGeo1, orbitRingMat);
  orbitRing1.position.y = 1.55;
  orbitRing1.rotation.set(Math.PI * 0.42, 0.2, 0);

  const orbitRing2 = new THREE.Mesh(orbitRingGeo2, orbitRingMat);
  orbitRing2.position.y = 1.55;
  orbitRing2.rotation.set(-Math.PI * 0.35, 0.4, 0.25);

  const orbitRing3 = new THREE.Mesh(orbitRingGeo3, orbitRingMat);
  orbitRing3.position.y = 1.55;
  orbitRing3.rotation.set(Math.PI * 0.12, 0, Math.PI * 0.46);

  llmCoreGroup.add(
    coreBaseRingMesh,
    corePedestalMesh,
    coreSphereMesh,
    orbitRing1,
    orbitRing2,
    orbitRing3,
  );
  disposables.push(
    coreBaseRingGeo,
    corePedestalGeo,
    coreSphereGeo,
    coreSphereMat,
    orbitRingGeo1,
    orbitRingGeo2,
    orbitRingGeo3,
    orbitRingMat,
  );

  // 4. Instanced Prompt Packet Cards + Malicious Hex Hazard Rings
  const packetGeo = new THREE.BoxGeometry(0.38, 0.24, 0.05);
  const packetMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0x1d4ed8),
    emissiveIntensity: 0.6,
    roughness: 0.25,
    metalness: 0.45,
  });
  const packetMesh = new THREE.InstancedMesh(packetGeo, packetMat, PACKET_POOL_COUNT);
  packetMesh.frustumCulled = false;
  packetMesh.instanceColor = new THREE.InstancedBufferAttribute(
    new Float32Array(PACKET_POOL_COUNT * 3),
    3,
  );
  scene.add(packetMesh);

  const hexFrameGeo = new THREE.TorusGeometry(0.27, 0.018, 6, 6);
  const hexFrameMat = new THREE.MeshBasicMaterial({
    color: 0xf87171,
  });
  const hexFrameMesh = new THREE.InstancedMesh(hexFrameGeo, hexFrameMat, PACKET_POOL_COUNT);
  hexFrameMesh.frustumCulled = false;
  scene.add(hexFrameMesh);
  disposables.push(packetGeo, packetMat, hexFrameGeo, hexFrameMat);

  // 5. Impact Shockwave Ripples
  const waveGeo = new THREE.RingGeometry(0.18, 0.26, 32);
  waveGeo.rotateY(Math.PI / 2);
  const wavePool = createImpactWavePool(WAVE_POOL_COUNT);
  const waveMeshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  for (let i = 0; i < WAVE_POOL_COUNT; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const m = new THREE.Mesh(waveGeo, mat);
    m.visible = false;
    scene.add(m);
    waveMeshes.push(m);
    disposables.push(mat);
  }
  disposables.push(waveGeo);

  // Simulation Mutable State (kept out of React render cycle)
  let trafficMode: TrafficMode = 'live';
  let exploded = false;
  let paused = false;
  let telemetry = initialTelemetry;
  let packetSeq = PACKET_POOL_COUNT + 1;
  const packets = createInitialPacketPool(PACKET_POOL_COUNT, trafficMode, telemetry.attackShare);
  let shieldEnergy = 0;
  let coreEnergy = 0;

  // Damped Layer Targets
  let curFrontShieldX = SHIELD_BARRIER_X;
  let curFrontShieldZ = 0;
  let curCurtainZ = 0;
  let curGateFrameY = 0;
  let curEmblemY = 2.38;
  let curCoreX = LLM_CORE_X;

  // Pre-warm shaders on hardware GPU
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let frameId = 0;
  let disposed = false;
  let lastNow = performance.now();

  const onResize = () => {
    if (disposed) return;
    const w = Math.max(320, mountEl.clientWidth || 960);
    const h = Math.max(260, mountEl.clientHeight || 460);
    const aspect = w / h;
    camera.fov = computeFov(aspect);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(mountEl);

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function syncInstanceTransforms(elapsed: number) {
    for (let i = 0; i < packets.length; i++) {
      const p = packets[i];
      const bobY = p.phase === 'deflected' ? 0 : Math.sin(elapsed * 3.1 + p.id) * 0.05;
      _vec3A.set(p.x, p.y + bobY, p.z);
      _euler.set(p.tilt * 0.6, p.tilt, p.tilt * 0.4);
      _quat.setFromEuler(_euler);
      const s = Math.max(0.01, p.scale * p.opacity);
      _vec3B.set(s, s, s);
      _mat4.compose(_vec3A, _quat, _vec3B);
      packetMesh.setMatrixAt(i, _mat4);

      if (p.kind === 'malicious') {
        _color.setHex(p.phase === 'deflected' ? 0xf87171 : 0xef4444);
      } else {
        _color.setHex(p.phase === 'passing' ? 0x38bdf8 : 0x2563eb);
      }
      packetMesh.setColorAt(i, _color);

      if (p.kind === 'malicious' && p.opacity > 0.08) {
        _euler.set(0, Math.PI / 2, elapsed * 1.8 + p.id);
        _quat.setFromEuler(_euler);
        _vec3B.set(s * 1.08, s * 1.08, s * 1.08);
        _mat4.compose(_vec3A, _quat, _vec3B);
      } else {
        _vec3B.set(0, 0, 0);
        _mat4.compose(_vec3A, _quat, _vec3B);
      }
      hexFrameMesh.setMatrixAt(i, _mat4);
    }
    packetMesh.instanceMatrix.needsUpdate = true;
    if (packetMesh.instanceColor) packetMesh.instanceColor.needsUpdate = true;
    hexFrameMesh.instanceMatrix.needsUpdate = true;
  }

  function tick() {
    if (disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    const elapsed = now * 0.001;

    // Smooth camera reset damping
    if (resettingCamera) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, DEFAULT_CAMERA_POS.x, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, DEFAULT_CAMERA_POS.y, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, DEFAULT_CAMERA_POS.z, 5.5, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, DEFAULT_CAMERA_TARGET.x, 5.5, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, DEFAULT_CAMERA_TARGET.y, 5.5, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, DEFAULT_CAMERA_TARGET.z, 5.5, dt);
      if (camera.position.distanceTo(DEFAULT_CAMERA_POS) < 0.02) {
        camera.position.copy(DEFAULT_CAMERA_POS);
        controls.target.copy(DEFAULT_CAMERA_TARGET);
        resettingCamera = false;
      }
    }
    controls.update();

    // Smooth exploded-view layer offsets
    const offsets = computeExplodedLayerOffsets(exploded);
    curFrontShieldX = THREE.MathUtils.damp(curFrontShieldX, offsets.frontShieldX, 6.5, dt);
    curFrontShieldZ = THREE.MathUtils.damp(curFrontShieldZ, offsets.frontShieldZ, 6.5, dt);
    curCurtainZ = THREE.MathUtils.damp(curCurtainZ, offsets.hexCurtainZ, 6.5, dt);
    curGateFrameY = THREE.MathUtils.damp(curGateFrameY, offsets.gateFrameY, 6.5, dt);
    curEmblemY = THREE.MathUtils.damp(curEmblemY, offsets.emblemY, 6.5, dt);
    curCoreX = THREE.MathUtils.damp(curCoreX, offsets.llmCoreX, 6.5, dt);

    frontShieldGroup.position.x = curFrontShieldX;
    frontShieldGroup.position.z = curFrontShieldZ;
    hexCurtainMesh.position.x = curCurtainZ;
    leftPillar.position.y = curGateFrameY;
    rightPillar.position.y = curGateFrameY;
    crossbarGroup.position.y = 3.22 + curGateFrameY;
    emblemGroup.position.y = curEmblemY + Math.sin(elapsed * 1.9) * 0.03;
    llmCoreGroup.position.x = curCoreX;

    // Step packet kinematics when unpaused
    if (!paused) {
      const stepRes = stepPacketPool(
        packets,
        wavePool,
        dt,
        trafficMode,
        telemetry.attackShare,
        curFrontShieldX,
        curCoreX,
        packetSeq,
      );
      packetSeq = stepRes.nextPacketSeq;
      shieldEnergy = Math.max(shieldEnergy * Math.exp(-5.5 * dt), stepRes.shieldPulse);
      coreEnergy = Math.max(coreEnergy * Math.exp(-4.0 * dt), stepRes.corePulse);

      orbitRing1.rotation.z += dt * 0.72;
      orbitRing2.rotation.y += dt * 0.56;
      orbitRing3.rotation.x += dt * 0.44;
    } else {
      shieldEnergy *= Math.exp(-4.0 * dt);
      coreEnergy *= Math.exp(-4.0 * dt);
    }

    // Visual posture reactivity
    const palette = getPosturePalette(telemetry.posture);
    barrierMat.color.setHex(palette.shieldHex);
    barrierMat.emissiveIntensity = 0.35 + shieldEnergy * 0.95;
    barrierHexMat.opacity = 0.65 + shieldEnergy * 0.35;
    coreSphereMat.emissiveIntensity = 0.85 + coreEnergy * 0.9;
    gatePointLight.intensity = 3.2 + shieldEnergy * 2.4;
    corePointLight.position.x = curCoreX;
    corePointLight.intensity = 2.4 + coreEnergy * 2.0;

    // Update Shockwave Meshes
    for (let i = 0; i < WAVE_POOL_COUNT; i++) {
      const w = wavePool[i];
      const mesh = waveMeshes[i];
      if (!w.active) {
        mesh.visible = false;
        continue;
      }
      const progress = w.age / w.maxAge;
      mesh.visible = true;
      mesh.position.set(w.x, w.y, w.z);
      mesh.rotation.y = -0.52;
      const scale = 0.75 + progress * 3.2;
      mesh.scale.set(scale, scale, scale);
      mesh.material.opacity = Math.max(0, (1 - progress) * 0.78);
    }

    syncInstanceTransforms(elapsed);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    setTrafficMode(mode: TrafficMode) {
      trafficMode = mode;
      for (let i = 0; i < packets.length; i++) {
        if (mode === 'safe') {
          packets[i].kind = 'safe';
          if (packets[i].phase === 'deflected') {
            packets[i].phase = 'approaching';
            packets[i].vx = 2.4;
            packets[i].vy = 0;
            packets[i].vz = 0;
            packets[i].opacity = 1;
            packets[i].scale = 1;
          }
        } else if (mode === 'attack' && i % 4 !== 0 && packets[i].x < curFrontShieldX - 0.3) {
          packets[i].kind = 'malicious';
        }
      }
    },
    setExploded(nextExploded: boolean) {
      exploded = nextExploded;
    },
    setPaused(nextPaused: boolean) {
      paused = nextPaused;
    },
    updateTelemetry(nextTelemetry: FirewallTelemetrySnapshot) {
      telemetry = nextTelemetry;
    },
    resetCamera() {
      resettingCamera = true;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    },
  };
}
