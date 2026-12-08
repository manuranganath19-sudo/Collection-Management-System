import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  CreditCard,
  Database,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Handshake,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Moon,
  Navigation,
  ShieldCheck,
  Smartphone,
  Sun,
  Target,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { MODULE_DEFINITIONS, ROLE_LABELS } from '../data/rbacDefaults';
import { useApp } from '../store/AppContext';
import { ModuleId } from '../types/domain';
import { MobileConnectModal } from './MobileConnectModal';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';

const MODULE_ICONS: Record<ModuleId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  branch_management: Building2,
  account_management: Users,
  allocation_management: GitBranch,
  route_optimization: Map,
  fos_monitoring: Activity,
  settlement_management: Handshake,
  payment_monitoring: CreditCard,
  digital_communication: MessageSquare,
  lead_management: Target,
  demise_management: HeartHandshake,
  bulk_upload: UploadCloud,
  data_upload_validation: Database,
  reports_exports: FileText,
  mis_analytics: BarChart3,
  travel_allowance: Navigation,
  user_access: ShieldCheck,
};

export function Layout({
  children,
  onOpenPhoneMode,
}: {
  children: React.ReactNode;
  onOpenPhoneMode?: () => void;
}) {
  const {
    activeModule,
    setActiveModule,
    darkMode,
    toggleDarkMode,
    quotaExceeded,
    firebaseUser,
    cloudCounts,
    signOutCloud,
    currentUser,
    users,
    switchUser,
    canViewModule,
    selectedZoneId,
    selectedState,
    selectedBranchId,
    setSelectedZoneId,
    setSelectedState,
    setSelectedBranchId,
    availableZones,
    availableStates,
    availableBranches,
    isZoneLocked,
    isStateLocked,
    isBranchLocked,
    datasetMode,
    uploadedDatasetName,
    uploadedDatasetDate,
    toasts,
    dismissToast,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  const visibleModules = MODULE_DEFINITIONS.filter((m) => canViewModule(m.id));
  const sections = ['Operations', 'Collections & Workflow', 'Data & Intelligence', 'Administration'] as const;
  const currentModDef = MODULE_DEFINITIONS.find((m) => m.id === activeModule);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0052CC] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            IS
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate font-display">
              IIFL Samasta
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Portfolio &amp; Field Ops
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5" aria-label="Main modules">
        {sections.map((sec) => {
          const items = visibleModules.filter((m) => m.section === sec);
          if (items.length === 0) return null;
          return (
            <div key={sec}>
              <div className="px-2.5 mb-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                {sec}
              </div>
              <div className="space-y-0.5">
                {items.map((mod) => {
                  const Icon = MODULE_ICONS[mod.id];
                  const isActive = activeModule === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        setActiveModule(mod.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors text-left focus-visible:outline-2 focus-visible:outline-[#0052CC] ${
                        isActive
                          ? 'bg-[#0052CC]/10 dark:bg-blue-500/15 text-[#0052CC] dark:text-blue-400 font-semibold'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{mod.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Signed-in operator summary & Cloud DB count */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
        <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
          {firebaseUser?.displayName || currentUser.name}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {firebaseUser?.email || `${ROLE_LABELS[currentUser.role]} · ${currentUser.employeeId}`}
        </div>
        <div className="text-[10px] text-[#36B37E] font-semibold">
          Cloud DB Saved: {cloudCounts.branches} Br · {cloudCounts.customers} Cust · {cloudCounts.payments} Pay · {cloudCounts.visits} Vst
        </div>
        {currentUser.pendingPermissions && (
          <div className="text-[11px] text-[#D97706] dark:text-amber-400 font-medium">
            Updated permissions pending next sign-in
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F8] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Mandatory Google Maps Demo Key Quota Banner (Section 8 Case A) */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-72 max-w-[85vw] h-full">{SidebarContent}</div>
            <div className="flex-1 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="font-semibold text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                  IIFL Samasta
                </span>
                <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
                <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {currentModDef?.label || 'Dashboard'}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {/* Role Switcher for Demo & RBAC verification */}
              <div className="flex items-center gap-1.5">
                <label htmlFor="role-switcher" className="text-xs text-slate-500 dark:text-slate-400 hidden md:inline whitespace-nowrap">
                  Role View
                </label>
                <select
                  id="role-switcher"
                  value={currentUser.id}
                  onChange={(e) => switchUser(e.target.value)}
                  className="max-w-[190px] sm:max-w-[230px] px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-[#0052CC]"
                >
                  {users
                    .filter((u) => u.status === 'Active')
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.role} ({ROLE_LABELS[u.role]}) · {u.name}
                      </option>
                    ))}
                </select>
              </div>

              {onOpenPhoneMode && (
                <button
                  type="button"
                  onClick={onOpenPhoneMode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#0052CC]/30 bg-[#0052CC]/10 dark:bg-blue-500/20 text-[#0052CC] dark:text-blue-300 hover:bg-[#0052CC]/15 transition-colors whitespace-nowrap"
                  title="Switch to Field Officer Phone App Mode"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Phone Mode</span>
                </button>
              )}

              <PWAInstallButton />

              <button
                type="button"
                onClick={() => setMobileModalOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  firebaseUser
                    ? 'border-[#36B37E]/50 bg-emerald-50 dark:bg-emerald-950/40 text-[#006644] dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{firebaseUser ? 'Mobile Sync On' : 'Connect Mobile'}</span>
              </button>

              <button
                type="button"
                onClick={toggleDarkMode}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                aria-label="Toggle light and dark theme"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={signOutCloud}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-[#DE350B] dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
                title="Sign out of Web & Mobile App"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Sign Out</span>
              </button>
            </div>
          </header>

          {/* Global Geography Filter Bar & Active Dataset Banner */}
          <div className="bg-white/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Zone Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Zone</span>
                <div className="relative flex items-center">
                  <select
                    aria-label="Global Zone Filter"
                    disabled={isZoneLocked}
                    value={isZoneLocked ? availableZones[0]?.id || '' : selectedZoneId}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                    className="pl-2.5 pr-7 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 disabled:opacity-75 disabled:bg-slate-100 dark:disabled:bg-slate-800/60"
                  >
                    {!isZoneLocked && <option value="ALL">All Zones ({availableZones.length})</option>}
                    {availableZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                  {isZoneLocked && <Lock className="w-3 h-3 text-slate-400 absolute right-2 pointer-events-none" />}
                </div>
              </div>

              {/* State Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">State</span>
                <div className="relative flex items-center">
                  <select
                    aria-label="Global State Filter"
                    disabled={isStateLocked}
                    value={isStateLocked ? availableStates[0] || '' : selectedState}
                    onChange={(e) => setSelectedState(e.target.value)}
                    className="pl-2.5 pr-7 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 disabled:opacity-75 disabled:bg-slate-100 dark:disabled:bg-slate-800/60"
                  >
                    {!isStateLocked && <option value="ALL">All States ({availableStates.length})</option>}
                    {availableStates.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  {isStateLocked && <Lock className="w-3 h-3 text-slate-400 absolute right-2 pointer-events-none" />}
                </div>
              </div>

              {/* Branch Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Branch</span>
                <div className="relative flex items-center">
                  <select
                    aria-label="Global Branch Filter"
                    disabled={isBranchLocked}
                    value={isBranchLocked ? availableBranches[0]?.id || '' : selectedBranchId}
                    onChange={(e) => setSelectedBranchId(e.target.value)}
                    className="pl-2.5 pr-7 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 disabled:opacity-75 disabled:bg-slate-100 dark:disabled:bg-slate-800/60"
                  >
                    {!isBranchLocked && <option value="ALL">All Branches ({availableBranches.length})</option>}
                    {availableBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.id})
                      </option>
                    ))}
                  </select>
                  {isBranchLocked && <Lock className="w-3 h-3 text-slate-400 absolute right-2 pointer-events-none" />}
                </div>
              </div>
            </div>

            {/* Active Dataset Source Banner (Section 27.3) */}
            <div className="flex items-center gap-2 text-xs">
              <FileSpreadsheet className={`w-3.5 h-3.5 ${datasetMode === 'uploaded' ? 'text-[#0052CC]' : 'text-slate-400'}`} />
              <span className="text-slate-600 dark:text-slate-300">
                {datasetMode === 'demo' ? (
                  <>
                    Running on <strong className="font-semibold text-slate-800 dark:text-slate-100">Demo Dataset</strong>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span>16 Branches / 1,000 Customers</span>
                  </>
                ) : (
                  <>
                    <strong className="font-semibold text-[#0052CC] dark:text-blue-400">Uploaded Session Data:</strong>{' '}
                    {uploadedDatasetName}
                    {uploadedDatasetDate ? ` (${uploadedDatasetDate})` : ''}
                  </>
                )}
              </span>
              {canViewModule('data_upload_validation') && activeModule !== 'data_upload_validation' && (
                <button
                  type="button"
                  onClick={() => setActiveModule('data_upload_validation')}
                  className="text-xs font-medium text-[#0052CC] dark:text-blue-400 hover:underline whitespace-nowrap"
                >
                  Manage Data
                </button>
              )}
            </div>
          </div>

          {/* Main Content Viewport */}
          <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
        </div>
      </div>

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg shadow-lg border text-xs font-medium transition-all ${
              t.type === 'success'
                ? 'bg-white dark:bg-slate-900 border-[#36B37E] text-slate-900 dark:text-slate-100'
                : t.type === 'error'
                ? 'bg-white dark:bg-slate-900 border-[#DE350B] text-[#DE350B] dark:text-red-400'
                : t.type === 'warning'
                ? 'bg-white dark:bg-slate-900 border-[#FFAB00] text-slate-900 dark:text-slate-100'
                : 'bg-white dark:bg-slate-900 border-[#0052CC] text-slate-900 dark:text-slate-100'
            }`}
          >
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <OfflineIndicator />
      <MobileConnectModal open={mobileModalOpen} onClose={() => setMobileModalOpen(false)} />
    </div>
  );
}
