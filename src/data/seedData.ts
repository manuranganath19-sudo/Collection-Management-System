import {
  AppUser,
  AuditLogEntry,
  Branch,
  BULK_ACTION_TYPES,
  BulkUploadJob,
  BusinessZone,
  CollectionStatus,
  CommunicationTemplate,
  DemiseCase,
  DemiseClaimStatus,
  DigitalCampaign,
  FieldOfficer,
  FieldVisit,
  LeadRecord,
  LoanAccount,
  LobType,
  MAP_ZONES,
  MapZoneCode,
  PaymentChannel,
  PaymentRecord,
  ReceiptStatus,
  ScheduledReport,
  SettlementRecord,
  SettlementStage,
  TaSlab,
} from '../types/domain';
import { buildDefaultRoleTemplates } from './rbacDefaults';

// Deterministic PRNG for consistent, realistic 1,000-customer demo data
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const INITIAL_ZONES: BusinessZone[] = [
  { id: 'Z-SOUTH', name: 'South Zone', states: ['Karnataka', 'Tamil Nadu', 'Telangana', 'Andhra Pradesh'] },
  { id: 'Z-WEST', name: 'West Zone', states: ['Maharashtra', 'Gujarat', 'Goa', 'Madhya Pradesh'] },
  { id: 'Z-EAST', name: 'East Zone', states: ['West Bengal', 'Odisha', 'Bihar', 'Jharkhand'] },
  { id: 'Z-NORTH', name: 'North Zone', states: ['Uttar Pradesh', 'Delhi', 'Haryana', 'Punjab'] },
];

export const INITIAL_BRANCHES: Branch[] = [
  // South Zone (HQ + 3 states)
  { id: 'BR-001', name: 'Bengaluru South HQ', zoneId: 'Z-SOUTH', state: 'Karnataka', district: 'Bengaluru Urban', lat: 12.9141, lng: 77.6101, address: '37/A, BTM 2nd Stage, Outer Ring Rd, Bengaluru 560076', radiusKm: 50, isHq: true, status: 'Active' },
  { id: 'BR-002', name: 'Chennai Guindy', zoneId: 'Z-SOUTH', state: 'Tamil Nadu', district: 'Chennai', lat: 13.0067, lng: 80.2206, address: '142 Mount Rd, Guindy Industrial Estate, Chennai 600032', radiusKm: 50, status: 'Active' },
  { id: 'BR-003', name: 'Hyderabad Kukatpally', zoneId: 'Z-SOUTH', state: 'Telangana', district: 'Medchal-Malkajgiri', lat: 17.4849, lng: 78.4138, address: 'Plot 88, KPHB Phase 3, Hyderabad 500072', radiusKm: 50, status: 'Active' },
  { id: 'BR-004', name: 'Vijayawada Benz Circle', zoneId: 'Z-SOUTH', state: 'Andhra Pradesh', district: 'NTR', lat: 16.4997, lng: 80.6561, address: '40-5-19 MG Road, Benz Circle, Vijayawada 520010', radiusKm: 50, status: 'Active' },
  // West Zone
  { id: 'BR-005', name: 'Pune Wakad', zoneId: 'Z-WEST', state: 'Maharashtra', district: 'Pune', lat: 18.5975, lng: 73.7644, address: 'Office 204, Datta Mandir Rd, Wakad, Pune 411057', radiusKm: 50, status: 'Active' },
  { id: 'BR-006', name: 'Ahmedabad SG Highway', zoneId: 'Z-WEST', state: 'Gujarat', district: 'Ahmedabad', lat: 23.0300, lng: 72.5070, address: 'Titanium Square, Thaltej Cross Rd, Ahmedabad 380054', radiusKm: 50, status: 'Active' },
  { id: 'BR-007', name: 'Panaji Patto Centre', zoneId: 'Z-WEST', state: 'Goa', district: 'North Goa', lat: 15.4909, lng: 73.8278, address: '2nd Floor, EDC Complex, Patto Plaza, Panaji 403001', radiusKm: 50, status: 'Active' },
  { id: 'BR-008', name: 'Indore Vijay Nagar', zoneId: 'Z-WEST', state: 'Madhya Pradesh', district: 'Indore', lat: 22.7533, lng: 75.8937, address: 'Scheme 54, AB Road, Vijay Nagar, Indore 452010', radiusKm: 50, status: 'Active' },
  // East Zone
  { id: 'BR-009', name: 'Kolkata Salt Lake', zoneId: 'Z-EAST', state: 'West Bengal', district: 'North 24 Parganas', lat: 22.5867, lng: 88.4173, address: 'Sector V, Ring Road, Salt Lake, Kolkata 700091', radiusKm: 50, status: 'Active' },
  { id: 'BR-010', name: 'Bhubaneswar Patia', zoneId: 'Z-EAST', state: 'Odisha', district: 'Khordha', lat: 20.3533, lng: 85.8266, address: 'KIIT Road, Infocity Square, Bhubaneswar 751024', radiusKm: 50, status: 'Active' },
  { id: 'BR-011', name: 'Patna Boring Road', zoneId: 'Z-EAST', state: 'Bihar', district: 'Patna', lat: 25.6154, lng: 85.1180, address: 'Alankar Place, Boring Road Crossing, Patna 800001', radiusKm: 50, status: 'Active' },
  { id: 'BR-012', name: 'Ranchi Lalpur', zoneId: 'Z-EAST', state: 'Jharkhand', district: 'Ranchi', lat: 23.3724, lng: 85.3357, address: 'Circular Road, Lalpur Chowk, Ranchi 834001', radiusKm: 50, status: 'Active' },
  // North Zone
  { id: 'BR-013', name: 'Lucknow Gomti Nagar', zoneId: 'Z-NORTH', state: 'Uttar Pradesh', district: 'Lucknow', lat: 26.8500, lng: 80.9960, address: 'Vibhuti Khand, Gomti Nagar, Lucknow 226010', radiusKm: 50, status: 'Active' },
  { id: 'BR-014', name: 'Delhi Janakpuri', zoneId: 'Z-NORTH', state: 'Delhi', district: 'West Delhi', lat: 28.6219, lng: 77.0878, address: 'District Centre, Janakpuri, New Delhi 110058', radiusKm: 50, status: 'Active' },
  { id: 'BR-015', name: 'Gurugram Sohna Road', zoneId: 'Z-NORTH', state: 'Haryana', district: 'Gurugram', lat: 28.4189, lng: 77.0419, address: 'Spaze iTech Park, Sector 49, Gurugram 122018', radiusKm: 50, status: 'Active' },
  { id: 'BR-016', name: 'Ludhiana Ferozepur Rd', zoneId: 'Z-NORTH', state: 'Punjab', district: 'Ludhiana', lat: 30.8920, lng: 75.8065, address: 'SCO 14, Sarabha Nagar, Ferozepur Rd, Ludhiana 141001', radiusKm: 50, status: 'Active' },
];

