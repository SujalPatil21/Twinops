import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  PauseCircle,
  WifiOff,
} from 'lucide-react';
import type { AssetStatus, IncidentSeverity, IncidentStatus } from '@twinops/shared';

type AnyStatus = AssetStatus | IncidentSeverity | IncidentStatus | 'AT_RISK';

const STATUS_STYLES: Record<
  AnyStatus,
  { label: string; dot: string; bg: string; color: string; Icon: typeof CheckCircle2 }
> = {
  NORMAL: {
    label: 'Healthy',
    dot: 'var(--color-healthy-visual)',
    bg: 'var(--color-healthy-tint)',
    color: 'var(--color-healthy-ink)',
    Icon: CheckCircle2,
  },
  WARNING: {
    label: 'Warning',
    dot: 'var(--color-warning-visual)',
    bg: 'var(--color-warning-tint)',
    color: 'var(--color-warning-ink)',
    Icon: AlertTriangle,
  },
  CRITICAL: {
    label: 'Critical',
    dot: 'var(--color-critical-visual)',
    bg: 'var(--color-critical-tint)',
    color: 'var(--color-critical-ink)',
    Icon: AlertOctagon,
  },
  OFFLINE: {
    label: 'Offline',
    dot: 'var(--color-ash)',
    bg: 'var(--color-offline-tint)',
    color: 'var(--color-offline-ink)',
    Icon: WifiOff,
  },
  PAUSED: {
    label: 'Paused',
    dot: 'var(--color-ash)',
    bg: 'var(--color-offline-tint)',
    color: 'var(--color-offline-ink)',
    Icon: PauseCircle,
  },
  NO_DATA: {
    label: 'No data',
    dot: 'var(--color-ash)',
    bg: 'var(--color-offline-tint)',
    color: 'var(--color-offline-ink)',
    Icon: CircleDashed,
  },
  AT_RISK: {
    label: 'At risk',
    dot: 'var(--color-warning-visual)',
    bg: 'var(--color-warning-tint)',
    color: 'var(--color-warning-ink)',
    Icon: AlertTriangle,
  },
  DETECTED: {
    label: 'Detected',
    dot: 'var(--color-critical-visual)',
    bg: 'var(--color-critical-tint)',
    color: 'var(--color-critical-ink)',
    Icon: AlertOctagon,
  },
  ACKNOWLEDGED: {
    label: 'Acknowledged',
    dot: 'var(--color-warning-visual)',
    bg: 'var(--color-warning-tint)',
    color: 'var(--color-warning-ink)',
    Icon: AlertTriangle,
  },
  INVESTIGATING: {
    label: 'Investigating',
    dot: 'var(--color-warning-visual)',
    bg: 'var(--color-warning-tint)',
    color: 'var(--color-warning-ink)',
    Icon: AlertTriangle,
  },
  RESOLVED: {
    label: 'Resolved',
    dot: 'var(--color-healthy-visual)',
    bg: 'var(--color-healthy-tint)',
    color: 'var(--color-healthy-ink)',
    Icon: CheckCircle2,
  },
};

export function StatusTag({ status }: { status: AnyStatus }) {
  const cfg = STATUS_STYLES[status];
  const Icon = cfg.Icon;

  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[13px] font-medium whitespace-nowrap"
      style={{ backgroundColor: cfg.bg, color: cfg.color }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
