import {
  ASSET_METRIC_SPECS,
  type AssetType,
  type FaultType,
  type IncidentSeverity,
} from '@twinops/shared';

export type RandomFn = () => number;

export function createSeededRng(seed: number): RandomFn {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function isFaultCompatible(assetType: AssetType, faultType: FaultType): boolean {
  return ASSET_METRIC_SPECS[assetType].compatibleFaults.includes(faultType);
}

export function generateSimulatedMetrics(
  assetType: AssetType,
  activeFault?: FaultType,
  rng: RandomFn = Math.random,
  severity: IncidentSeverity = 'CRITICAL',
): Record<string, number> {
  const spec = ASSET_METRIC_SPECS[assetType];
  const metrics: Record<string, number> = {};

  for (const [metricKey, metricDef] of Object.entries(spec.metrics)) {
    const { min, max, baseline, jitter } = metricDef.normalRange;
    const delta = (rng() * 2 - 1) * jitter;
    const raw = Math.max(min, Math.min(max, baseline + delta));
    metrics[metricKey] = Number(raw.toFixed(2));
  }

  if (!activeFault) {
    return metrics;
  }

  if (severity === 'WARNING') {
    switch (activeFault) {
      case 'COOLING_FAILURE':
        if (assetType === 'COOLING') {
          metrics.outletTempC = 29.2;
          metrics.fanRpm = 1080;
          metrics.loadPct = 86;
        }
        break;
      case 'TEMPERATURE_SPIKE':
        if (assetType === 'SERVER') {
          metrics.internalTempC = 69.5;
          metrics.cpuPct = 84.5;
        } else if (assetType === 'COOLING') {
          metrics.outletTempC = 28.8;
          metrics.loadPct = 85.0;
        }
        break;
      case 'POWER_FAILURE':
        if (assetType === 'UPS') {
          metrics.batteryPct = 42.0;
          metrics.loadPct = 84.0;
          metrics.powerW = 16800;
        } else if (assetType === 'SERVER') {
          metrics.powerW = 5100;
        }
        break;
      case 'NETWORK_FAILURE':
        if (assetType === 'NETWORK') {
          metrics.latencyMs = 34.0;
          metrics.packetLossPct = 2.2;
          metrics.utilizationPct = 84.5;
        }
        break;
    }
    return metrics;
  }

  // Deterministic critical fault overrides per Implementation.md Section 5 & Code0 Finding 10
  switch (activeFault) {
    case 'COOLING_FAILURE':
      if (assetType === 'COOLING') {
        metrics.outletTempC = 36.5;
        metrics.fanRpm = 420;
        metrics.loadPct = 97;
      }
      break;
    case 'TEMPERATURE_SPIKE':
      if (assetType === 'SERVER') {
        metrics.internalTempC = 82.4;
        metrics.cpuPct = 94.5;
      } else if (assetType === 'COOLING') {
        metrics.outletTempC = 35.0;
        metrics.loadPct = 96.0;
      }
      break;
    case 'POWER_FAILURE':
      if (assetType === 'UPS') {
        metrics.batteryPct = 14.0;
        metrics.loadPct = 95.0;
        metrics.powerW = 19800;
      } else if (assetType === 'SERVER') {
        metrics.powerW = 5850;
      }
      break;
    case 'NETWORK_FAILURE':
      if (assetType === 'NETWORK') {
        metrics.latencyMs = 88.5;
        metrics.packetLossPct = 8.4;
        metrics.utilizationPct = 96.0;
      }
      break;
  }

  return metrics;
}
