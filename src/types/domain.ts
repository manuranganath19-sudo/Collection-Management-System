export type RoleCode = 'HO' | 'ZH' | 'SH' | 'BM' | 'CM' | 'RO' | 'CO';

export type ModuleId =
  | 'dashboard'
  | 'branch_management'
  | 'account_management'
  | 'allocation_management'
  | 'route_optimization'
  | 'fos_monitoring'
  | 'settlement_management'
  | 'payment_monitoring'
  | 'digital_communication'
  | 'lead_management'
  | 'demise_management'
  | 'bulk_upload'
  | 'data_upload_validation'
  | 'reports_exports'
  | 'mis_analytics'
  | 'travel_allowance'
  | 'user_access';

export type FeatureAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'reassign'
  | 'upload'
  | 'downloadTemplate'
  | 'downloadFailure'
  | 'exportExcel'
  | 'exportPdf'
  | 'editTaSlabs'
  | 'createCampaign'
  | 'replaceDataset'
  | 'rollbackDataset';

export type ModulePermissions = Partial<Record<FeatureAction, boolean>>;
export type PermissionMatrix = Partial<Record<ModuleId, ModulePermissions>>;

export type MapZoneCode = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8';

export const MAP_ZONES: { code: MapZoneCode; label: string; angleStart: number; angleEnd: number; color: string }[] = [
  { code: 'R1', label: 'R1 North', angleStart: -22.5, angleEnd: 22.5, color: '#0052CC' },
  { code: 'R2', label: 'R2 North-East', angleStart: 22.5, angleEnd: 67.5, color: '#00875A' },
  { code: 'R3', label: 'R3 East', angleStart: 67.5, angleEnd: 112.5, color: '#6554C0' },
  { code: 'R4', label: 'R4 South-East', angleStart: 112.5, angleEnd: 157.5, color: '#FF8B00' },
  { code: 'R5', label: 'R5 South', angleStart: 157.5, angleEnd: 202.5, color: '#00B8D9' },
  { code: 'R6', label: 'R6 South-West', angleStart: 202.5, angleEnd: 247.5, color: '#36B37E' },
  { code: 'R7', label: 'R7 West', angleStart: 247.5, angleEnd: 292.5, color: '#DE350B' },
  { code: 'R8', label: 'R8 North-West', angleStart: 292.5, angleEnd: 337.5, color: '#42526E' },
];

export interface BusinessZone {
  id: string;
  name: string;
  states: string[];
}

export interface Branch {
  id: string;
  name: string;
  zoneId: string;
  state: string;
  district: string;
  lat: number;
  lng: number;
  address: string;
  radiusKm: number;
  isHq?: boolean;
  status: 'Active' | 'Disabled';
}

export interface AppUser {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  role: RoleCode;
  isSuperAdmin?: boolean;
  status: 'Active' | 'Inactive';
  zoneIds: string[];
  states: string[];
  branchIds: string[];
  permissions: PermissionMatrix;
  pendingPermissions?: PermissionMatrix;
  lastModifiedAt?: string;
}

export interface FieldOfficer {
  id: string;
  employeeId: string;
  name: string;
  role: 'RO' | 'CO';
  branchId: string;
  state: string;
  zoneId: string;
  mapZone: MapZoneCode;
  capacity: number;
  phone: string;
  active: boolean;
  currentLat: number;
  currentLng: number;
  lastUpdated: string;
  todayDistanceKm: number;
  routeEfficiencyPct: number;
}

export type LobType = 'MFI' | 'IL' | 'DCL';
export type CollectionStatus = 'Current' | 'Overdue' | 'Paid' | 'Partially Paid' | 'Promise to Pay' | 'Settled' | 'Demise';

export interface LoanAccount {
  accountNumber: string;
  customerId: string;
  clientId: string;
  customerName: string;
  phone: string;
  branchId: string;
  state: string;
  zoneId: string;
  centerId?: string;
  centerName?: string;
  lob: LobType;
  loanType: string;
  productType: string;
  dpd: number;
  outstandingBalance: number;
  emiAmount: number;
  demandAmount: number;
  collectedAmount: number;
  collectionStatus: CollectionStatus;
  officerId: string;
  officerName: string;
  mapZone: MapZoneCode;
  lat: number;
  lng: number;
  address: string;
  lastPaymentDate: string;
  visitStatus: 'Visited' | 'Not Visited' | 'Rescheduled';
}

export interface FieldVisit {
  id: string;
  officerId: string;
  officerName: string;
  branchId: string;
  customerId: string;
  customerName: string;
  accountNumber: string;
  activityType: 'Collection Visit' | 'Center Meeting' | 'Recovery Follow-up' | 'Demise Verification' | 'Lead Visit';
  checkInTime: string;
  checkOutTime: string;
  startLocation: string;
  endLocation: string;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  roadDistanceKm: number;
  travelTimeMin: number;
  distanceSource: 'Google Routes API (Two-Wheeler)' | 'Uploaded Road Data';
  visitStatus: 'Visited' | 'Not Visited' | 'Rescheduled';
  remarks: string;
  photoLabel: string;
  collectedAmount: number;
  date: string;
  source?: 'Web' | 'Mobile App';
}

