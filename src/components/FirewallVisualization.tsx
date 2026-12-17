import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  Activity,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Swords,
} from 'lucide-react';

export type FirewallMode = 'live' | 'safe' | 'attack' | 'explode';

export interface FirewallVisualizationProps {
  mode?: FirewallMode;
  paused?: boolean;
  threatCount?: number;
  safeCount?: number;
  blockedCount?: number;
  onThreatBlocked?: () => void;
  onRequestAllowed?: () => void;
}

const COLORS = {
  bg: '#050914',
  secondaryBg: '#0B1220',
  cyan: '#00E5FF',
  blue: '#2563EB',
  safe: '#00FF9C',
  threat: '#FF3B5C',
  threatHot: '#FF7A2F',
  amber: '#FFB020',
};

// ============================================================================
// GLSL SHADERS (Single-pass selective bloom / holographic Fresnel & scan bands)
// ============================================================================

const SHIELD_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPosition.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const SHIELD_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uImpact;
  uniform float uSafePulse;
  uniform vec3 uBaseColor;
  uniform vec3 uThreatColor;
  uniform vec3 uSafeColor;

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(normal, viewDir)), 2.2);

    // Animated scanning band sweeping vertically
    float scanY = sin(vLocalPos.y * 2.2 - uTime * 2.6);
    float scanBand = smoothstep(0.78, 0.99, scanY);

    // Subtle procedural hex-like lattice interference
    float grid = sin(vLocalPos.x * 9.0 + uTime * 0.6) * sin(vLocalPos.y * 9.0) * sin(vLocalPos.z * 9.0);
    float lattice = smoothstep(0.45, 0.95, abs(grid)) * 0.28;

    vec3 col = mix(uBaseColor, uThreatColor, clamp(uImpact, 0.0, 1.0));
    col = mix(col, uSafeColor, clamp(uSafePulse * 0.75, 0.0, 0.75));

    float alpha = clamp(fresnel * 0.65 + scanBand * 0.35 + lattice + uImpact * 0.25, 0.06, 0.85);
    gl_FragColor = vec4(col * (1.1 + scanBand * 0.9 + uImpact * 1.2), alpha);
  }
`;

const CORE_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vPos;
  void main() {
    vPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CORE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSafeGlow;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uSafeColor;

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vPos;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(n, v)), 1.7);
    float pulse = 0.5 + 0.5 * sin(uTime * 3.2 + length(vPos) * 6.0);

    vec3 base = mix(uColorB, uColorA, pulse * 0.7 + fresnel * 0.3);
    vec3 finalCol = mix(base, uSafeColor, clamp(uSafeGlow, 0.0, 0.85));
    float alpha = clamp(0.42 + fresnel * 0.55 + uSafeGlow * 0.25, 0.35, 0.98);
    gl_FragColor = vec4(finalCol * (1.15 + pulse * 0.35), alpha);
  }
`;

// ============================================================================
// PARTICLE POOL TYPES (Zero React state in useFrame)
// ============================================================================

type ParticleKind = 'safe' | 'malicious' | 'suspicious';

interface TrafficParticle {
  active: boolean;
  kind: ParticleKind;
  progress: number;
  speed: number;
  startPos: THREE.Vector3;
  ctrlPos: THREE.Vector3;
  exitPos: THREE.Vector3;
  orbitAngle: number;
  orbitTimer: number;
  orbitDuration: number;
  resolvedSafe: boolean;
  jitterSeed: number;
}

interface FragmentParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  active: boolean;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  life: number;
  maxLife: number;
}

const MAX_SAFE = 48;
const MAX_MALICIOUS = 48;
const MAX_SUSPICIOUS = 24;
const MAX_FRAGMENTS = 120;
const MAX_SHOCKWAVES = 10;

function randomOnSphere(radius: number): THREE.Vector3 {
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  return new THREE.Vector3(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta) * 0.72,
    radius * Math.cos(phi),
  );
}

// ============================================================================
// 3D SCENE GRAPH
// ============================================================================

interface SceneProps {
  mode: FirewallMode;
  paused: boolean;
  reducedMotion: boolean;
  resetToken: number;
  attackDrillToken: number;
  onThreatBlocked?: () => void;
  onRequestAllowed?: () => void;
}

