import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import {
  AttendancePolicy,
  AttendanceRecord,
  AttendanceRegularization,
  AttendanceStatus,
  AttendanceWorkMode,
  Employee,
  Holiday,
  LeaveRequest,
  LeaveStatus,
  Salary,
  Settings,
  WorkShift
} from '../types';
import {
  DEFAULT_ATTENDANCE_POLICY,
  computeMonthlySummary,
  formatHours,
  shiftDateIso,
  toLocalDateIso
} from '../utils/attendanceCalc';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf } from '../utils/exportPdf';
import { formatINR } from '../utils/format';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { getModuleAccess, getRoleBadgeClass, getStoredUser } from '../utils/rbac';
import AttendanceDailyTab from './attendance/AttendanceDailyTab';
import AttendanceMusterTab from './attendance/AttendanceMusterTab';
import AttendanceLeavesTab from './attendance/AttendanceLeavesTab';
import AttendanceApprovalsTab from './attendance/AttendanceApprovalsTab';
import AttendanceShiftsHolidaysTab from './attendance/AttendanceShiftsHolidaysTab';
import AttendanceAnalyticsTab from './attendance/AttendanceAnalyticsTab';
import {
  AttendancePayrollSyncTab,
  AttendancePolicyTab
} from './attendance/AttendancePayrollPolicyTab';
import {
  AttendanceEditModal,
  BulkImportModal,
  EmployeeAttendanceProfileModal
} from './attendance/AttendanceModals';
import {
  AlertCircle,
  BarChart3,
  CalendarCheck2,
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  Clock,
  Grid3X3,
  Sliders,
  UserCheck,
  Wallet,
  Zap
} from 'lucide-react';

type AttendanceTab =
  | 'daily'
  | 'muster'
  | 'leaves'
  | 'approvals'
  | 'shifts'
  | 'analytics'
  | 'payroll'
  | 'policy';

interface AttendanceProps {
  onNavigate?: (module: string) => void;
}

