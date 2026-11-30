import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Sale, Purchase } from '../types';
import { Receipt, Download } from 'lucide-react';

export default function GST() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getSales(), api.getPurchases()])
      .then(([s, p]) => {
        setSales(s);
        setPurchases(p);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const totalOutputTax = sales.reduce((sum, s) => sum + s.totalTax, 0);
  const totalInputTax = purchases.reduce((sum, p) => sum + p.totalTax, 0);
  const netTaxPayable = Math.max(0, totalOutputTax - totalInputTax);

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Receipt className="w-6 h-6 text-indigo-600" /> GST Management & Tax Summary
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Review Output Tax (Sales), Input Tax Credit (Purchases), and net GST liability.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Output Tax (Sales GST)</p>
          <h3 className="text-2xl font-extrabold text-blue-600 mt-1">₹{totalOutputTax.toLocaleString('en-IN')}</h3>
          <p className="text-[11px] text-slate-400 mt-2">Total GST collected on sales invoices</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Input Tax Credit (ITC)</p>
          <h3 className="text-2xl font-extrabold text-purple-600 mt-1">₹{totalInputTax.toLocaleString('en-IN')}</h3>
          <p className="text-[11px] text-slate-400 mt-2">Total GST paid on purchase bills</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Net GST Payable</p>
          <h3 className="text-2xl font-extrabold text-emerald-600 mt-1">₹{netTaxPayable.toLocaleString('en-IN')}</h3>
          <p className="text-[11px] text-slate-400 mt-2">Output Tax minus Input Tax Credit</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4">GST Sales Register</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Invoice #</th>
                <th className="pb-3 font-semibold">Customer</th>
                <th className="pb-3 font-semibold">Taxable Amount</th>
                <th className="pb-3 font-semibold">CGST</th>
                <th className="pb-3 font-semibold">SGST</th>
                <th className="pb-3 font-semibold text-right">Total Tax</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sales.length > 0 ? (
                sales.map(s => (
                  <tr key={s._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3.5 font-bold text-blue-600">{s.invoiceNumber}</td>
                    <td className="py-3.5 text-slate-800 dark:text-white">{s.customerName}</td>
                    <td className="py-3.5">₹{s.subtotal.toLocaleString('en-IN')}</td>
                    <td className="py-3.5">₹{s.cgstTotal.toLocaleString('en-IN')}</td>
                    <td className="py-3.5">₹{s.sgstTotal.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 text-right font-bold text-emerald-600">₹{s.totalTax.toLocaleString('en-IN')}</td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">No GST sales data</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
