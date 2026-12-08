import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { LeadRecord, LobType } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';
import { KpiCard, StatusText } from '../ui/KpiCard';

const STAGES: LeadRecord['stage'][] = ['New', 'Contacted', 'KYC Verified', 'Sanctioned', 'Converted', 'Dropped'];

export function LeadManagementView() {
  const { scopedLeads, scopedOfficers, scopedBranches, addLead, updateLead, canPerform, pushToast } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    phone: '+91 98',
    branchId: scopedBranches[0]?.id || 'BR-001',
    productInterest: 'MFI' as LobType,
    requestedAmount: 50000,
    source: 'Field Referral' as LeadRecord['source'],
    assignedOfficerId: scopedOfficers[0]?.id || 'FOS-001',
    remarks: '',
  });

  const canAssign = canPerform('lead_management', 'reassign');

  const stageCounts = useMemo(() => {
    return STAGES.map((st) => ({
      stage: st,
      count: scopedLeads.filter((l) => l.stage === st).length,
    }));
  }, [scopedLeads]);

  const converted = scopedLeads.filter((l) => l.stage === 'Converted').length;
  const convRate = scopedLeads.length > 0 ? Number(((converted / scopedLeads.length) * 100).toFixed(1)) : 0;
  const pipelineVal = scopedLeads
    .filter((l) => l.stage !== 'Dropped')
    .reduce((s, l) => s + l.requestedAmount, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const off = scopedOfficers.find((o) => o.id === form.assignedOfficerId) || scopedOfficers[0];
    addLead({
      ...form,
      assignedOfficerName: off?.name || 'Unassigned',
      stage: 'New',
    });
    setModalOpen(false);
    setForm({ ...form, customerName: '', remarks: '' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Lead Management &amp; Conversion</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Lead Capture, Officer Assignment, Pipeline Tracking, Conversion Workflow, and Funnel Analytics
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6]"
        >
          <Plus className="w-3.5 h-3.5" /> Capture Lead
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Total Leads" value={scopedLeads.length} />
        <KpiCard label="Converted Loans" value={converted} tone="success" />
        <KpiCard label="Conversion Rate %" value={convRate} formatter={(n) => `${n.toFixed(1)}%`} tone="primary" />
        <KpiCard label="Active Pipeline Value" value={pipelineVal} formatter={(n) => formatINR(n, true)} />
      </div>

      {/* Lead Analytics Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <h3 className="text-sm font-semibold mb-3">Lead Funnel Analytics by Stage</h3>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stageCounts}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
              <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip />
              <Bar dataKey="count" name="Leads" fill="#36B37E" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Leads Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                <th className="py-2.5 px-4 font-semibold">Lead ID</th>
                <th className="py-2.5 px-4 font-semibold">Prospect</th>
                <th className="py-2.5 px-4 font-semibold">LOB &amp; Source</th>
                <th className="py-2.5 px-4 font-semibold text-right">Req. Amount</th>
                <th className="py-2.5 px-4 font-semibold">Assigned Officer</th>
                <th className="py-2.5 px-4 font-semibold">Stage</th>
                <th className="py-2.5 px-4 font-semibold text-right">Update Stage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedLeads.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-mono text-[#0052CC] dark:text-blue-400 font-medium">{l.id}</td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium">{l.customerName}</div>
                    <div className="text-[11px] font-mono text-slate-400">{l.phone} · {l.branchId}</div>
                  </td>
                  <td className="py-2.5 px-4">{l.productInterest} · {l.source}</td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold">{formatINR(l.requestedAmount)}</td>
                  <td className="py-2.5 px-4">
                    {canAssign ? (
                      <select
                        value={l.assignedOfficerId}
                        onChange={(e) => {
                          const off = scopedOfficers.find((o) => o.id === e.target.value);
                          if (off) updateLead(l.id, { assignedOfficerId: off.id, assignedOfficerName: off.name });
                        }}
                        className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        {scopedOfficers.map((o) => (
                          <option key={o.id} value={o.id}>{o.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span>{l.assignedOfficerName}</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusText
                      label={l.stage}
                      tone={l.stage === 'Converted' ? 'success' : l.stage === 'Dropped' ? 'danger' : l.stage === 'Sanctioned' ? 'info' : 'warning'}
                    />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <select
                      value={l.stage}
                      onChange={(e) => {
                        const next = e.target.value as LeadRecord['stage'];
                        if (next === 'Converted' && !canAssign) {
                          pushToast('Lead conversion sign-off requires BM / CM or HO', 'warning');
                          return;
                        }
                        updateLead(l.id, { stage: next });
                      }}
                      className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      {STAGES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Capture Lead Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Capture New Borrower Lead</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Prospect Full Name</label>
              <input value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Phone</label>
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" required />
              </div>
              <div>
                <label className="block font-medium mb-1">LOB Product</label>
                <select value={form.productInterest} onChange={(e) => setForm({ ...form, productInterest: e.target.value as LobType })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="MFI">MFI</option>
                  <option value="IL">IL</option>
                  <option value="DCL">DCL</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Requested Loan (INR)</label>
                <input type="number" value={form.requestedAmount} onChange={(e) => setForm({ ...form, requestedAmount: Number(e.target.value) })} className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Source</label>
                <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as LeadRecord['source'] })} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="Field Referral">Field Referral</option>
                  <option value="Center Meeting">Center Meeting</option>
                  <option value="Digital Inbound">Digital Inbound</option>
                  <option value="Cross-Sell">Cross-Sell</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold rounded-lg bg-[#0052CC] text-white">Save Lead</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