export default function Attendance({ onNavigate }: AttendanceProps) {
  const { notify, confirmAction } = useUI();
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AttendanceTab>('daily');

  const todayIso = toLocalDateIso();
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [selectedMonth, setSelectedMonth] = useState<string>(todayIso.slice(0, 7));

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<WorkShift[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [regularizations, setRegularizations] = useState<AttendanceRegularization[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [policy, setPolicy] = useState<AttendancePolicy>(DEFAULT_ATTENDANCE_POLICY);
  const [settings, setSettings] = useState<Settings | null>(null);

  // Modals
  const [editTarget, setEditTarget] = useState<{
    employee: Employee;
    date: string;
    existing?: AttendanceRecord | null;
  } | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [profileEmp, setProfileEmp] = useState<Employee | null>(null);

  const loadAll = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [emps, shf, att, lvs, regs, hols, sals, pol, st] = await Promise.all([
        api.getEmployees(),
        api.getShifts(),
        api.getAttendance(),
        api.getLeaves(),
        api.getRegularizations(),
        api.getHolidays(),
        api.getSalaries().catch(() => []),
        api.getAttendancePolicy().catch(() => DEFAULT_ATTENDANCE_POLICY),
        api.getSettings().catch(() => null)
      ]);
      setEmployees(emps);
      setShifts(shf);
      setRecords(att);
      setLeaves(lvs);
      setRegularizations(regs);
      setHolidays(hols);
      setSalaries(sals);
      setPolicy(pol || DEFAULT_ATTENDANCE_POLICY);
      if (st) setSettings(st);
    } catch (err: any) {
      notify(err.message || 'Failed to load attendance data', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  const handleDateChange = (dt: string) => {
    setSelectedDate(dt);
    const ym = dt.slice(0, 7);
    if (ym && ym !== selectedMonth) setSelectedMonth(ym);
  };

  const activeEmployees = useMemo(() => employees.filter((e) => e.status === 'Active'), [employees]);

  const summaryRows = useMemo(
    () =>
      computeMonthlySummary({
        month: selectedMonth,
        employees: activeEmployees,
        records,
        leaves,
        holidays,
        shifts,
        salaries,
        policy
      }),
    [selectedMonth, activeEmployees, records, leaves, holidays, shifts, salaries, policy]
  );

  // Live KPIs for selectedDate + month
  const dayStats = useMemo(() => {
    const dayRecs = records.filter((r) => r.date === selectedDate);
    const present = dayRecs.filter((r) => r.status === 'Present').length;
    const late = dayRecs.filter((r) => r.status === 'Late').length;
    const wfh = dayRecs.filter((r) => r.status === 'WFH').length;
    const onDuty = dayRecs.filter((r) => r.status === 'On Duty').length;
    const halfDay = dayRecs.filter((r) => r.status === 'Half Day').length;
    const onLeave = dayRecs.filter((r) => r.status === 'On Leave').length;
    const absent = dayRecs.filter((r) => r.status === 'Absent').length;
    const totalActive = activeEmployees.length;
    const inCount = present + late + wfh + onDuty + halfDay * 0.5;
    const rate = totalActive > 0 ? Math.round((inCount / totalActive) * 1000) / 10 : 0;
    const unmarked = Math.max(0, totalActive - dayRecs.length);
    const lateMins = dayRecs.reduce((s, r) => s + Number(r.lateMinutes || 0), 0);
    return {
      totalActive,
      present,
      late,
      wfh,
      onDuty,
      halfDay,
      onLeave,
      absent,
      unmarked,
      inCount,
      rate,
      lateMins
    };
  }, [records, selectedDate, activeEmployees]);

  const pendingLeavesCount = useMemo(() => leaves.filter((l) => l.status === 'Pending').length, [leaves]);
  const pendingRegsCount = useMemo(() => regularizations.filter((r) => r.status === 'Pending').length, [regularizations]);
  const pendingOtCount = useMemo(
    () => records.filter((r) => r.date.startsWith(selectedMonth) && r.overtimeHours > 0 && !r.overtimeApproved).length,
    [records, selectedMonth]
  );
  const monthOtTotals = useMemo(
    () => ({
      hours: Math.round(summaryRows.reduce((s, r) => s + r.approvedOvertimeHours, 0) * 10) / 10,
      pay: summaryRows.reduce((s, r) => s + r.overtimePay, 0)
    }),
    [summaryRows]
  );

  // Handlers
  const handleQuickMark = async (emp: Employee, status: AttendanceStatus) => {
    try {
      const shift = shifts.find((s) => s._id === emp.shiftId) || shifts.find((s) => s.isDefault) || shifts[0];
      const nonWorking = ['Absent', 'On Leave', 'Holiday', 'Week Off'].includes(status);
      const existing = records.find((r) => r.employeeId === emp._id && r.date === selectedDate);
      const checkIn = nonWorking
        ? ''
        : existing?.checkIn || (status === 'Late' ? '10:05' : shift?.startTime || '09:30');
      const checkOut = nonWorking
        ? ''
        : existing?.checkOut || (status === 'Half Day' ? '13:30' : shift?.endTime || '18:30');
      await api.upsertAttendance({
        employeeId: emp._id,
        date: selectedDate,
        shiftId: shift?._id,
        status,
        checkIn,
        checkOut,
        totalBreakMinutes: nonWorking ? 0 : status === 'Half Day' ? 15 : shift?.breakMinutes ?? 60,
        workMode: status === 'WFH' ? 'Remote' : status === 'On Duty' ? 'Field' : 'On-Site',
        location: status === 'WFH' ? 'Remote / WFH' : status === 'On Duty' ? 'Field / Client Site' : 'Head Office',
        checkInMethod: 'Manual'
      });
      notify(`${emp.name} marked ${status}`, 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Failed to mark attendance', 'error');
    }
  };

  const handleBulkMark = async (empIds: string[], status: AttendanceStatus) => {
    if (empIds.length === 0) return;
    try {
      const items = empIds.map((id) => ({
        employeeId: id,
        date: selectedDate,
        status,
        checkInMethod: 'Manual'
      }));
      await api.bulkAttendance(items);
      notify(`Marked ${empIds.length} staff as ${status}`, 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Bulk update failed', 'error');
    }
  };

  const handleCopyYesterday = async () => {
    const prevDate = shiftDateIso(selectedDate, -1);
    const prevRecs = records.filter((r) => r.date === prevDate);
    if (prevRecs.length === 0) {
      notify(`No attendance records found on ${prevDate} to copy`, 'warning');
      return;
    }
    try {
      const items = prevRecs.map((r) => ({
        employeeId: r.employeeId,
        date: selectedDate,
        status: r.status,
        checkIn: r.checkIn || '',
        checkOut: r.checkOut || '',
        totalBreakMinutes: r.totalBreakMinutes,
        workMode: r.workMode,
        location: r.location,
        notes: `Copied from ${prevDate}`,
        checkInMethod: 'Bulk Import'
      }));
      await api.bulkAttendance(items);
      notify(`Copied ${items.length} records from ${prevDate} to ${selectedDate}`, 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Copy failed', 'error');
    }
  };

  const handlePunch = async (payload: {
    employeeId: string;
    action: 'check_in' | 'break_start' | 'break_end' | 'check_out';
    workMode?: AttendanceWorkMode;
    location?: string;
    geoCoords?: { lat: number; lng: number; accuracy?: number };
  }) => {
    try {
      const rec = await api.punchAttendance({ ...payload, date: todayIso });
      const actionLabel =
        payload.action === 'check_in'
          ? 'Clocked In'
          : payload.action === 'check_out'
          ? 'Clocked Out'
          : payload.action === 'break_start'
          ? 'Break Started'
          : 'Break Ended';
      notify(`${rec.employeeName} — ${actionLabel} (${rec.status})`, 'success');
      if (selectedDate !== todayIso) setSelectedDate(todayIso);
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Punch action failed', 'error');
    }
  };

  const handleSaveAttendanceModal = async (payload: Partial<AttendanceRecord>, existingId?: string) => {
    try {
      if (existingId) {
        await api.updateAttendance(existingId, payload);
        notify('Attendance updated!', 'success');
      } else {
        await api.upsertAttendance(payload);
        notify('Attendance saved!', 'success');
      }
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Failed to save attendance', 'error');
      throw err;
    }
  };

  const handleDeleteAttendance = async (rec: AttendanceRecord) => {
    const ok = await confirmAction({
      title: `Delete ${rec.employeeName}'s log?`,
      message: `Remove attendance record for ${rec.date}.`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteAttendance(rec._id);
      notify('Attendance entry deleted', 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const handleToggleOvertime = async (rec: AttendanceRecord) => {
    try {
      await api.approveOvertime(rec._id, !rec.overtimeApproved);
      notify(
        `Overtime ${!rec.overtimeApproved ? 'approved' : 'revoked'} for ${rec.employeeName} (${rec.date})`,
        'success'
      );
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'OT update failed', 'error');
    }
  };

  const handleBulkOvertime = async (approved: boolean) => {
    try {
      const res = await api.bulkApproveOvertime(selectedMonth, approved);
      notify(`${approved ? 'Approved' : 'Revoked'} overtime on ${res.updated} entries`, 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Bulk OT update failed', 'error');
    }
  };

  const handleBulkImport = async (items: any[]) => {
    try {
      const res = await api.bulkAttendance(items);
      notify(`Imported ${res.saved} attendance logs${res.errors?.length ? ` (${res.errors.length} skipped)` : ''}`, 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'CSV import failed', 'error');
      throw err;
    }
  };

  // Leave handlers
  const handleCreateLeave = async (payload: Partial<LeaveRequest>) => {
    try {
      await api.createLeave(payload);
      notify('Leave request submitted!', 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Leave submission failed', 'error');
      throw err;
    }
  };

  const handleUpdateLeaveStatus = async (id: string, status: LeaveStatus, reviewerNote?: string) => {
    try {
      await api.updateLeaveStatus(id, status, reviewerNote);
      notify(
        status === 'Approved'
          ? 'Leave approved & auto-synced to attendance register!'
          : `Leave marked ${status}`,
        'success'
      );
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Leave update failed', 'error');
    }
  };

  const handleDeleteLeave = async (lv: LeaveRequest) => {
    const ok = await confirmAction({
      title: `Delete ${lv.employeeName}'s leave request?`,
      message: `${lv.leaveType} (${lv.startDate} to ${lv.endDate})`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteLeave(lv._id);
      notify('Leave request deleted', 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  // Regularization handlers
  const handleCreateRegularization = async (payload: Partial<AttendanceRegularization>) => {
    try {
      await api.createRegularization(payload);
      notify('Regularization request submitted!', 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Submission failed', 'error');
      throw err;
    }
  };

  const handleReviewRegularization = async (id: string, status: AttendanceRegularization['status'], reviewerNote?: string) => {
    try {
      await api.updateRegularizationStatus(id, status, reviewerNote);
      notify(
        status === 'Approved'
          ? 'Correction approved & attendance log updated!'
          : 'Regularization request rejected',
        'success'
      );
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Review failed', 'error');
    }
  };

  const handleDeleteRegularization = async (reg: AttendanceRegularization) => {
    const ok = await confirmAction({
      title: `Delete correction request?`,
      message: `${reg.employeeName} — ${reg.date} (${reg.requestType})`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteRegularization(reg._id);
      notify('Regularization request deleted', 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  // Shifts & Holidays handlers
  const handleSaveShift = async (data: Partial<WorkShift>, id?: string) => {
    try {
      if (id) {
        await api.updateShift(id, data);
        notify('Shift updated!', 'success');
      } else {
        await api.createShift(data);
        notify('New work shift created!', 'success');
      }
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Failed to save shift', 'error');
    }
  };

  const handleDeleteShift = async (sh: WorkShift) => {
    const ok = await confirmAction({
      title: `Delete shift "${sh.name}"?`,
      message: 'Employees assigned to this shift will fall back to the default shift.',
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteShift(sh._id);
      notify('Shift deleted', 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const handleAssignEmployeeShift = async (emp: Employee, shiftId: string, workMode?: Employee['workMode']) => {
    try {
      const sh = shifts.find((s) => s._id === shiftId);
      await api.updateEmployee(emp._id, {
        shiftId,
        shiftName: sh?.name,
        workMode: workMode || emp.workMode || 'On-Site'
      });
      notify(`Updated ${emp.name}'s shift roster`, 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Roster update failed', 'error');
    }
  };

  const handleSaveHoliday = async (data: Partial<Holiday>, id?: string) => {
    try {
      if (id) {
        await api.updateHoliday(id, data);
        notify('Holiday updated!', 'success');
      } else {
        await api.createHoliday(data);
        notify('Holiday added to calendar!', 'success');
      }
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Failed to save holiday', 'error');
    }
  };

  const handleDeleteHoliday = async (h: Holiday) => {
    const ok = await confirmAction({
      title: `Delete "${h.name}"?`,
      message: `Removes ${h.date} from company holiday calendar.`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteHoliday(h._id);
      notify('Holiday removed', 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const handleApplyHoliday = async (h: Holiday) => {
    try {
      const res = await api.applyHolidayToAttendance(h._id);
      notify(`Applied "${h.name}" (${h.date}) to ${res.applied} active staff`, 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Failed to apply holiday', 'error');
    }
  };

  // Payroll Sync & Policy handlers
  const handleSyncPayroll = async (items: any[]) => {
    try {
      const res = await api.syncAttendancePayroll(selectedMonth, items);
      const msg = `Payroll synced for ${selectedMonth}: ${res.created} created, ${res.updated} updated${
        res.skippedPaid?.length ? `, ${res.skippedPaid.length} already paid skipped` : ''
      }`;
      notify(msg, 'success');
      await loadAll(false);
    } catch (err: any) {
      notify(err.message || 'Payroll sync failed', 'error');
    }
  };

  const handleSavePolicy = async (data: Partial<AttendancePolicy>) => {
    try {
      const saved = await api.updateAttendancePolicy(data);
      setPolicy(saved);
      notify('Attendance policy saved!', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to save policy', 'error');
    }
  };

  // Daily CSV / PDF export
  const handleExportDailyCsv = () => {
    const dayMap = new Map(records.filter((r) => r.date === selectedDate).map((r) => [r.employeeId, r]));
    exportToCsv(
      `daily-attendance-${selectedDate}`,
      ['Code', 'Employee', 'Department', 'Shift', 'Status', 'CheckIn', 'CheckOut', 'WorkHours', 'LateMins', 'OTHours', 'Mode', 'Location'],
      activeEmployees.map((emp) => {
        const r = dayMap.get(emp._id);
        return [
          emp.employeeCode || '',
          emp.name,
          emp.department || 'General',
          r?.shiftName || emp.shiftName || 'General',
          r?.status || 'Not Marked',
          r?.checkIn || '',
          r?.checkOut || '',
          r?.workHours ?? 0,
          r?.lateMinutes ?? 0,
          r?.overtimeHours ?? 0,
          r?.workMode || emp.workMode || 'On-Site',
          r?.location || ''
        ];
      })
    );
    notify(`Daily attendance CSV exported (${selectedDate})`, 'info');
  };

  const handleExportDailyPdf = () => {
    const dayMap = new Map(records.filter((r) => r.date === selectedDate).map((r) => [r.employeeId, r]));
    exportTablePdf({
      filename: `daily-attendance-${selectedDate}`,
      title: `Daily Attendance Register`,
      subtitle: `Date: ${selectedDate}  |  Attendance Rate: ${dayStats.rate}%`,
      summary: [
        { label: 'Active Staff', value: String(dayStats.totalActive) },
        { label: 'Present / WFH / OD', value: String(dayStats.present + dayStats.wfh + dayStats.onDuty) },
        { label: 'Late Arrivals', value: String(dayStats.late) },
        { label: 'Absent / Leave', value: String(dayStats.absent + dayStats.onLeave) }
      ],
      columns: ['Code', 'Employee', 'Department', 'Status', 'In', 'Out', 'Hours', 'Late', 'OT', 'Location'],
      rows: activeEmployees.map((emp) => {
        const r = dayMap.get(emp._id);
        return [
          emp.employeeCode || '—',
          emp.name,
          emp.department || 'General',
          r?.status || 'Not Marked',
          r?.checkIn || '—',
          r?.checkOut || '—',
          r?.workHours ? formatHours(r.workHours) : '—',
          r?.lateMinutes ? `${r.lateMinutes}m` : '—',
          r?.overtimeHours ? `${r.overtimeHours}h` : '—',
          r?.location || '—'
        ];
      }),
      settings
    });
    notify(`Daily attendance PDF downloaded (${selectedDate})`, 'success');
  };

  const profileSummary = useMemo(
    () => (profileEmp ? summaryRows.find((r) => r.employeeId === profileEmp._id) : undefined),
    [profileEmp, summaryRows]
  );

  const signedInUser = getStoredUser();
  const attAccess = getModuleAccess(signedInUser, 'attendance');
  const staffAccess = getModuleAccess(signedInUser, 'staff');
  const settingsAccess = getModuleAccess(signedInUser, 'settings');
  const isTeamScope = attAccess.canEdit || attAccess.canApprove || attAccess.canDelete || staffAccess.canView;
  const isSelfServiceOnly = !isTeamScope;
  const canManagePolicy = attAccess.canDelete || settingsAccess.canEdit;
  const canPayrollSync = staffAccess.canManage;
  const canViewSalary = staffAccess.canView || attAccess.canApprove;

  const selfEmployee = useMemo(() => {
    if (!signedInUser) return undefined;
    const email = (signedInUser.email || '').toLowerCase();
    const name = (signedInUser.name || '').toLowerCase();
    return (
      employees.find((e) => (e.email || '').toLowerCase() === email) ||
      employees.find((e) => (e.name || '').toLowerCase() === name) ||
      (isSelfServiceOnly ? activeEmployees[0] : undefined)
    );
  }, [signedInUser?.email, signedInUser?.name, employees, isSelfServiceOnly, activeEmployees]);

  const ALL_TABS: Array<{
    id: AttendanceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    visible?: boolean;
  }> = [
    { id: 'daily', label: isSelfServiceOnly ? 'My Punch & Log' : 'Daily Register', icon: CalendarCheck2, visible: true },
    { id: 'muster', label: isSelfServiceOnly ? 'My Monthly Card' : 'Muster Roll', icon: Grid3X3, visible: true },
    { id: 'leaves', label: isSelfServiceOnly ? 'My Leaves' : 'Leaves', icon: CalendarOff, badge: pendingLeavesCount, visible: true },
    { id: 'approvals', label: isSelfServiceOnly ? 'Requests & OT' : 'Approvals & OT', icon: CheckCircle2, badge: pendingRegsCount + pendingOtCount, visible: true },
    { id: 'shifts', label: 'Shifts & Holidays', icon: Clock, visible: true },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, visible: isTeamScope },
    { id: 'payroll', label: 'Payroll Sync', icon: Wallet, visible: canPayrollSync },
    { id: 'policy', label: 'Policy Rules', icon: Sliders, visible: isTeamScope }
  ];
  const TABS = ALL_TABS.filter((t) => t.visible !== false);
  const visibleTabIdsKey = TABS.map((t) => t.id).join(',');

  useEffect(() => {
    if (!TABS.some((t) => t.id === tab)) {
      setTab('daily');
    }
  }, [tab, visibleTabIdsKey]);

  if (loading) {
    return <PageLoader label="staff attendance management" variant="table" />;
  }

  const roleModeLabel = canManagePolicy
    ? 'Admin Full Control'
    : attAccess.canEdit || attAccess.canApprove
    ? 'Manager Team Control'
    : 'Staff Self-Service Portal';

  const roleModeDesc = canManagePolicy
    ? 'Manage all staff punches, leave/OT approvals, shifts, holiday calendar, payroll sync & company policy'
    : attAccess.canEdit || attAccess.canApprove
    ? 'Manage team attendance roll-call, approve leaves & overtime, assign shifts & holidays'
    : `Personal portal for ${signedInUser?.name || 'Employee'} — clock in/out, monthly card, leaves & punch requests`;

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {/* Role Scope Status Banner (Admin vs Manager vs Staff Self-Service) */}
      <div className="erp-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${getRoleBadgeClass(signedInUser?.role)}`}>
            {signedInUser?.role || 'Staff'}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10.5px] font-extrabold">
            {roleModeLabel}
          </span>
          <span className="text-[11px] text-slate-500 truncate">{roleModeDesc}</span>
        </div>
        {selfEmployee && (
          <span className="text-[11px] font-bold text-slate-600 shrink-0">
            Linked Staff: <strong className="text-slate-900">{selfEmployee.name}</strong> ({selfEmployee.employeeCode || 'EMP'})
          </span>
        )}
      </div>

      {/* Executive Attendance KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <div className="erp-card px-3.5 py-3">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold text-slate-500">Present ({selectedDate === todayIso ? 'Today' : selectedDate.slice(5)})</p>
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <p className="text-lg font-black text-emerald-700 mt-0.5">
            {dayStats.inCount}{' '}
            <span className="text-xs font-bold text-slate-400">/ {dayStats.totalActive}</span>
          </p>
          <p className="text-[10px] font-bold text-emerald-600">{dayStats.rate}% turnout</p>
        </div>

        <div className="erp-card px-3.5 py-3">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold text-slate-500">Late Arrivals</p>
            <Clock className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <p className="text-lg font-black text-amber-600 mt-0.5">{dayStats.late}</p>
          <p className="text-[10px] font-semibold text-slate-400">{dayStats.lateMins}m total delay</p>
        </div>

        <div className="erp-card px-3.5 py-3">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold text-slate-500">WFH &amp; Field</p>
            <CalendarDays className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <p className="text-lg font-black text-indigo-700 mt-0.5">{dayStats.wfh + dayStats.onDuty}</p>
          <p className="text-[10px] font-semibold text-slate-400">
            {dayStats.wfh} WFH • {dayStats.onDuty} Field
          </p>
        </div>

        <div className="erp-card px-3.5 py-3">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold text-slate-500">Absent / Leave</p>
            <CalendarOff className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <p className="text-lg font-black text-rose-600 mt-0.5">{dayStats.absent + dayStats.onLeave}</p>
          <p className="text-[10px] font-semibold text-slate-400">
            {dayStats.onLeave} Leave • {dayStats.unmarked} Unmarked
          </p>
        </div>

        <button
          type="button"
          onClick={() => setTab(pendingLeavesCount > 0 ? 'leaves' : 'approvals')}
          className="erp-card px-3.5 py-3 text-left hover:border-amber-300 transition"
        >
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold text-slate-500">Pending Approvals</p>
            <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <p className="text-lg font-black text-slate-900 mt-0.5">{pendingLeavesCount + pendingRegsCount}</p>
          <p className="text-[10px] font-semibold text-amber-600">
            {pendingLeavesCount} leaves • {pendingRegsCount} fixes
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTab('payroll')}
          className="erp-card px-3.5 py-3 text-left hover:border-violet-300 transition"
        >
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold text-slate-500">Approved OT ({selectedMonth})</p>
            <Zap className="w-3.5 h-3.5 text-violet-600" />
          </div>
          <p className="text-lg font-black text-violet-700 mt-0.5">{monthOtTotals.hours}h</p>
          <p className="text-[10px] font-bold text-emerald-600">+{formatINR(monthOtTotals.pay)} bonus</p>
        </button>
      </div>

      {/* Unified Module Navigation Tabs */}
      <div className="erp-card p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition shrink-0 ${
                active
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge && t.badge > 0 ? (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    active ? 'bg-white/20 text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  {t.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {tab === 'daily' && (
        <AttendanceDailyTab
          selectedDate={selectedDate}
          onChangeDate={handleDateChange}
          employees={employees}
          records={records}
          shifts={shifts}
          holidays={holidays}
          canPunch={attAccess.canCreate || attAccess.canEdit}
          canEdit={attAccess.canEdit}
          canDelete={attAccess.canDelete}
          canApprove={attAccess.canApprove}
          isSelfServiceOnly={isSelfServiceOnly}
          selfEmployeeId={selfEmployee?._id}
          onQuickMark={handleQuickMark}
          onBulkMark={handleBulkMark}
          onCopyYesterday={handleCopyYesterday}
          onPunch={handlePunch}
          onEditRecord={(employee, date, existing) => setEditTarget({ employee, date, existing })}
          onDeleteRecord={handleDeleteAttendance}
          onToggleOtApprove={handleToggleOvertime}
          onOpenImport={() => setShowImportModal(true)}
          onOpenProfile={(emp) => setProfileEmp(emp)}
          onExportDailyCsv={handleExportDailyCsv}
          onExportDailyPdf={handleExportDailyPdf}
        />
      )}

      {tab === 'muster' && (
        <AttendanceMusterTab
          month={selectedMonth}
          onChangeMonth={setSelectedMonth}
          employees={employees}
          records={records}
          holidays={holidays}
          summaries={summaryRows}
          settings={settings}
          canEdit={attAccess.canEdit}
          isSelfServiceOnly={isSelfServiceOnly}
          onEditCell={(employee, date, existing) => setEditTarget({ employee, date, existing })}
          onOpenProfile={(emp) => setProfileEmp(emp)}
          onNotify={notify}
        />
      )}

      {tab === 'leaves' && (
        <AttendanceLeavesTab
          employees={employees}
          leaves={leaves}
          holidays={holidays}
          policy={policy}
          canApply={attAccess.canCreate || attAccess.canEdit}
          canApprove={attAccess.canApprove}
          canDelete={attAccess.canDelete}
          isSelfServiceOnly={isSelfServiceOnly}
          selfEmployeeId={selfEmployee?._id}
          onCreateLeave={handleCreateLeave}
          onUpdateLeaveStatus={handleUpdateLeaveStatus}
          onDeleteLeave={handleDeleteLeave}
        />
      )}

      {tab === 'approvals' && (
        <AttendanceApprovalsTab
          month={selectedMonth}
          employees={employees}
          records={records}
          regularizations={regularizations}
          canCreate={attAccess.canCreate || attAccess.canEdit}
          canApprove={attAccess.canApprove}
          canDelete={attAccess.canDelete}
          isSelfServiceOnly={isSelfServiceOnly}
          selfEmployeeId={selfEmployee?._id}
          onCreateRegularization={handleCreateRegularization}
          onUpdateRegularizationStatus={handleReviewRegularization}
          onDeleteRegularization={handleDeleteRegularization}
          onToggleOvertime={handleToggleOvertime}
          onBulkApproveOvertime={handleBulkOvertime}
        />
      )}

      {tab === 'shifts' && (
        <AttendanceShiftsHolidaysTab
          shifts={shifts}
          employees={employees}
          holidays={holidays}
          canManage={attAccess.canApprove}
          onSaveShift={handleSaveShift}
          onDeleteShift={handleDeleteShift}
          onAssignEmployeeShift={handleAssignEmployeeShift}
          onSaveHoliday={handleSaveHoliday}
          onDeleteHoliday={handleDeleteHoliday}
          onApplyHoliday={handleApplyHoliday}
        />
      )}

      {tab === 'analytics' && isTeamScope && (
        <AttendanceAnalyticsTab
          month={selectedMonth}
          employees={employees}
          records={records}
          summaryRows={summaryRows}
          onOpenProfile={(emp) => setProfileEmp(emp)}
        />
      )}

      {tab === 'payroll' && canPayrollSync && (
        <AttendancePayrollSyncTab
          month={selectedMonth}
          onChangeMonth={setSelectedMonth}
          summaryRows={summaryRows}
          policy={policy}
          onSyncPayroll={handleSyncPayroll}
          onNavigateToStaff={onNavigate && staffAccess.canView ? () => onNavigate('staff') : undefined}
        />
      )}

      {tab === 'policy' && isTeamScope && (
        <AttendancePolicyTab
          policy={policy}
          shifts={shifts}
          canEditPolicy={canManagePolicy}
          onSavePolicy={handleSavePolicy}
        />
      )}

      {/* Modals */}
      {editTarget && attAccess.canEdit && (
        <AttendanceEditModal
          employee={editTarget.employee}
          date={editTarget.date}
          existing={editTarget.existing}
          shifts={shifts}
          onClose={() => setEditTarget(null)}
          onSave={handleSaveAttendanceModal}
        />
      )}

      {showImportModal && attAccess.canEdit && (
        <BulkImportModal
          employees={employees}
          defaultDate={selectedDate}
          onClose={() => setShowImportModal(false)}
          onImport={handleBulkImport}
        />
      )}

      {profileEmp && profileSummary && (
        <EmployeeAttendanceProfileModal
          employee={profileEmp}
          month={selectedMonth}
          summary={profileSummary}
          records={records}
          leaves={leaves}
          holidays={holidays}
          settings={settings}
          canEdit={attAccess.canEdit}
          canViewSalary={canViewSalary}
          onClose={() => setProfileEmp(null)}
          onEditCell={(employee, date, existing) => setEditTarget({ employee, date, existing })}
        />
      )}
    </div>
  );
}