export const INITIAL_TA_SLABS: TaSlab[] = [
  { id: 'TA-1', label: '0 - 10 KM', minKm: 0, maxKm: 10, amountInr: 50 },
  { id: 'TA-2', label: '11 - 25 KM', minKm: 10.01, maxKm: 25, amountInr: 100 },
  { id: 'TA-3', label: '26 - 50 KM', minKm: 25.01, maxKm: 50, amountInr: 200 },
  { id: 'TA-4', label: 'Above 50 KM', minKm: 50.01, maxKm: null, amountInr: 300 },
];

export function computeTaForRoadDistance(km: number, slabs: TaSlab[]): number {
  if (km <= 0) return 0;
  const sorted = [...slabs].sort((a, b) => a.minKm - b.minKm);
  for (const s of sorted) {
    if (s.maxKm === null) {
      if (km >= s.minKm) return s.amountInr;
    } else if (km <= s.maxKm) {
      return s.amountInr;
    }
  }
  return sorted[sorted.length - 1]?.amountInr ?? 0;
}

const OFFICER_NAMES = [
  'Ravi Kumar S', 'Priya Nair', 'Karthik Gowda', 'Meena Venkatesh', 'Arun Prakash',
  'Divya Subramanian', 'Suresh Reddy', 'Lakshmi Narayanan', 'Prashant Kulkarni', 'Sneha Deshmukh',
  'Bhavesh Patel', 'Nidhi Shah', 'Rohan Naik', 'Ankit Tiwari', 'Subhajit Ghosh',
  'Swati Mohanty', 'Vikash Kumar', 'Pooja Kumari', 'Deepak Verma', 'Ritu Sharma',
  'Manoj Yadav', 'Harpreet Singh', 'Neha Gupta', 'Sandeep Chavan', 'Kiran Hegde',
];

const FIRST_NAMES = [
  'Lakshmi', 'Kavitha', 'Ramesh', 'Savitri', 'Manjunath', 'Geetha', 'Shankar', 'Anitha',
  'Prakash', 'Sumathi', 'Rajesh', 'Padma', 'Venkatesh', 'Bhavani', 'Naveen', 'Rekha',
  'Suresh', 'Shobha', 'Mahesh', 'Pushpa', 'Dinesh', 'Usha', 'Ganesh', 'Vani',
  'Ashok', 'Radha', 'Santosh', 'Nirmala', 'Harish', 'Sarala', 'Kishore', 'Sunitha',
  'Mohan', 'Kalpana', 'Nagaraj', 'Mamatha', 'Vijay', 'Renuka', 'Basavaraj', 'Deepa',
];

const LAST_NAMES = [
  'Devi', 'Gowda', 'Nair', 'Reddy', 'Sharma', 'Patel', 'Kulkarni', 'Verma',
  'Naidu', 'Pillai', 'Rao', 'Joshi', 'Mishra', 'Das', 'Yadav', 'Shetty',
  'Hegde', 'Desai', 'Singh', 'Bhat', 'Murthy', 'Choudhary', 'Pandey', 'Menon',
];

const CENTER_PREFIXES = [
  'Shakti', 'Nava Jyothi', 'Pragathi', 'Surya', 'Kaveri', 'Lakshmi', 'Samruddhi', 'Vikas',
  'Janani', 'Annapurna', 'Udaya', 'Chaitanya',
];

