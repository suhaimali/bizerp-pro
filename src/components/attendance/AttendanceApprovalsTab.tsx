import React, { useMemo, useState } from 'react';
import {
  AttendanceRecord,
  AttendanceRegularization,
  AttendanceStatus,
  Employee,
  RegularizationType
} from '../../types';
import { formatHours, toLocalDateIso } from '../../utils/attendanceCalc';
import TablePagination, { usePagination } from '../TablePagination';
import {
  CheckCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  Plus,
  Search,
  Trash2,
  X,
  XCircle
} from 'lucide-react';

const REG_TYPES: RegularizationType[] = [
  'Missed Punch',
  'Late Arrival Waiver',
  'Work From Home',
  'On-Duty / Field Visit',
  'Shift Correction'
];

interface AttendanceApprovalsTabProps {
  month: string;
  employees: Employee[];
  records: AttendanceRecord[];
  regularizations: AttendanceRegularization[];
  canCreate?: boolean;
  canApprove?: boolean;
  canDelete?: boolean;
  isSelfServiceOnly?: boolean;
  selfEmployeeId?: string;
  onCreateRegularization: (data: Partial<AttendanceRegularization>) => Promise<void>;
  onUpdateRegularizationStatus: (id: string, status: AttendanceRegularization['status'], note?: string) => Promise<void>;
  onDeleteRegularization: (r: AttendanceRegularization) => Promise<void>;
  onToggleOvertime: (rec: AttendanceRecord) => Promise<void>;
  onBulkApproveOvertime: (approved: boolean) => Promise<void>;
}

