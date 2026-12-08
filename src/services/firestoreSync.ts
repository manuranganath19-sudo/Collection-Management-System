import { User as FirebaseUser } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AppUser,
  Branch,
  FieldVisit,
  LoanAccount,
  PaymentRecord,
  ReceiptStatus,
} from '../types/domain';

export function sanitizeId(raw: string, fallback = 'REC-001'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clip(val: string | undefined, maxLen: number, fallback = ''): string {
  const s = String(val ?? fallback).trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function clamp(val: number, min: number, max: number): number {
  const n = Number(val);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export async function syncUserProfileOnLogin(
  fbUser: FirebaseUser,
  fallbackUser: AppUser
): Promise<'HO' | 'RO' | string> {
  const path = `userProfiles/${fbUser.uid}`;
  const ref = doc(db, 'userProfiles', fbUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data();
      await updateDoc(ref, {
        name: clip(fbUser.displayName || existing.name || fallbackUser.name, 120, 'Staff User'),
        updatedAt: serverTimestamp(),
      });
      return String(existing.role || 'RO');
    }
    const assignedRole =
      fbUser.email === 'manuranganath19@gmail.com' ? 'HO' : 'RO';
    await setDoc(ref, {
      ownerId: fbUser.uid,
      employeeId: sanitizeId(fallbackUser.employeeId, 'EMP-1001').slice(0, 32),
      name: clip(fbUser.displayName || fbUser.email || 'Staff User', 120, 'Staff User'),
      role: assignedRole,
      branchId: sanitizeId(fallbackUser.branchIds[0] || 'BR-001', 'BR-001').slice(0, 32),
      status: 'Active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return assignedRole;
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Logged with full context without crashing login flow
    }
    return fbUser.email === 'manuranganath19@gmail.com' ? 'HO' : 'RO';
  }
}

export async function saveBranchToFirestore(uid: string, branch: Branch): Promise<void> {
  const docId = sanitizeId(branch.id, `BR-${Date.now()}`).slice(0, 32);
  const path = `branches/${docId}`;
  const ref = doc(db, 'branches', docId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: clip(branch.name, 120, 'Branch'),
        address: clip(branch.address, 240, ''),
        lat: clamp(branch.lat, -90, 90),
        lng: clamp(branch.lng, -180, 180),
        radiusKm: clamp(branch.radiusKm, 1, 100),
        status: branch.status === 'Disabled' ? 'Disabled' : 'Active',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        branchId: docId,
        name: clip(branch.name, 120, 'Branch'),
        zoneId: clip(branch.zoneId, 32, 'Z-SOUTH'),
        state: clip(branch.state, 64, 'Karnataka'),
        district: clip(branch.district, 64, 'Bengaluru'),
        address: clip(branch.address, 240, ''),
        lat: clamp(branch.lat, -90, 90),
        lng: clamp(branch.lng, -180, 180),
        radiusKm: clamp(branch.radiusKm, 1, 100),
        status: branch.status === 'Disabled' ? 'Disabled' : 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Logged safely
    }
  }
}

export async function saveCustomerToFirestore(uid: string, acc: LoanAccount): Promise<void> {
  const docId = sanitizeId(acc.accountNumber, `ACC-${Date.now()}`).slice(0, 40);
  const path = `customers/${docId}`;
  const ref = doc(db, 'customers', docId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        phone: clip(acc.phone, 24, '9000000000'),
        address: clip(acc.address, 240, 'Branch Service Area'),
        collectedAmount: clamp(acc.collectedAmount, 0, 50000000),
        collectionStatus: acc.collectionStatus,
        officerId: sanitizeId(acc.officerId || 'UNASSIGNED', 'UNASSIGNED').slice(0, 40),
        officerName: clip(acc.officerName, 120, 'Unassigned'),
        visitStatus: acc.visitStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        accountNumber: docId,
        customerId: sanitizeId(acc.customerId, 'CUST-0001').slice(0, 40),
        customerName: clip(acc.customerName, 120, 'Customer'),
        phone: clip(acc.phone, 24, '9000000000'),
        address: clip(acc.address, 240, 'Branch Service Area'),
        branchId: sanitizeId(acc.branchId, 'BR-001').slice(0, 32),
        state: clip(acc.state, 64, 'Karnataka'),
        zoneId: clip(acc.zoneId, 32, 'Z-SOUTH'),
        lob: acc.lob,
        dpd: clamp(acc.dpd, 0, 5000),
        outstandingBalance: clamp(acc.outstandingBalance, 0, 50000000),
        emiAmount: clamp(acc.emiAmount, 0, 5000000),
        demandAmount: clamp(acc.demandAmount, 0, 50000000),
        collectedAmount: clamp(acc.collectedAmount, 0, 50000000),
        collectionStatus: acc.collectionStatus,
        officerId: sanitizeId(acc.officerId || 'UNASSIGNED', 'UNASSIGNED').slice(0, 40),
        officerName: clip(acc.officerName, 120, 'Unassigned'),
        visitStatus: acc.visitStatus,
        lat: clamp(acc.lat, -90, 90),
        lng: clamp(acc.lng, -180, 180),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Logged safely
    }
  }
}

export async function savePaymentToFirestore(uid: string, payment: PaymentRecord): Promise<void> {
  const docId = sanitizeId(payment.id, `PAY-${Date.now()}`).slice(0, 48);
  const path = `payments/${docId}`;
  const ref = doc(db, 'payments', docId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        receiptStatus: payment.receiptStatus,
        depositStatus: payment.depositStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        paymentId: docId,
        receiptNumber: sanitizeId(payment.receiptNumber, `RCP-${Date.now()}`).slice(0, 48),
        accountNumber: sanitizeId(payment.accountNumber, 'ACC-0001').slice(0, 40),
        customerId: sanitizeId(payment.customerId, 'CUST-0001').slice(0, 40),
        customerName: clip(payment.customerName, 120, 'Customer'),
        branchId: sanitizeId(payment.branchId, 'BR-001').slice(0, 32),
        officerId: sanitizeId(payment.officerId, 'OFF-01').slice(0, 40),
        officerName: clip(payment.officerName, 120, 'Field Officer'),
        amount: clamp(payment.amount, 1, 50000000),
        demandAmount: clamp(payment.demandAmount, 0, 50000000),
        channel: payment.channel,
        receiptStatus: payment.receiptStatus,
        depositStatus: payment.depositStatus,
        referenceId: clip(payment.referenceId, 64, 'REF001'),
        timestamp: clip(payment.timestamp, 48, '2026-12-07 10:00'),
        source: payment.source === 'Mobile App' ? 'Mobile App' : 'Web',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Logged safely
    }
  }
}

