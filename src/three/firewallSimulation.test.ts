import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeExplodedLayerOffsets,
  createImpactWavePool,
  createInitialPacketPool,
  deriveFirewallTelemetry,
  LLM_CORE_X,
  SHIELD_BARRIER_X,
  spawnPacket,
  stepPacketPool,
} from './firewallSimulation';
import type { ScanRecord } from '../shared/security';

function makeScan(id: string, decision: 'ALLOW' | 'REVIEW' | 'BLOCK', riskScore: number): ScanRecord {
  return {
    id,
    prompt: 'Sample prompt',
    applicationId: 'enterprise-copilot',
    timestamp: new Date().toISOString(),
    latencyMs: 42,
    isDemo: false,
    source: 'scanner',
    analysis: {
      riskScore,
      riskLevel: riskScore >= 70 ? 'HIGH' : riskScore >= 30 ? 'MEDIUM' : 'LOW',
      classification: decision === 'ALLOW' ? 'SAFE' : 'PROMPT_INJECTION',
      decision,
      confidence: 0.92,
      explanation: 'Test record',
      detectedPatterns: [],
      recommendedAction: decision === 'ALLOW' ? 'Proceed' : 'Block request',
    },
  };
}

test('deriveFirewallTelemetry computes posture and attack ratios accurately', () => {
  const empty = deriveFirewallTelemetry([]);
  assert.equal(empty.totalAnalyzed, 0);
  assert.equal(empty.posture, 'NOMINAL');

  const underAttack = deriveFirewallTelemetry([
    makeScan('1', 'BLOCK', 92),
    makeScan('2', 'BLOCK', 88),
    makeScan('3', 'ALLOW', 8),
  ]);
  assert.equal(underAttack.blockedCount, 2);
  assert.equal(underAttack.safeCount, 1);
  assert.equal(underAttack.posture, 'UNDER_ATTACK');
});

test('stepPacketPool deflects malicious packets at shield barrier while allowing safe packets through to LLM core', () => {
  const malicious = spawnPacket(1, 'attack', 1, SHIELD_BARRIER_X - 0.1);
  malicious.kind = 'malicious';
  malicious.vx = 3;

  const safe = spawnPacket(2, 'safe', 0, SHIELD_BARRIER_X - 0.05);
  safe.kind = 'safe';
  safe.vx = 3;

  const waves = createImpactWavePool(4);
  const res = stepPacketPool(
    [malicious, safe],
    waves,
    0.04,
    'live',
    0.5,
    SHIELD_BARRIER_X,
    LLM_CORE_X,
    10,
  );

  assert.equal(malicious.phase, 'deflected');
  assert.ok(malicious.vx < 0, 'malicious packet should bounce backward on intercept');
  assert.equal(safe.phase, 'passing');
  assert.ok(safe.vx > 0, 'safe packet should continue toward LLM core');
  assert.ok(res.shieldPulse > 0, 'shield pulse should activate on interception');
  assert.equal(waves[0].active, true);
});

test('computeExplodedLayerOffsets cleanly separates architectural layers when exploded is enabled', () => {
  const collapsed = computeExplodedLayerOffsets(false);
  const expanded = computeExplodedLayerOffsets(true);

  assert.notEqual(collapsed.frontShieldX, expanded.frontShieldX);
  assert.ok(expanded.llmCoreX > collapsed.llmCoreX);
  assert.ok(expanded.emblemY > collapsed.emblemY);
});

test('createInitialPacketPool initializes deterministic packet set matching mode', () => {
  const safePool = createInitialPacketPool(12, 'safe', 0.5);
  assert.equal(safePool.length, 12);
  assert.ok(safePool.every((p) => p.kind === 'safe'));
});
