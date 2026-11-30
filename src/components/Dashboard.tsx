import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { DashboardStats } from '../types';
import { TrendingUp, TrendingDown, DollarSign, Users, ShoppingCart, Package, AlertTriangle, Landmark, CreditCard, ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDashboardStats()
      .then(data => setStats(data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading financial dashboard...</div>;
  }

  if (!stats) return <div className="p-8 text-center text-red-500">Failed to load dashboard stats.</div>;

  const kpiCards = [
    { title: 'Total Revenue', value: `₹${stats.totalRevenue.toLocaleString('en-IN')}`, icon: DollarSign, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30' },
    { title: 'Total Sales', value: `₹${stats.totalSales.toLocaleString('en-IN')}`, icon: TrendingUp, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30' },
    { title: 'Total Purchases', value: `₹${stats.totalPurchases.toLocaleString('en-IN')}`, icon: ShoppingCart, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/30' },
    { title: 'Total Expenses', value: `₹${stats.totalExpenses.toLocaleString('en-IN')}`, icon: TrendingDown, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/30' },
    { title: 'Net Profit', value: `₹${stats.netProfit.toLocaleString('en-IN')}`, icon: DollarSign, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/30' },
    { title: 'Customer Outstanding', value: `₹${stats.customerOutstanding.toLocaleString('en-IN')}`, icon: Users, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/30' },
    { title: 'Supplier Outstanding', value: `₹${stats.supplierOutstanding.toLocaleString('en-IN')}`, icon: Users, color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/30' },
    { title: 'Cash in Hand', value: `₹${stats.cashInHand.toLocaleString('en-IN')}`, icon: Landmark, color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/30' },
    { title: 'Bank Balance', value: `₹${stats.bankBalance.toLocaleString('en-IN')}`, icon: CreditCard, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/30' },
    { title: 'Low Stock Items', value: stats.lowStockProducts, icon: AlertTriangle, color: 'text-red-600 bg-red-50 dark:bg-red-950/30' },
  ];

  return (
    <div className="p-8 space-y-8 bg-slate-50 dark:bg-slate-950 min-h-screen">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div key={idx} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.title}</p>
                <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-1">{card.value}</h3>
              </div>
              <div className={`p-3 rounded-xl ${card.color}`}>
                <Icon className="w-6 h-6" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Monthly Sales & Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4">Monthly Sales Performance</h3>
          <div className="space-y-4">
            {stats.monthlySales && stats.monthlySales.length > 0 ? (
              stats.monthlySales.map((m: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 font-bold flex items-center justify-center text-xs">
                      {m._id}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-white">Invoices: {m.count}</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-emerald-600">₹{m.totalSales.toLocaleString('en-IN')}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500 text-center py-6">No sales recorded yet. Create an invoice to view trends.</p>
            )}
          </div>
        </div>

        {/* Quick Summary Box */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-white mb-2">Financial Health Check</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">Double-entry accounting and ledger consistency active.</p>
            
            <div className="space-y-3">
              <div className="flex justify-between text-sm py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">Total Customers</span>
                <span className="font-bold text-slate-800 dark:text-white">{stats.totalCustomers}</span>
              </div>
              <div className="flex justify-between text-sm py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">Total Suppliers</span>
                <span className="font-bold text-slate-800 dark:text-white">{stats.totalSuppliers}</span>
              </div>
              <div className="flex justify-between text-sm py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-400">Active Products</span>
                <span className="font-bold text-slate-800 dark:text-white">{stats.totalProducts}</span>
              </div>
              <div className="flex justify-between text-sm py-2">
                <span className="text-slate-600 dark:text-slate-400">Online Balances</span>
                <span className="font-bold text-teal-600">₹{stats.onlinePaymentBalance.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/50 text-xs text-blue-700 dark:text-blue-300">
            All ledger entries reconcile automatically with double-entry rules.
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4">Recent Sales Invoices</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="pb-3">Invoice #</th>
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Amount</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.recentSales && stats.recentSales.length > 0 ? (
                  stats.recentSales.map((s: any) => (
                    <tr key={s._id}>
                      <td className="py-3 font-semibold text-blue-600">{s.invoiceNumber}</td>
                      <td className="py-3 text-slate-800 dark:text-white">{s.customerName}</td>
                      <td className="py-3 font-bold text-slate-800 dark:text-white">₹{s.grandTotal.toLocaleString('en-IN')}</td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-semibold ${s.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {s.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={4} className="py-4 text-center text-slate-500">No recent sales</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4">Recent Purchase Bills</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="pb-3">Purchase #</th>
                  <th className="pb-3">Supplier</th>
                  <th className="pb-3">Amount</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.recentPurchases && stats.recentPurchases.length > 0 ? (
                  stats.recentPurchases.map((p: any) => (
                    <tr key={p._id}>
                      <td className="py-3 font-semibold text-purple-600">{p.purchaseInvoiceNumber}</td>
                      <td className="py-3 text-slate-800 dark:text-white">{p.supplierName}</td>
                      <td className="py-3 font-bold text-slate-800 dark:text-white">₹{p.grandTotal.toLocaleString('en-IN')}</td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-semibold ${p.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {p.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={4} className="py-4 text-center text-slate-500">No recent purchases</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
