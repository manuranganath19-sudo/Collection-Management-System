import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronRight } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { formatINR } from '../../utils/exportUtils';
import { KpiCard, StatusText } from '../ui/KpiCard';

export function DashboardView() {
  const {
    scopedKpis,
    scopedBranches,
    scopedAccounts,
    scopedOfficers,
    scopedPayments,
    scopedVisits,
    setActiveModule,
    canViewModule,
    currentUser,
  } = useApp();

  // Interactive Drill-Down: Zone -> Center -> Customer -> Account (Section 6)
  const [drillBranchId, setDrillBranchId] = useState<string | null>(null);
  const [drillCenter, setDrillCenter] = useState<string | null>(null);
  const [drillCustomerId, setDrillCustomerId] = useState<string | null>(null);

  // Collection Trend (6-day operational series derived from scoped portfolio scale)
  const collectionTrend = useMemo(() => {
    const base = Math.max(100000, scopedKpis.collectionAmount);
    const ratios = [0.74, 0.81, 0.79, 0.88, 0.94, 1.0];
    const days = ['29 Nov', '30 Nov', '01 Dec', '02 Dec', '03 Dec', '04 Dec'];
    return days.map((day, idx) => ({
      day,
      collected: Math.round((base * ratios[idx]) / 1000),
      demand: Math.round((Math.max(base, scopedKpis.demandAmount) * (0.96 + idx * 0.01)) / 1000),
    }));
  }, [scopedKpis.collectionAmount, scopedKpis.demandAmount]);

  const visitPieData = useMemo(() => {
    const visited = scopedAccounts.filter((a) => a.visitStatus === 'Visited').length;
    const pending = scopedAccounts.filter((a) => a.visitStatus === 'Not Visited').length;
    const rescheduled = scopedAccounts.filter((a) => a.visitStatus === 'Rescheduled').length;
    return [
      { name: 'Visited', value: visited, color: '#36B37E' },
      { name: 'Not Visited', value: pending, color: '#0052CC' },
      { name: 'Rescheduled', value: rescheduled, color: '#FFAB00' },
    ];
  }, [scopedAccounts]);

  // Branch Ranking table (Section 6)
  const branchRankings = useMemo(() => {
    return scopedBranches
      .map((b) => {
        const bAccs = scopedAccounts.filter((a) => a.branchId === b.id);
        const demand = bAccs.reduce((s, a) => s + a.demandAmount, 0);
        const collected = bAccs.reduce((s, a) => s + a.collectedAmount, 0);
        const outstanding = bAccs.reduce((s, a) => s + a.outstandingBalance, 0);
        const eff = demand > 0 ? Number(((collected / demand) * 100).toFixed(1)) : 0;
        const officersCount = scopedOfficers.filter((o) => o.branchId === b.id && o.active).length;
        const todayColl = scopedPayments
          .filter((p) => p.branchId === b.id)
          .reduce((s, p) => s + p.amount, 0);
        return {
          ...b,
          accountCount: bAccs.length,
          outstanding,
          collected,
          todayColl,
          efficiency: eff,
          officersCount,
        };
      })
      .sort((a, b) => b.efficiency - a.efficiency);
  }, [scopedBranches, scopedAccounts, scopedOfficers, scopedPayments]);

  // Drill-down lists
  const drillCenters = useMemo(() => {
    if (!drillBranchId) return [];
    const accs = scopedAccounts.filter((a) => a.branchId === drillBranchId);
    const map: Record<string, { name: string; count: number; outstanding: number; collected: number }> = {};
    for (const a of accs) {
      const key = a.centerName || `${a.lob} Individual Portfolio`;
      if (!map[key]) map[key] = { name: key, count: 0, outstanding: 0, collected: 0 };
      map[key].count++;
      map[key].outstanding += a.outstandingBalance;
      map[key].collected += a.collectedAmount;
    }
    return Object.values(map).sort((a, b) => b.outstanding - a.outstanding);
  }, [drillBranchId, scopedAccounts]);

  const drillCustomers = useMemo(() => {
    if (!drillBranchId || !drillCenter) return [];
    const accs = scopedAccounts.filter(
      (a) => a.branchId === drillBranchId && (a.centerName || `${a.lob} Individual Portfolio`) === drillCenter
    );
    const map: Record<string, { customerId: string; customerName: string; loans: number; outstanding: number; maxDpd: number }> = {};
    for (const a of accs) {
      if (!map[a.customerId]) {
        map[a.customerId] = {
          customerId: a.customerId,
          customerName: a.customerName,
          loans: 0,
          outstanding: 0,
          maxDpd: 0,
        };
      }
      map[a.customerId].loans++;
      map[a.customerId].outstanding += a.outstandingBalance;
      map[a.customerId].maxDpd = Math.max(map[a.customerId].maxDpd, a.dpd);
    }
    return Object.values(map);
  }, [drillBranchId, drillCenter, scopedAccounts]);

  const drillAccounts = useMemo(() => {
    if (!drillCustomerId) return [];
    return scopedAccounts.filter((a) => a.customerId === drillCustomerId);
  }, [drillCustomerId, scopedAccounts]);

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Executive Portfolio &amp; Field Operations Overview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Scoped to {currentUser.name} ({currentUser.role}) · {scopedBranches.length} branch
            {scopedBranches.length === 1 ? '' : 'es'} · {scopedAccounts.length.toLocaleString('en-IN')} active loan accounts
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canViewModule('route_optimization') && (
            <button
              type="button"
              onClick={() => setActiveModule('route_optimization')}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] transition-colors whitespace-nowrap"
            >
              Open Map Operations Center
            </button>
          )}
          {canViewModule('bulk_upload') && (
            <button
              type="button"
              onClick={() => setActiveModule('bulk_upload')}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Bulk Upload Center
            </button>
          )}
        </div>
      </div>

      {/* Group 1: Portfolio KPIs (5) */}
      <section>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">Portfolio KPIs</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <KpiCard
            label="Total Customers"
            value={scopedKpis.totalCustomers}
            subtext={`${scopedAccounts.length} linked loans`}
            onClick={() => canViewModule('account_management') && setActiveModule('account_management')}
          />
          <KpiCard
            label="Active Customers"
            value={scopedKpis.activeCustomers}
            tone="primary"
            subtext="Performing & under recovery"
          />
          <KpiCard
            label="Delinquent Customers"
            value={scopedKpis.delinquentCustomers}
            tone="danger"
            subtext="DPD > 0 bucket"
          />
          <KpiCard
            label="Outstanding Portfolio"
            value={scopedKpis.outstandingPortfolio}
            formatter={(n) => formatINR(n, true)}
            subtext="MFI + IL + DCL POS"
          />
          <KpiCard
            label="Collection Efficiency %"
            value={scopedKpis.collectionEfficiencyPct}
            formatter={(n) => `${n.toFixed(1)}%`}
            tone={scopedKpis.collectionEfficiencyPct >= 65 ? 'success' : 'warning'}
            subtext="Collected vs. Demand"
          />
        </div>
      </section>

      {/* Group 2: Collection KPIs (5) */}
      <section>
        <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">Collection KPIs</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <KpiCard
            label="Today's Collections"
            value={scopedKpis.todaysCollections}
            formatter={(n) => formatINR(n, true)}
            tone="success"
            subtext={`${scopedPayments.length} receipts today`}
            onClick={() => canViewModule('payment_monitoring') && setActiveModule('payment_monitoring')}
          />
          <KpiCard
            label="Demand Amount"
            value={scopedKpis.demandAmount}
            formatter={(n) => formatINR(n, true)}
            subtext="Current cycle demand"
          />
          <KpiCard
            label="Collection Amount"
            value={scopedKpis.collectionAmount}
            formatter={(n) => formatINR(n, true)}
            tone="primary"
            subtext="Cycle recovery to date"
          />
          <KpiCard
            label="Cash Collections"
            value={scopedKpis.cashCollections}
            formatter={(n) => formatINR(n, true)}
            subtext="Field cash receipts"
          />
          <KpiCard
            label="Digital Collections"
            value={scopedKpis.digitalCollections}
            formatter={(n) => formatINR(n, true)}
            tone="success"
            subtext="UPI / QR / Bank / Auto-Debit"
          />
        </div>
      </section>

      {/* Group 3 & 4: Field KPIs (5) + Travel KPIs (3) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section className="xl:col-span-8">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">Field KPIs</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <KpiCard
              label="Active Field Officers"
              value={scopedKpis.activeFieldOfficers}
              tone="primary"
              subtext={`Of ${scopedOfficers.length} assigned`}
              onClick={() => canViewModule('fos_monitoring') && setActiveModule('fos_monitoring')}
            />
            <KpiCard label="Assigned Visits" value={scopedKpis.assignedVisits} subtext="Current cycle" />
            <KpiCard label="Completed Visits" value={scopedKpis.completedVisits} tone="success" subtext="GPS verified" />
            <KpiCard label="Pending Visits" value={scopedKpis.pendingVisits} tone="warning" subtext="Remaining stops" />
            <KpiCard
              label="Route Efficiency %"
              value={scopedKpis.routeEfficiencyPct}
              formatter={(n) => `${n.toFixed(1)}%`}
              tone="success"
              subtext="Optimized road paths"
            />
          </div>
        </section>

        <section className="xl:col-span-4">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
            Travel KPIs (Road Distance Only)
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <KpiCard
              label="Total Distance"
              value={scopedKpis.totalDistanceKm}
              formatter={(n) => `${n.toFixed(1)} km`}
              subtext="Google Routes"
              onClick={() => canViewModule('travel_allowance') && setActiveModule('travel_allowance')}
            />
            <KpiCard
              label="Total TA"
              value={scopedKpis.totalTaGenerated}
              formatter={(n) => formatINR(n)}
              tone="primary"
              subtext="Auto slab TA"
            />
            <KpiCard
              label="Avg Dist / FOS"
              value={scopedKpis.avgDistancePerOfficer}
              formatter={(n) => `${n.toFixed(1)} km`}
              subtext="Per officer"
            />
          </div>
        </section>
      </div>

      {/* Charts Row: Collection Trend + Visit Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Collection vs. Demand Trend (₹ Thousands)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily recovery trajectory across active geography scope
              </p>
            </div>
            <span className="text-xs font-mono text-[#36B37E] font-semibold">
              {scopedKpis.collectionEfficiencyPct}% Eff.
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={collectionTrend}>
                <defs>
                  <linearGradient id="collFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0052CC" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0052CC" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: 'none',
                    borderRadius: 8,
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="demand" name="Demand (₹K)" stroke="#94a3b8" fill="transparent" strokeDasharray="4 4" />
                <Area type="monotone" dataKey="collected" name="Collected (₹K)" stroke="#0052CC" strokeWidth={2.5} fill="url(#collFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Visit Execution Status</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            GPS-verified completion across {scopedAccounts.length} accounts
          </p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={visitPieData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={76} paddingAngle={3}>
                  {visitPieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-auto grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
            {visitPieData.map((d) => (
              <div key={d.name}>
                <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100">{d.value}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{d.name}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 6: Branch Operations & Drill-Down (Branch -> Center -> Customer -> Account) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Branch Ranking &amp; Portfolio Drill-Down
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
              <button
                type="button"
                onClick={() => {
                  setDrillBranchId(null);
                  setDrillCenter(null);
                  setDrillCustomerId(null);
                }}
                className={`hover:text-[#0052CC] ${!drillBranchId ? 'font-semibold text-[#0052CC]' : ''}`}
              >
                Branches ({branchRankings.length})
              </button>
              {drillBranchId && (
                <>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <button
                    type="button"
                    onClick={() => {
                      setDrillCenter(null);
                      setDrillCustomerId(null);
                    }}
                    className={`hover:text-[#0052CC] ${!drillCenter ? 'font-semibold text-[#0052CC]' : ''}`}
                  >
                    {scopedBranches.find((b) => b.id === drillBranchId)?.name} Centers
                  </button>
                </>
              )}
              {drillCenter && (
                <>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <button
                    type="button"
                    onClick={() => setDrillCustomerId(null)}
                    className={`hover:text-[#0052CC] ${!drillCustomerId ? 'font-semibold text-[#0052CC]' : ''}`}
                  >
                    {drillCenter}
                  </button>
                </>
              )}
              {drillCustomerId && (
                <>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="font-semibold text-[#0052CC]">{drillCustomerId} Loans</span>
                </>
              )}
            </div>
          </div>
          <span className="text-xs text-slate-400">Click any row to drill down</span>
        </div>

        <div className="overflow-x-auto">
          {!drillBranchId ? (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 font-semibold">Rank</th>
                  <th className="py-2.5 px-4 font-semibold">Branch</th>
                  <th className="py-2.5 px-4 font-semibold">State</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Active FOS</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Accounts</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Outstanding</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Today Coll.</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Collection Eff.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {branchRankings.map((b, idx) => (
                  <tr
                    key={b.id}
                    onClick={() => setDrillBranchId(b.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-slate-500">#{idx + 1}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {b.name} <span className="text-slate-400 font-mono text-[11px]">({b.id})</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{b.state}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{b.officersCount}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{b.accountCount}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{formatINR(b.outstanding, true)}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#36B37E] font-medium">
                      {formatINR(b.todayColl, true)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <StatusText
                        label={`${b.efficiency}%`}
                        tone={b.efficiency >= 65 ? 'success' : b.efficiency >= 45 ? 'warning' : 'danger'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : !drillCenter ? (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 font-semibold">Center / Portfolio Group</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Loan Accounts</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Outstanding Balance</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Collected Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {drillCenters.map((c) => (
                  <tr
                    key={c.name}
                    onClick={() => setDrillCenter(c.name)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">{c.name}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{c.count}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{formatINR(c.outstanding)}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#36B37E]">{formatINR(c.collected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : !drillCustomerId ? (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 font-semibold">Customer ID</th>
                  <th className="py-2.5 px-4 font-semibold">Customer Name</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Loans</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Total Outstanding</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Max DPD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {drillCustomers.map((cu) => (
                  <tr
                    key={cu.customerId}
                    onClick={() => setDrillCustomerId(cu.customerId)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono text-[#0052CC] dark:text-blue-400">{cu.customerId}</td>
                    <td className="py-2.5 px-4 font-medium">{cu.customerName}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{cu.loans}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{formatINR(cu.outstanding)}</td>
                    <td className="py-2.5 px-4 text-right">
                      <StatusText
                        label={`${cu.maxDpd} DPD`}
                        tone={cu.maxDpd === 0 ? 'success' : cu.maxDpd <= 30 ? 'warning' : 'danger'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 font-semibold">Account No.</th>
                  <th className="py-2.5 px-4 font-semibold">LOB / Loan Type</th>
                  <th className="py-2.5 px-4 font-semibold">Officer</th>
                  <th className="py-2.5 px-4 font-semibold text-right">DPD</th>
                  <th className="py-2.5 px-4 font-semibold text-right">EMI</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Outstanding</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {drillAccounts.map((a) => (
                  <tr key={a.accountNumber}>
                    <td className="py-2.5 px-4 font-mono font-medium">{a.accountNumber}</td>
                    <td className="py-2.5 px-4">
                      {a.lob} · {a.loanType}
                    </td>
                    <td className="py-2.5 px-4">{a.officerName}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{a.dpd}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{formatINR(a.emiAmount)}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{formatINR(a.outstandingBalance)}</td>
                    <td className="py-2.5 px-4">
                      <StatusText
                        label={a.collectionStatus}
                        tone={
                          a.collectionStatus === 'Paid' || a.collectionStatus === 'Settled'
                            ? 'success'
                            : a.collectionStatus === 'Overdue'
                            ? 'danger'
                            : 'info'
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Recent Field & Mobile Sync Activity */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Field Activity &amp; Mobile Sync Stream
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">Latest {Math.min(6, scopedVisits.length)} visits</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {scopedVisits.slice(0, 6).map((v) => (
            <div
              key={v.id}
              className="p-3 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-xs space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{v.customerName}</span>
                <StatusText
                  label={v.source === 'Mobile App' ? 'Mobile Sync' : v.visitStatus}
                  tone={v.source === 'Mobile App' ? 'info' : v.visitStatus === 'Visited' ? 'success' : 'warning'}
                />
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {v.officerName} · {v.checkInTime} · <span className="font-mono">{v.roadDistanceKm} km</span> road
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{v.remarks}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
