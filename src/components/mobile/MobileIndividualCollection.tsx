import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Handshake,
  IndianRupee,
  Navigation,
  Phone,
  RotateCcw,
  Search,
  UserCog,
  Wallet,
} from 'lucide-react';
import { FieldOfficer, LoanAccount, PaymentChannel, PaymentRecord } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';
import { MobileLob } from './MobileAuthAttendance';

interface MobileIndividualCollectionProps {
  officer: FieldOfficer;
  selectedLob: MobileLob;
  accounts: LoanAccount[];
  payments: PaymentRecord[];
  isOnline: boolean;
  onCollectPayment: (args: {
    account: LoanAccount;
    amount: number;
    channel: PaymentChannel;
    referenceId: string;
    remarks: string;
  }) => Promise<string | void>;
  onUpdateCustomer: (
    customerId: string,
    patch: { phone?: string; address?: string; photoLabel?: string }
  ) => void;
  onRaiseOts: (req: { accountNumber: string; proposedAmount: number; reason: string }) => void;
  onReverseReceipt: (paymentId: string, reason: string) => void;
  preselectedAccountNumber?: string | null;
  onClearPreselectedAccount?: () => void;
  onReceiptGenerated?: (receipt: {
    receiptNumber: string;
    customerName: string;
    accountNumber: string;
    amount: number;
    channel: string;
    time: string;
    referenceId: string;
  }) => void;
}

type LoanActionStep = 'collect' | 'update' | 'ots' | 'receipt' | 'reversal';

