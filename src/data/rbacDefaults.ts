import { FeatureAction, ModuleId, PermissionMatrix, RoleCode } from '../types/domain';

export interface ModuleDefinition {
  id: ModuleId;
  label: string;
  shortLabel: string;
  section: 'Operations' | 'Collections & Workflow' | 'Data & Intelligence' | 'Administration';
  features: { action: FeatureAction; label: string }[];
}

export const MODULE_DEFINITIONS: ModuleDefinition[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Dashboard',
    section: 'Operations',
    features: [{ action: 'view', label: 'View Dashboard' }],
  },
  {
    id: 'branch_management',
    label: 'Branch Management',
    shortLabel: 'Branches',
    section: 'Administration',
    features: [
      { action: 'view', label: 'View Branches' },
      { action: 'create', label: 'Add Branch' },
      { action: 'edit', label: 'Edit / Geofence' },
      { action: 'delete', label: 'Disable Branch' },
    ],
  },
  {
    id: 'account_management',
    label: 'Account Management',
    shortLabel: 'Accounts',
    section: 'Operations',
    features: [
      { action: 'view', label: 'View Accounts' },
      { action: 'reassign', label: 'Reassign Officer' },
      { action: 'create', label: 'Raise Settlement / Demise' },
      { action: 'exportExcel', label: 'Export Excel' },
    ],
  },
  {
    id: 'allocation_management',
    label: 'Allocation Management',
    shortLabel: 'Allocations',
    section: 'Operations',
    features: [
      { action: 'view', label: 'View Workbench' },
      { action: 'reassign', label: 'Allocate / De-allocate' },
    ],
  },
  {
    id: 'route_optimization',
    label: 'Route Optimization & Map',
    shortLabel: 'Route & Map',
    section: 'Operations',
    features: [
      { action: 'view', label: 'View Map & Zones' },
      { action: 'edit', label: 'Run Route Optimization' },
    ],
  },
  {
    id: 'fos_monitoring',
    label: 'FOS Monitoring',
    shortLabel: 'FOS Monitor',
    section: 'Operations',
    features: [
      { action: 'view', label: 'View Field Performance' },
      { action: 'create', label: 'Log Field Visit' },
    ],
  },
  {
    id: 'settlement_management',
    label: 'Settlement Management',
    shortLabel: 'Settlements',
    section: 'Collections & Workflow',
    features: [
      { action: 'view', label: 'View Settlements' },
      { action: 'create', label: 'Raise Settlement Request' },
      { action: 'approve', label: 'Approve / Reject / Complete' },
    ],
  },
  {
    id: 'payment_monitoring',
    label: 'Payment Monitoring',
    shortLabel: 'Payments',
    section: 'Collections & Workflow',
    features: [
      { action: 'view', label: 'View Payments & Digital' },
      { action: 'create', label: 'Record Receipt' },
      { action: 'approve', label: 'Reconcile / Approve Receipt' },
    ],
  },
  {
    id: 'digital_communication',
    label: 'Digital Communication',
    shortLabel: 'Digital Comms',
    section: 'Collections & Workflow',
    features: [
      { action: 'view', label: 'View Templates & Campaigns' },
      { action: 'create', label: 'Manage Templates' },
      { action: 'createCampaign', label: 'Create Campaign' },
    ],
  },
  {
    id: 'lead_management',
    label: 'Lead Management',
    shortLabel: 'Leads',
    section: 'Collections & Workflow',
    features: [
      { action: 'view', label: 'View Leads' },
      { action: 'create', label: 'Capture Lead' },
      { action: 'reassign', label: 'Assign / Convert Lead' },
    ],
  },
  {
    id: 'demise_management',
    label: 'Demise Management',
    shortLabel: 'Demise',
    section: 'Collections & Workflow',
    features: [
      { action: 'view', label: 'View Demise Cases' },
      { action: 'create', label: 'Mark Demise & Upload Docs' },
      { action: 'approve', label: 'Approve / Settle Claim' },
    ],
  },
  {
    id: 'bulk_upload',
    label: 'Bulk Upload Center',
    shortLabel: 'Bulk Center',
    section: 'Data & Intelligence',
    features: [
      { action: 'view', label: 'View Bulk Grid' },
      { action: 'upload', label: 'New Bulk Upload' },
      { action: 'downloadTemplate', label: 'Download Template' },
      { action: 'downloadFailure', label: 'Download Failure File' },
      { action: 'exportExcel', label: 'Export Excel' },
      { action: 'exportPdf', label: 'Export PDF' },
    ],
  },
  {
    id: 'data_upload_validation',
    label: 'Data Upload & Validation Center',
    shortLabel: 'Data Validation',
    section: 'Data & Intelligence',
    features: [
      { action: 'view', label: 'View Data Center' },
      { action: 'upload', label: 'Upload & Validate Data' },
      { action: 'replaceDataset', label: 'Replace Active Dataset' },
      { action: 'rollbackDataset', label: 'Rollback / Reset Data' },
    ],
  },
  {
    id: 'reports_exports',
    label: 'Reports & Exports',
    shortLabel: 'Reports',
    section: 'Data & Intelligence',
    features: [
      { action: 'view', label: 'View Repository & Scheduler' },
      { action: 'exportExcel', label: 'Export Excel' },
      { action: 'exportPdf', label: 'Export PDF' },
    ],
  },
  {
    id: 'mis_analytics',
    label: 'MIS & Analytics',
    shortLabel: 'MIS Analytics',
    section: 'Data & Intelligence',
    features: [{ action: 'view', label: 'View MIS Analytics' }],
  },
  {
    id: 'travel_allowance',
    label: 'Travel Allowance',
    shortLabel: 'Travel & TA',
    section: 'Administration',
    features: [
      { action: 'view', label: 'View Road Distance & TA' },
      { action: 'editTaSlabs', label: 'Edit TA Slabs' },
    ],
  },
  {
    id: 'user_access',
    label: 'User Access Management',
    shortLabel: 'User Access',
    section: 'Administration',
    features: [
      { action: 'view', label: 'View Users & Audit Log' },
      { action: 'create', label: 'Create User' },
      { action: 'edit', label: 'Edit User & Templates' },
      { action: 'delete', label: 'Delete / Deactivate User' },
    ],
  },
];

