import React, { useState } from 'react';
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
import CashBook from './components/CashBook';
import Expenses from './components/Expenses';
import GST from './components/GST';
import Inventory from './components/Inventory';
import Staff from './components/Staff';
import Reports from './components/Reports';
import AuditLogs from './components/AuditLogs';
import Settings from './components/Settings';
import { clearTokens } from './services/api';

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('bizerp_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [activeModule, setActiveModule] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    clearTokens();
    setUser(null);
  };

  if (!user) {
    return <Login onLoginSuccess={u => setUser(u)} />;
  }

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard': return <Dashboard />;
      case 'sales': return <Sales />;
      case 'purchases': return <Purchases />;
      case 'customers': return <Customers />;
      case 'suppliers': return <Suppliers />;
      case 'products': return <Products />;
      case 'services': return <Services />;
      case 'payments': return <Payments />;
      case 'cashbook': return <CashBook />;
      case 'expenses': return <Expenses />;
      case 'gst': return <GST />;
      case 'inventory': return <Inventory />;
      case 'staff': return <Staff />;
      case 'reports': return <Reports />;
      case 'audit-logs': return <AuditLogs />;
      case 'settings': return <Settings />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans antialiased text-slate-800 dark:text-slate-100">
      <Sidebar
        activeModule={activeModule}
        setActiveModule={setActiveModule}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <Navbar
          user={user}
          onLogout={handleLogout}
          activeModule={activeModule}
          onToggleMobile={() => setMobileOpen(true)}
        />
        <main className="flex-1 overflow-y-auto">
          {renderModule()}
        </main>
      </div>
    </div>
  );
}
