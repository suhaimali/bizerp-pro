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
import TeamUsers from './components/TeamUsers';
import Reports from './components/Reports';
import AuditLogs from './components/AuditLogs';
import Settings from './components/Settings';
import { UIProvider, useUI } from './components/ToastContext';
import { clearTokens } from './services/api';

const VALID_MODULES = new Set([
  'dashboard', 'sales', 'purchases', 'customers', 'suppliers', 'products',
  'services', 'payments', 'accounts', 'cashbook', 'expenses', 'gst', 'inventory',
  'vehicles', 'staff', 'team-users', 'reports', 'audit-logs', 'settings'
]);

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
    const params = new URLSearchParams(window.location.search);
    const mod = params.get('module');
    if (mod && VALID_MODULES.has(mod)) return mod;
    const saved = sessionStorage.getItem('bizerp_active_module');
    return saved && VALID_MODULES.has(saved) ? saved : 'dashboard';
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    sessionStorage.setItem('bizerp_active_module', activeModule);
  }, [activeModule]);

  const handleLogout = () => {
    clearTokens();
    setUser(null);
    notify('Signed out safely.', 'info');
  };

  if (!user) {
    return (
      <Login
        onLoginSuccess={(u) => {
          setUser(u);
          notify(`Welcome back, ${u.name}!`, 'success');
        }}
      />
    );
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard': return <Dashboard onNavigate={setActiveModule} />;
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
      case 'staff': return <Staff />;
      case 'team-users': return <TeamUsers />;
      case 'reports': return <Reports />;
      case 'audit-logs': return <AuditLogs />;
      case 'settings': return <Settings />;
      default: return <Dashboard onNavigate={setActiveModule} />;
    }
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-100/80 font-sans antialiased text-slate-900">
      <Sidebar
        activeModule={activeModule}
        setActiveModule={setActiveModule}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        collapsed={sidebarCollapsed}
      />

      <div className="flex-1 flex flex-col min-w-0 h-dvh overflow-hidden">
        <Navbar
          user={user}
          onLogout={handleLogout}
          activeModule={activeModule}
          onNavigate={setActiveModule}
          onToggleMobile={() => setMobileOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />

        <main className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col">
          <div className="flex-1">
            {renderModule()}
          </div>
          <footer className="mt-auto px-4 sm:px-5 py-3 border-t border-slate-200/80 bg-white/70 text-center sm:flex sm:items-center sm:justify-between text-[11px] text-slate-500 no-print">
            <span>&copy; {new Date().getFullYear()} BizERP Pro. All rights reserved.</span>
            <span className="block sm:inline mt-1 sm:mt-0">
              Designed by{' '}
              <a
                href="https://suhaimsoft.com"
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
