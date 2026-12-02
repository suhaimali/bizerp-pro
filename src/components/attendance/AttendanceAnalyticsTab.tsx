import React, { useMemo } from 'react';
import { AttendanceRecord, Employee, MonthlyAttendanceSummaryRow } from '../../types';
import { getDaysInMonth, toLocalDateIso } from '../../utils/attendanceCalc';
import { AlertTriangle, Award, BarChart3, Clock, TrendingUp, Users, Zap } from 'lucide-react';

interface AttendanceAnalyticsTabProps {
  month: string;
  employees: Employee[];
  records: AttendanceRecord[];
  summaryRows: MonthlyAttendanceSummaryRow[];
  onOpenProfile: (emp: Employee) => void;
}

export default function AttendanceAnalyticsTab({
  month,
  employees,
  records,
  summaryRows,
  onOpenProfile
}: AttendanceAnalyticsTabProps) {
  const days = useMemo(() => getDaysInMonth(month), [month]);
  const todayIso = toLocalDateIso();
  const monthRecords = useMemo(() => records.filter((r) => r.date.startsWith(month)), [records, month]);
  const empById = useMemo(() => new Map(employees.map((e) => [e._id, e])), [employees]);

  // 1. Daily Trend series (for elapsed days in month)
  const dailyTrend = useMemo(() => {
    const activeDays = days.filter((d) => d <= todayIso || monthRecords.some((r) => r.date === d));
    return activeDays.map((dt) => {
      const dayRecs = monthRecords.filter((r) => r.date === dt);
      const onTime = dayRecs.filter((r) => ['Present', 'WFH', 'On Duty'].includes(r.status)).length;
      const late = dayRecs.filter((r) => r.status === 'Late').length;
      const half = dayRecs.filter((r) => r.status === 'Half Day').length;
      const away = dayRecs.filter((r) => ['Absent', 'On Leave'].includes(r.status)).length;
      const total = Math.max(1, onTime + late + half + away);
      return { date: dt, day: Number(dt.slice(-2)), onTime, late, half, away, total };
    });
  }, [days, todayIso, monthRecords]);

  const maxDailyTotal = Math.max(1, ...dailyTrend.map((d) => d.onTime + d.late + d.half + d.away));

  // 2. Status distribution totals
  const dist = useMemo(() => {
    const counts = {
      present: summaryRows.reduce((s, r) => s + r.presentDays, 0),
      wfhOd: summaryRows.reduce((s, r) => s + r.wfhDays + r.onDutyDays, 0),
      late: summaryRows.reduce((s, r) => s + r.lateDays, 0),
      half: summaryRows.reduce((s, r) => s + r.halfDays, 0),
      leave: summaryRows.reduce((s, r) => s + r.paidLeaveDays + r.unpaidLeaveDays, 0),
      absent: summaryRows.reduce((s, r) => s + r.absentDays, 0)
    };
    const total = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
    return {
      total,
      segments: [
        { label: 'On-Time Present', value: counts.present, color: '#10b981', pct: Math.round((counts.present / total) * 100) },
        { label: 'WFH / On Duty', value: counts.wfhOd, color: '#6366f1', pct: Math.round((counts.wfhOd / total) * 100) },
        { label: 'Late Arrivals', value: counts.late, color: '#f59e0b', pct: Math.round((counts.late / total) * 100) },
        { label: 'Half Days', value: counts.half, color: '#0ea5e9', pct: Math.round((counts.half / total) * 100) },
        { label: 'On Leave', value: counts.leave, color: '#a855f7', pct: Math.round((counts.leave / total) * 100) },
        { label: 'Absent', value: counts.absent, color: '#f43f5e', pct: Math.round((counts.absent / total) * 100) }
      ]
    };
  }, [summaryRows]);

  // 3. Department Comparison
  const deptStats = useMemo(() => {
    const map = new Map<string, { dept: string; count: number; attSum: number; hrsSum: number; lateSum: number; otSum: number }>();
    summaryRows.forEach((r) => {
      const key = r.department || 'General';
      const cur = map.get(key) || { dept: key, count: 0, attSum: 0, hrsSum: 0, lateSum: 0, otSum: 0 };
      cur.count += 1;
      cur.attSum += r.attendancePercent;
      cur.hrsSum += r.avgWorkHours;
      cur.lateSum += r.lateDays;
      cur.otSum += r.totalOvertimeHours;
      map.set(key, cur);
    });
    return Array.from(map.values())
      .map((d) => ({
        ...d,
        avgAtt: Math.round((d.attSum / d.count) * 10) / 10,
        avgHrs: Math.round((d.hrsSum / d.count) * 10) / 10
      }))
      .sort((a, b) => b.avgAtt - a.avgAtt);
  }, [summaryRows]);

  // 4. Leaderboards & Risk Alerts
  const topPunctual = useMemo(
    () =>
      [...summaryRows]
        .sort((a, b) => b.attendancePercent - a.attendancePercent || a.totalLateMinutes - b.totalLateMinutes)
        .slice(0, 5),
    [summaryRows]
  );

  const riskAlerts = useMemo(
    () =>
      summaryRows.filter(
        (r) => r.lateDays >= 2 || r.absentDays >= 2 || r.attendancePercent < 85
      ),
    [summaryRows]
  );

  const avgAttendance =
    summaryRows.length > 0
      ? (summaryRows.reduce((s, r) => s + r.attendancePercent, 0) / summaryRows.length).toFixed(1)
      : '0.0';
  const avgDailyHours =
    summaryRows.length > 0
      ? (summaryRows.reduce((s, r) => s + r.avgWorkHours, 0) / summaryRows.length).toFixed(1)
      : '0.0';
  const totalOt = summaryRows.reduce((s, r) => s + r.totalOvertimeHours, 0).toFixed(1);
  const totalLateMarks = summaryRows.reduce((s, r) => s + r.lateDays, 0);

  // Build SVG Donut arcs
  const donutArcs = useMemo(() => {
    const r = 46;
    const c = 2 * Math.PI * r;
    let offset = 0;
    return dist.segments
      .filter((s) => s.value > 0)
      .map((seg) => {
        const len = (seg.value / dist.total) * c;
        const dashOffset = -offset;
        offset += len;
        return { ...seg, len, c, dashOffset };
      });
  }, [dist]);

  return (
    <div className="space-y-4">
      {/* Executive Insights KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> Avg Attendance ({month})
          </p>
          <p className="text-2xl font-black text-emerald-700 mt-1">{avgAttendance}%</p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-600" /> Avg Daily Shift Hours
          </p>
          <p className="text-2xl font-black text-indigo-700 mt-1">{avgDailyHours}h</p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-violet-600" /> Total Overtime Logged
          </p>
          <p className="text-2xl font-black text-violet-700 mt-1">{totalOt}h</p>
        </div>
        <div className="erp-card p-3.5">
          <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Late Marks / Risk Staff
          </p>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {totalLateMarks} <span className="text-xs font-bold text-slate-400">({riskAlerts.length} flagged)</span>
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Daily Attendance Trend Bar Chart */}
        <div className="erp-card p-4 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-indigo-600" /> Daily Attendance Trend — {month}
              </h3>
              <p className="text-[11px] text-slate-500">Stacked headcount by On-Time, Late, Half Day &amp; Leave/Absent</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold text-slate-600">
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" /> On-Time</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" /> Late</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-xs bg-sky-400 inline-block" /> Half</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-xs bg-rose-400 inline-block" /> Absent/Leave</span>
            </div>
          </div>

          {dailyTrend.length > 0 ? (
            <div className="overflow-x-auto">
              <svg viewBox={`0 0 ${Math.max(520, dailyTrend.length * 24)} 180`} className="w-full h-44 min-w-[460px]">
                {[0, 0.5, 1].map((f, idx) => {
                  const y = 148 - f * 124;
                  return (
                    <g key={idx}>
                      <line x1="24" x2={Math.max(520, dailyTrend.length * 24) - 8} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                      <text x="18" y={y + 3} textAnchor="end" fontSize="9" fill="#94a3b8" fontWeight="600">
                        {Math.round(maxDailyTotal * f)}
                      </text>
                    </g>
                  );
                })}
                {dailyTrend.map((d, i) => {
                  const x = 30 + i * 22;
                  const barW = 14;
                  const scale = 124 / maxDailyTotal;
                  const hOn = d.onTime * scale;
                  const hLate = d.late * scale;
                  const hHalf = d.half * scale;
                  const hAway = d.away * scale;
                  let curY = 148;
                  return (
                    <g key={d.date}>
                      <title>{`${d.date}: ${d.onTime} On-Time, ${d.late} Late, ${d.half} Half Day, ${d.away} Absent/Leave`}</title>
                      {hOn > 0 && <rect x={x} y={(curY -= hOn)} width={barW} height={hOn} rx={2} fill="#10b981" />}
                      {hLate > 0 && <rect x={x} y={(curY -= hLate)} width={barW} height={hLate} rx={2} fill="#f59e0b" />}
                      {hHalf > 0 && <rect x={x} y={(curY -= hHalf)} width={barW} height={hHalf} rx={2} fill="#38bdf8" />}
                      {hAway > 0 && <rect x={x} y={(curY -= hAway)} width={barW} height={hAway} rx={2} fill="#fb7185" />}
                      <text x={x + barW / 2} y="164" textAnchor="middle" fontSize="8.5" fill="#64748b" fontWeight="700">
                        {d.day}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">No daily attendance logs for {month} yet.</div>
          )}
        </div>

        {/* Status Distribution Donut */}
        <div className="erp-card p-4">
          <h3 className="text-sm font-extrabold text-slate-900 mb-3">Status Distribution</h3>
          <div className="flex items-center gap-4">
            <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0">
              <circle cx="60" cy="60" r="46" fill="none" stroke="#f1f5f9" strokeWidth="14" />
              {donutArcs.map((arc) => (
                <circle
                  key={arc.label}
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke={arc.color}
                  strokeWidth="14"
                  strokeDasharray={`${arc.len} ${arc.c}`}
                  strokeDashoffset={arc.dashOffset}
                  transform="rotate(-90 60 60)"
                />
              ))}
              <text x="60" y="58" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0f172a">
                {avgAttendance}%
              </text>
              <text x="60" y="70" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#64748b">
                ATTENDANCE
              </text>
            </svg>
            <div className="flex-1 space-y-1.5 text-[11px]">
              {dist.segments.map((seg) => (
                <div key={seg.label} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-600 font-semibold truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                    {seg.label}
                  </span>
                  <span className="font-extrabold text-slate-900 shrink-0">
                    {seg.value} <span className="text-[10px] text-slate-400 font-semibold">({seg.pct}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Department Comparison + Punctuality Leaderboard + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Department Benchmarks */}
        <div className="erp-card p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-indigo-600" /> Department Benchmarks
          </h3>
          <div className="space-y-3">
            {deptStats.map((d) => (
              <div key={d.dept} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    {d.dept} <span className="text-[10px] text-slate-400">({d.count})</span>
                  </span>
                  <span className="font-black text-indigo-700">
                    {d.avgAtt}% • {d.avgHrs}h/d
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      d.avgAtt >= 90 ? 'bg-emerald-500' : d.avgAtt >= 75 ? 'bg-amber-500' : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, d.avgAtt)}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-400">
                  Late marks: {d.lateSum} • Overtime logged: {d.otSum.toFixed(1)}h
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Punctuality Leaderboard */}
        <div className="erp-card p-4 space-y-2.5">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-500" /> Punctuality Leaderboard
          </h3>
          <div className="divide-y divide-slate-100">
            {topPunctual.map((r, i) => {
              const emp = empById.get(r.employeeId);
              return (
                <button
                  key={r.employeeId}
                  type="button"
                  onClick={() => emp && onOpenProfile(emp)}
                  className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 px-1.5 rounded-lg transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                        i === 0
                          ? 'bg-amber-100 text-amber-700'
                          : i === 1
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      #{i + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{r.employeeName}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {r.department} • {r.totalWorkHours}h • {r.lateDays} late
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-black text-emerald-700 shrink-0">{r.attendancePercent}%</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Late / Absenteeism Risk Alerts */}
        <div className="erp-card p-4 space-y-2.5">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500" /> Punctuality &amp; Risk Alerts
          </h3>
          {riskAlerts.length > 0 ? (
            <div className="space-y-2">
              {riskAlerts.map((r) => {
                const emp = empById.get(r.employeeId);
                return (
                  <button
                    key={r.employeeId}
                    type="button"
                    onClick={() => emp && onOpenProfile(emp)}
                    className="w-full p-2.5 rounded-xl bg-rose-50/70 hover:bg-rose-50 border border-rose-200/80 text-left transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-rose-900">{r.employeeName}</span>
                      <span className="text-[11px] font-black text-rose-700">{r.attendancePercent}%</span>
                    </div>
                    <p className="text-[10.5px] text-rose-700/90 mt-0.5">
                      {r.lateDays} late marks ({r.totalLateMinutes}m) • {r.absentDays} absent • LOP: {r.lopDays}d
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="p-6 text-center rounded-xl bg-emerald-50/60 border border-emerald-200/70">
              <p className="text-xs font-extrabold text-emerald-800">Zero Attendance Alerts!</p>
              <p className="text-[11px] text-emerald-600 mt-0.5">All staff are maintaining healthy punctuality.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
