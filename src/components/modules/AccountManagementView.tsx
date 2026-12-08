import React, { useMemo, useState } from 'react';
import { Download, Eye, Handshake, HeartHandshake, RefreshCw, Search, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { LoanAccount, LobType } from '../../types/domain';
import { exportToExcel, formatINR } from '../../utils/exportUtils';
import { StatusText } from '../ui/KpiCard';

export function AccountManagementView() {
  const {
    scopedAccounts,
    scopedOfficers,
    scopedPayments,
    scopedVisits,
    canPerform,
    reassignAccount,
    raiseSettlement,
    markDemise,
    pushToast,
  } = useApp();

  const [lobTab, setLobTab] = useState<'ALL' | LobType>('ALL');
  const [search, setSearch] = useState('');
  const [dpdFilter, setDpdFilter] = useState<'ALL' | '0' | '1-30' | '31-60' | '61-90' | '90+'>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [selectedAccount, setSelectedAccount] = useState<LoanAccount | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'collections' | 'visits'>('overview');
  const [reassignTarget, setReassignTarget] = useState<LoanAccount | null>(null);
  const [newOfficerId, setNewOfficerId] = useState('');
  const [settlementTarget, setSettlementTarget] = useState<LoanAccount | null>(null);
  const [proposedAmount, setProposedAmount] = useState(0);
  const [settlementReason, setSettlementReason] = useState('One-time settlement request based on field verification');
  const [demiseTarget, setDemiseTarget] = useState<LoanAccount | null>(null);
  const [demiseDate, setDemiseDate] = useState('2026-12-01');
  const [demiseRemarks, setDemiseRemarks] = useState('Reported by family during field visit; death certificate requested');

  const canReassign = canPerform('account_management', 'reassign');
  const canRaise = canPerform('account_management', 'create');
  const canExport = canPerform('account_management', 'exportExcel');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedAccounts.filter((a) => {
      if (lobTab !== 'ALL' && a.lob !== lobTab) return false;
      if (dpdFilter === '0' && a.dpd !== 0) return false;
      if (dpdFilter === '1-30' && (a.dpd < 1 || a.dpd > 30)) return false;
      if (dpdFilter === '31-60' && (a.dpd < 31 || a.dpd > 60)) return false;
      if (dpdFilter === '61-90' && (a.dpd < 61 || a.dpd > 90)) return false;
      if (dpdFilter === '90+' && a.dpd <= 90) return false;
      if (!q) return true;
      return (
        a.customerName.toLowerCase().includes(q) ||
        a.customerId.toLowerCase().includes(q) ||
        a.clientId.toLowerCase().includes(q) ||
        a.accountNumber.toLowerCase().includes(q) ||
        (a.centerName && a.centerName.toLowerCase().includes(q)) ||
        a.officerName.toLowerCase().includes(q)
      );
    });
  }, [scopedAccounts, lobTab, dpdFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  // Count how many loans share the same Customer ID (MFI multi-loan support)
  const customerLoanCount = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of scopedAccounts) {
      counts[a.customerId] = (counts[a.customerId] || 0) + 1;
    }
    return counts;
  }, [scopedAccounts]);

  const handleOpenReassign = (acc: LoanAccount) => {
    if (!canReassign) {
      pushToast('Reassigning accounts requires BM / CM, State Head, Zonal Head, or HO permission', 'warning');
      return;
    }
    const branchOffs = scopedOfficers.filter((o) => o.branchId === acc.branchId);
    setNewOfficerId(branchOffs[0]?.id || scopedOfficers[0]?.id || '');
    setReassignTarget(acc);
  };

  const handleOpenSettlement = (acc: LoanAccount) => {
    if (!canRaise) {
      pushToast('Raising settlement requests is not enabled for this user', 'warning');
      return;
    }
    setProposedAmount(Math.round((acc.outstandingBalance * 0.8) / 100) * 100);
    setSettlementTarget(acc);
  };

  const handleExport = () => {
    if (!canExport) {
      pushToast('Excel export requires manager or HO permission', 'warning');
      return;
    }
    exportToExcel(
      filtered.map((a) => ({
        CustomerID: a.customerId,
        ClientID: a.clientId,
        CustomerName: a.customerName,
        AccountNumber: a.accountNumber,
        LOB: a.lob,
        Center: a.centerName || '-',
        LoanType: a.loanType,
        ProductType: a.productType,
        DPD: a.dpd,
        Outstanding: a.outstandingBalance,
        EMI: a.emiAmount,
        Status: a.collectionStatus,
        Officer: a.officerName,
        BranchID: a.branchId,
      })),
      'IIFL_Samasta_Accounts_Portfolio.xlsx',
      'Accounts'
    );
    pushToast(`Exported ${filtered.length} accounts to Excel`);
  };

  const accountPayments = useMemo(
    () => (selectedAccount ? scopedPayments.filter((p) => p.accountNumber === selectedAccount.accountNumber) : []),
    [selectedAccount, scopedPayments]
  );
  const accountVisits = useMemo(
    () => (selectedAccount ? scopedVisits.filter((v) => v.accountNumber === selectedAccount.accountNumber) : []),
    [selectedAccount, scopedVisits]
  );
  const linkedCustomerLoans = useMemo(
    () => (selectedAccount ? scopedAccounts.filter((a) => a.customerId === selectedAccount.customerId) : []),
    [selectedAccount, scopedAccounts]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Account &amp; Portfolio Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            MFI (Center → Customer → Multiple Loan Accounts), IL (Individual Loan), and DCL (Direct Collection Loan) portfolios
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={!canExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45"
        >
          <Download className="w-3.5 h-3.5" />
          Export Excel
        </button>
      </div>

      {/* LOB Tabs + Search & DPD Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(['ALL', 'MFI', 'IL', 'DCL'] as const).map((tab) => {
            const count =
              tab === 'ALL' ? scopedAccounts.length : scopedAccounts.filter((a) => a.lob === tab).length;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setLobTab(tab);
                  setPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lobTab === tab
                    ? 'bg-white dark:bg-slate-900 text-[#0052CC] dark:text-blue-400 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab === 'ALL' ? 'All LOBs' : tab} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search Customer ID, Account, Center, Officer..."
              className="pl-8 pr-3 py-1.5 text-xs w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            value={dpdFilter}
            onChange={(e) => {
              setDpdFilter(e.target.value as typeof dpdFilter);
              setPage(1);
            }}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="ALL">All DPD Buckets</option>
            <option value="0">0 DPD (Current)</option>
            <option value="1-30">1 - 30 DPD</option>
            <option value="31-60">31 - 60 DPD</option>
            <option value="61-90">61 - 90 DPD</option>
            <option value="90+">90+ DPD (NPA)</option>
          </select>
        </div>
      </div>

      {/* Accounts Data Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-3.5 font-semibold">Customer / Client ID</th>
                <th className="py-2.5 px-3.5 font-semibold">Customer Name</th>
                <th className="py-2.5 px-3.5 font-semibold">Account No.</th>
                <th className="py-2.5 px-3.5 font-semibold">LOB &amp; Product</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">DPD</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">Outstanding</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">EMI</th>
                <th className="py-2.5 px-3.5 font-semibold">Status</th>
                <th className="py-2.5 px-3.5 font-semibold">Officer Assigned</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500">
                    No matching loan accounts found in current scope.
                  </td>
                </tr>
              ) : (
                pageRows.map((acc) => {
                  const multiLoans = customerLoanCount[acc.customerId] || 1;
                  return (
                    <tr key={acc.accountNumber} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3.5">
                        <div className="font-mono font-medium text-[#0052CC] dark:text-blue-400">{acc.customerId}</div>
                        <div className="text-[11px] font-mono text-slate-400">{acc.clientId}</div>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{acc.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          {acc.centerName ? `${acc.centerName}` : `${acc.lob} Individual`}
                          {multiLoans > 1 ? ` · ${multiLoans} loans` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-slate-700 dark:text-slate-200">{acc.accountNumber}</td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-medium">{acc.lob} · {acc.productType}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[180px]">{acc.loanType}</div>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-semibold">
                        <span
                          className={
                            acc.dpd === 0
                              ? 'text-[#36B37E]'
                              : acc.dpd <= 30
                              ? 'text-[#D97706]'
                              : 'text-[#DE350B]'
                          }
                        >
                          {acc.dpd}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono">{formatINR(acc.outstandingBalance)}</td>
                      <td className="py-2.5 px-3.5 text-right font-mono">{formatINR(acc.emiAmount)}</td>
                      <td className="py-2.5 px-3.5">
                        <StatusText
                          label={acc.collectionStatus}
                          tone={
                            acc.collectionStatus === 'Paid' || acc.collectionStatus === 'Settled'
                              ? 'success'
                              : acc.collectionStatus === 'Overdue' || acc.collectionStatus === 'Demise'
                              ? 'danger'
                              : acc.collectionStatus === 'Partially Paid' || acc.collectionStatus === 'Promise to Pay'
                              ? 'warning'
                              : 'info'
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="text-slate-800 dark:text-slate-200">{acc.officerName}</div>
                        <div className="text-[11px] text-slate-400">
                          {acc.branchId} · {acc.mapZone}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAccount(acc);
                              setDetailTab('overview');
                            }}
                            title="View Account, Collection & Visit History"
                            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenReassign(acc)}
                            title={canReassign ? 'Reassign Officer' : 'Reassign requires BM / CM or HO'}
                            className={`p-1.5 rounded ${
                              canReassign
                                ? 'hover:bg-blue-50 dark:hover:bg-blue-950/40 text-[#0052CC] dark:text-blue-400'
                                : 'opacity-40 cursor-not-allowed text-slate-400'
                            }`}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenSettlement(acc)}
                            title="Raise Settlement"
                            className="p-1.5 rounded hover:bg-amber-50 dark:hover:bg-amber-950/40 text-[#D97706]"
                          >
                            <Handshake className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDemiseTarget(acc)}
                            title="Mark Demise"
                            className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-[#DE350B]"
                          >
                            <HeartHandshake className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of{' '}
            <strong className="font-mono text-slate-800 dark:text-slate-200">{filtered.length}</strong> accounts
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              Prev
            </button>
            <span className="font-mono px-2">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Account Detail Drawer / Modal */}
      {selectedAccount && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 w-full max-w-xl h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-mono text-[#0052CC] dark:text-blue-400">
                  {selectedAccount.customerId} · {selectedAccount.accountNumber}
                </div>
                <h3 className="text-base font-bold mt-0.5">{selectedAccount.customerName}</h3>
                <p className="text-xs text-slate-500">
                  {selectedAccount.lob} · {selectedAccount.centerName || 'Individual Workflow'} · {selectedAccount.phone}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedAccount(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
              {(['overview', 'collections', 'visits'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDetailTab(t)}
                  className={`flex-1 py-1.5 rounded-md font-medium capitalize ${
                    detailTab === t
                      ? 'bg-white dark:bg-slate-900 text-[#0052CC] shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t === 'overview' ? 'Account & Linked Loans' : t === 'collections' ? `Collections (${accountPayments.length})` : `Visit History (${accountVisits.length})`}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="text-slate-400">Outstanding</span>
                    <div className="font-mono font-bold text-sm mt-0.5">{formatINR(selectedAccount.outstandingBalance)}</div>
                  </div>
                  <div>
                    <span className="text-slate-400">EMI / Demand</span>
                    <div className="font-mono font-bold text-sm mt-0.5">
                      {formatINR(selectedAccount.emiAmount)} / {formatINR(selectedAccount.demandAmount)}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Current DPD</span>
                    <div className="font-mono font-bold text-sm mt-0.5">{selectedAccount.dpd} Days</div>
                  </div>
                  <div>
                    <span className="text-slate-400">Assigned Officer</span>
                    <div className="font-semibold mt-0.5">{selectedAccount.officerName} ({selectedAccount.mapZone})</div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400">Address &amp; Coordinates</span>
                    <div className="mt-0.5 text-slate-700 dark:text-slate-200">{selectedAccount.address}</div>
                    <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                      {selectedAccount.lat}, {selectedAccount.lng}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold text-slate-800 dark:text-slate-200 mb-2">
                    All Loan Accounts Under {selectedAccount.customerId} ({linkedCustomerLoans.length})
                  </h4>
                  <div className="space-y-2">
                    {linkedCustomerLoans.map((loan) => (
                      <div
                        key={loan.accountNumber}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-mono font-semibold">{loan.accountNumber}</div>
                          <div className="text-[11px] text-slate-500">{loan.loanType}</div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-semibold">{formatINR(loan.outstandingBalance)}</div>
                          <div className="text-[11px] text-slate-400">DPD {loan.dpd}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'collections' && (
              <div className="space-y-2 text-xs">
                {accountPayments.length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">No payment receipts logged for this account yet.</p>
                ) : (
                  accountPayments.map((p) => (
                    <div key={p.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex justify-between">
                      <div>
                        <div className="font-mono font-semibold">{p.receiptNumber}</div>
                        <div className="text-[11px] text-slate-500">{p.channel} · {p.timestamp}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-[#36B37E]">{formatINR(p.amount)}</div>
                        <StatusText label={p.receiptStatus} tone="info" />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'visits' && (
              <div className="space-y-2 text-xs">
                {accountVisits.length === 0 ? (
                  <p className="text-slate-500 py-6 text-center">No GPS visits recorded yet for this account.</p>
                ) : (
                  accountVisits.map((v) => (
                    <div key={v.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="flex justify-between">
                        <span className="font-semibold">{v.activityType}</span>
                        <StatusText label={v.visitStatus} tone={v.visitStatus === 'Visited' ? 'success' : 'warning'} />
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {v.officerName} · {v.date} {v.checkInTime}–{v.checkOutTime} · {v.roadDistanceKm} km road
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">{v.remarks}</div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reassign Modal */}
      {reassignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-sm font-semibold">Reassign Account {reassignTarget.accountNumber}</h3>
            <p className="text-xs text-slate-500">
              Customer: <strong>{reassignTarget.customerName}</strong> · Current Officer: {reassignTarget.officerName}
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Select Field Officer</label>
              <select
                value={newOfficerId}
                onChange={(e) => setNewOfficerId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {scopedOfficers
                  .filter((o) => o.branchId === reassignTarget.branchId)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.role} · {o.mapZone})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReassignTarget(null)}
                className="px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  reassignAccount(reassignTarget.accountNumber, newOfficerId);
                  setReassignTarget(null);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6]"
              >
                Confirm Reassignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Raise Settlement Modal */}
      {settlementTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4 text-xs">
            <h3 className="text-sm font-semibold">Raise Settlement Request ({settlementTarget.accountNumber})</h3>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 flex justify-between">
              <span>Outstanding Balance</span>
              <strong className="font-mono">{formatINR(settlementTarget.outstandingBalance)}</strong>
            </div>
            <div>
              <label className="block font-medium mb-1">Proposed OTS Amount (INR)</label>
              <input
                type="number"
                value={proposedAmount}
                onChange={(e) => setProposedAmount(Number(e.target.value))}
                className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Justification Remarks</label>
              <textarea
                rows={3}
                value={settlementReason}
                onChange={(e) => setSettlementReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSettlementTarget(null)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  raiseSettlement({
                    accountNumber: settlementTarget.accountNumber,
                    proposedAmount,
                    reason: settlementReason,
                  });
                  setSettlementTarget(null);
                }}
                className="px-4 py-2 font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6]"
              >
                Submit Settlement Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mark Demise Modal */}
      {demiseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4 text-xs">
            <h3 className="text-sm font-semibold text-[#DE350B]">Mark Customer Demise — {demiseTarget.customerName}</h3>
            <div>
              <label className="block font-medium mb-1">Date of Demise</label>
              <input
                type="date"
                value={demiseDate}
                onChange={(e) => setDemiseDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Field Verification Remarks</label>
              <textarea
                rows={3}
                value={demiseRemarks}
                onChange={(e) => setDemiseRemarks(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDemiseTarget(null)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  markDemise(demiseTarget.accountNumber, demiseDate, demiseRemarks);
                  setDemiseTarget(null);
                }}
                className="px-4 py-2 font-semibold rounded-lg bg-[#DE350B] text-white hover:bg-red-700"
              >
                Confirm Demise Status
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
