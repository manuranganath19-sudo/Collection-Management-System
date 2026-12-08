import React, { useState } from 'react';
import { CalendarClock, FileSpreadsheet, FileText, FolderArchive, Plus, X } from 'lucide-react';
import { computeTaForRoadDistance } from '../../data/seedData';
import { useApp } from '../../store/AppContext';
import { ScheduledReport } from '../../types/domain';
import { exportToExcel, exportToPdf, formatINR } from '../../utils/exportUtils';
import { StatusText } from '../ui/KpiCard';

export function ReportsExportsView() {
  const {
    scopedAccounts,
    scopedPayments,
    scopedOfficers,
    scopedSettlements,
    scopedVisits,
    scopedBranches,
    taSlabs,
    scheduledReports,
    addScheduledReport,
    toggleScheduledReport,
    canPerform,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<'exports' | 'scheduler' | 'repository'>('exports');
  const [modalOpen, setModalOpen] = useState(false);
  const [schedForm, setSchedForm] = useState({
    name: '',
    reportType: 'Collection' as ScheduledReport['reportType'],
    frequency: 'Daily' as ScheduledReport['frequency'],
    format: 'Excel' as ScheduledReport['format'],
    recipients: 'ops-team@iiflsamasta.com',
  });

  const canExcel = canPerform('reports_exports', 'exportExcel');
  const canPdf = canPerform('reports_exports', 'exportPdf');

  const scopeLabel =
    scopedBranches.length === 1 ? scopedBranches[0].name : `${scopedBranches.length} Scoped Branches`;

  const reportCards = [
    {
      id: 'collection',
      title: 'Collection Reports',
      desc: 'Receipts, Cash vs. Digital channels, reconciliation & branch recovery summary',
      count: `${scopedPayments.length} receipts`,
      onExcel: () =>
        exportToExcel(
          scopedPayments.map((p) => ({
            Receipt: p.receiptNumber,
            Account: p.accountNumber,
            Customer: p.customerName,
            Officer: p.officerName,
            Channel: p.channel,
            Amount: p.amount,
            ReceiptStatus: p.receiptStatus,
            DepositStatus: p.depositStatus,
            Timestamp: p.timestamp,
          })),
          'IIFL_Collection_Report.xlsx',
          'Collections'
        ),
      onPdf: () =>
        exportToPdf(
          'Collection Report',
          scopeLabel,
          ['Receipt', 'Customer', 'Account', 'Channel', 'Amount', 'Status'],
          scopedPayments.slice(0, 60).map((p) => [p.receiptNumber, p.customerName, p.accountNumber, p.channel, formatINR(p.amount), p.receiptStatus]),
          'IIFL_Collection_Report.pdf'
        ),
    },
    {
      id: 'portfolio',
      title: 'Portfolio Reports',
      desc: 'MFI / IL / DCL accounts, DPD aging buckets, outstanding POS & EMI demand',
      count: `${scopedAccounts.length} accounts`,
      onExcel: () =>
        exportToExcel(
          scopedAccounts.map((a) => ({
            CustomerID: a.customerId,
            Account: a.accountNumber,
            Customer: a.customerName,
            LOB: a.lob,
            Center: a.centerName || '-',
            DPD: a.dpd,
            Outstanding: a.outstandingBalance,
            EMI: a.emiAmount,
            Status: a.collectionStatus,
            Officer: a.officerName,
          })),
          'IIFL_Portfolio_Report.xlsx',
          'Portfolio'
        ),
      onPdf: () =>
        exportToPdf(
          'Portfolio Report',
          scopeLabel,
          ['Account', 'Customer', 'LOB', 'DPD', 'Outstanding', 'Status'],
          scopedAccounts.slice(0, 60).map((a) => [a.accountNumber, a.customerName, a.lob, a.dpd, formatINR(a.outstandingBalance), a.collectionStatus]),
          'IIFL_Portfolio_Report.pdf'
        ),
    },
    {
      id: 'route',
      title: 'Route Reports',
      desc: 'Officer R1–R8 map zone coverage, route efficiency %, and GPS leg logs',
      count: `${scopedVisits.length} route legs`,
      onExcel: () =>
        exportToExcel(
          scopedVisits.map((v) => ({
            VisitID: v.id,
            Officer: v.officerName,
            Start: v.startLocation,
            End: v.endLocation,
            RoadDistanceKm: v.roadDistanceKm,
            TravelTimeMin: v.travelTimeMin,
            Source: v.distanceSource,
            Status: v.visitStatus,
          })),
          'IIFL_Route_Report.xlsx',
          'Routes'
        ),
      onPdf: () =>
        exportToPdf(
          'Route Optimization & Leg Report',
          scopeLabel,
          ['Visit ID', 'Officer', 'Destination', 'Road KM', 'Time (Min)', 'Status'],
          scopedVisits.slice(0, 50).map((v) => [v.id, v.officerName, v.endLocation, v.roadDistanceKm, v.travelTimeMin, v.visitStatus]),
          'IIFL_Route_Report.pdf'
        ),
    },
    {
      id: 'ta',
      title: 'Travel Allowance (TA) Reports',
      desc: 'Google Maps two-wheeler road distance ledger and auto-calculated slab TA payouts',
      count: `${scopedOfficers.length} officers`,
      onExcel: () =>
        exportToExcel(
          scopedOfficers.map((o) => ({
            OfficerID: o.id,
            EmployeeID: o.employeeId,
            Name: o.name,
            Branch: o.branchId,
            RoadDistanceKm: o.todayDistanceKm,
            TA_INR: computeTaForRoadDistance(o.todayDistanceKm, taSlabs),
          })),
          'IIFL_TA_Report.xlsx',
          'TA Ledger'
        ),
      onPdf: () =>
        exportToPdf(
          'Travel Allowance (Road Distance) Report',
          scopeLabel,
          ['Officer', 'Emp ID', 'Branch', 'Road KM', 'TA Payout'],
          scopedOfficers.map((o) => [o.name, o.employeeId, o.branchId, `${o.todayDistanceKm} km`, formatINR(computeTaForRoadDistance(o.todayDistanceKm, taSlabs))]),
          'IIFL_TA_Report.pdf'
        ),
    },
    {
      id: 'settlement',
      title: 'Settlement Reports',
      desc: 'OTS requests, approvals, rejections, completed closures and waiver percentages',
      count: `${scopedSettlements.length} cases`,
      onExcel: () =>
        exportToExcel(
          scopedSettlements.map((s) => ({
            SettlementID: s.id,
            Account: s.accountNumber,
            Customer: s.customerName,
            Outstanding: s.outstandingAmount,
            ProposedOTS: s.proposedAmount,
            WaiverPct: s.waiverPct,
            Stage: s.stage,
            ReviewedBy: s.reviewedBy || '-',
          })),
          'IIFL_Settlement_Report.xlsx',
          'Settlements'
        ),
      onPdf: () =>
        exportToPdf(
          'Settlement (OTS) Report',
          scopeLabel,
          ['ID', 'Customer', 'Outstanding', 'Proposed', 'Waiver %', 'Stage'],
          scopedSettlements.map((s) => [s.id, s.customerName, formatINR(s.outstandingAmount), formatINR(s.proposedAmount), `${s.waiverPct}%`, s.stage]),
          'IIFL_Settlement_Report.pdf'
        ),
    },
    {
      id: 'digital',
      title: 'Digital Collection Reports',
      desc: 'UPI, QR, Bank Transfer and Auto-Debit digital collections and adoption share',
      count: `${scopedPayments.filter((p) => p.channel !== 'Cash').length} digital txns`,
      onExcel: () =>
        exportToExcel(
          scopedPayments
            .filter((p) => p.channel !== 'Cash')
            .map((p) => ({
              Receipt: p.receiptNumber,
              Customer: p.customerName,
              Channel: p.channel,
              ReferenceUTR: p.referenceId,
              Amount: p.amount,
              Status: p.receiptStatus,
            })),
          'IIFL_Digital_Collections_Report.xlsx',
          'Digital Collections'
        ),
      onPdf: () =>
        exportToPdf(
          'Digital Collection Report',
          scopeLabel,
          ['Receipt', 'Customer', 'Channel', 'UTR Reference', 'Amount'],
          scopedPayments
            .filter((p) => p.channel !== 'Cash')
            .slice(0, 50)
            .map((p) => [p.receiptNumber, p.customerName, p.channel, p.referenceId, formatINR(p.amount)]),
          'IIFL_Digital_Collections_Report.pdf'
        ),
    },
  ];

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    addScheduledReport({
      ...schedForm,
      active: true,
      branchId: scopedBranches[0]?.id || 'BR-001',
    });
    setModalOpen(false);
    setSchedForm({ ...schedForm, name: '' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Reports, File Repository &amp; Scheduler
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Scoped strictly to {scopeLabel} · Real Excel (.xlsx) and PDF exports
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6]"
        >
          <Plus className="w-3.5 h-3.5" /> Schedule Automated Report
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit text-xs">
        <button type="button" onClick={() => setTab('exports')} className={`px-3.5 py-1.5 rounded-md font-medium ${tab === 'exports' ? 'bg-white dark:bg-slate-900 text-[#0052CC] font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}>
          Instant Report Exports (6)
        </button>
        <button type="button" onClick={() => setTab('scheduler')} className={`px-3.5 py-1.5 rounded-md font-medium ${tab === 'scheduler' ? 'bg-white dark:bg-slate-900 text-[#0052CC] font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}>
          Report Scheduler ({scheduledReports.length})
        </button>
        <button type="button" onClick={() => setTab('repository')} className={`px-3.5 py-1.5 rounded-md font-medium ${tab === 'repository' ? 'bg-white dark:bg-slate-900 text-[#0052CC] font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}>
          File Repository
        </button>
      </div>

      {tab === 'exports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reportCards.map((rc) => (
            <div key={rc.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{rc.title}</h3>
                  <span className="text-[11px] font-mono text-slate-400">{rc.count}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">{rc.desc}</p>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={!canExcel}
                  onClick={() => {
                    rc.onExcel();
                    pushToast(`${rc.title} exported as Excel`);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#36B37E]" /> Export Excel
                </button>
                <button
                  type="button"
                  disabled={!canPdf}
                  onClick={() => {
                    rc.onPdf();
                    pushToast(`${rc.title} exported as PDF`);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] disabled:opacity-45"
                >
                  <FileText className="w-3.5 h-3.5" /> Export PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'scheduler' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-left border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 font-semibold">Schedule Name</th>
                  <th className="py-2.5 px-4 font-semibold">Report Type</th>
                  <th className="py-2.5 px-4 font-semibold">Frequency / Format</th>
                  <th className="py-2.5 px-4 font-semibold">Recipients</th>
                  <th className="py-2.5 px-4 font-semibold">Last Run</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scheduledReports.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-4 font-medium flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-[#0052CC] shrink-0" />
                      {s.name}
                    </td>
                    <td className="py-2.5 px-4">{s.reportType}</td>
                    <td className="py-2.5 px-4">{s.frequency} · {s.format}</td>
                    <td className="py-2.5 px-4 text-slate-500 max-w-xs truncate">{s.recipients}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">{s.lastRun}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button type="button" onClick={() => toggleScheduledReport(s.id)}>
                        <StatusText label={s.active ? 'Active' : 'Paused'} tone={s.active ? 'success' : 'neutral'} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'repository' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <FolderArchive className="w-4 h-4 text-[#0052CC]" /> Recent Generated Repository Archive
          </div>
          {reportCards.slice(0, 4).map((rc, i) => (
            <div key={rc.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold">{rc.title}_20261204.{i % 2 === 0 ? 'xlsx' : 'pdf'}</div>
                <div className="text-[11px] text-slate-500">Scope: {scopeLabel} · Generated Today, 07:00 AM</div>
              </div>
              <button
                type="button"
                onClick={() => (i % 2 === 0 ? rc.onExcel() : rc.onPdf())}
                className="px-3 py-1.5 rounded bg-[#0052CC] text-white font-semibold"
              >
                Download
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Schedule Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleAddSchedule} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Schedule Recurring Report</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Schedule Name</label>
              <input value={schedForm.name} onChange={(e) => setSchedForm({ ...schedForm, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" required />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-medium mb-1">Report</label>
                <select value={schedForm.reportType} onChange={(e) => setSchedForm({ ...schedForm, reportType: e.target.value as ScheduledReport['reportType'] })} className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="Collection">Collection</option>
                  <option value="Portfolio">Portfolio</option>
                  <option value="Route">Route</option>
                  <option value="TA">TA</option>
                  <option value="Settlement">Settlement</option>
                  <option value="Digital Collection">Digital</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Frequency</label>
                <select value={schedForm.frequency} onChange={(e) => setSchedForm({ ...schedForm, frequency: e.target.value as ScheduledReport['frequency'] })} className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Format</label>
                <select value={schedForm.format} onChange={(e) => setSchedForm({ ...schedForm, format: e.target.value as ScheduledReport['format'] })} className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="Excel">Excel</option>
                  <option value="PDF">PDF</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Email Recipients</label>
              <input value={schedForm.recipients} onChange={(e) => setSchedForm({ ...schedForm, recipients: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" required />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold rounded-lg bg-[#0052CC] text-white">Create Schedule</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
