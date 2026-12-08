import React, { useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  Camera,
  CheckCircle2,
  HeartHandshake,
  Landmark,
  Navigation,
  Search,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Branch,
  FieldOfficer,
  LeadRecord,
  LoanAccount,
  LobType,
  PaymentRecord,
} from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';

type LeadCategory = 'New Lead' | 'Interested Lead' | 'Pre-Approved Lead' | 'Existing Customer';

interface MobileCommonActivitiesProps {
  officer: FieldOfficer;
  branch?: Branch;
  accounts: LoanAccount[];
  payments: PaymentRecord[];
  leads: LeadRecord[];
  onCaptureLead: (args: {
    customerName: string;
    phone: string;
    lob: LobType;
    amount: number;
    category: LeadCategory;
    remarks: string;
  }) => void;
  onRecordDeposit: (bcPointName: string, amount: number, referenceId: string) => void;
  onUpdateCustomer: (
    customerId: string,
    patch: { phone?: string; address?: string; photoLabel?: string }
  ) => void;
  onMarkDemise: (accountNumber: string, dateOfDemise: string, remarks: string) => void;
  monitoringContent?: React.ReactNode;
}

export function MobileCommonActivities({
  officer,
  branch,
  accounts,
  payments,
  leads,
  onCaptureLead,
  onRecordDeposit,
  onUpdateCustomer,
  onMarkDemise,
  monitoringContent,
}: MobileCommonActivitiesProps) {
  const [subTab, setSubTab] = useState<'leads' | 'bc' | 'maintenance' | 'monitoring'>('leads');

  // 1. Lead Generation (4 explicit types from Mermaid chart)
  const [leadCategory, setLeadCategory] = useState<LeadCategory>('New Lead');
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadLob, setLeadLob] = useState<LobType>('MFI');
  const [leadAmount, setLeadAmount] = useState('50000');
  const [leadRemarks, setLeadRemarks] = useState('');

  // 2. BC Points & Deposits (Nearest BC Point Navigation + Deposit Collection Amount + Center Wise Deposit Tracking)
  const baseLat = branch?.lat || officer.currentLat || 12.92;
  const baseLng = branch?.lng || officer.currentLng || 77.61;
  const bcPoints = useMemo(
    () => [
      {
        id: 'BC-01',
        name: `${branch?.name || 'Branch'} Cash Counter`,
        type: 'IIFL Samasta Branch',
        distanceKm: 1.4,
        timings: '9:30 AM – 5:30 PM',
        lat: baseLat,
        lng: baseLng,
      },
      {
        id: 'BC-02',
        name: 'Airtel Payments Bank BC Point',
        type: 'Authorized BC Agent',
        distanceKm: 2.8,
        timings: '9:00 AM – 8:00 PM',
        lat: Number((baseLat + 0.014).toFixed(5)),
        lng: Number((baseLng + 0.011).toFixed(5)),
      },
      {
        id: 'BC-03',
        name: 'Fino / SBI Kiosk Cash Deposit',
        type: 'Partner BC Point',
        distanceKm: 4.1,
        timings: '10:00 AM – 7:00 PM',
        lat: Number((baseLat - 0.018).toFixed(5)),
        lng: Number((baseLng + 0.016).toFixed(5)),
      },
    ],
    [branch?.name, baseLat, baseLng]
  );

  const pendingCashPayments = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.officerId === officer.id &&
          p.channel === 'Cash' &&
          p.depositStatus === 'Pending Deposit'
      ),
    [payments, officer.id]
  );
  const cashInHand = pendingCashPayments.reduce((s, p) => s + p.amount, 0);

  // Center Wise Deposit Tracking (NEW in updated Mermaid diagram)
  const centerWiseDeposits = useMemo(() => {
    const accountCenterMap = new Map<string, { centerId: string; centerName: string }>();
    accounts.forEach((a) => {
      if (a.centerId) {
        accountCenterMap.set(a.accountNumber, {
          centerId: a.centerId,
          centerName: a.centerName || a.centerId,
        });
      }
    });

    const summaryMap = new Map<
      string,
      {
        centerId: string;
        centerName: string;
        totalCash: number;
        depositedCash: number;
        pendingCash: number;
        receiptCount: number;
      }
    >();

    // Seed with officer's MFI centers so tracking always shows centers even before cash is collected
    accounts.forEach((a) => {
      if (a.centerId && !summaryMap.has(a.centerId)) {
        summaryMap.set(a.centerId, {
          centerId: a.centerId,
          centerName: a.centerName || a.centerId,
          totalCash: 0,
          depositedCash: 0,
          pendingCash: 0,
          receiptCount: 0,
        });
      }
    });

    payments
      .filter((p) => p.officerId === officer.id && p.channel === 'Cash')
      .forEach((p) => {
        const meta = accountCenterMap.get(p.accountNumber) || {
          centerId: 'INDIVIDUAL',
          centerName: 'Individual / Non-Center Cash',
        };
        const existing = summaryMap.get(meta.centerId) || {
          centerId: meta.centerId,
          centerName: meta.centerName,
          totalCash: 0,
          depositedCash: 0,
          pendingCash: 0,
          receiptCount: 0,
        };
        existing.totalCash += p.amount;
        existing.receiptCount += 1;
        if (p.depositStatus === 'Deposited') {
          existing.depositedCash += p.amount;
        } else {
          existing.pendingCash += p.amount;
        }
        summaryMap.set(meta.centerId, existing);
      });

    return Array.from(summaryMap.values()).sort((a, b) => b.pendingCash - a.pendingCash || a.centerId.localeCompare(b.centerId));
  }, [accounts, payments, officer.id]);

  const [selectedBc, setSelectedBc] = useState(bcPoints[0].name);
  const [depositAmount, setDepositAmount] = useState(String(cashInHand || 5000));
  const [depositRef, setDepositRef] = useState('');

  // 3. Client Maintenance
  const [clientSearch, setClientSearch] = useState('');
  const [maintAccNum, setMaintAccNum] = useState(accounts[0]?.accountNumber || '');
  const activeMaintAcc = useMemo(
    () => accounts.find((a) => a.accountNumber === maintAccNum) || accounts[0],
    [accounts, maintAccNum]
  );
  const [maintPhone, setMaintPhone] = useState(activeMaintAcc?.phone || '');
  const [maintAddress, setMaintAddress] = useState(activeMaintAcc?.address || '');
  const [maintPhoto, setMaintPhoto] = useState('');
  const [demiseDate, setDemiseDate] = useState('2026-12-06');
  const [demiseNote, setDemiseNote] = useState('');
  const [showDemiseBox, setShowDemiseBox] = useState(false);

  const filteredMaintAccounts = useMemo(() => {
    if (!clientSearch.trim()) return accounts.slice(0, 30);
    const q = clientSearch.toLowerCase();
    return accounts
      .filter(
        (a) =>
          a.customerName.toLowerCase().includes(q) ||
          a.accountNumber.toLowerCase().includes(q) ||
          a.phone.includes(q)
      )
      .slice(0, 30);
  }, [accounts, clientSearch]);

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || !leadPhone.trim()) return;
    onCaptureLead({
      customerName: leadName.trim(),
      phone: leadPhone.trim(),
      lob: leadLob,
      amount: Number(leadAmount) || 40000,
      category: leadCategory,
      remarks: leadRemarks.trim() || `${leadCategory} logged via Mobile App`,
    });
    setLeadName('');
    setLeadPhone('');
    setLeadRemarks('');
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depositAmount);
    if (!amt || amt <= 0) return;
    onRecordDeposit(selectedBc, amt, depositRef.trim() || `BC-${Date.now().toString().slice(-6)}`);
    setDepositRef('');
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation matching Activities branches: Leads, BC & Deposits, Client Maint., Monitoring & Tracking */}
      <div className="grid grid-cols-4 gap-1 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl">
        {(
          [
            { id: 'leads', label: 'Leads', icon: UserPlus },
            { id: 'bc', label: 'BC & Dep.', icon: Landmark },
            { id: 'maintenance', label: 'Client', icon: UserCog },
            { id: 'monitoring', label: 'Track/FOS', icon: Activity },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`py-2 px-1 text-[11px] font-semibold rounded-lg flex items-center justify-center gap-1 ${
                subTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-[#0052CC] dark:text-blue-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. LEAD GENERATION (New / Interested / Pre-Approved / Existing Customer) */}
      {subTab === 'leads' && (
        <div className="space-y-4">
          <form
            onSubmit={handleLeadSubmit}
            className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3.5"
          >
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
                Common Modules · Lead Generation
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Capture Field Lead
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                ['New Lead', 'Interested Lead', 'Pre-Approved Lead', 'Existing Customer'] as LeadCategory[]
              ).map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setLeadCategory(cat)}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-semibold transition-colors ${
                    leadCategory === cat
                      ? 'bg-[#0052CC] text-white border-[#0052CC]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              required
              value={leadName}
              onChange={(e) => setLeadName(e.target.value)}
              placeholder="Customer Full Name *"
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
            <input
              required
              type="tel"
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
              placeholder="Mobile Number *"
              className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={leadLob}
                onChange={(e) => setLeadLob(e.target.value as LobType)}
                className="px-3 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="MFI">MFI Group Loan</option>
                <option value="IL">Retail / IL Loan</option>
                <option value="DCL">DCL Top-up</option>
              </select>
              <input
                type="number"
                value={leadAmount}
                onChange={(e) => setLeadAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="px-3 py-2.5 text-xs font-bold tabular-nums rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <input
              value={leadRemarks}
              onChange={(e) => setLeadRemarks(e.target.value)}
              placeholder="Notes (optional)"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0052CC] text-white text-xs font-bold"
            >
              Save {leadCategory}
            </button>
          </form>

          {/* Recent Officer Leads */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Recent Leads ({leads.length})
            </h3>
            {leads.slice(0, 5).map((l) => (
              <div
                key={l.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 p-2.5 text-xs flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{l.customerName}</div>
                  <div className="text-[11px] text-slate-500">
                    {l.productInterest} · {formatINR(l.requestedAmount)} · {l.phone}
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#0052CC] dark:text-blue-400">
                  {l.stage}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. BC POINTS & DEPOSITS (Nearest BC Point Navigation + Deposit Collection Amount + Center Wise Deposit Tracking) */}
      {subTab === 'bc' && (
        <div className="space-y-4">
          {/* Deposit Collection Amount */}
          <form
            onSubmit={handleDepositSubmit}
            className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
                  BC Points &amp; Deposits
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Deposit Collection Amount
                </h2>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-500">Cash in Hand</div>
                <div className="text-sm font-bold tabular-nums text-[#DE350B]">
                  {formatINR(cashInHand)}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select BC Point / Branch Counter
              </label>
              <select
                value={selectedBc}
                onChange={(e) => setSelectedBc(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                {bcPoints.map((bc) => (
                  <option key={bc.id} value={bc.name}>
                    {bc.name} ({bc.distanceKm} KM)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Deposit Amount (₹)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-bold tabular-nums rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Slip / Reference #
                </label>
                <input
                  value={depositRef}
                  onChange={(e) => setDepositRef(e.target.value)}
                  placeholder="BC-SLIP-102"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#36B37E] text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirm Cash Deposit at BC Point
            </button>
          </form>

          {/* Center Wise Deposit Tracking (NEW!) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#0052CC]" />
              Center Wise Deposit Tracking
            </h3>
            <div className="space-y-2">
              {centerWiseDeposits.slice(0, 8).map((row) => (
                <div
                  key={row.centerId}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {row.centerId} · {row.centerName}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {row.receiptCount} cash receipt(s)
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                        row.pendingCash > 0
                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                          : 'bg-emerald-50 text-[#006644] dark:bg-emerald-950/40 dark:text-emerald-300'
                      }`}
                    >
                      {row.pendingCash > 0 ? 'Pending Deposit' : 'All Deposited'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-slate-400">Cash:</span>{' '}
                      <strong className="tabular-nums text-slate-900 dark:text-white">
                        {formatINR(row.totalCash)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Dep:</span>{' '}
                      <strong className="tabular-nums text-[#36B37E]">
                        {formatINR(row.depositedCash)}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400">Pend:</span>{' '}
                      <strong className="tabular-nums text-[#DE350B]">
                        {formatINR(row.pendingCash)}
                      </strong>
                    </div>
                  </div>
                  {row.pendingCash > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDepositAmount(String(row.pendingCash));
                        setDepositRef(`${row.centerId}-DEP`);
                      }}
                      className="w-full py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0052CC] dark:text-blue-400 text-[11px] font-bold"
                    >
                      Load {formatINR(row.pendingCash)} into Deposit Form
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Nearest BC Point Navigation */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#0052CC]" />
              Nearest BC Point Navigation
            </h3>
            {bcPoints.map((bc) => (
              <div
                key={bc.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {bc.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {bc.type} · {bc.distanceKm} KM · {bc.timings}
                  </div>
                </div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${bc.lat},${bc.lng}&travelmode=two-wheeler`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0052CC] text-white text-[11px] font-semibold shrink-0"
                >
                  <Navigation className="w-3 h-3" />
                  Navigate
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. CLIENT MAINTENANCE */}
      {subTab === 'maintenance' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3.5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
              Common Modules
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Client Maintenance
            </h2>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              placeholder="Search customer to maintain..."
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <select
            value={activeMaintAcc?.accountNumber || ''}
            onChange={(e) => {
              setMaintAccNum(e.target.value);
              const found = accounts.find((a) => a.accountNumber === e.target.value);
              if (found) {
                setMaintPhone(found.phone);
                setMaintAddress(found.address);
              }
            }}
            className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
          >
            {filteredMaintAccounts.map((a) => (
              <option key={a.accountNumber} value={a.accountNumber}>
                {a.customerName} ({a.accountNumber})
              </option>
            ))}
          </select>

          {activeMaintAcc && (
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Updated Mobile Number
                </label>
                <input
                  type="tel"
                  value={maintPhone}
                  onChange={(e) => setMaintPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Updated Address
                </label>
                <textarea
                  rows={2}
                  value={maintAddress}
                  onChange={(e) => setMaintAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <label className="w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                <Camera className="w-4 h-4 text-[#0052CC]" />
                <span>{maintPhoto ? `Photo: ${maintPhoto}` : 'Capture KYC / House Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setMaintPhoto(f.name);
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  onUpdateCustomer(activeMaintAcc.customerId, {
                    phone: maintPhone.trim(),
                    address: maintAddress.trim(),
                    photoLabel: maintPhoto || undefined,
                  })
                }
                className="w-full py-2.5 rounded-xl bg-[#0052CC] text-white text-xs font-bold"
              >
                Update Client Record
              </button>

              {/* Optional Demise Reporting under Client Maintenance */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDemiseBox((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DE350B]"
                >
                  <HeartHandshake className="w-3.5 h-3.5" />
                  {showDemiseBox ? 'Hide Demise Reporting' : 'Report Customer Demise'}
                </button>
                {showDemiseBox && (
                  <div className="mt-2.5 space-y-2 rounded-xl bg-red-50/70 dark:bg-red-950/20 border border-red-200 dark:border-red-900 p-3">
                    <input
                      type="date"
                      value={demiseDate}
                      onChange={(e) => setDemiseDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-red-200 bg-white dark:bg-slate-900"
                    />
                    <input
                      value={demiseNote}
                      onChange={(e) => setDemiseNote(e.target.value)}
                      placeholder="Verification remarks..."
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-red-200 bg-white dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onMarkDemise(
                          activeMaintAcc.accountNumber,
                          demiseDate,
                          demiseNote || 'Reported via Client Maintenance'
                        );
                        setShowDemiseBox(false);
                      }}
                      className="w-full py-2 rounded-lg bg-[#DE350B] text-white text-xs font-bold"
                    >
                      Submit Demise Case
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. MONITORING & TRACKING (Track Location -> FOS Monitoring, branched directly from Activities) */}
      {subTab === 'monitoring' && monitoringContent}
    </div>
  );
}
