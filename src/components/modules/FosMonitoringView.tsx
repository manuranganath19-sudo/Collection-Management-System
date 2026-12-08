import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Camera, MapPin, Plus, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatINR } from '../../utils/exportUtils';
import { KpiCard, StatusText } from '../ui/KpiCard';

export function FosMonitoringView() {
  const { scopedOfficers, scopedAccounts, scopedVisits, scopedBranches, addVisit, canPerform } = useApp();
  const [subTab, setSubTab] = useState<'field' | 'account' | 'rankings' | 'activities'>('field');
  const [logModalOpen, setLogModalOpen] = useState(false);

  const [officerId, setOfficerId] = useState(scopedOfficers[0]?.id || '');
  const [accountNumber, setAccountNumber] = useState(scopedAccounts[0]?.accountNumber || '');
  const [visitStatus, setVisitStatus] = useState<'Visited' | 'Not Visited' | 'Rescheduled'>('Visited');
  const [roadDistanceKm, setRoadDistanceKm] = useState(8.6);
  const [remarks, setRemarks] = useState('Customer met at shop; EMI payment confirmed');

  const officerMetrics = useMemo(() => {
    return scopedOfficers.map((off) => {
      const accs = scopedAccounts.filter((a) => a.officerId === off.id);
      const completed = accs.filter((a) => a.visitStatus === 'Visited').length;
      const pending = accs.filter((a) => a.visitStatus === 'Not Visited').length;
      const rescheduled = accs.filter((a) => a.visitStatus === 'Rescheduled').length;
      const demand = accs.reduce((s, a) => s + a.demandAmount, 0);
      const collected = accs.reduce((s, a) => s + a.collectedAmount, 0);
      const eff = demand > 0 ? Number(((collected / demand) * 100).toFixed(1)) : 0;
      const productivity = accs.length > 0 ? Math.round((completed / accs.length) * 100) : 0;
      return {
        ...off,
        assignedCount: accs.length,
        completed,
        pending,
        rescheduled,
        collected,
        eff,
        productivity,
      };
    });
  }, [scopedOfficers, scopedAccounts]);

  const dpdBuckets = useMemo(() => {
    const b = [
      { bucket: '0 DPD', count: 0, pos: 0 },
      { bucket: '1-30 DPD', count: 0, pos: 0 },
      { bucket: '31-60 DPD', count: 0, pos: 0 },
      { bucket: '61-90 DPD', count: 0, pos: 0 },
      { bucket: '90+ DPD', count: 0, pos: 0 },
    ];
    for (const a of scopedAccounts) {
      const idx = a.dpd === 0 ? 0 : a.dpd <= 30 ? 1 : a.dpd <= 60 ? 2 : a.dpd <= 90 ? 3 : 4;
      b[idx].count++;
      b[idx].pos += Math.round(a.outstandingBalance / 100000);
    }
    return b;
  }, [scopedAccounts]);

  const todaySummary = useMemo(() => {
    const planned = scopedAccounts.length;
    const completed = scopedAccounts.filter((a) => a.visitStatus === 'Visited').length;
    const pending = scopedAccounts.filter((a) => a.visitStatus === 'Not Visited').length;
    const missed = scopedAccounts.filter((a) => a.visitStatus === 'Rescheduled').length;
    return { planned, completed, pending, missed };
  }, [scopedAccounts]);

  const handleCreateVisit = (e: React.FormEvent) => {
    e.preventDefault();
    const off = scopedOfficers.find((o) => o.id === officerId) || scopedOfficers[0];
    const acc = scopedAccounts.find((a) => a.accountNumber === accountNumber) || scopedAccounts[0];
    if (!off || !acc) return;
    const branch = scopedBranches.find((b) => b.id === acc.branchId);
    const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    addVisit({
      officerId: off.id,
      officerName: off.name,
      branchId: acc.branchId,
      customerId: acc.customerId,
      customerName: acc.customerName,
      accountNumber: acc.accountNumber,
      activityType: 'Collection Visit',
      checkInTime: now,
      checkOutTime: now,
      startLocation: branch?.name || 'Branch Office',
      endLocation: `${acc.customerName} (${acc.mapZone})`,
      startLat: off.currentLat,
      startLng: off.currentLng,
      endLat: acc.lat,
      endLng: acc.lng,
      roadDistanceKm,
      travelTimeMin: Math.round(roadDistanceKm * 2.8),
      distanceSource: 'Google Routes API (Two-Wheeler)',
      visitStatus,
      remarks,
      photoLabel: `GPS_CHK_${acc.customerId}.jpg`,
      collectedAmount: 0,
      date: '2026-12-04',
      source: 'Web',
    });
    setLogModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            FOS Monitoring &amp; Field Activity Tracking
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Field collection performance, account delinquency analysis, officer rankings, and GPS check-in / check-out activity logs
          </p>
        </div>
        {canPerform('fos_monitoring', 'create') && (
          <button
            type="button"
            onClick={() => setLogModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6]"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Field GPS Visit
          </button>
        )}
      </div>

      {/* Today's Accounts Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Planned Visits (Today)" value={todaySummary.planned} subtext="Across active FOS routes" />
        <KpiCard label="Completed Visits" value={todaySummary.completed} tone="success" subtext="GPS check-in verified" />
        <KpiCard label="Pending Visits" value={todaySummary.pending} tone="warning" subtext="In afternoon queue" />
        <KpiCard label="Rescheduled / Missed" value={todaySummary.missed} tone="danger" subtext="Requires manager follow-up" />
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit text-xs">
        {[
          { id: 'field', label: 'Field Collection Performance' },
          { id: 'account', label: 'Account & DPD Performance' },
          { id: 'rankings', label: 'User Performance Rankings' },
          { id: 'activities', label: `GPS Activity Tracking (${scopedVisits.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-3.5 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
              subTab === t.id
                ? 'bg-white dark:bg-slate-900 text-[#0052CC] dark:text-blue-400 shadow-xs font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'field' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 font-semibold">Field Officer</th>
                  <th className="py-2.5 px-4 font-semibold">Branch / Zone</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Assigned</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Completed</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Pending</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Collection Eff.</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Road Dist.</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Productivity %</th>
                  <th className="py-2.5 px-4 font-semibold">Last Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {officerMetrics.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{o.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{o.employeeId} · {o.role}</div>
                    </td>
                    <td className="py-2.5 px-4">{o.branchId} · {o.mapZone}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{o.assignedCount}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#36B37E]">{o.completed}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#D97706]">{o.pending}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold">{o.eff}%</td>
                    <td className="py-2.5 px-4 text-right font-mono">{o.todayDistanceKm} km</td>
                    <td className="py-2.5 px-4 text-right">
                      <StatusText
                        label={`${o.productivity}%`}
                        tone={o.productivity >= 55 ? 'success' : o.productivity >= 35 ? 'warning' : 'danger'}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-[11px] font-mono text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#0052CC]" />
                        {o.currentLat.toFixed(3)}, {o.currentLng.toFixed(3)} · {o.lastUpdated}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h3 className="text-sm font-semibold mb-1">DPD Bucket Analysis (Account Count)</h3>
            <p className="text-xs text-slate-500 mb-4">Delinquency distribution across active portfolio</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dpdBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Accounts" fill="#0052CC" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <h3 className="text-sm font-semibold mb-1">Portfolio Exposure by DPD Bucket (₹ Lakhs)</h3>
            <p className="text-xs text-slate-500 mb-4">Principal outstanding at risk across aging tiers</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dpdBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="pos" name="POS (₹ Lakhs)" fill="#DE350B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {subTab === 'rankings' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { title: 'Collection Ranking', list: [...officerMetrics].sort((a, b) => b.collected - a.collected), metric: (o: typeof officerMetrics[0]) => formatINR(o.collected, true) },
            { title: 'Visit Completion Ranking', list: [...officerMetrics].sort((a, b) => b.completed - a.completed), metric: (o: typeof officerMetrics[0]) => `${o.completed} visits` },
            { title: 'Route Efficiency Ranking', list: [...officerMetrics].sort((a, b) => b.routeEfficiencyPct - a.routeEfficiencyPct), metric: (o: typeof officerMetrics[0]) => `${o.routeEfficiencyPct}%` },
            { title: 'Overall Productivity', list: [...officerMetrics].sort((a, b) => b.productivity - a.productivity), metric: (o: typeof officerMetrics[0]) => `${o.productivity}%` },
          ].map((board) => (
            <div key={board.title} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                {board.title}
              </h3>
              <div className="space-y-2.5 text-xs">
                {board.list.slice(0, 6).map((o, idx) => (
                  <div key={o.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-slate-400 mr-1.5">#{idx + 1}</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{o.name}</span>
                    </div>
                    <span className="font-mono font-semibold text-[#0052CC] dark:text-blue-400 shrink-0">
                      {board.metric(o)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'activities' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 font-semibold">Visit ID</th>
                  <th className="py-2.5 px-4 font-semibold">Officer</th>
                  <th className="py-2.5 px-4 font-semibold">Customer &amp; Account</th>
                  <th className="py-2.5 px-4 font-semibold">GPS Check-In / Out</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Road Distance</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold">Photo &amp; Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scopedVisits.slice(0, 30).map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono">
                      <div>{v.id}</div>
                      {v.source === 'Mobile App' && (
                        <div className="text-[10px] text-[#0052CC] font-semibold">Mobile Sync</div>
                      )}
                    </td>
                    <td className="py-2.5 px-4 font-medium">{v.officerName}</td>
                    <td className="py-2.5 px-4">
                      <div>{v.customerName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{v.accountNumber}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">
                      <div>{v.checkInTime} → {v.checkOutTime}</div>
                      <div className="text-slate-400">{v.endLat.toFixed(4)}, {v.endLng.toFixed(4)}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono">{v.roadDistanceKm} km</td>
                    <td className="py-2.5 px-4">
                      <StatusText
                        label={v.visitStatus}
                        tone={v.visitStatus === 'Visited' ? 'success' : v.visitStatus === 'Rescheduled' ? 'warning' : 'danger'}
                      />
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="inline-flex items-center gap-1 text-[11px] text-[#0052CC] font-mono">
                        <Camera className="w-3 h-3" /> {v.photoLabel}
                      </div>
                      <div className="text-[11px] text-slate-500 max-w-xs truncate">{v.remarks}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Log Field Visit Modal */}
      {logModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleCreateVisit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Log GPS Field Visit Activity</h3>
              <button type="button" onClick={() => setLogModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Field Officer</label>
              <select value={officerId} onChange={(e) => setOfficerId(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                {scopedOfficers.map((o) => (
                  <option key={o.id} value={o.id}>{o.name} ({o.role})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Customer Account</label>
              <select value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                {scopedAccounts.slice(0, 40).map((a) => (
                  <option key={a.accountNumber} value={a.accountNumber}>
                    {a.customerName} ({a.accountNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Visit Status</label>
                <select value={visitStatus} onChange={(e) => setVisitStatus(e.target.value as typeof visitStatus)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="Visited">Visited</option>
                  <option value="Rescheduled">Rescheduled</option>
                  <option value="Not Visited">Not Visited</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Google Road Dist. (KM)</label>
                <input type="number" step="0.1" value={roadDistanceKm} onChange={(e) => setRoadDistanceKm(Number(e.target.value))} className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Visit Remarks</label>
              <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setLogModalOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold rounded-lg bg-[#0052CC] text-white">Save Activity</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
