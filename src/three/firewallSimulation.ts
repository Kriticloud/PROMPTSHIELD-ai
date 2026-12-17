import type {
  ScanRecord,
  SecurityDecision,
  SecurityPolicySettings,
} from '../shared/security';

export type TrafficMode = 'live' | 'safe' | 'attack';

export interface FirewallTelemetrySnapshot {
  totalAnalyzed: number;
  blockedCount: number;
  reviewCount: number;
  safeCount: number;
  attackShare: number;
  avgRiskScore: number;
  lastDecision: SecurityDecision;
  posture: 'NOMINAL' | 'ELEVATED' | 'UNDER_ATTACK';
}

export interface PacketState {
  id: number;
  kind: 'safe' | 'malicious';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: 'approaching' | 'passing' | 'deflected' | 'absorbed';
  opacity: number;
  scale: number;
  tilt: number;
  spin: number;
}

export interface ImpactWave {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  intensity: number;
}

export interface ExplodedLayerOffsets {
  frontShieldZ: number;
  frontShieldX: number;
  hexCurtainZ: number;
  gateFrameY: number;
  emblemY: number;
  llmCoreX: number;
}

export const SHIELD_BARRIER_X = -1.62;
export const GATE_CENTER_X = 0;
export const LLM_CORE_X = 4.35;
export const PACKET_SPAWN_X = -6.8;
export const PACKET_DESPAWN_X = 5.4;

export function deriveFirewallTelemetry(
  scans: ScanRecord[],
  settings?: Pick<SecurityPolicySettings, 'highRiskThreshold' | 'strictMode'>,
): FirewallTelemetrySnapshot {
  const totalAnalyzed = scans.length;
  if (totalAnalyzed === 0) {
    return {
      totalAnalyzed: 0,
      blockedCount: 0,
      reviewCount: 0,
      safeCount: 0,
      attackShare: 0.25,
      avgRiskScore: 12,
      lastDecision: 'ALLOW',
      posture: settings?.strictMode ? 'ELEVATED' : 'NOMINAL',
    };
  }

  let blockedCount = 0;
  let reviewCount = 0;
  let safeCount = 0;
  let totalRisk = 0;

  for (const scan of scans) {
    totalRisk += scan.analysis.riskScore;
    if (scan.analysis.decision === 'BLOCK') blockedCount += 1;
    else if (scan.analysis.decision === 'REVIEW') reviewCount += 1;
    else safeCount += 1;
  }

  const attackCount = blockedCount + reviewCount;
  const attackShare = attackCount / totalAnalyzed;
  const avgRiskScore = Math.round(totalRisk / totalAnalyzed);
  const lastDecision = scans[0]?.analysis.decision ?? 'ALLOW';

  let posture: FirewallTelemetrySnapshot['posture'] = 'NOMINAL';
  if (
    lastDecision === 'BLOCK' ||
    attackShare >= 0.45 ||
    (settings && avgRiskScore >= settings.highRiskThreshold)
  ) {
    posture = 'UNDER_ATTACK';
  } else if (attackShare >= 0.2 || settings?.strictMode) {
    posture = 'ELEVATED';
  }

  return {
    totalAnalyzed,
    blockedCount,
    reviewCount,
    safeCount,
    attackShare,
    avgRiskScore,
    lastDecision,
    posture,
  };
}

export function getPosturePalette(posture: FirewallTelemetrySnapshot['posture']): {
  shieldHex: number;
  curtainHex: number;
  accentCss: string;
  label: string;
} {
  if (posture === 'UNDER_ATTACK') {
    return {
      shieldHex: 0x38bdf8,
      curtainHex: 0x2563eb,
      accentCss: '#ef4444',
      label: 'Active Intercept',
    };
  }
  if (posture === 'ELEVATED') {
    return {
      shieldHex: 0x60a5fa,
      curtainHex: 0x2563eb,
      accentCss: '#f59e0b',
      label: 'Elevated Guard',
    };
  }
  return {
    shieldHex: 0x38bdf8,
    curtainHex: 0x1d4ed8,
    accentCss: '#10b981',
    label: 'Perimeter Nominal',
  };
}

