import React, { useEffect, useRef, useState } from 'react';
import {
  Bell, LogOut, Menu, Settings as SettingsIcon,
  AlertTriangle, FileWarning, Users, CheckCheck, Sparkles, UserCog, ChevronDown
} from 'lucide-react';
import { api } from '../services/api';
import { DashboardStats } from '../types';
import AppLogo from './AppLogo';
import { formatINR } from '../utils/format';
import { canAccessModule, getRoleBadgeClass, hasAnyPermission } from '../utils/rbac';

interface NavbarProps {
  user: any;
  onLogout: () => void;
  activeModule: string;
  onNavigate: (module: string) => void;
  onToggleMobile: () => void;
  sidebarCollapsed: boolean;
  onToggleCollapse: () => void;
}

const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  sales: 'Sales & Invoicing',
  purchases: 'Purchases',
  customers: 'Customers',
  suppliers: 'Suppliers',
  products: 'Products & Stock',
  services: 'Services Catalog',
  payments: 'Payments & Receipts',
  accounts: 'Bank & Cash Accounts',
  cashbook: 'Cash Book',
  expenses: 'Income & Expenses',
  gst: 'GST & Filings',
  inventory: 'Stock Movements',
  vehicles: 'Vehicles & Fleet',
  staff: 'Staff & Payroll',
  attendance: 'Staff Attendance Management',
  'team-users': 'Team & Users',
  reports: 'Financial Reports',
  'audit-logs': 'Audit Logs',
  settings: 'Settings'
};

