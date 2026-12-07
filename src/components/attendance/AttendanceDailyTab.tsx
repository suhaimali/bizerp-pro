import React, { useEffect, useMemo, useState } from 'react';
import {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceWorkMode,
  Employee,
  Holiday,
  WorkShift
} from '../../types';
import {
  SHIFT_COLORS,
  STATUS_META,
  formatHours,
  formatMinutesAsDuration,
  getDayOfWeek,
  shiftDateIso,
  toCurrentTimeHHMM,
  toLocalDateIso
} from '../../utils/attendanceCalc';
import TablePagination, { usePagination } from '../TablePagination';
import {
  Calendar,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Copy,
  Download,
  Edit2,
  FileDown,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck
} from 'lucide-react';

interface AttendanceDailyTabProps {
  selectedDate: string;
  onChangeDate: (d: string) => void;
  employees: Employee[];
  records: AttendanceRecord[];
  shifts: WorkShift[];
  holidays: Holiday[];
  canPunch?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canApprove?: boolean;
  isSelfServiceOnly?: boolean;
  selfEmployeeId?: string;
  onQuickMark: (emp: Employee, status: AttendanceStatus) => Promise<void>;
  onBulkMark: (empIds: string[], status: AttendanceStatus) => Promise<void>;
  onCopyYesterday: () => Promise<void>;
  onPunch: (payload: {
    employeeId: string;
    action: 'check_in' | 'break_start' | 'break_end' | 'check_out';
    workMode?: AttendanceWorkMode;
    location?: string;
    geoCoords?: { lat: number; lng: number; accuracy?: number };
  }) => Promise<void>;
  onEditRecord: (emp: Employee, date: string, rec?: AttendanceRecord) => void;
  onDeleteRecord: (rec: AttendanceRecord) => Promise<void>;
  onToggleOtApprove: (rec: AttendanceRecord) => Promise<void>;
  onOpenImport: () => void;
  onOpenProfile: (emp: Employee) => void;
  onExportDailyCsv: () => void;
  onExportDailyPdf: () => void;
}