export function MobileIndividualCollection({
  officer,
  selectedLob,
  accounts,
  payments,
  isOnline,
  onCollectPayment,
  onUpdateCustomer,
  onRaiseOts,
  onReverseReceipt,
  preselectedAccountNumber,
  onClearPreselectedAccount,
  onReceiptGenerated,
}: MobileIndividualCollectionProps) {
  // Search & Filter Controls (Client Wise Search, Account Wise Search, Date Wise Filter)
  const [clientQuery, setClientQuery] = useState('');
  const [accountQuery, setAccountQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'OVERDUE' | 'CUSTOM'>('ALL');
  const [customDate, setCustomDate] = useState('2026-12-07');

  const [selectedAccountNum, setSelectedAccountNum] = useState<string | null>(null);
  const [actionStep, setActionStep] = useState<LoanActionStep>('collect');

  // Cash vs Digital Collection state
  const [collectionMode, setCollectionMode] = useState<'Cash' | 'Digital'>('Cash');
  const [digitalChannel, setDigitalChannel] = useState<PaymentChannel>('UPI');
  const [payAmount, setPayAmount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payRemarks, setPayRemarks] = useState('');

  // Customer Details Update state
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPhoto, setEditPhoto] = useState('');

  // OTS Processing state
  const [otsAmount, setOtsAmount] = useState('');
  const [otsReason, setOtsReason] = useState('Medical / Family Hardship');

  // Generated Receipt Preview state
  const [latestReceipt, setLatestReceipt] = useState<{
    receiptNumber: string;
    customerName: string;
    accountNumber: string;
    amount: number;
    channel: string;
    time: string;
    referenceId: string;
  } | null>(null);

  // Reversal state
  const [reversalReason, setReversalReason] = useState('Duplicate Posting');
  const [reversingId, setReversingId] = useState<string | null>(null);

  // Filter accounts by active LOB (MFI -> MFI, Retail -> IL, DCL -> DCL) + 3 search controls
  const lobMappedAccounts = useMemo(() => {
    const targetLob = selectedLob === 'Retail' ? 'IL' : selectedLob;
    const byLob = accounts.filter((a) => a.lob === targetLob);
    return byLob.length > 0 ? byLob : accounts;
  }, [accounts, selectedLob]);

  const filteredAccounts = useMemo(() => {
    return lobMappedAccounts.filter((a) => {
      if (clientQuery.trim()) {
        const q = clientQuery.toLowerCase();
        const matchClient =
          a.customerName.toLowerCase().includes(q) ||
          a.clientId.toLowerCase().includes(q) ||
          a.customerId.toLowerCase().includes(q) ||
          a.phone.includes(q);
        if (!matchClient) return false;
      }
      if (accountQuery.trim()) {
        if (!a.accountNumber.toLowerCase().includes(accountQuery.toLowerCase())) return false;
      }
      if (dateFilter === 'OVERDUE' && a.dpd <= 0) return false;
      if (dateFilter === 'TODAY' && a.collectionStatus === 'Paid') return false;
      if (dateFilter === 'CUSTOM' && customDate && a.lastPaymentDate && a.lastPaymentDate > customDate) {
        return false;
      }
      return true;
    });
  }, [lobMappedAccounts, clientQuery, accountQuery, dateFilter, customDate]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.accountNumber === selectedAccountNum) || null,
    [accounts, selectedAccountNum]
  );

  const accountPayments = useMemo(() => {
    if (!selectedAccount) return [];
    return payments.filter((p) => p.accountNumber === selectedAccount.accountNumber);
  }, [payments, selectedAccount]);

  const openLoanDetail = (acc: LoanAccount) => {
    setSelectedAccountNum(acc.accountNumber);
    setActionStep('collect');
    setPayAmount(String(acc.emiAmount));
    setPayRef('');
    setPayRemarks('');
    setEditPhone(acc.phone);
    setEditAddress(acc.address);
    setEditPhoto('');
    setOtsAmount(String(Math.round(acc.outstandingBalance * 0.72)));
    setLatestReceipt(null);
  };

  useEffect(() => {
    if (!preselectedAccountNumber) return;
    const found = accounts.find((a) => a.accountNumber === preselectedAccountNumber);
    if (found) {
      openLoanDetail(found);
      onClearPreselectedAccount?.();
    }
  }, [preselectedAccountNumber, accounts, onClearPreselectedAccount]);

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    const channel: PaymentChannel = collectionMode === 'Cash' ? 'Cash' : digitalChannel;
    const refId = payRef.trim() || `${channel.toUpperCase().slice(0, 3)}${Date.now().toString().slice(-6)}`;
    const rcp = await onCollectPayment({
      account: selectedAccount,
      amount: amt,
      channel,
      referenceId: refId,
      remarks: payRemarks.trim() || `${collectionMode} Collection (${selectedLob})`,
    });
    const generated = {
      receiptNumber: rcp || `OFF-RCP-${Date.now().toString().slice(-5)}`,
      customerName: selectedAccount.customerName,
      accountNumber: selectedAccount.accountNumber,
      amount: amt,
      channel,
      time: new Date().toLocaleString('en-IN', { hour12: true }),
      referenceId: refId,
    };
    setLatestReceipt(generated);
    onReceiptGenerated?.(generated);
    setActionStep('receipt');
  };

  const handleCustomerUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    onUpdateCustomer(selectedAccount.customerId, {
      phone: editPhone.trim(),
      address: editAddress.trim(),
      photoLabel: editPhoto || undefined,
    });
  };

  const handleOtsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    const proposed = Number(otsAmount);
    if (!proposed || proposed <= 0) return;
    onRaiseOts({
      accountNumber: selectedAccount.accountNumber,
      proposedAmount: proposed,
      reason: otsReason,
    });
  };

  // SCREEN B: SELECTED LOAN DETAILS + 5 WORKFLOW ACTIONS
  if (selectedAccount) {
    const waiverPct = Math.max(
      0,
      Math.round(
        ((selectedAccount.outstandingBalance - (Number(otsAmount) || 0)) /
          Math.max(1, selectedAccount.outstandingBalance)) *
          100
      )
    );

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedAccountNum(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052CC] dark:text-blue-400"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search List
        </button>

        {/* View Loan Details & Outstanding Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
                Loan Details &amp; Outstanding ({selectedAccount.lob})
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                {selectedAccount.customerName}
              </h2>
              <div className="text-xs text-slate-500 font-mono">
                Acc: {selectedAccount.accountNumber} · Client: {selectedAccount.clientId}
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                selectedAccount.dpd > 0
                  ? 'bg-red-50 text-[#DE350B] dark:bg-red-950/40'
                  : 'bg-emerald-50 text-[#006644] dark:bg-emerald-950/40'
              }`}
            >
              {selectedAccount.dpd > 0 ? `${selectedAccount.dpd} DPD` : 'Current'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[10px] text-slate-500">Outstanding</div>
              <div className="text-xs font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatINR(selectedAccount.outstandingBalance)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[10px] text-slate-500">EMI Due</div>
              <div className="text-xs font-bold tabular-nums text-[#0052CC] dark:text-blue-400 mt-0.5">
                {formatINR(selectedAccount.emiAmount)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
              <div className="text-[10px] text-slate-500">Collected</div>
              <div className="text-xs font-bold tabular-nums text-[#36B37E] mt-0.5">
                {formatINR(selectedAccount.collectedAmount)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            <a href={`tel:${selectedAccount.phone}`} className="inline-flex items-center gap-1 text-[#0052CC] font-semibold">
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
        </div>

        {/* 5 Action Pills Matching Flowchart Sequence */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'collect', label: 'Collect', icon: IndianRupee },
              { id: 'update', label: 'Update KYC', icon: UserCog },
              { id: 'ots', label: 'OTS', icon: Handshake },
              { id: 'receipt', label: 'Receipt', icon: FileCheck2 },
              { id: 'reversal', label: 'Reversal', icon: RotateCcw },
            ] as const
          ).map((step) => {
            const Icon = step.icon;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setActionStep(step.id)}
                className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                  actionStep === step.id
                    ? 'bg-[#0052CC] text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {step.label}
              </button>
            );
          })}
        </div>

        {/* ACTION 1: CASH COLLECTION / DIGITAL COLLECTION */}
        {actionStep === 'collect' && (
          <form
            onSubmit={handleCollectSubmit}
            className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3.5"
          >
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCollectionMode('Cash')}
                className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  collectionMode === 'Cash'
                    ? 'bg-[#0052CC] text-white border-[#0052CC]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Wallet className="w-4 h-4" />
                Cash Collection
              </button>
              <button
                type="button"
                onClick={() => setCollectionMode('Digital')}
                className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  collectionMode === 'Digital'
                    ? 'bg-[#36B37E] text-white border-[#36B37E]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                Digital Collection
              </button>
            </div>

            {collectionMode === 'Digital' && (
              <div className="grid grid-cols-3 gap-1.5">
                {(['UPI', 'QR', 'Bank Transfer'] as PaymentChannel[]).map((ch) => (
                  <button
                    type="button"
                    key={ch}
                    onClick={() => setDigitalChannel(ch)}
                    className={`py-2 rounded-lg text-xs font-semibold border ${
                      digitalChannel === ch
                        ? 'bg-emerald-50 border-[#36B37E] text-[#006644] dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Collection Amount (₹)
              </label>
              <input
                type="number"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full px-3 py-2.5 text-base font-bold tabular-nums rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            {collectionMode === 'Digital' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  UTR / Transaction Reference
                </label>
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Enter UPI / Bank Ref ID"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Remarks
              </label>
              <input
                value={payRemarks}
                onChange={(e) => setPayRemarks(e.target.value)}
                placeholder="EMI paid by customer"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#36B37E] hover:bg-emerald-600 text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isOnline ? 'Collect & Generate Receipt' : 'Save Collection Offline'}
            </button>
          </form>
        )}

        {/* ACTION 2: CUSTOMER DETAILS UPDATE (Mobile Number, Address, Image) */}
        {actionStep === 'update' && (
          <form
            onSubmit={handleCustomerUpdate}
            className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3.5"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Customer Details Update
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mobile Number
              </label>
              <input
                type="tel"
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Address
              </label>
              <textarea
                rows={2}
                required
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Customer / House Image
              </label>
              <label className="w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                <Camera className="w-4 h-4 text-[#0052CC]" />
                <span>{editPhoto ? `Image: ${editPhoto}` : 'Capture / Upload Customer Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setEditPhoto(f.name);
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0052CC] text-white text-xs font-bold"
            >
              Save Customer Details
            </button>
          </form>
        )}

        {/* ACTION 3: OTS PROCESSING */}
        {actionStep === 'ots' && (
          <form
            onSubmit={handleOtsSubmit}
            className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3.5"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                OTS Processing (One-Time Settlement)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Current Outstanding: <strong>{formatINR(selectedAccount.outstandingBalance)}</strong>
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Proposed Settlement Amount (₹)
              </label>
              <input
                type="number"
                required
                min={500}
                max={selectedAccount.outstandingBalance}
                value={otsAmount}
                onChange={(e) => setOtsAmount(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-bold tabular-nums rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
              <div className="text-[11px] text-[#0052CC] dark:text-blue-400 font-semibold mt-1">
                Calculated Waiver: {waiverPct}%
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                OTS Reason
              </label>
              <select
                value={otsReason}
                onChange={(e) => setOtsReason(e.target.value)}
                className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="Medical / Family Hardship">Medical / Family Hardship</option>
                <option value="Crop / Business Loss">Crop / Business Loss</option>
                <option value="Long-Term Overdue Recovery">Long-Term Overdue Recovery</option>
                <option value="Borrower Willing to Close Full">Borrower Willing to Close Full</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0052CC] text-white text-xs font-bold"
            >
              Submit OTS Request for Manager Approval
            </button>
          </form>
        )}

        {/* ACTION 4: RECEIPT GENERATION */}
        {actionStep === 'receipt' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Receipt Generation
            </h3>

            {latestReceipt ? (
              <div className="rounded-xl border-2 border-dashed border-[#36B37E] bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2 text-xs">
                <div className="text-center border-b border-emerald-200 dark:border-emerald-800 pb-2">
                  <div className="font-bold text-slate-900 dark:text-white">
                    IIFL SAMASTA FINANCE LTD.
                  </div>
                  <div className="text-[11px] text-[#006644] dark:text-emerald-300 font-semibold">
                    PAYMENT RECEIPT · {latestReceipt.receiptNumber}
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {latestReceipt.customerName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Account:</span>
                  <span className="font-mono font-semibold">{latestReceipt.accountNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid:</span>
                  <span className="font-bold text-sm text-[#36B37E]">
                    {formatINR(latestReceipt.amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Mode / Ref:</span>
                  <span className="font-medium">
                    {latestReceipt.channel} ({latestReceipt.referenceId})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Collected By:</span>
                  <span className="font-medium">{officer.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Date &amp; Time:</span>
                  <span className="font-mono text-[11px]">{latestReceipt.time}</span>
                </div>
              </div>
            ) : accountPayments.length > 0 ? (
              <div className="space-y-2">
                {accountPayments.slice(0, 5).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-xs flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold font-mono text-[#0052CC] dark:text-blue-400">
                        {p.receiptNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {p.timestamp} · {p.channel}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold tabular-nums text-[#36B37E]">{formatINR(p.amount)}</div>
                      <div className="text-[10px] text-slate-400">{p.receiptStatus}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No receipts generated for this loan yet. Collect Cash or Digital payment first to generate an instant receipt.
              </p>
            )}
          </div>
        )}

        {/* ACTION 5: RECEIPT REVERSAL / DUPLICATE POSTING CORRECTION */}
        {actionStep === 'reversal' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Receipt Reversal / Duplicate Posting Correction
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Reverse a duplicate or wrong receipt and automatically restore the customer&apos;s loan balance.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Correction Reason
              </label>
              <select
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="Duplicate Posting">Duplicate Posting</option>
                <option value="Wrong Amount Entered">Wrong Amount Entered</option>
                <option value="Wrong Customer Account">Wrong Customer Account</option>
                <option value="UPI / Digital Transaction Failed">UPI / Digital Transaction Failed</option>
              </select>
            </div>

            {accountPayments.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No active receipts on this account to reverse.
              </p>
            ) : (
              <div className="space-y-2">
                {accountPayments.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="text-xs">
                      <div className="font-bold font-mono text-slate-900 dark:text-white">
                        {p.receiptNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatINR(p.amount)} · {p.channel} · {p.timestamp}
                      </div>
                    </div>
                    {reversingId === p.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onReverseReceipt(p.id, reversalReason);
                          setReversingId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#DE350B] text-white text-[11px] font-bold"
                      >
                        Confirm Reverse
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReversingId(p.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-red-200 text-[#DE350B] text-[11px] font-semibold"
                      >
                        Reverse
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // SCREEN A: INDIVIDUAL SEARCH & DATE FILTER LIST
  return (
    <div className="space-y-3.5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
            Individual Collection ({selectedLob})
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Search Client or Loan Account
          </h2>
        </div>

        {/* Client Wise Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={clientQuery}
            onChange={(e) => setClientQuery(e.target.value)}
            placeholder="Client Wise Search (Name, Client ID, Mobile)..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        {/* Account Wise Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={accountQuery}
            onChange={(e) => setAccountQuery(e.target.value)}
            placeholder="Account Wise Search (Loan Account Number)..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        {/* Date Wise Filter */}
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {(
              [
                { id: 'ALL', label: 'All' },
                { id: 'TODAY', label: 'Due' },
                { id: 'OVERDUE', label: 'Overdue' },
                { id: 'CUSTOM', label: 'Date' },
              ] as const
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDateFilter(d.id)}
                className={`py-1.5 text-[11px] font-semibold rounded-lg ${
                  dateFilter === d.id
                    ? 'bg-white dark:bg-slate-900 text-[#0052CC] dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          {dateFilter === 'CUSTOM' && (
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* Matching Loans List */}
      <div className="space-y-2.5">
        {filteredAccounts.slice(0, 30).map((acc) => (
          <button
            key={acc.accountNumber}
            type="button"
            onClick={() => openLoanDetail(acc)}
            className="w-full text-left bg-white dark:bg-slate-900 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 hover:border-[#0052CC] transition-colors space-y-1.5"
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
                <div className="text-sm font-bold tabular-nums text-[#0052CC] dark:text-blue-400">
                  {formatINR(acc.emiAmount)}
                </div>
                <div className="text-[10px] text-slate-400">
                  O/S {formatINR(acc.outstandingBalance)}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">{acc.phone}</span>
              <span
                className={`font-semibold ${
                  acc.collectionStatus === 'Paid'
                    ? 'text-[#36B37E]'
                    : acc.dpd > 0
                    ? 'text-[#DE350B]'
                    : 'text-[#FFAB00]'
                }`}
              >
                {acc.collectionStatus} {acc.dpd > 0 ? `(${acc.dpd}d)` : ''}
              </span>
            </div>
          </button>
        ))}

        {filteredAccounts.length === 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-xl p-6 text-center text-xs text-slate-500 border border-slate-200 dark:border-slate-800">
            No matching loans found. Try clearing your Client or Account search.
          </div>
        )}
      </div>
    </div>
  );
}
