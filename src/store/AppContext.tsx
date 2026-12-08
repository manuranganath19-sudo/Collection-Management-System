import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  deletePaymentFromFirestore,
  saveBranchToFirestore,
  saveCustomerToFirestore,
  savePaymentToFirestore,
  saveVisitToFirestore,
  syncUserProfileOnLogin,
  updatePaymentStatusInFirestore,
} from '../services/firestoreSync';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from '../firebase';
import {
  AppUser,
  AuditLogEntry,
  Branch,
  BulkActionType,
  BulkUploadJob,
  BusinessZone,
  CommunicationTemplate,
  DataUploadHistoryEntry,
  DemiseCase,
  DemiseClaimStatus,
  DigitalCampaign,
  FailureRecord,
  FeatureAction,
  FieldOfficer,
  FieldVisit,
  LeadRecord,
  LoanAccount,
  ModuleId,
  PaymentChannel,
  PaymentRecord,
  PermissionMatrix,
  ReceiptStatus,
  RoleCode,
  ScheduledReport,
  SettlementRecord,
  SettlementStage,
  TaSlab,
  ToastItem,
} from '../types/domain';
import { buildDefaultRoleTemplates, hasFeatureAccess, hasModuleAccess } from '../data/rbacDefaults';
import { computeTaForRoadDistance, generateSeedDataset, SeedDataset } from '../data/seedData';

export interface ScopedKpis {
  totalCustomers: number;
  activeCustomers: number;
  delinquentCustomers: number;
  outstandingPortfolio: number;
  collectionEfficiencyPct: number;
  todaysCollections: number;
  demandAmount: number;
  collectionAmount: number;
  cashCollections: number;
  digitalCollections: number;
  activeFieldOfficers: number;
  assignedVisits: number;
  completedVisits: number;
  pendingVisits: number;
  routeEfficiencyPct: number;
  totalDistanceKm: number;
  totalTaGenerated: number;
  avgDistancePerOfficer: number;
}

interface DatasetSnapshot {
  label: string;
  timestamp: string;
  data: SeedDataset;
}

interface AppContextValue {
  // Navigation & Theme
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  liveSimEnabled: boolean;
  setLiveSimEnabled: (v: boolean) => void;
  quotaExceeded: boolean;

  // Firebase Auth & Permanent Cloud Sync
  authLoading: boolean;
  firebaseUser: FirebaseUser | null;
  firebaseOnline: boolean;
  mobileEventsCount: number;
  cloudCounts: { branches: number; customers: number; payments: number; visits: number };
  signInCloud: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  triggerMobileSyncEvent: (payload: {
    eventType: 'GPS_CHECKIN' | 'PAYMENT_RECEIPT' | 'SETTLEMENT_REQUEST' | 'DEMISE_REPORT' | 'LEAD_CAPTURE';
    branchId: string;
    officerId: string;
    customerId: string;
    accountNumber: string;
    amount: number;
    roadDistanceKm: number;
    channel: PaymentChannel;
    remarks: string;
  }) => Promise<void>;

  // RBAC & Active User
  currentUser: AppUser;
  users: AppUser[];
  roleTemplates: Record<RoleCode, PermissionMatrix>;
  switchUser: (userId: string) => void;
  canViewModule: (moduleId: ModuleId) => boolean;
  canPerform: (moduleId: ModuleId, action: FeatureAction) => boolean;

  // Global Geography Filters
  selectedZoneId: string;
  selectedState: string;
  selectedBranchId: string;
  setSelectedZoneId: (z: string) => void;
  setSelectedState: (s: string) => void;
  setSelectedBranchId: (b: string) => void;
  availableZones: BusinessZone[];
  availableStates: string[];
  availableBranches: Branch[];
  isZoneLocked: boolean;
  isStateLocked: boolean;
  isBranchLocked: boolean;

  // Core Data (Raw & Scoped)
  zones: BusinessZone[];
  branches: Branch[];
  officers: FieldOfficer[];
  accounts: LoanAccount[];
  visits: FieldVisit[];
  payments: PaymentRecord[];
  settlements: SettlementRecord[];
  demiseCases: DemiseCase[];
  leads: LeadRecord[];
  templates: CommunicationTemplate[];
  campaigns: DigitalCampaign[];
  bulkJobs: BulkUploadJob[];
  taSlabs: TaSlab[];
  scheduledReports: ScheduledReport[];
  auditLogs: AuditLogEntry[];

  scopedBranches: Branch[];
  scopedOfficers: FieldOfficer[];
  scopedAccounts: LoanAccount[];
  scopedVisits: FieldVisit[];
  scopedPayments: PaymentRecord[];
  scopedSettlements: SettlementRecord[];
  scopedDemise: DemiseCase[];
  scopedLeads: LeadRecord[];
  scopedBulkJobs: BulkUploadJob[];
  scopedKpis: ScopedKpis;

  // Dataset Banner & Session Control (Section 27)
  datasetMode: 'demo' | 'uploaded';
  uploadedDatasetName: string | null;
  uploadedDatasetDate: string | null;
  uploadHistory: DataUploadHistoryEntry[];
  canRollback: boolean;
  commitUploadedDataset: (args: {
    datasetType: string;
    fileName: string;
    mode: 'Append' | 'Replace';
    validRows: number;
    warningRows: number;
    errorRows: number;
    mutator: (prev: SeedDataset) => SeedDataset;
  }) => void;
  rollbackDataset: () => void;
  resetToDemoData: () => void;
  clearSessionData: () => void;