const QUICK_PILLS: Array<{ status: AttendanceStatus; short: string; title: string; activeCls: string }> = [
  { status: 'Present', short: 'P', title: 'Present', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
  { status: 'Late', short: 'L', title: 'Late', activeCls: 'bg-amber-500 text-white border-amber-500' },
  { status: 'Half Day', short: 'HD', title: 'Half Day', activeCls: 'bg-sky-600 text-white border-sky-600' },
  { status: 'WFH', short: 'W', title: 'Work From Home', activeCls: 'bg-indigo-600 text-white border-indigo-600' },
  { status: 'On Duty', short: 'OD', title: 'On Duty / Field', activeCls: 'bg-violet-600 text-white border-violet-600' },
  { status: 'Absent', short: 'A', title: 'Absent', activeCls: 'bg-rose-600 text-white border-rose-600' }
];

export default function AttendanceDailyTab({
  selectedDate,
  onChangeDate,
  employees,
  records,
  shifts,
  holidays,
  canPunch = true,
  canEdit = true,
  canDelete = true,
  canApprove = true,
  isSelfServiceOnly = false,
  selfEmployeeId,
  onQuickMark,
  onBulkMark,
  onCopyYesterday,
  onPunch,
  onEditRecord,
  onDeleteRecord,
  onToggleOtApprove,
  onOpenImport,
  onOpenProfile,
  onExportDailyCsv,
  onExportDailyPdf
}: AttendanceDailyTabProps) {
  const activeEmployees = useMemo(() => employees.filter((e) => e.status === 'Active'), [employees]);

  // Live clock for Kiosk
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const [kioskEmpId, setKioskEmpId] = useState<string>('');
  const [kioskMode, setKioskMode] = useState<AttendanceWorkMode>('On-Site');
  const [kioskLocation, setKioskLocation] = useState<string>('Head Office — MG Road');
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number; accuracy?: number } | undefined>(undefined);
  const [capturingGeo, setCapturingGeo] = useState(false);
  const [punchBusy, setPunchBusy] = useState(false);

  useEffect(() => {
    if (isSelfServiceOnly && selfEmployeeId) {
      setKioskEmpId(selfEmployeeId);
    } else if (selfEmployeeId && !kioskEmpId) {
      setKioskEmpId(selfEmployeeId);
    } else if (!kioskEmpId && activeEmployees.length > 0) {
      setKioskEmpId(activeEmployees[0]._id);
    }
  }, [activeEmployees, kioskEmpId, selfEmployeeId, isSelfServiceOnly]);

  // Filters & Multi-select
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const todayIso = toLocalDateIso();
  const isToday = selectedDate === todayIso;
  const holidayOnDate = useMemo(() => holidays.find((h) => h.date === selectedDate), [holidays, selectedDate]);
  const isSunday = getDayOfWeek(selectedDate) === 0;

  const dayRecordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    records.filter((r) => r.date === selectedDate).forEach((r) => map.set(r.employeeId, r));
    return map;
  }, [records, selectedDate]);

  const todayRecordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    records.filter((r) => r.date === todayIso).forEach((r) => map.set(r.employeeId, r));
    return map;
  }, [records, todayIso]);

  const kioskRec = kioskEmpId ? todayRecordMap.get(kioskEmpId) : undefined;
  const hasActiveBreak = Boolean(kioskRec?.breaks?.some((b) => !b.end));

  const departments = useMemo(
    () => Array.from(new Set(activeEmployees.map((e) => e.department || 'General'))).sort(),
    [activeEmployees]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeEmployees.filter((emp) => {
      const rec = dayRecordMap.get(emp._id);
      if (deptFilter !== 'ALL' && (emp.department || 'General') !== deptFilter) return false;
      if (statusFilter === 'UNMARKED' && rec) return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'UNMARKED' && rec?.status !== statusFilter) return false;
      if (q) {
        const hay = `${emp.name} ${emp.employeeCode || ''} ${emp.designation} ${emp.department || ''} ${rec?.location || ''} ${rec?.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeEmployees, dayRecordMap, search, deptFilter, statusFilter]);

  const unmarkedIds = useMemo(
    () => activeEmployees.filter((e) => !dayRecordMap.has(e._id)).map((e) => e._id),
    [activeEmployees, dayRecordMap]
  );

  const dailyPage = usePagination(filteredRows, 10);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredRows.length && filteredRows.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRows.map((e) => e._id)));
    }
  };

  const captureGps = () => {
    if (!navigator.geolocation) return;
    setCapturingGeo(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 100000) / 100000;
        const lng = Math.round(pos.coords.longitude * 100000) / 100000;
        setGeoCoords({ lat, lng, accuracy: Math.round(pos.coords.accuracy) });
        setKioskLocation(`GPS Verified (${lat}, ${lng})`);
        setCapturingGeo(false);
      },
      () => {
        setCapturingGeo(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleKioskAction = async (action: 'check_in' | 'break_start' | 'break_end' | 'check_out') => {
    if (!kioskEmpId) return;
    setPunchBusy(true);
    try {
      await onPunch({
        employeeId: kioskEmpId,
        action,
        workMode: kioskMode,
        location: kioskLocation,
        geoCoords
      });
    } finally {
      setPunchBusy(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* 1. LIVE PUNCH-IN / CLOCK-OUT KIOSK */}
      <div className="erp-card p-4 bg-gradient-to-r from-indigo-50/70 via-white to-emerald-50/40 border-indigo-200/70">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Live Digital Clock */}
          <div className="flex items-center gap-3.5 shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 font-mono">
                  {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 animate-pulse">
                  LIVE KIOSK
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-500">
                {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>

          {/* Kiosk Controls */}
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
            <div>
              <label htmlFor="attendance-daily-tab-kiosk-emp-id" className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                {isSelfServiceOnly ? 'My Employee Profile' : 'Staff Member'}
              </label>
              <select
                id="attendance-daily-tab-kiosk-emp-id"
                name="kiosk-emp-id"
                value={kioskEmpId}
                disabled={isSelfServiceOnly}
                onChange={(e) => setKioskEmpId(e.target.value)}
                className="input-light bg-white disabled:bg-slate-50 disabled:text-slate-700"
              >
                {activeEmployees.map((emp) => {
                  const r = todayRecordMap.get(emp._id);
                  const tag = r?.checkOut ? ' [Out]' : r?.checkIn ? ` [In ${r.checkIn}]` : '';
                  return (
                    <option key={emp._id} value={emp._id}>
                      {emp.name} ({emp.employeeCode || 'EMP'}){tag}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label htmlFor="attendance-daily-tab-work-mode" className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Work Mode</label>
              <select
                id="attendance-daily-tab-work-mode"
                name="work-mode"
                value={kioskMode}
                onChange={(e) => {
                  const m = e.target.value as AttendanceWorkMode;
                  setKioskMode(m);
                  if (m === 'Remote') setKioskLocation('Remote / Work From Home');
                  else if (m === 'Field') setKioskLocation('Client / Field Site');
                  else setKioskLocation('Head Office — MG Road');
                }}
                className="input-light bg-white"
              >
                <option value="On-Site">On-Site (Office)</option>
                <option value="Remote">Remote (WFH)</option>
                <option value="Field">Field / On Duty</option>
              </select>
            </div>

            <div>
              <label htmlFor="attendance-daily-tab-location-geofence" className="block text-[10px] font-bold text-slate-500 uppercase mb-1 flex items-center justify-between">
                <span>Location / Geofence</span>
                <button
                  type="button"
                  onClick={captureGps}
                  disabled={capturingGeo}
                  className="text-indigo-600 hover:underline flex items-center gap-0.5 normal-case font-bold"
                >
                  <Navigation className="w-2.5 h-2.5" /> {capturingGeo ? 'Locating...' : 'Capture GPS'}
                </button>
              </label>
              <input
                id="attendance-daily-tab-location-geofence"
                name="location-geofence"
                type="text"
                value={kioskLocation}
                onChange={(e) => setKioskLocation(e.target.value)}
                className="input-light bg-white"
                placeholder="Location or GPS tag..."
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {!canPunch ? (
                <div className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-[11px] font-bold text-center">
                  View-Only Attendance Access
                </div>
              ) : !kioskRec?.checkIn ? (
                <button
                  type="button"
                  disabled={punchBusy || !kioskEmpId}
                  onClick={() => handleKioskAction('check_in')}
                  className="flex-1 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <LogIn className="w-3.5 h-3.5" /> Clock In ({toCurrentTimeHHMM(now)})
                </button>
              ) : !kioskRec?.checkOut ? (
                <>
                  <button
                    type="button"
                    disabled={punchBusy}
                    onClick={() => handleKioskAction(hasActiveBreak ? 'break_end' : 'break_start')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 ${
                      hasActiveBreak
                        ? 'bg-amber-500 text-white border-amber-500'
                        : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                    }`}
                  >
                    <Coffee className="w-3.5 h-3.5" /> {hasActiveBreak ? 'End Break' : 'Break'}
                  </button>
                  <button
                    type="button"
                    disabled={punchBusy}
                    onClick={() => handleKioskAction('check_out')}
                    className="flex-1 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Clock Out
                  </button>
                </>
              ) : (
                <div className="w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold text-center">
                  Shift Done: {kioskRec.checkIn}–{kioskRec.checkOut} ({formatHours(kioskRec.workHours)})
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Holiday / Week-Off Notice Banner */}
      {(holidayOnDate || isSunday) && (
        <div className="px-4 py-2.5 rounded-xl bg-teal-50 border border-teal-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-teal-800 font-bold">
            <Sparkles className="w-4 h-4 text-teal-600 shrink-0" />
            {holidayOnDate
              ? `Company Holiday: ${holidayOnDate.name} (${holidayOnDate.type})`
              : 'Weekly Off Day (Sunday)'}
          </div>
          {canEdit && unmarkedIds.length > 0 && (
            <button
              type="button"
              onClick={() => onBulkMark(unmarkedIds, holidayOnDate ? 'Holiday' : 'Week Off')}
              className="px-3 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[11px] font-bold"
            >
              Mark {unmarkedIds.length} Unmarked as {holidayOnDate ? 'Holiday' : 'Week Off'}
            </button>
          )}
        </div>
      )}

      {/* 2. DAILY REGISTER CARD */}
      <div className="erp-card overflow-hidden">
        {/* Toolbar */}
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col gap-2.5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
            {/* Date Picker + Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => onChangeDate(shiftDateIso(selectedDate, -1))}
                  className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition"
                  title="Previous Day"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <div className="relative flex items-center px-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600 mr-1.5 pointer-events-none" />
                  <input
                    id="attendance-daily-tab-selected-date"
                    name="selected-date"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                    className="bg-transparent text-xs font-extrabold text-slate-800 focus:outline-none cursor-pointer"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onChangeDate(shiftDateIso(selectedDate, 1))}
                  className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition"
                  title="Next Day"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {!isToday && (
                <button
                  type="button"
                  onClick={() => onChangeDate(todayIso)}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold"
                >
                  Today
                </button>
              )}

              <div className="relative w-full sm:w-48">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="attendance-daily-tab-search"
                  name="search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search staff, code..."
                  className="input-light pl-9"
                />
              </div>

              <select id="attendance-daily-tab-dept-filter" name="dept-filter" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="select-compact">
                <option value="ALL">All Departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select id="attendance-daily-tab-status-filter" name="status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select-compact">
                <option value="ALL">All Status</option>
                <option value="UNMARKED">Not Marked</option>
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Half Day">Half Day</option>
                <option value="WFH">WFH</option>
                <option value="On Duty">On Duty</option>
                <option value="On Leave">On Leave</option>
                <option value="Absent">Absent</option>
                <option value="Holiday">Holiday</option>
                <option value="Week Off">Week Off</option>
              </select>

              {(search || deptFilter !== 'ALL' || statusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); setDeptFilter('ALL'); setStatusFilter('ALL'); }}
                  className="px-2 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              )}
            </div>

            {/* Right Quick Actions */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {canEdit && unmarkedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onBulkMark(unmarkedIds, 'Present')}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark {unmarkedIds.length} Present
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={onCopyYesterday}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1"
                  title="Copy previous day's attendance to selected date"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Prev
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold flex items-center gap-1"
                >
                  <Upload className="w-3.5 h-3.5" /> Bulk CSV
                </button>
              )}
              <button
                type="button"
                onClick={onExportDailyCsv}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={onExportDailyPdf}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1"
              >
                <FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF
              </button>
            </div>
          </div>

          {/* Multi-Select Bulk Action Bar */}
          {canEdit && selectedIds.size > 0 && (
            <div className="px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-indigo-900">
                {selectedIds.size} staff selected — Bulk mark as:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['Present', 'WFH', 'Half Day', 'On Leave', 'Absent', 'Holiday', 'Week Off'] as AttendanceStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={async () => {
                      await onBulkMark(Array.from(selectedIds), st);
                      setSelectedIds(new Set());
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-600 hover:text-white text-slate-700 border border-indigo-200 text-[11px] font-bold transition"
                  >
                    {st}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="px-2 py-1 text-[11px] font-bold text-slate-500 hover:text-slate-800"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Register Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                {canEdit && (
                  <th className="py-2.5 px-3 w-8">
                    <input
                      id="attendance-daily-tab-filtered-rows-length"
                      name="filtered-rows-length"
                      type="checkbox"
                      checked={filteredRows.length > 0 && selectedIds.size === filteredRows.length}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </th>
                )}
                <th className="py-2.5 px-3 font-bold">Employee</th>
                <th className="py-2.5 px-2.5 font-bold">Shift</th>
                {canEdit && <th className="py-2.5 px-2.5 font-bold">Quick Roll-Call</th>}
                <th className="py-2.5 px-2.5 font-bold">Status</th>
                <th className="py-2.5 px-2.5 font-bold">Punch In / Out</th>
                <th className="py-2.5 px-2.5 font-bold">Hours / OT</th>
                <th className="py-2.5 px-2.5 font-bold">Mode &amp; Location</th>
                <th className="py-2.5 px-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dailyPage.paginatedItems.map((emp) => {
                const rec = dayRecordMap.get(emp._id);
                const empShift = shifts.find((s) => s._id === (rec?.shiftId || emp.shiftId)) || shifts[0];
                const meta = rec ? STATUS_META[rec.status] : null;
                return (
                  <tr key={emp._id} className="hover:bg-slate-50/80 transition">
                    {canEdit && (
                      <td className="py-2.5 px-3">
                        <input
                          name="emp-id"
                          type="checkbox"
                          checked={selectedIds.has(emp._id)}
                          onChange={() => toggleSelect(emp._id)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>
                    )}
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(emp)}
                        className="text-left group"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 group-hover:text-indigo-600 transition">
                            {emp.name}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-slate-400">
                            {emp.employeeCode || ''}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-500">
                          {emp.department || 'General'} • {emp.designation}
                        </p>
                      </button>
                    </td>
                    <td className="py-2.5 px-2.5">
                      {empShift ? (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                            SHIFT_COLORS[empShift.color] || SHIFT_COLORS.indigo
                          }`}
                        >
                          {empShift.code} {empShift.startTime}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    {canEdit && (
                      <td className="py-2.5 px-2.5">
                        <div className="inline-flex items-center gap-1">
                          {QUICK_PILLS.map((p) => {
                            const isCurrent = rec?.status === p.status;
                            return (
                              <button
                                key={p.status}
                                type="button"
                                title={`Mark ${p.title}`}
                                onClick={() => onQuickMark(emp, p.status)}
                                className={`w-6 h-6 rounded-md text-[10px] font-extrabold border transition ${
                                  isCurrent
                                    ? p.activeCls + ' shadow-xs'
                                    : 'bg-white text-slate-500 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
                                }`}
                              >
                                {p.short}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    )}
                    <td className="py-2.5 px-2.5">
                      {meta ? (
                        <div className="flex flex-col items-start gap-0.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.pill}`}>
                            {rec!.status}
                          </span>
                          {rec!.regularized && (
                            <span className="text-[9.5px] font-bold text-indigo-600">Regularized</span>
                          )}
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                          Not Marked
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 font-mono text-[11px]">
                      {rec?.checkIn ? (
                        <div>
                          <span className="font-bold text-slate-800">{rec.checkIn}</span>
                          <span className="text-slate-400 mx-1">→</span>
                          <span className={rec.checkOut ? 'font-bold text-slate-800' : 'text-emerald-600 font-bold'}>
                            {rec.checkOut || 'Active'}
                          </span>
                          {rec.lateMinutes > 0 && (
                            <span className="block text-[10px] font-sans font-bold text-amber-600">
                              Late by {formatMinutesAsDuration(rec.lateMinutes)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5">
                      {rec?.workHours ? (
                        <div>
                          <span className="font-extrabold text-slate-900">{formatHours(rec.workHours)}</span>
                          {rec.totalBreakMinutes > 0 && (
                            <span className="block text-[10px] text-slate-400">Break {rec.totalBreakMinutes}m</span>
                          )}
                          {rec.overtimeHours > 0 && (
                            <button
                              type="button"
                              disabled={!canApprove}
                              onClick={() => canApprove && onToggleOtApprove(rec)}
                              title={canApprove ? 'Click to toggle Overtime approval' : 'Overtime approval status'}
                              className={`mt-0.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-bold border ${
                                rec.overtimeApproved
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-violet-50 text-violet-700 border-violet-200'
                              } disabled:cursor-default`}
                            >
                              +{rec.overtimeHours}h OT {rec.overtimeApproved ? '✓' : '?'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 max-w-[180px]">
                      {rec ? (
                        <div>
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-700">
                            <MapPin className="w-3 h-3 text-indigo-500 shrink-0" />
                            <span className="truncate">{rec.location || rec.workMode}</span>
                          </span>
                          <span className="block text-[10px] text-slate-400 truncate">
                            {rec.checkInMethod}{rec.geoCoords ? ' • GPS' : ''}{rec.notes ? ` • ${rec.notes}` : ''}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10.5px] text-slate-400">{emp.workMode || 'On-Site'}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onOpenProfile(emp)}
                          title="360° Attendance Profile"
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onEditRecord(emp, selectedDate, rec)}
                            title="Detailed Edit"
                            className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && rec && (
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec)}
                            title="Delete Entry"
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    No active employees match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={dailyPage.page}
          totalPages={dailyPage.totalPages}
          pageSize={dailyPage.pageSize}
          totalItems={dailyPage.totalItems}
          onPageChange={dailyPage.setPage}
          onPageSizeChange={dailyPage.setPageSize}
        />
      </div>
    </div>
  );
}
