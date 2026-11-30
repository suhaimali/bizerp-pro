import React from 'react';
import { Building2, Bell, Search, LogOut, Shield, Menu } from 'lucide-react';

interface NavbarProps {
  user: any;
  onLogout: () => void;
  activeModule: string;
  onToggleMobile: () => void;
}

export default function Navbar({ user, onLogout, activeModule, onToggleMobile }: NavbarProps) {
  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleMobile}
          className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg lg:hidden transition"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h2 className="text-base md:text-lg font-bold text-slate-800 dark:text-white capitalize flex items-center gap-2 truncate">
          <Building2 className="w-5 h-5 text-blue-600 hidden sm:block" />
          <span className="truncate">{activeModule === 'dashboard' ? 'Business Dashboard' : activeModule.replace('-', ' ')}</span>
        </h2>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative hidden md:block w-64">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            placeholder="Search invoices, products..."
            className="w-full pl-9 pr-4 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-800 dark:text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <button className="relative p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full animate-ping"></span>
        </button>

        <div className="flex items-center gap-3 pl-3 border-l border-slate-200 dark:border-slate-800">
          <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-sm shadow">
            {user?.name ? user.name.charAt(0) : 'A'}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-bold text-slate-800 dark:text-white">{user?.name || 'Administrator'}</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Shield className="w-3 h-3 text-teal-500" /> {user?.role || 'Business Owner'}
            </p>
          </div>

          <button
            onClick={onLogout}
            title="Logout"
            className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition ml-1"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
