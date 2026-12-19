import type { AssetType, FaultType, MetricThreshold } from '../types/domain.js';

export interface MetricRange {
  min: number;
  max: number;
  baseline: number;
  jitter: number;
}

export interface AssetTypeMetricSpec {
  metrics: Record<
    string,
    {
      threshold: MetricThreshold;
      normalRange: MetricRange;
    }
  >;
  compatibleFaults: FaultType[];
}

export const ASSET_METRIC_SPECS: Record<AssetType, AssetTypeMetricSpec> = {
  SERVER: {
    compatibleFaults: ['TEMPERATURE_SPIKE', 'POWER_FAILURE'],
    metrics: {
      cpuPct: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 80, critical: 92, unit: '%' },
        normalRange: { min: 15, max: 65, baseline: 42, jitter: 6 },
      },
      memoryPct: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 82, critical: 94, unit: '%' },
        normalRange: { min: 30, max: 72, baseline: 52, jitter: 4 },
      },
      internalTempC: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 65, critical: 78, unit: '°C' },
        normalRange: { min: 35, max: 58, baseline: 45, jitter: 2.5 },
      },
      powerW: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 4800, critical: 5600, unit: 'W' },
        normalRange: { min: 2400, max: 4200, baseline: 3300, jitter: 180 },
      },
    },
  },
  COOLING: {
    compatibleFaults: ['COOLING_FAILURE', 'TEMPERATURE_SPIKE'],
    metrics: {
      outletTempC: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 27, critical: 33, unit: '°C' },
        normalRange: { min: 18, max: 24, baseline: 21, jitter: 0.8 },
      },
      loadPct: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 82, critical: 95, unit: '%' },
        normalRange: { min: 30, max: 68, baseline: 48, jitter: 4 },
      },
      fanRpm: {
        threshold: { direction: 'LOW_IS_BAD', warning: 1200, critical: 800, unit: 'RPM' },
        normalRange: { min: 1600, max: 2400, baseline: 2000, jitter: 75 },
      },
    },
  },
  UPS: {
    compatibleFaults: ['POWER_FAILURE'],
    metrics: {
      batteryPct: {
        threshold: { direction: 'LOW_IS_BAD', warning: 50, critical: 25, unit: '%' },
        normalRange: { min: 85, max: 100, baseline: 96, jitter: 1.5 },
      },
      loadPct: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 80, critical: 92, unit: '%' },
        normalRange: { min: 35, max: 72, baseline: 52, jitter: 3.5 },
      },
      powerW: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 16000, critical: 19000, unit: 'W' },
        normalRange: { min: 8000, max: 14500, baseline: 11200, jitter: 450 },
      },
    },
  },
  NETWORK: {
    compatibleFaults: ['NETWORK_FAILURE'],
    metrics: {
      utilizationPct: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 80, critical: 94, unit: '%' },
        normalRange: { min: 20, max: 65, baseline: 40, jitter: 5 },
      },
      latencyMs: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 25, critical: 60, unit: 'ms' },
        normalRange: { min: 2, max: 14, baseline: 6.5, jitter: 1.8 },
      },
      packetLossPct: {
        threshold: { direction: 'HIGH_IS_BAD', warning: 1.5, critical: 5, unit: '%' },
        normalRange: { min: 0, max: 0.4, baseline: 0.1, jitter: 0.1 },
      },
    },
  },
};

export function getDefaultThresholdsForType(type: AssetType): Record<string, MetricThreshold> {
  const spec = ASSET_METRIC_SPECS[type];
  const result: Record<string, MetricThreshold> = {};
  for (const [metricKey, metricDef] of Object.entries(spec.metrics)) {
    result[metricKey] = { ...metricDef.threshold };
  }
  return result;
}
