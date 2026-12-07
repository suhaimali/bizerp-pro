import React, { useMemo, useState } from 'react';
import {
  AttendanceRecord,
  Employee,
  Holiday,
  MonthlyAttendanceSummaryRow,
  Settings
} from '../../types';
import {
  STATUS_META,
  WEEKDAY_LABELS,
  getDayOfWeek,
  getDaysInMonth,
  toLocalDateIso
} from '../../utils/attendanceCalc';
import { exportToCsv } from '../../utils/exportCsv';
import { exportMusterRollPdf } from '../../utils/exportPdf';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  RotateCcw,
  Search
} from 'lucide-react';

interface AttendanceMusterTabProps {
  month: string;
  onChangeMonth: (m: string) => void;
  employees: Employee[];
  records: AttendanceRecord[];
  holidays: Holiday[];
  summaries: MonthlyAttendanceSummaryRow[];
  settings: Settings | null;
  canEdit?: boolean;
  isSelfServiceOnly?: boolean;
  onEditCell: (emp: Employee, date: string, rec?: AttendanceRecord) => void;
  onOpenProfile: (emp: Employee) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

function shiftMonthYm(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export default function AttendanceMusterTab({
  month,
  onChangeMonth,
  employees,
  records,
  holidays,
  summaries,
  settings,
  canEdit = true,
  isSelfServiceOnly = false,
  onEditCell,
  onOpenProfile,
  onNotify
}: AttendanceMusterTabProps) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');

  const days = useMemo(() => getDaysInMonth(month), [month]);
  const todayIso = toLocalDateIso();

  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    holidays.filter((h) => h.date.startsWith(month)).forEach((h) => map.set(h.date, h));
    return map;
  }, [holidays, month]);

  const recMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    records.filter((r) => r.date.startsWith(month)).forEach((r) => map.set(`${r.employeeId}::${r.date}`, r));
    return map;
  }, [records, month]);

  const departments = useMemo(
    () => Array.from(new Set(summaries.map((s) => s.department))).sort(),
    [summaries]
  );

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((s) => {
      if (deptFilter !== 'ALL' && s.department !== deptFilter) return false;
      if (q && !`${s.employeeName} ${s.employeeCode} ${s.department} ${s.designation}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [summaries, search, deptFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Code', 'Employee', 'Department',
      ...days.map((d) => d.slice(8, 10)),
      'Present', 'Late', 'HalfDay', 'Leave', 'Absent', 'OT Hrs', 'Payable Days', 'Att %'
    ];
    const rows = filteredSummaries.map((s) => {
      const cells = days.map((dt) => {
        const rec = recMap.get(`${s.employeeId}::${dt}`);
        if (rec) return STATUS_META[rec.status]?.short || '-';
        if (holidayMap.has(dt)) return 'H';
        return getDayOfWeek(dt) === 0 ? 'WO' : '-';
      });
      return [
        s.employeeCode,
        s.employeeName,
        s.department,
        ...cells,
        s.presentDays + s.wfhDays + s.onDutyDays,
        s.lateDays,
        s.halfDays,
        s.paidLeaveDays + s.unpaidLeaveDays,
        s.absentDays,
        s.approvedOvertimeHours,
        s.payableDays,
        `${s.attendancePercent}%`
      ];
    });
    exportToCsv(`muster-roll-${month}`, headers, rows);
    onNotify(`Muster roll CSV exported for ${month}`, 'info');
  };

  const handleExportPdf = () => {
    exportMusterRollPdf({ month, summaries: filteredSummaries, records, settings });
    onNotify(`Landscape Muster Roll PDF downloaded (${month})`, 'success');
  };

  return (
    <div className="erp-card overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200/80">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthYm(month, -1))}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition"
              title="Previous Month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <input
              id="attendance-muster-tab-month"
              name="month"
              type="month"
              value={month}
              onChange={(e) => e.target.value && onChangeMonth(e.target.value)}
              className="bg-transparent px-2 text-xs font-extrabold text-slate-800 focus:outline-none cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonthYm(month, 1))}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition"
              title="Next Month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative w-full sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="attendance-muster-tab-search"
              name="search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter employee..."
              className="input-light pl-9"
            />
          </div>

          <select id="attendance-muster-tab-dept-filter" name="dept-filter" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="select-compact">
            <option value="ALL">All Departments</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>

          {(search || deptFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => { setSearch(''); setDeptFilter('ALL'); }}
              className="px-2 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="text-[11px] font-semibold text-slate-400 hidden sm:inline">
            {canEdit
              ? 'Click any cell to mark or edit attendance'
              : isSelfServiceOnly
              ? 'My personal monthly attendance sheet'
              : 'Read-only monthly attendance register'}
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <FileDown className="w-3.5 h-3.5" /> Muster PDF
          </button>
        </div>
      </div>

      {/* Scrollable Matrix */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <th className="sticky left-0 z-20 bg-slate-50 py-2.5 px-3 font-extrabold min-w-[168px] border-r border-slate-200">
                Employee
              </th>
              {days.map((dt) => {
                const dow = getDayOfWeek(dt);
                const isSun = dow === 0;
                const hol = holidayMap.get(dt);
                const isToday = dt === todayIso;
                return (
                  <th
                    key={dt}
                    title={hol ? `${dt}: ${hol.name}` : dt}
                    className={`py-1.5 px-0.5 text-center font-bold min-w-[28px] border-r border-slate-100 ${
                      isToday
                        ? 'bg-indigo-100/90 text-indigo-800'
                        : hol
                        ? 'bg-teal-50 text-teal-700'
                        : isSun
                        ? 'bg-slate-100/90 text-slate-400'
                        : ''
                    }`}
                  >
                    <div className="leading-tight text-[10.5px] font-extrabold">{Number(dt.slice(8, 10))}</div>
                    <div className="leading-tight text-[8.5px] font-semibold uppercase opacity-75">
                      {WEEKDAY_LABELS[dow].slice(0, 2)}
                    </div>
                  </th>
                );
              })}
              <th className="py-2 px-2 text-center font-extrabold bg-emerald-50/70 text-emerald-700 border-l border-slate-200" title="Present + WFH + On Duty">P</th>
              <th className="py-2 px-2 text-center font-extrabold bg-amber-50/70 text-amber-700" title="Late Days">L</th>
              <th className="py-2 px-2 text-center font-extrabold bg-purple-50/70 text-purple-700" title="Leave Days">LV</th>
              <th className="py-2 px-2 text-center font-extrabold bg-rose-50/70 text-rose-700" title="Absent Days">A</th>
              <th className="py-2 px-2 text-center font-extrabold bg-sky-50/70 text-sky-700" title="Approved Overtime Hours">OT</th>
              <th className="py-2 px-2 text-center font-extrabold bg-indigo-50/70 text-indigo-700" title="Payable Days">Pay</th>
              <th className="py-2 px-2.5 text-right font-extrabold bg-slate-100 text-slate-800">Att %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredSummaries.map((row) => {
              const emp = employees.find((e) => e._id === row.employeeId);
              return (
                <tr key={row.employeeId} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 bg-white py-2 px-3 border-r border-slate-200">
                    {emp ? (
                      <button
                        type="button"
                        onClick={() => onOpenProfile(emp)}
                        className="text-left group block max-w-[155px]"
                      >
                        <p className="font-bold text-slate-900 group-hover:text-indigo-600 truncate">
                          {row.employeeName}
                        </p>
                        <p className="text-[9.5px] text-slate-400 truncate">
                          {row.employeeCode} • {row.department}
                        </p>
                      </button>
                    ) : (
                      <span className="font-bold text-slate-800">{row.employeeName}</span>
                    )}
                  </td>

                  {days.map((dt) => {
                    const rec = recMap.get(`${row.employeeId}::${dt}`);
                    const hol = holidayMap.get(dt);
                    const isSun = getDayOfWeek(dt) === 0;
                    const isToday = dt === todayIso;
                    const meta = rec ? STATUS_META[rec.status] : hol ? STATUS_META.Holiday : null;
                    const code = rec ? meta?.short : hol ? 'H' : isSun ? 'WO' : '·';

                    return (
                      <td
                        key={dt}
                        className={`p-0.5 text-center border-r border-slate-100 ${isToday ? 'bg-indigo-50/60' : ''}`}
                      >
                        <button
                          type="button"
                          disabled={!canEdit}
                          onClick={() => canEdit && emp && onEditCell(emp, dt, rec)}
                          title={
                            rec
                              ? `${row.employeeName} • ${dt}: ${rec.status}${rec.checkIn ? ` (${rec.checkIn}–${rec.checkOut || '...'})` : ''}${rec.workHours ? ` • ${rec.workHours}h` : ''}`
                              : hol
                              ? `${dt}: ${hol.name}`
                              : canEdit
                              ? `${row.employeeName} • ${dt}: Click to mark`
                              : `${dt}: Not marked`
                          }
                          className={`w-6 h-6 rounded-md text-[9.5px] font-black transition inline-flex items-center justify-center ${
                            rec && meta
                              ? `${meta.cellBg} ${meta.cellText}`
                              : hol
                              ? 'bg-teal-50 text-teal-700 hover:bg-teal-100'
                              : isSun
                              ? 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                              : 'text-slate-300 hover:bg-indigo-50 hover:text-indigo-600'
                          } ${isToday ? 'ring-1 ring-indigo-400' : ''} disabled:cursor-default`}
                        >
                          {code}
                        </button>
                      </td>
                    );
                  })}

                  <td className="py-2 px-2 text-center font-extrabold text-emerald-700 bg-emerald-50/30 border-l border-slate-200">
                    {row.presentDays + row.wfhDays + row.onDutyDays}
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-amber-700 bg-amber-50/30">
                    {row.lateDays}
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-purple-700 bg-purple-50/30">
                    {row.paidLeaveDays + row.unpaidLeaveDays}
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-rose-700 bg-rose-50/30">
                    {row.absentDays}
                  </td>
                  <td className="py-2 px-2 text-center font-bold text-sky-700 bg-sky-50/30 whitespace-nowrap">
                    {row.approvedOvertimeHours}h
                  </td>
                  <td className="py-2 px-2 text-center font-extrabold text-indigo-700 bg-indigo-50/30">
                    {row.payableDays}
                  </td>
                  <td className="py-2 px-2.5 text-right font-black bg-slate-50 whitespace-nowrap">
                    <span className={row.attendancePercent >= 90 ? 'text-emerald-700' : row.attendancePercent >= 75 ? 'text-amber-700' : 'text-rose-700'}>
                      {row.attendancePercent}%
                    </span>
                  </td>
                </tr>
              );
            })}
            {filteredSummaries.length === 0 && (
              <tr>
                <td colSpan={days.length + 8} className="py-10 text-center text-slate-500">
                  No staff match the current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Color Legend Footer */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center gap-3 text-[10.5px] font-bold text-slate-600">
        {(['Present', 'Late', 'Half Day', 'WFH', 'On Duty', 'On Leave', 'Absent', 'Holiday', 'Week Off'] as const).map((st) => {
          const m = STATUS_META[st];
          return (
            <span key={st} className="inline-flex items-center gap-1.5">
              <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-black ${m.cellBg} ${m.cellText}`}>{m.short}</span>
              <span>{m.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
