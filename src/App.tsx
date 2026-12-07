import React, { useEffect, useState } from 'react';
import Login from './components/Login';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Sales from './components/Sales';
import Purchases from './components/Purchases';
import Customers from './components/Customers';
import Suppliers from './components/Suppliers';
import Products from './components/Products';
import Services from './components/Services';
import Payments from './components/Payments';
import BankAccounts from './components/BankAccounts';
import CashBook from './components/CashBook';
import Expenses from './components/Expenses';
import GST from './components/GST';
import Inventory from './components/Inventory';
import Vehicles from './components/Vehicles';
import Staff from './components/Staff';
import Attendance from './components/Attendance';
import TeamUsers from './components/TeamUsers';
import Reports from './components/Reports';
import AuditLogs from './components/AuditLogs';
import Settings from './components/Settings';
import { UIProvider, useUI } from './components/ToastContext';
import { api, clearTokens } from './services/api';
import {
  AUTH_REFRESH_EVENT,
  canAccessModule,
  getDefaultLandingModule,
  getFirstAllowedModule,
  getRoleBadgeClass
} from './utils/rbac';
import { Lock, ArrowRight } from 'lucide-react';

const VALID_MODULES = new Set([
  'dashboard', 'sales', 'purchases', 'customers', 'suppliers', 'products',
  'services', 'payments', 'accounts', 'cashbook', 'expenses', 'gst', 'inventory',
  'vehicles', 'staff', 'attendance', 'team-users', 'reports', 'audit-logs', 'settings'
]);

const MODULE_TITLES: Record<string, string> = {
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
  gst: 'GST Reports & Tax',
  inventory: 'Stock Movements',
  vehicles: 'Vehicles & Fleet',
  staff: 'Staff & Payroll',
  attendance: 'Staff Attendance',
  'team-users': 'Team & Users',
  reports: 'Financial Reports',
  'audit-logs': 'Audit Logs',
  settings: 'Business Settings'
};

function parseModuleFromLocation(
  pathname = window.location.pathname,
  search = window.location.search
): string | null {
  const segment = pathname.replace(/^\/+|\/+$/g, '').split('/')[0]?.toLowerCase() || '';
  if (segment && segment !== 'login' && VALID_MODULES.has(segment)) {
    return segment;
  }
  const queryMod = new URLSearchParams(search).get('module')?.toLowerCase() || '';
  if (queryMod && VALID_MODULES.has(queryMod)) {
    return queryMod;
  }
  return null;
}

function replaceUrlPath(targetPath: string) {
  if (`${window.location.pathname}${window.location.search}` !== targetPath) {
    window.history.replaceState(null, '', targetPath);
  }
}

function pushUrlPath(targetPath: string) {
  if (`${window.location.pathname}${window.location.search}` !== targetPath) {
    window.history.pushState(null, '', targetPath);
  }
}