export default function AttendanceApprovalsTab({
  month,
  employees,
  records,
  regularizations,
  canCreate = true,
  canApprove = true,
  canDelete = true,
  isSelfServiceOnly = false,
  selfEmployeeId,
  onCreateRegularization,
  onUpdateRegularizationStatus,
  onDeleteRegularization,
  onToggleOvertime,
  onBulkApproveOvertime
}: AttendanceApprovalsTabProps) {
  const activeEmployees = useMemo(() => employees.filter((e) => e.status === 'Active'), [employees]);

  // Regularization filters
  const [regSearch, setRegSearch] = useState('');
  const [regStatus, setRegStatus] = useState<'ALL' | 'Pending' | 'Approved' | 'Rejected'>('ALL');

  // Overtime filters
  const [otScope, setOtScope] = useState<'month' | 'all'>('month');
  const [otStatus, setOtStatus] = useState<'ALL' | 'Pending' | 'Approved'>('ALL');
  const [otSearch, setOtSearch] = useState('');

  // New Correction Request Modal
  const [showNewReg, setShowNewReg] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    date: toLocalDateIso(),
    requestType: 'Missed Punch' as RegularizationType,
    requestedStatus: 'Present' as AttendanceStatus,
    requestedCheckIn: '09:30',
    requestedCheckOut: '18:30',
    reason: ''
  });
  const [saving, setSaving] = useState(false);

  const filteredRegs = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return regularizations.filter((r) => {
      if (regStatus !== 'ALL' && r.status !== regStatus) return false;
      if (q && !`${r.employeeName} ${r.department || ''} ${r.requestType} ${r.date} ${r.reason}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [regularizations, regSearch, regStatus]);

  const scopedOtRecords = useMemo(
    () =>
      records
        .filter((r) => Number(r.overtimeHours || 0) > 0 && (otScope === 'all' || r.date.startsWith(month)))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [records, month, otScope]
  );

  const filteredOtRecords = useMemo(() => {
    const q = otSearch.trim().toLowerCase();
    return scopedOtRecords.filter((r) => {
      if (otStatus === 'Pending' && r.overtimeApproved) return false;
      if (otStatus === 'Approved' && !r.overtimeApproved) return false;
      if (q && !`${r.employeeName} ${r.department || ''} ${r.date} ${r.notes || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [scopedOtRecords, otStatus, otSearch]);

  const regPage = usePagination(filteredRegs, 10);
  const otPage = usePagination(filteredOtRecords, 10);

  const pendingOtCount = scopedOtRecords.filter((r) => !r.overtimeApproved).length;
  const approvedOtHours = scopedOtRecords
    .filter((r) => r.overtimeApproved)
    .reduce((s, r) => s + Number(r.overtimeHours || 0), 0);
  const totalOtHours = scopedOtRecords.reduce((s, r) => s + Number(r.overtimeHours || 0), 0);

  const openModal = () => {
    setForm({
      employeeId: selfEmployeeId || activeEmployees[0]?._id || '',
      date: toLocalDateIso(),
      requestType: 'Missed Punch',
      requestedStatus: 'Present',
      requestedCheckIn: '09:30',
      requestedCheckOut: '18:30',
      reason: ''
    });
    setShowNewReg(true);
  };

  const handleSubmitReg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId) return;
    setSaving(true);
    try {
      await onCreateRegularization(form);
      setShowNewReg(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 w-full">
      {/* 1. PUNCH REGULARIZATION & CORRECTION QUEUE */}
      <div className="erp-card overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-indigo-600" /> Attendance Regularization Queue ({filteredRegs.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Approve missed punches, late waivers, WFH, or field on-duty requests — auto-updates the register
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="attendance-approvals-tab-reg-search"
                name="reg-search"
                type="text"
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                placeholder="Search employee, reason..."
                className="input-light pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['ALL', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setRegStatus(st)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    regStatus === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            {canCreate && (
              <button
                type="button"
                onClick={openModal}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" /> New Correction Request
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Employee</th>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Request Type</th>
                <th className="py-2.5 px-3 font-semibold">Requested Punch</th>
                <th className="py-2.5 px-3 font-semibold">Reason</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {regPage.paginatedItems.length > 0 ? (
                regPage.paginatedItems.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4">
                      <p className="font-bold text-slate-900">{r.employeeName}</p>
                      <p className="text-[10.5px] text-slate-400">{r.department || 'General'}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{r.date}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {r.requestType}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      <span className="font-bold text-slate-800">{r.requestedStatus}</span>
                      {r.requestedCheckIn && (
                        <span className="block text-slate-500">
                          {r.requestedCheckIn} → {r.requestedCheckOut || '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 max-w-[230px]">
                      <p className="text-slate-600 truncate" title={r.reason}>
                        {r.reason}
                      </p>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                          r.status === 'Approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : r.status === 'Rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canApprove && r.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onUpdateRegularizationStatus(r._id, 'Approved', 'Approved by Manager')}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateRegularizationStatus(r._id, 'Rejected', 'Rejected by Manager')}
                              className="px-2.5 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition"
                            >
                              <XCircle className="w-3 h-3" /> Reject
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteRegularization(r)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                            title="Delete request"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!canApprove && !canDelete && (
                          <span className="text-[10.5px] font-semibold text-slate-400">
                            {r.status === 'Pending' ? 'Pending Review' : r.reviewedBy || r.status}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No matching regularization requests.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={regPage.page}
          totalPages={regPage.totalPages}
          pageSize={regPage.pageSize}
          totalItems={regPage.totalItems}
          onPageChange={regPage.setPage}
          onPageSizeChange={regPage.setPageSize}
        />
      </div>

      {/* 2. OVERTIME APPROVAL QUEUE */}
      <div className="erp-card overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-violet-600" /> Overtime Approval Queue —{' '}
              {otScope === 'month' ? month : 'All Months'} ({filteredOtRecords.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Logged: <strong className="text-slate-800">{totalOtHours.toFixed(1)}h</strong> • Approved for Payroll:{' '}
              <strong className="text-emerald-700">{approvedOtHours.toFixed(1)}h</strong> • Pending:{' '}
              <strong className="text-amber-600">{pendingOtCount}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="attendance-approvals-tab-ot-search"
                name="ot-search"
                type="text"
                value={otSearch}
                onChange={(e) => setOtSearch(e.target.value)}
                placeholder="Search staff, notes..."
                className="input-light pl-9"
              />
            </div>

            <div className="flex gap-1 bg-slate-100 p-0.5 rounded-xl">
              <button
                type="button"
                onClick={() => setOtScope('month')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  otScope === 'month' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {month}
              </button>
              <button
                type="button"
                onClick={() => setOtScope('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  otScope === 'all' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Months
              </button>
            </div>

            <div className="flex gap-1">
              {(['ALL', 'Pending', 'Approved'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOtStatus(st)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    otStatus === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {canApprove && pendingOtCount > 0 && (
              <button
                type="button"
                onClick={() => onBulkApproveOvertime(true)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Approve All ({pendingOtCount})
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Employee</th>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Shift &amp; Punch</th>
                <th className="py-2.5 px-3 font-semibold">Net Worked</th>
                <th className="py-2.5 px-3 font-semibold">Overtime</th>
                <th className="py-2.5 px-3 font-semibold">Notes</th>
                <th className="py-2.5 px-4 font-semibold text-right">Payroll Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {otPage.paginatedItems.length > 0 ? (
                otPage.paginatedItems.map((rec) => (
                  <tr key={rec._id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4">
                      <p className="font-bold text-slate-900">{rec.employeeName}</p>
                      <p className="text-[10.5px] text-slate-400">{rec.department || 'General'}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{rec.date}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono text-[11px] font-bold text-slate-800 block">
                        {rec.checkIn || '—'} → {rec.checkOut || '—'}
                      </span>
                      <span className="text-[10px] text-slate-400">{rec.shiftName || 'General Shift'}</span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-800">{formatHours(rec.workHours)}</td>
                    <td className="py-2.5 px-3 font-black text-violet-700">+{rec.overtimeHours} hrs</td>
                    <td className="py-2.5 px-3 text-slate-500 max-w-[220px] truncate" title={rec.notes}>
                      {rec.notes || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {canApprove ? (
                        <button
                          type="button"
                          onClick={() => onToggleOvertime(rec)}
                          className={`px-3 py-1 rounded-full text-[10.5px] font-bold border transition ${
                            rec.overtimeApproved
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600'
                          }`}
                        >
                          {rec.overtimeApproved ? '✓ Approved' : 'Approve OT'}
                        </button>
                      ) : (
                        <span
                          className={`px-3 py-1 rounded-full text-[10.5px] font-bold border ${
                            rec.overtimeApproved
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {rec.overtimeApproved ? '✓ Approved' : 'Pending Review'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No matching overtime records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={otPage.page}
          totalPages={otPage.totalPages}
          pageSize={otPage.pageSize}
          totalItems={otPage.totalItems}
          onPageChange={otPage.setPage}
          onPageSizeChange={otPage.setPageSize}
        />
      </div>

      {/* Submit Regularization Modal */}
      {showNewReg && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Submit Attendance Correction Request</h3>
              <button type="button" onClick={() => setShowNewReg(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitReg} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="attendance-approvals-tab-employee" className="block text-[11px] font-bold text-slate-600 mb-1">Employee *</label>
                  <select
                    id="attendance-approvals-tab-employee"
                    name="employee"
                    required
                    disabled={isSelfServiceOnly}
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                    className="input-light disabled:bg-slate-50 disabled:text-slate-700"
                  >
                    {activeEmployees.map((e) => (
                      <option key={e._id} value={e._id}>{e.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="attendance-approvals-tab-attendance-date" className="block text-[11px] font-bold text-slate-600 mb-1">Attendance Date *</label>
                  <input id="attendance-approvals-tab-attendance-date" name="attendance-date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input-light" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="attendance-approvals-tab-request-type" className="block text-[11px] font-bold text-slate-600 mb-1">Request Type *</label>
                  <select
                    id="attendance-approvals-tab-request-type"
                    name="request-type"
                    value={form.requestType}
                    onChange={(e) => {
                      const rt = e.target.value as RegularizationType;
                      const st: AttendanceStatus = rt === 'Work From Home' ? 'WFH' : rt === 'On-Duty / Field Visit' ? 'On Duty' : 'Present';
                      setForm({ ...form, requestType: rt, requestedStatus: st });
                    }}
                    className="input-light"
                  >
                    {REG_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="attendance-approvals-tab-requested-status" className="block text-[11px] font-bold text-slate-600 mb-1">Requested Status *</label>
                  <select id="attendance-approvals-tab-requested-status" name="requested-status" value={form.requestedStatus} onChange={(e) => setForm({ ...form, requestedStatus: e.target.value as AttendanceStatus })} className="input-light">
                    <option value="Present">Present</option>
                    <option value="WFH">WFH</option>
                    <option value="On Duty">On Duty</option>
                    <option value="Half Day">Half Day</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="attendance-approvals-tab-requested-check-in" className="block text-[11px] font-bold text-slate-600 mb-1">Requested Check-In</label>
                  <input id="attendance-approvals-tab-requested-check-in" name="requested-check-in" type="time" value={form.requestedCheckIn} onChange={(e) => setForm({ ...form, requestedCheckIn: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-approvals-tab-requested-check-out" className="block text-[11px] font-bold text-slate-600 mb-1">Requested Check-Out</label>
                  <input id="attendance-approvals-tab-requested-check-out" name="requested-check-out" type="time" value={form.requestedCheckOut} onChange={(e) => setForm({ ...form, requestedCheckOut: e.target.value })} className="input-light" />
                </div>
              </div>

              <div>
                <label htmlFor="attendance-approvals-tab-justification-reason" className="block text-[11px] font-bold text-slate-600 mb-1">Justification / Reason *</label>
                <textarea
                  id="attendance-approvals-tab-justification-reason"
                  name="justification-reason"
                  rows={2}
                  required
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="e.g. Forgot biometric punch while returning from client delivery..."
                  className="input-light resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowNewReg(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold">
                  {saving ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
