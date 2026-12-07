import React, { useMemo, useState } from 'react';
import {
  AttendancePolicy,
  Employee,
  Holiday,
  LeaveRequest,
  LeaveType
} from '../../types';
import {
  calculateBusinessLeaveDays,
  computeLeaveBalances,
  toLocalDateIso
} from '../../utils/attendanceCalc';
import TablePagination, { usePagination } from '../TablePagination';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Trash2,
  X,
  XCircle
} from 'lucide-react';

const LEAVE_TYPES: LeaveType[] = [
  'Casual Leave',
  'Sick Leave',
  'Earned Leave',
  'Unpaid / LOP',
  'Comp Off',
  'Maternity / Paternity'
];

interface AttendanceLeavesTabProps {
  employees: Employee[];
  leaves: LeaveRequest[];
  holidays: Holiday[];
  policy: AttendancePolicy;
  canApply?: boolean;
  canApprove?: boolean;
  canDelete?: boolean;
  isSelfServiceOnly?: boolean;
  selfEmployeeId?: string;
  onCreateLeave: (data: Partial<LeaveRequest>) => Promise<void>;
  onUpdateLeaveStatus: (id: string, status: LeaveRequest['status'], reviewerNote?: string) => Promise<void>;
  onDeleteLeave: (lv: LeaveRequest) => Promise<void>;
}