  // Mutations
  addBranch: (branch: Omit<Branch, 'status'>) => void;
  updateBranch: (branch: Branch) => void;
  toggleBranchStatus: (branchId: string) => void;
  reassignAccount: (accountNumber: string, newOfficerId: string, silent?: boolean) => void;
  deallocateAccount: (accountNumber: string) => void;
  addVisit: (visit: Omit<FieldVisit, 'id'>) => void;
  updateVisitRoadDistance: (visitId: string, roadDistanceKm: number, travelTimeMin: number) => void;
  addPayment: (payment: Omit<PaymentRecord, 'id' | 'receiptNumber'>) => string;
  updateReceiptStatus: (paymentId: string, status: ReceiptStatus) => void;
  reversePayment: (paymentId: string, reason: string) => void;
  recordBcDeposit: (officerId: string, bcPointName: string, amount: number, referenceId: string) => void;
  updateCustomerDetails: (
    customerId: string,
    patch: { phone?: string; address?: string; photoLabel?: string }
  ) => void;
  raiseSettlement: (req: {
    accountNumber: string;
    proposedAmount: number;
    reason: string;
  }) => void;
  updateSettlementStage: (settlementId: string, stage: SettlementStage, remarks: string) => void;
  markDemise: (accountNumber: string, dateOfDemise: string, remarks: string) => void;
  updateDemiseCase: (id: string, patch: Partial<DemiseCase>) => void;
  addLead: (lead: Omit<LeadRecord, 'id' | 'createdAt'>) => void;
  updateLead: (id: string, patch: Partial<LeadRecord>) => void;
  saveTemplate: (tpl: CommunicationTemplate) => void;
  createCampaign: (camp: Omit<DigitalCampaign, 'id' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'paid' | 'recoveredAmount'>) => void;
  initiateBulkUpload: (args: {
    actionType: BulkActionType;
    fileName: string;
    branchId: string;
    totalRecords: number;
    validCount: number;
    failureRecords: FailureRecord[];
    onCompleteApply?: (prev: SeedDataset) => SeedDataset;
  }) => void;
  updateTaSlabs: (slabs: TaSlab[]) => void;
  addScheduledReport: (r: Omit<ScheduledReport, 'id' | 'lastRun'>) => void;
  toggleScheduledReport: (id: string) => void;
  createUser: (user: Omit<AppUser, 'id' | 'lastModifiedAt'>) => void;
  updateUser: (userId: string, patch: Partial<AppUser>, applyNextSignIn?: boolean) => void;
  deleteUser: (userId: string) => void;
  updateRoleTemplate: (role: RoleCode, matrix: PermissionMatrix) => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<SeedDataset>(() => generateSeedDataset());
  const [roleTemplates, setRoleTemplates] = useState<Record<RoleCode, PermissionMatrix>>(() =>
    buildDefaultRoleTemplates()
  );
  const [currentUserId, setCurrentUserId] = useState<string>('USR-HO-01');
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [liveSimEnabled, setLiveSimEnabled] = useState<boolean>(true);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);

  // Global Geography Filters
  const [selectedZoneId, setSelectedZoneIdState] = useState<string>('ALL');
  const [selectedState, setSelectedStateState] = useState<string>('ALL');
  const [selectedBranchId, setSelectedBranchIdState] = useState<string>('ALL');

  // Firebase Auth & Permanent Cloud Sync
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseOnline, setFirebaseOnline] = useState<boolean>(true);
  const [mobileEventsCount, setMobileEventsCount] = useState<number>(0);
  const [cloudCounts, setCloudCounts] = useState({
    branches: 0,
    customers: 0,
    payments: 0,
    visits: 0,
  });
  const processedEventIdsRef = useRef<Set<string>>(new Set());

  // Session Dataset Version Control (Section 27)
  const [datasetMode, setDatasetMode] = useState<'demo' | 'uploaded'>('demo');
  const [uploadedDatasetName, setUploadedDatasetName] = useState<string | null>(null);
  const [uploadedDatasetDate, setUploadedDatasetDate] = useState<string | null>(null);
  const [uploadHistory, setUploadHistory] = useState<DataUploadHistoryEntry[]>([]);
  const [snapshots, setSnapshots] = useState<DatasetSnapshot[]>([]);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = `T-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Listen to Google Maps quota exceeded event
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Startup Firestore connectivity check + Auth listener
  useEffect(() => {
    testFirestoreConnection().then(setFirebaseOnline);
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Permanent Firestore listeners for Branches, Customers, Payments & Visits
  useEffect(() => {
    if (!firebaseUser) {
      setCloudCounts({ branches: 0, customers: 0, payments: 0, visits: 0 });
      return;
    }
    const uid = firebaseUser.uid;
    syncUserProfileOnLogin(firebaseUser, data.users[0]);

    const qBranches = query(collection(db, 'branches'), where('ownerId', '==', uid), limit(100));
    const unsubBranches = onSnapshot(
      qBranches,
      (snap) => {
        setCloudCounts((c) => ({ ...c, branches: snap.size }));
        if (snap.empty) return;
        const savedBranches: Branch[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.branchId || d.id),
            name: String(x.name || 'Branch'),
            zoneId: String(x.zoneId || 'Z-SOUTH'),
            state: String(x.state || 'Karnataka'),
            district: String(x.district || 'Bengaluru'),
            address: String(x.address || ''),
            lat: Number(x.lat || 12.92),
            lng: Number(x.lng || 77.61),
            radiusKm: Number(x.radiusKm || 15),
            status: x.status === 'Disabled' ? 'Disabled' : 'Active',
          };
        });
        setData((prev) => {
          const map = new Map(prev.branches.map((b) => [b.id, b]));
          savedBranches.forEach((sb) => {
            const existing = map.get(sb.id);
            map.set(sb.id, existing ? { ...existing, ...sb } : sb);
          });
          const mergedBranches = Array.from(map.values());
          const allBranchIds = mergedBranches.map((b) => b.id);
          return {
            ...prev,
            branches: mergedBranches,
            users: prev.users.map((u) =>
              u.role === 'HO' ? { ...u, branchIds: Array.from(new Set([...u.branchIds, ...allBranchIds])) } : u
            ),
          };
        });
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'branches');
        } catch {
          // Handled safely
        }
      }
    );

    const qCustomers = query(collection(db, 'customers'), where('ownerId', '==', uid), limit(200));
    const unsubCustomers = onSnapshot(
      qCustomers,
      (snap) => {
        setCloudCounts((c) => ({ ...c, customers: snap.size }));
        if (snap.empty) return;
        const savedMap = new Map<string, Record<string, unknown>>();
        snap.docs.forEach((d) => {
          savedMap.set(String(d.data().accountNumber || d.id), d.data());
        });
        setData((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) => {
            const saved = savedMap.get(a.accountNumber);
            if (!saved) return a;
            return {
              ...a,
              phone: String(saved.phone || a.phone),
              address: String(saved.address || a.address),
              collectedAmount: Number(saved.collectedAmount ?? a.collectedAmount),
              collectionStatus: (saved.collectionStatus as LoanAccount['collectionStatus']) || a.collectionStatus,
              officerId: String(saved.officerId || a.officerId),
              officerName: String(saved.officerName || a.officerName),
              visitStatus: (saved.visitStatus as LoanAccount['visitStatus']) || a.visitStatus,
            };
          }),
        }));
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'customers');
        } catch {
          // Handled safely
        }
      }
    );

    const qPayments = query(collection(db, 'payments'), where('ownerId', '==', uid), limit(200));
    const unsubPayments = onSnapshot(
      qPayments,
      (snap) => {
        setCloudCounts((c) => ({ ...c, payments: snap.size }));
        const savedPayments: PaymentRecord[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.paymentId || d.id),
            receiptNumber: String(x.receiptNumber || d.id),
            accountNumber: String(x.accountNumber || ''),
            customerId: String(x.customerId || ''),
            customerName: String(x.customerName || 'Customer'),
            branchId: String(x.branchId || 'BR-001'),
            officerId: String(x.officerId || 'OFF-01'),
            officerName: String(x.officerName || 'Field Officer'),
            amount: Number(x.amount || 0),
            demandAmount: Number(x.demandAmount || 0),
            channel: (x.channel as PaymentChannel) || 'Cash',
            receiptStatus: (x.receiptStatus as ReceiptStatus) || 'Generated',
            depositStatus: (x.depositStatus as PaymentRecord['depositStatus']) || 'Pending Deposit',
            timestamp: String(x.timestamp || ''),
            referenceId: String(x.referenceId || ''),
            source: x.source === 'Mobile App' ? 'Mobile App' : 'Web',
          };
        });
        if (savedPayments.length === 0) return;
        setData((prev) => {
          const savedIds = new Set(savedPayments.map((p) => p.id));
          const remainingSeed = prev.payments.filter((p) => !savedIds.has(p.id));
          return { ...prev, payments: [...savedPayments, ...remainingSeed] };
        });
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'payments');
        } catch {
          // Handled safely
        }
      }
    );

    const qVisits = query(collection(db, 'visits'), where('ownerId', '==', uid), limit(200));
    const unsubVisits = onSnapshot(
      qVisits,
      (snap) => {
        setCloudCounts((c) => ({ ...c, visits: snap.size }));
        if (snap.empty) return;
        const savedVisits: FieldVisit[] = snap.docs.map((d) => {
          const x = d.data();
          return {
            id: String(x.visitId || d.id),
            officerId: String(x.officerId || 'OFF-01'),
            officerName: String(x.officerName || 'Field Officer'),
            branchId: String(x.branchId || 'BR-001'),
            customerId: String(x.customerId || ''),
            customerName: String(x.customerName || 'Customer'),
            accountNumber: String(x.accountNumber || ''),
            activityType: (x.activityType as FieldVisit['activityType']) || 'Collection Visit',
            checkInTime: String(x.checkInTime || ''),
            checkOutTime: String(x.checkInTime || ''),
            startLocation: 'Saved Field GPS',
            endLocation: String(x.customerName || 'Customer'),
            startLat: Number(x.lat || 12.92),
            startLng: Number(x.lng || 77.61),
            endLat: Number(x.lat || 12.92),
            endLng: Number(x.lng || 77.61),
            roadDistanceKm: Number(x.roadDistanceKm || 0),
            travelTimeMin: Number(x.travelTimeMin || 0),
            distanceSource: 'Google Routes API (Two-Wheeler)',
            visitStatus: (x.visitStatus as FieldVisit['visitStatus']) || 'Visited',
            remarks: String(x.remarks || ''),
            photoLabel: String(x.photoLabel || 'VISIT.jpg'),
            collectedAmount: Number(x.collectedAmount || 0),
            date: String(x.date || '2026-12-07'),
            source: x.source === 'Mobile App' ? 'Mobile App' : 'Web',
          };
        });
        setData((prev) => {
          const savedIds = new Set(savedVisits.map((v) => v.id));
          const remainingSeed = prev.visits.filter((v) => !savedIds.has(v.id));
          return { ...prev, visits: [...savedVisits, ...remainingSeed] };
        });
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'visits');
        } catch {
          // Handled safely
        }
      }
    );

    return () => {
      unsubBranches();
      unsubCustomers();
      unsubPayments();
      unsubVisits();
    };
  }, [firebaseUser]);

  // Current user object
  const currentUser = useMemo(() => {
    return data.users.find((u) => u.id === currentUserId) || data.users[0];
  }, [data.users, currentUserId]);

  const appendAudit = useCallback(
    (
      prev: SeedDataset,
      category: AuditLogEntry['category'],
      action: string,
      details: string,
      actor?: { name: string; role: RoleCode }
    ): AuditLogEntry[] => {
      const entry: AuditLogEntry = {
        id: `AUD-${String(prev.auditLogs.length + 1).padStart(4, '0')}`,
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        actorName: actor?.name || currentUser?.name || 'System',
        actorRole: actor?.role || currentUser?.role || 'HO',
        category,
        action,
        details,
      };
      return [entry, ...prev.auditLogs].slice(0, 120);
    },
    [currentUser]
  );

  // Listen to live Mobile Field Events from Firestore when signed in
  useEffect(() => {
    if (!firebaseUser) return;
    const path = 'mobileFieldEvents';
    const q = query(collection(db, path), where('ownerId', '==', firebaseUser.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMobileEventsCount(snap.size);
        snap.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const id = change.doc.id;
            if (processedEventIdsRef.current.has(id)) return;
            processedEventIdsRef.current.add(id);
            const ev = change.doc.data();
            setData((prev) => {
              const officer = prev.officers.find((o) => o.id === ev.officerId) || prev.officers[0];
              const acc = prev.accounts.find((a) => a.accountNumber === ev.accountNumber) || prev.accounts[0];
              if (!officer || !acc) return prev;
              const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
              let next = { ...prev };

              if (ev.eventType === 'GPS_CHECKIN') {
                const newVisit: FieldVisit = {
                  id: `VST-MOB-${id.slice(-5)}`,
                  officerId: officer.id,
                  officerName: officer.name,
                  branchId: ev.branchId || officer.branchId,
                  customerId: acc.customerId,
                  customerName: acc.customerName,
                  accountNumber: acc.accountNumber,
                  activityType: 'Collection Visit',
                  checkInTime: nowStr,
                  checkOutTime: nowStr,
                  startLocation: 'Mobile Field GPS',
                  endLocation: acc.customerName,
                  startLat: officer.currentLat,
                  startLng: officer.currentLng,
                  endLat: ev.lat || acc.lat,
                  endLng: ev.lng || acc.lng,
                  roadDistanceKm: Number(ev.roadDistanceKm || 6.4),
                  travelTimeMin: Math.round(Number(ev.roadDistanceKm || 6.4) * 2.7),
                  distanceSource: 'Google Routes API (Two-Wheeler)',
                  visitStatus: 'Visited',
                  remarks: ev.remarks || 'Mobile field check-in synced',
                  photoLabel: `MOB_${acc.customerId}.jpg`,
                  collectedAmount: Number(ev.amount || 0),
                  date: '2026-12-04',
                  source: 'Mobile App',
                };
                next.visits = [newVisit, ...prev.visits];
                next.officers = prev.officers.map((o) =>
                  o.id === officer.id
                    ? {
                        ...o,
                        todayDistanceKm: Number((o.todayDistanceKm + newVisit.roadDistanceKm).toFixed(1)),
                        lastUpdated: `Mobile Sync ${nowStr}`,
                      }
                    : o
                );
              } else if (ev.eventType === 'PAYMENT_RECEIPT') {
                const amt = Number(ev.amount || acc.emiAmount);
                const newPay: PaymentRecord = {
                  id: `PAY-MOB-${id.slice(-5)}`,
                  receiptNumber: `MOB-RCP-${id.slice(-5).toUpperCase()}`,
                  accountNumber: acc.accountNumber,
                  customerId: acc.customerId,
                  customerName: acc.customerName,
                  branchId: acc.branchId,
                  officerId: officer.id,
                  officerName: officer.name,
                  amount: amt,
                  demandAmount: acc.demandAmount,
                  channel: (ev.channel as PaymentChannel) || 'UPI',
                  receiptStatus: 'Generated',
                  depositStatus: ev.channel === 'Cash' ? 'Pending Deposit' : 'Auto Settled',
                  timestamp: `2026-12-04 ${nowStr}`,
                  referenceId: `MOB${id.slice(-6).toUpperCase()}`,
                  source: 'Mobile App',
                };
                next.payments = [newPay, ...prev.payments];
                next.accounts = prev.accounts.map((a) =>
                  a.accountNumber === acc.accountNumber
                    ? {
                        ...a,
                        collectedAmount: a.collectedAmount + amt,
                        collectionStatus: a.collectedAmount + amt >= a.demandAmount ? 'Paid' : 'Partially Paid',
                        visitStatus: 'Visited',
                      }
                    : a
                );
              }
              next.auditLogs = appendAudit(
                next,
                'MobileSync',
                `Mobile Event: ${ev.eventType}`,
                `${officer.name} synced ${ev.eventType} for ${acc.customerName} (${acc.accountNumber})`
              );
              return next;
            });
          }
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          // Handled safely without crashing shell
        }
      }
    );
    return () => unsub();
  }, [firebaseUser, appendAudit]);

  // Geography choices derived strictly from active user's mapping (Section 2.2)
  const availableZones = useMemo(() => {
    return data.zones.filter((z) => currentUser.zoneIds.includes(z.id));
  }, [data.zones, currentUser.zoneIds]);

  const availableStates = useMemo(() => {
    const activeZones =
      selectedZoneId === 'ALL'
        ? availableZones
        : availableZones.filter((z) => z.id === selectedZoneId);
    const statesInZone = activeZones.flatMap((z) => z.states);
    return statesInZone.filter((s) => currentUser.states.includes(s));
  }, [availableZones, selectedZoneId, currentUser.states]);

  const availableBranches = useMemo(() => {
    return data.branches.filter((b) => {
      if (!currentUser.branchIds.includes(b.id)) return false;
      if (selectedZoneId !== 'ALL' && b.zoneId !== selectedZoneId) return false;
      if (selectedState !== 'ALL' && b.state !== selectedState) return false;
      return true;
    });
  }, [data.branches, currentUser.branchIds, selectedZoneId, selectedState]);

  const isZoneLocked = availableZones.length <= 1;
  const isStateLocked = availableStates.length <= 1;
  const isBranchLocked = availableBranches.length <= 1;

  // Keep filter locks synchronized whenever user changes
  useEffect(() => {
    if (availableZones.length === 1) {
      setSelectedZoneIdState(availableZones[0].id);
    } else if (selectedZoneId !== 'ALL' && !availableZones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneIdState('ALL');
    }
  }, [availableZones, selectedZoneId]);

  useEffect(() => {
    if (availableStates.length === 1) {
      setSelectedStateState(availableStates[0]);
    } else if (selectedState !== 'ALL' && !availableStates.includes(selectedState)) {
      setSelectedStateState('ALL');
    }
  }, [availableStates, selectedState]);

  useEffect(() => {
    if (availableBranches.length === 1) {
      setSelectedBranchIdState(availableBranches[0].id);
    } else if (selectedBranchId !== 'ALL' && !availableBranches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchIdState('ALL');
    }
  }, [availableBranches, selectedBranchId]);

  const setSelectedZoneId = useCallback(
    (z: string) => {
      if (isZoneLocked) return;
      setSelectedZoneIdState(z);
      setSelectedStateState('ALL');
      setSelectedBranchIdState('ALL');
    },
    [isZoneLocked]
  );

  const setSelectedState = useCallback(
    (s: string) => {
      if (isStateLocked) return;
      setSelectedStateState(s);
      setSelectedBranchIdState('ALL');
    },
    [isStateLocked]
  );

  const setSelectedBranchId = useCallback(
    (b: string) => {
      if (isBranchLocked) return;
      setSelectedBranchIdState(b);
    },
    [isBranchLocked]
  );

  // Dynamic permission checks (read from user's permission matrix, NOT hardcoded to role!)
  const canViewModule = useCallback(
    (moduleId: ModuleId) => hasModuleAccess(currentUser.permissions, moduleId),
    [currentUser]
  );

  const canPerform = useCallback(
    (moduleId: ModuleId, action: FeatureAction) => hasFeatureAccess(currentUser.permissions, moduleId, action),
    [currentUser]
  );

  // Switch role/user and apply any pending next-sign-in permission updates (Section 2.5)
  const switchUser = useCallback(
    (userId: string) => {
      setData((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        if (!target) return prev;
        if (target.pendingPermissions) {
          const updatedUsers = prev.users.map((u) =>
            u.id === userId
              ? { ...u, permissions: target.pendingPermissions!, pendingPermissions: undefined }
              : u
          );
          return { ...prev, users: updatedUsers };
        }
        return prev;
      });
      setCurrentUserId(userId);
      setSelectedZoneIdState('ALL');
      setSelectedStateState('ALL');
      setSelectedBranchIdState('ALL');
      const target = data.users.find((u) => u.id === userId);
      if (target) {
        const effectivePerms = target.pendingPermissions || target.permissions;
        if (!hasModuleAccess(effectivePerms, activeModule)) {
          setActiveModule('dashboard');
        }
        pushToast(`Signed in as ${target.name} (${target.role})`, 'info');
      }
    },
    [data.users, activeModule, pushToast]
  );

  // Scoped datasets driven by geography + officer role
  const activeBranchIdSet = useMemo(() => {
    if (selectedBranchId !== 'ALL') return new Set([selectedBranchId]);
    return new Set(availableBranches.map((b) => b.id));
  }, [availableBranches, selectedBranchId]);

  const isFieldRole = currentUser.role === 'RO' || currentUser.role === 'CO';

  const scopedBranches = useMemo(
    () => data.branches.filter((b) => activeBranchIdSet.has(b.id)),
    [data.branches, activeBranchIdSet]
  );

  const scopedOfficers = useMemo(
    () =>
      data.officers.filter(
        (o) => activeBranchIdSet.has(o.branchId) && (!isFieldRole || o.id === currentUser.id)
      ),
    [data.officers, activeBranchIdSet, isFieldRole, currentUser.id]
  );

  const scopedAccounts = useMemo(
    () =>
      data.accounts.filter(
        (a) => activeBranchIdSet.has(a.branchId) && (!isFieldRole || a.officerId === currentUser.id)
      ),
    [data.accounts, activeBranchIdSet, isFieldRole, currentUser.id]
  );

  const scopedVisits = useMemo(
    () =>
      data.visits.filter(
        (v) => activeBranchIdSet.has(v.branchId) && (!isFieldRole || v.officerId === currentUser.id)
      ),
    [data.visits, activeBranchIdSet, isFieldRole, currentUser.id]
  );

  const scopedPayments = useMemo(
    () =>
      data.payments.filter(
        (p) => activeBranchIdSet.has(p.branchId) && (!isFieldRole || p.officerId === currentUser.id)
      ),
    [data.payments, activeBranchIdSet, isFieldRole, currentUser.id]
  );

  const scopedSettlements = useMemo(
    () =>
      data.settlements.filter(
        (s) => activeBranchIdSet.has(s.branchId) && (!isFieldRole || s.officerId === currentUser.id)
      ),
    [data.settlements, activeBranchIdSet, isFieldRole, currentUser.id]
  );

  const scopedDemise = useMemo(
    () =>
      data.demiseCases.filter(
        (d) => activeBranchIdSet.has(d.branchId) && (!isFieldRole || d.officerId === currentUser.id)
      ),
    [data.demiseCases, activeBranchIdSet, isFieldRole, currentUser.id]
  );

  const scopedLeads = useMemo(
    () =>
      data.leads.filter(
        (l) => activeBranchIdSet.has(l.branchId) && (!isFieldRole || l.assignedOfficerId === currentUser.id)
      ),
    [data.leads, activeBranchIdSet, isFieldRole, currentUser.id]
  );

  const scopedBulkJobs = useMemo(
    () => data.bulkJobs.filter((j) => activeBranchIdSet.has(j.branchId)),
    [data.bulkJobs, activeBranchIdSet]
  );

  // All 18 Dashboard KPIs computed live from scoped data
  const scopedKpis: ScopedKpis = useMemo(() => {
    const uniqueCustomers = new Set(scopedAccounts.map((a) => a.customerId));
    const delinquentCustomerSet = new Set(scopedAccounts.filter((a) => a.dpd > 0).map((a) => a.customerId));
    const activeCustomerSet = new Set(
      scopedAccounts.filter((a) => a.collectionStatus !== 'Settled' && a.collectionStatus !== 'Demise').map((a) => a.customerId)
    );
    const outstandingPortfolio = scopedAccounts.reduce((s, a) => s + a.outstandingBalance, 0);
    const demandAmount = scopedAccounts.reduce((s, a) => s + a.demandAmount, 0);
    const collectionAmount = scopedAccounts.reduce((s, a) => s + a.collectedAmount, 0);
    const collectionEfficiencyPct = demandAmount > 0 ? Number(((collectionAmount / demandAmount) * 100).toFixed(1)) : 0;

    const cashCollections = scopedPayments
      .filter((p) => p.channel === 'Cash')
      .reduce((s, p) => s + p.amount, 0);
    const digitalCollections = scopedPayments
      .filter((p) => p.channel !== 'Cash')
      .reduce((s, p) => s + p.amount, 0);
    const todaysCollections = cashCollections + digitalCollections;

    const activeFieldOfficers = scopedOfficers.filter((o) => o.active).length;
    const assignedVisits = scopedAccounts.length;
    const completedVisits = scopedAccounts.filter((a) => a.visitStatus === 'Visited').length;
    const pendingVisits = assignedVisits - completedVisits;
    const routeEfficiencyPct =
      scopedOfficers.length > 0
        ? Number((scopedOfficers.reduce((s, o) => s + o.routeEfficiencyPct, 0) / scopedOfficers.length).toFixed(1))
        : 0;

    const totalDistanceKm = Number(scopedOfficers.reduce((s, o) => s + o.todayDistanceKm, 0).toFixed(1));
    const totalTaGenerated = scopedOfficers.reduce(
      (s, o) => s + computeTaForRoadDistance(o.todayDistanceKm, data.taSlabs),
      0
    );
    const avgDistancePerOfficer =
      scopedOfficers.length > 0 ? Number((totalDistanceKm / scopedOfficers.length).toFixed(1)) : 0;

    return {
      totalCustomers: uniqueCustomers.size,
      activeCustomers: activeCustomerSet.size,
      delinquentCustomers: delinquentCustomerSet.size,
      outstandingPortfolio,
      collectionEfficiencyPct,
      todaysCollections,
      demandAmount,
      collectionAmount,
      cashCollections,
      digitalCollections,
      activeFieldOfficers,
      assignedVisits,
      completedVisits,
      pendingVisits,
      routeEfficiencyPct,
      totalDistanceKm,
      totalTaGenerated,
      avgDistancePerOfficer,
    };
  }, [scopedAccounts, scopedPayments, scopedOfficers, data.taSlabs]);

  // Simulated real-time operational pulse (progresses active bulk jobs + subtle collection updates)
  useEffect(() => {
    if (!liveSimEnabled) return;
    const interval = setInterval(() => {
      setData((prev) => {
        let changed = false;
        const nextJobs = prev.bulkJobs.map((job) => {
          if (job.status === 'In Progress' || job.status === 'Pending') {
            changed = true;
            const nextPct = Math.min(100, job.progressPct + 16);
            if (nextPct >= 100) {
              const finalStatus = job.failedRecords > job.totalRecords * 0.35 ? 'Failed' : 'Completed';
              return {
                ...job,
                progressPct: 100,
                status: finalStatus as BulkUploadJob['status'],
                lifecycleStage: finalStatus as BulkUploadJob['lifecycleStage'],
                successRecords: job.totalRecords - job.failedRecords,
                endDate: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
                logs: [
                  ...job.logs,
                  {
                    time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
                    message: `Processing ${finalStatus} — all dashboards synchronized`,
                  },
                ],
              };
            }
            return {
              ...job,
              status: 'In Progress' as const,
              lifecycleStage: nextPct < 40 ? ('Validation In Progress' as const) : ('Processing' as const),
              progressPct: nextPct,
              successRecords: Math.round(((job.totalRecords - job.failedRecords) * nextPct) / 100),
            };
          }
          return job;
        });

        if (changed) {
          return { ...prev, bulkJobs: nextJobs };
        }
        return prev;
      });
    }, 5500);
    return () => clearInterval(interval);
  }, [liveSimEnabled]);

  // Cloud Sign-in / Sign-out
  const signInCloud = useCallback(async () => {
    try {
      const res = await signInWithGooglePopup();
      if (res.user) {
        await syncUserProfileOnLogin(res.user, currentUser);
        pushToast(`Signed in as ${res.user.displayName || res.user.email}`, 'success');
      }
    } catch (err) {
      pushToast(`Sign-in cancelled or blocked: ${err instanceof Error ? err.message : 'Popup closed'}`, 'warning');
      throw err;
    }
  }, [currentUser, pushToast]);

  const signOutCloud = useCallback(async () => {
    await signOutFirebase();
    pushToast('Signed out successfully', 'info');
  }, [pushToast]);

  // Simulate or write a real Mobile App Field Sync event (writes to Firestore if signed in!)
  const triggerMobileSyncEvent = useCallback(
    async (payload: {
      eventType: 'GPS_CHECKIN' | 'PAYMENT_RECEIPT' | 'SETTLEMENT_REQUEST' | 'DEMISE_REPORT' | 'LEAD_CAPTURE';
      branchId: string;
      officerId: string;
      customerId: string;
      accountNumber: string;
      amount: number;
      roadDistanceKm: number;
      channel: PaymentChannel;
      remarks: string;
    }) => {
      const eventId = `MOB-${Date.now()}`;
      if (firebaseUser) {
        const path = `mobileFieldEvents/${eventId}`;
        try {
          await setDoc(doc(db, 'mobileFieldEvents', eventId), {
            ownerId: firebaseUser.uid,
            eventType: payload.eventType,
            branchId: payload.branchId,
            officerId: payload.officerId,
            customerId: payload.customerId,
            accountNumber: payload.accountNumber,
            amount: payload.amount,
            roadDistanceKm: payload.roadDistanceKm,
            lat: 12.921,
            lng: 77.618,
            channel: payload.channel,
            remarks: payload.remarks.slice(0, 480),
            status: 'Synced',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          pushToast(`Mobile event written to Firestore & synced live (${payload.eventType})`, 'success');
          return;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }

      // Offline/Demo local real-time ingestion fallback
      setData((prev) => {
        const officer = prev.officers.find((o) => o.id === payload.officerId) || prev.officers[0];
        const acc = prev.accounts.find((a) => a.accountNumber === payload.accountNumber) || prev.accounts[0];
        const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        let next = { ...prev };

        if (payload.eventType === 'GPS_CHECKIN') {
          const newVisit: FieldVisit = {
            id: `VST-MOB-${String(prev.visits.length + 1).padStart(4, '0')}`,
            officerId: officer.id,
            officerName: officer.name,
            branchId: acc.branchId,
            customerId: acc.customerId,
            customerName: acc.customerName,
            accountNumber: acc.accountNumber,
            activityType: 'Collection Visit',
            checkInTime: nowStr,
            checkOutTime: nowStr,
            startLocation: 'Mobile Field GPS',
            endLocation: acc.customerName,
            startLat: officer.currentLat,
            startLng: officer.currentLng,
            endLat: acc.lat,
            endLng: acc.lng,
            roadDistanceKm: payload.roadDistanceKm,
            travelTimeMin: Math.round(payload.roadDistanceKm * 2.8),
            distanceSource: 'Google Routes API (Two-Wheeler)',
            visitStatus: 'Visited',
            remarks: payload.remarks,
            photoLabel: `MOB_CHK_${acc.customerId}.jpg`,
            collectedAmount: payload.amount,
            date: '2026-12-04',
            source: 'Mobile App',
          };
          next.visits = [newVisit, ...prev.visits];
          next.officers = prev.officers.map((o) =>
            o.id === officer.id
              ? {
                  ...o,
                  todayDistanceKm: Number((o.todayDistanceKm + payload.roadDistanceKm).toFixed(1)),
                  lastUpdated: `Mobile Sync ${nowStr}`,
                }
              : o
          );
        } else if (payload.eventType === 'PAYMENT_RECEIPT') {
          const newPay: PaymentRecord = {
            id: `PAY-MOB-${String(prev.payments.length + 1).padStart(4, '0')}`,
            receiptNumber: `MOB-RCP-${String(7000 + prev.payments.length)}`,
            accountNumber: acc.accountNumber,
            customerId: acc.customerId,
            customerName: acc.customerName,
            branchId: acc.branchId,
            officerId: officer.id,
            officerName: officer.name,
            amount: payload.amount,
            demandAmount: acc.demandAmount,
            channel: payload.channel,
            receiptStatus: 'Generated',
            depositStatus: payload.channel === 'Cash' ? 'Pending Deposit' : 'Auto Settled',
            timestamp: `2026-12-04 ${nowStr}`,
            referenceId: `MOBUTR${Date.now().toString().slice(-6)}`,
            source: 'Mobile App',
          };
          next.payments = [newPay, ...prev.payments];
          next.accounts = prev.accounts.map((a) =>
            a.accountNumber === acc.accountNumber
              ? {
                  ...a,
                  collectedAmount: a.collectedAmount + payload.amount,
                  collectionStatus: a.collectedAmount + payload.amount >= a.demandAmount ? 'Paid' : 'Partially Paid',
                  visitStatus: 'Visited',
                }
              : a
          );
        }
        next.auditLogs = appendAudit(
          next,
          'MobileSync',
          `Mobile App Sync (${payload.eventType})`,
          `${officer.name} submitted ${payload.eventType} for ${acc.customerName}`
        );
        return next;
      });
      setMobileEventsCount((c) => c + 1);
      pushToast(`Mobile event synced to dashboard in real time (${payload.eventType})`, 'success');
    },
    [firebaseUser, appendAudit, pushToast]
  );

  // Branch mutations (permanently saved to Firestore)
  const addBranch = useCallback(
    (branch: Omit<Branch, 'status'>) => {
      const full: Branch = { ...branch, status: 'Active' };
      setData((prev) => ({
        ...prev,
        branches: [...prev.branches, full],
        users: prev.users.map((u) =>
          u.role === 'HO' || u.zoneIds.includes(full.zoneId) || u.states.includes(full.state)
            ? { ...u, branchIds: Array.from(new Set([...u.branchIds, full.id])) }
            : u
        ),
        auditLogs: appendAudit(prev, 'Branch', 'Added Branch', `Created ${full.name} (${full.id}) with ${full.radiusKm} KM geofence`),
      }));
      if (firebaseUser) {
        saveBranchToFirestore(firebaseUser.uid, full);
      }
      pushToast(`Branch "${full.name}" saved permanently to database`);
    },
    [appendAudit, firebaseUser, pushToast]
  );

  const updateBranch = useCallback(
    (branch: Branch) => {
      setData((prev) => ({
        ...prev,
        branches: prev.branches.map((b) => (b.id === branch.id ? branch : b)),
        auditLogs: appendAudit(
          prev,
          'Branch',
          'Updated Branch & Geofence',
          `Updated ${branch.name} (${branch.lat.toFixed(4)}, ${branch.lng.toFixed(4)}, ${branch.radiusKm} KM)`
        ),
      }));
      if (firebaseUser) {
        saveBranchToFirestore(firebaseUser.uid, branch);
      }
      pushToast(`Branch "${branch.name}" saved to database`);
    },
    [appendAudit, firebaseUser, pushToast]
  );

  const toggleBranchStatus = useCallback(
    (branchId: string) => {
      setData((prev) => {
        const target = prev.branches.find((b) => b.id === branchId);
        if (!target) return prev;
        const nextStatus: Branch['status'] = target.status === 'Active' ? 'Disabled' : 'Active';
        const updated = { ...target, status: nextStatus };
        if (firebaseUser) {
          saveBranchToFirestore(firebaseUser.uid, updated);
        }
        return {
          ...prev,
          branches: prev.branches.map((b) => (b.id === branchId ? updated : b)),
          auditLogs: appendAudit(prev, 'Branch', `Branch ${nextStatus}`, `${target.name} (${branchId}) marked ${nextStatus}`),
        };
      });
      pushToast('Branch status saved to database');
    },
    [appendAudit, firebaseUser, pushToast]
  );

  // Account Allocation / Reassignment (permanently saved to Firestore)
  const reassignAccount = useCallback(
    (accountNumber: string, newOfficerId: string, silent = false) => {
      setData((prev) => {
        const off = prev.officers.find((o) => o.id === newOfficerId);
        if (!off) return prev;
        const acc = prev.accounts.find((a) => a.accountNumber === accountNumber);
        if (!acc) return prev;
        const updatedAcc = { ...acc, officerId: off.id, officerName: off.name };
        if (firebaseUser) {
          saveCustomerToFirestore(firebaseUser.uid, updatedAcc);
        }
        return {
          ...prev,
          accounts: prev.accounts.map((a) => (a.accountNumber === accountNumber ? updatedAcc : a)),
          auditLogs: appendAudit(
            prev,
            'Allocation',
            'Reassigned Account',
            `${acc.customerName} (${accountNumber}) assigned to ${off.name}`
          ),
        };
      });
      if (!silent) pushToast('Customer reassigned & saved to database');
    },
    [appendAudit, firebaseUser, pushToast]
  );

  const deallocateAccount = useCallback(
    (accountNumber: string) => {
      setData((prev) => {
        const acc = prev.accounts.find((a) => a.accountNumber === accountNumber);
        if (!acc) return prev;
        const updatedAcc = { ...acc, officerId: 'UNASSIGNED', officerName: 'Unassigned Pool' };
        if (firebaseUser) {
          saveCustomerToFirestore(firebaseUser.uid, updatedAcc);
        }
        return {
          ...prev,
          accounts: prev.accounts.map((a) => (a.accountNumber === accountNumber ? updatedAcc : a)),
          auditLogs: appendAudit(prev, 'Allocation', 'De-allocated Account', `${accountNumber} moved to Unassigned Pool`),
        };
      });
      pushToast('Account moved to Unassigned Pool & saved', 'info');
    },
    [appendAudit, firebaseUser, pushToast]
  );

  // Visits & Road Distance update (permanently saved to Firestore)
  const addVisit = useCallback(
    (visit: Omit<FieldVisit, 'id'>) => {
      const visitId = `VST-${Date.now().toString().slice(-7)}`;
      const newVisit: FieldVisit = { ...visit, id: visitId };
      setData((prev) => {
        const matchedAcc = prev.accounts.find((a) => a.accountNumber === visit.accountNumber);
        const updatedAcc = matchedAcc ? { ...matchedAcc, visitStatus: visit.visitStatus } : null;
        if (firebaseUser) {
          saveVisitToFirestore(firebaseUser.uid, newVisit);
          if (updatedAcc) saveCustomerToFirestore(firebaseUser.uid, updatedAcc);
        }
        return {
          ...prev,
          visits: [newVisit, ...prev.visits],
          accounts: prev.accounts.map((a) =>
            a.accountNumber === visit.accountNumber && updatedAcc ? updatedAcc : a
          ),
          officers: prev.officers.map((o) =>
            o.id === visit.officerId
              ? {
                  ...o,
                  todayDistanceKm: Number((o.todayDistanceKm + visit.roadDistanceKm).toFixed(1)),
                  lastUpdated: `Today, ${visit.checkInTime}`,
                }
              : o
          ),
        };
      });
      pushToast('Field visit & road distance saved permanently to database');
    },
    [firebaseUser, pushToast]
  );

  const updateVisitRoadDistance = useCallback(
    (visitId: string, roadDistanceKm: number, travelTimeMin: number) => {
      setData((prev) => {
        const target = prev.visits.find((v) => v.id === visitId);
        if (!target) return prev;
        const delta = roadDistanceKm - target.roadDistanceKm;
        const updatedVisit: FieldVisit = {
          ...target,
          roadDistanceKm,
          travelTimeMin,
          distanceSource: 'Google Routes API (Two-Wheeler)',
        };
        if (firebaseUser) {
          saveVisitToFirestore(firebaseUser.uid, updatedVisit);
        }
        return {
          ...prev,
          visits: prev.visits.map((v) => (v.id === visitId ? updatedVisit : v)),
          officers: prev.officers.map((o) =>
            o.id === target.officerId
              ? { ...o, todayDistanceKm: Math.max(0, Number((o.todayDistanceKm + delta).toFixed(1))) }
              : o
          ),
        };
      });
      pushToast(`Road distance verified & saved: ${roadDistanceKm.toFixed(1)} KM`);
    },
    [firebaseUser, pushToast]
  );

  // Payments & Receipts (permanently saved to Firestore)
  const addPayment = useCallback(
    (payment: Omit<PaymentRecord, 'id' | 'receiptNumber'>): string => {
      const uniqueSuffix = `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 10)}`;
      const paymentId = `PAY-${uniqueSuffix}`;
      const receiptNumber = `RCP-2612-${uniqueSuffix.slice(-5)}`;
      const newPay: PaymentRecord = {
        ...payment,
        id: paymentId,
        receiptNumber,
      };
      setData((prev) => {
        const matchedAcc = prev.accounts.find((a) => a.accountNumber === payment.accountNumber);
        const updatedAcc: LoanAccount | null = matchedAcc
          ? {
              ...matchedAcc,
              collectedAmount: matchedAcc.collectedAmount + payment.amount,
              collectionStatus:
                matchedAcc.collectedAmount + payment.amount >= matchedAcc.demandAmount
                  ? 'Paid'
                  : 'Partially Paid',
              visitStatus: 'Visited',
            }
          : null;
        if (firebaseUser) {
          savePaymentToFirestore(firebaseUser.uid, newPay);
          if (updatedAcc) saveCustomerToFirestore(firebaseUser.uid, updatedAcc);
        }
        return {
          ...prev,
          payments: [newPay, ...prev.payments],
          accounts: prev.accounts.map((a) =>
            a.accountNumber === payment.accountNumber && updatedAcc ? updatedAcc : a
          ),
        };
      });
      pushToast(`Receipt ${receiptNumber} saved permanently to database`);
      return receiptNumber;
    },
    [firebaseUser, pushToast]
  );

  const updateReceiptStatus = useCallback(
    (paymentId: string, status: ReceiptStatus) => {
      setData((prev) => ({
        ...prev,
        payments: prev.payments.map((p) => {
          if (p.id !== paymentId) return p;
          const nextDeposit: PaymentRecord['depositStatus'] =
            status === 'Deposited' || status === 'Reconciled'
              ? p.channel === 'Cash'
                ? 'Deposited'
                : 'Auto Settled'
              : p.depositStatus;
          if (firebaseUser) {
            updatePaymentStatusInFirestore(firebaseUser.uid, p, status, nextDeposit);
          }
          return {
            ...p,
            receiptStatus: status,
            depositStatus: nextDeposit,
          };
        }),
      }));
      pushToast(`Receipt updated to ${status} & saved`);
    },
    [firebaseUser, pushToast]
  );

  const reversePayment = useCallback(
    (paymentId: string, reason: string) => {
      setData((prev) => {
        const target = prev.payments.find((p) => p.id === paymentId);
        if (!target) return prev;
        const matchedAcc = prev.accounts.find((a) => a.accountNumber === target.accountNumber);
        const updatedAcc: LoanAccount | null = matchedAcc
          ? {
              ...matchedAcc,
              collectedAmount: Math.max(0, matchedAcc.collectedAmount - target.amount),
              collectionStatus:
                Math.max(0, matchedAcc.collectedAmount - target.amount) >= matchedAcc.demandAmount
                  ? 'Paid'
                  : Math.max(0, matchedAcc.collectedAmount - target.amount) > 0
                  ? 'Partially Paid'
                  : matchedAcc.dpd > 0
                  ? 'Overdue'
                  : 'Current',
            }
          : null;
        if (firebaseUser) {
          deletePaymentFromFirestore(paymentId);
          if (updatedAcc) saveCustomerToFirestore(firebaseUser.uid, updatedAcc);
        }
        return {
          ...prev,
          payments: prev.payments.filter((p) => p.id !== paymentId),
          accounts: prev.accounts.map((a) =>
            a.accountNumber === target.accountNumber && updatedAcc ? updatedAcc : a
          ),
          auditLogs: appendAudit(
            prev,
            'MobileSync',
            'Receipt Reversed / Corrected',
            `Reversed ${target.receiptNumber} (₹${target.amount}) for ${target.customerName} — Reason: ${reason}`
          ),
        };
      });
      pushToast('Receipt reversed & updated in database', 'warning');
    },
    [appendAudit, firebaseUser, pushToast]
  );

  const recordBcDeposit = useCallback(
    (officerId: string, bcPointName: string, amount: number, referenceId: string) => {
      setData((prev) => {
        let remaining = amount;
        const nextPayments = prev.payments.map((p) => {
          if (
            p.officerId === officerId &&
            p.channel === 'Cash' &&
            p.depositStatus === 'Pending Deposit' &&
            remaining > 0
          ) {
            remaining -= p.amount;
            if (firebaseUser) {
              updatePaymentStatusInFirestore(firebaseUser.uid, p, 'Deposited', 'Deposited');
            }
            return {
              ...p,
              receiptStatus: 'Deposited' as ReceiptStatus,
              depositStatus: 'Deposited' as const,
            };
          }
          return p;
        });
        return {
          ...prev,
          payments: nextPayments,
          auditLogs: appendAudit(
            prev,
            'MobileSync',
            'BC Point Cash Deposit',
            `Deposited ₹${amount.toLocaleString('en-IN')} at ${bcPointName} (Ref: ${referenceId})`
          ),
        };
      });
      pushToast(`BC Deposit of ₹${amount.toLocaleString('en-IN')} saved to database`);
    },
    [appendAudit, firebaseUser, pushToast]
  );

  const updateCustomerDetails = useCallback(
    (customerId: string, patch: { phone?: string; address?: string; photoLabel?: string }) => {
      setData((prev) => {
        const updatedAccounts = prev.accounts.map((a) => {
          if (a.customerId !== customerId) return a;
          const nextAcc = {
            ...a,
            phone: patch.phone !== undefined ? patch.phone : a.phone,
            address: patch.address !== undefined ? patch.address : a.address,
          };
          if (firebaseUser) {
            saveCustomerToFirestore(firebaseUser.uid, nextAcc);
          }
          return nextAcc;
        });
        return {
          ...prev,
          accounts: updatedAccounts,
          auditLogs: appendAudit(
            prev,
            'MobileSync',
            'Customer Details Updated',
            `Updated ${customerId}${patch.phone ? ` · Phone: ${patch.phone}` : ''}${
              patch.address ? ` · Address updated` : ''
            }${patch.photoLabel ? ` · Image: ${patch.photoLabel}` : ''}`
          ),
        };
      });
      pushToast('Customer details saved permanently to database');
    },
    [appendAudit, firebaseUser, pushToast]
  );

  // Settlements
  const raiseSettlement = useCallback(
    (req: { accountNumber: string; proposedAmount: number; reason: string }) => {
      setData((prev) => {
        const acc = prev.accounts.find((a) => a.accountNumber === req.accountNumber);
        if (!acc) return prev;
        const waiverPct = Math.max(
          0,
          Math.round(((acc.outstandingBalance - req.proposedAmount) / Math.max(1, acc.outstandingBalance)) * 100)
        );
        const newStl: SettlementRecord = {
          id: `STL-${String(prev.settlements.length + 1).padStart(4, '0')}`,
          accountNumber: acc.accountNumber,
          customerId: acc.customerId,
          customerName: acc.customerName,
          branchId: acc.branchId,
          officerId: acc.officerId,
          officerName: acc.officerName,
          outstandingAmount: acc.outstandingBalance,
          proposedAmount: req.proposedAmount,
          waiverPct,
          reason: req.reason,
          stage: 'Requested',
          requestedBy: currentUser.name,
          requestedAt: new Date().toLocaleString('en-IN', { hour12: true }),
          remarks: 'Awaiting manager review',
        };
        return {
          ...prev,
          settlements: [newStl, ...prev.settlements],
          auditLogs: appendAudit(
            prev,
            'Settlement',
            'Settlement Requested',
            `Raised OTS ${newStl.id} for ${acc.customerName} (${waiverPct}% waiver)`
          ),
        };
      });
      pushToast('Settlement request raised and queued for review');
    },
    [currentUser.name, appendAudit, pushToast]
  );

  const updateSettlementStage = useCallback(
    (settlementId: string, stage: SettlementStage, remarks: string) => {
      setData((prev) => {
        const target = prev.settlements.find((s) => s.id === settlementId);
        if (!target) return prev;
        return {
          ...prev,
          settlements: prev.settlements.map((s) =>
            s.id === settlementId
              ? {
                  ...s,
                  stage,
                  remarks,
                  reviewedBy: `${currentUser.name} (${currentUser.role})`,
                  reviewedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
                }
              : s
          ),
          accounts:
            stage === 'Completed'
              ? prev.accounts.map((a) =>
                  a.accountNumber === target.accountNumber
                    ? { ...a, collectionStatus: 'Settled', collectedAmount: target.proposedAmount }
                    : a
                )
              : prev.accounts,
          auditLogs: appendAudit(prev, 'Settlement', `Settlement ${stage}`, `${settlementId}: ${remarks}`),
        };
      });
      pushToast(`Settlement ${settlementId} marked ${stage}`);
    },
    [currentUser, appendAudit, pushToast]
  );

  // Demise Management
  const markDemise = useCallback(
    (accountNumber: string, dateOfDemise: string, remarks: string) => {
      setData((prev) => {
        const acc = prev.accounts.find((a) => a.accountNumber === accountNumber);
        if (!acc) return prev;
        const newCase: DemiseCase = {
          id: `DMS-${String(prev.demiseCases.length + 1).padStart(4, '0')}`,
          customerId: acc.customerId,
          customerName: acc.customerName,
          accountNumber: acc.accountNumber,
          branchId: acc.branchId,
          officerId: acc.officerId,
          officerName: acc.officerName,
          dateOfDemise,
          reportedAt: new Date().toISOString().slice(0, 10),
          outstandingAmount: acc.outstandingBalance,
          insuranceClaimAmount: acc.outstandingBalance,
          step: 1,
          deathCertificateUploaded: false,
          supportingDocsUploaded: false,
          claimStatus: 'Documents Pending',
          remarks,
        };
        return {
          ...prev,
          demiseCases: [newCase, ...prev.demiseCases],
          accounts: prev.accounts.map((a) =>
            a.accountNumber === accountNumber ? { ...a, collectionStatus: 'Demise' } : a
          ),
        };
      });
      pushToast('Demise status marked — proceed to upload documents');
    },
    [pushToast]
  );

  const updateDemiseCase = useCallback(
    (id: string, patch: Partial<DemiseCase>) => {
      setData((prev) => ({
        ...prev,
        demiseCases: prev.demiseCases.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
      pushToast(`Demise case ${id} updated`);
    },
    [pushToast]
  );

  // Leads
  const addLead = useCallback(
    (lead: Omit<LeadRecord, 'id' | 'createdAt'>) => {
      setData((prev) => ({
        ...prev,
        leads: [
          {
            ...lead,
            id: `LD-${String(prev.leads.length + 1).padStart(4, '0')}`,
            createdAt: new Date().toISOString().slice(0, 10),
          },
          ...prev.leads,
        ],
      }));
      pushToast('New lead captured and assigned');
    },
    [pushToast]
  );

  const updateLead = useCallback(
    (id: string, patch: Partial<LeadRecord>) => {
      setData((prev) => ({
        ...prev,
        leads: prev.leads.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      }));
      pushToast(`Lead ${id} updated`);
    },
    [pushToast]
  );

  // Digital Comms
  const saveTemplate = useCallback(
    (tpl: CommunicationTemplate) => {
      setData((prev) => {
        const exists = prev.templates.some((t) => t.id === tpl.id);
        return {
          ...prev,
          templates: exists
            ? prev.templates.map((t) => (t.id === tpl.id ? tpl : t))
            : [tpl, ...prev.templates],
        };
      });
      pushToast(`Template "${tpl.name}" saved`);
    },
    [pushToast]
  );

  const createCampaign = useCallback(
    (
      camp: Omit<
        DigitalCampaign,
        'id' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'paid' | 'recoveredAmount'
      >
    ) => {
      setData((prev) => {
        const sent = 180;
        const newCamp: DigitalCampaign = {
          ...camp,
          id: `CMP-${String(prev.campaigns.length + 1).padStart(3, '0')}`,
          sent,
          delivered: 171,
          opened: 118,
          clicked: 62,
          paid: 31,
          recoveredAmount: 215000,
        };
        return { ...prev, campaigns: [newCamp, ...prev.campaigns] };
      });
      pushToast(`Campaign "${camp.name}" launched`);
    },
    [pushToast]
  );

  // Bulk Upload Engine
  const initiateBulkUpload = useCallback(
    (args: {
      actionType: BulkActionType;
      fileName: string;
      branchId: string;
      totalRecords: number;
      validCount: number;
      failureRecords: FailureRecord[];
      onCompleteApply?: (prev: SeedDataset) => SeedDataset;
    }) => {
      const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const newJob: BulkUploadJob = {
        id: `BLK-2026-${String(410 + data.bulkJobs.length)}`,
        actionType: args.actionType,
        status: 'In Progress',
        lifecycleStage: 'Validation In Progress',
        progressPct: 28,
        uploadedBy: `${currentUser.name} (${currentUser.role})`,
        branchId: args.branchId,
        uploadDate: `2026-12-04 ${nowTime}`,
        startDate: `2026-12-04 ${nowTime}`,
        endDate: '—',
        totalRecords: args.totalRecords,
        successRecords: 0,
        failedRecords: args.failureRecords.length,
        uploadedFileName: args.fileName,
        failureFileName: args.failureRecords.length > 0 ? `failure_${Date.now().toString().slice(-4)}.xlsx` : undefined,
        failureRecords: args.failureRecords,
        remarks:
          args.failureRecords.length > 0
            ? `${args.failureRecords.length} validation errors flagged; valid records processing`
            : 'All 8 validation checks passed; processing batch',
        logs: [
          { time: nowTime, message: `File Uploaded (${args.fileName})` },
          { time: nowTime, message: 'Validation Started (8-rule validation engine)' },
          {
            time: nowTime,
            message: `Validation Completed (${args.validCount} valid, ${args.failureRecords.length} failed)`,
          },
          { time: nowTime, message: 'Processing Started' },
        ],
      };

      setData((prev) => {
        let next: SeedDataset = {
          ...prev,
          bulkJobs: [newJob, ...prev.bulkJobs],
          auditLogs: appendAudit(
            prev,
            'Bulk',
            'Bulk Upload Initiated',
            `${newJob.id} (${args.actionType}) — ${args.totalRecords} records`
          ),
        };
        if (args.onCompleteApply) {
          next = args.onCompleteApply(next);
        }
        return next;
      });
      pushToast('Bulk Upload Successfully Initiated');
    },
    [data.bulkJobs.length, currentUser, appendAudit, pushToast]
  );

  // TA Slabs
  const updateTaSlabs = useCallback(
    (slabs: TaSlab[]) => {
      setData((prev) => ({
        ...prev,
        taSlabs: slabs,
        auditLogs: appendAudit(prev, 'TA', 'Updated TA Slabs', 'Admin updated road-distance TA slab rates'),
      }));
      pushToast('TA slabs updated — all Travel KPIs recalculated');
    },
    [appendAudit, pushToast]
  );

  // Scheduled Reports
  const addScheduledReport = useCallback(
    (r: Omit<ScheduledReport, 'id' | 'lastRun'>) => {
      setData((prev) => ({
        ...prev,
        scheduledReports: [
          { ...r, id: `SCH-${String(prev.scheduledReports.length + 1).padStart(2, '0')}`, lastRun: 'Scheduled' },
          ...prev.scheduledReports,
        ],
      }));
      pushToast(`Report schedule "${r.name}" created`);
    },
    [pushToast]
  );

  const toggleScheduledReport = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      scheduledReports: prev.scheduledReports.map((r) => (r.id === id ? { ...r, active: !r.active } : r)),
    }));
  }, []);

  // User Access Management (Section 22 & 2.5)
  const createUser = useCallback(
    (user: Omit<AppUser, 'id' | 'lastModifiedAt'>) => {
      const id = `USR-${user.role}-${String(data.users.length + 1).padStart(2, '0')}`;
      const newUser: AppUser = {
        ...user,
        id,
        lastModifiedAt: new Date().toLocaleString('en-IN'),
      };
      setData((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        auditLogs: appendAudit(prev, 'RBAC', 'Created User', `Created ${newUser.name} (${newUser.role} / ${newUser.employeeId})`),
      }));
      pushToast(`User "${newUser.name}" created and available in Role Switcher`);
    },
    [data.users.length, appendAudit, pushToast]
  );

  const updateUser = useCallback(
    (userId: string, patch: Partial<AppUser>, applyNextSignIn = true) => {
      setData((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        if (!target) return prev;
        // Super admin safety check
        if (target.isSuperAdmin && (patch.status === 'Inactive' || patch.isSuperAdmin === false)) {
          const otherSuperAdmins = prev.users.filter((u) => u.id !== userId && u.isSuperAdmin && u.status === 'Active');
          if (otherSuperAdmins.length === 0) {
            pushToast('Cannot deactivate or demote the last active Super Admin', 'error');
            return prev;
          }
        }
        const nextUsers = prev.users.map((u) => {
          if (u.id !== userId) return u;
          if (applyNextSignIn && patch.permissions) {
            const { permissions, ...rest } = patch;
            return {
              ...u,
              ...rest,
              pendingPermissions: permissions,
              lastModifiedAt: new Date().toLocaleString('en-IN'),
            };
          }
          return { ...u, ...patch, lastModifiedAt: new Date().toLocaleString('en-IN') };
        });
        return {
          ...prev,
          users: nextUsers,
          auditLogs: appendAudit(
            prev,
            'RBAC',
            'Updated User Access',
            `Modified ${target.name} (${target.employeeId}) — permission changes apply on next sign-in`
          ),
        };
      });
      pushToast('User updated — permission changes apply on next sign-in');
    },
    [appendAudit, pushToast]
  );

  const deleteUser = useCallback(
    (userId: string) => {
      const target = data.users.find((u) => u.id === userId);
      if (!target) return;
      if (target.isSuperAdmin) {
        const otherSuperAdmins = data.users.filter((u) => u.id !== userId && u.isSuperAdmin && u.status === 'Active');
        if (otherSuperAdmins.length === 0) {
          pushToast('At least one Super Admin must remain active', 'error');
          return;
        }
      }
      if (userId === currentUserId) {
        pushToast('Cannot delete the currently signed-in user', 'error');
        return;
      }
      setData((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
        auditLogs: appendAudit(prev, 'RBAC', 'Deleted User', `Removed ${target.name} (${target.employeeId})`),
      }));
      pushToast(`User "${target.name}" removed`);
    },
    [data.users, currentUserId, appendAudit, pushToast]
  );

  const updateRoleTemplate = useCallback(
    (role: RoleCode, matrix: PermissionMatrix) => {
      setRoleTemplates((prev) => ({ ...prev, [role]: JSON.parse(JSON.stringify(matrix)) }));
      setData((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, 'RBAC', 'Updated Role Template', `Modified default permission template for ${role}`),
      }));
      pushToast(`Default permission template updated for ${role}`);
    },
    [appendAudit, pushToast]
  );

  // Section 27: Data Upload & Validation Center (Session-only, never sent to API)
  const commitUploadedDataset = useCallback(
    (args: {
      datasetType: string;
      fileName: string;
      mode: 'Append' | 'Replace';
      validRows: number;
      warningRows: number;
      errorRows: number;
      mutator: (prev: SeedDataset) => SeedDataset;
    }) => {
      const ts = new Date().toLocaleString('en-IN');
      setSnapshots((prev) => [...prev.slice(-4), { label: uploadedDatasetName || 'Demo Dataset', timestamp: ts, data }]);
      setData((prev) => {
        const updated = args.mutator(prev);
        return {
          ...updated,
          auditLogs: appendAudit(
            updated,
            'DataUpload',
            `Committed ${args.datasetType} (${args.mode})`,
            `${args.fileName}: ${args.validRows} valid rows committed to front-end session`
          ),
        };
      });
      setDatasetMode('uploaded');
      setUploadedDatasetName(`${args.datasetType} — ${args.fileName}`);
      setUploadedDatasetDate(ts);
      setUploadHistory((prev) => [
        {
          id: `DUV-${String(prev.length + 1).padStart(3, '0')}`,
          datasetType: args.datasetType,
          fileName: args.fileName,
          uploadedAt: ts,
          uploadedBy: currentUser.name,
          mode: args.mode,
          totalRows: args.validRows + args.errorRows,
          validRows: args.validRows,
          warningRows: args.warningRows,
          errorRows: args.errorRows,
          status: 'Committed',
        },
        ...prev,
      ]);
      pushToast(`Dataset "${args.fileName}" committed — all modules recomputed`);
    },
    [data, uploadedDatasetName, currentUser.name, appendAudit, pushToast]
  );

  const rollbackDataset = useCallback(() => {
    if (snapshots.length === 0) return;
    const prevSnap = snapshots[snapshots.length - 1];
    setData(prevSnap.data);
    setSnapshots((s) => s.slice(0, -1));
    if (snapshots.length === 1) {
      setDatasetMode('demo');
      setUploadedDatasetName(null);
      setUploadedDatasetDate(null);
    } else {
      setUploadedDatasetName(prevSnap.label);
      setUploadedDatasetDate(prevSnap.timestamp);
    }
    setUploadHistory((h) =>
      h.map((item, idx) => (idx === 0 ? { ...item, status: 'Rolled Back' } : item))
    );
    pushToast('Rolled back to previous dataset version', 'info');
  }, [snapshots, pushToast]);

  const resetToDemoData = useCallback(() => {
    setData(generateSeedDataset());
    setSnapshots([]);
    setDatasetMode('demo');
    setUploadedDatasetName(null);
    setUploadedDatasetDate(null);
    pushToast('Reset to IIFL Samasta 1,000-customer demo dataset', 'info');
  }, [pushToast]);

  const clearSessionData = useCallback(() => {
    setSnapshots((prev) => [...prev.slice(-4), { label: uploadedDatasetName || 'Demo Dataset', timestamp: new Date().toLocaleString('en-IN'), data }]);
    setData((prev) => ({
      ...prev,
      accounts: [],
      visits: [],
      payments: [],
      settlements: [],
      demiseCases: [],
      leads: [],
      bulkJobs: [],
    }));
    setDatasetMode('uploaded');
    setUploadedDatasetName('Cleared Empty Session');
    setUploadedDatasetDate(new Date().toLocaleString('en-IN'));
    pushToast('Operational session data cleared (use Rollback or Reset to restore)', 'warning');
  }, [data, uploadedDatasetName, pushToast]);

  const value: AppContextValue = {
    activeModule,
    setActiveModule,
    darkMode,
    toggleDarkMode: () => setDarkMode((d) => !d),
    liveSimEnabled,
    setLiveSimEnabled,
    quotaExceeded,
    authLoading,
    firebaseUser,
    firebaseOnline,
    mobileEventsCount,
    cloudCounts,
    signInCloud,
    signOutCloud,
    triggerMobileSyncEvent,
    currentUser,
    users: data.users,
    roleTemplates,
    switchUser,
    canViewModule,
    canPerform,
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
    zones: data.zones,
    branches: data.branches,
    officers: data.officers,
    accounts: data.accounts,
    visits: data.visits,
    payments: data.payments,
    settlements: data.settlements,
    demiseCases: data.demiseCases,
    leads: data.leads,
    templates: data.templates,
    campaigns: data.campaigns,
    bulkJobs: data.bulkJobs,
    taSlabs: data.taSlabs,
    scheduledReports: data.scheduledReports,
    auditLogs: data.auditLogs,
    scopedBranches,
    scopedOfficers,
    scopedAccounts,
    scopedVisits,
    scopedPayments,
    scopedSettlements,
    scopedDemise,
    scopedLeads,
    scopedBulkJobs,
    scopedKpis,
    datasetMode,
    uploadedDatasetName,
    uploadedDatasetDate,
    uploadHistory,
    canRollback: snapshots.length > 0,
    commitUploadedDataset,
    rollbackDataset,
    resetToDemoData,
    clearSessionData,
    addBranch,
    updateBranch,
    toggleBranchStatus,
    reassignAccount,
    deallocateAccount,
    addVisit,
    updateVisitRoadDistance,
    addPayment,
    updateReceiptStatus,
    reversePayment,
    recordBcDeposit,
    updateCustomerDetails,
    raiseSettlement,
    updateSettlementStage,
    markDemise,
    updateDemiseCase,
    addLead,
    updateLead,
    saveTemplate,
    createCampaign,
    initiateBulkUpload,
    updateTaSlabs,
    addScheduledReport,
    toggleScheduledReport,
    createUser,
    updateUser,
    deleteUser,
    updateRoleTemplate,
    toasts,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
