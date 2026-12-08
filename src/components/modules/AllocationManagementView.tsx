import React, { useMemo, useState } from 'react';
import { GripVertical, Sparkles, UserMinus, Users } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatINR } from '../../utils/exportUtils';
import { StatusText } from '../ui/KpiCard';

export function AllocationManagementView() {
  const { scopedAccounts, scopedOfficers, reassignAccount, deallocateAccount, canPerform, pushToast } = useApp();
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [draggedAccNo, setDraggedAccNo] = useState<string | null>(null);
  const [dropHoverOfficerId, setDropHoverOfficerId] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const canReassign = canPerform('allocation_management', 'reassign');

  // Show manageable slice of high-priority / delinquent + unassigned accounts for smooth drag-and-drop
  const workbenchAccounts = useMemo(() => {
    return scopedAccounts
      .filter((a) => (zoneFilter === 'ALL' ? true : a.mapZone === zoneFilter))
      .sort((a, b) => (a.officerId === 'UNASSIGNED' ? -1 : b.dpd - a.dpd))
      .slice(0, 36);
  }, [scopedAccounts, zoneFilter]);

  const officerStats = useMemo(() => {
    return scopedOfficers.map((o) => {
      const assigned = scopedAccounts.filter((a) => a.officerId === o.id);
      const loadPct = Math.round((assigned.length / Math.max(1, o.capacity)) * 100);
      return {
        ...o,
        assignedCount: assigned.length,
        loadPct,
        outstanding: assigned.reduce((s, a) => s + a.outstandingBalance, 0),
      };
    });
  }, [scopedOfficers, scopedAccounts]);

  // Smart Allocation Automation Engine: analyzes capacity, route direction (mapZone), and workload
  const automationSuggestions = useMemo(() => {
    const suggestions: {
      accountNumber: string;
      customerName: string;
      mapZone: string;
      fromOfficer: string;
      toOfficerId: string;
      toOfficerName: string;
      reason: string;
    }[] = [];

    for (const acc of scopedAccounts) {
      if (suggestions.length >= 10) break;
      const sameBranchOfficers = officerStats.filter((o) => o.branchId === acc.branchId && o.active);
      if (sameBranchOfficers.length < 2) continue;

      const currentOff = sameBranchOfficers.find((o) => o.id === acc.officerId);
      const bestMatch = [...sameBranchOfficers]
        .filter((o) => o.id !== acc.officerId)
        .sort((a, b) => {
          const aZoneScore = a.mapZone === acc.mapZone ? -35 : 0;
          const bZoneScore = b.mapZone === acc.mapZone ? -35 : 0;
          return a.loadPct + aZoneScore - (b.loadPct + bZoneScore);
        })[0];

      if (!bestMatch) continue;
      if (!currentOff || acc.officerId === 'UNASSIGNED') {
        suggestions.push({
          accountNumber: acc.accountNumber,
          customerName: acc.customerName,
          mapZone: acc.mapZone,
          fromOfficer: 'Unassigned Pool',
          toOfficerId: bestMatch.id,
          toOfficerName: bestMatch.name,
          reason: `Unassigned account matched to ${bestMatch.mapZone} officer at ${bestMatch.loadPct}% capacity`,
        });
      } else if (bestMatch.mapZone === acc.mapZone && currentOff.mapZone !== acc.mapZone && bestMatch.loadPct <= 95) {
        suggestions.push({
          accountNumber: acc.accountNumber,
          customerName: acc.customerName,
          mapZone: acc.mapZone,
          fromOfficer: currentOff.name,
          toOfficerId: bestMatch.id,
          toOfficerName: bestMatch.name,
          reason: `Route direction alignment (${acc.mapZone}) + ${bestMatch.loadPct}% workload headroom`,
        });
      }
    }
    return suggestions;
  }, [scopedAccounts, officerStats]);

  const handleDropOnOfficer = (officerId: string) => {
    setDropHoverOfficerId(null);
    if (!draggedAccNo) return;
    if (!canReassign) {
      pushToast('Reassignment requires BM / CM, State Head, Zonal Head, or HO permission', 'warning');
      setDraggedAccNo(null);
      return;
    }
    reassignAccount(draggedAccNo, officerId);
    setDraggedAccNo(null);
  };

  const applyAllSuggestions = () => {
    if (!canReassign) {
      pushToast('Applying allocations requires manager or HO permission', 'warning');
      return;
    }
    automationSuggestions.forEach((s) => reassignAccount(s.accountNumber, s.toOfficerId, true));
    pushToast(`Customer Successfully Reassigned — applied ${automationSuggestions.length} optimized allocations`);
    setShowSuggestions(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Allocation Management Workbench
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Drag any Customer Card onto a Field Officer Bucket to reassign, or run Smart Allocation Automation to balance capacity and R1–R8 route zones.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="ALL">All Map Zones (R1–R8)</option>
            {['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'].map((z) => (
              <option key={z} value={z}>
                Zone {z}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowSuggestions((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Smart Allocation Engine ({automationSuggestions.length})
          </button>
        </div>
      </div>

      {/* Allocation Automation Recommendations */}
      {showSuggestions && (
        <div className="bg-white dark:bg-slate-900 border border-[#0052CC]/40 rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Automated Allocation Recommendations
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Computed from officer capacity, R1–R8 route direction alignment, and current DPD workload
              </p>
            </div>
            {automationSuggestions.length > 0 && (
              <button
                type="button"
                onClick={applyAllSuggestions}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#36B37E] text-white hover:bg-[#2a9d6d]"
              >
                Apply All {automationSuggestions.length} Recommendations
              </button>
            )}
          </div>
          {automationSuggestions.length === 0 ? (
            <p className="text-xs text-slate-500">All visible branch portfolios are balanced across capacity and route zones.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {automationSuggestions.map((s) => (
                <div
                  key={s.accountNumber}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {s.customerName} <span className="font-mono text-slate-400">({s.accountNumber})</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {s.fromOfficer} → <strong className="text-[#0052CC] dark:text-blue-400">{s.toOfficerName}</strong>
                    </div>
                    <div className="text-[11px] text-slate-400">{s.reason}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => reassignAccount(s.accountNumber, s.toOfficerId)}
                    className="px-2.5 py-1.5 text-[11px] font-semibold rounded bg-[#0052CC] text-white hover:bg-[#0747A6] shrink-0"
                  >
                    Apply
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Drag & Drop Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Customer Cards Column */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col max-h-[680px]">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold">Priority Customer Cards ({workbenchAccounts.length})</h3>
            <span className="text-[11px] text-slate-400">Drag onto an officer bucket →</span>
          </div>
          <div className="overflow-y-auto space-y-2.5 pr-1">
            {workbenchAccounts.map((acc) => (
              <div
                key={acc.accountNumber}
                draggable={canReassign}
                onDragStart={() => setDraggedAccNo(acc.accountNumber)}
                onDragEnd={() => {
                  setDraggedAccNo(null);
                  setDropHoverOfficerId(null);
                }}
                className={`p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 transition-all ${
                  canReassign ? 'cursor-grab active:cursor-grabbing hover:border-[#0052CC]/60' : ''
                } ${draggedAccNo === acc.accountNumber ? 'opacity-50 ring-2 ring-[#0052CC]' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <GripVertical className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {acc.customerName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {acc.accountNumber} · {acc.lob} · Zone {acc.mapZone}
                      </div>
                    </div>
                  </div>
                  <StatusText
                    label={`${acc.dpd} DPD`}
                    tone={acc.dpd === 0 ? 'success' : acc.dpd <= 30 ? 'warning' : 'danger'}
                  />
                </div>
                <div className="mt-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">
                    Assigned: <strong className="text-slate-700 dark:text-slate-200">{acc.officerName}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">{formatINR(acc.outstandingBalance, true)}</span>
                    {acc.officerId !== 'UNASSIGNED' && canReassign && (
                      <button
                        type="button"
                        onClick={() => deallocateAccount(acc.accountNumber)}
                        title="De-allocate to pool"
                        className="text-slate-400 hover:text-[#DE350B]"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Field Officer Drop Buckets */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col max-h-[680px]">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold">Field Officer Buckets ({officerStats.length})</h3>
            <span className="text-[11px] text-slate-400">Drop customer card to reassign instantaneously</span>
          </div>
          <div className="overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 pr-1">
            {officerStats.map((off) => {
              const isHover = dropHoverOfficerId === off.id;
              return (
                <div
                  key={off.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropHoverOfficerId(off.id);
                  }}
                  onDragLeave={() => setDropHoverOfficerId(null)}
                  onDrop={() => handleDropOnOfficer(off.id)}
                  className={`p-4 rounded-lg border-2 transition-colors ${
                    isHover
                      ? 'border-[#0052CC] bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{off.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {off.role} · {off.branchId} · Primary {off.mapZone}
                      </div>
                    </div>
                    <StatusText
                      label={`${off.loadPct}% load`}
                      tone={off.loadPct > 100 ? 'danger' : off.loadPct > 80 ? 'warning' : 'success'}
                    />
                  </div>

                  {/* Capacity progress bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3" /> {off.assignedCount} / {off.capacity} accounts
                      </span>
                      <span className="font-mono">{formatINR(off.outstanding, true)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          off.loadPct > 100
                            ? 'bg-[#DE350B]'
                            : off.loadPct > 80
                            ? 'bg-[#FFAB00]'
                            : 'bg-[#36B37E]'
                        }`}
                        style={{ width: `${Math.min(100, off.loadPct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Quick keyboard-accessible assign button when dragging */}
                  {draggedAccNo && (
                    <button
                      type="button"
                      onClick={() => handleDropOnOfficer(off.id)}
                      className="mt-3 w-full py-1.5 text-[11px] font-semibold rounded bg-[#0052CC] text-white"
                    >
                      Drop {draggedAccNo} Here
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