export type ReceiptStatus = 'Generated' | 'Pending' | 'Deposited' | 'Reconciled';
export type PaymentChannel = 'Cash' | 'UPI' | 'QR' | 'Bank Transfer' | 'Auto Debit';

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  accountNumber: string;
  customerId: string;
  customerName: string;
  branchId: string;
  officerId: string;
  officerName: string;
  amount: number;
  demandAmount: number;
  channel: PaymentChannel;
  receiptStatus: ReceiptStatus;
  depositStatus: 'Deposited' | 'Pending Deposit' | 'Auto Settled';
  timestamp: string;
  referenceId: string;
  source?: 'Web' | 'Mobile App';
}

export type SettlementStage = 'Requested' | 'Under Review' | 'Approved' | 'Rejected' | 'Completed';

export interface SettlementRecord {
  id: string;
  accountNumber: string;
  customerId: string;
  customerName: string;
  branchId: string;
  officerId: string;
  officerName: string;
  outstandingAmount: number;
  proposedAmount: number;
  waiverPct: number;
  reason: string;
  stage: SettlementStage;
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  remarks: string;
}

export type DemiseClaimStatus =
  | 'Claim Initiated'
  | 'Documents Pending'
  | 'Under Verification'
  | 'Approved'
  | 'Rejected'
  | 'Settled';

export interface DemiseCase {
  id: string;
  customerId: string;
  customerName: string;
  accountNumber: string;
  branchId: string;
  officerId: string;
  officerName: string;
  dateOfDemise: string;
  reportedAt: string;
  outstandingAmount: number;
  insuranceClaimAmount: number;
  step: 1 | 2 | 3 | 4;
  deathCertificateUploaded: boolean;
  supportingDocsUploaded: boolean;
  deathCertificateName?: string;
  supportingDocName?: string;
  claimNumber?: string;
  claimStatus: DemiseClaimStatus;
  remarks: string;
}

export type BulkActionType =
  | 'Allocation - Case Owner'
  | 'Assign Task - Field'
  | 'Deallocation - Case Owner'
  | 'Deallocation - Field - Internal'
  | 'Allocation - Field - Internal'
  | 'Unassign Task - Field'
  | 'Adhoc Digital Execution'
  | 'Bulk Log Activity Upload'
  | 'Bulk Request Settlement';

export const BULK_ACTION_TYPES: BulkActionType[] = [
  'Allocation - Case Owner',
  'Assign Task - Field',
  'Deallocation - Case Owner',
  'Deallocation - Field - Internal',
  'Allocation - Field - Internal',
  'Unassign Task - Field',
  'Adhoc Digital Execution',
  'Bulk Log Activity Upload',
  'Bulk Request Settlement',
];

export interface FailureRecord {
  recordNumber: number;
  errorCode: string;
  errorDescription: string;
  failureReason: string;
  suggestedCorrection: string;
}

export interface BulkAuditStep {
  time: string;
  message: string;
}

export interface BulkUploadJob {
  id: string;
  actionType: BulkActionType;
  status: 'Pending' | 'In Progress' | 'Completed' | 'Failed';
  lifecycleStage: 'Pending' | 'Validation In Progress' | 'Processing' | 'Completed' | 'Failed';
  progressPct: number;
  uploadedBy: string;
  branchId: string;
  uploadDate: string;
  startDate: string;
  endDate: string;
  totalRecords: number;
  successRecords: number;
  failedRecords: number;
  uploadedFileName: string;
  failureFileName?: string;
  failureRecords: FailureRecord[];
  remarks: string;
  logs: BulkAuditStep[];
}

export interface CommunicationTemplate {
  id: string;
  name: string;
  channel: 'SMS' | 'WhatsApp' | 'Email' | 'IVR';
  content: string;
  active: boolean;
  updatedAt: string;
}

export interface DigitalCampaign {
  id: string;
  name: string;
  channel: 'SMS' | 'WhatsApp' | 'Email' | 'IVR';
  templateId: string;
  audience: string;
  schedule: string;
  status: 'Active' | 'Scheduled' | 'Completed';
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  paid: number;
  recoveredAmount: number;
}

export interface LeadRecord {
  id: string;
  customerName: string;
  phone: string;
  branchId: string;
  productInterest: LobType;
  requestedAmount: number;
  source: 'Field Referral' | 'Center Meeting' | 'Digital Inbound' | 'Cross-Sell';
  assignedOfficerId: string;
  assignedOfficerName: string;
  stage: 'New' | 'Contacted' | 'KYC Verified' | 'Sanctioned' | 'Converted' | 'Dropped';
  createdAt: string;
  remarks: string;
}

export interface TaSlab {
  id: string;
  label: string;
  minKm: number;
  maxKm: number | null;
  amountInr: number;
}

export interface ScheduledReport {
  id: string;
  name: string;
  reportType: 'Collection' | 'Portfolio' | 'Route' | 'TA' | 'Settlement' | 'Digital Collection';
  frequency: 'Daily' | 'Weekly' | 'Monthly';
  format: 'Excel' | 'PDF';
  recipients: string;
  lastRun: string;
  active: boolean;
  branchId: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: RoleCode;
  category: 'RBAC' | 'Allocation' | 'Settlement' | 'Branch' | 'TA' | 'Bulk' | 'DataUpload' | 'MobileSync';
  action: string;
  details: string;
}

export interface DataUploadHistoryEntry {
  id: string;
  datasetType: string;
  fileName: string;
  uploadedAt: string;
  uploadedBy: string;
  mode: 'Append' | 'Replace';
  totalRows: number;
  validRows: number;
  warningRows: number;
  errorRows: number;
  status: 'Committed' | 'Rolled Back';
}

export interface ToastItem {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}
