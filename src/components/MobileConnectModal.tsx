import React, { useState } from 'react';
import { Check, Cloud, Copy, Send, Smartphone, X } from 'lucide-react';
import { firebaseProjectConfig } from '../firebase';
import { useApp } from '../store/AppContext';
import { PaymentChannel } from '../types/domain';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function MobileConnectModal({ open, onClose }: Props) {
  const {
    firebaseUser,
    signInCloud,
    signOutCloud,
    scopedOfficers,
    scopedAccounts,
    triggerMobileSyncEvent,
    mobileEventsCount,
  } = useApp();

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [eventType, setEventType] = useState<'GPS_CHECKIN' | 'PAYMENT_RECEIPT'>('PAYMENT_RECEIPT');
  const [officerId, setOfficerId] = useState(scopedOfficers[0]?.id || 'FOS-001');
  const [amount, setAmount] = useState(2450);
  const [roadKm, setRoadKm] = useState(9.4);
  const [channel, setChannel] = useState<PaymentChannel>('UPI');
  const [remarks, setRemarks] = useState('Collected via Field Mobile App QR/UPI');
  const [sending, setSending] = useState(false);

  if (!open) return null;

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const targetAccount =
    scopedAccounts.find((a) => a.officerId === officerId) || scopedAccounts[0];

  const handleSimulate = async () => {
    if (!targetAccount) return;
    setSending(true);
    try {
      await triggerMobileSyncEvent({
        eventType,
        branchId: targetAccount.branchId,
        officerId,
        customerId: targetAccount.customerId,
        accountNumber: targetAccount.accountNumber,
        amount,
        roadDistanceKm: roadKm,
        channel,
        remarks,
      });
    } finally {
      setSending(false);
    }
  };

  const mobileConfigSnippet = JSON.stringify(
    {
      projectId: firebaseProjectConfig.projectId,
      firestoreDatabaseId: firebaseProjectConfig.firestoreDatabaseId,
      appId: firebaseProjectConfig.appId,
      collections: {
        mobileFieldEvents: '/mobileFieldEvents/{eventId}',
        branches: '/branches/{branchDocId}',
        userProfiles: '/userProfiles/{userId}',
      },
    },
    null,
    2
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-[#0052CC]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Mobile App Companion Sync
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Shared Firebase Firestore backend for your parallel field officer mobile app
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Cloud Auth Connection */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <Cloud className={`w-5 h-5 ${firebaseUser ? 'text-[#36B37E]' : 'text-slate-400'}`} />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {firebaseUser ? `Cloud Sync Active — ${firebaseUser.email}` : 'Sign in for Live Bidirectional Firestore Sync'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {firebaseUser
                    ? `Listening to /mobileFieldEvents in real time · ${mobileEventsCount} synced events`
                    : 'Authenticate with Google to read/write live documents shared with your mobile app'}
                </div>
              </div>
            </div>
            {firebaseUser ? (
              <button
                type="button"
                onClick={signOutCloud}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                onClick={signInCloud}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] transition-colors whitespace-nowrap"
              >
                Connect Google Account
              </button>
            )}
          </div>

          {/* Connection Parameters for Parallel Mobile App */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Shared Firebase Configuration (Connect your Flutter / Android / React Native App)
              </h3>
              <button
                type="button"
                onClick={() => copyText('cfg', mobileConfigSnippet)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0052CC] hover:underline"
              >
                {copiedKey === 'cfg' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'cfg' ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              {mobileConfigSnippet}
            </pre>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Point your mobile app SDK to project <span className="font-mono text-slate-700 dark:text-slate-200">{firebaseProjectConfig.projectId}</span> and database ID <span className="font-mono text-slate-700 dark:text-slate-200">{firebaseProjectConfig.firestoreDatabaseId}</span>. Writes to <span className="font-mono">/mobileFieldEvents</span> reflect instantaneously on Dashboard, FOS Monitoring, Payments, and TA.
            </p>
          </div>

          {/* Live Mobile Field Event Simulator */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Test Mobile-to-Web Real-Time Event
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Dispatch a field officer event (writes directly to Firestore when connected, or streams into local live state) to verify instant dashboard synchronization.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Event Type</label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as 'GPS_CHECKIN' | 'PAYMENT_RECEIPT')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="PAYMENT_RECEIPT">Mobile Payment Receipt (UPI / Cash)</option>
                  <option value="GPS_CHECKIN">Mobile GPS Check-In & Road Distance</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Field Officer</label>
                <select
                  value={officerId}
                  onChange={(e) => setOfficerId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {scopedOfficers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.role} · {o.branchId})
                    </option>
                  ))}
                </select>
              </div>
              {eventType === 'PAYMENT_RECEIPT' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Amount (INR)</label>
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Channel</label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as PaymentChannel)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    >
                      <option value="UPI">UPI</option>
                      <option value="QR">QR</option>
                      <option value="Cash">Cash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Google Routes Two-Wheeler Distance (KM)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={roadKm}
                    onChange={(e) => setRoadKm(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Field Remarks</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Target Account: <span className="font-mono text-slate-700 dark:text-slate-200">{targetAccount?.accountNumber || 'N/A'}</span>
              </span>
              <button
                type="button"
                disabled={sending || !targetAccount}
                onClick={handleSimulate}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#36B37E] text-white hover:bg-[#2a9d6d] disabled:opacity-50 transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? 'Syncing...' : 'Send Live Mobile Event'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
