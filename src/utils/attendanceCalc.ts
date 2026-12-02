import {
  AttendanceBreak,
  AttendancePolicy,
  AttendanceRecord,
  AttendanceStatus,
  Employee,
  Holiday,
  LeaveRequest,
  MonthlyAttendanceSummaryRow,
  Salary,
  WorkShift
} from '../types';

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Present',
  'Late',
  'Half Day',
  'WFH',
  'On Duty',
  'On Leave',
  'Absent',
  'Holiday',
  'Week Off'
];

export const STATUS_META: Record<
  AttendanceStatus,
  {
    short: string;
    label: string;
    pill: string;
    cellBg: string;
    cellText: string;
    dot: string;
    pdfBg: [number, number, number];
    pdfText: [number, number, number];
  }
> = {
  Present: {
    short: 'P',
    label: 'Present',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    cellBg: 'bg-emerald-100/90 hover:bg-emerald-200',
    cellText: 'text-emerald-800',
    dot: 'bg-emerald-500',
    pdfBg: [220, 252, 231],
    pdfText: [21, 128, 61]
  },
  Late: {
    short: 'L',
    label: 'Late',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
    cellBg: 'bg-amber-100/90 hover:bg-amber-200',
    cellText: 'text-amber-800',
    dot: 'bg-amber-500',
    pdfBg: [254, 243, 199],
    pdfText: [180, 83, 9]
  },
  'Half Day': {
    short: 'HD',
    label: 'Half Day',
    pill: 'bg-sky-50 text-sky-700 border-sky-200',
    cellBg: 'bg-sky-100/90 hover:bg-sky-200',
    cellText: 'text-sky-800',
    dot: 'bg-sky-500',
    pdfBg: [224, 242, 254],
    pdfText: [3, 105, 161]
  },
  WFH: {
    short: 'W',
    label: 'WFH',
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    cellBg: 'bg-indigo-100/90 hover:bg-indigo-200',
    cellText: 'text-indigo-800',
    dot: 'bg-indigo-500',
    pdfBg: [224, 231, 255],
    pdfText: [67, 56, 202]
  },
  'On Duty': {
    short: 'OD',
    label: 'On Duty',
    pill: 'bg-violet-50 text-violet-700 border-violet-200',
    cellBg: 'bg-violet-100/90 hover:bg-violet-200',
    cellText: 'text-violet-800',
    dot: 'bg-violet-500',
    pdfBg: [237, 233, 254],
    pdfText: [109, 40, 217]
  },
  'On Leave': {
    short: 'LV',
    label: 'On Leave',
    pill: 'bg-purple-50 text-purple-700 border-purple-200',
    cellBg: 'bg-purple-100/90 hover:bg-purple-200',
    cellText: 'text-purple-800',
    dot: 'bg-purple-500',
    pdfBg: [243, 232, 255],
    pdfText: [126, 34, 206]
  },
  Absent: {
    short: 'A',
    label: 'Absent',
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
    cellBg: 'bg-rose-100/90 hover:bg-rose-200',
    cellText: 'text-rose-800',
    dot: 'bg-rose-500',
    pdfBg: [255, 228, 230],
    pdfText: [190, 18, 60]
  },
  Holiday: {
    short: 'H',
    label: 'Holiday',
    pill: 'bg-teal-50 text-teal-700 border-teal-200',
    cellBg: 'bg-teal-100/90 hover:bg-teal-200',
    cellText: 'text-teal-800',
    dot: 'bg-teal-500',
    pdfBg: [204, 251, 241],
    pdfText: [15, 118, 110]
  },
  'Week Off': {
    short: 'WO',
    label: 'Week Off',
    pill: 'bg-slate-100 text-slate-600 border-slate-200',
    cellBg: 'bg-slate-100 hover:bg-slate-200',
    cellText: 'text-slate-500',
    dot: 'bg-slate-400',
    pdfBg: [241, 245, 249],
    pdfText: [100, 116, 139]
  }
};

export const SHIFT_COLORS: Record<WorkShift['color'], string> = {
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200'
};