export default function AttendanceLeavesTab({
  employees,
  leaves,
  holidays,
  policy,
  canApply = true,
  canApprove = true,
  canDelete = true,
  isSelfServiceOnly = false,
  selfEmployeeId,
  onCreateLeave,
  onUpdateLeaveStatus,
  onDeleteLeave
}: AttendanceLeavesTabProps) {
  const activeEmployees = useMemo(() => employees.filter((e) => e.status === 'Active'), [employees]);
  const [subView, setSubView] = useState<'requests' | 'balances'>('requests');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    leaveType: 'Casual Leave' as LeaveType,
    startDate: toLocalDateIso(),
    endDate: toLocalDateIso(),
    isHalfDay: false,
    reason: ''
  });
  const [saving, setSaving] = useState(false);

  const [reviewing, setReviewing] = useState<{ leave: LeaveRequest; action: 'Approved' | 'Rejected' } | null>(null);
  const [reviewerNote, setReviewerNote] = useState('');

  const balances = useMemo(
    () => computeLeaveBalances(activeEmployees, leaves, policy),
    [activeEmployees, leaves, policy]
  );

  const selectedEmp = activeEmployees.find((e) => e._id === form.employeeId);
  const selectedBalance = balances.find((b) => b.employeeId === form.employeeId);

  const computedDays = useMemo(() => {
    const offs = selectedEmp?.weeklyOffDays?.length ? selectedEmp.weeklyOffDays : policy.defaultWeeklyOffDays || [0];
    return calculateBusinessLeaveDays(form.startDate, form.endDate, form.isHalfDay, offs, holidays);
  }, [form.startDate, form.endDate, form.isHalfDay, selectedEmp, policy, holidays]);

  const filteredLeaves = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leaves.filter((l) => {
      if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
      if (q && !`${l.employeeName} ${l.leaveType} ${l.reason} ${l.department || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [leaves, statusFilter, search]);

  const reqPage = usePagination(filteredLeaves, 10);
  const balPage = usePagination(balances, 10);
  const activePage = subView === 'requests' ? reqPage : balPage;

  const openApply = () => {
    setForm({
      employeeId: selfEmployeeId || activeEmployees[0]?._id || '',
      leaveType: 'Casual Leave',
      startDate: toLocalDateIso(),
      endDate: toLocalDateIso(),
      isHalfDay: false,
      reason: ''
    });
    setShowApplyModal(true);
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId || computedDays <= 0) return;
    setSaving(true);
    try {
      await onCreateLeave({
        ...form,
        endDate: form.isHalfDay ? form.startDate : form.endDate,
        days: computedDays
      });
      setShowApplyModal(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewing) return;
    await onUpdateLeaveStatus(reviewing.leave._id, reviewing.action, reviewerNote);
    setReviewing(null);
    setReviewerNote('');
  };

  return (
    <div className="space-y-3.5">
      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setSubView('requests')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  subView === 'requests' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Leave Requests ({leaves.length})
              </button>
              <button
                type="button"
                onClick={() => setSubView('balances')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  subView === 'balances' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Leave Balances ({balances.length})
              </button>
            </div>

            {subView === 'requests' && (
              <>
                <div className="relative w-full sm:w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="attendance-leaves-tab-search"
                    name="search"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search staff, leave type..."
                    className="input-light pl-9"
                  />
                </div>
                <select id="attendance-leaves-tab-status-filter" name="status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select-compact">
                  <option value="ALL">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </>
            )}
          </div>

          {canApply && (
            <button
              type="button"
              onClick={openApply}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Apply Leave
            </button>
          )}
        </div>

        {subView === 'requests' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Employee</th>
                  <th className="py-2.5 px-3 font-bold">Leave Type</th>
                  <th className="py-2.5 px-3 font-bold">Dates</th>
                  <th className="py-2.5 px-3 font-bold text-center">Days</th>
                  <th className="py-2.5 px-3 font-bold">Reason</th>
                  <th className="py-2.5 px-3 font-bold">Status</th>
                  <th className="py-2.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reqPage.paginatedItems.length > 0 ? reqPage.paginatedItems.map((lv) => (
                  <tr key={lv._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4">
                      <p className="font-bold text-slate-900">{lv.employeeName}</p>
                      <p className="text-[10px] text-slate-400">{lv.department || 'General'}</p>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                        lv.leaveType === 'Unpaid / LOP'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-purple-50 text-purple-700 border-purple-200'
                      }`}>
                        {lv.leaveType}
                      </span>
                      {lv.isHalfDay && <span className="ml-1 text-[10px] font-bold text-sky-600">(Half Day)</span>}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                      {lv.startDate}{lv.endDate !== lv.startDate ? ` → ${lv.endDate}` : ''}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-slate-900">{lv.days}</td>
                    <td className="py-2.5 px-3 max-w-[230px]">
                      <p className="text-slate-700 truncate" title={lv.reason}>{lv.reason}</p>
                      {lv.reviewerNote && (
                        <p className="text-[10px] text-indigo-600 truncate">Note: {lv.reviewerNote}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        lv.status === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : lv.status === 'Rejected'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : lv.status === 'Pending'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        {lv.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canApprove && lv.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => { setReviewing({ leave: lv, action: 'Approved' }); setReviewerNote(''); }}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[10.5px] font-bold flex items-center gap-1"
                              title="Approve & auto-sync to attendance calendar"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => { setReviewing({ leave: lv, action: 'Rejected' }); setReviewerNote(''); }}
                              className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[10.5px] font-bold flex items-center gap-1"
                            >
                              <XCircle className="w-3 h-3" /> Reject
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteLeave(lv)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                            title="Delete Leave Request"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!canApprove && !canDelete && (
                          <span className="text-[10.5px] font-semibold text-slate-400">
                            {lv.status === 'Pending' ? 'Awaiting Review' : lv.reviewedBy || lv.status}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      No leave requests found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Employee</th>
                  <th className="py-2.5 px-3 font-bold">Casual Leave</th>
                  <th className="py-2.5 px-3 font-bold">Sick Leave</th>
                  <th className="py-2.5 px-3 font-bold">Earned Leave</th>
                  <th className="py-2.5 px-3 font-bold text-center">Unpaid / LOP</th>
                  <th className="py-2.5 px-4 font-bold text-right">Total Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {balPage.paginatedItems.map((b) => (
                  <tr key={b.employeeId} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4">
                      <p className="font-bold text-slate-900">{b.employeeName}</p>
                      <p className="text-[10px] text-slate-400">{b.department}</p>
                    </td>
                    {[b.casual, b.sick, b.earned].map((q, idx) => {
                      const pct = q.quota > 0 ? Math.min(100, (q.used / q.quota) * 100) : 0;
                      const bar = idx === 0 ? 'bg-indigo-500' : idx === 1 ? 'bg-emerald-500' : 'bg-amber-500';
                      return (
                        <td key={idx} className="py-2.5 px-3 min-w-[140px]">
                          <div className="flex justify-between text-[11px] font-bold">
                            <span className="text-slate-800">{q.remaining} left</span>
                            <span className="text-slate-400 font-normal">{q.used}/{q.quota}</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden">
                            <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
                          </div>
                          {q.pending > 0 && (
                            <span className="text-[9.5px] font-bold text-amber-600">{q.pending}d pending</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-center font-bold text-rose-600">{b.unpaidUsed}d</td>
                    <td className="py-2.5 px-4 text-right font-black text-emerald-700">{b.totalRemaining} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <TablePagination
          page={activePage.page}
          totalPages={activePage.totalPages}
          pageSize={activePage.pageSize}
          totalItems={activePage.totalItems}
          onPageChange={activePage.setPage}
          onPageSizeChange={activePage.setPageSize}
        />
      </div>

      {/* Apply Leave Modal */}
      {showApplyModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <CalendarPlus className="w-4 h-4 text-indigo-600" /> Apply Staff Leave
              </h3>
              <button type="button" onClick={() => setShowApplyModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitLeave} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="attendance-leaves-tab-employee" className="block text-[11px] font-bold text-slate-600 mb-1">Employee *</label>
                  <select
                    id="attendance-leaves-tab-employee"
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
                  <label htmlFor="attendance-leaves-tab-leave-type" className="block text-[11px] font-bold text-slate-600 mb-1">Leave Type *</label>
                  <select
                    id="attendance-leaves-tab-leave-type"
                    name="leave-type"
                    value={form.leaveType}
                    onChange={(e) => setForm({ ...form, leaveType: e.target.value as LeaveType })}
                    className="input-light"
                  >
                    {LEAVE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              {selectedBalance && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-slate-600">Available Balances:</span>
                  <div className="flex gap-3 font-bold">
                    <span className="text-indigo-700">CL: {selectedBalance.casual.remaining}d</span>
                    <span className="text-emerald-700">SL: {selectedBalance.sick.remaining}d</span>
                    <span className="text-amber-700">EL: {selectedBalance.earned.remaining}d</span>
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  id="attendance-leaves-tab-is-half-day"
                  name="is-half-day"
                  type="checkbox"
                  checked={form.isHalfDay}
                  onChange={(e) => setForm({ ...form, isHalfDay: e.target.checked, endDate: form.startDate })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Half-Day Leave (0.5 day)
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="attendance-leaves-tab-start-date" className="block text-[11px] font-bold text-slate-600 mb-1">Start Date *</label>
                  <input
                    id="attendance-leaves-tab-start-date"
                    name="start-date"
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        startDate: e.target.value,
                        endDate: form.isHalfDay || e.target.value > form.endDate ? e.target.value : form.endDate
                      })
                    }
                    className="input-light"
                  />
                </div>
                <div>
                  <label htmlFor="attendance-leaves-tab-end-date" className="block text-[11px] font-bold text-slate-600 mb-1">End Date *</label>
                  <input
                    id="attendance-leaves-tab-end-date"
                    name="end-date"
                    type="date"
                    required
                    disabled={form.isHalfDay}
                    min={form.startDate}
                    value={form.isHalfDay ? form.startDate : form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="input-light disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-800 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Countable Working Leave Days
                </span>
                <span className="font-black text-indigo-700">{computedDays} day(s)</span>
              </div>

              <div>
                <label htmlFor="attendance-leaves-tab-reason" className="block text-[11px] font-bold text-slate-600 mb-1">Reason *</label>
                <textarea
                  id="attendance-leaves-tab-reason"
                  name="reason"
                  rows={2}
                  required
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="Enter reason for leave request..."
                  className="input-light resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowApplyModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || computedDays <= 0}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold disabled:opacity-50"
                >
                  {saving ? 'Submitting...' : 'Submit Leave Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approve / Reject Review Modal */}
      {reviewing && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {reviewing.action === 'Approved' ? 'Approve Leave Request' : 'Reject Leave Request'}
              </h3>
              <button type="button" onClick={() => setReviewing(null)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmReview} className="p-5 space-y-3.5">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <p className="font-extrabold text-slate-900">{reviewing.leave.employeeName}</p>
                <p className="text-slate-600">
                  {reviewing.leave.leaveType} • {reviewing.leave.startDate} to {reviewing.leave.endDate} ({reviewing.leave.days}d)
                </p>
                <p className="text-slate-500 italic">"{reviewing.leave.reason}"</p>
              </div>
              {reviewing.action === 'Approved' && (
                <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                  Approving automatically marks {reviewing.leave.isHalfDay ? 'Half Day' : 'On Leave'} in the Attendance Register for all working dates in this range.
                </p>
              )}
              <div>
                <label htmlFor="attendance-leaves-tab-reviewer-note-optional" className="block text-[11px] font-bold text-slate-600 mb-1">Reviewer Note (Optional)</label>
                <input
                  id="attendance-leaves-tab-reviewer-note-optional"
                  name="reviewer-note-optional"
                  type="text"
                  value={reviewerNote}
                  onChange={(e) => setReviewerNote(e.target.value)}
                  placeholder="Add remark for employee..."
                  className="input-light"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReviewing(null)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 text-white rounded-xl text-xs font-bold ${
                    reviewing.action === 'Approved' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  Confirm {reviewing.action}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
