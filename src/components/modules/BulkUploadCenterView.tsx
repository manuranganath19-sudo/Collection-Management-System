import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { BULK_ACTION_TYPES, BulkActionType, BulkUploadJob, FailureRecord } from '../../types/domain';
import {
  downloadFailureFile,
  exportToExcel,
  exportToPdf,
  getBulkTemplateSample,
  parseSpreadsheetFile,
} from '../../utils/exportUtils';
import { KpiCard, StatusText } from '../ui/KpiCard';

export function BulkUploadCenterView() {
  const {
    scopedBulkJobs,
    scopedBranches,
    scopedAccounts,
    scopedOfficers,
    initiateBulkUpload,
    canPerform,
    pushToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BulkUploadJob['status']>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | BulkActionType>('ALL');
  const [sortField, setSortField] = useState<'id' | 'totalRecords' | 'failedRecords'>('id');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<BulkUploadJob | null>(null);

  // New Bulk Upload modal state
  const [actionType, setActionType] = useState<BulkActionType>(BULK_ACTION_TYPES[0]);
  const [targetBranchId, setTargetBranchId] = useState(scopedBranches[0]?.id || 'BR-001');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [validating, setValidating] = useState(false);

  const canUpload = canPerform('bulk_upload', 'upload');
  const canDlTemplate = canPerform('bulk_upload', 'downloadTemplate');
  const canDlFailure = canPerform('bulk_upload', 'downloadFailure');
  const canExportExcel = canPerform('bulk_upload', 'exportExcel');
  const canExportPdf = canPerform('bulk_upload', 'exportPdf');

  // Bulk Upload MIS Widget (Section 10.7)
  const misStats = useMemo(() => {
    const totalToday = scopedBulkJobs.length;
    const completed = scopedBulkJobs.filter((j) => j.status === 'Completed').length;
    const pending = scopedBulkJobs.filter((j) => j.status === 'Pending' || j.status === 'In Progress').length;
    const failed = scopedBulkJobs.filter((j) => j.status === 'Failed').length;
    const totalRec = scopedBulkJobs.reduce((s, j) => s + j.totalRecords, 0);
    const successRec = scopedBulkJobs.reduce((s, j) => s + j.successRecords, 0);
    const successRate = totalRec > 0 ? Number(((successRec / totalRec) * 100).toFixed(1)) : 0;

    const freq: Record<string, number> = {};
    for (const j of scopedBulkJobs) freq[j.actionType] = (freq[j.actionType] || 0) + 1;
    const topAction = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Allocation - Case Owner';

    return { totalToday, completed, pending, failed, successRate, topAction };
  }, [scopedBulkJobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scopedBulkJobs.filter((j) => {
      if (statusFilter !== 'ALL' && j.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && j.actionType !== typeFilter) return false;
      if (!q) return true;
      return (
        j.id.toLowerCase().includes(q) ||
        j.actionType.toLowerCase().includes(q) ||
        j.uploadedBy.toLowerCase().includes(q) ||
        j.uploadedFileName.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const av = a[sortField];
      const bv = b[sortField];
      if (typeof av === 'number' && typeof bv === 'number') return sortAsc ? av - bv : bv - av;
      return sortAsc ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [scopedBulkJobs, statusFilter, typeFilter, search, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleDownloadTemplate = () => {
    if (!canDlTemplate) {
      pushToast('Template download not enabled for this user', 'warning');
      return;
    }
    const sample = getBulkTemplateSample(actionType);
    exportToExcel(
      sample,
      `Template_${actionType.replace(/[^a-zA-Z0-9]+/g, '_')}.xlsx`,
      'Template'
    );
    pushToast(`Downloaded template for "${actionType}"`);
  };

  const handleUploadSubmit = async () => {
    if (!canUpload) {
      pushToast('Bulk upload permission required', 'warning');
      return;
    }
    setValidating(true);
    try {
      let totalRecords = 24;
      let validCount = 22;
      const failureRecords: FailureRecord[] = [];
      let fileName = `${actionType.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_batch.xlsx`;

      if (uploadedFile) {
        fileName = uploadedFile.name;
        const parsed = await parseSpreadsheetFile(uploadedFile);
        totalRecords = parsed.rows.length;
        const seenKeys = new Set<string>();
        validCount = 0;

        const validAccSet = new Set(scopedAccounts.map((a) => a.accountNumber));
        const validOffSet = new Set(scopedOfficers.map((o) => o.id));

        parsed.rows.forEach((row, idx) => {
          const recNum = idx + 2;
          const custId = row.CustomerID || row.customerId || '';
          const accNo = row.AccountNumber || row.accountNumber || '';
          const offId = row.OfficerID || row.officerId || '';
          const key = `${custId}-${accNo}`;

          if (!custId) {
            failureRecords.push({
              recordNumber: recNum,
              errorCode: 'ERR_MANDATORY_FIELD',
              errorDescription: 'Mandatory CustomerID missing',
              failureReason: 'Mandatory Field Validation failed',
              suggestedCorrection: 'Provide valid CustomerID (e.g. CUST-00001)',
            });
            return;
          }
          if (seenKeys.has(key)) {
            failureRecords.push({
              recordNumber: recNum,
              errorCode: 'ERR_DUPLICATE_ROW',
              errorDescription: `Duplicate record for ${custId}`,
              failureReason: 'Duplicate Validation failed',
              suggestedCorrection: 'Remove duplicate row before re-uploading',
            });
            return;
          }
          seenKeys.add(key);

          if (accNo && !validAccSet.has(accNo) && scopedAccounts.length > 0) {
            failureRecords.push({
              recordNumber: recNum,
              errorCode: 'ERR_CUSTOMER_MAPPING',
              errorDescription: `Account ${accNo} not found in active branch scope`,
              failureReason: 'Customer / Branch Mapping Validation failed',
              suggestedCorrection: 'Verify AccountNumber belongs to your mapped branch',
            });
            return;
          }
          if (offId && !validOffSet.has(offId) && scopedOfficers.length > 0) {
            failureRecords.push({
              recordNumber: recNum,
              errorCode: 'ERR_EMPLOYEE_MAPPING',
              errorDescription: `Officer ${offId} not mapped to branch ${targetBranchId}`,
              failureReason: 'Employee Mapping Validation failed',
              suggestedCorrection: 'Select an active OfficerID mapped to the same branch',
            });
            return;
          }
          validCount++;
        });
      } else {
        // One-click demo batch simulation when user tests without uploading a local file
        failureRecords.push(
          {
            recordNumber: 7,
            errorCode: 'ERR_EMP_BRANCH_MISMATCH',
            errorDescription: 'Officer FOS-009 is not mapped to target branch',
            failureReason: 'Employee Mapping Validation failed',
            suggestedCorrection: `Assign an officer belonging to ${targetBranchId}`,
          },
          {
            recordNumber: 19,
            errorCode: 'ERR_SETTLEMENT_CAP',
            errorDescription: 'Proposed waiver exceeds 35% policy threshold',
            failureReason: 'Settlement Business Rule Validation failed',
            suggestedCorrection: 'Reduce waiver percentage or escalate to HO committee',
          }
        );
      }

      initiateBulkUpload({
        actionType,
        fileName,
        branchId: targetBranchId,
        totalRecords: Math.max(1, totalRecords),
        validCount,
        failureRecords,
      });

      setNewModalOpen(false);
      setUploadedFile(null);
    } finally {
      setValidating(false);
    }
  };

  const handleExportGridExcel = () => {
    if (!canExportExcel) return;
    exportToExcel(
      filtered.map((j) => ({
        BulkActionID: j.id,
        ActionType: j.actionType,
        Status: j.status,
        Progress: `${j.progressPct}%`,
        UploadedBy: j.uploadedBy,
        UploadDate: j.uploadDate,
        StartDate: j.startDate,
        EndDate: j.endDate,
        TotalRecords: j.totalRecords,
        SuccessRecords: j.successRecords,
        FailedRecords: j.failedRecords,
        UploadedFile: j.uploadedFileName,
        FailureFile: j.failureFileName || '-',
        Remarks: j.remarks,
      })),
      'Bulk_Upload_Management_Center.xlsx',
      'Bulk Actions'
    );
    pushToast('Exported Bulk Listing Grid to Excel');
  };

  const handleExportGridPdf = () => {
    if (!canExportPdf) return;
    exportToPdf(
      'Bulk Upload Management Center',
      `Exported ${filtered.length} bulk upload jobs`,
      ['Bulk ID', 'Action Type', 'Status', 'Uploaded By', 'Total', 'Success', 'Failed', 'Upload Date'],
      filtered.map((j) => [
        j.id,
        j.actionType,
        j.status,
        j.uploadedBy,
        j.totalRecords,
        j.successRecords,
        j.failedRecords,
        j.uploadDate,
      ]),
      'Bulk_Upload_Management_Center.pdf'
    );
    pushToast('Exported Bulk Listing Grid to PDF');
  };

  const statusTone = (st: BulkUploadJob['status']) =>
    st === 'Completed' ? 'success' : st === 'In Progress' ? 'info' : st === 'Pending' ? 'warning' : 'danger';

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Bulk Upload Management Center
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Centralized repository for all 9 bulk action types, 8-rule validation, real-time progress tracking, and failure record remediation
          </p>
        </div>
        <button
          type="button"
          disabled={!canUpload}
          onClick={() => setNewModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0052CC] text-white hover:bg-[#0747A6] disabled:opacity-45"
        >
          <Plus className="w-4 h-4" />
          New Bulk Upload
        </button>
      </div>

      {/* Section 10.7: Bulk Upload MIS Widget */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Total Uploads Today" value={misStats.totalToday} />
        <KpiCard label="Completed Uploads" value={misStats.completed} tone="success" />
        <KpiCard label="Pending / Processing" value={misStats.pending} tone="warning" />
        <KpiCard label="Failed Uploads" value={misStats.failed} tone="danger" />
        <KpiCard label="Success Rate %" value={misStats.successRate} formatter={(n) => `${n.toFixed(1)}%`} tone="primary" />
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3.5">
          <div className="text-xs font-medium text-slate-500">Top Action Type</div>
          <div className="mt-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {misStats.topAction}
          </div>
        </div>
      </div>

      {/* Toolbar: Search, Filters, Export Excel / PDF */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Bulk ID, file, user..."
              className="pl-8 pr-3 py-1.5 text-xs w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 max-w-[210px]"
          >
            <option value="ALL">All 9 Action Types</option>
            {BULK_ACTION_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => pushToast('Bulk Listing Grid refreshed with latest live state', 'info')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            disabled={!canExportExcel}
            onClick={handleExportGridExcel}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#36B37E]" /> Excel
          </button>
          <button
            type="button"
            disabled={!canExportPdf}
            onClick={handleExportGridPdf}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45"
          >
            <FileText className="w-3.5 h-3.5 text-[#DE350B]" /> PDF
          </button>
        </div>
      </div>

      {/* Section 10.1: Bulk Listing Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                <th
                  onClick={() => {
                    setSortField('id');
                    setSortAsc((a) => !a);
                  }}
                  className="py-2.5 px-3.5 font-semibold cursor-pointer hover:text-[#0052CC]"
                >
                  Bulk Action ID ↕
                </th>
                <th className="py-2.5 px-3.5 font-semibold">Action Type</th>
                <th className="py-2.5 px-3.5 font-semibold">Status &amp; Progress</th>
                <th className="py-2.5 px-3.5 font-semibold">Uploaded By &amp; Date</th>
                <th className="py-2.5 px-3.5 font-semibold">Start / End</th>
                <th
                  onClick={() => {
                    setSortField('totalRecords');
                    setSortAsc((a) => !a);
                  }}
                  className="py-2.5 px-3.5 font-semibold text-right cursor-pointer"
                >
                  Total / OK / Fail ↕
                </th>
                <th className="py-2.5 px-3.5 font-semibold">Files</th>
                <th className="py-2.5 px-3.5 font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pageRows.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3.5">
                    <button
                      type="button"
                      onClick={() => setSelectedJob(job)}
                      className="font-mono font-semibold text-[#0052CC] dark:text-blue-400 hover:underline text-left"
                    >
                      {job.id}
                    </button>
                    <div className="text-[10px] text-slate-400">{job.branchId}</div>
                  </td>
                  <td className="py-2.5 px-3.5 font-medium">{job.actionType}</td>
                  <td className="py-2.5 px-3.5 min-w-[140px]">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <StatusText label={job.status} tone={statusTone(job.status)} />
                      <span className="font-mono text-[11px] text-slate-500">{job.progressPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          job.status === 'Completed'
                            ? 'bg-[#36B37E]'
                            : job.status === 'Failed'
                            ? 'bg-[#DE350B]'
                            : job.status === 'Pending'
                            ? 'bg-[#FFAB00]'
                            : 'bg-[#0052CC]'
                        }`}
                        style={{ width: `${job.progressPct}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-3.5">
                    <div>{job.uploadedBy}</div>
                    <div className="text-[11px] font-mono text-slate-400">{job.uploadDate}</div>
                  </td>
                  <td className="py-2.5 px-3.5 font-mono text-[11px] text-slate-500">
                    <div>S: {job.startDate.split(' ').slice(1).join(' ') || job.startDate}</div>
                    <div>E: {job.endDate.split(' ').slice(1).join(' ') || job.endDate}</div>
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-mono">
                    <span className="font-semibold">{job.totalRecords}</span>
                    <span className="text-slate-300 mx-1">/</span>
                    <span className="text-[#36B37E]">{job.successRecords}</span>
                    <span className="text-slate-300 mx-1">/</span>
                    <span className={job.failedRecords > 0 ? 'text-[#DE350B] font-semibold' : 'text-slate-400'}>
                      {job.failedRecords}
                    </span>
                  </td>
                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          exportToExcel(getBulkTemplateSample(job.actionType), job.uploadedFileName, 'Uploaded');
                          pushToast(`Downloaded ${job.uploadedFileName}`);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-[#0052CC] dark:text-blue-400 hover:underline"
                      >
                        <Download className="w-3 h-3" /> {job.uploadedFileName.slice(0, 18)}...
                      </button>
                      {job.failedRecords > 0 && job.failureFileName && (
                        <button
                          type="button"
                          disabled={!canDlFailure}
                          onClick={() => {
                            downloadFailureFile(job.failureRecords, job.failureFileName!);
                            pushToast(`Downloaded Failure File (${job.failureFileName})`);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-[#DE350B] hover:underline disabled:opacity-40"
                        >
                          <Download className="w-3 h-3" /> Download Failure File
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3.5 text-[11px] text-slate-500 max-w-[180px] truncate">{job.remarks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {pageRows.length} of {filtered.length} bulk jobs
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40">
              Prev
            </button>
            <span className="font-mono px-2">
              {safePage} / {totalPages}
            </span>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Section 10.2: Create New Bulk Upload Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Create New Bulk Upload</h3>
              <button type="button" onClick={() => setNewModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Action Type <span className="text-[#DE350B]">*</span>
                </label>
                <select
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value as BulkActionType)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {BULK_ACTION_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Target Branch Scope</label>
                <select
                  value={targetBranchId}
                  onChange={(e) => setTargetBranchId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {scopedBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.id})
                    </option>
                  ))}
                </select>
              </div>

              {/* Drag & Drop File Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) setUploadedFile(f);
                }}
                className={`p-6 rounded-lg border-2 border-dashed text-center transition-colors ${
                  dragOver
                    ? 'border-[#0052CC] bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40'
                }`}
              >
                <Upload className="w-6 h-6 text-[#0052CC] mx-auto mb-2" />
                {uploadedFile ? (
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{uploadedFile.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {(uploadedFile.size / 1024).toFixed(1)} KB · Ready for 8-rule validation
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="font-medium text-slate-700 dark:text-slate-200">
                      Drag &amp; drop XLSX or CSV file here
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Or click Browse File (leave empty to run an instant validated demo batch)
                    </div>
                  </div>
                )}
                <label className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-medium cursor-pointer hover:bg-slate-50">
                  Browse File (.xlsx, .csv)
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => setUploadedFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5 text-[#0052CC]" />
                Download Template
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={validating}
                  onClick={handleUploadSubmit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold rounded-lg bg-[#36B37E] text-white hover:bg-[#2a9d6d] disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {validating ? 'Validating...' : 'Upload File'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 10.6: Bulk Action Detail Screen */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl max-h-[88vh] overflow-y-auto p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-[#0052CC] font-bold">{selectedJob.id}</div>
                <h3 className="text-base font-bold mt-0.5">{selectedJob.actionType}</h3>
                <p className="text-slate-500">
                  Created by {selectedJob.uploadedBy} · {selectedJob.uploadDate}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedJob(null)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                <div className="text-slate-400">Total</div>
                <div className="font-mono font-bold text-base">{selectedJob.totalRecords}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                <div className="text-slate-400">Successful</div>
                <div className="font-mono font-bold text-base text-[#36B37E]">{selectedJob.successRecords}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                <div className="text-slate-400">Failed</div>
                <div className="font-mono font-bold text-base text-[#DE350B]">{selectedJob.failedRecords}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                <div className="text-slate-400">Success %</div>
                <div className="font-mono font-bold text-base">
                  {selectedJob.totalRecords > 0
                    ? ((selectedJob.successRecords / selectedJob.totalRecords) * 100).toFixed(1)
                    : 0}%
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                <div className="text-slate-400">Failure %</div>
                <div className="font-mono font-bold text-base">
                  {selectedJob.totalRecords > 0
                    ? ((selectedJob.failedRecords / selectedJob.totalRecords) * 100).toFixed(1)
                    : 0}%
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-slate-400">Lifecycle: </span>
                <strong>{selectedJob.lifecycleStage} ({selectedJob.progressPct}%)</strong>
                <span className="mx-2 text-slate-300">|</span>
                <span className="text-slate-400">File: </span>
                <span className="font-mono">{selectedJob.uploadedFileName}</span>
              </div>
              {selectedJob.failedRecords > 0 && selectedJob.failureFileName && (
                <button
                  type="button"
                  onClick={() => downloadFailureFile(selectedJob.failureRecords, selectedJob.failureFileName!)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#DE350B] text-white font-semibold"
                >
                  <Download className="w-3.5 h-3.5" /> Download Failure File
                </button>
              )}
            </div>

            {/* Processing Audit Log */}
            <div>
              <h4 className="font-semibold mb-2">Processing Audit Log</h4>
              <div className="space-y-2 border-l border-slate-200 dark:border-slate-700 pl-4">
                {selectedJob.logs.map((log, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <span className="font-mono text-slate-400 w-20 shrink-0">{log.time}</span>
                    <span className="text-slate-800 dark:text-slate-200">{log.message}</span>
                  </div>
                ))}
              </div>
            </div>

            {selectedJob.failureRecords.length > 0 && (
              <div>
                <h4 className="font-semibold mb-2 text-[#DE350B]">Failure Record Preview</h4>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800 text-left">
                        <th className="py-2 px-3">Row</th>
                        <th className="py-2 px-3">Error Code</th>
                        <th className="py-2 px-3">Description</th>
                        <th className="py-2 px-3">Suggested Correction</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedJob.failureRecords.map((f, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-mono">{f.recordNumber}</td>
                          <td className="py-2 px-3 font-mono text-[#DE350B]">{f.errorCode}</td>
                          <td className="py-2 px-3">{f.errorDescription}</td>
                          <td className="py-2 px-3 text-slate-500">{f.suggestedCorrection}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
