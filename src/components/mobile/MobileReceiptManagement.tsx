import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  RotateCcw,
  Search,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { FieldOfficer, PaymentRecord, ReceiptStatus } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';

interface MobileReceiptManagementProps {
  officer: FieldOfficer;
  payments: PaymentRecord[];
  latestReceipt?: {
    receiptNumber: string;
    customerName: string;
    accountNumber: string;
    amount: number;
    channel: string;
    time: string;
    referenceId: string;
  } | null;
  onVerifyReceipt: (paymentId: string, status: ReceiptStatus) => void;
  onReverseReceipt: (paymentId: string, reason: string) => void;
}

type ReceiptSubTab = 'generate' | 'verify' | 'cancel_reverse';
type ReversalActionType =
  | 'Cancel Receipt'
  | 'Reverse Wrong Posting'
  | 'Reverse Duplicate Posting';

export function MobileReceiptManagement({
  officer,
  payments,
  latestReceipt,
  onVerifyReceipt,
  onReverseReceipt,
}: MobileReceiptManagementProps) {
  const [subTab, setSubTab] = useState<ReceiptSubTab>(latestReceipt ? 'generate' : 'verify');
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'Cash' | 'Digital'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);

  // Cancel / Reverse Wrong Posting / Reverse Duplicate Posting state
  const [actionType, setActionType] = useState<ReversalActionType>('Cancel Receipt');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (channelFilter === 'Cash' && p.channel !== 'Cash') return false;
      if (channelFilter === 'Digital' && p.channel === 'Cash') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          p.receiptNumber.toLowerCase().includes(q) ||
          p.customerName.toLowerCase().includes(q) ||
          p.accountNumber.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [payments, channelFilter, search]);

  const cashTotal = useMemo(
    () => payments.filter((p) => p.channel === 'Cash').reduce((s, p) => s + p.amount, 0),
    [payments]
  );
  const digitalTotal = useMemo(
    () => payments.filter((p) => p.channel !== 'Cash').reduce((s, p) => s + p.amount, 0),
    [payments]
  );

  const activeReceiptPreview = useMemo(() => {
    if (selectedReceiptId) {
      const found = payments.find((p) => p.id === selectedReceiptId);
      if (found) {
        return {
          receiptNumber: found.receiptNumber,
          customerName: found.customerName,
          accountNumber: found.accountNumber,
          amount: found.amount,
          channel: found.channel,
          time: found.timestamp,
          referenceId: found.referenceId,
        };
      }
    }
    if (latestReceipt) return latestReceipt;
    const first = payments[0];
    if (!first) return null;
    return {
      receiptNumber: first.receiptNumber,
      customerName: first.customerName,
      accountNumber: first.accountNumber,
      amount: first.amount,
      channel: first.channel,
      time: first.timestamp,
      referenceId: first.referenceId,
    };
  }, [selectedReceiptId, latestReceipt, payments]);

  return (
    <div className="space-y-4">
      {/* Header + 3 Sub-Tabs matching Receipt Management block */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
            Receipt Management
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Receipts, Verification &amp; Reversals
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {(
            [
              { id: 'generate', label: 'Generate', icon: FileCheck2 },
              { id: 'verify', label: 'Verify Status', icon: ShieldCheck },
              { id: 'cancel_reverse', label: 'Cancel / Rev', icon: RotateCcw },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setActionFeedback(null);
                }}
                className={`py-2 text-[11px] font-semibold rounded-lg flex items-center justify-center gap-1 ${
                  subTab === t.id
                    ? 'bg-white dark:bg-slate-900 text-[#0052CC] dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. GENERATE RECEIPT */}
      {subTab === 'generate' && (
        <div className="space-y-3.5">
          {activeReceiptPreview ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Generated Customer Receipt
              </div>
              <div className="rounded-xl border-2 border-dashed border-[#36B37E] bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2 text-xs">
                <div className="text-center border-b border-emerald-200 dark:border-emerald-800 pb-2">
                  <div className="font-bold text-slate-900 dark:text-white">
                    IIFL SAMASTA FINANCE LTD.
                  </div>
                  <div className="text-[11px] text-[#006644] dark:text-emerald-300 font-semibold">
                    OFFICIAL RECEIPT · {activeReceiptPreview.receiptNumber}
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {activeReceiptPreview.customerName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Loan Account:</span>
                  <span className="font-mono font-semibold">{activeReceiptPreview.accountNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid:</span>
                  <span className="font-bold text-sm text-[#36B37E]">
                    {formatINR(activeReceiptPreview.amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Mode / Ref:</span>
                  <span className="font-medium">
                    {activeReceiptPreview.channel} ({activeReceiptPreview.referenceId})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Officer:</span>
                  <span className="font-medium">{officer.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date &amp; Time:</span>
                  <span className="font-mono text-[11px]">{activeReceiptPreview.time}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500">
              No receipts yet. Collect a Cash or Digital payment first to generate a receipt.
            </div>
          )}

          {payments.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Tap any receipt to view / print ({payments.length})
              </div>
              {payments.slice(0, 12).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedReceiptId(p.id)}
                  className={`w-full text-left rounded-xl border p-2.5 text-xs flex items-center justify-between transition-colors ${
                    activeReceiptPreview?.receiptNumber === p.receiptNumber
                      ? 'border-[#0052CC] bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-100 dark:border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold font-mono text-[#0052CC] dark:text-blue-400">
                      {p.receiptNumber}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {p.customerName} · {p.channel}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold tabular-nums text-[#36B37E]">{formatINR(p.amount)}</div>
                    <div className="text-[10px] text-slate-400">{p.receiptStatus}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. VERIFY COLLECTION STATUS (CASH & DIGITAL) */}
      {subTab === 'verify' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <Wallet className="w-3.5 h-3.5 text-[#0052CC]" />
                Cash Collection
              </div>
              <div className="text-base font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {formatINR(cashTotal)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <CreditCard className="w-3.5 h-3.5 text-[#36B37E]" />
                Digital Collection
              </div>
              <div className="text-base font-bold tabular-nums text-[#36B37E] mt-1">
                {formatINR(digitalTotal)}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Verify Collection Status (Cash &amp; Digital)
            </div>

            <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {(['ALL', 'Cash', 'Digital'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`py-1.5 text-[11px] font-semibold rounded-lg ${
                    channelFilter === ch
                      ? 'bg-white dark:bg-slate-900 text-[#0052CC] dark:text-blue-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {ch === 'ALL' ? 'All Modes' : ch}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search receipt #, customer, account..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-2 pt-1">
              {filteredPayments.slice(0, 20).map((p) => {
                const isVerified = p.receiptStatus === 'Reconciled' || p.receiptStatus === 'Deposited';
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {p.customerName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {p.receiptNumber} · {p.channel} · {formatINR(p.amount)}
                      </div>
                      <div className="text-[10px] mt-0.5 font-semibold text-slate-500">
                        Status:{' '}
                        <span className={isVerified ? 'text-[#36B37E]' : 'text-[#D97706]'}>
                          {p.receiptStatus} ({p.depositStatus})
                        </span>
                      </div>
                    </div>

                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-[#006644] dark:text-emerald-300 text-[11px] font-bold shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onVerifyReceipt(p.id, p.channel === 'Cash' ? 'Deposited' : 'Reconciled')
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#0052CC] text-white text-[11px] font-bold shrink-0"
                      >
                        Verify Now
                      </button>
                    )}
                  </div>
                );
              })}

              {filteredPayments.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-4">
                  No matching receipts found.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. CANCEL RECEIPT / REVERSE WRONG POSTING / REVERSE DUPLICATE POSTING */}
      {subTab === 'cancel_reverse' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#DE350B]" />
              Cancel Receipt &amp; Reversal Actions
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose the exact correction action below. Reversing automatically restores the customer&apos;s loan balance in the database.
            </p>
          </div>

          {/* 3 Explicit Mermaid Actions */}
          <div className="grid grid-cols-1 gap-2">
            {(
              [
                {
                  id: 'Cancel Receipt' as ReversalActionType,
                  desc: 'Cancel an unverified or voided receipt immediately',
                  icon: XCircle,
                },
                {
                  id: 'Reverse Wrong Posting' as ReversalActionType,
                  desc: 'Fix wrong amount or wrong customer account posting',
                  icon: RotateCcw,
                },
                {
                  id: 'Reverse Duplicate Posting' as ReversalActionType,
                  desc: 'Remove a double-entered collection receipt',
                  icon: RotateCcw,
                },
              ] as const
            ).map((act) => {
              const Icon = act.icon;
              const active = actionType === act.id;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => setActionType(act.id)}
                  className={`w-full text-left p-3 rounded-xl border flex items-center gap-2.5 transition-colors ${
                    active
                      ? 'border-[#DE350B] bg-red-50/60 dark:bg-red-950/30'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#DE350B]' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{act.id}</div>
                    <div className="text-[11px] text-slate-500">{act.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {actionFeedback && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-2.5 text-xs text-emerald-900 dark:text-emerald-200">
              {actionFeedback}
            </div>
          )}

          {/* Receipts List for Selected Correction Action */}
          <div className="space-y-2 pt-1">
            {payments.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-3">
                No active receipts available.
              </p>
            ) : (
              payments.slice(0, 15).map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 text-xs">
                    <div className="font-bold font-mono text-slate-900 dark:text-white">
                      {p.receiptNumber}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {p.customerName} · {p.accountNumber}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatINR(p.amount)} · {p.channel} · {p.timestamp}
                    </div>
                  </div>

                  {confirmingId === p.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        onReverseReceipt(p.id, actionType);
                        setActionFeedback(`${actionType} completed for ${p.receiptNumber}.`);
                        setConfirmingId(null);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#DE350B] text-white text-[11px] font-bold shrink-0"
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingId(p.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-red-200 text-[#DE350B] text-[11px] font-semibold shrink-0"
                    >
                      {actionType === 'Cancel Receipt' ? 'Cancel' : 'Reverse'}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