export const ROLE_LABELS: Record<RoleCode, string> = {
  HO: 'HO / Admin',
  ZH: 'Zonal Head',
  SH: 'State Head',
  BM: 'Branch Manager',
  CM: 'Collection Manager',
  RO: 'Relationship Officer',
  CO: 'Collection Officer',
};

function allTrue(mod: ModuleDefinition): Record<FeatureAction, boolean> {
  const out: Partial<Record<FeatureAction, boolean>> = {};
  for (const f of mod.features) out[f.action] = true;
  return out as Record<FeatureAction, boolean>;
}

export function buildDefaultRoleTemplates(): Record<RoleCode, PermissionMatrix> {
  const hoFull: PermissionMatrix = {};
  for (const mod of MODULE_DEFINITIONS) {
    hoFull[mod.id] = allTrue(mod);
  }

  const managerTemplate: PermissionMatrix = {
    dashboard: { view: true },
    account_management: { view: true, reassign: true, create: true, exportExcel: true },
    allocation_management: { view: true, reassign: true },
    route_optimization: { view: true, edit: true },
    fos_monitoring: { view: true, create: true },
    settlement_management: { view: true, create: true, approve: true },
    payment_monitoring: { view: true, create: true, approve: true },
    lead_management: { view: true, create: true, reassign: true },
    demise_management: { view: true, create: true, approve: true },
    bulk_upload: {
      view: true,
      upload: true,
      downloadTemplate: true,
      downloadFailure: true,
      exportExcel: true,
      exportPdf: true,
    },
    reports_exports: { view: true, exportExcel: true, exportPdf: true },
    mis_analytics: { view: true },
  };

  const fieldOfficerTemplate: PermissionMatrix = {
    dashboard: { view: true },
    account_management: { view: true, reassign: false, create: true, exportExcel: false },
    route_optimization: { view: true, edit: false },
    fos_monitoring: { view: true, create: true },
    settlement_management: { view: true, create: true, approve: false },
    payment_monitoring: { view: true, create: true, approve: false },
    lead_management: { view: true, create: true, reassign: false },
    demise_management: { view: true, create: true, approve: false },
  };

  const clone = (m: PermissionMatrix): PermissionMatrix => JSON.parse(JSON.stringify(m));

  return {
    HO: clone(hoFull),
    ZH: clone(managerTemplate),
    SH: clone(managerTemplate),
    BM: clone(managerTemplate),
    CM: clone(managerTemplate),
    RO: clone(fieldOfficerTemplate),
    CO: clone(fieldOfficerTemplate),
  };
}

export function hasModuleAccess(perms: PermissionMatrix, moduleId: ModuleId): boolean {
  return Boolean(perms[moduleId]?.view);
}

export function hasFeatureAccess(
  perms: PermissionMatrix,
  moduleId: ModuleId,
  action: FeatureAction
): boolean {
  return Boolean(perms[moduleId]?.view && perms[moduleId]?.[action]);
}
