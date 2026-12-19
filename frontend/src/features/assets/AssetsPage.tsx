import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, X } from 'lucide-react';
import {
  FACILITY_SLOTS,
  getFloorLevelFromY,
  type AssetDTO,
  type AssetType,
  type AssetZone,
} from '@twinops/shared';
import { StatusTag } from '../../components/ui/StatusTag.js';
import { ApiClientError, api } from '../../services/api.js';

export function AssetsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [zone, setZone] = useState<AssetZone | ''>('');
  const [type, setType] = useState<AssetType | ''>('');
  const [showAdd, setShowAdd] = useState(false);

  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<AssetType>('SERVER');
  const [newSlot, setNewSlot] = useState('A-RACK-11');
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['assets', { search, zone, type }],
    queryFn: () =>
      api.assets.list({
        limit: 100,
        search: search || undefined,
        zone: zone || undefined,
        type: type || undefined,
      }),
  });

  const assets = data?.data ?? [];
  const occupiedSlots = new Set(assets.map((a) => a.slot));
  const availableSlots = FACILITY_SLOTS.filter(
    (s) => s.allowedType === newType && !occupiedSlots.has(s.slot),
  );

  const createMutation = useMutation({
    mutationFn: api.assets.create,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setShowAdd(false);
      setNewCode('');
      setNewName('');
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err instanceof ApiClientError ? err.message : 'Failed to create asset');
    },
  });

  const archiveMutation = useMutation({
    mutationFn: api.assets.archive,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['assets'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setActionError(null);
    },
    onError: (err) => {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to archive asset');
    },
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const slotDef = FACILITY_SLOTS.find((s) => s.slot === newSlot);
    if (!slotDef) {
      setFormError('Select an available placement slot');
      return;
    }
    createMutation.mutate({
      code: newCode.trim().toUpperCase(),
      name: newName.trim(),
      type: newType,
      zone: slotDef.zone,
      slot: slotDef.slot,
      dependencyIds: [],
    });
  };

  const handleArchive = (asset: AssetDTO) => {
    if (!window.confirm(`Archive ${asset.code} (${asset.name})? History will be preserved.`)) {
      return;
    }
    archiveMutation.mutate(asset.id);
  };

  return (
    <div className="px-6 md:px-12 py-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search assets"
              placeholder="Search code or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 pl-9 pr-3 rounded-[4px] bg-[var(--color-paper)] border border-[var(--color-line-strong)] text-[14px] w-full sm:w-56"
            />
          </div>

          <select
            aria-label="Filter by zone"
            value={zone}
            onChange={(e) => setZone(e.target.value as AssetZone | '')}
            className="h-10 px-3 rounded-[4px] bg-[var(--color-paper)] border border-[var(--color-line-strong)] text-[14px]"
          >
            <option value="">All zones</option>
            <option value="A">Zone A (Compute)</option>
            <option value="B">Zone B (Cooling)</option>
            <option value="C">Zone C (Power)</option>
            <option value="D">Zone D (Network)</option>
          </select>

          <select
            aria-label="Filter by type"
            value={type}
            onChange={(e) => setType(e.target.value as AssetType | '')}
            className="h-10 px-3 rounded-[4px] bg-[var(--color-paper)] border border-[var(--color-line-strong)] text-[14px]"
          >
            <option value="">All types</option>
            <option value="SERVER">SERVER</option>
            <option value="COOLING">COOLING</option>
            <option value="UPS">UPS</option>
            <option value="NETWORK">NETWORK</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-[4px] bg-[var(--color-accent-ink)] hover:bg-[var(--color-accent-hover)] text-[var(--color-canvas)] text-[14px] font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add asset</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="px-4 py-2.5 rounded-[4px] bg-[var(--color-critical-tint)] text-[var(--color-critical-ink)] text-[14px]"
        >
          {actionError}
        </div>
      )}

      {isLoading ? (
        <p className="text-[14px] text-[var(--color-text-secondary)]">Loading inventory...</p>
      ) : isError ? (
        <div className="space-y-2">
          <p className="text-[14px] text-[var(--color-critical-ink)]">Failed to load assets.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-3 py-1.5 rounded-[4px] border border-[var(--color-line-strong)] text-[14px]"
          >
            Retry
          </button>
        </div>
      ) : assets.length === 0 ? (
        <p className="py-8 border-t border-[var(--color-line)] text-[14px] text-[var(--color-text-secondary)]">
          No equipment matches the current filters.
        </p>
      ) : (
        <div className="overflow-x-auto border border-[var(--color-line)] bg-[var(--color-paper)]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-[13px] text-[var(--color-text)] bg-[var(--color-sand)]/55">
                <th className="py-3 px-4 font-semibold">Code</th>
                <th className="py-3 px-4 font-semibold">Name</th>
                <th className="py-3 px-4 font-semibold">Type</th>
                <th className="py-3 px-4 font-semibold">Zone / Slot</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Health</th>
                <th className="py-3 px-4 font-semibold">Last update</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)] text-[14px]">
              {assets.map((asset) => (
                <tr key={asset.id} className="hover:bg-[var(--color-canvas)]/60">
                  <td className="py-3.5 px-4 font-mono-tabular font-semibold">
                    <Link
                      to={`/app/assets/${asset.id}`}
                      className="text-[var(--color-text)] hover:text-[var(--color-accent-ink)] hover:underline"
                    >
                      {asset.code}
                    </Link>
                  </td>
                  <td className="py-3.5 px-4">{asset.name}</td>
                  <td className="py-3.5 px-4 font-mono-tabular text-[13px]">{asset.type}</td>
                  <td className="py-3.5 px-4 font-mono-tabular text-[13px] text-[var(--color-text-secondary)]">
                    L0{getFloorLevelFromY(asset.position.y)} · Zone {asset.zone} · {asset.slot}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusTag status={asset.status} />
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular">
                    {asset.healthScore !== null ? (
                      <div className="flex items-center gap-2">
                        <span className="w-9">{asset.healthScore}%</span>
                        <div className="w-14 h-1.5 bg-[var(--color-stone)] rounded-full overflow-hidden">
                          <div
                            className="h-full"
                            style={{
                              width: `${asset.healthScore}%`,
                              backgroundColor:
                                asset.healthScore >= 80
                                  ? 'var(--color-healthy-visual)'
                                  : asset.healthScore >= 50
                                    ? 'var(--color-warning-visual)'
                                    : 'var(--color-critical-visual)',
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-mono-tabular text-[13px] text-[var(--color-text-secondary)]">
                    {asset.lastSeenAt ? new Date(asset.lastSeenAt).toLocaleTimeString() : 'Never'}
                  </td>
                  <td className="py-3.5 px-4 text-right space-x-3 whitespace-nowrap">
                    <Link
                      to={`/app/assets/${asset.id}`}
                      className="text-[var(--color-accent-ink)] font-medium hover:underline"
                    >
                      Inspect
                    </Link>
                    <button
                      type="button"
                      disabled={archiveMutation.isPending}
                      onClick={() => handleArchive(asset)}
                      className="text-[var(--color-text-secondary)] hover:text-[var(--color-critical-ink)] cursor-pointer"
                    >
                      Archive
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[var(--color-charcoal)]/35">
          <div className="w-full max-w-md bg-[var(--color-paper)] border-l border-[var(--color-line)] h-full p-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--color-line)]">
              <h2 className="text-[18px] font-semibold">Add equipment</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowAdd(false)}
                className="p-1 text-[var(--color-text-secondary)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-6 space-y-4">
              <div>
                <label htmlFor="asset-code" className="block text-[14px] font-medium mb-1">
                  Asset code
                </label>
                <input
                  id="asset-code"
                  required
                  placeholder="RACK-09"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full h-10 px-3 rounded-[4px] bg-[var(--color-canvas)] border border-[var(--color-line-strong)] font-mono-tabular"
                />
              </div>

              <div>
                <label htmlFor="asset-name" className="block text-[14px] font-medium mb-1">
                  Display name
                </label>
                <input
                  id="asset-name"
                  required
                  placeholder="Compute Rack 09"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full h-10 px-3 rounded-[4px] bg-[var(--color-canvas)] border border-[var(--color-line-strong)]"
                />
              </div>

              <div>
                <label htmlFor="asset-type" className="block text-[14px] font-medium mb-1">
                  Equipment type
                </label>
                <select
                  id="asset-type"
                  value={newType}
                  onChange={(e) => {
                    const nextType = e.target.value as AssetType;
                    setNewType(nextType);
                    const firstAvail = FACILITY_SLOTS.find(
                      (s) => s.allowedType === nextType && !occupiedSlots.has(s.slot),
                    );
                    setNewSlot(firstAvail?.slot ?? '');
                  }}
                  className="w-full h-10 px-3 rounded-[4px] bg-[var(--color-canvas)] border border-[var(--color-line-strong)]"
                >
                  <option value="SERVER">SERVER</option>
                  <option value="COOLING">COOLING</option>
                  <option value="UPS">UPS</option>
                  <option value="NETWORK">NETWORK</option>
                </select>
              </div>

              <div>
                <label htmlFor="asset-slot" className="block text-[14px] font-medium mb-1">
                  Placement slot
                </label>
                <select
                  id="asset-slot"
                  required
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  className="w-full h-10 px-3 rounded-[4px] bg-[var(--color-canvas)] border border-[var(--color-line-strong)] font-mono-tabular"
                >
                  {availableSlots.length === 0 ? (
                    <option value="">No available slots for {newType}</option>
                  ) : (
                    availableSlots.map((s) => (
                      <option key={s.slot} value={s.slot}>
                        {s.slot} (Zone {s.zone})
                      </option>
                    ))
                  )}
                </select>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-[13px] px-3 py-2 rounded-[4px] bg-[var(--color-critical-tint)] text-[var(--color-critical-ink)]"
                >
                  {formError}
                </p>
              )}

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="h-10 px-4 rounded-[4px] border border-[var(--color-line-strong)] text-[14px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || availableSlots.length === 0}
                  className="h-10 px-4 rounded-[4px] bg-[var(--color-accent-ink)] text-[var(--color-canvas)] text-[14px] font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {createMutation.isPending ? 'Saving...' : 'Create asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
