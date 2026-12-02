import React from 'react';
import {
  LayoutDashboard, Users, UserCheck, Package, Wrench, FileText, ShoppingCart,
  CreditCard, Wallet, Receipt, PieChart, ShieldCheck, Settings, Layers,
  FolderTree, Landmark, BookOpen, X, UserCog, Truck, ChevronRight, CalendarCheck2
} from 'lucide-react';
import AppLogo from './AppLogo';
import { User } from '../types';
import { canAccessModule } from '../utils/rbac';

interface SidebarProps {
  user?: User | null;
  activeModule: string;
  setActiveModule: (mod: string) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  collapsed: boolean;
}

const MENU_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'sales', label: 'Sales & Invoicing', icon: FileText },
  { id: 'purchases', label: 'Purchases', icon: ShoppingCart },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'suppliers', label: 'Suppliers', icon: UserCheck },
  { id: 'products', label: 'Products & Stock', icon: Package },
  { id: 'services', label: 'Services Catalog', icon: Wrench },
  { id: 'vehicles', label: 'Vehicles & Fleet', icon: Truck },
  { id: 'payments', label: 'Payments & Receipts', icon: CreditCard },
  { id: 'accounts', label: 'Bank Accounts', icon: Landmark },
  { id: 'cashbook', label: 'Cash Book', icon: BookOpen },
  { id: 'expenses', label: 'Income & Expenses', icon: Wallet },
  { id: 'gst', label: 'GST Reports & Tax', icon: Receipt },
  { id: 'inventory', label: 'Stock Movements', icon: Layers },
  { id: 'staff', label: 'Staff & Payroll', icon: FolderTree },
  { id: 'attendance', label: 'Staff Attendance', icon: CalendarCheck2 },
  { id: 'team-users', label: 'Team & Users', icon: UserCog },
  { id: 'reports', label: 'Financial Reports', icon: PieChart },
  { id: 'audit-logs', label: 'Audit Logs', icon: ShieldCheck }
];

export default function Sidebar({
  user,
  activeModule,
  setActiveModule,
  mobileOpen,
  setMobileOpen,
  collapsed
}: SidebarProps) {
  const visibleMenuItems = MENU_ITEMS.filter((item) => !user || canAccessModule(user, item.id));
  const canViewSettings = !user || canAccessModule(user, 'settings');
  const handleSelect = (id: string) => {
    setActiveModule(id);
    setMobileOpen(false);
  };

  const renderItem = (
    item: { id: string; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }
  ) => {
    const Icon = item.icon;
    const isActive = activeModule === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelect(item.id)}
        title={collapsed ? item.label : undefined}
        className={`group w-full flex items-center ${
          collapsed ? 'lg:justify-center lg:px-0 lg:w-10 lg:h-9 lg:mx-auto' : 'px-3'
        } gap-3 py-[4.5px] rounded-xl text-[13px] leading-5 transition-all duration-150 ${
          isActive
            ? 'bg-indigo-50 text-indigo-700 font-semibold ring-1 ring-inset ring-indigo-200/90 shadow-[0_1px_2px_rgba(79,70,229,0.08)]'
            : 'text-slate-600 font-medium hover:text-slate-900 hover:bg-slate-100/85'
        }`}
      >
        <Icon
          strokeWidth={isActive ? 2.15 : 1.8}
          className={`w-[16px] h-[16px] shrink-0 transition-colors ${
            isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-indigo-600'
          }`}
        />
        <span className={`truncate flex-1 text-left ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
        {isActive && !collapsed && (
          <ChevronRight className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
        )}
      </button>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-slate-900/35 z-40 lg:hidden backdrop-blur-[2px]"
        />
      )}

      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-50 no-print
          ${collapsed ? 'lg:w-[70px]' : 'lg:w-[244px]'} w-[268px] max-w-[85vw]
          bg-white text-slate-700 flex flex-col h-dvh
          border-r border-slate-200/85 shadow-2xl lg:shadow-none
          transition-all duration-200 ease-out shrink-0
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Top Brand Bar (Matches Navbar h-14 border line cleanly) */}
        <div className="h-14 px-4 border-b border-slate-200/75 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className={`flex items-center gap-2.5 text-left min-w-0 ${collapsed ? 'lg:mx-auto' : ''}`}
            title="BizERP Pro"
          >
            <AppLogo size="sm" />
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-[14.5px] font-black text-slate-900 tracking-tight truncate leading-none">
                  BizERP Pro
                </h1>
                <p className="text-[10.5px] font-semibold text-indigo-600 mt-1 truncate leading-none">
                  Business ERP Suite
                </p>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-900 lg:hidden rounded-xl hover:bg-slate-100 transition"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role-Filtered Clean Light Navigation */}
        <nav className="flex-1 min-h-0 px-3 py-2 flex flex-col gap-0.5 overflow-y-auto no-scrollbar">
          {visibleMenuItems.map((item) => renderItem(item))}
        </nav>

        {/* Pinned Clean Bottom Business Settings Anchor (Only if permitted) */}
        {canViewSettings && (
          <div className="px-3 py-2.5 border-t border-slate-100 bg-slate-50/60 shrink-0">
            {renderItem({ id: 'settings', label: 'Business Settings', icon: Settings })}
          </div>
        )}
      </aside>
    </>
  );
}
