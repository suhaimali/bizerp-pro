import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { DashboardStats } from '../types';
import { formatINR, formatDate } from '../utils/format';
import { getStoredUser, hasAnyPermission, hasPermission } from '../utils/rbac';
import PageLoader from './PageLoader';
import { useUI } from './ToastContext';
import {
  TrendingUp, DollarSign, Users, UserCheck, Package, AlertTriangle,
  Plus, ShoppingCart, CreditCard, RefreshCw, ArrowRight, Landmark, CalendarCheck2, Truck
} from 'lucide-react';

interface DashboardProps {
  onNavigate?: (module: string) => void;
}

export default function Dashboard({ onNavigate }: DashboardProps) {
  const { notify } = useUI();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadStats = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    const startedAt = Date.now();
    try {
      const data = await api.getDashboardStats();
      if (isManualRefresh) {
        const elapsed = Date.now() - startedAt;
        if (elapsed < 320) {
          await new Promise((r) => setTimeout(r, 320 - elapsed));
        }
      }
      setStats(data);
      setLastUpdated(new Date());
      if (isManualRefresh) {
        notify('Dashboard refreshed with latest data', 'success');
      }
    } catch (err: any) {
      console.error('Failed to load dashboard stats:', err);
      if (isManualRefresh) {
        notify(err?.message || 'Failed to refresh dashboard metrics', 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  if (loading) {
    return <PageLoader label="dashboard overview" variant="dashboard" />;
  }

  if (!stats) {
    return (
      <div className="p-10 text-center">
        <p className="text-slate-600 font-semibold text-sm">Could not load dashboard metrics.</p>
        <button onClick={() => loadStats()} className="mt-3 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold">
          Retry
        </button>
      </div>
    );
  }

  const go = (mod: string) => onNavigate && onNavigate(mod);
  const currentUser = getStoredUser();
  const canSales = hasPermission(currentUser, 'sales', 'view');
  const canCreateSale = hasPermission(currentUser, 'sales', 'create');
  const canPurchases = hasPermission(currentUser, 'purchases', 'view');
  const canCreatePurchase = hasPermission(currentUser, 'purchases', 'create');
  const canFinance = hasPermission(currentUser, 'reports', 'view');
  const canAccounts = hasPermission(currentUser, 'accounts', 'view');
  const canCustomers = hasPermission(currentUser, 'customers', 'view');
  const canSuppliers = hasPermission(currentUser, 'suppliers', 'view');
  const canProducts = hasAnyPermission(currentUser, [['products', 'view'], ['inventory', 'view']]);
  const canPayments = hasPermission(currentUser, 'payments', 'view');
  const canFleet = hasPermission(currentUser, 'vehicles', 'view');
  const canAttendance = hasAnyPermission(currentUser, [['attendance', 'view'], ['staff', 'view']]);

  const totalLiquidity = (stats.cashInHand || 0) + (stats.bankBalance || 0) + (stats.onlinePaymentBalance || 0);
  const netMargin = stats.totalRevenue > 0 ? ((stats.netProfit / stats.totalRevenue) * 100).toFixed(1) : '0.0';

  const fmtMonth = (ym: string) => {
    const [yr, mo] = (ym || '').split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const idx = parseInt(mo, 10) - 1;
    return idx >= 0 && idx < 12 ? `${names[idx]} '${yr.slice(-2)}` : ym;
  };

  const fmtShort = (n: number) => {
    if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `₹${Math.round(n / 1000)}k`;
    return `₹${Math.round(n)}`;
  };

  // Smooth SVG spline/area chart coordinates
  const monthly = stats.monthlySales || [];
  const total6M = monthly.reduce((s, m) => s + m.totalSales, 0);
  const avgMonthly = monthly.length ? total6M / monthly.length : 0;
  const peakMonth = monthly.reduce((best, m) => (m.totalSales > (best?.totalSales || 0) ? m : best), monthly[0]);

  const rawMax = Math.max(...monthly.map((m) => m.totalSales), 1000);
  const niceMax = Math.ceil((rawMax * 1.18) / 10000) * 10000;
  const chartW = 640;
  const chartH = 204;
  const padL = 56;
  const padR = 24;
  const padT = 24;
  const padB = 34;
  const insetX = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const points = monthly.map((m, i) => {
    const usableW = Math.max(plotW - insetX * 2, 1);
    const x = monthly.length <= 1 ? padL + plotW / 2 : padL + insetX + (i / (monthly.length - 1)) * usableW;
    const y = padT + plotH - (m.totalSales / niceMax) * plotH;
    return { ...m, x, y };
  });

  // Smooth cubic bezier curve path
  const buildSmoothPath = (pts: typeof points) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(points);
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
    : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: niceMax * t,
    y: padT + plotH - t * plotH
  }));

  const treasuryRows = [
    { label: 'Bank Accounts', val: stats.bankBalance, bar: 'bg-indigo-600', dot: 'bg-indigo-600' },
    { label: 'Cash in Hand', val: stats.cashInHand, bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
    { label: 'UPI / Online', val: stats.onlinePaymentBalance, bar: 'bg-sky-500', dot: 'bg-sky-500' }
  ];

  const showTreasury = canAccounts;
  const showDirPanel = canCustomers || canSuppliers || canProducts || canFleet;
  const showLowStock = canProducts && Boolean(stats.lowStockList && stats.lowStockList.length > 0);
  const showRightPanel = showTreasury || showDirPanel || showLowStock;
  const pairPurchasesWithRight = !canSales && showRightPanel && canPurchases;
  const isFullWidthRight = !canSales && !pairPurchasesWithRight;

  const dirCount = [
    canCustomers,
    canSuppliers,
    canProducts,
    canFleet && Boolean(stats.fleetSummary)
  ].filter(Boolean).length;
  const dirGridClass =
    dirCount <= 1
      ? 'grid-cols-1'
      : dirCount === 2
      ? 'grid-cols-2'
      : dirCount === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : isFullWidthRight
      ? 'grid-cols-2 sm:grid-cols-4'
      : 'grid-cols-2';

  const recentPurchasesCard = canPurchases ? (
    <div
      className={`${
        pairPurchasesWithRight ? 'xl:col-span-7' : ''
      } bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden flex flex-col`}
    >
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-slate-900">Recent Purchase Bills</h3>
        <button onClick={() => go('purchases')} className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
          Manage <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto flex-1">
        <table className="w-full text-left text-xs min-w-[430px]">
          <thead className="bg-slate-50/80 text-[10.5px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Purchase #</th>
              <th className="py-2.5 px-4 font-semibold">Supplier</th>
              <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
              <th className="py-2.5 px-4 font-semibold text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {stats.recentPurchases.map((p) => (
              <tr key={p._id} onClick={() => go('purchases')} className="hover:bg-slate-50/80 cursor-pointer transition">
                <td className="py-2.5 px-4">
                  <span className="font-bold text-slate-800 block">{p.purchaseInvoiceNumber}</span>
                  <span className="text-[10px] text-slate-400">{formatDate(p.purchaseDate)}</span>
                </td>
                <td className="py-2.5 px-4 font-semibold text-slate-700">{p.supplierName}</td>
                <td className="py-2.5 px-4 font-bold text-slate-900 text-right tabular-nums">{formatINR(p.grandTotal)}</td>
                <td className="py-2.5 px-4 text-right">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    p.paymentStatus === 'Paid'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70'
                      : p.paymentStatus === 'Partial'
                      ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70'
                      : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/70'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      p.paymentStatus === 'Paid' ? 'bg-emerald-500' : p.paymentStatus === 'Partial' ? 'bg-amber-500' : 'bg-rose-500'
                    }`} />
                    {p.paymentStatus}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  ) : null;

  const showRow1Fleet = canFleet && Boolean(stats.fleetSummary) && !canFinance && !canSales;
  const showStripFleet = canFleet && Boolean(stats.fleetSummary) && !showRow1Fleet;
  const showRow1Revenue = canSales || canFinance;
  const showRow1Profit = canFinance;
  const showRow1Liquidity = canAccounts;
  const showRow1Receivables = canSales || canPurchases || canCustomers || canSuppliers || canFinance;
  const showRow1Products = canProducts && !canFinance;
  const row1Count = [
    showRow1Revenue,
    showRow1Profit,
    showRow1Liquidity,
    showRow1Receivables,
    showRow1Products,
    showRow1Fleet
  ].filter(Boolean).length;
  const row1GridClass =
    row1Count <= 1
      ? 'grid-cols-1'
      : row1Count === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : row1Count === 3
      ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4';
  const showAttendanceBlock = Boolean(stats.attendanceToday) || canAttendance;

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const todayLabel = now.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const displayName = currentUser?.name?.trim() || 'Admin';

  return (
    <div className="p-3.5 sm:p-5 space-y-4 w-full">
      {/* Simple Header & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight leading-tight">
            {greeting}, {displayName}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">{todayLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {canCreateSale && (
            <button
              onClick={() => go('sales')}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs shadow-indigo-600/20 transition"
            >
              <Plus className="w-3.5 h-3.5" /> New Invoice
            </button>
          )}
          {canCreatePurchase && (
            <button
              onClick={() => go('purchases')}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <ShoppingCart className="w-3.5 h-3.5 text-slate-400" /> Purchase
            </button>
          )}
          {canProducts && (
            <button
              onClick={() => go('products')}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Package className="w-3.5 h-3.5 text-slate-400" /> Stock
            </button>
          )}
          {canFleet && (
            <button
              onClick={() => go('vehicles')}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Truck className="w-3.5 h-3.5 text-indigo-500" /> Fleet
            </button>
          )}
          {canPayments && (
            <button
              onClick={() => go('payments')}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <CreditCard className="w-3.5 h-3.5 text-slate-400" /> Payment
            </button>
          )}
          {canAttendance && (
            <button
              onClick={() => go('attendance')}
              className="px-3 py-1.5 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200/90 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <CalendarCheck2 className="w-3.5 h-3.5 text-indigo-600" /> Attendance
            </button>
          )}
          <button
            type="button"
            onClick={() => loadStats(true)}
            disabled={refreshing}
            className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200/90 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-60"
            title={
              lastUpdated
                ? `Last synced at ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : 'Refresh dashboard metrics'
            }
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-600' : 'text-slate-400'}`} />
            <span className="hidden sm:inline">{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Row 1: Role-Permitted Executive / Operational KPI Cards (Dynamic Balanced Grid — Zero Orphan Spaces) */}
      {row1Count > 0 && (
      <div className={`grid ${row1GridClass} gap-3.5`}>
        {showRow1Revenue && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-slate-500">{canFinance ? 'Total Revenue' : 'Total Sales'}</span>
                <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight tabular-nums">
                  {formatINR(canFinance ? stats.totalRevenue : stats.totalSales)}
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Sales <strong className="text-slate-700 font-semibold">{formatINR(stats.totalSales)}</strong></span>
              {(canPurchases || canFinance) && (
                <span>Purchases <strong className="text-slate-700 font-semibold">{formatINR(stats.totalPurchases)}</strong></span>
              )}
            </div>
          </div>
        )}

        {showRow1Profit && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-slate-500">Net Profit</span>
                <p className={`text-2xl font-extrabold mt-1 tracking-tight tabular-nums ${stats.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {formatINR(stats.netProfit)}
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <DollarSign className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Margin <strong className="text-emerald-700 font-semibold">{netMargin}%</strong></span>
              <span>Expenses <strong className="text-slate-700 font-semibold">{formatINR(stats.totalExpenses)}</strong></span>
            </div>
          </div>
        )}

        {showRow1Liquidity && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-slate-500">Total Liquidity</span>
                <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight tabular-nums">
                  {formatINR(totalLiquidity)}
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Bank <strong className="text-slate-700 font-semibold">{formatINR(stats.bankBalance)}</strong></span>
              <span>Cash <strong className="text-slate-700 font-semibold">{formatINR(stats.cashInHand)}</strong></span>
            </div>
          </div>
        )}

        {showRow1Receivables && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-slate-500">
                  {canSales || canCustomers || canFinance ? 'Receivables' : 'Supplier Payables'}
                </span>
                <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight tabular-nums">
                  {formatINR(canSales || canCustomers || canFinance ? stats.customerOutstanding : stats.supplierOutstanding)}
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              {(canPurchases || canSuppliers || canFinance) && (
                <span>Payable <strong className="text-slate-700 font-semibold">{formatINR(stats.supplierOutstanding)}</strong></span>
              )}
              {canProducts && (
                <span className={stats.lowStockProducts > 0 ? 'text-rose-600 font-semibold' : 'font-semibold text-slate-700'}>
                  {stats.lowStockProducts} Low Stock
                </span>
              )}
            </div>
          </div>
        )}

        {showRow1Products && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-slate-500">Product Catalog</span>
                <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight tabular-nums">{stats.totalProducts}</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Low Stock <strong className={stats.lowStockProducts > 0 ? 'text-rose-600' : 'text-slate-700'}>{stats.lowStockProducts}</strong></span>
              <button type="button" onClick={() => go('inventory')} className="font-bold text-indigo-600 hover:underline">
                Movements →
              </button>
            </div>
          </div>
        )}

        {showRow1Fleet && stats.fleetSummary && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold text-slate-500">Vehicles &amp; Fleet</span>
                <p className="text-2xl font-extrabold text-slate-900 mt-1 tracking-tight tabular-nums">{stats.fleetSummary.totalVehicles}</p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>On Trip <strong className="text-indigo-600">{stats.fleetSummary.onTrip}</strong> · Ready <strong className="text-emerald-700">{stats.fleetSummary.active}</strong></span>
              <button type="button" onClick={() => go('vehicles')} className="font-bold text-indigo-600 hover:underline">
                Open Fleet →
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Row 1.5: Balanced Attendance Strip + Live Fleet Strip Side-by-Side (No Orphan Cards) */}
      {(showAttendanceBlock || showStripFleet) && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
          {stats.attendanceToday ? (
            <div className={`${showStripFleet ? 'xl:col-span-8' : 'xl:col-span-12'} bg-white rounded-2xl border border-slate-200/80 px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-3`}>
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CalendarCheck2 className="w-4.5 h-4.5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-extrabold text-slate-900">Today&apos;s Staff Attendance</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {stats.attendanceToday.attendanceRate}% Turnout
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {stats.attendanceToday.totalActive} active staff • Date: {stats.attendanceToday.date}
                    {((stats.pendingLeavesCount || 0) + (stats.pendingRegularizationsCount || 0)) > 0 && (
                      <span className="ml-2 font-bold text-amber-600">
                        • {(stats.pendingLeavesCount || 0) + (stats.pendingRegularizationsCount || 0)} pending approvals
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                  Present: {stats.attendanceToday.present}
                </span>
                <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200/70">
                  Late: {stats.attendanceToday.late}
                </span>
                <span className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                  WFH / Field: {stats.attendanceToday.wfh + stats.attendanceToday.onDuty}
                </span>
                <span className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200/70">
                  Absent/Leave: {stats.attendanceToday.onLeave + stats.attendanceToday.absent}
                </span>
                {stats.attendanceToday.unmarked > 0 && (
                  <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
                    Unmarked: {stats.attendanceToday.unmarked}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => go('attendance')}
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
                >
                  Open Register <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ) : canAttendance ? (
            <div className={`${showStripFleet ? 'xl:col-span-7' : 'xl:col-span-12'} bg-white rounded-2xl border border-slate-200/80 px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-3`}>
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <CalendarCheck2 className="w-4.5 h-4.5" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">Staff Self-Service Attendance Portal</h3>
                  <p className="text-[11px] text-slate-500">Clock in/out with work mode, view monthly card &amp; apply for leave</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => go('attendance')}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
              >
                Open My Attendance <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          {showStripFleet && stats.fleetSummary && (
            <div className={`${showAttendanceBlock ? (stats.attendanceToday ? 'xl:col-span-4' : 'xl:col-span-5') : 'xl:col-span-12'} bg-white rounded-2xl border border-slate-200/80 px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-wrap items-center justify-between gap-3`}>
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                  <Truck className="w-4.5 h-4.5" />
                </span>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    Vehicles &amp; Fleet ({stats.fleetSummary.totalVehicles})
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Ready <strong className="text-emerald-700">{stats.fleetSummary.active}</strong> · On Trip{' '}
                    <strong className="text-indigo-600">{stats.fleetSummary.onTrip}</strong> · Service{' '}
                    <strong className="text-amber-700">{stats.fleetSummary.maintenance}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => go('vehicles')}
                className="px-3 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg text-[11px] font-bold flex items-center gap-1 transition"
              >
                Open Fleet <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Row 2: Sales Trend Chart + Role-Permitted Operations / Treasury Panel */}
      {(canSales || showRightPanel) && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {canSales && (
            <div className={`${showRightPanel ? 'xl:col-span-8' : 'xl:col-span-12'} bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col gap-3`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Monthly Sales Trend</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                GST billed revenue over the last {monthly.length || 6} months
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[9.5px] font-bold text-slate-400 uppercase block leading-none">6M Total</span>
                <span className="font-extrabold text-slate-900 tabular-nums mt-0.5 block">{formatINR(total6M)}</span>
              </div>
              <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-100">
                <span className="text-[9.5px] font-bold text-slate-400 uppercase block leading-none">Monthly Avg</span>
                <span className="font-extrabold text-indigo-600 tabular-nums mt-0.5 block">{formatINR(avgMonthly)}</span>
              </div>
              {peakMonth && (
                <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                  <span className="text-[9.5px] font-bold text-emerald-600 uppercase block leading-none">
                    Peak · {fmtMonth(peakMonth._id)}
                  </span>
                  <span className="font-extrabold text-emerald-700 tabular-nums mt-0.5 block">
                    {formatINR(peakMonth.totalSales)}
                  </span>
                </div>
              )}
              <button
                onClick={() => go('sales')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 ml-1"
              >
                Invoices <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {points.length > 0 ? (
            <div className="w-full flex-1 flex items-center">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-auto max-h-[268px] select-none"
                role="img"
                aria-label="Monthly sales trend chart"
              >
                <defs>
                  <linearGradient id="salesAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {yTicks.map((t, idx) => (
                  <g key={idx}>
                    <line
                      x1={padL}
                      y1={t.y}
                      x2={chartW - padR}
                      y2={t.y}
                      stroke={idx === 0 ? '#cbd5e1' : '#eef2f6'}
                      strokeDasharray={idx === 0 ? undefined : '4 4'}
                      strokeWidth="1"
                    />
                    <text x={padL - 8} y={t.y + 3.5} textAnchor="end" fill="#94a3b8" fontSize="10" fontWeight="600">
                      {fmtShort(t.val)}
                    </text>
                  </g>
                ))}

                <path d={areaPath} fill="url(#salesAreaFill)" />
                <path d={linePath} fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                {points.map((p) => (
                  <g key={p._id}>
                    <circle cx={p.x} cy={p.y} r="4.5" fill="#ffffff" stroke="#4f46e5" strokeWidth="2.5">
                      <title>{`${fmtMonth(p._id)}: ${formatINR(p.totalSales)} (${p.count} invoices)`}</title>
                    </circle>
                    <text x={p.x} y={p.y - 11} textAnchor="middle" fill="#1e293b" fontSize="10.5" fontWeight="700">
                      {formatINR(p.totalSales)}
                    </text>
                    <text x={p.x} y={chartH - 12} textAnchor="middle" fill="#64748b" fontSize="10.5" fontWeight="600">
                      {fmtMonth(p._id)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500">No sales recorded yet.</div>
          )}
        </div>
          )}

        {/* Right: Role-Scoped Treasury Breakdown + Directory + Low Stock */}
        {showRightPanel && (
        <div className={`${canSales ? 'xl:col-span-4' : pairPurchasesWithRight ? 'xl:col-span-5' : 'xl:col-span-12'} bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex flex-col gap-3.5`}>
          {showTreasury && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold text-slate-900">Treasury Breakdown</h3>
              {canAccounts && (
                <button onClick={() => go('accounts')} className="text-[11px] font-semibold text-indigo-600 hover:underline">
                  Accounts →
                </button>
              )}
            </div>

            {/* Unified Segmented Liquidity Bar */}
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex gap-0.5 mb-3">
              {treasuryRows.map((row) => {
                const pct = totalLiquidity > 0 && row.val > 0 ? Math.max(2, Math.round((row.val / totalLiquidity) * 100)) : 0;
                return <div key={row.label} className={`h-full ${row.bar}`} style={{ width: `${pct}%` }} />;
              })}
            </div>

            <div className="space-y-2 text-xs">
              {treasuryRows.map((row) => {
                const pct = totalLiquidity > 0 ? Math.round((row.val / totalLiquidity) * 100) : 0;
                return (
                  <div key={row.label} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-medium text-slate-600">
                      <span className={`w-2 h-2 rounded-full ${row.dot}`} />
                      {row.label}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold text-slate-400">{pct}%</span>
                      <span className="font-bold text-slate-900 tabular-nums">{formatINR(row.val)}</span>
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Net Liquid Funds</span>
              <span className="font-extrabold text-slate-900 tabular-nums">{formatINR(totalLiquidity)}</span>
            </div>
          </div>
          )}

          {/* Directory Mini Counters */}
          {showDirPanel && (
          <div className={`grid ${dirGridClass} gap-2 ${showTreasury ? 'pt-3 border-t border-slate-100' : ''}`}>
            {canCustomers && (
              <button
                onClick={() => go('customers')}
                className="p-2.5 rounded-xl bg-slate-50/90 hover:bg-indigo-50/70 border border-slate-200/60 text-center transition"
              >
                <Users className="w-3.5 h-3.5 text-slate-500 mx-auto mb-1" />
                <p className="text-sm font-extrabold text-slate-900 leading-none tabular-nums">{stats.totalCustomers}</p>
                <p className="text-[10px] font-medium text-slate-500 mt-1">Customers</p>
              </button>
            )}
            {canSuppliers && (
              <button
                onClick={() => go('suppliers')}
                className="p-2.5 rounded-xl bg-slate-50/90 hover:bg-indigo-50/70 border border-slate-200/60 text-center transition"
              >
                <UserCheck className="w-3.5 h-3.5 text-slate-500 mx-auto mb-1" />
                <p className="text-sm font-extrabold text-slate-900 leading-none tabular-nums">{stats.totalSuppliers}</p>
                <p className="text-[10px] font-medium text-slate-500 mt-1">Suppliers</p>
              </button>
            )}
            {canProducts && (
              <button
                onClick={() => go('products')}
                className="p-2.5 rounded-xl bg-slate-50/90 hover:bg-indigo-50/70 border border-slate-200/60 text-center transition"
              >
                <Package className="w-3.5 h-3.5 text-slate-500 mx-auto mb-1" />
                <p className="text-sm font-extrabold text-slate-900 leading-none tabular-nums">{stats.totalProducts}</p>
                <p className="text-[10px] font-medium text-slate-500 mt-1">Products</p>
              </button>
            )}
            {canFleet && stats.fleetSummary && (
              <button
                onClick={() => go('vehicles')}
                className="p-2.5 rounded-xl bg-sky-50/80 hover:bg-sky-100/70 border border-sky-200/60 text-center transition"
              >
                <Truck className="w-3.5 h-3.5 text-sky-600 mx-auto mb-1" />
                <p className="text-sm font-extrabold text-slate-900 leading-none tabular-nums">{stats.fleetSummary.totalVehicles}</p>
                <p className="text-[10px] font-medium text-slate-600 mt-1">Vehicles ({stats.fleetSummary.activeTrips} trips)</p>
              </button>
            )}
          </div>
          )}

          {/* Bottom Watchlist / Settlement Footer (eliminates trailing whitespace when paired with chart or purchases) */}
          {showLowStock && stats.lowStockList ? (
            <div className="mt-auto p-3 rounded-xl bg-amber-50/70 border border-amber-200/70">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Low Stock Alert
                </span>
                <button onClick={() => go('products')} className="text-[10.5px] font-semibold text-amber-700 hover:underline">
                  Restock →
                </button>
              </div>
              <div className="space-y-1">
                {stats.lowStockList.slice(0, 3).map((item) => (
                  <div key={item._id} className="flex items-center justify-between text-[11px]">
                    <span className="text-amber-950 font-medium truncate pr-2">{item.name}</span>
                    <span className="font-bold text-rose-600 shrink-0 tabular-nums">{item.currentStock} {item.unit}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (canSales || canPurchases || canFinance) ? (
            <div className="mt-auto p-3 rounded-xl bg-slate-50/90 border border-slate-200/70 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-700">Settlement Watch</span>
                {(canPayments || canFinance) && (
                  <button onClick={() => go(canPayments ? 'payments' : 'reports')} className="text-[10.5px] font-semibold text-indigo-600 hover:underline">
                    View Ledger →
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span>Unpaid Invoices</span>
                <span className="font-bold text-amber-700 tabular-nums">{stats.unpaidSalesCount} pending</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span>Receivable vs Payable</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatINR(stats.customerOutstanding)} / {formatINR(stats.supplierOutstanding)}
                </span>
              </div>
            </div>
          ) : null}
        </div>
        )}

        {pairPurchasesWithRight && recentPurchasesCard}
      </div>
      )}

      {/* Row 3: Role-Permitted Recent Sales & Purchases */}
      {(canSales || (canPurchases && !pairPurchasesWithRight)) && (
      <div className={`grid grid-cols-1 ${canSales && canPurchases ? 'xl:grid-cols-2' : ''} gap-4`}>
        {canSales && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">Recent Sales Invoices</h3>
            <button onClick={() => go('sales')} className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[430px]">
              <thead className="bg-slate-50/80 text-[10.5px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Invoice #</th>
                  <th className="py-2.5 px-4 font-semibold">Customer</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Amount</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recentSales.map((s) => (
                  <tr key={s._id} onClick={() => go('sales')} className="hover:bg-slate-50/80 cursor-pointer transition">
                    <td className="py-2.5 px-4">
                      <span className="font-bold text-indigo-600 block">{s.invoiceNumber}</span>
                      <span className="text-[10px] text-slate-400">{formatDate(s.invoiceDate)}</span>
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-slate-800">{s.customerName}</td>
                    <td className="py-2.5 px-4 font-bold text-slate-900 text-right tabular-nums">{formatINR(s.grandTotal)}</td>
                    <td className="py-2.5 px-4 text-right">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        s.paymentStatus === 'Paid'
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70'
                          : s.paymentStatus === 'Partial'
                          ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70'
                          : 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/70'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${
                          s.paymentStatus === 'Paid' ? 'bg-emerald-500' : s.paymentStatus === 'Partial' ? 'bg-amber-500' : 'bg-rose-500'
                        }`} />
                        {s.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {canPurchases && !pairPurchasesWithRight && recentPurchasesCard}
      </div>
      )}
    </div>
  );
}
