import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { AuditLog } from '../types';
import { ShieldCheck } from 'lucide-react';

export default function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getAuditLogs()
      .then(data => setLogs(data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-teal-500" /> Security Audit Logs
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Traceable audit logs recording every Create, Update, and Delete operation by users.</p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Timestamp</th>
                <th className="pb-3 font-semibold">User Name</th>
                <th className="pb-3 font-semibold">Action</th>
                <th className="pb-3 font-semibold">Collection / Target</th>
                <th className="pb-3 font-semibold">IP Address</th>
                <th className="pb-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.length > 0 ? (
                logs.map(l => (
                  <tr key={l._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3.5 text-slate-500">{new Date(l.timestamp).toLocaleString()}</td>
                    <td className="py-3.5 font-bold text-slate-800 dark:text-white">{l.userName || 'System'}</td>
                    <td className="py-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        l.action === 'CREATE' ? 'bg-emerald-100 text-emerald-700' :
                        l.action === 'UPDATE' ? 'bg-blue-100 text-blue-700' :
                        l.action === 'DELETE' ? 'bg-rose-100 text-rose-700' : 'bg-purple-100 text-purple-700'
                      }`}>
                        {l.action}
                      </span>
                    </td>
                    <td className="py-3.5 font-semibold text-slate-700 dark:text-slate-300">{l.collectionName}</td>
                    <td className="py-3.5 font-mono text-slate-500">{l.ipAddress || '127.0.0.1'}</td>
                    <td className="py-3.5 text-slate-400 font-mono text-[10px] truncate max-w-xs">
                      {JSON.stringify(l.details || {})}
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">No audit logs recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
