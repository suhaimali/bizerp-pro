import React, { useMemo, useRef, useState } from 'react';
import {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceWorkMode,
  Employee,
  Holiday,
  LeaveRequest,
  MonthlyAttendanceSummaryRow,
  Settings,
  WorkShift
} from '../../types';
import {
  ATTENDANCE_STATUSES,
  STATUS_META,
  WEEKDAY_LABELS,
  computeAttendanceMetrics,
  computeLeaveBalances,
  formatHours,
  getDayOfWeek,
  getDaysInMonth
} from '../../utils/attendanceCalc';
import { exportEmployeeAttendanceCardPdf } from '../../utils/exportPdf';
import { formatINR } from '../../utils/format';
import {
  Download,
  FileDown,
  Upload,
  X
} from 'lucide-react';

/* ============================================================
 * 1. EDIT / MARK SINGLE ATTENDANCE MODAL
 * ============================================================ */
export interface AttendanceEditModalProps {
  employee: Employee;
  date: string;
  existing?: AttendanceRecord | null;
  shifts: WorkShift[];
  onClose: () => void;
  onSave: (payload: Partial<AttendanceRecord>, existingId?: string) => Promise<void>;
}

export function AttendanceEditModal({
  employee,
  date,
  existing,
  shifts,
  onClose,
  onSave
}: AttendanceEditModalProps) {
  const defaultShift =
    shifts.find((s) => s._id === (existing?.shiftId || employee.shiftId)) ||
    shifts.find((s) => s.isDefault) ||
    shifts[0];

  const [status, setStatus] = useState<AttendanceStatus>(existing?.status || 'Present');
  const [shiftId, setShiftId] = useState<string>(existing?.shiftId || defaultShift?._id || '');
  const [checkIn, setCheckIn] = useState<string>(existing?.checkIn || defaultShift?.startTime || '09:30');
  const [checkOut, setCheckOut] = useState<string>(existing?.checkOut || defaultShift?.endTime || '18:30');
  const [totalBreakMinutes, setTotalBreakMinutes] = useState<number>(
    existing?.totalBreakMinutes ?? defaultShift?.breakMinutes ?? 60
  );
  const [workMode, setWorkMode] = useState<AttendanceWorkMode>(
    existing?.workMode || (employee.workMode === 'Field' ? 'Field' : employee.workMode === 'Remote' ? 'Remote' : 'On-Site')
  );
  const [location, setLocation] = useState<string>(existing?.location || 'Head Office');
  const [overtimeApproved, setOvertimeApproved] = useState<boolean>(Boolean(existing?.overtimeApproved));
  const [notes, setNotes] = useState<string>(existing?.notes || '');
  const [saving, setSaving] = useState(false);

  const selectedShift = useMemo(
    () => shifts.find((s) => s._id === shiftId) || defaultShift,
    [shifts, shiftId, defaultShift]
  );

  const isNonWorking = ['Absent', 'On Leave', 'Holiday', 'Week Off'].includes(status);

  const liveMetrics = useMemo(() => {
    if (isNonWorking) {
      return { totalBreakMinutes: 0, workHours: 0, lateMinutes: 0, earlyLeaveMinutes: 0, overtimeHours: 0 };
    }
    return computeAttendanceMetrics({
      checkIn,
      checkOut,
      totalBreakMinutes,
      shift: selectedShift,
      explicitStatus: status
    });
  }, [isNonWorking, checkIn, checkOut, totalBreakMinutes, selectedShift, status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(
        {
          employeeId: employee._id,
          date,
          shiftId: selectedShift?._id,
          shiftName: selectedShift?.name,
          status,
          checkIn: isNonWorking ? '' : checkIn,
          checkOut: isNonWorking ? '' : checkOut,
          totalBreakMinutes: isNonWorking ? 0 : Number(totalBreakMinutes || 0),
          workMode,
          location,
          overtimeApproved: liveMetrics.overtimeHours > 0 ? overtimeApproved : false,
          notes,
          checkInMethod: existing?.checkInMethod || 'Manual'
        },
        existing?._id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {existing ? 'Edit Attendance Entry' : 'Mark Attendance'}
            </h3>
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
              {employee.name} ({employee.employeeCode || 'STAFF'}) • {date}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/70">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
          {/* Quick Status Pills */}
          <div>
            <span className="block text-[11px] font-bold text-slate-600 mb-1.5">Attendance Status *</span>
            <div className="flex flex-wrap gap-1.5">
              {ATTENDANCE_STATUSES.map((st) => {
                const active = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatus(st);
                      if (st === 'WFH') setWorkMode('Remote');
                      else if (st === 'On Duty') setWorkMode('Field');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="attendance-modals-work-shift" className="block text-[11px] font-bold text-slate-600 mb-1">Work Shift</label>
              <select id="attendance-modals-work-shift" name="work-shift" value={shiftId} onChange={(e) => setShiftId(e.target.value)} className="input-light">
                {shifts.map((sh) => (
                  <option key={sh._id} value={sh._id}>
                    {sh.name} ({sh.startTime}–{sh.endTime})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="attendance-modals-work-mode" className="block text-[11px] font-bold text-slate-600 mb-1">Work Mode</label>
              <select id="attendance-modals-work-mode" name="work-mode" value={workMode} onChange={(e) => setWorkMode(e.target.value as AttendanceWorkMode)} className="input-light">
                <option value="On-Site">On-Site (Office/Warehouse)</option>
                <option value="Remote">Remote (WFH)</option>
                <option value="Field">Field / Client Site</option>
              </select>
            </div>
          </div>

          {!isNonWorking && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="attendance-modals-check-in" className="block text-[11px] font-bold text-slate-600 mb-1">Check-In</label>
                  <input id="attendance-modals-check-in" name="check-in" type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-modals-check-out" className="block text-[11px] font-bold text-slate-600 mb-1">Check-Out</label>
                  <input id="attendance-modals-check-out" name="check-out" type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-modals-break-mins" className="block text-[11px] font-bold text-slate-600 mb-1">Break (mins)</label>
                  <input
                    id="attendance-modals-break-mins"
                    name="break-mins"
                    type="number"
                    min={0}
                    max={300}
                    value={totalBreakMinutes}
                    onChange={(e) => setTotalBreakMinutes(Number(e.target.value))}
                    className="input-light"
                  />
                </div>
              </div>

              {/* Live Calculated Metrics Strip */}
              <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Net Work Hrs</p>
                  <p className="text-sm font-black text-indigo-700 mt-0.5">{formatHours(liveMetrics.workHours)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Late Arrival</p>
                  <p className={`text-sm font-black mt-0.5 ${liveMetrics.lateMinutes > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {liveMetrics.lateMinutes > 0 ? `${liveMetrics.lateMinutes}m` : 'On Time'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Overtime</p>
                  <p className={`text-sm font-black mt-0.5 ${liveMetrics.overtimeHours > 0 ? 'text-violet-700' : 'text-slate-500'}`}>
                    {liveMetrics.overtimeHours > 0 ? `${liveMetrics.overtimeHours}h` : '0h'}
                  </p>
                </div>
              </div>

              {liveMetrics.overtimeHours > 0 && (
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-violet-50 border border-violet-200 cursor-pointer">
                  <input
                    id="attendance-modals-overtime-approved"
                    name="overtime-approved"
                    type="checkbox"
                    checked={overtimeApproved}
                    onChange={(e) => setOvertimeApproved(e.target.checked)}
                    className="rounded border-violet-300 text-violet-600 focus:ring-violet-500"
                  />
                  <span className="text-xs font-bold text-violet-900">
                    Approve {liveMetrics.overtimeHours}h overtime for payroll calculation
                  </span>
                </label>
              )}
            </>
          )}

          <div>
            <label htmlFor="attendance-modals-location-site" className="block text-[11px] font-bold text-slate-600 mb-1">Location / Site</label>
            <input
              id="attendance-modals-location-site"
              name="location-site"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Head Office - Mumbai, Client Site..."
              className="input-light"
            />
          </div>

          <div>
            <label htmlFor="attendance-modals-remarks-notes" className="block text-[11px] font-bold text-slate-600 mb-1">Remarks / Notes</label>
            <textarea
              id="attendance-modals-remarks-notes"
              name="remarks-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional attendance notes, late reason, field site info..."
              className="input-light resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs disabled:opacity-50"
            >
              {saving ? 'Saving...' : existing ? 'Update Record' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================
 * 2. BULK CSV / BIOMETRIC IMPORT MODAL
 * ============================================================ */
export interface BulkImportModalProps {
  employees: Employee[];
  defaultDate: string;
  onClose: () => void;
  onImport: (items: any[]) => Promise<void>;
}

export function BulkImportModal({ employees, defaultDate, onClose, onImport }: BulkImportModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [csvText, setCsvText] = useState(
    `employeeCode,date,checkIn,checkOut,status,notes\n${employees
      .filter((e) => e.status === 'Active')
      .slice(0, 3)
      .map((e) => `${e.employeeCode || e.name},${defaultDate},09:25,18:35,Present,Biometric import`)
      .join('\n')}`
  );
  const [importing, setImporting] = useState(false);

  const parsedRows = useMemo(() => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length <= 1) return [];
    const header = lines[0].toLowerCase().split(',').map((h) => h.trim());
    const idxCode = header.findIndex((h) => h.includes('code') || h.includes('emp'));
    const idxDate = header.findIndex((h) => h.includes('date'));
    const idxIn = header.findIndex((h) => h.includes('in'));
    const idxOut = header.findIndex((h) => h.includes('out'));
    const idxStatus = header.findIndex((h) => h.includes('status'));
    const idxNotes = header.findIndex((h) => h.includes('note'));

    return lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      const ref = cols[idxCode >= 0 ? idxCode : 0] || '';
      const matched = employees.find(
        (e) =>
          (e.employeeCode || '').toLowerCase() === ref.toLowerCase() ||
          e.name.toLowerCase() === ref.toLowerCase()
      );
      return {
        ref,
        matched,
        employeeId: matched?._id,
        employeeCode: matched?.employeeCode || ref,
        employeeName: matched?.name || ref,
        date: cols[idxDate >= 0 ? idxDate : 1] || defaultDate,
        checkIn: cols[idxIn >= 0 ? idxIn : 2] || '',
        checkOut: cols[idxOut >= 0 ? idxOut : 3] || '',
        status: (cols[idxStatus >= 0 ? idxStatus : 4] || 'Present') as AttendanceStatus,
        notes: cols[idxNotes >= 0 ? idxNotes : 5] || 'Bulk CSV Import',
        checkInMethod: 'Biometric' as const
      };
    });
  }, [csvText, employees, defaultDate]);

  const validRows = parsedRows.filter((r) => Boolean(r.matched));

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  };

  const downloadSample = () => {
    const sample =
      'employeeCode,date,checkIn,checkOut,status,notes\n' +
      employees
        .filter((e) => e.status === 'Active')
        .map((e) => `${e.employeeCode || e.name},${defaultDate},09:25,18:35,Present,Biometric log`)
        .join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-import-template-${defaultDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRunImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      await onImport(validRows);
      onClose();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Bulk CSV / Biometric Attendance Import</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Import punch logs exported from biometric machines or spreadsheets
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close import modal" className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input id="attendance-modals-file-9" name="file-9" ref={fileRef} type="file" accept=".csv,.txt" onChange={handleFileUpload} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" /> Upload CSV File
              </button>
              <button
                type="button"
                onClick={downloadSample}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download Template
              </button>
            </div>
            <span className="text-[11px] font-bold text-slate-500">
              Matched: <span className="text-emerald-600">{validRows.length}</span> / {parsedRows.length} rows
            </span>
          </div>

          <textarea
            id="attendance-modals-csv-text"
            name="csv-text"
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="input-light font-mono text-[11px]"
            placeholder="employeeCode,date,checkIn,checkOut,status,notes"
          />

          {parsedRows.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="max-h-44 overflow-y-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="py-2 px-3 font-bold">Employee</th>
                      <th className="py-2 px-2 font-bold">Date</th>
                      <th className="py-2 px-2 font-bold">In–Out</th>
                      <th className="py-2 px-2 font-bold">Status</th>
                      <th className="py-2 px-3 font-bold text-right">Match</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.map((r, i) => (
                      <tr key={i} className={r.matched ? '' : 'bg-rose-50/60'}>
                        <td className="py-1.5 px-3 font-bold text-slate-800">
                          {r.matched ? `${r.matched.name} (${r.matched.employeeCode || ''})` : r.ref}
                        </td>
                        <td className="py-1.5 px-2 font-mono text-slate-600">{r.date}</td>
                        <td className="py-1.5 px-2 font-mono text-slate-600">{r.checkIn || '—'} – {r.checkOut || '—'}</td>
                        <td className="py-1.5 px-2">{r.status}</td>
                        <td className="py-1.5 px-3 text-right">
                          {r.matched ? (
                            <span className="text-emerald-600 font-bold">Valid</span>
                          ) : (
                            <span className="text-rose-600 font-bold">Not Found</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">
              Cancel
            </button>
            <button
              type="button"
              disabled={validRows.length === 0 || importing}
              onClick={handleRunImport}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold disabled:opacity-50"
            >
              {importing ? 'Importing...' : `Import ${validRows.length} Records`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * 3. EMPLOYEE 360° ATTENDANCE PROFILE MODAL
 * ============================================================ */
export interface EmployeeAttendanceProfileModalProps {
  employee: Employee;
  month: string;
  summary: MonthlyAttendanceSummaryRow;
  records: AttendanceRecord[];
  leaves: LeaveRequest[];
  holidays: Holiday[];
  settings: Settings | null;
  canEdit?: boolean;
  canViewSalary?: boolean;
  onClose: () => void;
  onEditCell: (emp: Employee, date: string, rec?: AttendanceRecord) => void;
}

export function EmployeeAttendanceProfileModal({
  employee,
  month,
  summary,
  records,
  leaves,
  holidays,
  settings,
  canEdit = true,
  canViewSalary = true,
  onClose,
  onEditCell
}: EmployeeAttendanceProfileModalProps) {
  const days = useMemo(() => getDaysInMonth(month), [month]);
  const empRecords = useMemo(
    () => records.filter((r) => r.employeeId === employee._id && r.date.startsWith(month)),
    [records, employee._id, month]
  );
  const recByDate = useMemo(() => {
    const m = new Map<string, AttendanceRecord>();
    empRecords.forEach((r) => m.set(r.date, r));
    return m;
  }, [empRecords]);
  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.date)), [holidays]);

  const leaveBal = useMemo(
    () => computeLeaveBalances([employee], leaves)[0],
    [employee, leaves]
  );

  const firstDayDow = days.length > 0 ? getDayOfWeek(days[0]) : 0;

  return (
    <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
      <div className="bg-white rounded-2xl max-w-3xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center text-sm shrink-0">
              {employee.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-black text-slate-900 truncate">{employee.name}</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {employee.employeeCode || 'STAFF'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                  {employee.department || 'General'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {employee.designation} • {summary.shiftName} • Period: <span className="font-bold text-slate-700">{month}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                exportEmployeeAttendanceCardPdf({
                  employee,
                  month,
                  summary,
                  records: empRecords,
                  settings
                })
              }
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" /> Attendance Card PDF
            </button>
            <button type="button" onClick={onClose} aria-label="Close attendance card" className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/70">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
              <p className="text-[10px] font-bold text-emerald-700 uppercase">Attendance %</p>
              <p className="text-lg font-black text-emerald-800 mt-0.5">{summary.attendancePercent}%</p>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/80">
              <p className="text-[10px] font-bold text-indigo-700 uppercase">Work Hours</p>
              <p className="text-lg font-black text-indigo-800 mt-0.5">{summary.totalWorkHours}h</p>
              <p className="text-[10px] text-indigo-600">Avg {summary.avgWorkHours}h/day</p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
              <p className="text-[10px] font-bold text-amber-700 uppercase">Late Arrivals</p>
              <p className="text-lg font-black text-amber-800 mt-0.5">{summary.lateDays}</p>
              <p className="text-[10px] text-amber-600">{summary.totalLateMinutes} mins</p>
            </div>
            <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-200/80">
              <p className="text-[10px] font-bold text-violet-700 uppercase">Approved OT</p>
              <p className="text-lg font-black text-violet-800 mt-0.5">{summary.approvedOvertimeHours}h</p>
              {canViewSalary && (
                <p className="text-[10px] text-violet-600">+{formatINR(summary.overtimePay)}</p>
              )}
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold text-slate-500 uppercase">
                {canViewSalary ? 'Est. Net Pay' : 'Payable Days'}
              </p>
              <p className="text-base font-black text-slate-900 mt-0.5">
                {canViewSalary ? formatINR(summary.estimatedNetPay) : `${summary.payableDays} / ${summary.workingDays}`}
              </p>
              <p className="text-[10px] text-rose-600">LOP: {summary.lopDays}d</p>
            </div>
          </div>

          {/* Interactive Monthly Calendar Heatmap */}
          <div className="border border-slate-200 rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-xs font-extrabold text-slate-800">
                {canEdit ? 'Monthly Calendar Heatmap (Click any day to edit)' : 'Monthly Attendance Calendar'}
              </h4>
              <span className="text-[10px] text-slate-500 font-semibold">
                Payable: {summary.payableDays} / {summary.workingDays} working days
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center mb-1">
              {WEEKDAY_LABELS.map((w) => (
                <div key={w} className="text-[10px] font-bold text-slate-400 uppercase py-0.5">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstDayDow }).map((_, i) => (
                <div key={`pad_${i}`} />
              ))}
              {days.map((dt) => {
                const rec = recByDate.get(dt);
                const meta = rec ? STATUS_META[rec.status] : null;
                const isHol = holidaySet.has(dt);
                const dayNum = Number(dt.slice(-2));
                return (
                  <button
                    key={dt}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => canEdit && onEditCell(employee, dt, rec)}
                    title={rec ? `${dt}: ${rec.status}${rec.checkIn ? ` (${rec.checkIn}–${rec.checkOut || '...'})` : ''}` : canEdit ? `${dt}: Click to mark` : `${dt}: Not marked`}
                    className={`p-1.5 rounded-lg border text-left transition flex flex-col justify-between min-h-[48px] ${
                      meta
                        ? `${meta.cellBg} border-transparent`
                        : isHol
                        ? 'bg-teal-50 border-teal-200'
                        : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200/70'
                    } disabled:cursor-default`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-700">{dayNum}</span>
                      <span className={`text-[9px] font-black ${meta ? meta.cellText : 'text-slate-400'}`}>
                        {meta ? meta.short : isHol ? 'H' : '—'}
                      </span>
                    </div>
                    <span className="text-[9px] font-mono text-slate-600 truncate">
                      {rec?.checkIn ? `${rec.checkIn}` : rec?.status === 'Week Off' ? 'Off' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Leave Balance Strip */}
          {leaveBal && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { label: 'Casual Leave', data: leaveBal.casual, bar: 'bg-indigo-500' },
                { label: 'Sick Leave', data: leaveBal.sick, bar: 'bg-emerald-500' },
                { label: 'Earned Leave', data: leaveBal.earned, bar: 'bg-amber-500' }
              ].map((item) => {
                const pct = item.data.quota > 0 ? Math.min(100, (item.data.used / item.data.quota) * 100) : 0;
                return (
                  <div key={item.label} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                      <span>{item.label}</span>
                      <span className="text-slate-900">{item.data.remaining} left</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 mt-2 overflow-hidden">
                      <div className={`h-full rounded-full ${item.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">
                      Used {item.data.used} / {item.data.quota} {item.data.pending > 0 ? `• ${item.data.pending} pending` : ''}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Punch Log History */}
          <div>
            <h4 className="text-xs font-extrabold text-slate-800 mb-2">Punch &amp; Work Logs ({empRecords.length})</h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-52 overflow-y-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="py-2 px-3 font-bold">Date</th>
                    <th className="py-2 px-2 font-bold">Status</th>
                    <th className="py-2 px-2 font-bold">Punch In–Out</th>
                    <th className="py-2 px-2 font-bold">Hours</th>
                    <th className="py-2 px-2 font-bold">Location / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {empRecords.slice(0, 20).map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50">
                      <td className="py-1.5 px-3 font-mono font-bold text-slate-700">{r.date}</td>
                      <td className="py-1.5 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_META[r.status]?.pill || ''}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="py-1.5 px-2 font-mono text-slate-700">
                        {r.checkIn || '—'} → {r.checkOut || '—'}
                      </td>
                      <td className="py-1.5 px-2 font-bold text-indigo-700">
                        {r.workHours ? formatHours(r.workHours) : '—'}
                        {r.overtimeHours > 0 && (
                          <span className="ml-1 text-[10px] text-violet-600">(+{r.overtimeHours}h OT)</span>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-slate-500 truncate max-w-[200px]">
                        {r.location || r.notes || '—'}
                      </td>
                    </tr>
                  ))}
                  {empRecords.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        No logs for {month}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
