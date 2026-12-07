import React, { useMemo, useState } from 'react';
import { Employee, Holiday, HolidayType, WorkShift } from '../../types';
import { SHIFT_COLORS, WEEKDAY_LABELS, toLocalDateIso } from '../../utils/attendanceCalc';
import {
  Calendar,
  CalendarCheck,
  Clock,
  Edit2,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X
} from 'lucide-react';

interface AttendanceShiftsHolidaysTabProps {
  shifts: WorkShift[];
  employees: Employee[];
  holidays: Holiday[];
  canManage?: boolean;
  onSaveShift: (data: Partial<WorkShift>, id?: string) => Promise<void>;
  onDeleteShift: (sh: WorkShift) => Promise<void>;
  onAssignEmployeeShift: (emp: Employee, shiftId: string, workMode?: Employee['workMode']) => Promise<void>;
  onSaveHoliday: (data: Partial<Holiday>, id?: string) => Promise<void>;
  onDeleteHoliday: (h: Holiday) => Promise<void>;
  onApplyHoliday: (h: Holiday) => Promise<void>;
}

const SHIFT_COLOR_KEYS: Array<WorkShift['color']> = ['indigo', 'emerald', 'amber', 'sky', 'violet', 'rose'];
const HOLIDAY_TYPES: HolidayType[] = ['National', 'Regional', 'Company', 'Optional'];

