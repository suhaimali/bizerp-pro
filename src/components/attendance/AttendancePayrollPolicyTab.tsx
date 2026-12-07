import React, { useEffect, useState } from 'react';
import { AttendancePolicy, MonthlyAttendanceSummaryRow, WorkShift } from '../../types';
import { WEEKDAY_LABELS } from '../../utils/attendanceCalc';
import { formatINR } from '../../utils/format';
import TablePagination, { usePagination } from '../TablePagination';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Wallet
} from 'lucide-react';

/* ============================================================
 * 1. ATTENDANCE-TO-PAYROLL AUTO-SYNC TAB
 * ============================================================ */
interface PayrollSyncTabProps {
  month: string;
  onChangeMonth: (m: string) => void;
  summaryRows: MonthlyAttendanceSummaryRow[];
  policy: AttendancePolicy;
  onSyncPayroll: (items: any[]) => Promise<void>;
  onNavigateToStaff?: () => void;
}

function shiftMonthYm(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function AttendancePayrollSyncTab({
  month,
  onChangeMonth,
  summaryRows,
  policy,
  onSyncPayroll,
  onNavigateToStaff
}: PayrollSyncTabProps) {
  const [extraAllow, setExtraAllow] = useState<Record<string, number>>({});
  const [extraDed, setExtraDed] = useState<Record<string, number>>({});
  const [syncing, setSyncing] = useState(false);

  const enriched = summaryRows.map((row) => {
    const addAllow = Number(extraAllow[row.employeeId] || 0);
    const addDed = Number(extraDed[row.employeeId] || 0);
    const totalAllowances = row.overtimePay + addAllow;
    const totalDeductions = row.lopDeduction + addDed;
    const finalNet = Math.max(0, Math.round(row.monthlySalary + totalAllowances - totalDeductions));
    return { ...row, addAllow, addDed, totalAllowances, totalDeductions, finalNet };
  });

  const totals = {
    base: enriched.reduce((s, r) => s + r.monthlySalary, 0),
    ot: enriched.reduce((s, r) => s + r.overtimePay, 0),
    lop: enriched.reduce((s, r) => s + r.lopDeduction, 0),
    net: enriched.reduce((s, r) => s + r.finalNet, 0)
  };
  const syncPage = usePagination(enriched, 10);

  const buildPayloadItem = (r: (typeof enriched)[number]) => ({
    employeeId: r.employeeId,
    basicSalary: r.monthlySalary,
    workingDays: r.workingDays,
    presentDays: r.presentDays + r.wfhDays + r.onDutyDays,
    paidLeaveDays: r.paidLeaveDays,
    halfDays: r.halfDays,
    lateDays: r.lateDays,
    lopDays: r.lopDays,
    lopDeduction: r.lopDeduction,
    overtimeHours: r.approvedOvertimeHours,
    overtimePay: r.overtimePay,
    extraAllowances: r.addAllow,
    extraDeductions: r.addDed,
    notes: `Attendance synced (${month}): ${r.payableDays}/${r.workingDays} payable days, ${r.lopDays} LOP, ${r.approvedOvertimeHours}h OT`
  });

  const handleBulkSync = async () => {
    setSyncing(true);
    try {
      await onSyncPayroll(enriched.map(buildPayloadItem));
    } finally {
      setSyncing(false);
    }
  };

  const handleSingleSync = async (r: (typeof enriched)[number]) => {
    setSyncing(true);
    try {
      await onSyncPayroll([buildPayloadItem(r)]);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Payroll KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Monthly Base Payroll</p>
          <p className="text-lg font-black text-slate-900 mt-0.5">{formatINR(totals.base)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Approved Overtime Bonus</p>
          <p className="text-lg font-black text-emerald-600 mt-0.5">+{formatINR(totals.ot)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Attendance LOP Deductions</p>
          <p className="text-lg font-black text-rose-600 mt-0.5">-{formatINR(totals.lop)}</p>
        </div>
        <div className="erp-card px-4 py-3 bg-indigo-50/60 border-indigo-200/80">
          <p className="text-[11px] font-bold text-indigo-700">Estimated Net Payout</p>
          <p className="text-lg font-black text-indigo-800 mt-0.5">{formatINR(totals.net)}</p>
        </div>
      </div>

      {/* Sync Register */}
      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200/80">
              <button type="button" onClick={() => onChangeMonth(shiftMonthYm(month, -1))} className="p-1.5 text-slate-600 hover:bg-white rounded-lg">
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <input id="attendance-payroll-policy-tab-month" name="month" type="month" value={month} onChange={(e) => e.target.value && onChangeMonth(e.target.value)} className="bg-transparent px-2 text-xs font-extrabold text-slate-800 focus:outline-none" />
              <button type="button" onClick={() => onChangeMonth(shiftMonthYm(month, 1))} className="p-1.5 text-slate-600 hover:bg-white rounded-lg">
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Late Penalty: <strong>{policy.enableLatePenalty ? `${policy.lateMarksPerHalfDay} lates = 0.5d LOP` : 'Off'}</strong> • OT:{' '}
              <strong>{policy.overtimeEnabled ? `${policy.overtimeMultiplier}x` : 'Off'}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onNavigateToStaff && (
              <button
                type="button"
                onClick={onNavigateToStaff}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1"
              >
                Open Payroll Slips <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              disabled={syncing || enriched.length === 0}
              onClick={handleBulkSync}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : `Generate / Sync All (${enriched.length})`}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[960px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Employee</th>
                <th className="py-2.5 px-2.5 font-bold text-right">Base Salary</th>
                <th className="py-2.5 px-2.5 font-bold text-center">Payable / Work</th>
                <th className="py-2.5 px-2.5 font-bold text-right">LOP Days &amp; Ded.</th>
                <th className="py-2.5 px-2.5 font-bold text-right">Approved OT Pay</th>
                <th className="py-2.5 px-2.5 font-bold text-right">Extra Allow (₹)</th>
                <th className="py-2.5 px-2.5 font-bold text-right">Extra Ded (₹)</th>
                <th className="py-2.5 px-2.5 font-bold text-right">Net Payable</th>
                <th className="py-2.5 px-3 font-bold text-right">Payroll Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {syncPage.paginatedItems.map((r) => (
                <tr key={r.employeeId} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4">
                    <p className="font-bold text-slate-900">{r.employeeName}</p>
                    <p className="text-[10px] text-slate-400">
                      {r.department} • P:{r.presentDays + r.wfhDays + r.onDutyDays} L:{r.lateDays} HD:{r.halfDays} A:{r.absentDays}
                    </p>
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-bold text-slate-700">{formatINR(r.monthlySalary)}</td>
                  <td className="py-2.5 px-2.5 text-center font-extrabold text-slate-800">
                    {r.payableDays} <span className="text-slate-400 font-normal">/ {r.workingDays}</span>
                  </td>
                  <td className="py-2.5 px-2.5 text-right">
                    <span className={`font-bold ${r.lopDays > 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                      {r.lopDays > 0 ? `-${formatINR(r.lopDeduction)}` : '₹0'}
                    </span>
                    {r.lopDays > 0 && (
                      <span className="block text-[9.5px] text-rose-500">
                        {r.lopDays}d {r.latePenaltyDays > 0 ? `(incl. ${r.latePenaltyDays}d late)` : ''}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-2.5 text-right">
                    <span className={`font-bold ${r.overtimePay > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {r.overtimePay > 0 ? `+${formatINR(r.overtimePay)}` : '₹0'}
                    </span>
                    {r.approvedOvertimeHours > 0 && (
                      <span className="block text-[9.5px] text-violet-600">{r.approvedOvertimeHours}h approved</span>
                    )}
                  </td>
                  <td className="py-2.5 px-2.5 text-right">
                    <input
                      name="r-employee-id"
                      type="number"
                      min={0}
                      value={extraAllow[r.employeeId] ?? ''}
                      onChange={(e) => setExtraAllow({ ...extraAllow, [r.employeeId]: Number(e.target.value || 0) })}
                      placeholder="0"
                      className="w-20 px-2 py-1 text-right rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold focus:bg-white focus:border-indigo-500 focus:outline-none"
                    />
                  </td>
                  <td className="py-2.5 px-2.5 text-right">
                    <input
                      name="r-employee-id"
                      type="number"
                      min={0}
                      value={extraDed[r.employeeId] ?? ''}
                      onChange={(e) => setExtraDed({ ...extraDed, [r.employeeId]: Number(e.target.value || 0) })}
                      placeholder="0"
                      className="w-20 px-2 py-1 text-right rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold focus:bg-white focus:border-indigo-500 focus:outline-none"
                    />
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-black text-indigo-700">{formatINR(r.finalNet)}</td>
                  <td className="py-2.5 px-3 text-right">
                    {r.existingSalaryStatus === 'Paid' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" /> Paid
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={syncing}
                        onClick={() => handleSingleSync(r)}
                        className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 rounded-lg text-[10.5px] font-bold inline-flex items-center gap-1 transition"
                      >
                        <Wallet className="w-3 h-3" /> {r.existingSalaryId ? 'Update Slip' : 'Create Slip'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={syncPage.page}
          totalPages={syncPage.totalPages}
          pageSize={syncPage.pageSize}
          totalItems={syncPage.totalItems}
          onPageChange={syncPage.setPage}
          onPageSizeChange={syncPage.setPageSize}
        />
      </div>
    </div>
  );
}

/* ============================================================
 * 2. ATTENDANCE POLICY & RULES CONFIGURATOR TAB
 * ============================================================ */
interface PolicyTabProps {
  policy: AttendancePolicy;
  shifts?: WorkShift[];
  canEditPolicy?: boolean;
  onSavePolicy: (data: Partial<AttendancePolicy>) => Promise<void>;
}

export function AttendancePolicyTab({ policy, shifts = [], canEditPolicy = true, onSavePolicy }: PolicyTabProps) {
  const [form, setForm] = useState<AttendancePolicy>(policy);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(policy);
  }, [policy]);

  const toggleDay = (d: number) => {
    const cur = form.defaultWeeklyOffDays || [];
    const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort();
    setForm({ ...form, defaultWeeklyOffDays: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePolicy(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="erp-card p-4 sm:p-5 space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-indigo-600" /> Company Attendance &amp; Leave Policy Rules
          </h3>
          <p className="text-[11px] text-slate-500">
            Configure grace periods, late penalties, overtime pay multipliers, and annual leave quotas
          </p>
        </div>
        {canEditPolicy ? (
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Policy Rules'}
          </button>
        ) : (
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
            Read-Only — Policy edited by Admin
          </span>
        )}
      </div>

      <fieldset disabled={!canEditPolicy} className="space-y-5 disabled:opacity-85">
      {/* Working Hours & Grace */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div>
          <label htmlFor="attendance-payroll-policy-tab-standard-working-days-mo" className="block text-[11px] font-bold text-slate-600 mb-1">Standard Working Days/Mo</label>
          <input
            id="attendance-payroll-policy-tab-standard-working-days-mo"
            name="standard-working-days-mo"
            type="number"
            min={15}
            max={31}
            value={form.standardWorkingDaysPerMonth}
            onChange={(e) => setForm({ ...form, standardWorkingDaysPerMonth: Number(e.target.value) })}
            placeholder="e.g. 26"
            className="input-light"
          />
        </div>
        <div>
          <label htmlFor="attendance-payroll-policy-tab-default-late-grace-mins" className="block text-[11px] font-bold text-slate-600 mb-1">Default Late Grace (mins)</label>
          <input
            id="attendance-payroll-policy-tab-default-late-grace-mins"
            name="default-late-grace-mins"
            type="number"
            min={0}
            max={120}
            value={form.lateGraceMinutes}
            onChange={(e) => setForm({ ...form, lateGraceMinutes: Number(e.target.value) })}
            placeholder="e.g. 15"
            className="input-light"
          />
        </div>
        <div>
          <label htmlFor="attendance-payroll-policy-tab-full-day-min-hours" className="block text-[11px] font-bold text-slate-600 mb-1">Full-Day Min Hours</label>
          <input
            id="attendance-payroll-policy-tab-full-day-min-hours"
            name="full-day-min-hours"
            type="number"
            step="0.5"
            min={4}
            max={14}
            value={form.fullDayThresholdHours}
            onChange={(e) => setForm({ ...form, fullDayThresholdHours: Number(e.target.value) })}
            placeholder="e.g. 8"
            className="input-light"
          />
        </div>
        <div>
          <label htmlFor="attendance-payroll-policy-tab-half-day-min-hours" className="block text-[11px] font-bold text-slate-600 mb-1">Half-Day Min Hours</label>
          <input
            id="attendance-payroll-policy-tab-half-day-min-hours"
            name="half-day-min-hours"
            type="number"
            step="0.5"
            min={1}
            max={8}
            value={form.halfDayThresholdHours}
            onChange={(e) => setForm({ ...form, halfDayThresholdHours: Number(e.target.value) })}
            placeholder="e.g. 4.5"
            className="input-light"
          />
        </div>
      </div>

      {/* Late Penalty & Overtime Rules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-3">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-xs font-extrabold text-amber-900">Enable Late Arrival LOP Penalty</span>
            <input
              id="attendance-payroll-policy-tab-enable-late-penalty"
              name="enable-late-penalty"
              type="checkbox"
              checked={form.enableLatePenalty}
              onChange={(e) => setForm({ ...form, enableLatePenalty: e.target.checked })}
              className="rounded border-amber-300 text-amber-600"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="attendance-payroll-policy-tab-late-marks-0-5d" className="block text-[11px] font-bold text-slate-600 mb-1">Late Marks = 0.5d LOP</label>
              <input
                id="attendance-payroll-policy-tab-late-marks-0-5d"
                name="late-marks-0-5d"
                type="number"
                min={1}
                max={15}
                disabled={!form.enableLatePenalty}
                value={form.lateMarksPerHalfDay}
                onChange={(e) => setForm({ ...form, lateMarksPerHalfDay: Number(e.target.value) })}
                placeholder="e.g. 3"
                className="input-light bg-white disabled:opacity-50"
              />
            </div>
            <div>
              <label htmlFor="attendance-payroll-policy-tab-auto-absent-cutoff" className="block text-[11px] font-bold text-slate-600 mb-1">Auto-Absent Cutoff</label>
              <input
                id="attendance-payroll-policy-tab-auto-absent-cutoff"
                name="auto-absent-cutoff"
                type="time"
                value={form.autoMarkAbsentAfterHour}
                onChange={(e) => setForm({ ...form, autoMarkAbsentAfterHour: e.target.value })}
                className="input-light bg-white"
              />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-violet-50/50 border border-violet-200/80 space-y-3">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-xs font-extrabold text-violet-900">Enable Overtime Compensation</span>
            <input
              id="attendance-payroll-policy-tab-overtime-enabled"
              name="overtime-enabled"
              type="checkbox"
              checked={form.overtimeEnabled}
              onChange={(e) => setForm({ ...form, overtimeEnabled: e.target.checked })}
              className="rounded border-violet-300 text-violet-600"
            />
          </label>
          <div>
            <label htmlFor="attendance-payroll-policy-tab-default-overtime-multiplier" className="block text-[11px] font-bold text-slate-600 mb-1">Default Overtime Multiplier</label>
            <select
              id="attendance-payroll-policy-tab-default-overtime-multiplier"
              name="default-overtime-multiplier"
              disabled={!form.overtimeEnabled}
              value={form.overtimeMultiplier}
              onChange={(e) => setForm({ ...form, overtimeMultiplier: Number(e.target.value) })}
              className="input-light bg-white disabled:opacity-50"
            >
              <option value={1}>1.0x — Regular Hourly Rate</option>
              <option value={1.25}>1.25x — Quarter Extra</option>
              <option value={1.5}>1.5x — Time and a Half</option>
              <option value={1.75}>1.75x — Premium OT</option>
              <option value={2}>2.0x — Double Time</option>
            </select>
          </div>
        </div>
      </div>

      {/* Default Weekly Offs & Work Mode Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <p className="text-xs font-extrabold text-slate-800">Default Weekly Off Days</p>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAY_LABELS.map((lbl, idx) => {
              const active = (form.defaultWeeklyOffDays || []).includes(idx);
              return (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                    active ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <p className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Punch Verification &amp; Flexibility
          </p>
          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              id="attendance-payroll-policy-tab-allow-wfh"
              name="allow-wfh"
              type="checkbox"
              checked={form.allowWfh}
              onChange={(e) => setForm({ ...form, allowWfh: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600"
            />
            Allow Work From Home (WFH) remote check-ins
          </label>
          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              id="attendance-payroll-policy-tab-require-geo-location"
              name="require-geo-location"
              type="checkbox"
              checked={form.requireGeoLocation}
              onChange={(e) => setForm({ ...form, requireGeoLocation: e.target.checked })}
              className="rounded border-slate-300 text-indigo-600"
            />
            Encourage GPS location tagging on live punches
          </label>
        </div>
      </div>

      {/* Annual Leave Quotas */}
      <div className="p-4 rounded-xl bg-emerald-50/40 border border-emerald-200/80 space-y-3">
        <p className="text-xs font-extrabold text-emerald-900">Default Annual Paid Leave Quotas (Days / Year)</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="attendance-payroll-policy-tab-casual-leave-cl" className="block text-[11px] font-bold text-slate-600 mb-1">Casual Leave (CL)</label>
            <input
              id="attendance-payroll-policy-tab-casual-leave-cl"
              name="casual-leave-cl"
              type="number"
              min={0}
              max={60}
              value={form.defaultLeaveQuotas?.casual ?? 12}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultLeaveQuotas: { ...form.defaultLeaveQuotas, casual: Number(e.target.value) }
                })
              }
              placeholder="e.g. 12"
              className="input-light bg-white"
            />
          </div>
          <div>
            <label htmlFor="attendance-payroll-policy-tab-sick-leave-sl" className="block text-[11px] font-bold text-slate-600 mb-1">Sick Leave (SL)</label>
            <input
              id="attendance-payroll-policy-tab-sick-leave-sl"
              name="sick-leave-sl"
              type="number"
              min={0}
              max={60}
              value={form.defaultLeaveQuotas?.sick ?? 8}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultLeaveQuotas: { ...form.defaultLeaveQuotas, sick: Number(e.target.value) }
                })
              }
              placeholder="e.g. 8"
              className="input-light bg-white"
            />
          </div>
          <div>
            <label htmlFor="attendance-payroll-policy-tab-earned-leave-el" className="block text-[11px] font-bold text-slate-600 mb-1">Earned Leave (EL)</label>
            <input
              id="attendance-payroll-policy-tab-earned-leave-el"
              name="earned-leave-el"
              type="number"
              min={0}
              max={60}
              value={form.defaultLeaveQuotas?.earned ?? 15}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultLeaveQuotas: { ...form.defaultLeaveQuotas, earned: Number(e.target.value) }
                })
              }
              placeholder="e.g. 15"
              className="input-light bg-white"
            />
          </div>
        </div>
      </div>
      </fieldset>
      </form>

      {/* Active Policy & Shift Rules Overview Table */}
      <div className="erp-card overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-600" /> Effective Attendance Policy &amp; Shift Rules Matrix
            </h4>
            <p className="text-[11px] text-slate-500">
              Live summary of company-wide rules and shift-specific overrides used for daily checks &amp; payroll sync
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
            {1 + shifts.length} Active Rule Sets
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[720px]">
            <thead className="bg-slate-50 text-[10.5px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-bold">Rule / Shift Scope</th>
                <th className="py-2.5 px-3 font-bold">Hours &amp; Grace</th>
                <th className="py-2.5 px-3 font-bold">Late Penalty &amp; OT</th>
                <th className="py-2.5 px-3 font-bold">Leave Quotas &amp; Controls</th>
                <th className="py-2.5 px-4 font-bold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-indigo-50/25 hover:bg-indigo-50/40 transition">
                <td className="py-3 px-4">
                  <p className="font-extrabold text-slate-900">Global Company Policy</p>
                  <p className="text-[10.5px] text-slate-500">
                    {form.standardWorkingDaysPerMonth} working days/mo • Weekly Off:{' '}
                    {(form.defaultWeeklyOffDays || []).length > 0
                      ? (form.defaultWeeklyOffDays || []).map((d) => WEEKDAY_LABELS[d]).join(', ')
                      : 'None'}
                  </p>
                </td>
                <td className="py-3 px-3">
                  <p className="font-bold text-slate-800">
                    {form.fullDayThresholdHours}h Full / {form.halfDayThresholdHours}h Half
                  </p>
                  <p className="text-[10.5px] text-slate-500">
                    Grace: {form.lateGraceMinutes} mins • Cutoff: {form.autoMarkAbsentAfterHour}
                  </p>
                </td>
                <td className="py-3 px-3">
                  <p className="font-bold text-slate-800">
                    {form.enableLatePenalty ? `${form.lateMarksPerHalfDay} Lates = 0.5d LOP` : 'Late LOP Off'}
                  </p>
                  <p className="text-[10.5px] text-violet-700 font-semibold">
                    {form.overtimeEnabled ? `Overtime @ ${form.overtimeMultiplier}x hourly` : 'Overtime Disabled'}
                  </p>
                </td>
                <td className="py-3 px-3">
                  <p className="font-bold text-slate-800">
                    CL {form.defaultLeaveQuotas?.casual ?? 12}d • SL {form.defaultLeaveQuotas?.sick ?? 8}d • EL{' '}
                    {form.defaultLeaveQuotas?.earned ?? 15}d
                  </p>
                  <p className="text-[10.5px] text-slate-500">
                    WFH {form.allowWfh ? 'Allowed' : 'Restricted'} • GPS{' '}
                    {form.requireGeoLocation ? 'Encouraged' : 'Optional'}
                  </p>
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">
                    Primary Policy
                  </span>
                </td>
              </tr>

              {shifts.map((sh) => (
                <tr key={sh._id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold bg-slate-100 text-slate-700">
                        {sh.code}
                      </span>
                      <span className="font-bold text-slate-900">{sh.name}</span>
                    </div>
                    <p className="text-[10.5px] text-slate-500 mt-0.5">
                      Timing: {sh.startTime} – {sh.endTime} • Break: {sh.breakMinutes}m
                    </p>
                  </td>
                  <td className="py-2.5 px-3">
                    <p className="font-semibold text-slate-800">
                      {sh.fullDayHours}h Full / {sh.halfDayHours}h Half
                    </p>
                    <p className="text-[10.5px] text-slate-500">Grace: {sh.graceMinutes} mins</p>
                  </td>
                  <td className="py-2.5 px-3">
                    <p className="font-semibold text-slate-800">OT after {sh.overtimeAfterHours}h</p>
                    <p className="text-[10.5px] text-violet-700 font-semibold">{sh.overtimeMultiplier}x multiplier</p>
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-slate-600">
                    Weekly Offs:{' '}
                    {(sh.weeklyOffDays || []).length > 0
                      ? (sh.weeklyOffDays || []).map((d) => WEEKDAY_LABELS[d]).join(', ')
                      : 'Follows global default'}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        sh.isDefault ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {sh.isDefault ? 'Default Shift' : 'Active Shift'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