export async function updatePaymentStatusInFirestore(
  uid: string,
  payment: PaymentRecord,
  receiptStatus: ReceiptStatus,
  depositStatus: PaymentRecord['depositStatus']
): Promise<void> {
  await savePaymentToFirestore(uid, { ...payment, receiptStatus, depositStatus });
}

export async function deletePaymentFromFirestore(paymentId: string): Promise<void> {
  const docId = sanitizeId(paymentId, '').slice(0, 48);
  if (!docId) return;
  const path = `payments/${docId}`;
  try {
    await deleteDoc(doc(db, 'payments', docId));
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.DELETE, path);
    } catch {
      // Logged safely
    }
  }
}

export async function saveVisitToFirestore(uid: string, visit: FieldVisit): Promise<void> {
  const docId = sanitizeId(visit.id, `VST-${Date.now()}`).slice(0, 48);
  const path = `visits/${docId}`;
  const ref = doc(db, 'visits', docId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        roadDistanceKm: clamp(visit.roadDistanceKm, 0, 500),
        travelTimeMin: clamp(visit.travelTimeMin, 0, 1440),
        visitStatus: visit.visitStatus,
        remarks: clip(visit.remarks, 500, ''),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        visitId: docId,
        officerId: sanitizeId(visit.officerId, 'OFF-01').slice(0, 40),
        officerName: clip(visit.officerName, 120, 'Field Officer'),
        branchId: sanitizeId(visit.branchId, 'BR-001').slice(0, 32),
        customerId: sanitizeId(visit.customerId, 'CUST-0001').slice(0, 40),
        customerName: clip(visit.customerName, 120, 'Customer'),
        accountNumber: sanitizeId(visit.accountNumber, 'ACC-0001').slice(0, 40),
        activityType: visit.activityType,
        checkInTime: clip(visit.checkInTime, 32, '10:00 AM'),
        roadDistanceKm: clamp(visit.roadDistanceKm, 0, 500),
        travelTimeMin: clamp(visit.travelTimeMin, 0, 1440),
        lat: clamp(visit.endLat, -90, 90),
        lng: clamp(visit.endLng, -180, 180),
        visitStatus: visit.visitStatus,
        remarks: clip(visit.remarks, 500, ''),
        photoLabel: clip(visit.photoLabel, 120, 'VISIT.jpg'),
        collectedAmount: clamp(visit.collectedAmount, 0, 50000000),
        date: clip(visit.date, 24, '2026-12-07'),
        source: visit.source === 'Mobile App' ? 'Mobile App' : 'Web',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Logged safely
    }
  }
}
