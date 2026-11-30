import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { StockMovement } from '../types';
import { Layers, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

export default function Inventory() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getStockMovements()
      .then(data => setMovements(data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Layers className="w-6 h-6 text-sky-600" /> Stock Movement History
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Traceable inventory audit log for openings, purchases, sales, and returns.</p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Date</th>
                <th className="pb-3 font-semibold">Product Name</th>
                <th className="pb-3 font-semibold">Movement Type</th>
                <th className="pb-3 font-semibold">Reference #</th>
                <th className="pb-3 font-semibold">Notes</th>
                <th className="pb-3 font-semibold text-right">Quantity Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {movements.length > 0 ? (
                movements.map(m => (
                  <tr key={m._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3.5 text-slate-500">{new Date(m.date).toLocaleDateString()}</td>
                    <td className="py-3.5 font-bold text-slate-800 dark:text-white">{m.productName}</td>
                    <td className="py-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${m.quantity > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {m.quantity > 0 ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                        {m.type}
                      </span>
                    </td>
                    <td className="py-3.5 font-mono text-slate-600 dark:text-slate-400">{m.referenceNumber || 'N/A'}</td>
                    <td className="py-3.5 text-slate-500">{m.notes || 'N/A'}</td>
                    <td className={`py-3.5 text-right font-bold ${m.quantity > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">No stock movements recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
