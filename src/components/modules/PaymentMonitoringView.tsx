import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CheckCircle2, Plus, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { PaymentChannel, ReceiptStatus } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';
import { KpiCard, StatusText } from '../ui/KpiCard';

export function PaymentMonitoringView() {
  const {
    scopedPayments,
    scopedAccounts,
    scopedOfficers,
    campaigns,
    addPayment,
    updateReceiptStatus,
    canPerform,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<'receipts' | 'digital'>('receipts');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ReceiptStatus>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [accountNumber, setAccountNumber] = useState(scopedAccounts[0]?.accountNumber || '');
  const [amount, setAmount] = useState(2500);
  const [channel, setChannel] = useState<PaymentChannel>('UPI');

  const canApprove = canPerform('payment_monitoring', 'approve');
  const canCreate = canPerform('payment_monitoring', 'create');

  const stats = useMemo(() => {
    const received = scopedPayments.reduce((s, p) => s + p.amount, 0);
    const totalDemand = scopedAccounts.reduce((s, a) => s + a.demandAmount, 0);
    const pending = Math.max(0, totalDemand - received);

    const byChannel: Record<PaymentChannel, number> = {
      Cash: 0,
      UPI: 0,
      QR: 0,
      'Bank Transfer': 0,
      'Auto Debit': 0,
    };
    for (const p of scopedPayments) {
      byChannel[p.channel] = (byChannel[p.channel] || 0) + p.amount;
    }
    const digitalTotal = byChannel.UPI + byChannel.QR + byChannel['Bank Transfer'] + byChannel['Auto Debit'];
    const digitalAdoptionPct = received > 0 ? Number(((digitalTotal / received) * 100).toFixed(1)) : 0;

    const totalClicked = campaigns.reduce((s, c) => s + c.clicked, 0);
    const totalPaid = campaigns.reduce((s, c) => s + c.paid, 0);
    const conversionPct = totalClicked > 0 ? Number(((totalPaid / totalClicked) * 100).toFixed(1)) : 0;

    return { received, pending, byChannel, digitalTotal, digitalAdoptionPct, conversionPct };
  }, [scopedPayments, scopedAccounts, campaigns]);

  const channelChartData = [
    { name: 'UPI', amount: Math.round(stats.byChannel.UPI / 1000) },
    { name: 'QR', amount: Math.round(stats.byChannel.QR / 1000) },
    { name: 'Bank Transfer', amount: Math.round(stats.byChannel['Bank Transfer'] / 1000) },
    { name: 'Auto Debit', amount: Math.round(stats.byChannel['Auto Debit'] / 1000) },
    { name: 'Cash', amount: Math.round(stats.byChannel.Cash / 1000) },
  ];

  const filteredPayments = scopedPayments.filter((p) => (statusFilter === 'ALL' ? true : p.receiptStatus === statusFilter));

  const nextReceiptAction = (current: ReceiptStatus): ReceiptStatus | null => {
    if (current === 'Generated') return 'Pending';
    if (current === 'Pending') return 'Deposited';
    if (current === 'Deposited') return 'Reconciled';
    return null;
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const acc = scopedAccounts.find((a) => a.accountNumber === accountNumber) || scopedAccounts[0];
    if (!acc) return;
    const off = scopedOfficers.find((o) => o.id === acc.officerId) || scopedOfficers[0];
    addPayment({
      accountNumber: acc.accountNumber,
      customerId: acc.customerId,
      customerName: acc.customerName,
      branchId: acc.branchId,
      officerId: off?.id || acc.officerId,
      officerName: off?.name || acc.officerName,
      amount,
      demandAmount: acc.demandAmount,
      channel,
      receiptStatus: 'Generated',
      depositStatus: channel === 'Cash' ? 'Pending Deposit' : 'Auto Settled',
      timestamp: `2026-12-04 ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
      referenceId: `${channel === 'Cash' ? 'CSH' : 'UTR'}${Date.now().toString().slice(-7)}`,
      source: 'Web',
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Payment Monitoring, Receipts &amp; Digital Collections
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Receipt approval lifecycle (Generated → Pending → Deposited → Reconciled) and real-time Digital Collection Automation
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6]"
          >
            <Plus className="w-3.5 h-3.5" />
            Record Receipt
          </button>
        )}
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Collection Received" value={stats.received} formatter={(n) => formatINR(n, true)} tone="success" subtext={`${scopedPayments.length} verified receipts`} />
        <KpiCard label="Collection Pending" value={stats.pending} formatter={(n) => formatINR(n, true)} tone="warning" subtext="Remaining cycle demand" />
        <KpiCard label="Digital Adoption %" value={stats.digitalAdoptionPct} formatter={(n) => `${n.toFixed(1)}%`} tone="primary" subtext={`Digital: ${formatINR(stats.digitalTotal, true)}`} />
        <KpiCard label="Payment Conversion %" value={stats.conversionPct} formatter={(n) => `${n.toFixed(1)}%`} tone="success" subtext="Digital link click → paid" />
      </div>

      {/* Mode Switch */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-fit text-xs">
        <button
          type="button"
          onClick={() => setTab('receipts')}
          className={`px-3.5 py-1.5 rounded-md font-medium ${
            tab === 'receipts' ? 'bg-white dark:bg-slate-900 text-[#0052CC] font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Receipt Management &amp; Approval ({scopedPayments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('digital')}
          className={`px-3.5 py-1.5 rounded-md font-medium ${
            tab === 'digital' ? 'bg-white dark:bg-slate-900 text-[#0052CC] font-semibold shadow-xs' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Digital Collection Automation
        </button>
      </div>

      {tab === 'receipts' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5 text-xs">
              {(['ALL', 'Generated', 'Pending', 'Deposited', 'Reconciled'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-md font-medium border ${
                    statusFilter === st
                      ? 'bg-[#0052CC] text-white border-[#0052CC]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            {!canApprove && (
              <span className="text-[11px] text-amber-600 dark:text-amber-400">
                Receipt reconciliation approval needs BM / CM or HO
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2.5 px-4 font-semibold">Receipt No.</th>
                  <th className="py-2.5 px-4 font-semibold">Customer / Account</th>
                  <th className="py-2.5 px-4 font-semibold">Officer</th>
                  <th className="py-2.5 px-4 font-semibold">Channel &amp; Ref</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                  <th className="py-2.5 px-4 font-semibold">Deposit Status</th>
                  <th className="py-2.5 px-4 font-semibold">Receipt Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Approval Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPayments.slice(0, 30).map((p) => {
                  const next = nextReceiptAction(p.receiptStatus);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono">
                        <div className="font-semibold text-[#0052CC] dark:text-blue-400">{p.receiptNumber}</div>
                        <div className="text-[10px] text-slate-400">{p.timestamp} {p.source === 'Mobile App' ? '· Mobile' : ''}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium">{p.customerName}</div>
                        <div className="text-[11px] font-mono text-slate-400">{p.accountNumber}</div>
                      </td>
                      <td className="py-2.5 px-4">{p.officerName}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium">{p.channel}</div>
                        <div className="text-[11px] font-mono text-slate-400">{p.referenceId}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-[#36B37E]">{formatINR(p.amount)}</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{p.depositStatus}</td>
                      <td className="py-2.5 px-4">
                        <StatusText
                          label={p.receiptStatus}
                          tone={
                            p.receiptStatus === 'Reconciled'
                              ? 'success'
                              : p.receiptStatus === 'Deposited'
                              ? 'info'
                              : p.receiptStatus === 'Pending'
                              ? 'warning'
                              : 'neutral'
                          }
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {next ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (!canApprove) {
                                pushToast('Approval needs BM / CM or HO permission', 'warning');
                                return;
                              }
                              updateReceiptStatus(p.id, next);
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded ${
                              canApprove
                                ? 'bg-[#0052CC] text-white hover:bg-[#0747A6]'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Mark {next}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#36B37E] font-medium">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard label="UPI Collections" value={stats.byChannel.UPI} formatter={(n) => formatINR(n, true)} tone="primary" />
            <KpiCard label="QR Collections" value={stats.byChannel.QR} formatter={(n) => formatINR(n, true)} tone="success" />
            <KpiCard label="Bank Transfer" value={stats.byChannel['Bank Transfer']} formatter={(n) => formatINR(n, true)} />
            <KpiCard label="Auto Debit (e-NACH)" value={stats.byChannel['Auto Debit']} formatter={(n) => formatINR(n, true)} tone="primary" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <h3 className="text-sm font-semibold mb-1">Channel-Wise Collection Breakdown (₹ Thousands)</h3>
              <p className="text-xs text-slate-500 mb-4">Digital execution performance vs. field cash</p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={channelChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Bar dataKey="amount" name="Amount (₹K)" fill="#0052CC" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <h3 className="text-sm font-semibold mb-3">Digital Collection Campaign Status</h3>
              <div className="space-y-3 text-xs">
                {campaigns.map((c) => {
                  const conv = c.sent > 0 ? ((c.paid / c.sent) * 100).toFixed(1) : '0';
                  return (
                    <div key={c.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{c.name}</span>
                        <StatusText label={c.status} tone={c.status === 'Active' ? 'info' : c.status === 'Completed' ? 'success' : 'warning'} />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                        <span>Sent {c.sent} → Paid {c.paid} ({conv}%)</span>
                        <strong className="text-[#36B37E]">{formatINR(c.recoveredAmount, true)}</strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Record Receipt Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleRecordPayment} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Generate Payment Receipt</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-medium mb-1">Account</label>
              <select value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                {scopedAccounts.slice(0, 40).map((a) => (
                  <option key={a.accountNumber} value={a.accountNumber}>
                    {a.customerName} ({a.accountNumber}) — EMI {formatINR(a.emiAmount)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Amount (INR)</label>
                <input type="number" min={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" required />
              </div>
              <div>
                <label className="block font-medium mb-1">Channel</label>
                <select value={channel} onChange={(e) => setChannel(e.target.value as PaymentChannel)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="UPI">UPI</option>
                  <option value="QR">QR</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Auto Debit">Auto Debit</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold rounded-lg bg-[#0052CC] text-white">Generate Receipt</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
