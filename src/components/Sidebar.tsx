import React from 'react';
import { LayoutDashboard, Users, UserCheck, Package, Wrench, FileText, ShoppingCart, CreditCard, Wallet, Receipt, PieChart, ShieldCheck, Settings, Layers, FolderTree, Landmark, X } from 'lucide-react';

interface SidebarProps {
  activeModule: string;
  setActiveModule: (mod: string) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export default function Sidebar({ activeModule, setActiveModule, mobileOpen, setMobileOpen }: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'sales', label: 'Sales & Invoicing', icon: FileText },
    { id: 'purchases', label: 'Purchases', icon: ShoppingCart },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'suppliers', label: 'Suppliers', icon: UserCheck },
    { id: 'products', label: 'Products & Stock', icon: Package },
    { id: 'services', label: 'Services Catalog', icon: Wrench },
    { id: 'payments', label: 'Payments & Receipts', icon: CreditCard },
    { id: 'cashbook', label: 'Cash Book & Accounts', icon: Landmark },
    { id: 'expenses', label: 'Income & Expenses', icon: Wallet },
    { id: 'gst', label: 'GST Reports & Tax', icon: Receipt },
    { id: 'inventory', label: 'Inventory Movements', icon: Layers },
    { id: 'staff', label: 'Staff & Payroll', icon: FolderTree },
    { id: 'reports', label: 'Financial Reports', icon: PieChart },
    { id: 'audit-logs', label: 'Security Audit Logs', icon: ShieldCheck },
    { id: 'settings', label: 'Business Settings', icon: Settings },
  ];

  return (
    <>
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-xs"
        />
      )}

      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-slate-900 text-slate-300 flex flex-col h-screen
        border-r border-slate-800 shadow-2xl transition-transform duration-300
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-black flex items-center justify-center shadow-lg shadow-blue-600/30">
              BZ
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-wide">BizERP Pro</h1>
              <p className="text-[10px] text-teal-400 font-medium">Enterprise MERN Suite</p>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-slate-400 hover:text-white lg:hidden rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto custom-scrollbar">
          {menuItems.map(item => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveModule(item.id); setMobileOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <div className="bg-slate-800/50 p-2.5 rounded-xl border border-slate-700/50 text-[11px]">
            <p className="text-slate-400 font-medium">Financial Year</p>
            <p className="text-white font-bold mt-0.5">2026 - 2027 (INR ₹)</p>
          </div>
        </div>
      </aside>
    </>
  );
}
