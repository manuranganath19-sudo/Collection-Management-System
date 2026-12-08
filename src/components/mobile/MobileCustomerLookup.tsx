import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileText,
  IndianRupee,
  MapPin,
  Navigation,
  Phone,
  Search,
  User,
} from 'lucide-react';
import { LoanAccount, PaymentRecord } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';
import { MobileLob } from './MobileAuthAttendance';

interface MobileCustomerLookupProps {
  selectedLob: MobileLob;
  accounts: LoanAccount[];
  payments: PaymentRecord[];
  onProceedToIndividualCollection: (accountNumber: string) => void;
  onOpenCenterCollection?: () => void;
}

function computeInstallmentSummary(acc: LoanAccount, accountPaymentCount: number) {
  const totalInstallments = acc.lob === 'IL' ? 36 : 24;
  const emi = Math.max(1, acc.emiAmount);
  const remainingByBalance = Math.ceil(acc.outstandingBalance / emi);
  const pendingInstallments = Math.min(totalInstallments, Math.max(0, remainingByBalance));
  const basePaid = Math.max(0, totalInstallments - pendingInstallments);
  const paidInstallments = Math.min(totalInstallments, basePaid + (accountPaymentCount > 0 ? 0 : 0));
  const overdueInstallments = acc.dpd > 0 ? Math.max(1, Math.ceil(acc.dpd / 30)) : 0;
  const pendingEmiAmount = Math.max(0, acc.demandAmount - acc.collectedAmount);

  return {
    totalInstallments,
    paidInstallments,
    pendingInstallments,
    overdueInstallments,
    pendingEmiAmount,
  };
}

