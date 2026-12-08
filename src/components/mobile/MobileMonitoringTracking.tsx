import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  CloudUpload,
  MapPin,
  Navigation,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { FieldOfficer, LeadRecord, LoanAccount, PaymentRecord, TaSlab } from '../../types/domain';
import { computeTaForRoadDistance } from '../../data/seedData';
import { formatINR } from '../../utils/exportUtils';
import { OfflineQueueItem } from '../../hooks/usePWAInstall';
import { AttendanceRecord } from './MobileAuthAttendance';
import { PWAInstallButton } from '../PWAInstallButton';

interface MobileMonitoringTrackingProps {
  officer: FieldOfficer;
  attendance: AttendanceRecord;
  accounts: LoanAccount[];
  payments: PaymentRecord[];
  leads: LeadRecord[];
  taSlabs: TaSlab[];
  offlineQueue: OfflineQueueItem[];
  isOnline: boolean;
  isSyncing: boolean;
  onSyncOffline: () => void;
  onLogTrackPing: (lat: number, lng: number, roadKm: number) => void;
  onExitPhoneMode: () => void;
}

export function MobileMonitoringTracking({
  officer,
  attendance,
  accounts,
  payments,
  leads,
  taSlabs,
  offlineQueue,
  isOnline,
  isSyncing,
  onSyncOffline,
  onLogTrackPing,
  onExitPhoneMode,
}: MobileMonitoringTrackingProps) {
  const [trackingOn, setTrackingOn] = useState(attendance.status === 'Checked In');
  const [liveGpsText, setLiveGpsText] = useState(
    `${officer.currentLat.toFixed(4)}, ${officer.currentLng.toFixed(4)}`
  );
  const [lastPingTime, setLastPingTime] = useState(officer.lastUpdated);

  const visitedCount = accounts.filter((a) => a.visitStatus === 'Visited').length;
  const pendingCount = accounts.length - visitedCount;
  const visitPct = accounts.length > 0 ? Math.round((visitedCount / accounts.length) * 100) : 0;

  const totalDemand = accounts.reduce((s, a) => s + a.demandAmount, 0);
  const totalCollectedAcc = accounts.reduce((s, a) => s + a.collectedAmount, 0);
  const collectionEffPct =
    totalDemand > 0 ? Number(((totalCollectedAcc / totalDemand) * 100).toFixed(1)) : 0;

  const cashCollected = payments
    .filter((p) => p.channel === 'Cash')
    .reduce((s, p) => s + p.amount, 0);
  const digitalCollected = payments
    .filter((p) => p.channel !== 'Cash')
    .reduce((s, p) => s + p.amount, 0);

  const roadKmToday = officer.todayDistanceKm;
  const taEarned = computeTaForRoadDistance(roadKmToday, taSlabs);

  const uniqueCentersVisited = new Set(
    accounts.filter((a) => a.visitStatus === 'Visited' && a.centerId).map((a) => a.centerId)
  ).size;

  const handleTrackLocationNow = () => {
    setTrackingOn(true);
    const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          setLiveGpsText(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
          setLastPingTime(`Live GPS ${nowStr}`);
          onLogTrackPing(lat, lng, 2.4);
        },
        () => {
          const lat = Number((officer.currentLat + 0.004).toFixed(5));
          const lng = Number((officer.currentLng + 0.003).toFixed(5));
          setLiveGpsText(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
          setLastPingTime(`Logged ${nowStr}`);
          onLogTrackPing(lat, lng, 2.4);
        },
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      setLastPingTime(`Logged ${nowStr}`);
      onLogTrackPing(officer.currentLat, officer.currentLng, 2.4);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Track Location */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
              Monitoring &amp; Tracking
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#36B37E]" />
              Track Location
            </h2>
          </div>
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
              trackingOn
                ? 'bg-emerald-50 text-[#006644] dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {trackingOn ? 'GPS Active' : 'Paused'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
            <div className="text-[10px] text-slate-500">Current Coordinates</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
              {liveGpsText}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">{lastPingTime}</div>
          </div>
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 p-3">
            <div className="text-[10px] text-slate-500">Road KM &amp; Auto-TA</div>
            <div className="font-bold tabular-nums text-[#0052CC] dark:text-blue-400 mt-0.5">
              {roadKmToday.toFixed(1)} KM · ₹{taEarned}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Two-wheeler road distance</div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleTrackLocationNow}
          className="w-full py-2.5 rounded-xl bg-[#0052CC] text-white text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Navigation className="w-3.5 h-3.5" />
          Capture Live GPS &amp; Log Road Leg (+2.4 KM)
        </button>
      </div>

      {/* 2. FOS Monitoring: Attendance */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-[#0052CC]" />
          FOS Monitoring · Attendance
        </h3>
        <div className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3">
          <div>
            <div className="font-semibold text-slate-900 dark:text-white">
              Status: {attendance.status}
            </div>
            <div className="text-[11px] text-slate-500">
              In: {attendance.checkInTime || 'Not checked in'} · Out:{' '}
              {attendance.checkOutTime || '—'}
            </div>
          </div>
          <CheckCircle2
            className={`w-5 h-5 ${
              attendance.status === 'Checked In' ? 'text-[#36B37E]' : 'text-slate-400'
            }`}
          />
        </div>
        {attendance.history.length > 0 && (
          <div className="space-y-1">
            {attendance.history.slice(0, 3).map((h, i) => (
              <div
                key={i}
                className="text-[11px] text-slate-500 flex items-center justify-between px-1"
              >
                <span>
                  {h.action} ({h.location})
                </span>
                <span className="font-mono">{h.time}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. FOS Monitoring: Productivity */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
          <Activity className="w-4 h-4 text-[#36B37E]" />
          FOS Monitoring · Productivity
        </h3>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
            <div className="text-[10px] text-slate-500">Visits Done</div>
            <div className="text-base font-bold tabular-nums text-[#36B37E]">
              {visitedCount}/{accounts.length}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
            <div className="text-[10px] text-slate-500">Centers</div>
            <div className="text-base font-bold tabular-nums text-[#0052CC] dark:text-blue-400">
              {uniqueCentersVisited}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
            <div className="text-[10px] text-slate-500">Leads</div>
            <div className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {leads.length}
            </div>
          </div>
        </div>
        <div>
          <div className="flex justify-between text-[11px] text-slate-500 mb-1">
            <span>Visit Completion ({pendingCount} pending)</span>
            <span className="font-bold text-slate-900 dark:text-white">{visitPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-[#36B37E]" style={{ width: `${visitPct}%` }} />
          </div>
        </div>
      </div>

      {/* 4. FOS Monitoring: Collection Performance */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-[#0052CC]" />
            FOS Monitoring · Collection Performance
          </h3>
          <span className="text-xs font-bold tabular-nums text-[#36B37E]">{collectionEffPct}%</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
            <div className="text-[10px] text-slate-500">Total Collected</div>
            <div className="text-sm font-bold tabular-nums text-[#006644] dark:text-emerald-300 mt-0.5">
              {formatINR(cashCollected + digitalCollected)}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
            <div className="text-[10px] text-slate-500">Cash vs Digital</div>
            <div className="text-xs font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatINR(cashCollected)} / {formatINR(digitalCollected)}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Offline Sync Queue & App Install Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <CloudUpload className="w-4 h-4 text-[#0052CC]" />
            Offline Queue ({offlineQueue.length})
          </div>
          {offlineQueue.length > 0 && isOnline && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncOffline}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052CC]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync All
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onExitPhoneMode}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Open Full Web Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