function FirewallScene({
  mode,
  paused,
  reducedMotion,
  resetToken,
  attackDrillToken,
  onThreatBlocked,
  onRequestAllowed,
}: SceneProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const userInteractingRef = useRef(false);

  // Layer group refs for Explode Layers animation
  const layer1Ref = useRef<THREE.Group>(null);
  const layer2Ref = useRef<THREE.Group>(null);
  const layer3Ref = useRef<THREE.Group>(null);
  const layer4Ref = useRef<THREE.Group>(null);

  // Inner mechanical refs
  const coreIcoRef = useRef<THREE.Mesh>(null);
  const neuralRing1Ref = useRef<THREE.Mesh>(null);
  const neuralRing2Ref = useRef<THREE.Mesh>(null);
  const neuralRing3Ref = useRef<THREE.Mesh>(null);
  const shieldCageRef = useRef<THREE.Mesh>(null);
  const outerRingARef = useRef<THREE.Mesh>(null);
  const outerRingBRef = useRef<THREE.Mesh>(null);
  const radarArcRef = useRef<THREE.Mesh>(null);
  const dustRef = useRef<THREE.Points>(null);

  // Instanced meshes for GPU-efficient single-draw-call particles
  const safeMeshRef = useRef<THREE.InstancedMesh>(null);
  const maliciousMeshRef = useRef<THREE.InstancedMesh>(null);
  const suspiciousMeshRef = useRef<THREE.InstancedMesh>(null);
  const fragmentMeshRef = useRef<THREE.InstancedMesh>(null);
  const shockwaveMeshRef = useRef<THREE.InstancedMesh>(null);

  // Simulation state in refs (no React re-renders during 60fps loop)
  const simTimeRef = useRef(0);
  const impactFlashRef = useRef(0);
  const safePulseRef = useRef(0);
  const explodeFactorRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const attackPhaseTimerRef = useRef(0);
  const cameraResettingRef = useRef(false);

  const particlesRef = useRef<TrafficParticle[]>([]);
  const fragmentsRef = useRef<FragmentParticle[]>([]);
  const shockwavesRef = useRef<ShockwaveRing[]>([]);

  const dummyObj = useMemo(() => new THREE.Object3D(), []);
  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const tmpVec2 = useMemo(() => new THREE.Vector3(), []);
  const zAxis = useMemo(() => new THREE.Vector3(0, 0, 1), []);

  // Shader uniforms
  const shieldUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uImpact: { value: 0 },
      uSafePulse: { value: 0 },
      uBaseColor: { value: new THREE.Color(COLORS.cyan) },
      uThreatColor: { value: new THREE.Color(COLORS.threat) },
      uSafeColor: { value: new THREE.Color(COLORS.safe) },
    }),
    [],
  );

  const coreUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSafeGlow: { value: 0 },
      uColorA: { value: new THREE.Color(COLORS.cyan) },
      uColorB: { value: new THREE.Color(COLORS.blue) },
      uSafeColor: { value: new THREE.Color(COLORS.safe) },
    }),
    [],
  );

  // Initialize particle pools once
  useEffect(() => {
    particlesRef.current = Array.from({ length: MAX_SAFE + MAX_MALICIOUS + MAX_SUSPICIOUS }, (_, i) => ({
      active: false,
      kind: i < MAX_SAFE ? 'safe' : i < MAX_SAFE + MAX_MALICIOUS ? 'malicious' : 'suspicious',
      progress: 0,
      speed: 0.4,
      startPos: new THREE.Vector3(),
      ctrlPos: new THREE.Vector3(),
      exitPos: new THREE.Vector3(),
      orbitAngle: 0,
      orbitTimer: 0,
      orbitDuration: 1.1,
      resolvedSafe: true,
      jitterSeed: Math.random() * 100,
    }));

    fragmentsRef.current = Array.from({ length: MAX_FRAGMENTS }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 0.7,
    }));

    shockwavesRef.current = Array.from({ length: MAX_SHOCKWAVES }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      life: 0,
      maxLife: 0.55,
    }));
  }, []);

  // Ambient dust geometry
  const dustGeo = useMemo(() => {
    const count = reducedMotion ? 60 : 160;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const p = randomOnSphere(3.5 + Math.random() * 5.0);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [reducedMotion]);

  const spawnParticle = useCallback((kind: ParticleKind, fast = false) => {
    const pool = particlesRef.current;
    const slot = pool.find((p) => !p.active && p.kind === kind);
    if (!slot) return;

    const start = randomOnSphere(5.4 + Math.random() * 1.4);
    slot.active = true;
    slot.progress = 0;
    slot.speed =
      kind === 'malicious'
        ? fast
          ? 0.72 + Math.random() * 0.25
          : 0.48 + Math.random() * 0.2
        : kind === 'safe'
          ? 0.36 + Math.random() * 0.14
          : 0.32 + Math.random() * 0.1;
    slot.startPos.copy(start);
    slot.ctrlPos
      .copy(start)
      .multiplyScalar(0.55)
      .add(new THREE.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.6));
    slot.exitPos.copy(start).negate().normalize().multiplyScalar(6.0);
    slot.orbitAngle = Math.atan2(start.z, start.x);
    slot.orbitTimer = 0;
    slot.orbitDuration = 0.8 + Math.random() * 0.7;
    slot.resolvedSafe = Math.random() > 0.42;
  }, []);

  const triggerImpact = useCallback(
    (pos: THREE.Vector3) => {
      impactFlashRef.current = Math.min(1.0, impactFlashRef.current + 0.55);

      // Spawn shockwave ring oriented to surface normal
      const sw = shockwavesRef.current.find((s) => !s.active);
      if (sw) {
        sw.active = true;
        sw.pos.copy(pos);
        const normal = tmpVec2.copy(pos).normalize();
        sw.quat.setFromUnitVectors(zAxis, normal);
        sw.life = 0;
        sw.maxLife = 0.52;
      }

      // Spawn fragment burst
      let spawned = 0;
      for (const frag of fragmentsRef.current) {
        if (!frag.active && spawned < 10) {
          frag.active = true;
          frag.pos.copy(pos);
          const outward = pos.clone().normalize();
          frag.vel
            .set((Math.random() - 0.5) * 2.8, (Math.random() - 0.5) * 2.8, (Math.random() - 0.5) * 2.8)
            .addScaledVector(outward, 1.8);
          frag.life = 0;
          frag.maxLife = 0.45 + Math.random() * 0.35;
          spawned++;
        }
      }

      onThreatBlocked?.();
    },
    [onThreatBlocked, tmpVec2, zAxis],
  );

  // Trigger Attack Drill wave when button clicked
  useEffect(() => {
    if (mode === 'attack') {
      attackPhaseTimerRef.current = 0;
      for (let i = 0; i < 8; i++) {
        spawnParticle('malicious', true);
      }
    }
  }, [mode, attackDrillToken, spawnParticle]);

  // Reset View handler
  useEffect(() => {
    if (resetToken === 0) return;
    for (const p of particlesRef.current) p.active = false;
    for (const f of fragmentsRef.current) f.active = false;
    for (const s of shockwavesRef.current) s.active = false;
    impactFlashRef.current = 0;
    safePulseRef.current = 0;
    cameraResettingRef.current = true;
  }, [resetToken]);

  useFrame((_, rawDelta) => {
    const dt = paused ? 0 : Math.min(rawDelta, 0.05);
    const speedScale = reducedMotion ? 0.5 : 1.0;

    if (!paused) {
      simTimeRef.current += dt * speedScale;
      impactFlashRef.current = Math.max(0, impactFlashRef.current - dt * 1.8);
      safePulseRef.current = Math.max(0, safePulseRef.current - dt * 1.5);
    }

    const t = simTimeRef.current;
    shieldUniforms.uTime.value = t;
    shieldUniforms.uImpact.value = impactFlashRef.current;
    shieldUniforms.uSafePulse.value = safePulseRef.current;
    coreUniforms.uTime.value = t;
    coreUniforms.uSafeGlow.value = safePulseRef.current;

    // 1. Explode Layers smooth interpolation
    const targetExplode = mode === 'explode' ? 1 : 0;
    explodeFactorRef.current = THREE.MathUtils.lerp(explodeFactorRef.current, targetExplode, 1 - Math.exp(-5.5 * Math.max(dt, 0.016)));
    const ex = explodeFactorRef.current;
    if (layer1Ref.current) layer1Ref.current.position.set(-ex * 3.2, 0, 0);
    if (layer2Ref.current) layer2Ref.current.position.set(-ex * 0.9, 0, 0);
    if (layer3Ref.current) layer3Ref.current.position.set(ex * 1.4, 0, 0);
    if (layer4Ref.current) layer4Ref.current.position.set(ex * 3.2, 0, 0);

    // 2. Smooth camera distance & reset transitions
    if (controlsRef.current) {
      if (cameraResettingRef.current) {
        camera.position.lerp(new THREE.Vector3(0, 2.4, 8.6), 0.1);
        controlsRef.current.target.lerp(new THREE.Vector3(0, 0, 0), 0.12);
        if (camera.position.distanceTo(new THREE.Vector3(0, 2.4, 8.6)) < 0.08) {
          cameraResettingRef.current = false;
        }
      } else if (!userInteractingRef.current) {
        const currentDist = camera.position.length();
        const targetDist = mode === 'attack' ? 7.2 : mode === 'explode' ? 10.6 : 8.6;
        const nextDist = THREE.MathUtils.lerp(currentDist, targetDist, 0.04);
        if (currentDist > 0.01) {
          camera.position.multiplyScalar(nextDist / currentDist);
        }
      }
      controlsRef.current.update();
    }

    // 3. Independent Multi-Layer Rotations
    if (!paused) {
      if (coreIcoRef.current) {
        coreIcoRef.current.rotation.y += dt * 0.45 * speedScale;
        coreIcoRef.current.rotation.x += dt * 0.22 * speedScale;
      }
      if (neuralRing1Ref.current) neuralRing1Ref.current.rotation.z += dt * 0.65 * speedScale;
      if (neuralRing2Ref.current) neuralRing2Ref.current.rotation.x -= dt * 0.5 * speedScale;
      if (neuralRing3Ref.current) neuralRing3Ref.current.rotation.y += dt * 0.55 * speedScale;
      if (shieldCageRef.current) shieldCageRef.current.rotation.y -= dt * 0.2 * speedScale;
      if (outerRingARef.current) outerRingARef.current.rotation.z += dt * 0.28 * speedScale;
      if (outerRingBRef.current) outerRingBRef.current.rotation.z -= dt * 0.22 * speedScale;
      if (radarArcRef.current) radarArcRef.current.rotation.z += dt * 1.15 * speedScale;
      if (dustRef.current) dustRef.current.rotation.y += dt * 0.04 * speedScale;
    }

    // 4. Spawn particles according to active mode
    if (!paused) {
      spawnTimerRef.current += dt;
      const spawnInterval = mode === 'attack' ? 0.14 : 0.22;
      if (spawnTimerRef.current >= spawnInterval) {
        spawnTimerRef.current = 0;
        if (mode === 'safe') {
          spawnParticle('safe');
        } else if (mode === 'attack') {
          attackPhaseTimerRef.current += spawnInterval;
          spawnParticle('malicious', true);
          if (Math.random() > 0.65) spawnParticle('malicious', true);
        } else {
          const r = Math.random();
          if (r < 0.52) spawnParticle('safe');
          else if (r < 0.82) spawnParticle('malicious');
          else spawnParticle('suspicious');
        }
      }
    }

    // 5. Update Traffic Particles & Write Instanced Matrices
    let safeIdx = 0;
    let malIdx = 0;
    let suspIdx = 0;

    for (const p of particlesRef.current) {
      if (!p.active) continue;

      if (!paused) {
        if (p.kind === 'safe') {
          p.progress += dt * p.speed;
          if (p.progress >= 1.0) {
            p.active = false;
            safePulseRef.current = Math.min(1.0, safePulseRef.current + 0.35);
            onRequestAllowed?.();
            continue;
          }
        } else if (p.kind === 'malicious') {
          p.progress += dt * p.speed;
          // Intercept at outer/inspection perimeter (progress ~0.48)
          if (p.progress >= 0.48) {
            tmpVec.lerpVectors(p.startPos, new THREE.Vector3(0, 0, 0), p.progress);
            tmpVec.normalize().multiplyScalar(2.1);
            triggerImpact(tmpVec);
            p.active = false;
            continue;
          }
        } else {
          // Suspicious: approach inspection shell, orbit briefly, then resolve
          if (p.progress < 0.45) {
            p.progress += dt * p.speed;
          } else if (p.orbitTimer < p.orbitDuration) {
            p.orbitTimer += dt;
            p.orbitAngle += dt * 1.9;
          } else if (p.resolvedSafe) {
            p.progress += dt * (p.speed * 1.15);
            if (p.progress >= 1.0) {
              p.active = false;
              safePulseRef.current = Math.min(1.0, safePulseRef.current + 0.3);
              onRequestAllowed?.();
              continue;
            }
          } else {
            tmpVec.set(Math.cos(p.orbitAngle) * 2.05, Math.sin(p.orbitAngle * 1.5) * 0.4, Math.sin(p.orbitAngle) * 2.05);
            triggerImpact(tmpVec);
            p.active = false;
            continue;
          }
        }
      }

      // Compute position
      if (p.kind === 'safe' || (p.kind === 'suspicious' && p.orbitTimer >= p.orbitDuration && p.resolvedSafe)) {
        // Curved trajectory from start -> core (0,0,0) -> exitPos
        if (p.progress < 0.5) {
          const u = p.progress * 2;
          const inv = 1 - u;
          tmpVec
            .set(0, 0, 0)
            .addScaledVector(p.startPos, inv * inv)
            .addScaledVector(p.ctrlPos, 2 * inv * u);
        } else {
          const u = (p.progress - 0.5) * 2;
          tmpVec.lerpVectors(new THREE.Vector3(0, 0, 0), p.exitPos, u);
        }
      } else if (p.kind === 'suspicious' && p.progress >= 0.45) {
        tmpVec.set(
          Math.cos(p.orbitAngle) * 2.05,
          Math.sin(p.orbitAngle * 1.5) * 0.45,
          Math.sin(p.orbitAngle) * 2.05,
        );
      } else {
        // Malicious or approaching suspicious
        tmpVec.lerpVectors(p.startPos, new THREE.Vector3(0, 0, 0), p.progress);
        if (p.kind === 'malicious') {
          const j = Math.sin(t * 16 + p.jitterSeed) * 0.14;
          tmpVec.y += j;
          tmpVec.x += Math.cos(t * 13 + p.jitterSeed) * 0.08;
        }
      }

      dummyObj.position.copy(tmpVec);
      const scale = p.kind === 'malicious' ? 1.25 : 1.0;
      dummyObj.scale.setScalar(scale);
      dummyObj.updateMatrix();

      if (p.kind === 'safe' && safeMeshRef.current && safeIdx < MAX_SAFE) {
        safeMeshRef.current.setMatrixAt(safeIdx++, dummyObj.matrix);
      } else if (p.kind === 'malicious' && maliciousMeshRef.current && malIdx < MAX_MALICIOUS) {
        maliciousMeshRef.current.setMatrixAt(malIdx++, dummyObj.matrix);
      } else if (p.kind === 'suspicious' && suspiciousMeshRef.current && suspIdx < MAX_SUSPICIOUS) {
        suspiciousMeshRef.current.setMatrixAt(suspIdx++, dummyObj.matrix);
      }
    }

    // Zero out unused instances
    dummyObj.scale.setScalar(0);
    dummyObj.updateMatrix();
    if (safeMeshRef.current) {
      for (let i = safeIdx; i < MAX_SAFE; i++) safeMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      safeMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (maliciousMeshRef.current) {
      for (let i = malIdx; i < MAX_MALICIOUS; i++) maliciousMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      maliciousMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (suspiciousMeshRef.current) {
      for (let i = suspIdx; i < MAX_SUSPICIOUS; i++) suspiciousMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      suspiciousMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // 6. Update Impact Fragments
    let fragIdx = 0;
    for (const f of fragmentsRef.current) {
      if (!f.active) continue;
      if (!paused) {
        f.life += dt;
        if (f.life >= f.maxLife) {
          f.active = false;
          continue;
        }
        f.pos.addScaledVector(f.vel, dt);
        f.vel.multiplyScalar(0.95);
      }
      const s = Math.max(0, 1 - f.life / f.maxLife);
      dummyObj.position.copy(f.pos);
      dummyObj.scale.setScalar(s);
      dummyObj.updateMatrix();
      if (fragmentMeshRef.current && fragIdx < MAX_FRAGMENTS) {
        fragmentMeshRef.current.setMatrixAt(fragIdx++, dummyObj.matrix);
      }
    }
    dummyObj.scale.setScalar(0);
    dummyObj.updateMatrix();
    if (fragmentMeshRef.current) {
      for (let i = fragIdx; i < MAX_FRAGMENTS; i++) fragmentMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      fragmentMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // 7. Update Shockwave Rings
    let swIdx = 0;
    for (const sw of shockwavesRef.current) {
      if (!sw.active) continue;
      if (!paused) {
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          sw.active = false;
          continue;
        }
      }
      const progress = sw.life / sw.maxLife;
      const ringScale = 0.25 + progress * 1.45;
      dummyObj.position.copy(sw.pos);
      dummyObj.quaternion.copy(sw.quat);
      dummyObj.scale.set(ringScale, ringScale, 1);
      dummyObj.updateMatrix();
      if (shockwaveMeshRef.current && swIdx < MAX_SHOCKWAVES) {
        shockwaveMeshRef.current.setMatrixAt(swIdx++, dummyObj.matrix);
      }
    }
    dummyObj.scale.setScalar(0);
    dummyObj.updateMatrix();
    if (shockwaveMeshRef.current) {
      for (let i = swIdx; i < MAX_SHOCKWAVES; i++) shockwaveMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      shockwaveMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <color attach="background" args={[COLORS.bg]} />
      <ambientLight intensity={0.45} />
      <pointLight position={[5, 5, 5]} intensity={1.6} color={COLORS.cyan} />
      <pointLight position={[-5, -3, 4]} intensity={1.1} color={COLORS.blue} />

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.06}
        enablePan={false}
        minDistance={4.2}
        maxDistance={14}
        autoRotate={!paused && !userInteractingRef.current}
        autoRotateSpeed={0.55}
        onStart={() => {
          userInteractingRef.current = true;
          cameraResettingRef.current = false;
        }}
        onEnd={() => {
          userInteractingRef.current = false;
        }}
      />

      {/* LAYER 1: NEURAL ANALYSIS ENGINE (CENTERPIECE REACTOR CORE) */}
      <group ref={layer1Ref}>
        <mesh ref={coreIcoRef}>
          <icosahedronGeometry args={[0.66, 1]} />
          <shaderMaterial
            vertexShader={CORE_VERT}
            fragmentShader={CORE_FRAG}
            uniforms={coreUniforms}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Inner glowing geometric nucleus */}
        <mesh>
          <octahedronGeometry args={[0.38, 0]} />
          <meshBasicMaterial color={COLORS.cyan} wireframe transparent opacity={0.85} />
        </mesh>

        {/* Orbital neural pathway rings */}
        <mesh ref={neuralRing1Ref} rotation={[Math.PI / 3, 0.2, 0]}>
          <torusGeometry args={[1.05, 0.018, 10, 64]} />
          <meshBasicMaterial color={COLORS.cyan} transparent opacity={0.75} />
        </mesh>
        <mesh ref={neuralRing2Ref} rotation={[-Math.PI / 4, 0.5, 0]}>
          <torusGeometry args={[1.22, 0.015, 10, 64]} />
          <meshBasicMaterial color={COLORS.blue} transparent opacity={0.75} />
        </mesh>
        <mesh ref={neuralRing3Ref} rotation={[0.15, Math.PI / 3, 0]}>
          <torusGeometry args={[1.38, 0.012, 10, 64]} />
          <meshBasicMaterial color="#7dd3fc" transparent opacity={0.5} />
        </mesh>
      </group>

      {/* LAYER 2: PROMPT INSPECTION FIREWALL (TRANSLUCENT HEXAGONAL SHIELD) */}
      <group ref={layer2Ref}>
        <mesh>
          <icosahedronGeometry args={[1.78, 2]} />
          <shaderMaterial
            vertexShader={SHIELD_VERT}
            fragmentShader={SHIELD_FRAG}
            uniforms={shieldUniforms}
            transparent
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={shieldCageRef}>
          <icosahedronGeometry args={[1.84, 1]} />
          <meshBasicMaterial color={COLORS.cyan} wireframe transparent opacity={0.22} />
        </mesh>
      </group>

      {/* LAYER 3: THREAT DETECTION PERIMETER (SEGMENTED RINGS & RADAR SWEEP) */}
      <group ref={layer3Ref}>
        <mesh ref={outerRingARef} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.55, 0.025, 10, 72, Math.PI * 1.45]} />
          <meshBasicMaterial color={COLORS.cyan} transparent opacity={0.6} />
        </mesh>
        <mesh ref={outerRingBRef} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
          <torusGeometry args={[2.85, 0.02, 10, 72, Math.PI * 1.25]} />
          <meshBasicMaterial color={COLORS.blue} transparent opacity={0.55} />
        </mesh>
        <mesh ref={radarArcRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
          <ringGeometry args={[2.2, 2.9, 48, 1, 0, Math.PI * 0.35]} />
          <meshBasicMaterial
            color={mode === 'attack' ? COLORS.threat : COLORS.cyan}
            transparent
            opacity={0.18}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* LAYER 4: NETWORK TRAFFIC FIELD & AMBIENT DUST */}
      <group ref={layer4Ref}>
        <points ref={dustRef} geometry={dustGeo}>
          <pointsMaterial color="#7dd3fc" size={0.045} transparent opacity={0.45} sizeAttenuation />
        </points>

        <instancedMesh ref={safeMeshRef} args={[undefined, undefined, MAX_SAFE]}>
          <sphereGeometry args={[0.075, 10, 10]} />
          <meshBasicMaterial color={COLORS.safe} />
        </instancedMesh>

        <instancedMesh ref={maliciousMeshRef} args={[undefined, undefined, MAX_MALICIOUS]}>
          <octahedronGeometry args={[0.09, 0]} />
          <meshBasicMaterial color={COLORS.threat} />
        </instancedMesh>

        <instancedMesh ref={suspiciousMeshRef} args={[undefined, undefined, MAX_SUSPICIOUS]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshBasicMaterial color={COLORS.amber} />
        </instancedMesh>

        <instancedMesh ref={fragmentMeshRef} args={[undefined, undefined, MAX_FRAGMENTS]}>
          <tetrahedronGeometry args={[0.045, 0]} />
          <meshBasicMaterial color={COLORS.threatHot} transparent opacity={0.9} />
        </instancedMesh>

        <instancedMesh ref={shockwaveMeshRef} args={[undefined, undefined, MAX_SHOCKWAVES]}>
          <ringGeometry args={[0.42, 0.52, 28]} />
          <meshBasicMaterial
            color={COLORS.threat}
            transparent
            opacity={0.75}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </instancedMesh>
      </group>
    </>
  );
}

// ============================================================================
// STANDALONE REUSABLE DASHBOARD COMPONENT
// ============================================================================

export function FirewallVisualization({
  mode: controlledMode,
  paused: controlledPaused,
  threatCount = 0,
  safeCount = 0,
  blockedCount = 0,
  onThreatBlocked,
  onRequestAllowed,
}: FirewallVisualizationProps) {
  const [internalMode, setInternalMode] = useState<FirewallMode>('live');
  const [internalPaused, setInternalPaused] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const [attackDrillToken, setAttackDrillToken] = useState(0);
  const [simBlocked, setSimBlocked] = useState(0);
  const [simAllowed, setSimAllowed] = useState(0);

  const activeMode = controlledMode ?? internalMode;
  const isPaused = controlledPaused ?? internalPaused;

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  const handleThreatBlocked = useCallback(() => {
    setSimBlocked((c) => c + 1);
    onThreatBlocked?.();
  }, [onThreatBlocked]);

  const handleRequestAllowed = useCallback(() => {
    setSimAllowed((c) => c + 1);
    onRequestAllowed?.();
  }, [onRequestAllowed]);

  const selectMode = (next: FirewallMode) => {
    if (next === 'explode' && activeMode === 'explode') {
      setInternalMode('live');
      return;
    }
    setInternalMode(next);
    if (next === 'attack') {
      setAttackDrillToken((t) => t + 1);
    }
  };

  const handleResetView = () => {
    setInternalMode('live');
    setInternalPaused(false);
    setResetToken((t) => t + 1);
  };

  const hasBackendStats = threatCount > 0 || safeCount > 0 || blockedCount > 0;

  return (
    <section
      data-testid="firewall-visualization"
      aria-label="Interactive 3D PROMPTSHIELD AI Firewall Visualization"
      className="relative w-full h-[410px] sm:h-[460px] lg:h-[490px] rounded-xl overflow-hidden border border-[#22334f] bg-[#050914] shadow-[inset_0_1px_0_rgba(0,229,255,0.16),0_16px_40px_-18px_rgba(0,0,0,0.9)]"
    >
      {/* Interactive R3F 3D Canvas */}
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 2.4, 8.6], fov: 42, near: 0.1, far: 60 }}
        gl={{ antialias: true, powerPreference: 'default', alpha: false }}
        className="w-full h-full"
      >
        <FirewallScene
          mode={activeMode}
          paused={isPaused}
          reducedMotion={reducedMotion}
          resetToken={resetToken}
          attackDrillToken={attackDrillToken}
          onThreatBlocked={handleThreatBlocked}
          onRequestAllowed={handleRequestAllowed}
        />
      </Canvas>

      {/* Top HUD Overlay: Title + Real Telemetry / Simulated Stream Indicator */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-10 flex flex-wrap items-start justify-between gap-2">
        <div className="px-3 py-2 rounded-lg bg-[#0B1220]/90 border border-[#1d2c46] backdrop-blur-sm">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#00E5FF]">
            <span className="w-2 h-2 rounded-full bg-[#00FF9C] animate-pulse" />
            <span>AI Firewall Defense Core</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Drag to orbit &bull; Scroll to zoom &bull; 4-layer GLSL perimeter
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg bg-[#0B1220]/90 border border-[#1d2c46] text-[11px] font-mono tabular-nums backdrop-blur-sm">
          <span className="text-slate-400 uppercase tracking-wider">
            {hasBackendStats ? 'Live Metrics:' : 'Simulated Stream:'}
          </span>
          <span className="text-[#00FF9C]">
            Safe {hasBackendStats ? safeCount : simAllowed}
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-[#FF3B5C]">
            Blocked {hasBackendStats ? blockedCount : simBlocked}
          </span>
          {hasBackendStats && (
            <>
              <span className="text-slate-600">|</span>
              <span className="text-[#FFB020]">Threats {threatCount}</span>
            </>
          )}
        </div>
      </div>

      {/* Bottom Interactive Control Bar (6 Required Controls) */}
      <div className="pointer-events-none absolute bottom-3.5 inset-x-3.5 z-10 flex justify-center">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0B1220]/92 border border-[#1e2f4b] shadow-xl">
          <button
            type="button"
            onClick={() => selectMode('live')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
              activeMode === 'live'
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-300 hover:bg-[#132038]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Live Traffic</span>
          </button>

          <button
            type="button"
            onClick={() => selectMode('safe')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
              activeMode === 'safe'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-300 hover:bg-[#132038]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Safe Flow</span>
          </button>

          <button
            type="button"
            onClick={() => selectMode('attack')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
              activeMode === 'attack'
                ? 'bg-[#FF3B5C] text-white'
                : 'text-slate-300 hover:bg-[#132038]'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>Attack Drill</span>
          </button>

          <button
            type="button"
            onClick={() => selectMode('explode')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
              activeMode === 'explode'
                ? 'bg-[#00E5FF]/20 text-[#00E5FF] border border-[#00E5FF]/50'
                : 'text-slate-300 hover:bg-[#132038]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Explode Layers</span>
          </button>

          <span className="h-4 w-px bg-[#1e2f4b] mx-0.5 hidden sm:inline-block" />

          <button
            type="button"
            onClick={() => setInternalPaused((p) => !p)}
            aria-pressed={isPaused}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
              isPaused
                ? 'bg-[#FFB020]/20 text-[#FFB020] border border-[#FFB020]/50'
                : 'text-slate-300 hover:bg-[#132038]'
            }`}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-300 hover:bg-[#132038] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
        </div>
      </div>

      {/* Subtle Color Legend */}
      <div className="pointer-events-none hidden lg:flex items-center gap-3 absolute bottom-4 right-4 z-10 px-2.5 py-1.5 rounded-lg bg-[#0B1220]/80 border border-[#1d2c46] text-[10px] font-mono text-slate-300">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#00FF9C]" /> Safe
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#FFB020]" /> Review
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#FF3B5C]" /> Threat
        </span>
      </div>
    </section>
  );
}
