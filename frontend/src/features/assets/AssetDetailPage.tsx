import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft } from 'lucide-react';
import { StatusTag } from '../../components/ui/StatusTag.js';
import { ApiClientError, api } from '../../services/api.js';

export function AssetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'telemetry' | 'config' | 'impact'>('telemetry');
  const [selectedMetric, setSelectedMetric] = useState<string>('');
  const [editName, setEditName] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['assets', id],
    queryFn: () => api.assets.get(id!),
    enabled: Boolean(id),
  });

  const { data: telemetry = [] } = useQuery({
    queryKey: ['assets', id, 'telemetry'],
    queryFn: () => api.assets.telemetry(id!, 50),
    enabled: Boolean(id),
  });

  const { data: impact } = useQuery({
    queryKey: ['assets', id, 'impact'],
    queryFn: () => api.assets.impact(id!),
    enabled: Boolean(id),
  });

  const updateMutation = useMutation({
    mutationFn: (name: string) => api.assets.update(id!, { name }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
      setSaveMessage('Configuration saved');
      setSaveError(null);
    },
    onError: (err) => {
      setSaveError(err instanceof ApiClientError ? err.message : 'Update failed');
    },
  });

  if (isLoading) {
    return (
      <div className="px-6 md:px-12 py-10 text-[14px] text-[var(--color-text-secondary)]">
        Loading asset details...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="px-6 md:px-12 py-10 space-y-3">
        <p className="text-[14px] text-[var(--color-critical-ink)]">Asset not found.</p>
        <Link to="/app/assets" className="text-[14px] text-[var(--color-accent-ink)] underline">
          Back to inventory
        </Link>
      </div>
    );
  }

  const { asset, latestTelemetry } = data;
  const metricKeys = Object.keys(asset.thresholds);
  const activeMetric = selectedMetric && metricKeys.includes(selectedMetric)
    ? selectedMetric
    : (metricKeys[0] ?? '');

  const chartData = telemetry.map((sample) => ({
    time: new Date(sample.recordedAt).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    value: sample.metrics[activeMetric] ?? null,
  }));

  const handleRename = (e: FormEvent) => {
    e.preventDefault();
    if (!editName?.trim()) return;
    updateMutation.mutate(editName.trim());
  };

  return (
    <div className="px-6 md:px-12 py-8 max-w-6xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[var(--color-line)]">
        <div className="space-y-1">
          <Link
            to="/app/assets"
            className="inline-flex items-center gap-1.5 text-[13px] text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All assets</span>
          </Link>
          <div className="flex items-center gap-3">
            <h2 className="text-[28px] font-semibold font-mono-tabular tracking-tight">
              {asset.code}
            </h2>
            <StatusTag status={asset.status} />
          </div>
          <p className="text-[14px] text-[var(--color-text-secondary)]">
            {asset.name} · Zone {asset.zone} · Slot {asset.slot}
          </p>
        </div>

        <div className="text-right">
          <div className="text-[13px] text-[var(--color-text-secondary)]">Health score</div>
          <div className="text-[32px] font-semibold font-mono-tabular">
            {asset.healthScore !== null ? `${asset.healthScore}%` : '—'}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-6 border-b border-[var(--color-line)] text-[14px]">
        {(['telemetry', 'config', 'impact'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`pb-2.5 font-medium capitalize cursor-pointer ${
              tab === t
                ? 'border-b-2 border-[var(--color-accent)] text-[var(--color-text)]'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
            }`}
          >
            {t === 'telemetry'
              ? 'Live & trend'
              : t === 'config'
                ? 'Configuration'
                : `Downstream impact (${impact?.impacted.length ?? 0})`}
          </button>
        ))}
      </div>

      {tab === 'telemetry' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-6">
              {metricKeys.map((key) => (
                <div key={key}>
                  <div className="text-[12px] text-[var(--color-text-secondary)]">{key}</div>
                  <div className="font-mono-tabular text-[18px] font-semibold">
                    {latestTelemetry?.metrics[key] !== undefined
                      ? `${latestTelemetry.metrics[key]} ${asset.thresholds[key]?.unit ?? ''}`
                      : '—'}
                  </div>
                </div>
              ))}
            </div>

            <select
              aria-label="Select metric to plot"
              value={activeMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
              className="h-10 px-3 rounded-[4px] bg-[var(--color-surface)] border border-[var(--color-line-strong)] text-[14px]"
            >
              {metricKeys.map((k) => (
                <option key={k} value={k}>
                  {k} ({asset.thresholds[k]?.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="h-72 border border-[var(--color-line)] bg-[var(--color-surface)] p-4">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[14px] text-[var(--color-text-secondary)]">
                No telemetry samples recorded yet. Start the simulation in Simulation Lab.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="#d8d0c5" strokeDasharray="3 3" />
                  <XAxis dataKey="time" tick={{ fontSize: 12, fill: '#625f59' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#625f59' }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#E54830"
                    strokeWidth={2}
                    dot={false}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {tab === 'config' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <form onSubmit={handleRename} className="space-y-4">
            <h3 className="text-[16px] font-semibold">Equipment identity</h3>
            <div>
              <label htmlFor="edit-asset-name" className="block text-[14px] font-medium mb-1">
                Display name
              </label>
              <input
                id="edit-asset-name"
                value={editName ?? asset.name}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full h-10 px-3 rounded-[4px] bg-[var(--color-surface)] border border-[var(--color-line-strong)]"
              />
            </div>
            {saveMessage && (
              <p className="text-[13px] text-[var(--color-healthy-ink)]">{saveMessage}</p>
            )}
            {saveError && <p className="text-[13px] text-[var(--color-critical-ink)]">{saveError}</p>}
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="h-10 px-4 rounded-[4px] bg-[var(--color-accent-ink)] text-[var(--color-canvas)] text-[14px] font-semibold cursor-pointer"
            >
              {updateMutation.isPending ? 'Saving...' : 'Save changes'}
            </button>
          </form>

          <div className="space-y-3">
            <h3 className="text-[16px] font-semibold">Configured thresholds</h3>
            <div className="border-t border-[var(--color-line)] divide-y divide-[var(--color-line)] text-[14px]">
              {Object.entries(asset.thresholds).map(([k, t]) => (
                <div key={k} className="py-2.5 flex justify-between font-mono-tabular">
                  <span>{k}</span>
                  <span className="text-[var(--color-text-secondary)]">
                    Warn {t.warning} {t.unit} · Crit {t.critical} {t.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'impact' && (
        <div className="space-y-3">
          <p className="text-[14px] text-[var(--color-text-secondary)]">
            Downstream equipment potentially at risk if {asset.code} fails (computed via BFS):
          </p>
          {!impact || impact.impacted.length === 0 ? (
            <p className="text-[14px] text-[var(--color-text-secondary)]">
              No downstream dependents registered.
            </p>
          ) : (
            <ul className="border-t border-[var(--color-line)] divide-y divide-[var(--color-line)]">
              {impact.impacted.map((item) => (
                <li key={item.assetId} className="py-3 flex items-center justify-between text-[14px]">
                  <Link
                    to={`/app/assets/${item.assetId}`}
                    className="font-mono-tabular font-semibold hover:text-[var(--color-accent-ink)] hover:underline"
                  >
                    {item.code} — {item.name}
                  </Link>
                  <span className="text-[13px] text-[var(--color-text-secondary)] font-mono-tabular">
                    Hop {item.depth}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
