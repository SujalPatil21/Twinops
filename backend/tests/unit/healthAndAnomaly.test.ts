import { describe, expect, it } from 'vitest';
import { getDefaultThresholdsForType } from '@twinops/shared';
import { advanceMetricStreak } from '../../src/modules/telemetry/anomalyService.js';
import {
  evaluateAssetHealth,
  evaluateMetricSeverity,
} from '../../src/modules/telemetry/healthEvaluator.js';
import {
  createSeededRng,
  generateSimulatedMetrics,
  isFaultCompatible,
} from '../../src/modules/telemetry/telemetryGenerator.js';

describe('Health evaluation & sustained anomaly detection', () => {
  it('evaluates HIGH_IS_BAD and LOW_IS_BAD boundaries accurately', () => {
    const serverThresholds = getDefaultThresholdsForType('SERVER');
    expect(evaluateMetricSeverity(79.9, serverThresholds.cpuPct!).severity).toBe('NORMAL');
    expect(evaluateMetricSeverity(80, serverThresholds.cpuPct!).severity).toBe('WARNING');
    expect(evaluateMetricSeverity(92, serverThresholds.cpuPct!).severity).toBe('CRITICAL');

    const upsThresholds = getDefaultThresholdsForType('UPS');
    expect(evaluateMetricSeverity(51, upsThresholds.batteryPct!).severity).toBe('NORMAL');
    expect(evaluateMetricSeverity(50, upsThresholds.batteryPct!).severity).toBe('WARNING');
    expect(evaluateMetricSeverity(25, upsThresholds.batteryPct!).severity).toBe('CRITICAL');
  });

  it('computes weighted health score clamped to [0, 100]', () => {
    const thresholds = getDefaultThresholdsForType('COOLING');
    const healthy = evaluateAssetHealth({ outletTempC: 21, loadPct: 45, fanRpm: 2000 }, thresholds);
    expect(healthy.status).toBe('NORMAL');
    expect(healthy.healthScore).toBe(100);

    const degraded = evaluateAssetHealth({ outletTempC: 36, loadPct: 96, fanRpm: 400 }, thresholds);
    expect(degraded.status).toBe('CRITICAL');
    expect(degraded.healthScore).toBe(0);
  });

  it('suppresses transient spikes and requires sustained samples for incident & recovery', () => {
    let state = advanceMetricStreak(undefined, 'WARNING');
    expect(state.shouldOpenOrUpdateIncident).toBe(false);
    state = advanceMetricStreak(state.nextState, 'WARNING');
    expect(state.shouldOpenOrUpdateIncident).toBe(false);
    state = advanceMetricStreak(state.nextState, 'WARNING');
    expect(state.shouldOpenOrUpdateIncident).toBe(true);
    expect(state.incidentSeverity).toBe('WARNING');

    // Recovery requires 3 normal samples
    state = advanceMetricStreak(state.nextState, 'NORMAL');
    expect(state.shouldMarkRecovered).toBe(false);
    state = advanceMetricStreak(state.nextState, 'NORMAL');
    expect(state.shouldMarkRecovered).toBe(false);
    state = advanceMetricStreak(state.nextState, 'NORMAL');
    expect(state.shouldMarkRecovered).toBe(true);
  });

  it('triggers critical incident after 2 consecutive critical samples', () => {
    const first = advanceMetricStreak(undefined, 'CRITICAL');
    expect(first.shouldOpenOrUpdateIncident).toBe(false);
    const second = advanceMetricStreak(first.nextState, 'CRITICAL');
    expect(second.shouldOpenOrUpdateIncident).toBe(true);
    expect(second.incidentSeverity).toBe('CRITICAL');
  });

  it('generates deterministic seeded metrics and checks fault compatibility', () => {
    expect(isFaultCompatible('COOLING', 'COOLING_FAILURE')).toBe(true);
    expect(isFaultCompatible('UPS', 'COOLING_FAILURE')).toBe(false);

    const rngA = createSeededRng(42);
    const rngB = createSeededRng(42);
    expect(generateSimulatedMetrics('SERVER', undefined, rngA)).toEqual(
      generateSimulatedMetrics('SERVER', undefined, rngB),
    );
  });

  it('generates warning-severity telemetry for degraded demonstration presets', () => {
    const cases: Array<{ type: 'SERVER' | 'COOLING' | 'UPS' | 'NETWORK'; fault: 'TEMPERATURE_SPIKE' | 'COOLING_FAILURE' | 'POWER_FAILURE' | 'NETWORK_FAILURE' }> = [
      { type: 'SERVER', fault: 'TEMPERATURE_SPIKE' },
      { type: 'COOLING', fault: 'COOLING_FAILURE' },
      { type: 'UPS', fault: 'POWER_FAILURE' },
      { type: 'NETWORK', fault: 'NETWORK_FAILURE' },
    ];
    for (const entry of cases) {
      const metrics = generateSimulatedMetrics(entry.type, entry.fault, createSeededRng(7), 'WARNING');
      const evalResult = evaluateAssetHealth(metrics, getDefaultThresholdsForType(entry.type));
      expect(evalResult.status).toBe('WARNING');
    }
  });
});