export const DEFAULT_ATTENDANCE_POLICY: AttendancePolicy = {
  _id: 'att_policy_1',
  standardWorkingDaysPerMonth: 26,
  lateGraceMinutes: 15,
  lateMarksPerHalfDay: 3,
  enableLatePenalty: true,
  autoMarkAbsentAfterHour: '12:00',
  overtimeEnabled: true,
  overtimeMultiplier: 1.5,
  halfDayThresholdHours: 4.5,
  fullDayThresholdHours: 8,
  requireGeoLocation: false,
  allowWfh: true,
  defaultWeeklyOffDays: [0],
  defaultLeaveQuotas: {
    casual: 12,
    sick: 8,
    earned: 15
  }
};

export function toLocalDateIso(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toCurrentTimeHHMM(d: Date = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function shiftDateIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return toLocalDateIso(dt);
}

export function getDayOfWeek(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getDay();
}

export function getDaysInMonth(monthYm: string): string[] {
  const [y, m] = monthYm.split('-').map(Number);
  if (!y || !m) return [];
  const count = new Date(y, m, 0).getDate();
  const days: string[] = [];
  for (let d = 1; d <= count; d++) {
    days.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return days;
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  if (!startDate || !endDate) return [];
  const dates: string[] = [];
  let cur = startDate;
  let guard = 0;
  while (cur <= endDate && guard < 120) {
    dates.push(cur);
    cur = shiftDateIso(cur, 1);
    guard++;
  }
  return dates;
}

export function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function formatHours(hours?: number): string {
  const h = Number(hours || 0);
  if (h <= 0) return '0h';
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  if (mins === 0) return `${whole}h`;
  return `${whole}h ${mins}m`;
}

export function formatMinutesAsDuration(mins?: number): string {
  const m = Math.round(Number(mins || 0));
  if (m <= 0) return '0m';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

export function calcBreaksMinutes(breaks?: AttendanceBreak[], fallbackMinutes?: number): number {
  if (Array.isArray(breaks) && breaks.length > 0) {
    return breaks.reduce((sum, b) => {
      if (typeof b.durationMinutes === 'number' && b.durationMinutes >= 0) {
        return sum + b.durationMinutes;
      }
      const s = parseTimeToMinutes(b.start);
      const e = parseTimeToMinutes(b.end);
      if (s !== null && e !== null) {
        let diff = e - s;
        if (diff < 0) diff += 24 * 60;
        return sum + diff;
      }
      return sum;
    }, 0);
  }
  return Math.max(0, Number(fallbackMinutes || 0));
}

export function computeAttendanceMetrics(params: {
  checkIn?: string;
  checkOut?: string;
  breaks?: AttendanceBreak[];
  totalBreakMinutes?: number;
  shift?: Partial<WorkShift> | null;
  policy?: Partial<AttendancePolicy> | null;
  explicitStatus?: AttendanceStatus;
}): {
  totalBreakMinutes: number;
  workHours: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  overtimeHours: number;
  suggestedStatus: AttendanceStatus;
} {
  const shiftStart = parseTimeToMinutes(params.shift?.startTime || '09:30') ?? 570;
  const shiftEnd = parseTimeToMinutes(params.shift?.endTime || '18:30') ?? 1110;
  const grace = params.shift?.graceMinutes ?? params.policy?.lateGraceMinutes ?? 15;
  const halfDayHours = params.shift?.halfDayHours ?? params.policy?.halfDayThresholdHours ?? 4.5;
  const otAfterHours = params.shift?.overtimeAfterHours ?? 9;
  const otEnabled = params.policy?.overtimeEnabled ?? true;

  const inMins = parseTimeToMinutes(params.checkIn);
  const outMins = parseTimeToMinutes(params.checkOut);
  const totalBreakMinutes = calcBreaksMinutes(params.breaks, params.totalBreakMinutes);

  let lateMinutes = 0;
  if (inMins !== null) {
    const diff = inMins - shiftStart;
    if (diff > grace) {
      lateMinutes = diff;
    }
  }

  let earlyLeaveMinutes = 0;
  if (outMins !== null && shiftEnd > shiftStart) {
    if (outMins < shiftEnd - 5) {
      earlyLeaveMinutes = shiftEnd - outMins;
    }
  }

  let workHours = 0;
  if (inMins !== null && outMins !== null) {
    let grossMins = outMins - inMins;
    if (grossMins < 0) grossMins += 24 * 60; // overnight shift support
    const netMins = Math.max(0, grossMins - totalBreakMinutes);
    workHours = Math.round((netMins / 60) * 100) / 100;
  }

  let overtimeHours = 0;
  if (otEnabled && workHours > otAfterHours) {
    overtimeHours = Math.round((workHours - otAfterHours) * 100) / 100;
  }

  let suggestedStatus: AttendanceStatus = params.explicitStatus || 'Present';
  if (!params.explicitStatus) {
    if (inMins !== null && outMins !== null && workHours > 0 && workHours < halfDayHours) {
      suggestedStatus = 'Half Day';
    } else if (lateMinutes > 0) {
      suggestedStatus = 'Late';
    } else if (inMins !== null) {
      suggestedStatus = 'Present';
    } else {
      suggestedStatus = 'Absent';
    }
  }

  return {
    totalBreakMinutes,
    workHours,
    lateMinutes,
    earlyLeaveMinutes,
    overtimeHours,
    suggestedStatus
  };
}

export function computeMonthlySummary(params: {
  month: string;
  employees: Employee[];
  records: AttendanceRecord[];
  leaves: LeaveRequest[];
  holidays: Holiday[];
  shifts: WorkShift[];
  salaries: Salary[];
  policy?: AttendancePolicy | null;
}): MonthlyAttendanceSummaryRow[] {
  const policy = params.policy || DEFAULT_ATTENDANCE_POLICY;
  const days = getDaysInMonth(params.month);
  const todayIso = toLocalDateIso();
  const holidaySet = new Set(
    params.holidays.filter((h) => h.date.startsWith(params.month)).map((h) => h.date)
  );
  const defaultShift = params.shifts.find((s) => s.isDefault) || params.shifts[0];

  // Index records by employeeId + date
  const recMap = new Map<string, AttendanceRecord>();
  for (const r of params.records) {
    if (r.date && r.date.startsWith(params.month)) {
      recMap.set(`${r.employeeId}::${r.date}`, r);
    }
  }

  // Index approved unpaid leaves per employee+date
  const unpaidLeaveDateSet = new Set<string>();
  const paidLeaveDateSet = new Set<string>();
  for (const lv of params.leaves) {
    if (lv.status !== 'Approved') continue;
    for (const dt of enumerateDates(lv.startDate, lv.endDate)) {
      if (!dt.startsWith(params.month)) continue;
      if (lv.leaveType === 'Unpaid / LOP') {
        unpaidLeaveDateSet.add(`${lv.employeeId}::${dt}`);
      } else {
        paidLeaveDateSet.add(`${lv.employeeId}::${dt}`);
      }
    }
  }

  return params.employees.map((emp) => {
    const shift =
      params.shifts.find((s) => s._id === emp.shiftId) ||
      defaultShift;
    const weeklyOffs =
      emp.weeklyOffDays && emp.weeklyOffDays.length > 0
        ? emp.weeklyOffDays
        : shift?.weeklyOffDays?.length
        ? shift.weeklyOffDays
        : policy.defaultWeeklyOffDays || [0];

    let workingDays = 0;
    let presentDays = 0;
    let lateDays = 0;
    let wfhDays = 0;
    let onDutyDays = 0;
    let halfDays = 0;
    let paidLeaveDays = 0;
    let unpaidLeaveDays = 0;
    let absentDays = 0;
    let holidayDays = 0;
    let weekOffDays = 0;
    let unmarkedDays = 0;
    let totalWorkHours = 0;
    let workedDayCount = 0;
    let totalLateMinutes = 0;
    let totalOvertimeHours = 0;
    let approvedOvertimeHours = 0;

    for (const dt of days) {
      const key = `${emp._id}::${dt}`;
      const rec = recMap.get(key);
      const isHoliday = holidaySet.has(dt);
      const isWeekOff = weeklyOffs.includes(getDayOfWeek(dt));

      if (!isHoliday && !isWeekOff) {
        workingDays++;
      }

      if (rec) {
        totalWorkHours += Number(rec.workHours || 0);
        if (Number(rec.workHours || 0) > 0) workedDayCount++;
        totalLateMinutes += Number(rec.lateMinutes || 0);
        const ot = Number(rec.overtimeHours || 0);
        totalOvertimeHours += ot;
        if (rec.overtimeApproved) approvedOvertimeHours += ot;

        switch (rec.status) {
          case 'Present':
            presentDays++;
            break;
          case 'Late':
            lateDays++;
            break;
          case 'WFH':
            wfhDays++;
            break;
          case 'On Duty':
            onDutyDays++;
            break;
          case 'Half Day':
            halfDays++;
            break;
          case 'On Leave':
            if (unpaidLeaveDateSet.has(key)) unpaidLeaveDays++;
            else paidLeaveDays++;
            break;
          case 'Absent':
            absentDays++;
            break;
          case 'Holiday':
            holidayDays++;
            break;
          case 'Week Off':
            weekOffDays++;
            break;
        }
      } else {
        if (isHoliday) {
          holidayDays++;
        } else if (isWeekOff) {
          weekOffDays++;
        } else if (paidLeaveDateSet.has(key)) {
          paidLeaveDays++;
        } else if (unpaidLeaveDateSet.has(key)) {
          unpaidLeaveDays++;
        } else if (dt <= todayIso) {
          unmarkedDays++;
        }
      }
    }

    const latePenaltyDays =
      policy.enableLatePenalty && policy.lateMarksPerHalfDay > 0
        ? Math.floor(lateDays / policy.lateMarksPerHalfDay) * 0.5
        : 0;

    const lopDays = Math.round((absentDays + unpaidLeaveDays + halfDays * 0.5 + latePenaltyDays) * 100) / 100;
    const stdDays = Math.max(1, workingDays || policy.standardWorkingDaysPerMonth || 26);
    const payableDays = Math.max(0, Math.round((stdDays - lopDays) * 100) / 100);

    const perDaySalary = (emp.salary || 0) / stdDays;
    const lopDeduction = Math.round(lopDays * perDaySalary);

    const fullDayHrs = shift?.fullDayHours || policy.fullDayThresholdHours || 8;
    const otMultiplier = shift?.overtimeMultiplier || policy.overtimeMultiplier || 1.5;
    const hourlyRate = emp.overtimeHourlyRate || perDaySalary / Math.max(1, fullDayHrs);
    const overtimePay = policy.overtimeEnabled
      ? Math.round(approvedOvertimeHours * hourlyRate * otMultiplier)
      : 0;

    const estimatedNetPay = Math.max(0, Math.round((emp.salary || 0) - lopDeduction + overtimePay));

    const effectiveAttended = presentDays + lateDays + wfhDays + onDutyDays + halfDays * 0.5;
    const elapsedWorkingDays = Math.max(
      1,
      presentDays + lateDays + wfhDays + onDutyDays + halfDays + paidLeaveDays + unpaidLeaveDays + absentDays
    );
    const attendancePercent = Math.min(100, Math.round((effectiveAttended / elapsedWorkingDays) * 1000) / 10);

    const existingSal = params.salaries.find((s) => {
      const sid = typeof s.employeeId === 'object' ? s.employeeId?._id : s.employeeId;
      return sid === emp._id && s.month === params.month;
    });

    return {
      employeeId: emp._id,
      employeeCode: emp.employeeCode || `EMP-${emp._id.slice(-3).toUpperCase()}`,
      employeeName: emp.name,
      department: emp.department || 'General',
      designation: emp.designation,
      shiftName: shift?.name || emp.shiftName || 'General Day Shift',
      monthlySalary: emp.salary || 0,
      totalDaysInMonth: days.length,
      workingDays,
      presentDays,
      lateDays,
      wfhDays,
      onDutyDays,
      halfDays,
      paidLeaveDays,
      unpaidLeaveDays,
      absentDays,
      holidayDays,
      weekOffDays,
      unmarkedDays,
      totalWorkHours: Math.round(totalWorkHours * 10) / 10,
      avgWorkHours: workedDayCount > 0 ? Math.round((totalWorkHours / workedDayCount) * 10) / 10 : 0,
      totalLateMinutes,
      totalOvertimeHours: Math.round(totalOvertimeHours * 10) / 10,
      approvedOvertimeHours: Math.round(approvedOvertimeHours * 10) / 10,
      latePenaltyDays,
      lopDays,
      payableDays,
      lopDeduction,
      overtimePay,
      estimatedNetPay,
      attendancePercent,
      existingSalaryId: existingSal?._id,
      existingSalaryStatus: existingSal?.status
    };
  });
}

export interface EmployeeLeaveBalance {
  employeeId: string;
  employeeName: string;
  department: string;
  casual: { quota: number; used: number; pending: number; remaining: number };
  sick: { quota: number; used: number; pending: number; remaining: number };
  earned: { quota: number; used: number; pending: number; remaining: number };
  unpaidUsed: number;
  totalUsed: number;
  totalRemaining: number;
}

export function computeLeaveBalances(
  employees: Employee[],
  leaves: LeaveRequest[],
  policy?: AttendancePolicy | null
): EmployeeLeaveBalance[] {
  const defaults = policy?.defaultLeaveQuotas || DEFAULT_ATTENDANCE_POLICY.defaultLeaveQuotas;
  return employees.map((emp) => {
    const q = {
      casual: emp.leaveQuota?.casual ?? defaults.casual,
      sick: emp.leaveQuota?.sick ?? defaults.sick,
      earned: emp.leaveQuota?.earned ?? defaults.earned
    };
    const empLeaves = leaves.filter((l) => l.employeeId === emp._id);
    const sumBy = (type: LeaveRequest['leaveType'], status: LeaveRequest['status']) =>
      empLeaves
        .filter((l) => l.leaveType === type && l.status === status)
        .reduce((s, l) => s + Number(l.days || 0), 0);

    const casualUsed = sumBy('Casual Leave', 'Approved');
    const casualPending = sumBy('Casual Leave', 'Pending');
    const sickUsed = sumBy('Sick Leave', 'Approved');
    const sickPending = sumBy('Sick Leave', 'Pending');
    const earnedUsed = sumBy('Earned Leave', 'Approved');
    const earnedPending = sumBy('Earned Leave', 'Pending');
    const unpaidUsed = sumBy('Unpaid / LOP', 'Approved');

    const casualRem = Math.max(0, q.casual - casualUsed);
    const sickRem = Math.max(0, q.sick - sickUsed);
    const earnedRem = Math.max(0, q.earned - earnedUsed);

    return {
      employeeId: emp._id,
      employeeName: emp.name,
      department: emp.department || 'General',
      casual: { quota: q.casual, used: casualUsed, pending: casualPending, remaining: casualRem },
      sick: { quota: q.sick, used: sickUsed, pending: sickPending, remaining: sickRem },
      earned: { quota: q.earned, used: earnedUsed, pending: earnedPending, remaining: earnedRem },
      unpaidUsed,
      totalUsed: casualUsed + sickUsed + earnedUsed,
      totalRemaining: casualRem + sickRem + earnedRem
    };
  });
}

export function calculateBusinessLeaveDays(
  startDate: string,
  endDate: string,
  isHalfDay: boolean,
  weeklyOffDays: number[],
  holidays: Holiday[]
): number {
  if (!startDate || !endDate || endDate < startDate) return 0;
  if (isHalfDay) return 0.5;
  const holidaySet = new Set(holidays.map((h) => h.date));
  const dates = enumerateDates(startDate, endDate);
  const countable = dates.filter(
    (d) => !weeklyOffDays.includes(getDayOfWeek(d)) && !holidaySet.has(d)
  );
  return countable.length;
}
