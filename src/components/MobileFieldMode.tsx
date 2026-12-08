import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  ClipboardList,
  FileCheck2,
  Home,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { LoanAccount, LobType, PaymentChannel } from '../types/domain';
import {
  loadOfflineQueue,
  OfflineQueueItem,
  saveOfflineQueue,
  useOnlineStatus,
} from '../hooks/usePWAInstall';
import { PWAInstallButton } from './PWAInstallButton';
import {
  AttendanceRecord,
  MobileAttendanceAndLob,
  MobileLob,
} from './mobile/MobileAuthAttendance';
import { MobileCustomerLookup } from './mobile/MobileCustomerLookup';
import { MobileCenterCollection } from './mobile/MobileCenterCollection';
import { MobileIndividualCollection } from './mobile/MobileIndividualCollection';
import { MobileReceiptManagement } from './mobile/MobileReceiptManagement';
import { MobileCommonActivities } from './mobile/MobileCommonActivities';
import { MobileMonitoringTracking } from './mobile/MobileMonitoringTracking';

type MobileTab = 'home' | 'lookup' | 'collect' | 'receipts' | 'activities';
type CollectMode = 'center' | 'individual';

interface MobileFieldModeProps {
  onExitPhoneMode: () => void;
}

export function MobileFieldMode({ onExitPhoneMode }: MobileFieldModeProps) {
  const {
    currentUser,
    officers,
    accounts,
    payments,
    leads,
    branches,
    taSlabs,
    firebaseUser,
    signOutCloud,
    addVisit,
    addPayment,
    updateReceiptStatus,
    reversePayment,
    recordBcDeposit,
    updateCustomerDetails,
    raiseSettlement,
    markDemise,
    addLead,
    pushToast,
  } = useApp();

  const browserOnline = useOnlineStatus();
  const [simulateOffline, setSimulateOffline] = useState(false);
  const isOnline = browserOnline && !simulateOffline;

  // Pick officer
  const isFieldUser = currentUser.role === 'RO' || currentUser.role === 'CO';
  const defaultOfficerId = useMemo(() => {
    if (isFieldUser) {
      return officers.find((o) => o.id === currentUser.id)?.id || officers[0]?.id || '';
    }
    return officers[0]?.id || '';
  }, [isFieldUser, currentUser.id, officers]);

  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(defaultOfficerId);

  useEffect(() => {
    if (isFieldUser && defaultOfficerId) {
      setSelectedOfficerId(defaultOfficerId);
    }
  }, [isFieldUser, defaultOfficerId]);

  const activeOfficer = useMemo(
    () => officers.find((o) => o.id === selectedOfficerId) || officers[0],
    [officers, selectedOfficerId]
  );

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeOfficer?.branchId),
    [branches, activeOfficer]
  );

  // Attendance + LOB Selection
  const [attendance, setAttendance] = useState<AttendanceRecord>({
    status: 'Checked Out',
    checkInTime: null,
    checkOutTime: null,
    lat: null,
    lng: null,
    history: [],
  });
  const [selectedLob, setSelectedLob] = useState<MobileLob>('MFI');
  const [activeTab, setActiveTab] = useState<MobileTab>('home');
  const [collectMode, setCollectMode] = useState<CollectMode>('center');
  const [preselectedAccountNumber, setPreselectedAccountNumber] = useState<string | null>(null);
  const [latestGeneratedReceipt, setLatestGeneratedReceipt] = useState<{
    receiptNumber: string;
    customerName: string;
    accountNumber: string;
    amount: number;
    channel: string;
    time: string;
    referenceId: string;
  } | null>(null);

  // Offline queue state
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() => loadOfflineQueue());
  const [isSyncing, setIsSyncing] = useState(false);

  // Accounts, payments, leads for the active officer
  const myAccounts = useMemo(() => {
    if (!activeOfficer) return [];
    const direct = accounts.filter((a) => a.officerId === activeOfficer.id);
    if (direct.length > 0) return direct;
    return accounts.filter((a) => a.branchId === activeOfficer.branchId).slice(0, 40);
  }, [accounts, activeOfficer]);

  const myMfiAccounts = useMemo(() => {
    const ownMfi = myAccounts.filter((a) => a.lob === 'MFI');
    if (ownMfi.length > 0) return ownMfi;
    return accounts.filter((a) => a.branchId === activeOfficer?.branchId && a.lob === 'MFI').slice(0, 30);
  }, [myAccounts, accounts, activeOfficer?.branchId]);

  const myPayments = useMemo(() => {
    if (!activeOfficer) return [];
    return payments.filter((p) => p.officerId === activeOfficer.id);
  }, [payments, activeOfficer]);

  const myLeads = useMemo(() => {
    if (!activeOfficer) return [];
    return leads.filter((l) => l.assignedOfficerId === activeOfficer.id);
  }, [leads, activeOfficer]);

  const enqueueOffline = useCallback(
    (item: OfflineQueueItem) => {
      setOfflineQueue((prev) => {
        const next = [item, ...prev];
        saveOfflineQueue(next);
        return next;
      });
      pushToast('Saved offline on phone — will auto-sync when internet returns', 'warning');
    },
    [pushToast]
  );

  const commitQueueItem = useCallback(
    async (item: OfflineQueueItem): Promise<string | void> => {
      const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      if (item.type === 'PAYMENT' && item.accountNumber) {
        const acc = accounts.find((a) => a.accountNumber === item.accountNumber);
        return addPayment({
          accountNumber: item.accountNumber,
          customerId: item.customerId || acc?.customerId || 'CUST-0001',
          customerName: item.customerName,
          branchId: item.branchId,
          officerId: item.officerId,
          officerName: item.officerName,
          amount: item.amount || 0,
          demandAmount: acc?.demandAmount || item.amount || 0,
          channel: item.channel || 'Cash',
          receiptStatus: 'Generated',
          depositStatus: item.channel === 'Cash' ? 'Pending Deposit' : 'Auto Settled',
          timestamp: `2026-12-07 ${nowTime}`,
          referenceId: item.referenceId || `MOB${Date.now().toString().slice(-6)}`,
          source: 'Mobile App',
        });
      } else if (item.type === 'VISIT' && item.accountNumber) {
        const acc = accounts.find((a) => a.accountNumber === item.accountNumber);
        addVisit({
          officerId: item.officerId,
          officerName: item.officerName,
          branchId: item.branchId,
          customerId: item.customerId || acc?.customerId || 'CUST-0001',
          customerName: item.customerName,
          accountNumber: item.accountNumber,
          activityType: 'Collection Visit',
          checkInTime: nowTime,
          checkOutTime: nowTime,
          startLocation: 'Phone GPS',
          endLocation: item.customerName,
          startLat: activeOfficer?.currentLat || 12.91,
          startLng: activeOfficer?.currentLng || 77.61,
          endLat: item.lat || acc?.lat || 12.92,
          endLng: item.lng || acc?.lng || 77.62,
          roadDistanceKm: item.roadDistanceKm || 2.4,
          travelTimeMin: Math.round((item.roadDistanceKm || 2.4) * 2.8),
          distanceSource: 'Google Routes API (Two-Wheeler)',
          visitStatus: 'Visited',
          remarks: item.remarks || 'Mobile field check-in',
          photoLabel: item.photoLabel || `MOB_${item.customerId || 'GPS'}.jpg`,
          collectedAmount: 0,
          date: '2026-12-07',
          source: 'Mobile App',
        });
      } else if (item.type === 'LEAD') {
        addLead({
          customerName: item.customerName,
          phone: item.phone || '',
          branchId: item.branchId,
          productInterest: item.lob || 'MFI',
          requestedAmount: item.amount || 40000,
          source: 'Field Referral',
          assignedOfficerId: item.officerId,
          assignedOfficerName: item.officerName,
          stage: 'New',
          remarks: item.remarks || 'Captured via Mobile App',
        });
      }
    },
    [accounts, activeOfficer, addLead, addPayment, addVisit]
  );

  const syncOfflineQueue = useCallback(async () => {
    if (!isOnline || offlineQueue.length === 0 || isSyncing) return;
    setIsSyncing(true);
    try {
      const itemsToSync = [...offlineQueue].reverse();
      for (const item of itemsToSync) {
        await commitQueueItem(item);
      }
      setOfflineQueue([]);
      saveOfflineQueue([]);
      pushToast(`Synced ${itemsToSync.length} offline phone record(s) to office dashboard!`, 'success');
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, offlineQueue, isSyncing, commitQueueItem, pushToast]);

  useEffect(() => {
    if (isOnline && offlineQueue.length > 0 && !isSyncing) {
      syncOfflineQueue();
    }
  }, [isOnline, offlineQueue.length, isSyncing, syncOfflineQueue]);

  // Handlers
  const handleCheckInOut = (action: 'Check-In' | 'Check-Out', photoLabel?: string) => {
    const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const finalize = (lat: number, lng: number) => {
      setAttendance((prev) => ({
        status: action === 'Check-In' ? 'Checked In' : 'Checked Out',
        checkInTime: action === 'Check-In' ? nowTime : prev.checkInTime,
        checkOutTime: action === 'Check-Out' ? nowTime : prev.checkOutTime,
        lat,
        lng,
        photoLabel: photoLabel || prev.photoLabel,
        history: [
          { time: nowTime, action, location: `${lat.toFixed(4)}, ${lng.toFixed(4)}` },
          ...prev.history,
        ],
      }));
      pushToast(
        action === 'Check-In'
          ? `Attendance Checked In at ${nowTime} with GPS`
          : `Attendance Checked Out at ${nowTime}`,
        'success'
      );
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => finalize(pos.coords.latitude, pos.coords.longitude),
        () => finalize(activeOfficer?.currentLat || 12.921, activeOfficer?.currentLng || 77.618),
        { enableHighAccuracy: true, timeout: 4000 }
      );
    } else {
      finalize(activeOfficer?.currentLat || 12.921, activeOfficer?.currentLng || 77.618);
    }
  };

  const handleCollectAnyPayment = async (args: {
    account: LoanAccount;
    amount: number;
    channel: PaymentChannel;
    referenceId: string;
    remarks: string;
  }) => {
    if (!activeOfficer) return;
    const item: OfflineQueueItem = {
      id: `OFF-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      type: 'PAYMENT',
      officerId: activeOfficer.id,
      officerName: activeOfficer.name,
      branchId: args.account.branchId,
      customerId: args.account.customerId,
      customerName: args.account.customerName,
      accountNumber: args.account.accountNumber,
      amount: args.amount,
      channel: args.channel,
      referenceId: args.referenceId,
      remarks: args.remarks,
    };
    if (!isOnline) {
      enqueueOffline(item);
      return `OFF-RCP-${Date.now().toString().slice(-5)}`;
    }
    return commitQueueItem(item);
  };

  const handleCaptureLead = (args: {
    customerName: string;
    phone: string;
    lob: LobType;
    amount: number;
    category: string;
    remarks: string;
  }) => {
    if (!activeOfficer) return;
    const item: OfflineQueueItem = {
      id: `OFF-${Date.now()}`,
      createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      type: 'LEAD',
      officerId: activeOfficer.id,
      officerName: activeOfficer.name,
      branchId: activeOfficer.branchId,
      customerName: `${args.customerName} (${args.category})`,
      phone: args.phone,
      lob: args.lob,
      amount: args.amount,
      remarks: args.remarks,
    };
    if (!isOnline) {
      enqueueOffline(item);
      return;
    }
    commitQueueItem(item);
  };

  const handleLogTrackPing = (lat: number, lng: number, roadKm: number) => {
    if (!activeOfficer) return;
    const firstAcc = myAccounts[0];
    if (!firstAcc) return;
    const item: OfflineQueueItem = {
      id: `OFF-${Date.now()}`,
      createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      type: 'VISIT',
      officerId: activeOfficer.id,
      officerName: activeOfficer.name,
      branchId: activeOfficer.branchId,
      customerId: firstAcc.customerId,
      customerName: firstAcc.customerName,
      accountNumber: firstAcc.accountNumber,
      roadDistanceKm: roadKm,
      lat,
      lng,
      remarks: 'Live GPS Track Location road leg logged',
    };
    if (!isOnline) {
      enqueueOffline(item);
      return;
    }
    commitQueueItem(item);
  };

  // Switch LOB and align collection mode cleanly per Mermaid flowchart
  const handleLobSwitch = (lob: MobileLob) => {
    setSelectedLob(lob);
    if (lob !== 'MFI') {
      setCollectMode('individual');
    }
  };

  const handleProceedFromLob = (lob: MobileLob) => {
    if (lob === 'MFI') {
      setCollectMode('center');
      setActiveTab('collect');
    } else {
      // Retail & DCL flow straight into Customer Search & Account Lookup
      setCollectMode('individual');
      setActiveTab('lookup');
    }
  };

  const handleProceedToIndividual = useCallback((accountNumber: string) => {
    setPreselectedAccountNumber(accountNumber);
    setCollectMode('individual');
    setActiveTab('collect');
  }, []);

  const clearPreselectedAccount = useCallback(() => {
    setPreselectedAccountNumber(null);
  }, []);

  if (!activeOfficer) return null;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#070B14] flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-[#F4F6F8] dark:bg-[#0B1120] flex flex-col shadow-2xl border-x border-slate-200/80 dark:border-slate-800 relative">
        {/* Top Mobile App Header */}
        <header className="sticky top-0 z-30 bg-[#0052CC] text-white px-4 pt-3 pb-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-blue-100 truncate">
                {firebaseUser?.email || `IIFL Samasta · ${activeBranch?.name || 'Branch'}`}
              </div>
              <div className="text-sm font-bold truncate">
                {activeOfficer.name} ({activeOfficer.role})
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={onExitPhoneMode}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold"
                title="Switch to Full Web Dashboard"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Web</span>
              </button>
              <button
                type="button"
                onClick={() => signOutCloud()}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Active LOB Switcher + Connectivity Strip */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-black/20 p-0.5 rounded-lg">
              {(['MFI', 'Retail', 'DCL'] as MobileLob[]).map((lob) => (
                <button
                  key={lob}
                  type="button"
                  onClick={() => handleLobSwitch(lob)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                    selectedLob === lob
                      ? 'bg-white text-[#0052CC]'
                      : 'text-blue-100 hover:bg-white/10'
                  }`}
                >
                  {lob}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSimulateOffline((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/20 text-[10px] font-semibold"
            >
              {isOnline ? (
                <>
                  <Wifi className="w-3 h-3 text-emerald-300" />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-300" />
                  <span className="text-amber-200">Offline</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Offline Queue Sync Bar */}
        {offlineQueue.length > 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 py-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-amber-900 dark:text-amber-200">
              <strong>{offlineQueue.length}</strong> saved offline record(s)
            </span>
            <button
              type="button"
              disabled={!isOnline || isSyncing}
              onClick={syncOfflineQueue}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-600 disabled:opacity-50 text-white text-[11px] font-semibold"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
              {isOnline ? 'Sync Now' : 'Waiting'}
            </button>
          </div>
        )}

        {/* Main Scrollable Area */}
        <main className="flex-1 overflow-y-auto px-4 py-4 pb-24">
          {/* 1. HOME: Authentication & Attendance + LOB Selection */}
          {activeTab === 'home' && (
            <MobileAttendanceAndLob
              officer={activeOfficer}
              branchName={activeBranch?.name || 'Bengaluru South HQ'}
              attendance={attendance}
              selectedLob={selectedLob}
              accounts={myAccounts}
              onCheckInOut={handleCheckInOut}
              onSelectLob={handleLobSwitch}
              onProceedToWork={handleProceedFromLob}
            />
          )}

          {/* 2. LOOKUP: Customer Search & Account Lookup (All LOBs) */}
          {activeTab === 'lookup' && (
            <MobileCustomerLookup
              selectedLob={selectedLob}
              accounts={myAccounts}
              payments={myPayments}
              onProceedToIndividualCollection={handleProceedToIndividual}
              onOpenCenterCollection={
                selectedLob === 'MFI'
                  ? () => {
                      setCollectMode('center');
                      setActiveTab('collect');
                    }
                  : undefined
              }
            />
          )}

          {/* 3. COLLECT: MFI Center Wise Collection + Individual Collection (All LOBs) */}
          {activeTab === 'collect' && (
            <div className="space-y-3.5">
              {/* Sub-mode Toggle: Center Wise (MFI Only) vs Individual Collection (All LOBs) */}
              <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setCollectMode('center')}
                  className={`py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 ${
                    collectMode === 'center'
                      ? 'bg-white dark:bg-slate-900 text-[#0052CC] dark:text-blue-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Center Wise (MFI)
                </button>
                <button
                  type="button"
                  onClick={() => setCollectMode('individual')}
                  className={`py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 ${
                    collectMode === 'individual'
                      ? 'bg-white dark:bg-slate-900 text-[#0052CC] dark:text-blue-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  Individual ({selectedLob})
                </button>
              </div>

              {collectMode === 'center' ? (
                selectedLob === 'MFI' ? (
                  <MobileCenterCollection
                    officer={activeOfficer}
                    mfiAccounts={myMfiAccounts}
                    isOnline={isOnline}
                    onCollectMember={({ account, amount, channel, centerName, projectionType, projectionDate }) =>
                      handleCollectAnyPayment({
                        account,
                        amount,
                        channel,
                        referenceId: `CTR-${Date.now().toString().slice(-6)}`,
                        remarks: `Center ${centerName} · ${projectionType} (${projectionDate})`,
                      })
                    }
                    onUpdateCustomer={updateCustomerDetails}
                  />
                ) : (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 text-center space-y-3">
                    <Users className="w-8 h-8 text-[#0052CC] mx-auto" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Center Wise Collection is MFI Only
                    </h3>
                    <p className="text-xs text-slate-500">
                      You selected <strong>{selectedLob}</strong>. Switch LOB to <strong>MFI</strong> above for Center Wise Collection, or continue in <strong>Individual Collection</strong>.
                    </p>
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedLob('MFI')}
                        className="px-3.5 py-2 rounded-xl bg-[#0052CC] text-white text-xs font-bold"
                      >
                        Switch to MFI
                      </button>
                      <button
                        type="button"
                        onClick={() => setCollectMode('individual')}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                      >
                        Go to Individual
                      </button>
                    </div>
                  </div>
                )
              ) : (
                <MobileIndividualCollection
                  officer={activeOfficer}
                  selectedLob={selectedLob}
                  accounts={myAccounts}
                  payments={myPayments}
                  isOnline={isOnline}
                  onCollectPayment={handleCollectAnyPayment}
                  onUpdateCustomer={updateCustomerDetails}
                  onRaiseOts={raiseSettlement}
                  onReverseReceipt={reversePayment}
                  preselectedAccountNumber={preselectedAccountNumber}
                  onClearPreselectedAccount={clearPreselectedAccount}
                  onReceiptGenerated={(rcp) => {
                    setLatestGeneratedReceipt(rcp);
                    setActiveTab('receipts');
                  }}
                />
              )}
            </div>
          )}

          {/* 4. RECEIPTS: Dedicated Receipt Management */}
          {activeTab === 'receipts' && (
            <MobileReceiptManagement
              officer={activeOfficer}
              payments={myPayments}
              latestReceipt={latestGeneratedReceipt}
              onVerifyReceipt={updateReceiptStatus}
              onReverseReceipt={reversePayment}
            />
          )}

          {/* 5. ACTIVITIES: Common Modules (Leads, BC Points & Center Wise Deposits, Client Maintenance, Monitoring & Tracking) */}
          {activeTab === 'activities' && (
            <MobileCommonActivities
              officer={activeOfficer}
              branch={activeBranch}
              accounts={myAccounts}
              payments={myPayments}
              leads={myLeads}
              onCaptureLead={handleCaptureLead}
              onRecordDeposit={(bcName, amount, ref) =>
                recordBcDeposit(activeOfficer.id, bcName, amount, ref)
              }
              onUpdateCustomer={updateCustomerDetails}
              onMarkDemise={markDemise}
              monitoringContent={
                <MobileMonitoringTracking
                  officer={activeOfficer}
                  attendance={attendance}
                  accounts={myAccounts}
                  payments={myPayments}
                  leads={myLeads}
                  taSlabs={taSlabs}
                  offlineQueue={offlineQueue}
                  isOnline={isOnline}
                  isSyncing={isSyncing}
                  onSyncOffline={syncOfflineQueue}
                  onLogTrackPing={handleLogTrackPing}
                  onExitPhoneMode={onExitPhoneMode}
                />
              }
            />
          )}
        </main>

        {/* Bottom 5-Tab Navigation Matching Updated Mermaid Flowchart */}
        <nav
          aria-label="Mobile app navigation"
          className="sticky bottom-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 px-1 py-2"
        >
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'lookup', label: 'Lookup', icon: Search },
              { id: 'collect', label: 'Collect', icon: ClipboardList },
              { id: 'receipts', label: 'Receipts', icon: FileCheck2 },
              { id: 'activities', label: 'Activities', icon: Briefcase },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl transition-colors ${
                  active
                    ? 'text-[#0052CC] dark:text-blue-400 font-bold'
                    : 'text-slate-500 dark:text-slate-400 font-medium'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