function AppShell() {
  const { notify } = useUI();
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('bizerp_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [activeModule, setActiveModule] = useState(() => {
    const urlMod = parseModuleFromLocation();
    if (urlMod) {
      if (!localStorage.getItem('bizerp_user')) {
        sessionStorage.setItem('bizerp_post_login_module', urlMod);
      }
      return urlMod;
    }
    const saved = sessionStorage.getItem('bizerp_active_module');
    if (saved && VALID_MODULES.has(saved)) return saved;
    return getDefaultLandingModule(user);
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const navigateToModule = (mod: string) => {
    if (!VALID_MODULES.has(mod)) return;
    setActiveModule(mod);
    if (user) {
      pushUrlPath(`/${mod}`);
    }
  };

  // Keep browser URL bar (/login or /<module>) and tab title synchronized
  useEffect(() => {
    if (!user) {
      replaceUrlPath('/login');
      document.title = 'Sign In — BizERP Pro';
      return;
    }
    sessionStorage.setItem('bizerp_active_module', activeModule);
    const targetPath = `/${activeModule}`;
    replaceUrlPath(targetPath);
    const label = MODULE_TITLES[activeModule] || 'BizERP Pro';
    document.title = `${label} — BizERP Pro`;
  }, [user, activeModule]);

  // Handle Browser Back / Forward navigation
  useEffect(() => {
    const onPopState = () => {
      if (!user) {
        replaceUrlPath('/login');
        return;
      }
      const nextMod = parseModuleFromLocation();
      if (nextMod && VALID_MODULES.has(nextMod)) {
        setActiveModule(nextMod);
      } else {
        replaceUrlPath(`/${activeModule}`);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [user, activeModule]);

  // Sync live role & permission changes from server / dummyDb
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api
      .getMe()
      .then((me) => {
        if (cancelled) return;
        const { roleDetails: _rd, ...safeMe } = me;
        localStorage.setItem('bizerp_user', JSON.stringify(safeMe));
        setUser(safeMe);
      })
      .catch((err: any) => {
        if (cancelled) return;
        if (/inactive|suspended|required|expired/i.test(err?.message || '')) {
          clearTokens();
          setUser(null);
        }
      });

    const onRefresh = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (detail) {
        setUser(detail);
      } else {
        api
          .getMe()
          .then((me) => {
            const { roleDetails: _rd, ...safeMe } = me;
            localStorage.setItem('bizerp_user', JSON.stringify(safeMe));
            setUser(safeMe);
          })
          .catch(() => {});
      }
    };
    window.addEventListener(AUTH_REFRESH_EVENT, onRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_REFRESH_EVENT, onRefresh);
    };
  }, [Boolean(user)]);

  const handleLogout = () => {
    clearTokens();
    sessionStorage.removeItem('bizerp_active_module');
    sessionStorage.removeItem('bizerp_post_login_module');
    setUser(null);
    setActiveModule('dashboard');
    pushUrlPath('/login');
    notify('Signed out safely.', 'info');
  };

  if (!user) {
    return (
      <Login
        onLoginSuccess={(u) => {
          const pendingMod = sessionStorage.getItem('bizerp_post_login_module') || parseModuleFromLocation();
          sessionStorage.removeItem('bizerp_post_login_module');
          const nextModule =
            pendingMod && VALID_MODULES.has(pendingMod) && canAccessModule(u, pendingMod)
              ? pendingMod
              : getDefaultLandingModule(u);
          setUser(u);
          setActiveModule(nextModule);
          pushUrlPath(`/${nextModule}`);
          notify(`Welcome back, ${u.name} (${u.role})!`, 'success');
        }}
      />
    );
  }

  const renderModule = () => {
    if (!canAccessModule(user, activeModule)) {
      const fallbackMod = getFirstAllowedModule(user);
      return (
        <div className="p-6 flex items-center justify-center min-h-[65vh]">
          <div className="erp-card max-w-md w-full p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-200">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">Access Restricted</h3>
            <p className="text-xs text-slate-500">
              Your current role{' '}
              <span className={`inline-block px-2 py-0.5 rounded-md border font-bold ${getRoleBadgeClass(user.role)}`}>
                {user.role}
              </span>{' '}
              does not include permission to view the <strong>{activeModule}</strong> module.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigateToModule(fallbackMod)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
              >
                Go to Permitted Workspace <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      );
    }

    switch (activeModule) {
      case 'dashboard': return <Dashboard onNavigate={navigateToModule} />;
      case 'sales': return <Sales />;
      case 'purchases': return <Purchases />;
      case 'customers': return <Customers />;
      case 'suppliers': return <Suppliers />;
      case 'products': return <Products />;
      case 'services': return <Services />;
      case 'payments': return <Payments />;
      case 'accounts': return <BankAccounts />;
      case 'cashbook': return <CashBook />;
      case 'expenses': return <Expenses />;
      case 'gst': return <GST />;
      case 'inventory': return <Inventory />;
      case 'vehicles': return <Vehicles />;
      case 'staff': return <Staff onNavigate={navigateToModule} />;
      case 'attendance': return <Attendance onNavigate={navigateToModule} />;
      case 'team-users': return <TeamUsers />;
      case 'reports': return <Reports />;
      case 'audit-logs': return <AuditLogs />;
      case 'settings': return <Settings />;
      default: return <Dashboard onNavigate={navigateToModule} />;
    }
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-100/80 font-sans antialiased text-slate-900">
      <Sidebar
        user={user}
        activeModule={activeModule}
        setActiveModule={navigateToModule}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        collapsed={sidebarCollapsed}
      />

      <div className="flex-1 flex flex-col min-w-0 h-dvh overflow-hidden">
        <Navbar
          user={user}
          onLogout={handleLogout}
          activeModule={activeModule}
          onNavigate={navigateToModule}
          onToggleMobile={() => setMobileOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />

        <main className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col">
          <div className="flex-1">
            {renderModule()}
          </div>
          <footer className="mt-auto px-3.5 sm:px-5 py-2.5 border-t border-slate-200/80 bg-white/80 flex flex-col sm:flex-row items-center justify-between gap-1 sm:gap-4 text-center sm:text-left text-[11px] text-slate-500 shrink-0 no-print">
            <span>&copy; {new Date().getFullYear()} BizERP Pro. All rights reserved.</span>
            <span>
              Designed by{' '}
              <a
                href="https://suhaimsoft.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline transition"
              >
                SuhaimSoft
              </a>
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error) {
    console.error('BizERP Pro UI error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-slate-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-6 text-center space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">Something went wrong</h2>
            <p className="text-xs text-slate-500 break-words">{this.state.message}</p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={() => {
                  clearTokens();
                  sessionStorage.clear();
                  window.location.reload();
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Reset Session
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <UIProvider>
        <AppShell />
      </UIProvider>
    </AppErrorBoundary>
  );
}