export function MobileCustomerLookup({
  selectedLob,
  accounts,
  payments,
  onProceedToIndividualCollection,
  onOpenCenterCollection,
}: MobileCustomerLookupProps) {
  const [clientQuery, setClientQuery] = useState('');
  const [accountQuery, setAccountQuery] = useState('');
  const [selectedAccountNum, setSelectedAccountNum] = useState<string | null>(null);

  const lobAccounts = useMemo(() => {
    const targetLob = selectedLob === 'Retail' ? 'IL' : selectedLob;
    const filtered = accounts.filter((a) => a.lob === targetLob);
    return filtered.length > 0 ? filtered : accounts;
  }, [accounts, selectedLob]);

  const matchingAccounts = useMemo(() => {
    return lobAccounts.filter((a) => {
      if (clientQuery.trim()) {
        const q = clientQuery.toLowerCase();
        const hit =
          a.customerName.toLowerCase().includes(q) ||
          a.clientId.toLowerCase().includes(q) ||
          a.customerId.toLowerCase().includes(q) ||
          a.phone.includes(q);
        if (!hit) return false;
      }
      if (accountQuery.trim()) {
        if (!a.accountNumber.toLowerCase().includes(accountQuery.toLowerCase())) {
          return false;
        }
      }
      return true;
    });
  }, [lobAccounts, clientQuery, accountQuery]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.accountNumber === selectedAccountNum) || null,
    [accounts, selectedAccountNum]
  );

  const selectedPayments = useMemo(() => {
    if (!selectedAccount) return [];
    return payments.filter((p) => p.accountNumber === selectedAccount.accountNumber);
  }, [payments, selectedAccount]);

  // DETAIL VIEW: Customer Details -> Loan Details -> No. of Installments -> Paid Installments -> Pending EMI Details
  if (selectedAccount) {
    const inst = computeInstallmentSummary(selectedAccount, selectedPayments.length);
    const paidPct = Math.round((inst.paidInstallments / Math.max(1, inst.totalInstallments)) * 100);

    return (
      <div className="space-y-3.5">
        <button
          type="button"
          onClick={() => setSelectedAccountNum(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052CC] dark:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Client &amp; Account Search
        </button>

        {/* 1. Customer Details */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400 flex items-center gap-1">
                <User className="w-3.5 h-3.5" />
                Customer Details
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                {selectedAccount.customerName}
              </h2>
              <div className="text-xs text-slate-500 font-mono">
                Client ID: {selectedAccount.clientId} · {selectedAccount.customerId}
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                selectedAccount.dpd > 0
                  ? 'bg-red-50 text-[#DE350B] dark:bg-red-950/40'
                  : 'bg-emerald-50 text-[#006644] dark:bg-emerald-950/40'
              }`}
            >
              {selectedAccount.dpd > 0 ? `${selectedAccount.dpd} DPD` : 'Regular'}
            </span>
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <a
                href={`tel:${selectedAccount.phone}`}
                className="inline-flex items-center gap-1.5 text-[#0052CC] dark:text-blue-400 font-semibold"
              >
                <Phone className="w-3.5 h-3.5" />
                {selectedAccount.phone}
              </a>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedAccount.lat},${selectedAccount.lng}&travelmode=two-wheeler`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#36B37E] font-semibold"
              >
                <Navigation className="w-3.5 h-3.5" />
                Navigate
              </a>
            </div>
            <div className="flex items-start gap-1.5 text-[11px] text-slate-500">
              <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
              <span>{selectedAccount.address}</span>
            </div>
            {selectedAccount.centerId && (
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Center: {selectedAccount.centerId} ({selectedAccount.centerName})
              </div>
            )}
          </div>
        </div>

        {/* 2. Loan Details */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            Loan Details
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[10px] text-slate-500">Account Number</div>
              <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {selectedAccount.accountNumber}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[10px] text-slate-500">LOB / Product</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                {selectedAccount.lob === 'IL' ? 'Retail' : selectedAccount.lob} · {selectedAccount.productType}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[10px] text-slate-500">Outstanding Balance</div>
              <div className="font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatINR(selectedAccount.outstandingBalance)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[10px] text-slate-500">Monthly EMI</div>
              <div className="font-bold tabular-nums text-[#0052CC] dark:text-blue-400 mt-0.5">
                {formatINR(selectedAccount.emiAmount)}
              </div>
            </div>
          </div>
        </div>

        {/* 3. No. of Installments & Paid Installments */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400 flex items-center gap-1">
            <CreditCard className="w-3.5 h-3.5" />
            Installment Schedule Summary
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[10px] text-slate-500">No. of Installments</div>
              <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {inst.totalInstallments}
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 p-2.5">
              <div className="text-[10px] text-slate-500">Paid Installments</div>
              <div className="text-lg font-bold tabular-nums text-[#36B37E] mt-0.5">
                {inst.paidInstallments}
              </div>
            </div>
            <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 p-2.5">
              <div className="text-[10px] text-slate-500">Pending EMIs</div>
              <div className="text-lg font-bold tabular-nums text-[#D97706] dark:text-amber-400 mt-0.5">
                {inst.pendingInstallments}
              </div>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-500 mb-1">
              <span>Repayment Progress</span>
              <span className="font-bold text-slate-900 dark:text-white">{paidPct}% Paid</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-[#36B37E]" style={{ width: `${paidPct}%` }} />
            </div>
          </div>
        </div>

        {/* 4. Pending EMI Details */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#DE350B] flex items-center gap-1">
            <CalendarClock className="w-3.5 h-3.5" />
            Pending EMI Details
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Current Cycle Demand</span>
              <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                {formatINR(selectedAccount.demandAmount)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Collected This Cycle</span>
              <span className="font-bold tabular-nums text-[#36B37E]">
                {formatINR(selectedAccount.collectedAmount)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Pending EMI Amount Now</span>
              <span className="font-bold tabular-nums text-[#DE350B]">
                {formatINR(inst.pendingEmiAmount)}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Overdue Installments</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {inst.overdueInstallments > 0
                  ? `${inst.overdueInstallments} EMI(s) (${selectedAccount.dpd} days past due)`
                  : 'None (0 DPD)'}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Last Payment Date</span>
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                {selectedAccount.lastPaymentDate}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onProceedToIndividualCollection(selectedAccount.accountNumber)}
            className="w-full mt-2 py-3 rounded-xl bg-[#0052CC] hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
          >
            <IndianRupee className="w-4 h-4" />
            Proceed to Individual Collection
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // LIST VIEW: View Client Search + Account Search
  return (
    <div className="space-y-3.5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
              Customer Search &amp; Account Lookup ({selectedLob})
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Client &amp; Loan Account Lookup
            </h2>
          </div>
          {selectedLob === 'MFI' && onOpenCenterCollection && (
            <button
              type="button"
              onClick={onOpenCenterCollection}
              className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0052CC] dark:text-blue-400 text-[11px] font-bold shrink-0"
            >
              Centerwise →
            </button>
          )}
        </div>

        {/* View Client Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={clientQuery}
            onChange={(e) => setClientQuery(e.target.value)}
            placeholder="View Client Search (Name, Client ID, Mobile)..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        {/* Account Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={accountQuery}
            onChange={(e) => setAccountQuery(e.target.value)}
            placeholder="Account Search (Loan Account Number)..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Matching Customer & Loan Cards */}
      <div className="space-y-2.5">
        {matchingAccounts.slice(0, 30).map((acc) => {
          const inst = computeInstallmentSummary(acc, 0);
          return (
            <button
              key={acc.accountNumber}
              type="button"
              onClick={() => setSelectedAccountNum(acc.accountNumber)}
              className="w-full text-left bg-white dark:bg-slate-900 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 hover:border-[#0052CC] transition-colors space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {acc.customerName}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {acc.accountNumber} · {acc.clientId}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold tabular-nums text-[#0052CC] dark:text-blue-400">
                    EMI {formatINR(acc.emiAmount)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    O/S {formatINR(acc.outstandingBalance)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[10px]">
                <div>
                  <span className="text-slate-400">Total:</span>{' '}
                  <strong className="text-slate-700 dark:text-slate-200">{inst.totalInstallments}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Paid:</span>{' '}
                  <strong className="text-[#36B37E]">{inst.paidInstallments}</strong>
                </div>
                <div className="text-right">
                  <span className="text-slate-400">Pending:</span>{' '}
                  <strong className="text-[#DE350B]">{inst.pendingInstallments} EMIs</strong>
                </div>
              </div>
            </button>
          );
        })}

        {matchingAccounts.length === 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 text-center text-xs text-slate-500 border border-slate-200 dark:border-slate-800 space-y-1">
            <CheckCircle2 className="w-6 h-6 text-slate-400 mx-auto" />
            <p>No matching customer or loan account found.</p>
          </div>
        )}
      </div>
    </div>
  );
}
