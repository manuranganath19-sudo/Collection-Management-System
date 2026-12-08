import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BulkActionType, FailureRecord } from '../types/domain';

export function exportToExcel(rows: Record<string, unknown>[], fileName: string, sheetName = 'Data') {
  const worksheet = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Message: 'No records available' }]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function exportToPdf(
  title: string,
  subtitle: string,
  columns: string[],
  rows: (string | number)[][],
  fileName: string
) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.setTextColor(0, 82, 204);
  doc.text(`IIFL Samasta Finance Limited — ${title}`, 14, 16);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`${subtitle}  |  Generated: ${new Date().toLocaleString('en-IN')}`, 14, 22);

  autoTable(doc, {
    startY: 28,
    head: [columns],
    body: rows.length > 0 ? rows : [columns.map((_, i) => (i === 0 ? 'No records' : ''))],
    styles: { fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: [0, 82, 204], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

export function downloadFailureFile(records: FailureRecord[], fileName: string) {
  const rows = records.map((r) => ({
    'Record Number': r.recordNumber,
    'Error Code': r.errorCode,
    'Error Description': r.errorDescription,
    'Failure Reason': r.failureReason,
    'Suggested Correction': r.suggestedCorrection,
  }));
  exportToExcel(rows, fileName.replace(/\.csv$/i, '.xlsx'), 'Failure Records');
}

export function getBulkTemplateSample(actionType: BulkActionType): Record<string, unknown>[] {
  switch (actionType) {
    case 'Allocation - Case Owner':
    case 'Allocation - Field - Internal':
      return [
        { CustomerID: 'CUST-00001', AccountNumber: 'ISF100001', BranchID: 'BR-001', OfficerID: 'FOS-001', MapZone: 'R1', Remarks: 'Monthly cycle allocation' },
        { CustomerID: 'CUST-00002', AccountNumber: 'ISF100002', BranchID: 'BR-001', OfficerID: 'FOS-002', MapZone: 'R2', Remarks: 'Route cluster rebalance' },
      ];
    case 'Deallocation - Case Owner':
    case 'Deallocation - Field - Internal':
    case 'Unassign Task - Field':
      return [
        { CustomerID: 'CUST-00003', AccountNumber: 'ISF100003', BranchID: 'BR-001', CurrentOfficerID: 'FOS-001', Reason: 'Officer transfer' },
      ];
    case 'Assign Task - Field':
      return [
        { CustomerID: 'CUST-00004', AccountNumber: 'ISF100004', BranchID: 'BR-001', OfficerID: 'FOS-001', TaskType: 'Collection Visit', DueDate: '2026-12-06' },
      ];
    case 'Adhoc Digital Execution':
      return [
        { CustomerID: 'CUST-00005', AccountNumber: 'ISF100005', BranchID: 'BR-001', Channel: 'WhatsApp', TemplateID: 'TPL-001', AmountDue: 3400 },
      ];
    case 'Bulk Log Activity Upload':
      return [
        { CustomerID: 'CUST-00006', AccountNumber: 'ISF100006', BranchID: 'BR-001', OfficerID: 'FOS-001', VisitStatus: 'Visited', RoadDistanceKm: 12.4, CollectedAmount: 2500, Remarks: 'Collected via UPI' },
      ];
    case 'Bulk Request Settlement':
      return [
        { CustomerID: 'CUST-00010', AccountNumber: 'ISF100012', BranchID: 'BR-001', OfficerID: 'FOS-002', OutstandingAmount: 42000, ProposedAmount: 33600, Reason: 'Verified hardship OTS' },
      ];
  }
}

export function getDataCenterTemplate(datasetKey: string): Record<string, unknown>[] {
  switch (datasetKey) {
    case 'geography':
      return [
        { ZoneID: 'Z-SOUTH', ZoneName: 'South Zone', State: 'Karnataka', BranchID: 'BR-001', BranchName: 'Bengaluru South HQ' },
      ];
    case 'branches':
      return [
        { BranchID: 'BR-017', BranchName: 'Mysuru Hebbal', ZoneID: 'Z-SOUTH', State: 'Karnataka', District: 'Mysuru', Latitude: 12.3452, Longitude: 76.6122, Address: 'Ring Road, Hebbal, Mysuru', RadiusKm: 50 },
      ];
    case 'users_officers':
      return [
        { EmployeeID: 'ISF20999', Name: 'Srinivas Rao', Role: 'RO', ZoneID: 'Z-SOUTH', State: 'Karnataka', BranchID: 'BR-001', MapZone: 'R1', Phone: '+91 9845011223', Capacity: 60 },
      ];
    case 'customers_accounts':
      return [
        { CustomerID: 'CUST-90001', ClientID: 'CL-001-9001', CustomerName: 'Kaveri Devi', AccountNumber: 'ISF900001', BranchID: 'BR-001', LOB: 'MFI', CenterID: 'CTR-001-01', CenterName: 'Shakti Center 1', LoanType: 'JLG Income Generation Loan', ProductType: 'Samasta JLG-24M', DPD: 18, OutstandingBalance: 36000, EMIAmount: 2100, OfficerID: 'FOS-001', MapZone: 'R1', Latitude: 12.924, Longitude: 77.619 },
      ];
    case 'allocations':
      return [
        { CustomerID: 'CUST-00001', AccountNumber: 'ISF100001', BranchID: 'BR-001', OfficerID: 'FOS-002', MapZone: 'R2' },
      ];
    case 'collections':
      return [
        { ReceiptNumber: 'RCP-2612-9901', AccountNumber: 'ISF100001', CustomerID: 'CUST-00001', BranchID: 'BR-001', OfficerID: 'FOS-001', Amount: 2400, Channel: 'UPI', ReceiptStatus: 'Reconciled' },
      ];
    case 'settlements':
      return [
        { AccountNumber: 'ISF100008', CustomerID: 'CUST-00007', BranchID: 'BR-001', OfficerID: 'FOS-001', OutstandingAmount: 48000, ProposedAmount: 38400, Stage: 'Requested', Reason: 'One-time settlement request' },
      ];
    case 'visits_gps':
      return [
        { OfficerID: 'FOS-001', BranchID: 'BR-001', CustomerID: 'CUST-00001', AccountNumber: 'ISF100001', ActivityType: 'Collection Visit', StartLocation: 'Bengaluru South HQ', EndLocation: 'BTM Layout Sector 2', RoadDistanceKm: 14.6, TravelTimeMin: 38, VisitStatus: 'Visited', Remarks: 'Collected EMI via UPI' },
      ];
    case 'ta_slabs':
      return [
        { Label: '0 - 10 KM', MinKm: 0, MaxKm: 10, AmountINR: 60 },
        { Label: '11 - 25 KM', MinKm: 10.01, MaxKm: 25, AmountINR: 120 },
        { Label: '26 - 50 KM', MinKm: 25.01, MaxKm: 50, AmountINR: 220 },
        { Label: 'Above 50 KM', MinKm: 50.01, MaxKm: '', AmountINR: 350 },
      ];
    case 'single_master':
    default:
      return [
        {
          BranchID: 'BR-001',
          BranchName: 'Bengaluru South HQ',
          ZoneID: 'Z-SOUTH',
          State: 'Karnataka',
          District: 'Bengaluru Urban',
          BranchLat: 12.9141,
          BranchLng: 77.6101,
          OfficerID: 'FOS-001',
          OfficerName: 'Ravi Kumar S',
          OfficerRole: 'RO',
          CustomerID: 'CUST-95001',
          ClientID: 'CL-001-9501',
          CustomerName: 'Anitha Kumari',
          AccountNumber: 'ISF950001',
          LOB: 'MFI',
          CenterName: 'Shakti Center 1',
          DPD: 12,
          OutstandingBalance: 41000,
          EMIAmount: 2250,
          MapZone: 'R2',
          Latitude: 12.9312,
          Longitude: 77.6245,
          RoadDistanceKm: 13.8,
        },
      ];
  }
}

export async function parseSpreadsheetFile(file: File): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const headers = raw.length > 0 ? Object.keys(raw[0]) : [];
  const rows = raw.map((r) => {
    const clean: Record<string, string> = {};
    for (const k of headers) {
      clean[k] = String(r[k] ?? '').trim();
    }
    return clean;
  });
  return { headers, rows };
}

export function formatINR(amount: number, compact = false): string {
  if (compact) {
    if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
    if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)} K`;
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