export interface SeedDataset {
  zones: BusinessZone[];
  branches: Branch[];
  officers: FieldOfficer[];
  users: AppUser[];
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
}

export function generateSeedDataset(): SeedDataset {
  const rand = mulberry32(20261204);
  const templates = buildDefaultRoleTemplates();
  const branches = INITIAL_BRANCHES.map((b) => ({ ...b }));

  // 25 Field Officers distributed across all 16 branches (with 4 in Bengaluru South HQ, 2 in next 5, 1 in rest)
  const officerBranchMap: string[] = [
    'BR-001', 'BR-001', 'BR-001', 'BR-001',
    'BR-002', 'BR-002', 'BR-003', 'BR-003',
    'BR-004', 'BR-005', 'BR-005', 'BR-006',
    'BR-006', 'BR-007', 'BR-008', 'BR-009',
    'BR-009', 'BR-010', 'BR-011', 'BR-012',
    'BR-013', 'BR-013', 'BR-014', 'BR-015', 'BR-016',
  ];

  const officers: FieldOfficer[] = OFFICER_NAMES.map((name, idx) => {
    const branch = branches.find((b) => b.id === officerBranchMap[idx]) || branches[0];
    const role: 'RO' | 'CO' = idx % 2 === 0 ? 'RO' : 'CO';
    const mapZone: MapZoneCode = MAP_ZONES[idx % 8].code;
    const angleRad = ((idx % 8) * 45 * Math.PI) / 180;
    const distDeg = 0.025 + rand() * 0.045;
    return {
      id: `FOS-${String(idx + 1).padStart(3, '0')}`,
      employeeId: `ISF${20401 + idx}`,
      name,
      role,
      branchId: branch.id,
      state: branch.state,
      zoneId: branch.zoneId,
      mapZone,
      capacity: role === 'RO' ? 65 : 55,
      phone: `+91 98${Math.floor(10000000 + rand() * 89999999)}`,
      active: idx !== 23,
      currentLat: Number((branch.lat + Math.cos(angleRad) * distDeg).toFixed(5)),
      currentLng: Number((branch.lng + Math.sin(angleRad) * distDeg).toFixed(5)),
      lastUpdated: 'Today, 11:42 AM',
      todayDistanceKm: Number((14 + rand() * 44).toFixed(1)),
      routeEfficiencyPct: Math.round(78 + rand() * 19),
    };
  });

  // Exactly 1 sample account per role (7 roles: HO, ZH, SH, BM, CM, RO, CO)
  const users: AppUser[] = [
    {
      id: 'USR-HO-01',
      employeeId: 'ISF10001',
      name: 'Rajeshwari Menon',
      email: 'ho.sample@iiflsamasta.com',
      role: 'HO',
      isSuperAdmin: true,
      status: 'Active',
      zoneIds: INITIAL_ZONES.map((z) => z.id),
      states: INITIAL_ZONES.flatMap((z) => z.states),
      branchIds: branches.map((b) => b.id),
      permissions: JSON.parse(JSON.stringify(templates.HO)),
      lastModifiedAt: '2026-12-01 09:00',
    },
    {
      id: 'USR-ZH-01',
      employeeId: 'ISF10104',
      name: 'Vikramaditya Shetty',
      email: 'zh.sample@iiflsamasta.com',
      role: 'ZH',
      status: 'Active',
      zoneIds: ['Z-SOUTH'],
      states: ['Karnataka', 'Tamil Nadu', 'Telangana', 'Andhra Pradesh'],
      branchIds: branches.filter((b) => b.zoneId === 'Z-SOUTH').map((b) => b.id),
      permissions: JSON.parse(JSON.stringify(templates.ZH)),
      lastModifiedAt: '2026-12-01 10:15',
    },
    {
      id: 'USR-SH-01',
      employeeId: 'ISF10211',
      name: 'Ananya Deshpande',
      email: 'sh.sample@iiflsamasta.com',
      role: 'SH',
      status: 'Active',
      zoneIds: ['Z-SOUTH'],
      states: ['Karnataka', 'Tamil Nadu'],
      branchIds: branches.filter((b) => ['Karnataka', 'Tamil Nadu'].includes(b.state)).map((b) => b.id),
      permissions: JSON.parse(JSON.stringify(templates.SH)),
      lastModifiedAt: '2026-12-01 11:05',
    },
    {
      id: 'USR-BM-01',
      employeeId: 'ISF10301',
      name: 'Nitin Kulkarni',
      email: 'bm.sample@iiflsamasta.com',
      role: 'BM',
      status: 'Active',
      zoneIds: ['Z-SOUTH'],
      states: ['Karnataka'],
      branchIds: ['BR-001'],
      permissions: JSON.parse(JSON.stringify(templates.BM)),
      lastModifiedAt: '2026-12-01 09:30',
    },
    {
      id: 'USR-CM-01',
      employeeId: 'ISF10302',
      name: 'Deepika Raghavan',
      email: 'cm.sample@iiflsamasta.com',
      role: 'CM',
      status: 'Active',
      zoneIds: ['Z-SOUTH'],
      states: ['Karnataka'],
      branchIds: ['BR-001'],
      permissions: JSON.parse(JSON.stringify(templates.CM)),
      lastModifiedAt: '2026-12-01 09:30',
    },
    {
      id: 'FOS-001',
      employeeId: officers[0].employeeId,
      name: officers[0].name,
      email: 'ro.sample@iiflsamasta.com',
      role: 'RO',
      status: 'Active',
      zoneIds: ['Z-SOUTH'],
      states: ['Karnataka'],
      branchIds: ['BR-001'],
      permissions: JSON.parse(JSON.stringify(templates.RO)),
      lastModifiedAt: '2026-12-01 08:45',
    },
    {
      id: 'FOS-002',
      employeeId: officers[1].employeeId,
      name: officers[1].name,
      email: 'co.sample@iiflsamasta.com',
      role: 'CO',
      status: 'Active',
      zoneIds: ['Z-SOUTH'],
      states: ['Karnataka'],
      branchIds: ['BR-001'],
      permissions: JSON.parse(JSON.stringify(templates.CO)),
      lastModifiedAt: '2026-12-01 08:45',
    },
  ];

  // Generate 1,000 Unique Customers -> ~1,240 Loan Accounts (MFI supports multiple loans under same Customer ID)
  const accounts: LoanAccount[] = [];
  let accSeq = 100001;

  for (let c = 1; c <= 1000; c++) {
    // Weight Bengaluru South HQ with ~180 customers so HQ demo is rich, rest spread across 15 branches
    const branch = c <= 180 ? branches[0] : branches[1 + ((c - 181) % (branches.length - 1))];
    const branchOfficers = officers.filter((o) => o.branchId === branch.id);
    const officer = branchOfficers[c % branchOfficers.length] || officers[0];
    const customerId = `CUST-${String(c).padStart(5, '0')}`;
    const clientId = `CL-${branch.id.slice(3)}-${String(c).padStart(4, '0')}`;
    const customerName = `${FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)]}`;
    const phone = `+91 9${Math.floor(100000000 + rand() * 899999999)}`;

    // LOB distribution: 64% MFI, 22% IL, 14% DCL
    const rLob = rand();
    const lob: LobType = rLob < 0.64 ? 'MFI' : rLob < 0.86 ? 'IL' : 'DCL';

    // Map zone R1..R8 around branch coordinates
    const zoneIdx = c % 8;
    const mapZone = MAP_ZONES[zoneIdx].code;
    const angleDeg = zoneIdx * 45 + (rand() * 34 - 17);
    const angleRad = (angleDeg * Math.PI) / 180;
    const radiusDeg = 0.015 + rand() * 0.14; // ~1.6 km to ~17 km inside 50 km geofence
    const lat = Number((branch.lat + Math.cos(angleRad) * radiusDeg).toFixed(5));
    const lng = Number((branch.lng + Math.sin(angleRad) * radiusDeg).toFixed(5));

    const centerNum = (c % 12) + 1;
    const centerId = lob === 'MFI' ? `CTR-${branch.id.slice(3)}-${String(centerNum).padStart(2, '0')}` : undefined;
    const centerName = lob === 'MFI' ? `${CENTER_PREFIXES[centerNum - 1]} Center ${centerNum}` : undefined;

    // 24% of MFI customers hold 2 loan accounts under the same Customer ID
    const loanCount = lob === 'MFI' && rand() < 0.24 ? 2 : 1;

    for (let l = 0; l < loanCount; l++) {
      const rDpd = rand();
      const dpd =
        rDpd < 0.56
          ? 0
          : rDpd < 0.76
          ? Math.floor(1 + rand() * 29)
          : rDpd < 0.88
          ? Math.floor(31 + rand() * 29)
          : rDpd < 0.95
          ? Math.floor(61 + rand() * 29)
          : Math.floor(91 + rand() * 85);

      const basePrincipal = lob === 'MFI' ? 28000 + rand() * 48000 : lob === 'IL' ? 65000 + rand() * 145000 : 45000 + rand() * 95000;
      const outstandingBalance = Math.round(basePrincipal / 100) * 100;
      const emiAmount = Math.round((outstandingBalance * (lob === 'MFI' ? 0.055 : 0.048)) / 50) * 50;
      const demandAmount = dpd === 0 ? emiAmount : emiAmount * (dpd > 60 ? 3 : dpd > 30 ? 2 : 1);

      let collectionStatus: CollectionStatus = 'Current';
      let collectedAmount = 0;
      if (dpd === 0) {
        if (rand() < 0.68) {
          collectionStatus = 'Paid';
          collectedAmount = demandAmount;
        } else {
          collectionStatus = 'Current';
          collectedAmount = Math.round(demandAmount * 0.5);
        }
      } else if (dpd <= 30) {
        const p = rand();
        if (p < 0.35) {
          collectionStatus = 'Partially Paid';
          collectedAmount = Math.round(demandAmount * 0.45);
        } else if (p < 0.6) {
          collectionStatus = 'Promise to Pay';
        } else {
          collectionStatus = 'Overdue';
        }
      } else {
        collectionStatus = 'Overdue';
      }

      const loanType =
        lob === 'MFI'
          ? l === 0
            ? 'JLG Income Generation Loan'
            : 'MFI Top-Up / Sanitation Loan'
          : lob === 'IL'
          ? 'Individual Micro-Enterprise Loan'
          : 'Direct Collection Loan (DCL)';

      const productType =
        lob === 'MFI' ? 'Samasta JLG-24M' : lob === 'IL' ? 'Samasta Vyapar IL-36M' : 'Samasta Direct DCL-24M';

      const visitRoll = rand();
      const visitStatus = visitRoll < 0.52 ? 'Visited' : visitRoll < 0.84 ? 'Not Visited' : 'Rescheduled';

      accounts.push({
        accountNumber: `ISF${accSeq++}`,
        customerId,
        clientId,
        customerName,
        phone,
        branchId: branch.id,
        state: branch.state,
        zoneId: branch.zoneId,
        centerId,
        centerName,
        lob,
        loanType,
        productType,
        dpd,
        outstandingBalance,
        emiAmount,
        demandAmount,
        collectedAmount,
        collectionStatus,
        officerId: officer.id,
        officerName: officer.name,
        mapZone,
        lat,
        lng,
        address: `Ward ${(c % 28) + 1}, ${MAP_ZONES[zoneIdx].label.slice(3)} Sector, ${branch.district}, ${branch.state}`,
        lastPaymentDate: `2026-11-${String(Math.floor(1 + rand() * 28)).padStart(2, '0')}`,
        visitStatus,
      });
    }
  }

  // Generate 75 realistic Field Visits with Google Routes API two-wheeler road distances (never straight-line)
  const visits: FieldVisit[] = [];
  const sampleVisitedAccounts = accounts.filter((_, i) => i % 15 === 0).slice(0, 75);
  sampleVisitedAccounts.forEach((acc, idx) => {
    const branch = branches.find((b) => b.id === acc.branchId)!;
    const roadKm = Number((4.2 + rand() * 18.6).toFixed(1));
    const travelMin = Math.round(roadKm * 2.8 + 4);
    const hr = 9 + (idx % 7);
    const min = (idx * 7) % 50;
    const checkIn = `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    const checkOut = `${String(hr).padStart(2, '0')}:${String(min + 14).padStart(2, '0')}`;
    visits.push({
      id: `VST-${String(idx + 1).padStart(4, '0')}`,
      officerId: acc.officerId,
      officerName: acc.officerName,
      branchId: acc.branchId,
      customerId: acc.customerId,
      customerName: acc.customerName,
      accountNumber: acc.accountNumber,
      activityType: acc.lob === 'MFI' ? 'Center Meeting' : acc.dpd > 30 ? 'Recovery Follow-up' : 'Collection Visit',
      checkInTime: checkIn,
      checkOutTime: checkOut,
      startLocation: idx % 3 === 0 ? branch.name : `Previous Stop (${acc.mapZone})`,
      endLocation: `${acc.customerName} — ${acc.mapZone}`,
      startLat: branch.lat,
      startLng: branch.lng,
      endLat: acc.lat,
      endLng: acc.lng,
      roadDistanceKm: roadKm,
      travelTimeMin: travelMin,
      distanceSource: 'Google Routes API (Two-Wheeler)',
      visitStatus: acc.visitStatus,
      remarks:
        acc.visitStatus === 'Visited'
          ? acc.collectedAmount > 0
            ? 'EMI collected & digital receipt issued'
            : 'Customer met; promised payment by Friday'
          : acc.visitStatus === 'Rescheduled'
          ? 'Customer out of town; rescheduled next week'
          : 'Scheduled on today afternoon route',
      photoLabel: `GPS_CHK_${acc.customerId}.jpg`,
      collectedAmount: acc.collectedAmount,
      date: '2026-12-04',
      source: idx % 4 === 0 ? 'Mobile App' : 'Web',
    });
  });

  // Generate 90 Payments & Receipts across Cash + Digital channels
  const channels: PaymentChannel[] = ['Cash', 'UPI', 'QR', 'Bank Transfer', 'Auto Debit'];
  const receiptStatuses: ReceiptStatus[] = ['Reconciled', 'Deposited', 'Generated', 'Pending'];
  const payments: PaymentRecord[] = accounts
    .filter((a) => a.collectedAmount > 0)
    .slice(0, 95)
    .map((acc, idx) => {
      const channel = channels[idx % channels.length];
      const receiptStatus = receiptStatuses[idx % receiptStatuses.length];
      return {
        id: `PAY-${String(idx + 1).padStart(4, '0')}`,
        receiptNumber: `RCP-2612-${String(5001 + idx)}`,
        accountNumber: acc.accountNumber,
        customerId: acc.customerId,
        customerName: acc.customerName,
        branchId: acc.branchId,
        officerId: acc.officerId,
        officerName: acc.officerName,
        amount: acc.collectedAmount,
        demandAmount: acc.demandAmount,
        channel,
        receiptStatus,
        depositStatus:
          channel === 'Cash'
            ? receiptStatus === 'Reconciled' || receiptStatus === 'Deposited'
              ? 'Deposited'
              : 'Pending Deposit'
            : 'Auto Settled',
        timestamp: `2026-12-04 ${String(9 + (idx % 8)).padStart(2, '0')}:${String((idx * 11) % 60).padStart(2, '0')}`,
        referenceId: channel === 'Cash' ? `CSH${90001 + idx}` : `UTR261204${10000 + idx}`,
        source: idx % 3 === 0 ? 'Mobile App' : 'Web',
      };
    });

  // Generate 24 Settlement records across all 4 stages
  const settlementStages: SettlementStage[] = ['Requested', 'Under Review', 'Approved', 'Rejected', 'Completed'];
  const delinquentAccs = accounts.filter((a) => a.dpd >= 60);
  const settlements: SettlementRecord[] = delinquentAccs.slice(0, 24).map((acc, idx) => {
    const stage = settlementStages[idx % settlementStages.length];
    const waiverPct = 15 + (idx % 4) * 5;
    const proposedAmount = Math.round((acc.outstandingBalance * (100 - waiverPct)) / 100 / 100) * 100;
    if (stage === 'Completed') {
      acc.collectionStatus = 'Settled';
    }
    return {
      id: `STL-${String(idx + 1).padStart(4, '0')}`,
      accountNumber: acc.accountNumber,
      customerId: acc.customerId,
      customerName: acc.customerName,
      branchId: acc.branchId,
      officerId: acc.officerId,
      officerName: acc.officerName,
      outstandingAmount: acc.outstandingBalance,
      proposedAmount,
      waiverPct,
      reason:
        idx % 3 === 0
          ? 'Seasonal crop income disruption — one-time closure offered'
          : idx % 3 === 1
          ? 'Medical hardship in family — verified by field visit'
          : 'Small business closure — guarantor ready for OTS',
      stage,
      requestedBy: acc.officerName,
      requestedAt: `2026-12-0${1 + (idx % 4)} 10:20`,
      reviewedBy: stage !== 'Requested' ? 'Nitin Kulkarni (BM)' : undefined,
      reviewedAt: stage !== 'Requested' ? `2026-12-04 11:15` : undefined,
      remarks:
        stage === 'Rejected'
          ? 'Waiver exceeds 25% policy cap; counter-offer required'
          : stage === 'Completed'
          ? 'OTS amount credited & NOC issued'
          : 'Pending review in settlement queue',
    };
  });

  // Generate 16 Demise Cases across all 6 claim statuses
  const demiseStatuses: DemiseClaimStatus[] = [
    'Claim Initiated',
    'Documents Pending',
    'Under Verification',
    'Approved',
    'Rejected',
    'Settled',
  ];
  const demiseCases: DemiseCase[] = accounts.slice(950, 966).map((acc, idx) => {
    const status = demiseStatuses[idx % demiseStatuses.length];
    acc.collectionStatus = 'Demise';
    const step: 1 | 2 | 3 | 4 =
      status === 'Documents Pending'
        ? 2
        : status === 'Claim Initiated'
        ? 3
        : 4;
    return {
      id: `DMS-${String(idx + 1).padStart(4, '0')}`,
      customerId: acc.customerId,
      customerName: acc.customerName,
      accountNumber: acc.accountNumber,
      branchId: acc.branchId,
      officerId: acc.officerId,
      officerName: acc.officerName,
      dateOfDemise: `2026-11-${String(10 + idx).padStart(2, '0')}`,
      reportedAt: `2026-11-${String(12 + idx).padStart(2, '0')}`,
      outstandingAmount: acc.outstandingBalance,
      insuranceClaimAmount: acc.outstandingBalance,
      step,
      deathCertificateUploaded: status !== 'Documents Pending',
      supportingDocsUploaded: status !== 'Documents Pending' && idx % 5 !== 0,
      deathCertificateName: status !== 'Documents Pending' ? `Death_Cert_${acc.customerId}.pdf` : undefined,
      supportingDocName: status !== 'Documents Pending' ? `Nominee_KYC_${acc.customerId}.pdf` : undefined,
      claimNumber: step >= 3 ? `INS-CLM-${88400 + idx}` : undefined,
      claimStatus: status,
      remarks:
        status === 'Documents Pending'
          ? 'Awaiting municipal death certificate from nominee'
          : status === 'Settled'
          ? 'Credit life insurance payout settled against loan'
          : 'Insurer verification in progress',
    };
  });

  // Generate 30 Leads
  const leadStages: LeadRecord['stage'][] = ['New', 'Contacted', 'KYC Verified', 'Sanctioned', 'Converted', 'Dropped'];
  const leadSources: LeadRecord['source'][] = ['Field Referral', 'Center Meeting', 'Digital Inbound', 'Cross-Sell'];
  const leads: LeadRecord[] = Array.from({ length: 30 }, (_, idx) => {
    const branch = branches[idx % branches.length];
    const brOfficers = officers.filter((o) => o.branchId === branch.id);
    const off = brOfficers[idx % brOfficers.length] || officers[0];
    return {
      id: `LD-${String(idx + 1).padStart(4, '0')}`,
      customerName: `${FIRST_NAMES[(idx * 3) % FIRST_NAMES.length]} ${LAST_NAMES[(idx * 5) % LAST_NAMES.length]}`,
      phone: `+91 97${String(23400000 + idx * 1471)}`,
      branchId: branch.id,
      productInterest: idx % 3 === 0 ? 'MFI' : idx % 3 === 1 ? 'IL' : 'DCL',
      requestedAmount: idx % 3 === 0 ? 45000 : idx % 3 === 1 ? 120000 : 75000,
      source: leadSources[idx % leadSources.length],
      assignedOfficerId: off.id,
      assignedOfficerName: off.name,
      stage: leadStages[idx % leadStages.length],
      createdAt: `2026-12-0${1 + (idx % 4)}`,
      remarks: 'Qualified micro-enterprise borrower referral',
    };
  });

  // Communication Templates (SMS, WhatsApp, Email, IVR)
  const commTemplates: CommunicationTemplate[] = [
    {
      id: 'TPL-001',
      name: 'EMI Due Reminder (WhatsApp + UPI)',
      channel: 'WhatsApp',
      content: 'Dear {name}, your IIFL Samasta EMI of Rs.{amt} is due on {date}. Pay instantly via UPI: {upi_link}',
      active: true,
      updatedAt: '2026-12-01',
    },
    {
      id: 'TPL-002',
      name: 'DPD 15+ Overdue Alert (SMS)',
      channel: 'SMS',
      content: 'IIFL Samasta: Hi {name}, overdue amount Rs.{amt} due since {date}. Clear now to maintain credit score: {upi_link}',
      active: true,
      updatedAt: '2026-12-02',
    },
    {
      id: 'TPL-003',
      name: 'OTS Settlement Offer Notice (Email)',
      channel: 'Email',
      content: 'Dear {name}, your One-Time Settlement offer of Rs.{amt} is approved valid till {date}. Complete payment at {upi_link}',
      active: true,
      updatedAt: '2026-12-03',
    },
    {
      id: 'TPL-004',
      name: 'Automated Regional Voice Reminder (IVR)',
      channel: 'IVR',
      content: 'Namaste {name}, this is an automated reminder from IIFL Samasta Finance for Rs.{amt} due on {date}. Press 1 for SMS UPI link {upi_link}.',
      active: true,
      updatedAt: '2026-12-03',
    },
  ];

  const campaigns: DigitalCampaign[] = [
    {
      id: 'CMP-001',
      name: 'Dec Week 1 — Early DPD 1-30 Digital Nudge',
      channel: 'WhatsApp',
      templateId: 'TPL-001',
      audience: 'All South Zone DPD 1-30 (340 Accounts)',
      schedule: '2026-12-04 09:00 AM',
      status: 'Active',
      sent: 340,
      delivered: 326,
      opened: 248,
      clicked: 142,
      paid: 89,
      recoveredAmount: 642500,
    },
    {
      id: 'CMP-002',
      name: 'MFI Center Pre-Due SMS Reminder',
      channel: 'SMS',
      templateId: 'TPL-002',
      audience: 'Pan-India MFI Centers Due Tomorrow (510 Accounts)',
      schedule: '2026-12-04 08:30 AM',
      status: 'Completed',
      sent: 510,
      delivered: 492,
      opened: 410,
      clicked: 198,
      paid: 134,
      recoveredAmount: 814000,
    },
    {
      id: 'CMP-003',
      name: 'High DPD 60+ Multilingual IVR Drive',
      channel: 'IVR',
      templateId: 'TPL-004',
      audience: 'DPD 60+ Hard Bucket (185 Accounts)',
      schedule: '2026-12-05 10:00 AM',
      status: 'Scheduled',
      sent: 185,
      delivered: 162,
      opened: 118,
      clicked: 54,
      paid: 28,
      recoveredAmount: 318000,
    },
  ];

  // Bulk Upload Records across ALL 9 Action Types
  const bulkJobs: BulkUploadJob[] = BULK_ACTION_TYPES.map((actionType, idx) => {
    const status: BulkUploadJob['status'] =
      idx === 0 ? 'In Progress' : idx === 5 ? 'Failed' : idx === 8 ? 'Pending' : 'Completed';
    const total = 45 + idx * 14;
    const failed = status === 'Failed' ? Math.round(total * 0.4) : idx % 3 === 0 ? 3 : 0;
    const success = status === 'Pending' ? 0 : status === 'In Progress' ? Math.round(total * 0.65) : total - failed;
    const branchId = idx < 4 ? 'BR-001' : branches[idx % branches.length].id;
    const failureRecords =
      failed > 0
        ? Array.from({ length: Math.min(failed, 6) }, (_, fIdx) => ({
            recordNumber: 4 + fIdx * 5,
            errorCode: fIdx % 2 === 0 ? 'ERR_EMP_BRANCH_MISMATCH' : 'ERR_CUST_ID_INVALID',
            errorDescription:
              fIdx % 2 === 0
                ? 'Employee is not mapped to target branch'
                : 'Customer ID not found in active portfolio',
            failureReason:
              fIdx % 2 === 0
                ? `Officer ID belongs to another branch outside ${branchId}`
                : 'Mandatory Customer ID format mismatch or duplicate row',
            suggestedCorrection:
              fIdx % 2 === 0
                ? `Assign an active officer mapped to ${branchId}`
                : 'Verify Customer ID in Account Master (CUST-XXXXX)',
          }))
        : [];
    return {
      id: `BLK-2026-${String(401 + idx)}`,
      actionType,
      status,
      lifecycleStage:
        status === 'In Progress'
          ? 'Processing'
          : status === 'Pending'
          ? 'Pending'
          : status === 'Failed'
          ? 'Failed'
          : 'Completed',
      progressPct: status === 'Completed' ? 100 : status === 'In Progress' ? 68 : status === 'Failed' ? 100 : 12,
      uploadedBy: idx % 2 === 0 ? 'Rajeshwari Menon (HO)' : 'Nitin Kulkarni (BM)',
      branchId,
      uploadDate: '2026-12-04 09:45 AM',
      startDate: '2026-12-04 09:46 AM',
      endDate: status === 'Completed' || status === 'Failed' ? '2026-12-04 09:52 AM' : '—',
      totalRecords: total,
      successRecords: success,
      failedRecords: failed,
      uploadedFileName: `${actionType.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_dec04.xlsx`,
      failureFileName: failed > 0 ? `failure_${401 + idx}.csv` : undefined,
      failureRecords,
      remarks:
        status === 'Failed'
          ? 'Validation threshold exceeded; review failure file'
          : status === 'In Progress'
          ? 'Processing batch records & updating allocations'
          : 'Processed cleanly with live sync',
      logs: [
        { time: '09:45 AM', message: 'File Uploaded & checksum verified' },
        { time: '09:46 AM', message: 'Validation Started (8-rule integrity check)' },
        { time: '09:48 AM', message: `Validation Completed (${total - failed} valid, ${failed} errors)` },
        ...(status !== 'Pending' ? [{ time: '09:50 AM', message: 'Processing Started' }] : []),
        ...(status === 'Completed' || status === 'Failed'
          ? [{ time: '09:52 AM', message: `Processing ${status}` }]
          : []),
      ],
    };
  });

  const scheduledReports: ScheduledReport[] = [
    {
      id: 'SCH-01',
      name: 'Daily Branch Collection & Digital Adoption Summary',
      reportType: 'Collection',
      frequency: 'Daily',
      format: 'Excel',
      recipients: 'collections-ho@iiflsamasta.com, bm-south@iiflsamasta.com',
      lastRun: '2026-12-04 07:00 AM',
      active: true,
      branchId: 'BR-001',
    },
    {
      id: 'SCH-02',
      name: 'Weekly DPD Portfolio Delinquency Roll-Rate',
      reportType: 'Portfolio',
      frequency: 'Weekly',
      format: 'PDF',
      recipients: 'risk-committee@iiflsamasta.com',
      lastRun: '2026-12-02 08:00 AM',
      active: true,
      branchId: 'BR-001',
    },
    {
      id: 'SCH-03',
      name: 'Monthly Field Officer Two-Wheeler Road TA Ledger',
      reportType: 'TA',
      frequency: 'Monthly',
      format: 'Excel',
      recipients: 'finance-ta@iiflsamasta.com',
      lastRun: '2026-12-01 06:30 AM',
      active: true,
      branchId: 'BR-001',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'AUD-001',
      timestamp: '2026-12-04 09:15 AM',
      actorName: 'Rajeshwari Menon',
      actorRole: 'HO',
      category: 'RBAC',
      action: 'Verified Role Permissions',
      details: 'Configured default role access templates for HO, ZH, SH, BM, CM, RO, and CO.',
    },
    {
      id: 'AUD-002',
      timestamp: '2026-12-04 09:42 AM',
      actorName: 'Nitin Kulkarni',
      actorRole: 'BM',
      category: 'Allocation',
      action: 'Route Re-balancing',
      details: 'Reassigned 14 accounts in R3 East zone to Ravi Kumar S for Bengaluru South HQ.',
    },
    {
      id: 'AUD-003',
      timestamp: '2026-12-04 10:18 AM',
      actorName: 'Deepika Raghavan',
      actorRole: 'CM',
      category: 'Settlement',
      action: 'Approved OTS Request',
      details: 'Approved STL-0003 with 20% waiver under branch policy cap.',
    },
    {
      id: 'AUD-004',
      timestamp: '2026-12-04 11:05 AM',
      actorName: 'Ravi Kumar S',
      actorRole: 'RO',
      category: 'MobileSync',
      action: 'Mobile Field Check-In Synced',
      details: 'Synced GPS check-in & UPI receipt RCP-2612-5002 from companion mobile app.',
    },
  ];

  return {
    zones: INITIAL_ZONES,
    branches,
    officers,
    users,
    accounts,
    visits,
    payments,
    settlements,
    demiseCases,
    leads,
    templates: commTemplates,
    campaigns,
    bulkJobs,
    taSlabs: INITIAL_TA_SLABS.map((s) => ({ ...s })),
    scheduledReports,
    auditLogs,
  };
}
