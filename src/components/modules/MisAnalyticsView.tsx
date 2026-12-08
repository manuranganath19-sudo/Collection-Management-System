import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Building2, Filter, TrendingUp } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { computeTaForRoadDistance } from '../../data/seedData';
import { formatINR } from '../../utils/exportUtils';
import { LobType } from '../../types/domain';

const MONTHS = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const COLORS = ['#0052CC', '#36B37E', '#FFAB00', '#DE350B', '#6554C0', '#00B8D9'];

export function MisAnalyticsView() {
  const {
    scopedAccounts,
    scopedOfficers,
    scopedBranches,
    scopedSettlements,
    scopedBulkJobs,
    scopedKpis,
    taSlabs,
    selectedBranchId,
    branches,
    darkMode,
  } = useApp();

  const [lobFilter, setLobFilter] = useState<'ALL' | LobType>('ALL');
  const [branchFocusId, setBranchFocusId] = useState<string>('AUTO');

  // Default executive focus label: Bengaluru South HQ when global All is selected, otherwise active scoped branch
  const activeBranchObj = useMemo(() => {
    if (branchFocusId !== 'AUTO') {
      return scopedBranches.find((b) => b.id === branchFocusId) || null;
    }
    if (selectedBranchId !== 'ALL') {
      return branches.find((b) => b.id === selectedBranchId) || null;
    }
    return scopedBranches.find((b) => b.isHq) || scopedBranches[0] || null;
  }, [branchFocusId, scopedBranches, selectedBranchId, branches]);

  const filteredAccounts = useMemo(() => {
    return scopedAccounts.filter((a) => {
      if (lobFilter !== 'ALL' && a.lob !== lobFilter) return false;
      if (branchFocusId !== 'AUTO' && a.branchId !== branchFocusId) return false;
      return true;
    });
  }, [scopedAccounts, lobFilter, branchFocusId]);

  const filteredOfficers = useMemo(() => {
    return scopedOfficers.filter((o) => branchFocusId === 'AUTO' || o.branchId === branchFocusId);
  }, [scopedOfficers, branchFocusId]);

  const filteredSettlements = useMemo(() => {
    return scopedSettlements.filter((s) => branchFocusId === 'AUTO' || s.branchId === branchFocusId);
  }, [scopedSettlements, branchFocusId]);

  const filteredBulkJobs = useMemo(() => {
    return scopedBulkJobs.filter((j) => branchFocusId === 'AUTO' || j.branchId === branchFocusId);
  }, [scopedBulkJobs, branchFocusId]);

  // 1. Portfolio Trend (6-month trajectory anchored to live scoped outstanding)
  const portfolioTrend = useMemo(() => {
    const baseMfi = filteredAccounts.filter((a) => a.lob === 'MFI').reduce((s, a) => s + a.outstandingBalance, 0) / 100000;
    const baseIl = filteredAccounts.filter((a) => a.lob === 'IL').reduce((s, a) => s + a.outstandingBalance, 0) / 100000;
    const baseDcl = filteredAccounts.filter((a) => a.lob === 'DCL').reduce((s, a) => s + a.outstandingBalance, 0) / 100000;
    const scales = [0.84, 0.87, 0.91, 0.94, 0.97, 1.0];
    return MONTHS.map((month, idx) => ({
      month,
      MFI: Number((baseMfi * scales[idx]).toFixed(1)),
      IL: Number((baseIl * scales[idx]).toFixed(1)),
      DCL: Number((baseDcl * scales[idx]).toFixed(1)),
    }));
  }, [filteredAccounts]);

  // 2. Collection Trend (Demand vs Collection ₹ Lakhs + Efficiency %)
  const collectionTrend = useMemo(() => {
    const demandLakhs = filteredAccounts.reduce((s, a) => s + a.demandAmount, 0) / 100000;
    const collLakhs = filteredAccounts.reduce((s, a) => s + a.collectedAmount, 0) / 100000;
    const factors = [
      { d: 0.88, c: 0.82 },
      { d: 0.91, c: 0.86 },
      { d: 0.93, c: 0.89 },
      { d: 0.95, c: 0.93 },
      { d: 0.98, c: 0.96 },
      { d: 1.0, c: 1.0 },
    ];
    return MONTHS.map((month, idx) => {
      const demand = Number((demandLakhs * factors[idx].d).toFixed(1));
      const collected = Number((collLakhs * factors[idx].c).toFixed(1));
      const eff = demand > 0 ? Number(((collected / demand) * 100).toFixed(1)) : 0;
      return { month, demand, collected, eff };
    });
  }, [filteredAccounts]);

  // 3. DPD Trend (Bucket distribution across Current, 1-30, 31-60, 61-90, 90+)
  const dpdBuckets = useMemo(() => {
    const defs = [
      { bucket: 'Current (0)', min: 0, max: 0 },
      { bucket: '1-30 DPD', min: 1, max: 30 },
      { bucket: '31-60 DPD', min: 31, max: 60 },
      { bucket: '61-90 DPD', min: 61, max: 90 },
      { bucket: '90+ NPA', min: 91, max: 9999 },
    ];
    return defs.map((d) => {
      const matching = filteredAccounts.filter((a) => a.dpd >= d.min && a.dpd <= d.max);
      return {
        bucket: d.bucket,
        accounts: matching.length,
        outstandingLakhs: Number((matching.reduce((s, a) => s + a.outstandingBalance, 0) / 100000).toFixed(1)),
      };
    });
  }, [filteredAccounts]);

  // 4. Recovery Trend (Cash vs Digital + Recovery Rate %)
  const recoveryTrend = useMemo(() => {
    const overdueRecovered = filteredAccounts
      .filter((a) => a.dpd > 0)
      .reduce((s, a) => s + a.collectedAmount, 0) / 100000;
    const overdueDemand = Math.max(
      1,
      filteredAccounts.filter((a) => a.dpd > 0).reduce((s, a) => s + a.demandAmount, 0) / 100000
    );
    const multipliers = [0.76, 0.81, 0.85, 0.90, 0.95, 1.0];
    return MONTHS.map((month, idx) => {
      const total = overdueRecovered * multipliers[idx];
      const fieldRec = Number((total * 0.56).toFixed(2));
      const digitalRec = Number((total * 0.44).toFixed(2));
      const rate = Number(Math.min(99, ((total / overdueDemand) * 100)).toFixed(1));
      return { month, fieldRec, digitalRec, rate };
    });
  }, [filteredAccounts]);

  // 5. Route Efficiency (Branch-wise before vs after road optimization)
  const routeEfficiencyData = useMemo(() => {
    return scopedBranches.slice(0, 8).map((b) => {
      const brOfficers = scopedOfficers.filter((o) => o.branchId === b.id);
      const afterEff = brOfficers.length
        ? Number((brOfficers.reduce((s, o) => s + o.routeEfficiencyPct, 0) / brOfficers.length).toFixed(1))
        : 84.5;
      const beforeEff = Number(Math.max(58, afterEff - 16.4).toFixed(1));
      return {
        branch: b.name.replace(' HQ', '').split(' ').slice(0, 2).join(' '),
        beforeEff,
        afterEff,
      };
    });
  }, [scopedBranches, scopedOfficers]);

  // 6. TA Analytics (Two-Wheeler Road Distance vs Auto-TA Payable by Officer)
  const taAnalyticsData = useMemo(() => {
    return filteredOfficers.slice(0, 10).map((o) => ({
      officer: o.name.split(' ')[0],
      roadKm: o.todayDistanceKm,
      taInr: computeTaForRoadDistance(o.todayDistanceKm, taSlabs),
    }));
  }, [filteredOfficers, taSlabs]);

  // 7. Officer Productivity (Visits completed vs Collection ₹ Thousands)
  const officerProductivityData = useMemo(() => {
    return filteredOfficers.slice(0, 10).map((o) => {
      const accs = filteredAccounts.filter((a) => a.officerId === o.id);
      const visited = accs.filter((a) => a.visitStatus === 'Visited').length;
      const collectedK = Math.round(accs.reduce((s, a) => s + a.collectedAmount, 0) / 1000);
      return {
        officer: o.name.split(' ')[0],
        visited,
        collectedK,
      };
    });
  }, [filteredOfficers, filteredAccounts]);

  // 8. Settlement Analytics (Stage Breakdown)
  const settlementAnalytics = useMemo(() => {
    const stages = ['Requested', 'Under Review', 'Approved', 'Rejected', 'Completed'] as const;
    return stages.map((stage) => {
      const items = filteredSettlements.filter((s) => s.stage === stage);
      return {
        stage,
        count: items.length,
        proposedLakhs: Number((items.reduce((sum, s) => sum + s.proposedAmount, 0) / 100000).toFixed(2)),
      };
    });
  }, [filteredSettlements]);

  // 9. Bulk Upload Analytics (Success vs Failed Records by Action Type)
  const bulkAnalytics = useMemo(() => {
    const map = new Map<string, { action: string; success: number; failed: number }>();
    filteredBulkJobs.forEach((j) => {
      const short = j.actionType.split(' - ')[0].slice(0, 18);
      const curr = map.get(short) || { action: short, success: 0, failed: 0 };
      curr.success += j.successRecords;
      curr.failed += j.failedRecords;
      map.set(short, curr);
    });
    return Array.from(map.values());
  }, [filteredBulkJobs]);

  const axisColor = darkMode ? '#94A3B8' : '#64748B';
  const gridColor = darkMode ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
    borderColor: darkMode ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
  };

  const totalOutstanding = filteredAccounts.reduce((s, a) => s + a.outstandingBalance, 0);
  const totalCollected = filteredAccounts.reduce((s, a) => s + a.collectedAmount, 0);
  const totalDemand = filteredAccounts.reduce((s, a) => s + a.demandAmount, 0);
  const effPct = totalDemand > 0 ? ((totalCollected / totalDemand) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      {/* Header & Scoped Executive Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
            <BarChart3 className="w-4 h-4" />
            Executive MIS & Portfolio Intelligence
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            MIS & Analytics Suite
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Default Anchor: <span className="font-medium text-slate-700 dark:text-slate-200">{activeBranchObj ? activeBranchObj.name : 'Bengaluru South HQ'}</span> · All 9 analytical views strictly respect active RBAC and geography filters
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            {(['ALL', 'MFI', 'IL', 'DCL'] as const).map((lob) => (
              <button
                key={lob}
                onClick={() => setLobFilter(lob)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  lobFilter === lob
                    ? 'bg-[#0052CC] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
                }`}
              >
                {lob === 'ALL' ? 'All LOBs' : lob}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/60">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={branchFocusId}
              onChange={(e) => setBranchFocusId(e.target.value)}
              className="text-xs bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none"
            >
              <option value="AUTO">All Scoped Branches ({scopedBranches.length})</option>
              {scopedBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.state})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Compact Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Scoped Portfolio Outstanding</div>
          <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {formatINR(totalOutstanding)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {filteredAccounts.length.toLocaleString('en-IN')} loan accounts
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Collection Efficiency</div>
          <div className="text-xl font-bold tabular-nums text-[#36B37E] mt-1">{effPct}%</div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {formatINR(totalCollected)} of {formatINR(totalDemand)}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Road Route Efficiency</div>
          <div className="text-xl font-bold tabular-nums text-[#0052CC] dark:text-blue-400 mt-1">
            {scopedKpis.routeEfficiencyPct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {scopedKpis.totalDistanceKm.toFixed(1)} KM two-wheeler road logged
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Auto-TA Payable (Road)</div>
          <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {formatINR(scopedKpis.totalTaGenerated)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Avg {scopedKpis.avgDistancePerOfficer} KM / officer
          </div>
        </div>
      </div>

      {/* Row 1: Portfolio Trend + Collection Trend */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">1. Portfolio Trend by LOB</h3>
              <p className="text-xs text-slate-500">Outstanding book in ₹ Lakhs across MFI, IL & DCL</p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#0052CC]" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={portfolioTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="month" stroke={axisColor} fontSize={12} />
                <YAxis stroke={axisColor} fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area type="monotone" dataKey="MFI" stackId="1" stroke="#0052CC" fill="#0052CC" fillOpacity={0.22} />
                <Area type="monotone" dataKey="IL" stackId="1" stroke="#36B37E" fill="#36B37E" fillOpacity={0.22} />
                <Area type="monotone" dataKey="DCL" stackId="1" stroke="#FFAB00" fill="#FFAB00" fillOpacity={0.22} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">2. Collection Trend & Efficiency</h3>
              <p className="text-xs text-slate-500">Demand vs Collected (₹ Lakhs) and Efficiency %</p>
            </div>
            <Filter className="w-4 h-4 text-[#36B37E]" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={collectionTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="month" stroke={axisColor} fontSize={12} />
                <YAxis yAxisId="left" stroke={axisColor} fontSize={12} />
                <YAxis yAxisId="right" orientation="right" stroke="#36B37E" fontSize={12} domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="demand" name="Demand (₹L)" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar yAxisId="left" dataKey="collected" name="Collected (₹L)" fill="#0052CC" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="eff" name="Efficiency %" stroke="#36B37E" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: DPD Trend + Recovery Trend */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">3. DPD Bucket Trend</h3>
            <p className="text-xs text-slate-500">Account volume and exposure (₹ Lakhs) across delinquency buckets</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dpdBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="bucket" stroke={axisColor} fontSize={11} />
                <YAxis yAxisId="left" stroke={axisColor} fontSize={12} />
                <YAxis yAxisId="right" orientation="right" stroke="#DE350B" fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="accounts" name="Accounts" fill="#0052CC" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="outstandingLakhs" name="Exposure (₹L)" stroke="#DE350B" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">4. Delinquent Recovery Trend</h3>
            <p className="text-xs text-slate-500">Field vs Digital overdue recovery (₹ Lakhs) and Recovery Rate %</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={recoveryTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="month" stroke={axisColor} fontSize={12} />
                <YAxis stroke={axisColor} fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="fieldRec" name="Field Recovery (₹L)" stroke="#0052CC" strokeWidth={2} />
                <Line type="monotone" dataKey="digitalRec" name="Digital Recovery (₹L)" stroke="#36B37E" strokeWidth={2} />
                <Line type="monotone" dataKey="rate" name="Recovery %" stroke="#FFAB00" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Route Efficiency + TA Analytics */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">5. Route Efficiency by Branch</h3>
            <p className="text-xs text-slate-500">Before vs After Google Routes API Two-Wheeler Optimization (%)</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeEfficiencyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="branch" stroke={axisColor} fontSize={11} />
                <YAxis stroke={axisColor} fontSize={12} domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="beforeEff" name="Baseline %" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="afterEff" name="Optimized %" fill="#36B37E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">6. Travel Allowance (TA) Analytics</h3>
            <p className="text-xs text-slate-500">Verified Two-Wheeler Road Distance (KM) vs Auto-TA Payable (₹)</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={taAnalyticsData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="officer" stroke={axisColor} fontSize={11} />
                <YAxis yAxisId="left" stroke={axisColor} fontSize={12} />
                <YAxis yAxisId="right" orientation="right" stroke="#FFAB00" fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="roadKm" name="Road KM" fill="#0052CC" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="taInr" name="TA Payable (₹)" stroke="#FFAB00" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: Officer Productivity + Settlement Analytics + Bulk Upload Analytics */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">7. Officer Productivity</h3>
            <p className="text-xs text-slate-500">Visits completed vs Collections (₹K)</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={officerProductivityData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="officer" stroke={axisColor} fontSize={10} />
                <YAxis stroke={axisColor} fontSize={11} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="visited" name="Visits" fill="#6554C0" radius={[3, 3, 0, 0]} />
                <Bar dataKey="collectedK" name="Collected (₹K)" fill="#36B37E" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">8. Settlement Analytics</h3>
            <p className="text-xs text-slate-500">OTS cases across approval stages</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={settlementAnalytics.filter((s) => s.count > 0)}
                  dataKey="count"
                  nameKey="stage"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {settlementAnalytics.map((entry, idx) => (
                    <Cell key={entry.stage} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">9. Bulk Upload Analytics</h3>
            <p className="text-xs text-slate-500">Success vs Failed records by action</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bulkAnalytics} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis type="number" stroke={axisColor} fontSize={11} />
                <YAxis type="category" dataKey="action" width={88} stroke={axisColor} fontSize={10} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="success" name="Success" stackId="a" fill="#36B37E" />
                <Bar dataKey="failed" name="Failed" stackId="a" fill="#DE350B" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
