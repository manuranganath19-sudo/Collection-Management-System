import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Edit3,
  History,
  KeyRound,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { MODULE_DEFINITIONS, ROLE_LABELS } from '../../data/rbacDefaults';
import {
  AppUser,
  FeatureAction,
  ModuleId,
  PermissionMatrix,
  RoleCode,
} from '../../types/domain';
import { StatusText } from '../ui/KpiCard';

const ALL_ROLES: RoleCode[] = ['HO', 'ZH', 'SH', 'BM', 'CM', 'RO', 'CO'];

function cloneMatrix(m: PermissionMatrix): PermissionMatrix {
  return JSON.parse(JSON.stringify(m || {}));
}

export function UserAccessManagementView() {
  const {
    users,
    currentUser,
    zones,
    branches,
    roleTemplates,
    auditLogs,
    canPerform,
    createUser,
    updateUser,
    deleteUser,
    updateRoleTemplate,
    switchUser,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'users' | 'templates' | 'audit'>('users');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | RoleCode>('ALL');
  const [auditCategory, setAuditCategory] = useState<string>('ALL');

  // Role Template Editor state
  const [selectedTemplateRole, setSelectedTemplateRole] = useState<RoleCode>('BM');
  const [draftTemplate, setDraftTemplate] = useState<PermissionMatrix>(() =>
    cloneMatrix(roleTemplates['BM'])
  );

  // User Create / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmpId, setFormEmpId] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<RoleCode>('BM');
  const [formStatus, setFormStatus] = useState<'Active' | 'Inactive'>('Active');
  const [formZoneIds, setFormZoneIds] = useState<string[]>([]);
  const [formStates, setFormStates] = useState<string[]>([]);
  const [formBranchIds, setFormBranchIds] = useState<string[]>([]);
  const [formPerms, setFormPerms] = useState<PermissionMatrix>({});
  const [applyNextSignIn, setApplyNextSignIn] = useState<boolean>(true);

  const canCreate = canPerform('user_access', 'create');
  const canEdit = canPerform('user_access', 'edit');
  const canDelete = canPerform('user_access', 'delete');

  const allStates = useMemo(() => zones.flatMap((z) => z.states), [zones]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        u.name.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        u.employeeId.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, search]);

  const filteredAudits = useMemo(() => {
    return auditLogs.filter((l) => auditCategory === 'ALL' || l.category === auditCategory);
  }, [auditLogs, auditCategory]);

  const applyRoleGeographyDefaults = (role: RoleCode) => {
    if (role === 'HO') {
      setFormZoneIds(zones.map((z) => z.id));
      setFormStates(allStates);
      setFormBranchIds(branches.map((b) => b.id));
    } else if (role === 'ZH') {
      const z = zones[0];
      setFormZoneIds([z.id]);
      setFormStates(z.states);
      setFormBranchIds(branches.filter((b) => b.zoneId === z.id).map((b) => b.id));
    } else if (role === 'SH') {
      const st = zones[0].states[0];
      setFormZoneIds([zones[0].id]);
      setFormStates([st]);
      setFormBranchIds(branches.filter((b) => b.state === st).map((b) => b.id));
    } else {
      const br = branches[0];
      setFormZoneIds([br.zoneId]);
      setFormStates([br.state]);
      setFormBranchIds([br.id]);
    }
  };

  const openCreateModal = () => {
    setEditingUserId(null);
    setFormName('');
    setFormEmpId(`EMP-${Math.floor(2000 + Math.random() * 7900)}`);
    setFormEmail('');
    setFormRole('BM');
    setFormStatus('Active');
    applyRoleGeographyDefaults('BM');
    setFormPerms(cloneMatrix(roleTemplates['BM']));
    setApplyNextSignIn(true);
    setModalOpen(true);
  };

  const openEditModal = (u: AppUser) => {
    setEditingUserId(u.id);
    setFormName(u.name);
    setFormEmpId(u.employeeId);
    setFormEmail(u.email);
    setFormRole(u.role);
    setFormStatus(u.status);
    setFormZoneIds([...u.zoneIds]);
    setFormStates([...u.states]);
    setFormBranchIds([...u.branchIds]);
    setFormPerms(cloneMatrix(u.pendingPermissions || u.permissions));
    setApplyNextSignIn(true);
    setModalOpen(true);
  };

  const handleRoleChangeInModal = (newRole: RoleCode) => {
    setFormRole(newRole);
    applyRoleGeographyDefaults(newRole);
    setFormPerms(cloneMatrix(roleTemplates[newRole]));
  };

  const handleSelectSingleZone = (zoneId: string) => {
    const z = zones.find((x) => x.id === zoneId);
    if (!z) return;
    setFormZoneIds([z.id]);
    setFormStates(z.states);
    setFormBranchIds(branches.filter((b) => b.zoneId === z.id).map((b) => b.id));
  };

  const handleToggleStateForSH = (stateName: string) => {
    const nextStates = formStates.includes(stateName)
      ? formStates.filter((s) => s !== stateName)
      : [...formStates, stateName];
    if (nextStates.length === 0) return;
    const derivedZones = Array.from(
      new Set(zones.filter((z) => z.states.some((st) => nextStates.includes(st))).map((z) => z.id))
    );
    const derivedBranches = branches.filter((b) => nextStates.includes(b.state)).map((b) => b.id);
    setFormStates(nextStates);
    setFormZoneIds(derivedZones);
    setFormBranchIds(derivedBranches);
  };

  const handleSelectSingleBranch = (branchId: string) => {
    const br = branches.find((b) => b.id === branchId);
    if (!br) return;
    setFormBranchIds([br.id]);
    setFormStates([br.state]);
    setFormZoneIds([br.zoneId]);
  };

  const toggleMatrixPermission = (
    setter: React.Dispatch<React.SetStateAction<PermissionMatrix>>,
    moduleId: ModuleId,
    action: FeatureAction
  ) => {
    setter((prev) => {
      const next = cloneMatrix(prev);
      if (!next[moduleId]) next[moduleId] = {};
      const currentVal = Boolean(next[moduleId]![action]);
      if (action === 'view' && currentVal) {
        // Disabling module view disables all sub-actions
        next[moduleId] = {};
      } else {
        next[moduleId]![action] = !currentVal;
        if (action !== 'view' && !currentVal) {
          next[moduleId]!.view = true;
        }
      }
      return next;
    });
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmpId.trim()) return;
    if (editingUserId) {
      updateUser(
        editingUserId,
        {
          name: formName.trim(),
          employeeId: formEmpId.trim(),
          email: formEmail.trim() || `${formEmpId.toLowerCase()}@samasta.in`,
          role: formRole,
          status: formStatus,
          zoneIds: formZoneIds,
          states: formStates,
          branchIds: formBranchIds,
          permissions: formPerms,
        },
        applyNextSignIn
      );
    } else {
      createUser({
        name: formName.trim(),
        employeeId: formEmpId.trim(),
        email: formEmail.trim() || `${formEmpId.toLowerCase()}@samasta.in`,
        role: formRole,
        status: formStatus,
        zoneIds: formZoneIds,
        states: formStates,
        branchIds: formBranchIds,
        permissions: formPerms,
      });
    }
    setModalOpen(false);
  };

  const selectTemplateRole = (role: RoleCode) => {
    setSelectedTemplateRole(role);
    setDraftTemplate(cloneMatrix(roleTemplates[role]));
  };

  const describeGeography = (u: AppUser) => {
    if (u.role === 'HO') {
      return u.branchIds.length === branches.length
        ? 'Pan-India (All 4 Zones · 16 Branches)'
        : `Custom HO (${u.branchIds.length} Branches)`;
    }
    if (u.role === 'ZH') {
      const zName = zones.find((z) => z.id === u.zoneIds[0])?.name || u.zoneIds[0];
      return `${zName} (${u.branchIds.length} Branches)`;
    }
    if (u.role === 'SH') {
      return `${u.states.join(', ')} (${u.branchIds.length} Branches)`;
    }
    const br = branches.find((b) => b.id === u.branchIds[0]);
    return br ? `${br.name} (${br.state})` : u.branchIds[0];
  };

  const countEnabledModules = (perms: PermissionMatrix) =>
    MODULE_DEFINITIONS.filter((m) => perms[m.id]?.view).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0052CC] dark:text-blue-400">
            <ShieldCheck className="w-4 h-4" />
            Dynamic Role-Based Access Control (RBAC)
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            User Access Management
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Configure individual user permissions (including restricted HO accounts), geography boundaries, default role templates, and audit trail.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] hover:bg-blue-700 text-white transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create User
            </button>
          )}
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-1">
          {[
            { id: 'users' as const, label: `Users & Permissions (${users.length})`, icon: Users },
            { id: 'templates' as const, label: 'Role Permission Templates (7 Roles)', icon: KeyRound },
            { id: 'audit' as const, label: `Access & Operational Audit Log (${auditLogs.length})`, icon: History },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#0052CC]/10 text-[#0052CC] dark:bg-blue-500/20 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#FFAB00]" />
          Permission updates apply on the user&apos;s next sign-in (test via top Role Switcher)
        </div>
      </div>

      {/* TAB 1: USERS TABLE */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by User Name, User ID, Employee ID..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0052CC]"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {(['ALL', ...ALL_ROLES] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                    roleFilter === r
                      ? 'bg-[#0052CC] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {r === 'ALL' ? 'All Roles' : r}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">User Name</th>
                  <th className="py-3 px-4">User ID / Emp ID</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Geography / Branch Scope</th>
                  <th className="py-3 px-4">Modules Enabled</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredUsers.map((u) => {
                  const isActiveSession = u.id === currentUser.id;
                  const modCount = countEnabledModules(u.permissions);
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                          {u.name}
                          {u.isSuperAdmin && (
                            <span className="text-[10px] font-semibold text-[#0052CC] dark:text-blue-400">
                              (Super Admin)
                            </span>
                          )}
                          {isActiveSession && (
                            <span className="text-[10px] font-semibold text-[#36B37E]">· Current</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-700 dark:text-slate-300 tabular-nums">
                        <div>{u.id}</div>
                        <div className="text-slate-400">{u.employeeId}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{u.role}</div>
                        <div className="text-[11px] text-slate-500">{ROLE_LABELS[u.role]}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs">
                        {describeGeography(u)}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {modCount} / {MODULE_DEFINITIONS.length}
                        </span>
                        {u.pendingPermissions && (
                          <div className="text-[10px] text-[#FFAB00] font-medium mt-0.5">
                            Pending update on next sign-in
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText
                          label={u.status}
                          tone={u.status === 'Active' ? 'success' : 'danger'}
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!isActiveSession && u.status === 'Active' && (
                            <button
                              onClick={() => switchUser(u.id)}
                              title="Sign in as this user to test RBAC"
                              className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Test Sign-In
                            </button>
                          )}
                          {canEdit && (
                            <button
                              onClick={() => openEditModal(u)}
                              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit User & Permission Matrix"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && !u.isSuperAdmin && (
                            <button
                              onClick={() => deleteUser(u.id)}
                              className="p-1.5 rounded-md text-[#DE350B] hover:bg-red-50 dark:hover:bg-red-950/30"
                              title="Delete User"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ROLE PERMISSION TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {ALL_ROLES.map((r) => (
                <button
                  key={r}
                  onClick={() => selectTemplateRole(r)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    selectedTemplateRole === r
                      ? 'bg-[#0052CC] text-white border-[#0052CC]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {r} · {ROLE_LABELS[r]}
                </button>
              ))}
            </div>

            {canEdit && (
              <button
                onClick={() => updateRoleTemplate(selectedTemplateRole, draftTemplate)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#36B37E] hover:bg-emerald-600 text-white transition-colors"
              >
                <Check className="w-4 h-4" />
                Save Default Template for {selectedTemplateRole}
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500">
            Default template pre-fills permissions when creating a new <strong>{ROLE_LABELS[selectedTemplateRole]}</strong>. Individual users can always be overridden independently in the Users tab.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {MODULE_DEFINITIONS.map((mod) => {
              const modPerms = draftTemplate[mod.id] || {};
              return (
                <div
                  key={mod.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 bg-slate-50/60 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {mod.label}
                    </span>
                    <span className="text-[10px] text-slate-400">{mod.section}</span>
                  </div>
                  <div className="space-y-1.5">
                    {mod.features.map((feat) => (
                      <label
                        key={feat.action}
                        className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={Boolean(modPerms[feat.action])}
                          onChange={() => toggleMatrixPermission(setDraftTemplate, mod.id, feat.action)}
                          className="rounded border-slate-300 text-[#0052CC] focus:ring-[#0052CC]"
                        />
                        <span>{feat.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT LOG */}
      {activeTab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
            {['ALL', 'RBAC', 'Branch', 'Allocation', 'Settlement', 'TA', 'Bulk', 'DataUpload', 'MobileSync'].map(
              (cat) => (
                <button
                  key={cat}
                  onClick={() => setAuditCategory(cat)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md ${
                    auditCategory === cat
                      ? 'bg-[#0052CC] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase text-slate-500">
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredAudits.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {log.actorName} <span className="text-slate-400">({log.actorRole})</span>
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-[#0052CC] dark:text-blue-400">
                      {log.category}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE / EDIT USER MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#0052CC]" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingUserId ? 'Edit User & Permission Overrides' : 'Create Enterprise User'}
                </h2>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Identity & Role */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Suresh Kulkarni"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employee ID *
                  </label>
                  <input
                    required
                    value={formEmpId}
                    onChange={(e) => setFormEmpId(e.target.value)}
                    placeholder="EMP-2041"
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="name@samasta.in"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Role *
                  </label>
                  <select
                    value={formRole}
                    onChange={(e) => handleRoleChangeInModal(e.target.value as RoleCode)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r} — {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as 'Active' | 'Inactive')}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
                {editingUserId && (
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={applyNextSignIn}
                        onChange={(e) => setApplyNextSignIn(e.target.checked)}
                        className="rounded border-slate-300 text-[#0052CC]"
                      />
                      <span>Apply permission edits on next sign-in</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Role-Specific Geography Mapping */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-800/40 space-y-3">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Geography Mapping ({ROLE_LABELS[formRole]})
                </div>

                {formRole === 'HO' && (
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    HO users default to Pan-India visibility ({branches.length} branches across 4 Zones), while their individual module/feature permissions can be restricted below (e.g., MIS Analyst or Audit-only HO).
                  </div>
                )}

                {formRole === 'ZH' && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Assigned Business Zone (1 Zone per ZH)
                    </label>
                    <select
                      value={formZoneIds[0] || zones[0].id}
                      onChange={(e) => handleSelectSingleZone(e.target.value)}
                      className="w-full max-w-sm px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name} ({z.states.join(', ')})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {formRole === 'SH' && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-2">
                      Assigned States (1 or more States)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {allStates.map((st) => {
                        const selected = formStates.includes(st);
                        return (
                          <button
                            type="button"
                            key={st}
                            onClick={() => handleToggleStateForSH(st)}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                              selected
                                ? 'bg-[#0052CC] text-white border-[#0052CC]'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(formRole === 'BM' || formRole === 'CM' || formRole === 'RO' || formRole === 'CO') && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Assigned Branch (Exactly 1 Branch)
                    </label>
                    <select
                      value={formBranchIds[0] || branches[0].id}
                      onChange={(e) => handleSelectSingleBranch(e.target.value)}
                      className="w-full max-w-md px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — {b.state} ({b.id})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Per-User Module & Feature Permission Matrix */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Module & Feature Permission Overrides
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Pre-populated from the {formRole} role template. Any module or feature can be customized for this specific user.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormPerms(cloneMatrix(roleTemplates[formRole]))}
                    className="text-[11px] font-semibold text-[#0052CC] hover:underline"
                  >
                    Reset to {formRole} Template
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {MODULE_DEFINITIONS.map((mod) => {
                    const mp = formPerms[mod.id] || {};
                    return (
                      <div
                        key={mod.id}
                        className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-white dark:bg-slate-900"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white mb-2">
                          {mod.label}
                        </div>
                        <div className="space-y-1">
                          {mod.features.map((f) => (
                            <label
                              key={f.action}
                              className="flex items-center gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(mp[f.action])}
                                onChange={() => toggleMatrixPermission(setFormPerms, mod.id, f.action)}
                                className="rounded border-slate-300 text-[#0052CC]"
                              />
                              <span>{f.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] hover:bg-blue-700 text-white"
                >
                  <UserCheck className="w-4 h-4" />
                  {editingUserId ? 'Save User & Permissions' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