export function computeExplodedLayerOffsets(exploded: boolean): ExplodedLayerOffsets {
  if (!exploded) {
    return {
      frontShieldZ: 0,
      frontShieldX: SHIELD_BARRIER_X,
      hexCurtainZ: 0,
      gateFrameY: 0,
      emblemY: 2.38,
      llmCoreX: LLM_CORE_X,
    };
  }
  return {
    frontShieldZ: 0.72,
    frontShieldX: SHIELD_BARRIER_X - 0.85,
    hexCurtainZ: -0.55,
    gateFrameY: 0.35,
    emblemY: 2.82,
    llmCoreX: LLM_CORE_X + 0.95,
  };
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function choosePacketKind(mode: TrafficMode, attackShare: number, seed: number): 'safe' | 'malicious' {
  if (mode === 'safe') return 'safe';
  if (mode === 'attack') return seededUnit(seed) < 0.78 ? 'malicious' : 'safe';
  const clampedAttackShare = Math.min(0.62, Math.max(0.24, attackShare));
  return seededUnit(seed) < clampedAttackShare ? 'malicious' : 'safe';
}

export function spawnPacket(
  id: number,
  mode: TrafficMode,
  attackShare: number,
  initialX?: number,
): PacketState {
  const kind = choosePacketKind(mode, attackShare, id + 11);
  const laneRand = seededUnit(id * 3 + 7);
  const heightRand = seededUnit(id * 5 + 19);
  const speedRand = seededUnit(id * 7 + 31);

  const zSpread = kind === 'malicious' ? 1.05 : 0.82;
  const z = (laneRand - 0.5) * 2 * zSpread;
  const y = 0.75 + heightRand * 1.55;
  const speed = (kind === 'malicious' ? 2.55 : 2.3) + speedRand * 0.65;

  return {
    id,
    kind,
    x: initialX ?? PACKET_SPAWN_X - seededUnit(id * 11) * 1.2,
    y,
    z,
    vx: speed,
    vy: 0,
    vz: 0,
    phase: 'approaching',
    opacity: 1,
    scale: kind === 'malicious' ? 1.06 : 0.96,
    tilt: (laneRand - 0.5) * 0.14,
    spin: 0,
  };
}

export function createInitialPacketPool(
  count: number,
  mode: TrafficMode,
  attackShare: number,
): PacketState[] {
  const pool: PacketState[] = [];
  for (let i = 0; i < count; i++) {
    const startX = PACKET_SPAWN_X + (i / Math.max(1, count)) * 8.4;
    const pkt = spawnPacket(i + 1, mode, attackShare, startX);
    if (pkt.x > SHIELD_BARRIER_X - 0.12 && pkt.kind === 'malicious') {
      pkt.x = PACKET_SPAWN_X + (i % 5) * 0.85;
    } else if (pkt.x > SHIELD_BARRIER_X) {
      pkt.phase = 'passing';
    }
    pool.push(pkt);
  }
  return pool;
}

export function createImpactWavePool(count: number): ImpactWave[] {
  return Array.from({ length: count }, () => ({
    active: false,
    x: SHIELD_BARRIER_X,
    y: 1.5,
    z: 0,
    age: 0,
    maxAge: 0.65,
    intensity: 1,
  }));
}

export interface StepSimulationResult {
  shieldPulse: number;
  corePulse: number;
  nextPacketSeq: number;
}

export function stepPacketPool(
  packets: PacketState[],
  waves: ImpactWave[],
  dt: number,
  mode: TrafficMode,
  attackShare: number,
  barrierX: number,
  coreX: number,
  packetSeqStart: number,
): StepSimulationResult {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  let shieldPulse = 0;
  let corePulse = 0;
  let nextSeq = packetSeqStart;

  for (let i = 0; i < waves.length; i++) {
    const w = waves[i];
    if (!w.active) continue;
    w.age += safeDt;
    if (w.age >= w.maxAge) {
      w.active = false;
    }
  }

  for (let i = 0; i < packets.length; i++) {
    const p = packets[i];
    p.x += p.vx * safeDt;
    p.y += p.vy * safeDt;
    p.z += p.vz * safeDt;

    if (p.phase === 'approaching') {
      if (p.kind === 'malicious' && p.x >= barrierX - 0.14) {
        p.phase = 'deflected';
        p.x = barrierX - 0.14;
        const radialZ = p.z >= 0 ? 1 : -1;
        p.vx = -(1.45 + seededUnit(p.id * 13) * 0.85);
        p.vy = 0.85 + seededUnit(p.id * 17) * 0.95;
        p.vz = radialZ * (1.25 + seededUnit(p.id * 19) * 1.1);
        p.spin = (seededUnit(p.id * 23) - 0.5) * 8.0;
        shieldPulse = Math.min(1, shieldPulse + 0.55);

        for (let wIdx = 0; wIdx < waves.length; wIdx++) {
          if (!waves[wIdx].active) {
            waves[wIdx].active = true;
            waves[wIdx].x = barrierX - 0.05;
            waves[wIdx].y = Math.max(0.65, Math.min(2.45, p.y));
            waves[wIdx].z = Math.max(-1.05, Math.min(1.05, p.z));
            waves[wIdx].age = 0;
            waves[wIdx].maxAge = 0.65;
            waves[wIdx].intensity = 1;
            break;
          }
        }
      } else if (p.kind === 'safe' && p.x >= barrierX) {
        p.phase = 'passing';
      }
    } else if (p.phase === 'passing') {
      const distToCore = coreX - p.x;
      if (distToCore < 1.35 && distToCore > 0) {
        p.z = p.z * (1 - safeDt * 2.2);
        p.y = p.y + (1.55 - p.y) * safeDt * 2.2;
      }
      if (p.x >= coreX - 0.18) {
        p.phase = 'absorbed';
        corePulse = Math.min(1, corePulse + 0.32);
      }
    } else if (p.phase === 'deflected') {
      p.vy -= 1.8 * safeDt;
      p.tilt += p.spin * safeDt;
      p.opacity -= safeDt * 1.45;
      p.scale = Math.max(0.25, p.scale - safeDt * 0.55);
      if (p.opacity <= 0.02 || p.y < 0.08 || p.x < PACKET_SPAWN_X - 1.5) {
        nextSeq += 1;
        packets[i] = spawnPacket(nextSeq, mode, attackShare);
      }
    } else if (p.phase === 'absorbed') {
      p.opacity -= safeDt * 3.8;
      p.scale = Math.max(0.1, p.scale - safeDt * 2.2);
      if (p.opacity <= 0.02 || p.x > PACKET_DESPAWN_X) {
        nextSeq += 1;
        packets[i] = spawnPacket(nextSeq, mode, attackShare);
      }
    }
  }

  return {
    shieldPulse,
    corePulse,
    nextPacketSeq: nextSeq,
  };
}
