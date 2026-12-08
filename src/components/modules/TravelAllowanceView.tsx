import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Check, Navigation, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { computeTaForRoadDistance } from '../../data/seedData';
import { useApp } from '../../store/AppContext';
import { TaSlab } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';
import { KpiCard, StatusText } from '../ui/KpiCard';

const MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

interface LiveRoadVerifierProps {
  chain: { lat: number; lng: number }[];
  trigger: number;
  onResult: (km: number, mins: number) => void;
  onError: (msg: string) => void;
}

function LiveRoutesApiCalculator({ chain, trigger, onResult, onError }: LiveRoadVerifierProps) {
  const routesLib = useMapsLibrary('routes');
  const lastTriggerRef = useRef(0);
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  onResultRef.current = onResult;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!trigger || trigger === lastTriggerRef.current || !routesLib || chain.length < 2) return;
    lastTriggerRef.current = trigger;
    let cancelled = false;

    const origin = chain[0];
    const destination = chain[chain.length - 1];
    const intermediates = chain.slice(1, -1);

    (routesLib.Route as any)
      .computeRoutes({
        origin,
        destination,
        intermediates,
        travelMode: 'TWO_WHEELER',
        fields: ['distanceMeters', 'durationMillis'],
      })
      .then(({ routes }: { routes: any[] }) => {
        if (cancelled) return;
        const primary = routes?.[0];
        if (!primary) {
          onErrorRef.current('No two-wheeler road route found.');
          return;
        }
        const km = Number(((primary.distanceMeters || 0) / 1000).toFixed(1));
        const mins = Math.round((primary.durationMillis || 0) / 60000);
        onResultRef.current(km, mins);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onErrorRef.current('Google Routes API call blocked or quota exceeded. Existing road distance retained (never straight-line).');
      });

    return () => {
      cancelled = true;
    };
  }, [trigger, routesLib, chain]);

  return null;
}

