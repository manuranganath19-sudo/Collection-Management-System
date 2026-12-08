import React, { useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { SettlementStage } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';
import { KpiCard, StatusText } from '../ui/KpiCard';

export function SettlementManagementView() {
  const { scopedSettlements, scopedAccounts, raiseSettlement, updateSettlementStage, canPerform, pushToast } = useApp();

  const [screen, setScreen] = useState<'requests' | 'approval' | 'rejection' | 'completed'>('requests');
  const [modalOpen, setModalOpen] = useState(false);
  const [accountNumber, setAccountNumber] = useState(scopedAccounts[0]?.accountNumber || '');
  const [proposedAmount, setProposedAmount] = useState(28000);
  const [reason, setReason] = useState('Verified borrower income shock — OTS recommended');

  const canApprove = canPerform('settlement_management', 'approve');
  const canCreate = canPerform('settlement_management', 'create');

  const requestsList = scopedSettlements.filter((s) => s.stage === 'Requested' || s.stage === 'Under Review');
  const approvedList = scopedSettlements.filter((s) => s.stage === 'Approved');
  const rejectedList = scopedSettlements.filter((s) => s.stage === 'Rejected');
  const completedList = scopedSettlements.filter((s) => s.stage === 'Completed');

  const activeRows =
    screen === 'requests'
      ? requestsList
      : screen === 'approval'
      ? approvedList
      : screen === 'rejection'
      ? rejectedList
      : completedList;

  const handleAction = (id: string, nextStage: SettlementStage, remarks: string) => {
    if (!canApprove) {
      pushToast('Approval needs BM / CM or HO', 'warning');
      return;
    }
    updateSettlementStage(id, nextStage, remarks);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    raiseSettlement({ accountNumber, proposedAmount, reason });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Settlement Management (OTS Workflow)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Lifecycle: Request → Review → Approval / Rejection → Settlement Completion
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              const acc = scopedAccounts.find((a) => a.dpd > 30) || scopedAccounts[0];
              if (acc) {
                setAccountNumber(acc.accountNumber);
                setProposedAmount(Math.round((acc.outstandingBalance * 0.8) / 100) * 100);
              }
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6]"
          >
            <Plus className="w-3.5 h-3.5" />
            Raise Settlement Request
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Pending Requests / Review" value={requestsList.length} tone="warning" onClick={() => setScreen('requests')} />
        <KpiCard label="Approved (Awaiting Closure)" value={approvedList.length} tone="primary" onClick={() => setScreen('approval')} />
        <KpiCard label="Rejected Requests" value={rejectedList.length} tone="danger" onClick={() => setScreen('rejection')} />
        <KpiCard label="Completed Settlements" value={completedList.length} tone="success" onClick={() => setScreen('completed')} />
      </div>

      {/* 4 Screens Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg text-xs">
          {[
            { id: 'requests', label: `Settlement Requests (${requestsList.length})` },
            { id: 'approval', label: `Settlement Approval (${approvedList.length})` },
            { id: 'rejection', label: `Settlement Rejection (${rejectedList.length})` },
            { id: 'completed', label: `Completed Settlements (${completedList.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setScreen(t.id as typeof screen)}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap ${
                screen === t.id ? 'bg-white dark:bg-slate-900 text-[#0052CC] font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {!canApprove && (
          <div className="text-xs font-medium text-[#D97706] dark:text-amber-400">
            Role Restriction: RO / CO can raise requests only · Approval needs BM / CM or HO
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-4 font-semibold">Settlement ID</th>
                <th className="py-2.5 px-4 font-semibold">Customer &amp; Account</th>
                <th className="py-2.5 px-4 font-semibold text-right">Outstanding</th>
                <th className="py-2.5 px-4 font-semibold text-right">Proposed OTS</th>
                <th className="py-2.5 px-4 font-semibold text-right">Waiver %</th>
                <th className="py-2.5 px-4 font-semibold">Stage</th>
                <th className="py-2.5 px-4 font-semibold">Reason / Remarks</th>
                <th className="py-2.5 px-4 font-semibold text-right">Workflow Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No settlement records in this stage.
                  </td>
                </tr>
              ) : (
                activeRows.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono">
                      <div className="font-semibold text-[#0052CC] dark:text-blue-400">{s.id}</div>
                      <div className="text-[10px] text-slate-400">{s.requestedAt}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium">{s.customerName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{s.accountNumber} · {s.officerName}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono">{formatINR(s.outstandingAmount)}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-[#0052CC] dark:text-blue-400">
                      {formatINR(s.proposedAmount)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono">{s.waiverPct}%</td>
                    <td className="py-2.5 px-4">
                      <StatusText
                        label={s.stage}
                        tone={
                          s.stage === 'Completed'
                            ? 'success'
                            : s.stage === 'Approved'
                            ? 'info'
                            : s.stage === 'Rejected'
                            ? 'danger'
                            : 'warning'
                        }
                      />
                    </td>
                    <td className="py-2.5 px-4 max-w-xs">
                      <div className="truncate text-slate-700 dark:text-slate-300">{s.reason}</div>
                      <div className="text-[11px] text-slate-400 truncate">{s.remarks}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {(s.stage === 'Requested' || s.stage === 'Under Review') && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAction(s.id, 'Approved', 'Approved under OTS policy guidelines')}
                            title={canApprove ? 'Approve Settlement' : 'Approval needs BM / CM or HO'}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold ${
                              canApprove
                                ? 'bg-[#36B37E] text-white hover:bg-[#2a9d6d]'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <Check className="w-3 h-3" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAction(s.id, 'Rejected', 'Rejected — waiver exceeds policy cap')}
                            title={canApprove ? 'Reject Settlement' : 'Approval needs BM / CM or HO'}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                              canApprove
                                ? 'bg-[#DE350B] text-white hover:bg-red-700'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                      {s.stage === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => handleAction(s.id, 'Completed', 'OTS payment settled & loan closed')}
                          title={canApprove ? 'Mark Settlement Completed' : 'Approval needs BM / CM or HO'}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                            canApprove
                              ? 'bg-[#0052CC] text-white hover:bg-[#0747A6]'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          Complete OTS
                        </button>
                      )}
                      {(s.stage === 'Rejected' || s.stage === 'Completed') && (
                        <span className="text-[11px] text-slate-400">{s.reviewedBy || 'Finalized'}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Request Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Raise New Settlement Request</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Loan Account</label>
              <select
                value={accountNumber}
                onChange={(e) => {
                  const val = e.target.value;
                  setAccountNumber(val);
                  const found = scopedAccounts.find((a) => a.accountNumber === val);
                  if (found) setProposedAmount(Math.round((found.outstandingBalance * 0.8) / 100) * 100);
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {scopedAccounts.slice(0, 50).map((a) => (
                  <option key={a.accountNumber} value={a.accountNumber}>
                    {a.customerName} ({a.accountNumber}) · POS {formatINR(a.outstandingBalance)} · DPD {a.dpd}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Proposed Settlement Amount (INR)</label>
              <input
                type="number"
                value={proposedAmount}
                onChange={(e) => setProposedAmount(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                required
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Settlement Justification</label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 font-semibold rounded-lg bg-[#0052CC] text-white">
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
