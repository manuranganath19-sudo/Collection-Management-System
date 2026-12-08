import React, { useState } from 'react';
import { FileCheck, Plus, Shield, Upload, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { DemiseCase, DemiseClaimStatus } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';
import { KpiCard, StatusText } from '../ui/KpiCard';

const CLAIM_STATUSES: DemiseClaimStatus[] = [
  'Claim Initiated',
  'Documents Pending',
  'Under Verification',
  'Approved',
  'Rejected',
  'Settled',
];

export function DemiseManagementView() {
  const { scopedDemise, scopedAccounts, markDemise, updateDemiseCase, canPerform, pushToast } = useApp();

  const [statusFilter, setStatusFilter] = useState<'ALL' | DemiseClaimStatus>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCase, setSelectedCase] = useState<DemiseCase | null>(null);

  const [accountNumber, setAccountNumber] = useState(scopedAccounts[0]?.accountNumber || '');
  const [dateOfDemise, setDateOfDemise] = useState('2026-12-01');
  const [remarks, setRemarks] = useState('Field Officer verified demise with nominee');

  const canApproveClaim = canPerform('demise_management', 'approve');
  const rows = scopedDemise.filter((d) => (statusFilter === 'ALL' ? true : d.claimStatus === statusFilter));

  const totalClaimAmount = scopedDemise.reduce((s, d) => s + d.insuranceClaimAmount, 0);
  const settledCount = scopedDemise.filter((d) => d.claimStatus === 'Settled').length;
  const docsPendingCount = scopedDemise.filter((d) => d.claimStatus === 'Documents Pending').length;

  const handleMarkDemise = (e: React.FormEvent) => {
    e.preventDefault();
    markDemise(accountNumber, dateOfDemise, remarks);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Demise Management &amp; Credit Life Insurance Claims
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            4-Step Workflow: Step 1 Mark Demise → Step 2 Upload Death Certificate &amp; Docs → Step 3 Claim Initiation → Step 4 Claim Tracking
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#DE350B] text-white hover:bg-red-700"
        >
          <Plus className="w-3.5 h-3.5" /> Report Demise Case
        </button>
      </div>

      {/* Dedicated Demise Dashboard KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Total Demise Cases" value={scopedDemise.length} />
        <KpiCard label="Documents Pending" value={docsPendingCount} tone="warning" />
        <KpiCard label="Insurance Claims Settled" value={settledCount} tone="success" />
        <KpiCard label="Total Claim Exposure" value={totalClaimAmount} formatter={(n) => formatINR(n, true)} tone="primary" />
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {(['ALL', ...CLAIM_STATUSES] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-md font-medium border ${
              statusFilter === st
                ? 'bg-[#0052CC] text-white border-[#0052CC]'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Cases Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-4 font-semibold">Case ID</th>
                <th className="py-2.5 px-4 font-semibold">Customer &amp; Account</th>
                <th className="py-2.5 px-4 font-semibold">Demise Date</th>
                <th className="py-2.5 px-4 font-semibold">Workflow Step</th>
                <th className="py-2.5 px-4 font-semibold">Documents</th>
                <th className="py-2.5 px-4 font-semibold text-right">Claim Amt</th>
                <th className="py-2.5 px-4 font-semibold">Claim Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-mono">
                    <div className="font-semibold text-[#0052CC] dark:text-blue-400">{d.id}</div>
                    {d.claimNumber && <div className="text-[10px] text-slate-400">{d.claimNumber}</div>}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium">{d.customerName}</div>
                    <div className="text-[11px] font-mono text-slate-400">{d.accountNumber} · {d.officerName}</div>
                  </td>
                  <td className="py-2.5 px-4 font-mono">{d.dateOfDemise}</td>
                  <td className="py-2.5 px-4 font-medium">Step {d.step} of 4</td>
                  <td className="py-2.5 px-4">
                    <span className={d.deathCertificateUploaded ? 'text-[#36B37E]' : 'text-[#DE350B]'}>
                      {d.deathCertificateUploaded ? 'Death Cert ✓' : 'Death Cert Missing'}
                    </span>
                    <span className="mx-1 text-slate-300">·</span>
                    <span className={d.supportingDocsUploaded ? 'text-[#36B37E]' : 'text-[#D97706]'}>
                      {d.supportingDocsUploaded ? 'KYC ✓' : 'KYC Pending'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold">{formatINR(d.insuranceClaimAmount)}</td>
                  <td className="py-2.5 px-4">
                    <StatusText
                      label={d.claimStatus}
                      tone={
                        d.claimStatus === 'Settled' || d.claimStatus === 'Approved'
                          ? 'success'
                          : d.claimStatus === 'Rejected'
                          ? 'danger'
                          : d.claimStatus === 'Documents Pending'
                          ? 'warning'
                          : 'info'
                      }
                    />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedCase(d)}
                      className="text-xs font-semibold text-[#0052CC] dark:text-blue-400 hover:underline"
                    >
                      Open Workflow
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4-Step Demise Workflow Drawer/Modal */}
      {selectedCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-[#0052CC]">{selectedCase.id} · {selectedCase.accountNumber}</div>
                <h3 className="text-base font-bold mt-0.5">{selectedCase.customerName}</h3>
                <p className="text-slate-500">Claim Exposure: {formatINR(selectedCase.insuranceClaimAmount)}</p>
              </div>
              <button type="button" onClick={() => setSelectedCase(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 4-Step Visual Progress */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { num: 1, title: 'Mark Demise' },
                { num: 2, title: 'Upload Docs' },
                { num: 3, title: 'Claim Init' },
                { num: 4, title: 'Claim Track' },
              ].map((s) => (
                <div
                  key={s.num}
                  className={`p-2.5 rounded-lg border text-center ${
                    selectedCase.step >= s.num
                      ? 'border-[#0052CC] bg-blue-50/70 dark:bg-blue-950/40 text-[#0052CC] dark:text-blue-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  Step {s.num}: {s.title}
                </div>
              ))}
            </div>

            {/* Step 2: Document Uploads */}
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="font-semibold text-slate-800 dark:text-slate-100">Step 2: Required Claim Documents</div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>Municipal Death Certificate</span>
                {selectedCase.deathCertificateUploaded ? (
                  <span className="inline-flex items-center gap-1 text-[#36B37E] font-mono">
                    <FileCheck className="w-3.5 h-3.5" /> {selectedCase.deathCertificateName}
                  </span>
                ) : (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0052CC] text-white font-medium cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Upload Certificate
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const updated: Partial<DemiseCase> = {
                          deathCertificateUploaded: true,
                          deathCertificateName: file.name,
                          step: Math.max(selectedCase.step, 2) as DemiseCase['step'],
                        };
                        updateDemiseCase(selectedCase.id, updated);
                        setSelectedCase({ ...selectedCase, ...updated });
                      }}
                    />
                  </label>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>Nominee KYC &amp; Supporting Documents</span>
                {selectedCase.supportingDocsUploaded ? (
                  <span className="inline-flex items-center gap-1 text-[#36B37E] font-mono">
                    <FileCheck className="w-3.5 h-3.5" /> {selectedCase.supportingDocName}
                  </span>
                ) : (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-600 font-medium cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Upload Supporting Doc
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const updated: Partial<DemiseCase> = {
                          supportingDocsUploaded: true,
                          supportingDocName: file.name,
                          step: Math.max(selectedCase.step, 2) as DemiseCase['step'],
                        };
                        updateDemiseCase(selectedCase.id, updated);
                        setSelectedCase({ ...selectedCase, ...updated });
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Step 3 & 4: Claim Initiation & Tracking */}
            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Step 3 &amp; 4: Insurance Claim Status</span>
                {!selectedCase.claimNumber && (
                  <button
                    type="button"
                    disabled={!selectedCase.deathCertificateUploaded}
                    onClick={() => {
                      const patch: Partial<DemiseCase> = {
                        step: 3,
                        claimNumber: `INS-CLM-${Math.floor(90000 + Math.random() * 9000)}`,
                        claimStatus: 'Claim Initiated',
                      };
                      updateDemiseCase(selectedCase.id, patch);
                      setSelectedCase({ ...selectedCase, ...patch });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#36B37E] text-white font-semibold disabled:opacity-40"
                  >
                    <Shield className="w-3.5 h-3.5" /> Initiate Insurance Claim
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CLAIM_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      if ((st === 'Approved' || st === 'Rejected' || st === 'Settled') && !canApproveClaim) {
                        pushToast('Claim approval/settlement requires BM / CM or HO permission', 'warning');
                        return;
                      }
                      const patch: Partial<DemiseCase> = {
                        claimStatus: st,
                        step: st === 'Documents Pending' ? 2 : st === 'Claim Initiated' ? 3 : 4,
                      };
                      updateDemiseCase(selectedCase.id, patch);
                      setSelectedCase({ ...selectedCase, ...patch });
                    }}
                    className={`px-2.5 py-1.5 rounded border font-medium ${
                      selectedCase.claimStatus === st
                        ? 'bg-[#0052CC] text-white border-[#0052CC]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report New Demise Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleMarkDemise} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#DE350B]">Step 1: Mark Customer Demise Status</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Account</label>
              <select value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                {scopedAccounts.slice(0, 40).map((a) => (
                  <option key={a.accountNumber} value={a.accountNumber}>
                    {a.customerName} ({a.accountNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Date of Demise</label>
              <input type="date" value={dateOfDemise} onChange={(e) => setDateOfDemise(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" required />
            </div>
            <div>
              <label className="block font-medium mb-1">Remarks</label>
              <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold rounded-lg bg-[#DE350B] text-white">Mark Demise</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
