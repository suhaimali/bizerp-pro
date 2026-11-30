import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { GeneralLedger, DashboardStats } from '../types';
import { PieChart, Download, FileText } from 'lucide-react';

export default function Reports() {
  const [ledger, setLedger] = useState<GeneralLedger[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'pnl' | 'ledger'>('pnl');

  useEffect(() => {
    Promise.all([api.getGeneralLedger(), api.getDashboardStats()])
      .then(([l, s]) => {
        setLedger(l);
        setStats(s);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <PieChart className="w-6 h-6 text-teal-600" /> Financial Reports & General Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Profit & Loss Statement, trial balances, and double-entry general ledger audit.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => window.print()} className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-2">
            <Download className="w-4 h-4" /> Export / Print Report
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <div className="flex gap-4 mb-6 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            onClick={() => setTab('pnl')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${tab === 'pnl' ? 'bg-teal-600 text-white shadow' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            Profit & Loss Statement
          </button>
          <button
            onClick={() => setTab('ledger')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${tab === 'ledger' ? 'bg-teal-600 text-white shadow' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            General Ledger Audit ({ledger.length})
          </button>
        </div>

        {tab === 'pnl' ? (
          stats ? (
            <div className="space-y-6 max-w-2xl mx-auto bg-slate-50 dark:bg-slate-800/50 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
              <h3 className="text-center font-bold text-base text-slate-800 dark:text-white">PROFIT & LOSS STATEMENT</h3>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Total Sales Revenue</span>
                  <span className="font-bold text-blue-600">₹{stats.totalSales.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Other Incomes</span>
                  <span className="font-bold text-emerald-600">₹{(stats.totalRevenue - stats.totalSales).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Total Purchases Cost</span>
                  <span className="font-bold text-purple-600">₹{stats.totalPurchases.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Operating Expenses</span>
                  <span className="font-bold text-rose-600">₹{stats.totalExpenses.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-3 text-sm font-extrabold border-t-2 border-slate-300 dark:border-slate-600">
                  <span>Net Profit</span>
                  <span className={stats.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}>₹{stats.netProfit.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center py-6 text-slate-500">Loading P&L data...</p>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="pb-3 font-semibold">Voucher #</th>
                  <th className="pb-3 font-semibold">Type</th>
                  <th className="pb-3 font-semibold">Account Head</th>
                  <th className="pb-3 font-semibold">Narration</th>
                  <th className="pb-3 font-semibold text-right">Debit (₹)</th>
                  <th className="pb-3 font-semibold text-right">Credit (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ledger.length > 0 ? (
                  ledger.map(l => (
                    <tr key={l._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3.5 font-bold text-slate-800 dark:text-white">{l.voucherNumber}</td>
                      <td className="py-3.5"><span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-md text-[10px] font-semibold">{l.voucherType}</span></td>
                      <td className="py-3.5 font-semibold text-slate-700 dark:text-slate-300">{l.accountHead}</td>
                      <td className="py-3.5 text-slate-500">{l.narration || 'N/A'}</td>
                      <td className="py-3.5 text-right font-medium text-emerald-600">{l.debit > 0 ? `₹${l.debit.toLocaleString('en-IN')}` : '-'}</td>
                      <td className="py-3.5 text-right font-medium text-purple-600">{l.credit > 0 ? `₹${l.credit.toLocaleString('en-IN')}` : '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={6} className="py-6 text-center text-slate-500">No ledger entries recorded.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