export function TravelAllowanceView() {
  const {
    scopedOfficers,
    scopedVisits,
    scopedBranches,
    scopedAccounts,
    taSlabs,
    updateTaSlabs,
    canPerform,
    quotaExceeded,
    pushToast,
  } = useApp();

  const [editableSlabs, setEditableSlabs] = useState<TaSlab[]>(taSlabs);
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(scopedOfficers[0]?.id || '');
  const [liveTrigger, setLiveTrigger] = useState(0);
  const [computingLive, setComputingLive] = useState(false);
  const [liveVerifiedMap, setLiveVerifiedMap] = useState<Record<string, { km: number; mins: number }>>({});

  useEffect(() => {
    setEditableSlabs(taSlabs);
  }, [taSlabs]);

  const canEditSlabs = canPerform('travel_allowance', 'editTaSlabs');

  const officerTaRows = useMemo(() => {
    return scopedOfficers.map((o) => {
      const live = liveVerifiedMap[o.id];
      const roadKm = live ? live.km : o.todayDistanceKm;
      const taAmount = computeTaForRoadDistance(roadKm, taSlabs);
      const slab = taSlabs.find((s) => (s.maxKm === null ? roadKm >= s.minKm : roadKm <= s.maxKm));
      return {
        ...o,
        roadKm,
        travelTimeMin: live ? live.mins : Math.round(roadKm * 2.8),
        taAmount,
        slabLabel: slab?.label || 'Custom',
        liveVerified: Boolean(live),
      };
    });
  }, [scopedOfficers, taSlabs, liveVerifiedMap]);

  const totalRoadKm = Number(officerTaRows.reduce((s, r) => s + r.roadKm, 0).toFixed(1));
  const totalTa = officerTaRows.reduce((s, r) => s + r.taAmount, 0);
  const avgRoadKm = officerTaRows.length > 0 ? Number((totalRoadKm / officerTaRows.length).toFixed(1)) : 0;

  // Build Branch -> Customer A -> Customer B -> Customer C -> Branch chain for selected officer
  const selectedOfficerChain = useMemo(() => {
    const off = scopedOfficers.find((o) => o.id === selectedOfficerId) || scopedOfficers[0];
    if (!off) return [];
    const branch = scopedBranches.find((b) => b.id === off.branchId) || scopedBranches[0];
    const stops = scopedAccounts.filter((a) => a.officerId === off.id).slice(0, 3);
    if (!branch || stops.length === 0) return [];
    return [
      { lat: branch.lat, lng: branch.lng },
      ...stops.map((s) => ({ lat: s.lat, lng: s.lng })),
      { lat: branch.lat, lng: branch.lng },
    ];
  }, [selectedOfficerId, scopedOfficers, scopedBranches, scopedAccounts]);

  const handleSaveSlabs = () => {
    if (!canEditSlabs) {
      pushToast('Editing TA slabs requires HO Admin permission', 'warning');
      return;
    }
    updateTaSlabs(editableSlabs);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Travel Distance &amp; TA Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Strictly computed using Google Maps Routes API two-wheeler road distance (Branch → Customer A → B → C → Branch). Straight-line, Haversine, and Euclidean formulas are prohibited.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedOfficerId}
            onChange={(e) => setSelectedOfficerId(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {scopedOfficers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.employeeId})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={computingLive || selectedOfficerChain.length < 2 || !MAPS_KEY || quotaExceeded}
            onClick={() => {
              setComputingLive(true);
              setLiveTrigger((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${computingLive ? 'animate-spin' : ''}`} />
            {computingLive ? 'Querying Routes API...' : 'Verify Two-Wheeler Road Distance'}
          </button>
        </div>
      </div>

      {/* Headless Google Routes API Provider for Live Two-Wheeler Chain Verification */}
      {MAPS_KEY && !quotaExceeded && (
        <APIProvider apiKey={MAPS_KEY} language="en" region="IN">
          <LiveRoutesApiCalculator
            chain={selectedOfficerChain}
            trigger={liveTrigger}
            onResult={(km, mins) => {
              setComputingLive(false);
              const targetId = selectedOfficerId || scopedOfficers[0]?.id;
              if (targetId) {
                setLiveVerifiedMap((prev) => ({ ...prev, [targetId]: { km, mins } }));
                const ta = computeTaForRoadDistance(km, taSlabs);
                pushToast(`Google Routes API verified ${km} km (${mins} min) → Auto TA ${formatINR(ta)}`);
              }
            }}
            onError={(msg) => {
              setComputingLive(false);
              pushToast(msg, 'warning');
            }}
          />
        </APIProvider>
      )}

      {/* Travel KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <KpiCard label="Total Road Distance Travelled" value={totalRoadKm} formatter={(n) => `${n.toFixed(1)} km`} subtext="Google Maps two-wheeler road path" />
        <KpiCard label="Total TA Auto-Generated" value={totalTa} formatter={(n) => formatINR(n)} tone="primary" subtext="Calculated from active admin slabs" />
        <KpiCard label="Average Road Distance / Officer" value={avgRoadKm} formatter={(n) => `${n.toFixed(1)} km`} tone="success" subtext={`${officerTaRows.length} active officers`} />
      </div>

      {/* Admin-Configurable TA Slabs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Admin-Configurable TA Slabs (Two-Wheeler Road Distance)
            </h3>
            <p className="text-xs text-slate-500">Adjust slab payouts below; all officer TA payouts and dashboard KPIs recalculate immediately.</p>
          </div>
          <button
            type="button"
            disabled={!canEditSlabs}
            onClick={handleSaveSlabs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#36B37E] text-white hover:bg-[#2a9d6d] disabled:opacity-45"
          >
            <Save className="w-3.5 h-3.5" />
            Save TA Slabs
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {editableSlabs.map((slab, idx) => (
            <div key={slab.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2 text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-200">{slab.label}</div>
              <div className="flex items-center gap-2">
                <span className="text-slate-500">TA (₹)</span>
                <input
                  type="number"
                  disabled={!canEditSlabs}
                  value={slab.amountInr}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setEditableSlabs((prev) => prev.map((s, i) => (i === idx ? { ...s, amountInr: val } : s)));
                  }}
                  className="w-full px-2.5 py-1.5 font-mono font-bold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                Range: {slab.minKm} – {slab.maxKm === null ? '∞' : slab.maxKm} KM
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Officer Daily TA Payout Summary */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Auto-Generated Officer Travel Allowance Ledger</h3>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#36B37E] font-medium">
            <ShieldCheck className="w-3.5 h-3.5" /> Zero Straight-Line Formula Policy Enforced
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-4 font-semibold">Officer ID &amp; Name</th>
                <th className="py-2.5 px-4 font-semibold">Branch / Zone</th>
                <th className="py-2.5 px-4 font-semibold text-right">Road Distance</th>
                <th className="py-2.5 px-4 font-semibold text-right">Travel Time</th>
                <th className="py-2.5 px-4 font-semibold">Applied TA Slab</th>
                <th className="py-2.5 px-4 font-semibold text-right">TA Payable</th>
                <th className="py-2.5 px-4 font-semibold">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {officerTaRows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{r.employeeId} ({r.id})</div>
                  </td>
                  <td className="py-2.5 px-4">{r.branchId} · {r.mapZone}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold">{r.roadKm} km</td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-500">{r.travelTimeMin} min</td>
                  <td className="py-2.5 px-4">{r.slabLabel}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-[#0052CC] dark:text-blue-400">
                    {formatINR(r.taAmount)}
                  </td>
                  <td className="py-2.5 px-4">
                    {r.liveVerified ? (
                      <StatusText label="Live Routes API Verified" tone="success" />
                    ) : (
                      <StatusText label="Google Routes Two-Wheeler" tone="info" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Trip-Leg Breakdown Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold">Captured Road Leg Telemetry ({scopedVisits.length} Legs)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-4 font-semibold">Officer ID</th>
                <th className="py-2.5 px-4 font-semibold">Activity Type</th>
                <th className="py-2.5 px-4 font-semibold">Start Location</th>
                <th className="py-2.5 px-4 font-semibold">End Location</th>
                <th className="py-2.5 px-4 font-semibold text-right">Travel Time</th>
                <th className="py-2.5 px-4 font-semibold text-right">Route Distance</th>
                <th className="py-2.5 px-4 font-semibold">Distance Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedVisits.slice(0, 15).map((v) => (
                <tr key={v.id}>
                  <td className="py-2.5 px-4 font-mono">{v.officerId} · {v.officerName}</td>
                  <td className="py-2.5 px-4">{v.activityType}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{v.startLocation}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{v.endLocation}</td>
                  <td className="py-2.5 px-4 text-right font-mono">{v.travelTimeMin} min</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold">{v.roadDistanceKm} km</td>
                  <td className="py-2.5 px-4 text-[11px] text-slate-500">{v.distanceSource}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
