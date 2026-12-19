import type { AssetStatus, IncidentSeverity, MetricThreshold } from '@twinops/shared';

export interface MetricEvaluation {
  metric: string;
  value: number;
  threshold: MetricThreshold;
  severity: 'NORMAL' | IncidentSeverity;
  penalty: 0 | 0.5 | 1;
}

export interface AssetHealthEvaluation {
  status: AssetStatus;
  healthScore: number;
  evaluations: MetricEvaluation[];
  worstMetric: MetricEvaluation | null;
}

export function evaluateMetricSeverity(
  value: number,
  threshold: MetricThreshold,
): { severity: 'NORMAL' | IncidentSeverity; penalty: 0 | 0.5 | 1 } {
  if (threshold.direction === 'HIGH_IS_BAD') {
    if (value >= threshold.critical) {
      return { severity: 'CRITICAL', penalty: 1 };
    }
    if (value >= threshold.warning) {
      return { severity: 'WARNING', penalty: 0.5 };
    }
    return { severity: 'NORMAL', penalty: 0 };
  }

  // LOW_IS_BAD
  if (value <= threshold.critical) {
    return { severity: 'CRITICAL', penalty: 1 };
  }
  if (value <= threshold.warning) {
    return { severity: 'WARNING', penalty: 0.5 };
  }
  return { severity: 'NORMAL', penalty: 0 };
}

export function evaluateAssetHealth(
  metrics: Record<string, number>,
  thresholds: Record<string, MetricThreshold>,
): AssetHealthEvaluation {
  const evaluations: MetricEvaluation[] = [];

  for (const [metric, threshold] of Object.entries(thresholds)) {
    const value = metrics[metric];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      continue;
    }
    const { severity, penalty } = evaluateMetricSeverity(value, threshold);
    evaluations.push({ metric, value, threshold, severity, penalty });
  }

  if (evaluations.length === 0) {
    return {
      status: 'NO_DATA',
      healthScore: 0,
      evaluations: [],
      worstMetric: null,
    };
  }

  const totalPenalty = evaluations.reduce((sum, item) => sum + item.penalty, 0);
  const meanPenalty = totalPenalty / evaluations.length;
  const healthScore = Math.max(0, Math.min(100, Math.round(100 * (1 - meanPenalty))));

  let status: 'NORMAL' | IncidentSeverity = 'NORMAL';
  let worstMetric: MetricEvaluation | null = null;

  for (const item of evaluations) {
    if (item.severity === 'CRITICAL') {
      status = 'CRITICAL';
      worstMetric = item;
      break;
    }
    if (item.severity === 'WARNING' && status === 'NORMAL') {
      status = 'WARNING';
      worstMetric = item;
    }
  }

  return {
    status,
    healthScore,
    evaluations,
    worstMetric,
  };
}
