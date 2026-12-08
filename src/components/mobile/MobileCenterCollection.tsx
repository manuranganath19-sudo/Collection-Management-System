import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  MapPin,
  Phone,
  Search,
  UserCheck,
  UserCog,
  Users,
  UserX,
} from 'lucide-react';
import { FieldOfficer, LoanAccount, PaymentChannel } from '../../types/domain';
import { formatINR } from '../../utils/exportUtils';

interface MobileCenterCollectionProps {
  officer: FieldOfficer;
  mfiAccounts: LoanAccount[];
  isOnline: boolean;
  onCollectMember: (args: {
    account: LoanAccount;
    amount: number;
    channel: PaymentChannel;
    centerName: string;
    projectionType: string;
    projectionDate: string;
  }) => Promise<string | void>;
  onUpdateCustomer: (
    customerId: string,
    patch: { phone?: string; address?: string; photoLabel?: string }
  ) => void;
}

export function MobileCenterCollection({
  mfiAccounts,
  isOnline,
  onCollectMember,
  onUpdateCustomer,
}: MobileCenterCollectionProps) {
  const [projectionType, setProjectionType] = useState<string>('Regular Demand');
  const [projectionDate, setProjectionDate] = useState<string>('2026-12-07');
  const [centerSearch, setCenterSearch] = useState<string>('');

  // Group MFI accounts by Center ID
  const centers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; members: LoanAccount[] }>();
    mfiAccounts.forEach((acc) => {
      const cid = acc.centerId || `CTR-${acc.branchId}-01`;
      const cname = acc.centerName || `Samasta Center ${cid.slice(-2)}`;
      const existing = map.get(cid);
      if (existing) {
        existing.members.push(acc);
      } else {
        map.set(cid, { id: cid, name: cname, members: [acc] });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id));
  }, [mfiAccounts]);

  const filteredCenters = useMemo(() => {
    if (!centerSearch.trim()) return centers;
    const q = centerSearch.toLowerCase();
    return centers.filter(
      (c) =>
        c.id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.members.some((m) => m.customerName.toLowerCase().includes(q))
    );
  }, [centers, centerSearch]);

  const [selectedCenterId, setSelectedCenterId] = useState<string>(() => centers[0]?.id || '');

  const activeCenter = useMemo(() => {
    return (
      filteredCenters.find((c) => c.id === selectedCenterId) ||
      filteredCenters[0] ||
      null
    );
  }, [filteredCenters, selectedCenterId]);

  // Member attendance (Present / Absent), payment amount & mode, and inline Customer Details updates
  const [attendanceMap, setAttendanceMap] = useState<Record<string, 'Present' | 'Absent'>>({});
  const [amountMap, setAmountMap] = useState<Record<string, string>>({});
  const [channelMap, setChannelMap] = useState<Record<string, PaymentChannel>>({});
  const [expandedEditAcc, setExpandedEditAcc] = useState<string | null>(null);
  const [editPhoneMap, setEditPhoneMap] = useState<Record<string, string>>({});
  const [editAddressMap, setEditAddressMap] = useState<Record<string, string>>({});
  const [editPhotoMap, setEditPhotoMap] = useState<Record<string, string>>({});
  const [savedNoticeAcc, setSavedNoticeAcc] = useState<string | null>(null);
  const [batchSuccess, setBatchSuccess] = useState<string | null>(null);

  const visibleMembers = useMemo(() => {
    if (!activeCenter) return [];
    return activeCenter.members.filter((m) => {
      if (projectionType === 'Overdue Only') return m.dpd > 0;
      if (projectionType === 'Regular Demand') return m.collectionStatus !== 'Paid';
      return true;
    });
  }, [activeCenter, projectionType]);

  const getAttendance = (accNum: string) => attendanceMap[accNum] || 'Present';
  const getAmount = (acc: LoanAccount) =>
    amountMap[acc.accountNumber] !== undefined
      ? amountMap[acc.accountNumber]
      : String(acc.emiAmount);
  const getChannel = (accNum: string) => channelMap[accNum] || 'Cash';

  const presentCount = visibleMembers.filter((m) => getAttendance(m.accountNumber) === 'Present').length;
  const absentCount = visibleMembers.length - presentCount;

  const totalCenterCollection = visibleMembers.reduce((sum, m) => {
    if (getAttendance(m.accountNumber) !== 'Present') return sum;
    return sum + Math.max(0, Number(getAmount(m)) || 0);
  }, 0);

  const handleToggleDetailsEdit = (member: LoanAccount) => {
    if (expandedEditAcc === member.accountNumber) {
      setExpandedEditAcc(null);
      return;
    }
    setExpandedEditAcc(member.accountNumber);
    setEditPhoneMap((prev) => ({
      ...prev,
      [member.accountNumber]: prev[member.accountNumber] ?? member.phone,
    }));
    setEditAddressMap((prev) => ({
      ...prev,
      [member.accountNumber]: prev[member.accountNumber] ?? member.address,
    }));
  };

  const handleSaveMemberDetails = (member: LoanAccount) => {
    const phone = (editPhoneMap[member.accountNumber] ?? member.phone).trim();
    const address = (editAddressMap[member.accountNumber] ?? member.address).trim();
    const photoLabel = editPhotoMap[member.accountNumber] || undefined;
    onUpdateCustomer(member.customerId, { phone, address, photoLabel });
    setSavedNoticeAcc(member.accountNumber);
    setExpandedEditAcc(null);
  };

  const handleSubmitCenterCollection = async () => {
    if (!activeCenter) return;
    const presentMembers = visibleMembers.filter(
      (m) => getAttendance(m.accountNumber) === 'Present' && (Number(getAmount(m)) || 0) > 0
    );
    if (presentMembers.length === 0) return;

    let collectedTotal = 0;
    for (const member of presentMembers) {
      const amt = Number(getAmount(member)) || 0;
      collectedTotal += amt;
      await onCollectMember({
        account: member,
        amount: amt,
        channel: getChannel(member.accountNumber),
        centerName: `${activeCenter.id} (${activeCenter.name})`,
        projectionType,
        projectionDate,
      });
    }
    setBatchSuccess(
      `Center ${activeCenter.id}: Collected ${formatINR(collectedTotal)} from ${presentMembers.length} present customer(s) (${absentCount} absent).`
    );
  };

  if (centers.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 text-center space-y-2">
        <Users className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">No MFI Centers Assigned</h3>
        <p className="text-xs text-slate-500">
          This officer currently has no MFI group centers. Switch to Individual Collection or pick another MFI officer.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Centerwise -> Loan Collection -> Projection Type -> Projection Date -> Center ID */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
            MFI - Center Wise Collection
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Centerwise Loan Collection
          </h2>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Centerwise → Loan Collection → Projection Type → Projection Date → Center ID → Customer Details
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Projection Type
            </label>
            <select
              value={projectionType}
              onChange={(e) => setProjectionType(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
            >
              <option value="Regular Demand">Regular Demand</option>
              <option value="Overdue Only">Overdue Only</option>
              <option value="Full Center">Full Center</option>
              <option value="Advance">Advance</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Projection Date
            </label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={projectionDate}
                onChange={(e) => setProjectionDate(e.target.value)}
                className="w-full pl-8 pr-2 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              />
            </div>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={centerSearch}
            onChange={(e) => setCenterSearch(e.target.value)}
            placeholder="Search Center ID, Center Name or Member..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Center ID ({filteredCenters.length} Centers)
          </label>
          <select
            value={activeCenter?.id || ''}
            onChange={(e) => {
              setSelectedCenterId(e.target.value);
              setBatchSuccess(null);
            }}
            className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
          >
            {filteredCenters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} — {c.name} ({c.members.length} members)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Attendance Summary Strip */}
      {activeCenter && (
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 text-center">
            <div className="text-[10px] text-slate-500">Present</div>
            <div className="text-base font-bold tabular-nums text-[#36B37E]">{presentCount}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 text-center">
            <div className="text-[10px] text-slate-500">Absent</div>
            <div className="text-base font-bold tabular-nums text-[#DE350B]">{absentCount}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 text-center">
            <div className="text-[10px] text-slate-500">Center Total</div>
            <div className="text-base font-bold tabular-nums text-[#0052CC] dark:text-blue-400">
              {formatINR(totalCenterCollection)}
            </div>
          </div>
        </div>
      )}

      {batchSuccess && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#36B37E] shrink-0 mt-0.5" />
          <span>{batchSuccess}</span>
        </div>
      )}

      {/* Customer Details Cards with ALL 5 Mermaid Actions: Present/Absent, Mode of Payment, Update Mobile, Update Address, Customer Image */}
      <div className="space-y-2.5">
        {visibleMembers.map((member) => {
          const isPresent = getAttendance(member.accountNumber) === 'Present';
          const isEditing = expandedEditAcc === member.accountNumber;
          const photoLabel = editPhotoMap[member.accountNumber];
          return (
            <div
              key={member.accountNumber}
              className={`bg-white dark:bg-slate-900 rounded-xl p-3.5 border transition-colors space-y-2.5 ${
                isPresent
                  ? 'border-slate-200 dark:border-slate-800'
                  : 'border-red-200/70 dark:border-red-900/50 opacity-80'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {member.customerName}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {member.accountNumber} · EMI {formatINR(member.emiAmount)}
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                    <span className="inline-flex items-center gap-0.5">
                      <Phone className="w-2.5 h-2.5" />
                      {member.phone}
                    </span>
                  </div>
                </div>

                {/* 1. Customer Present / Absent Toggle */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setAttendanceMap((prev) => ({ ...prev, [member.accountNumber]: 'Present' }))
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold ${
                      isPresent
                        ? 'bg-[#36B37E] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <UserCheck className="w-3 h-3" />
                    Present
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAttendanceMap((prev) => ({ ...prev, [member.accountNumber]: 'Absent' }))
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold ${
                      !isPresent
                        ? 'bg-[#DE350B] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <UserX className="w-3 h-3" />
                    Absent
                  </button>
                </div>
              </div>

              {/* 2. Mode of Payment + Amount (when Present) */}
              {isPresent && (
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <div className="relative">
                    <IndianRupee className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      min={0}
                      value={getAmount(member)}
                      onChange={(e) =>
                        setAmountMap((prev) => ({ ...prev, [member.accountNumber]: e.target.value }))
                      }
                      className="w-full pl-7 pr-2.5 py-1.5 text-xs font-bold tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <select
                    aria-label="Mode of Payment"
                    value={getChannel(member.accountNumber)}
                    onChange={(e) =>
                      setChannelMap((prev) => ({
                        ...prev,
                        [member.accountNumber]: e.target.value as PaymentChannel,
                      }))
                    }
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Cash">Mode: Cash</option>
                    <option value="UPI">Mode: UPI</option>
                    <option value="QR">Mode: QR</option>
                    <option value="Bank Transfer">Mode: Bank Transfer</option>
                  </select>
                </div>
              )}

              {/* 3, 4, 5: Update Mobile Number, Update Address, Customer Image */}
              <div className="pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleDetailsEdit(member)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0052CC] dark:text-blue-400"
                >
                  <UserCog className="w-3.5 h-3.5" />
                  <span>Update Mobile / Address / Image</span>
                  {isEditing ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {savedNoticeAcc === member.accountNumber && (
                  <span className="text-[10px] font-semibold text-[#36B37E]">Saved!</span>
                )}
              </div>

              {isEditing && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 space-y-2.5 border border-slate-200/80 dark:border-slate-700">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Update Mobile Number
                    </label>
                    <div className="relative">
                      <Phone className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={editPhoneMap[member.accountNumber] ?? member.phone}
                        onChange={(e) =>
                          setEditPhoneMap((prev) => ({
                            ...prev,
                            [member.accountNumber]: e.target.value,
                          }))
                        }
                        className="w-full pl-7 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Update Address
                    </label>
                    <div className="relative">
                      <MapPin className="w-3 h-3 text-slate-400 absolute left-2.5 top-2.5" />
                      <textarea
                        rows={2}
                        value={editAddressMap[member.accountNumber] ?? member.address}
                        onChange={(e) =>
                          setEditAddressMap((prev) => ({
                            ...prev,
                            [member.accountNumber]: e.target.value,
                          }))
                        }
                        className="w-full pl-7 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Customer Image
                    </label>
                    <label className="w-full py-2 px-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                      <Camera className="w-3.5 h-3.5 text-[#0052CC]" />
                      <span className="truncate">
                        {photoLabel ? `Image: ${photoLabel}` : 'Capture / Upload Customer Image'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setEditPhotoMap((prev) => ({
                              ...prev,
                              [member.accountNumber]: f.name,
                            }));
                          }
                        }}
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSaveMemberDetails(member)}
                    className="w-full py-2 rounded-lg bg-[#0052CC] text-white text-xs font-bold"
                  >
                    Save Customer Details
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Submit Full Center Collection */}
      {visibleMembers.length > 0 && (
        <button
          type="button"
          onClick={handleSubmitCenterCollection}
          className="w-full py-3.5 rounded-xl bg-[#0052CC] hover:bg-blue-700 text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          {isOnline
            ? `Submit Center Collection (${formatINR(totalCenterCollection)})`
            : `Save Center Collection Offline (${formatINR(totalCenterCollection)})`}
        </button>
      )}
    </div>
  );
}
