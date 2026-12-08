import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './store/AppContext';
import { Layout } from './components/Layout';
import { MobileFieldMode } from './components/MobileFieldMode';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AuthLoginGate } from './components/AuthLoginGate';
import { DashboardView } from './components/modules/DashboardView';
import { BranchManagementView } from './components/modules/BranchManagementView';
import { AccountManagementView } from './components/modules/AccountManagementView';
import { AllocationManagementView } from './components/modules/AllocationManagementView';
import { RouteOptimizationView } from './components/modules/RouteOptimizationView';
import { FosMonitoringView } from './components/modules/FosMonitoringView';
import { SettlementManagementView } from './components/modules/SettlementManagementView';
import { PaymentMonitoringView } from './components/modules/PaymentMonitoringView';
import { DigitalCommunicationView } from './components/modules/DigitalCommunicationView';
import { LeadManagementView } from './components/modules/LeadManagementView';
import { DemiseManagementView } from './components/modules/DemiseManagementView';
import { BulkUploadCenterView } from './components/modules/BulkUploadCenterView';
import { DataUploadValidationView } from './components/modules/DataUploadValidationView';
import { ReportsExportsView } from './components/modules/ReportsExportsView';
import { MisAnalyticsView } from './components/modules/MisAnalyticsView';
import { TravelAllowanceView } from './components/modules/TravelAllowanceView';
import { UserAccessManagementView } from './components/modules/UserAccessManagementView';

function ModuleRouter() {
  const { activeModule, setActiveModule, canViewModule, currentUser } = useApp();

  if (!canViewModule(activeModule)) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center max-w-lg mx-auto mt-12">
        <div className="w-12 h-12 rounded-full bg-red-50 dark:bg-red-950/40 text-[#DE350B] flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Module Access Restricted
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
          Your active account (<strong>{currentUser.name} · {currentUser.role}</strong>) does not have permission to view this module under the current RBAC policy.
        </p>
        <button
          onClick={() => setActiveModule('dashboard')}
          className="mt-5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-blue-700"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  switch (activeModule) {
    case 'dashboard':
      return <DashboardView />;
    case 'branch_management':
      return <BranchManagementView />;
    case 'account_management':
      return <AccountManagementView />;
    case 'allocation_management':
      return <AllocationManagementView />;
    case 'route_optimization':
      return <RouteOptimizationView />;
    case 'fos_monitoring':
      return <FosMonitoringView />;
    case 'settlement_management':
      return <SettlementManagementView />;
    case 'payment_monitoring':
      return <PaymentMonitoringView />;
    case 'digital_communication':
      return <DigitalCommunicationView />;
    case 'lead_management':
      return <LeadManagementView />;
    case 'demise_management':
      return <DemiseManagementView />;
    case 'bulk_upload':
      return <BulkUploadCenterView />;
    case 'data_upload_validation':
      return <DataUploadValidationView />;
    case 'reports_exports':
      return <ReportsExportsView />;
    case 'mis_analytics':
      return <MisAnalyticsView />;
    case 'travel_allowance':
      return <TravelAllowanceView />;
    case 'user_access':
      return <UserAccessManagementView />;
    default:
      return <DashboardView />;
  }
}

function AppShell() {
  const { authLoading, firebaseUser, toasts, dismissToast } = useApp();
  const [phoneMode, setPhoneMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches;
    return isStandalone || window.innerWidth < 640;
  });

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F4F6F8] dark:bg-[#0B1120] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[#0052CC] text-white font-display font-bold text-lg flex items-center justify-center mb-3 animate-pulse">
          IS
        </div>
        <div className="text-sm font-bold text-slate-900 dark:text-white">
          IIFL Samasta Finance
        </div>
        <div className="text-xs text-slate-500 mt-1">Checking your login &amp; cloud database...</div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <>
        <AuthLoginGate selectedPhoneMode={phoneMode} onSelectMode={setPhoneMode} />
        <OfflineIndicator />
      </>
    );
  }

  if (phoneMode) {
    return (
      <>
        <MobileFieldMode onExitPhoneMode={() => setPhoneMode(false)} />
        <OfflineIndicator />
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 max-w-sm w-[92%] pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl shadow-lg border text-xs font-semibold ${
                t.type === 'success'
                  ? 'bg-white dark:bg-slate-900 border-[#36B37E] text-slate-900 dark:text-white'
                  : t.type === 'warning'
                  ? 'bg-amber-50 dark:bg-slate-900 border-[#FFAB00] text-amber-950 dark:text-amber-200'
                  : 'bg-white dark:bg-slate-900 border-[#0052CC] text-slate-900 dark:text-white'
              }`}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-slate-700"
                aria-label="Dismiss message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <Layout onOpenPhoneMode={() => setPhoneMode(true)}>
      <ModuleRouter />
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