export default function Navbar({
  user,
  onLogout,
  activeModule,
  onNavigate,
  onToggleMobile,
  sidebarCollapsed,
  onToggleCollapse
}: NavbarProps) {
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifsRead, setNotifsRead] = useState(false);
  const [alertStats, setAlertStats] = useState<DashboardStats | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifs(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfileMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadAlerts = () => {
    if (user && !hasAnyPermission(user, [['dashboard', 'view'], ['reports', 'view']])) return;
    api.getDashboardStats().then(setAlertStats).catch(() => {});
  };

  useEffect(() => {
    loadAlerts();
  }, [activeModule, user?.role]);

  const allNotifications: Array<{ title: string; detail: string; module: string; tone: string }> = [];
  if (alertStats) {
    if ((alertStats.lowStockProducts || 0) > 0) {
      allNotifications.push({
        title: `${alertStats.lowStockProducts} Low Stock Item${alertStats.lowStockProducts > 1 ? 's' : ''}`,
        detail: alertStats.lowStockList?.[0]
          ? `${alertStats.lowStockList[0].name} (${alertStats.lowStockList[0].currentStock} left)`
          : 'Restock low inventory products',
        module: 'products',
        tone: 'text-rose-600 bg-rose-50'
      });
    }
    if ((alertStats.unpaidSalesCount || 0) > 0) {
      allNotifications.push({
        title: `${alertStats.unpaidSalesCount} Unpaid / Partial Invoices`,
        detail: `${formatINR(alertStats.customerOutstanding)} receivable balance`,
        module: 'sales',
        tone: 'text-amber-600 bg-amber-50'
      });
    }
    if ((alertStats.pendingSalariesCount || 0) > 0) {
      allNotifications.push({
        title: `${alertStats.pendingSalariesCount} Pending Payroll Slips`,
        detail: 'Review staff salary payouts',
        module: 'staff',
        tone: 'text-indigo-600 bg-indigo-50'
      });
    }
    const pendingAttApprovals =
      (alertStats.pendingLeavesCount || 0) + (alertStats.pendingRegularizationsCount || 0);
    if (pendingAttApprovals > 0) {
      allNotifications.push({
        title: `${pendingAttApprovals} Attendance Approval${pendingAttApprovals > 1 ? 's' : ''}`,
        detail: `${alertStats.pendingLeavesCount || 0} leave & ${alertStats.pendingRegularizationsCount || 0} regularization requests`,
        module: 'attendance',
        tone: 'text-emerald-700 bg-emerald-50'
      });
    }
  }
  const notifications = allNotifications.filter((n) => !user || canAccessModule(user, n.module));
  const unreadCount = notifsRead ? 0 : notifications.length;

  return (
    <header className="bg-white/95 backdrop-blur-xs border-b border-slate-200/80 px-3 sm:px-4 lg:px-5 sticky top-0 z-30 no-print shrink-0">
      <div className="h-14 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Sidebar Toggle + Clean Page Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onToggleMobile}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl lg:hidden transition"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>
          <div className="lg:hidden shrink-0">
            <AppLogo size="sm" />
          </div>
          <h2 className="text-[15px] font-extrabold text-slate-900 truncate tracking-tight">
            {MODULE_LABELS[activeModule] || activeModule}
          </h2>
        </div>

        {/* Right: Alerts, Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Notifications Bell */}
          <div ref={notifRef} className="relative">
            <button
              onClick={() => { setShowNotifs((v) => !v); loadAlerts(); }}
              className="relative p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition"
              aria-label="Notifications"
            >
              <Bell className="w-4.5 h-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {showNotifs && (
              <div className="absolute right-0 mt-1.5 w-72 sm:w-80 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-50">
                <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Alerts &amp; Reminders</span>
                  {notifications.length > 0 && (
                    <button onClick={() => setNotifsRead(true)} className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
                      <CheckCheck className="w-3.5 h-3.5" /> Mark read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {notifications.length > 0 ? (
                    notifications.map((n, idx) => (
                      <button
                        key={idx}
                        onClick={() => { onNavigate(n.module); setShowNotifs(false); }}
                        className="w-full p-3 text-left hover:bg-slate-50 flex items-start gap-2.5 transition"
                      >
                        <span className={`p-1.5 rounded-lg shrink-0 ${n.tone}`}>
                          {n.module === 'products' ? <AlertTriangle className="w-4 h-4" /> : n.module === 'sales' ? <FileWarning className="w-4 h-4" /> : <Users className="w-4 h-4" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800">{n.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{n.detail}</p>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="p-5 text-center">
                      <Sparkles className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
                      <p className="text-xs font-semibold text-slate-700">All caught up!</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile Dropdown */}
          <div ref={profileRef} className="relative pl-2 border-l border-slate-200/80">
            <button
              onClick={() => setShowProfileMenu((v) => !v)}
              className="flex items-center gap-2 p-1 pr-2 rounded-xl hover:bg-slate-100/80 transition"
            >
              <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-slate-800 leading-none">{user?.name || 'Admin'}</p>
                <p className="text-[10px] text-slate-400 mt-0.5 leading-none">{user?.role || 'Owner'}</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 top-11 w-56 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 z-50">
                <div className="px-3 py-2 border-b border-slate-100 space-y-1">
                  <p className="text-xs font-extrabold text-slate-900 truncate">{user?.name || 'Admin'}</p>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${getRoleBadgeClass(user?.role)}`}>
                      {user?.role || 'Owner'}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {user?.permissions?.includes('ALL') ? 'Full Access' : `${user?.permissions?.length || 0} rules`}
                    </span>
                  </div>
                </div>
                {(!user || canAccessModule(user, 'team-users')) && (
                  <button
                    onClick={() => { onNavigate('team-users'); setShowProfileMenu(false); }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2 mt-0.5"
                  >
                    <UserCog className="w-3.5 h-3.5" /> Team &amp; Roles
                  </button>
                )}
                {(!user || canAccessModule(user, 'settings')) && (
                  <button
                    onClick={() => { onNavigate('settings'); setShowProfileMenu(false); }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2"
                  >
                    <SettingsIcon className="w-3.5 h-3.5" /> Business Settings
                  </button>
                )}
                <div className="my-1 border-t border-slate-100" />
                <button
                  onClick={() => { setShowProfileMenu(false); onLogout(); }}
                  className="w-full px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
