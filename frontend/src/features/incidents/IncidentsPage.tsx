import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, X } from 'lucide-react';
import type { IncidentDTO, IncidentSeverity } from '@twinops/shared';
import { StatusTag } from '../../components/ui/StatusTag.js';
import { ApiClientError, api } from '../../services/api.js';

export function IncidentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [viewFilter, setViewFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [severityFilter, setSeverityFilter] = useState<IncidentSeverity | ''>('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [transitionError, setTransitionError] = useState<string | null>(null);

  const selectedId = searchParams.get('selected');

  const { data: assetsData } = useQuery({
    queryKey: ['assets', { limit: 100 }],
    queryFn: () => api.assets.list({ limit: 100 }),
  });
  const assetById = new Map((assetsData?.data ?? []).map((a) => [a.id, a]));

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['incidents', { viewFilter, severityFilter }],
    queryFn: () =>
      api.incidents.list({
        limit: 50,
        isOpen: viewFilter === 'all' ? undefined : viewFilter === 'open',
        severity: severityFilter || undefined,
      }),
  });

  const { data: detailData } = useQuery({
    queryKey: ['incidents', 'detail', selectedId],
    queryFn: () => api.incidents.get(selectedId!),
    enabled: Boolean(selectedId),
  });

  const transitionMutation = useMutation({
    mutationFn: ({
      id,
      status,
      note,
    }: {
      id: string;
      status: 'ACKNOWLEDGED' | 'INVESTIGATING' | 'RESOLVED';
      note?: string;
    }) => api.incidents.transition(id, status, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['incidents'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setResolutionNote('');
      setTransitionError(null);
    },
    onError: (err) => {
      setTransitionError(err instanceof ApiClientError ? err.message : 'Transition failed');
    },
  });

  const incidents = data?.data ?? [];
  const activeDetail: IncidentDTO | null = detailData?.incident ?? null;

  const openDetail = (id: string) => {
    setTransitionError(null);
    setSearchParams({ selected: id });
  };

  const closeDetail = () => {
    setTransitionError(null);
    setSearchParams({});
  };

  return (
    <div className="px-6 md:px-12 py-8 max-w-7xl mx-auto space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 border-b border-[var(--color-line)] text-[14px]">
          {(['open', 'resolved', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setViewFilter(tab)}
              className={`pb-2 font-medium capitalize cursor-pointer ${
                viewFilter === tab
                  ? 'border-b-2 border-[var(--color-accent)] text-[var(--color-text)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as IncidentSeverity | '')}
          className="h-10 px-3 rounded-[4px] bg-[var(--color-surface)] border border-[var(--color-line-strong)] text-[14px]"
        >
          <option value="">All severities</option>
          <option value="CRITICAL">Critical</option>
          <option value="WARNING">Warning</option>
        </select>
      </div>

      {/* Table */}
      {isLoading ? (
        <p className="text-[14px] text-[var(--color-text-secondary)]">Loading incidents...</p>
      ) : isError ? (
        <div className="space-y-2">
          <p className="text-[14px] text-[var(--color-critical-ink)]">Failed to load incidents.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-3 py-1.5 rounded-[4px] border border-[var(--color-line-strong)] text-[14px]"
          >
            Retry
          </button>
        </div>
      ) : incidents.length === 0 ? (
        <div className="border border-[var(--color-line)] bg-[var(--color-paper)] px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center gap-6">
          <svg
            aria-hidden="true"
            viewBox="0 0 120 64"
            className="w-[120px] h-[64px] shrink-0"
          >
            <rect
              x="4"
              y="8"
              width="112"
              height="48"
              rx="4"
              fill="#F5F0E6"
              stroke="#8A8881"
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <path
              d="M 16 34 L 38 34 L 46 22 L 56 44 L 66 28 L 74 34 L 104 34"
              fill="none"
              stroke="#68735B"
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 16 34 L 38 34 L 46 22 L 56 44 L 66 28 L 74 34 L 104 34"
              fill="none"
              stroke="#E54830"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="eng-signal"
              style={{ ['--eng-duration' as string]: '9s' }}
            />
            <circle cx="16" cy="34" r="2.5" fill="#68735B" className="eng-node" />
            <circle cx="104" cy="34" r="2.5" fill="#E54830" className="eng-node" />
          </svg>
          <div className="space-y-1">
            <p className="text-[15px] font-semibold text-[var(--color-text)]">
              No incidents match the selected filters
            </p>
            <p className="text-[13px] text-[var(--color-text-secondary)] max-w-xl">
              This filtered view is currently clear. Verify telemetry freshness and individual asset
              states in Overview or Digital Twin before assuming full facility health.
            </p>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto border border-[var(--color-line)] bg-[var(--color-paper)]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-[13px] text-[var(--color-text)] bg-[var(--color-sand)]/55">
                <th className="py-3 px-4 font-semibold">Origin asset</th>
                <th className="py-3 px-4 font-semibold">Trigger</th>
                <th className="py-3 px-4 font-semibold">Severity</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Occurrences</th>
                <th className="py-3 px-4 font-semibold">Last seen</th>
                <th className="py-3 px-4 font-semibold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)] text-[14px]">
              {incidents.map((inc) => {
                const origin = assetById.get(inc.assetId);
                return (
                  <tr
                    key={inc.id}
                    onClick={() => openDetail(inc.id)}
                    className={`cursor-pointer hover:bg-[var(--color-surface)] ${
                      selectedId === inc.id ? 'bg-[var(--color-accent-tint)]/50' : ''
                    }`}
                  >
                    <td className="py-3.5 pr-4 font-mono-tabular font-semibold">
                      {origin?.code ?? inc.assetId}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular">
                      {inc.triggeringMetric}: {inc.triggeringValue} {inc.thresholdSnapshot.unit}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusTag status={inc.severity} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusTag status={inc.status} />
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular">{inc.count}</td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[13px] text-[var(--color-text-secondary)]">
                      {new Date(inc.lastSeenAt).toLocaleTimeString()}
                    </td>
                    <td className="py-3.5 pl-4 text-right text-[var(--color-accent-ink)] font-medium">
                      Open
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Contextual Detail Drawer */}
      {selectedId && activeDetail && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[var(--color-text)]/30">
          <aside className="w-full max-w-md bg-[var(--color-canvas)] border-l border-[var(--color-line)] h-full p-6 overflow-y-auto space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-[var(--color-line)]">
              <div>
                <div className="text-[13px] text-[var(--color-text-secondary)] font-mono-tabular">
                  {assetById.get(activeDetail.assetId)?.code ?? activeDetail.assetId}
                </div>
                <h2 className="text-[18px] font-semibold mt-0.5">
                  {activeDetail.triggeringMetric} anomaly
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close incident inspector"
                onClick={closeDetail}
                className="p-1 text-[var(--color-text-secondary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusTag status={activeDetail.severity} />
              <StatusTag status={activeDetail.status} />
              {activeDetail.isOpen && (
                <span className="text-[12px] text-[var(--color-text-secondary)]">
                  {activeDetail.recoveryEligible ? '· Condition recovered' : '· Condition active'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 py-3 border-y border-[var(--color-line)] text-[13px]">
              <div>
                <div className="text-[var(--color-text-secondary)]">Latest reading</div>
                <div className="font-mono-tabular font-semibold mt-0.5">
                  {activeDetail.triggeringValue} {activeDetail.thresholdSnapshot.unit}
                </div>
              </div>
              <div>
                <div className="text-[var(--color-text-secondary)]">Peak severity</div>
                <div className="font-mono-tabular font-semibold mt-0.5">
                  {activeDetail.peakSeverity}
                </div>
              </div>
            </div>

            <div>
              <Link
                to={`/app/twin?asset=${activeDetail.assetId}`}
                className="inline-flex items-center gap-2 text-[14px] font-medium text-[var(--color-accent-ink)] hover:underline"
              >
                <Box className="w-4 h-4" />
                <span>Locate in 3D Digital Twin</span>
              </Link>
            </div>

            {/* Potentially Affected Assets */}
            <div>
              <h3 className="text-[14px] font-semibold mb-2">
                Potentially affected dependents ({detailData?.currentImpactedAssetIds.length ?? 0})
              </h3>
              {(detailData?.currentImpactedAssetIds.length ?? 0) === 0 ? (
                <p className="text-[13px] text-[var(--color-text-secondary)]">None</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {detailData?.currentImpactedAssetIds.map((depId) => (
                    <span
                      key={depId}
                      className="px-2 py-0.5 rounded-[4px] bg-[var(--color-warning-tint)] text-[var(--color-warning-ink)] text-[12px] font-mono-tabular"
                    >
                      {assetById.get(depId)?.code ?? depId} (At risk)
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* State Transition Actions */}
            {activeDetail.isOpen && (
              <div className="pt-4 border-t border-[var(--color-line)] space-y-3">
                {transitionError && (
                  <p
                    role="alert"
                    className="text-[13px] px-3 py-2 rounded-[4px] bg-[var(--color-critical-tint)] text-[var(--color-critical-ink)]"
                  >
                    {transitionError}
                  </p>
                )}

                {activeDetail.status === 'DETECTED' && (
                  <button
                    type="button"
                    disabled={transitionMutation.isPending}
                    onClick={() =>
                      transitionMutation.mutate({ id: activeDetail.id, status: 'ACKNOWLEDGED' })
                    }
                    className="w-full h-10 rounded-[4px] bg-[var(--color-accent-ink)] text-[var(--color-canvas)] text-[14px] font-semibold cursor-pointer"
                  >
                    Acknowledge incident
                  </button>
                )}

                {activeDetail.status === 'ACKNOWLEDGED' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      disabled={transitionMutation.isPending}
                      onClick={() =>
                        transitionMutation.mutate({ id: activeDetail.id, status: 'INVESTIGATING' })
                      }
                      className="w-full h-10 rounded-[4px] border border-[var(--color-line-strong)] text-[14px] font-medium cursor-pointer"
                    >
                      Start investigation
                    </button>
                  </div>
                )}

                {(activeDetail.status === 'ACKNOWLEDGED' ||
                  activeDetail.status === 'INVESTIGATING') && (
                  <div className="space-y-2 pt-2">
                    <label htmlFor="resolution-note" className="block text-[13px] font-medium">
                      Resolution note (required once recovered)
                    </label>
                    <textarea
                      id="resolution-note"
                      rows={2}
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder="Describe root cause and verification..."
                      className="w-full p-2.5 rounded-[4px] bg-[var(--color-surface)] border border-[var(--color-line-strong)] text-[14px]"
                    />
                    <button
                      type="button"
                      disabled={transitionMutation.isPending}
                      onClick={() =>
                        transitionMutation.mutate({
                          id: activeDetail.id,
                          status: 'RESOLVED',
                          note: resolutionNote,
                        })
                      }
                      className="w-full h-10 rounded-[4px] bg-[var(--color-accent-ink)] text-[var(--color-canvas)] text-[14px] font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      Resolve incident
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Timeline */}
            <div className="pt-4 border-t border-[var(--color-line)]">
              <h3 className="text-[14px] font-semibold mb-3">Action history</h3>
              <ol className="space-y-3 border-l border-[var(--color-line-strong)] pl-4 text-[13px]">
                {activeDetail.timeline.map((entry, idx) => (
                  <li key={`${entry.timestamp}-${idx}`}>
                    <div className="font-medium">{entry.action}</div>
                    <div className="text-[var(--color-text-secondary)] font-mono-tabular text-[12px]">
                      {new Date(entry.timestamp).toLocaleString()} · {entry.actorEmail}
                    </div>
                    {entry.note && (
                      <p className="mt-1 text-[var(--color-text-secondary)]">{entry.note}</p>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
