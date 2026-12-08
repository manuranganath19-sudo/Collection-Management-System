import React, { useState } from 'react';
import {
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  LogIn,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { FieldOfficer, LoanAccount } from '../../types/domain';

export type MobileLob = 'MFI' | 'Retail' | 'DCL';

export interface AttendanceRecord {
  status: 'Checked Out' | 'Checked In';
  checkInTime: string | null;
  checkOutTime: string | null;
  lat: number | null;
  lng: number | null;
  photoLabel?: string;
  history: { time: string; action: 'Check-In' | 'Check-Out'; location: string }[];
}

interface MobileLoginProps {
  officers: FieldOfficer[];
  selectedOfficerId: string;
  onSelectOfficer: (id: string) => void;
  onLoginSuccess: () => void;
  onExitPhoneMode: () => void;
}

export function MobileLoginScreen({
  officers,
  selectedOfficerId,
  onSelectOfficer,
  onLoginSuccess,
  onExitPhoneMode,
}: MobileLoginProps) {
  const [pin, setPin] = useState('1234');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim().length < 4) {
      setError('Please enter your 4-digit Employee PIN (default: 1234)');
      return;
    }
    setError('');
    onLoginSuccess();
  };

  return (
    <div className="flex-1 flex flex-col justify-between p-6 bg-white dark:bg-[#0B1120]">
      <div className="space-y-6 mt-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#0052CC] text-white font-display font-bold text-lg flex items-center justify-center shadow-md">
            IS
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              IIFL Samasta Mobile
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Field Collection &amp; Portfolio App
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 p-4 text-xs text-slate-700 dark:text-slate-300 space-y-1">
          <div className="font-semibold text-[#0052CC] dark:text-blue-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Step 1: Employee Login
          </div>
          <p>Sign in with your Officer ID &amp; PIN to start attendance check-in and daily collections.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Field Officer / Employee ID
            </label>
            <select
              value={selectedOfficerId}
              onChange={(e) => onSelectOfficer(e.target.value)}
              className="w-full px-3.5 py-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
            >
              {officers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.employeeId} — {o.name} ({o.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              4-Digit MPIN
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="1234"
                className="w-full pl-10 pr-4 py-3 text-sm font-mono tracking-widest rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            {error && <p className="text-xs text-[#DE350B] mt-1">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-[#0052CC] hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm"
          >
            <LogIn className="w-4 h-4" />
            Login to Field App
          </button>
        </form>
      </div>

      <div className="pt-6 border-t border-slate-100 dark:border-slate-800 text-center">
        <button
          type="button"
          onClick={onExitPhoneMode}
          className="text-xs font-semibold text-slate-500 hover:text-[#0052CC]"
        >
          Back to Full Web Dashboard
        </button>
      </div>
    </div>
  );
}

interface AttendanceAndLobProps {
  officer: FieldOfficer;
  branchName: string;
  attendance: AttendanceRecord;
  selectedLob: MobileLob;
  accounts: LoanAccount[];
  onCheckInOut: (action: 'Check-In' | 'Check-Out', photoLabel?: string) => void;
  onSelectLob: (lob: MobileLob) => void;
  onProceedToWork: (lob: MobileLob) => void;
}

export function MobileAttendanceAndLob({
  officer,
  branchName,
  attendance,
  selectedLob,
  accounts,
  onCheckInOut,
  onSelectLob,
  onProceedToWork,
}: AttendanceAndLobProps) {
  const [selfieName, setSelfieName] = useState('');

  const mfiCount = accounts.filter((a) => a.lob === 'MFI').length;
  const retailCount = accounts.filter((a) => a.lob === 'IL').length;
  const dclCount = accounts.filter((a) => a.lob === 'DCL').length;

  const isCheckedIn = attendance.status === 'Checked In';

  return (
    <div className="space-y-4">
      {/* Step 2: Attendance Check-In / Check-Out */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
              Attendance
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Check-In / Check-Out
            </h2>
          </div>
          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
              isCheckedIn
                ? 'bg-emerald-50 text-[#006644] dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
            }`}
          >
            {attendance.status}
          </span>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {officer.name} · {branchName}
            </span>
          </div>
          {attendance.checkInTime && (
            <div className="flex items-center gap-1.5 text-[#36B37E] font-medium">
              <Clock className="w-3.5 h-3.5" />
              <span>Checked In at {attendance.checkInTime}</span>
            </div>
          )}
          {attendance.lat && attendance.lng && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono">
              <MapPin className="w-3.5 h-3.5 text-[#0052CC]" />
              <span>
                GPS: {attendance.lat.toFixed(4)}, {attendance.lng.toFixed(4)}
              </span>
            </div>
          )}
        </div>

        {/* Optional Attendance Selfie */}
        <label className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
          <Camera className="w-3.5 h-3.5 text-[#0052CC]" />
          <span>{selfieName ? `Selfie: ${selfieName}` : 'Attach Attendance Selfie (Optional)'}</span>
          <input
            type="file"
            accept="image/*"
            capture="user"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setSelfieName(f.name);
            }}
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isCheckedIn}
            onClick={() => onCheckInOut('Check-In', selfieName || undefined)}
            className="py-2.5 rounded-xl bg-[#36B37E] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            Check-In (GPS)
          </button>
          <button
            type="button"
            disabled={!isCheckedIn}
            onClick={() => onCheckInOut('Check-Out', selfieName || undefined)}
            className="py-2.5 rounded-xl bg-[#DE350B] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Clock className="w-4 h-4" />
            Check-Out
          </button>
        </div>
      </div>

      {/* Step 3: LOB Selection (MFI / Retail / DCL) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
            LOB Selection
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Select Line of Business
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            <strong>MFI</strong> connects to both <strong>Center Wise Collection</strong> and{' '}
            <strong>Customer Search &amp; Account Lookup</strong>. <strong>Retail</strong> &amp;{' '}
            <strong>DCL</strong> open <strong>Customer Search &amp; Account Lookup</strong>.
          </p>
        </div>

        <div className="space-y-2.5">
          {(
            [
              {
                id: 'MFI' as MobileLob,
                title: 'MFI (Microfinance)',
                desc: 'Center Wise Collection + Customer Lookup & Individual',
                count: mfiCount,
                icon: Users,
              },
              {
                id: 'Retail' as MobileLob,
                title: 'Retail (Individual Loans)',
                desc: 'Customer Search & Lookup → Individual Collection',
                count: retailCount,
                icon: Briefcase,
              },
              {
                id: 'DCL' as MobileLob,
                title: 'DCL (Delinquent / Recovery)',
                desc: 'Customer Search & Lookup → Individual Recovery & OTS',
                count: dclCount,
                icon: ShieldCheck,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = selectedLob === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectLob(item.id);
                  onProceedToWork(item.id);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  active
                    ? 'border-[#0052CC] bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-[#0052CC] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{item.desc}</div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold tabular-nums text-[#0052CC] dark:text-blue-400">
                    {item.count}
                  </div>
                  <div className="text-[10px] text-slate-400">Accounts</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