export default function AttendanceShiftsHolidaysTab({
  shifts,
  employees,
  holidays,
  canManage = true,
  onSaveShift,
  onDeleteShift,
  onAssignEmployeeShift,
  onSaveHoliday,
  onDeleteHoliday,
  onApplyHoliday
}: AttendanceShiftsHolidaysTabProps) {
  const activeEmployees = useMemo(() => employees.filter((e) => e.status === 'Active'), [employees]);

  // Shift Modal State
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState<WorkShift | null>(null);
  const [shiftForm, setShiftForm] = useState<Partial<WorkShift>>({
    name: '',
    code: '',
    startTime: '09:30',
    endTime: '18:30',
    graceMinutes: 15,
    halfDayHours: 4.5,
    fullDayHours: 8,
    breakMinutes: 60,
    overtimeAfterHours: 8.5,
    overtimeMultiplier: 1.5,
    weeklyOffDays: [0],
    color: 'indigo',
    isDefault: false,
    isActive: true
  });

  // Holiday Modal State
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [holidayForm, setHolidayForm] = useState<Partial<Holiday>>({
    name: '',
    date: toLocalDateIso(),
    type: 'National',
    description: '',
    isPaid: true
  });

  const openCreateShift = () => {
    setEditingShift(null);
    setShiftForm({
      name: '',
      code: '',
      startTime: '09:30',
      endTime: '18:30',
      graceMinutes: 15,
      halfDayHours: 4.5,
      fullDayHours: 8,
      breakMinutes: 60,
      overtimeAfterHours: 8.5,
      overtimeMultiplier: 1.5,
      weeklyOffDays: [0],
      color: 'indigo',
      isDefault: false,
      isActive: true
    });
    setShowShiftModal(true);
  };

  const openEditShift = (sh: WorkShift) => {
    setEditingShift(sh);
    setShiftForm({ ...sh });
    setShowShiftModal(true);
  };

  const handleShiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveShift(shiftForm, editingShift?._id);
    setShowShiftModal(false);
  };

  const toggleShiftWeekOff = (dayIdx: number) => {
    const cur = shiftForm.weeklyOffDays || [];
    const next = cur.includes(dayIdx) ? cur.filter((d) => d !== dayIdx) : [...cur, dayIdx].sort();
    setShiftForm({ ...shiftForm, weeklyOffDays: next });
  };

  const openCreateHoliday = () => {
    setEditingHoliday(null);
    setHolidayForm({ name: '', date: toLocalDateIso(), type: 'National', description: '', isPaid: true });
    setShowHolidayModal(true);
  };

  const openEditHoliday = (h: Holiday) => {
    setEditingHoliday(h);
    setHolidayForm({ ...h });
    setShowHolidayModal(true);
  };

  const handleHolidaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveHoliday(holidayForm, editingHoliday?._id);
    setShowHolidayModal(false);
  };

  return (
    <div className="space-y-4">
      {/* 1. WORK SHIFTS SECTION */}
      <div className="erp-card p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-600" /> Work Shifts &amp; Timing Rules ({shifts.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Define start/end hours, grace periods, overtime thresholds, and weekly offs per shift
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreateShift}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add Shift
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {shifts.map((sh) => {
            const assignedCount = activeEmployees.filter((e) => e.shiftId === sh._id).length;
            const badgeCls = SHIFT_COLORS[sh.color] || SHIFT_COLORS.indigo;
            return (
              <div key={sh._id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/40 hover:bg-white transition space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${badgeCls}`}>
                        {sh.code}
                      </span>
                      <h4 className="text-xs font-extrabold text-slate-900">{sh.name}</h4>
                      {sh.isDefault && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-600 text-white">
                          DEFAULT
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono font-extrabold text-indigo-700 mt-1">
                      {sh.startTime} → {sh.endTime}
                    </p>
                  </div>
                  {canManage && (
                    <div className="inline-flex items-center gap-0.5">
                      <button type="button" onClick={() => openEditShift(sh)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onDeleteShift(sh)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-[10.5px] bg-white p-2 rounded-lg border border-slate-100">
                  <div>
                    <span className="text-slate-400 block">Grace</span>
                    <strong className="text-slate-800">{sh.graceMinutes}m</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Full / Half</span>
                    <strong className="text-slate-800">{sh.fullDayHours}h / {sh.halfDayHours}h</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">OT Rule</span>
                    <strong className="text-violet-700">&gt;{sh.overtimeAfterHours}h ({sh.overtimeMultiplier}x)</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10.5px] text-slate-500 pt-0.5">
                  <span>
                    Week Off:{' '}
                    <strong className="text-slate-700">
                      {(sh.weeklyOffDays || [0]).map((d) => WEEKDAY_LABELS[d]).join(', ') || 'None'}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-indigo-700">
                    <Users className="w-3 h-3" /> {assignedCount} staff
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. STAFF SHIFT ROSTER ASSIGNMENT */}
      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h3 className="text-sm font-extrabold text-slate-900">Staff Shift &amp; Work Mode Roster</h3>
          <p className="text-[11px] text-slate-500">Quickly assign shifts and default work modes for each active employee</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Employee</th>
                <th className="py-2.5 px-3 font-bold">Department &amp; Role</th>
                <th className="py-2.5 px-3 font-bold">Assigned Shift</th>
                <th className="py-2.5 px-4 font-bold">Default Work Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeEmployees.map((emp) => (
                <tr key={emp._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-bold text-slate-900">
                    {emp.name}{' '}
                    <span className="text-[10px] font-mono text-slate-400">{emp.employeeCode || ''}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {emp.department || 'General'} • {emp.designation}
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      name="emp-shift-id"
                      disabled={!canManage}
                      value={emp.shiftId || shifts[0]?._id || ''}
                      onChange={(e) => onAssignEmployeeShift(emp, e.target.value, emp.workMode)}
                      className="select-compact w-full max-w-[230px] disabled:opacity-75"
                    >
                      {shifts.map((sh) => (
                        <option key={sh._id} value={sh._id}>
                          {sh.name} ({sh.startTime}–{sh.endTime})
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      name="emp-work-mode"
                      disabled={!canManage}
                      value={emp.workMode || 'On-Site'}
                      onChange={(e) =>
                        onAssignEmployeeShift(
                          emp,
                          emp.shiftId || shifts[0]?._id || '',
                          e.target.value as Employee['workMode']
                        )
                      }
                      className="select-compact disabled:opacity-75"
                    >
                      <option value="On-Site">On-Site</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="Remote">Remote</option>
                      <option value="Field">Field</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. COMPANY HOLIDAY CALENDAR */}
      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-teal-600" /> Company Holiday Calendar ({holidays.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Holidays are automatically excluded from leave counts and can be applied to the attendance register in 1 click
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreateHoliday}
              className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add Holiday
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold">Holiday Name</th>
                <th className="py-2.5 px-3 font-bold">Category</th>
                <th className="py-2.5 px-3 font-bold">Paid Status</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {holidays.map((h) => (
                <tr key={h._id} className="hover:bg-slate-50/80">
                  <td className="py-2.5 px-4 font-mono font-bold text-teal-700">{h.date}</td>
                  <td className="py-2.5 px-3">
                    <p className="font-bold text-slate-900">{h.name}</p>
                    {h.description && <p className="text-[10.5px] text-slate-400">{h.description}</p>}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                      {h.type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${h.isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {h.isPaid ? 'Paid Holiday' : 'Optional / Unpaid'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {canManage ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onApplyHoliday(h)}
                          title="Mark all active staff as Holiday on this date"
                          className="px-2.5 py-1 bg-teal-50 hover:bg-teal-600 text-teal-700 hover:text-white border border-teal-200 rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition"
                        >
                          <CalendarCheck className="w-3 h-3" /> Apply to Register
                        </button>
                        <button type="button" onClick={() => openEditHoliday(h)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => onDeleteHoliday(h)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10.5px] font-semibold text-slate-400">Company Calendar</span>
                    )}
                  </td>
                </tr>
              ))}
              {holidays.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No holidays configured yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Shift Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">{editingShift ? 'Edit Work Shift' : 'Create Work Shift'}</h3>
              <button type="button" onClick={() => setShowShiftModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleShiftSubmit} className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="attendance-shifts-holidays-tab-shift-name" className="block text-[11px] font-bold text-slate-600 mb-1">Shift Name *</label>
                  <input id="attendance-shifts-holidays-tab-shift-name" name="shift-name" type="text" required value={shiftForm.name || ''} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} placeholder="e.g. Night Security Shift" className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-code" className="block text-[11px] font-bold text-slate-600 mb-1">Code *</label>
                  <input id="attendance-shifts-holidays-tab-code" name="code" type="text" required maxLength={6} value={shiftForm.code || ''} onChange={(e) => setShiftForm({ ...shiftForm, code: e.target.value.toUpperCase() })} placeholder="NGT" className="input-light uppercase font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-start-time" className="block text-[11px] font-bold text-slate-600 mb-1">Start Time *</label>
                  <input id="attendance-shifts-holidays-tab-start-time" name="start-time" type="time" required value={shiftForm.startTime || '09:30'} onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-end-time" className="block text-[11px] font-bold text-slate-600 mb-1">End Time *</label>
                  <input id="attendance-shifts-holidays-tab-end-time" name="end-time" type="time" required value={shiftForm.endTime || '18:30'} onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-grace-mins" className="block text-[11px] font-bold text-slate-600 mb-1">Grace (mins)</label>
                  <input id="attendance-shifts-holidays-tab-grace-mins" name="grace-mins" type="number" min={0} max={120} value={shiftForm.graceMinutes ?? 15} onChange={(e) => setShiftForm({ ...shiftForm, graceMinutes: Number(e.target.value) })} placeholder="15" className="input-light" />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-full-hrs" className="block text-[11px] font-bold text-slate-600 mb-1">Full Hrs</label>
                  <input id="attendance-shifts-holidays-tab-full-hrs" name="full-hrs" type="number" step="0.5" min={1} value={shiftForm.fullDayHours ?? 8} onChange={(e) => setShiftForm({ ...shiftForm, fullDayHours: Number(e.target.value) })} placeholder="8" className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-half-hrs" className="block text-[11px] font-bold text-slate-600 mb-1">Half Hrs</label>
                  <input id="attendance-shifts-holidays-tab-half-hrs" name="half-hrs" type="number" step="0.5" min={1} value={shiftForm.halfDayHours ?? 4.5} onChange={(e) => setShiftForm({ ...shiftForm, halfDayHours: Number(e.target.value) })} placeholder="4.5" className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-break-m" className="block text-[11px] font-bold text-slate-600 mb-1">Break (m)</label>
                  <input id="attendance-shifts-holidays-tab-break-m" name="break-m" type="number" min={0} value={shiftForm.breakMinutes ?? 60} onChange={(e) => setShiftForm({ ...shiftForm, breakMinutes: Number(e.target.value) })} placeholder="60" className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-ot-after" className="block text-[11px] font-bold text-slate-600 mb-1">OT After</label>
                  <input id="attendance-shifts-holidays-tab-ot-after" name="ot-after" type="number" step="0.5" min={1} value={shiftForm.overtimeAfterHours ?? 8.5} onChange={(e) => setShiftForm({ ...shiftForm, overtimeAfterHours: Number(e.target.value) })} placeholder="8.5" className="input-light" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-ot-pay-multiplier" className="block text-[11px] font-bold text-slate-600 mb-1">OT Pay Multiplier</label>
                  <select id="attendance-shifts-holidays-tab-ot-pay-multiplier" name="ot-pay-multiplier" value={shiftForm.overtimeMultiplier ?? 1.5} onChange={(e) => setShiftForm({ ...shiftForm, overtimeMultiplier: Number(e.target.value) })} className="input-light">
                    <option value={1}>1.0x (Standard)</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x (Standard OT)</option>
                    <option value={1.75}>1.75x</option>
                    <option value={2}>2.0x (Double Time)</option>
                  </select>
                </div>
                <div>
                  <span className="block text-[11px] font-bold text-slate-600 mb-1">Badge Color</span>
                  <div className="flex items-center gap-1.5 pt-1">
                    {SHIFT_COLOR_KEYS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setShiftForm({ ...shiftForm, color: c })}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border capitalize ${SHIFT_COLORS[c]} ${
                          shiftForm.color === c ? 'ring-2 ring-indigo-500' : ''
                        }`}
                      >
                        {c.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-bold text-slate-600 mb-1.5">Weekly Off Days</span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAY_LABELS.map((lbl, idx) => {
                    const selected = (shiftForm.weeklyOffDays || []).includes(idx);
                    return (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => toggleShiftWeekOff(idx)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                          selected ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  id="attendance-shifts-holidays-tab-is-default"
                  name="is-default"
                  type="checkbox"
                  checked={Boolean(shiftForm.isDefault)}
                  onChange={(e) => setShiftForm({ ...shiftForm, isDefault: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Set as Default Company Shift
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowShiftModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold">
                  {editingShift ? 'Update Shift' : 'Create Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Holiday Modal */}
      {showHolidayModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-teal-600" /> {editingHoliday ? 'Edit Holiday' : 'Add Company Holiday'}
              </h3>
              <button type="button" onClick={() => setShowHolidayModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleHolidaySubmit} className="p-5 space-y-3.5">
              <div>
                <label htmlFor="attendance-shifts-holidays-tab-holiday-name" className="block text-[11px] font-bold text-slate-600 mb-1">Holiday Name *</label>
                <input id="attendance-shifts-holidays-tab-holiday-name" name="holiday-name" type="text" required value={holidayForm.name || ''} onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })} placeholder="e.g. Diwali, Independence Day" className="input-light" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-date" className="block text-[11px] font-bold text-slate-600 mb-1">Date *</label>
                  <input id="attendance-shifts-holidays-tab-date" name="date" type="date" required value={holidayForm.date || ''} onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })} className="input-light" />
                </div>
                <div>
                  <label htmlFor="attendance-shifts-holidays-tab-category" className="block text-[11px] font-bold text-slate-600 mb-1">Category</label>
                  <select id="attendance-shifts-holidays-tab-category" name="category" value={holidayForm.type || 'National'} onChange={(e) => setHolidayForm({ ...holidayForm, type: e.target.value as HolidayType })} className="input-light">
                    {HOLIDAY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="attendance-shifts-holidays-tab-description" className="block text-[11px] font-bold text-slate-600 mb-1">Description</label>
                <input id="attendance-shifts-holidays-tab-description" name="description" type="text" value={holidayForm.description || ''} onChange={(e) => setHolidayForm({ ...holidayForm, description: e.target.value })} placeholder="e.g. National public holiday — office closed" className="input-light" />
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input id="attendance-shifts-holidays-tab-is-paid-false" name="is-paid-false" type="checkbox" checked={holidayForm.isPaid !== false} onChange={(e) => setHolidayForm({ ...holidayForm, isPaid: e.target.checked })} className="rounded border-slate-300 text-teal-600" />
                Paid Company Holiday
              </label>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowHolidayModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold">
                  {editingHoliday ? 'Update' : 'Save Holiday'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
