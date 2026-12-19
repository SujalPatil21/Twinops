import type { IncidentSeverity } from '@twinops/shared';

export const SUSTAINED_WARNING_SAMPLES = 3;
export const SUSTAINED_CRITICAL_SAMPLES = 2;
export const RECOVERY_NORMAL_SAMPLES = 3;

export interface MetricStreakState {
  abnormalCount: number;
  criticalCount: number;
  normalCount: number;
}

export interface StreakTransition {
  nextState: MetricStreakState;
  shouldOpenOrUpdateIncident: boolean;
  incidentSeverity: IncidentSeverity | null;
  shouldMarkRecovered: boolean;
}

export function advanceMetricStreak(
  prev: MetricStreakState | undefined,
  sampleSeverity: 'NORMAL' | IncidentSeverity,
): StreakTransition {
  const current: MetricStreakState = prev ?? {
    abnormalCount: 0,
    criticalCount: 0,
    normalCount: 0,
  };

  if (sampleSeverity === 'NORMAL') {
    const normalCount = current.normalCount + 1;
    const recovered = normalCount >= RECOVERY_NORMAL_SAMPLES;
    return {
      nextState: {
        abnormalCount: recovered ? 0 : current.abnormalCount,
        criticalCount: recovered ? 0 : current.criticalCount,
        normalCount,
      },
      shouldOpenOrUpdateIncident: false,
      incidentSeverity: null,
      shouldMarkRecovered: recovered,
    };
  }

  const abnormalCount = current.abnormalCount + 1;
  const criticalCount = sampleSeverity === 'CRITICAL' ? current.criticalCount + 1 : 0;

  if (criticalCount >= SUSTAINED_CRITICAL_SAMPLES) {
    return {
      nextState: { abnormalCount, criticalCount, normalCount: 0 },
      shouldOpenOrUpdateIncident: true,
      incidentSeverity: 'CRITICAL',
      shouldMarkRecovered: false,
    };
  }

  if (abnormalCount >= SUSTAINED_WARNING_SAMPLES) {
    return {
      nextState: { abnormalCount, criticalCount, normalCount: 0 },
      shouldOpenOrUpdateIncident: true,
      incidentSeverity: sampleSeverity,
      shouldMarkRecovered: false,
    };
  }

  return {
    nextState: { abnormalCount, criticalCount, normalCount: 0 },
    shouldOpenOrUpdateIncident: false,
    incidentSeverity: null,
    shouldMarkRecovered: false,
  };
}
