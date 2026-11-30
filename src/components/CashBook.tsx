import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Account, CashTransaction } from '../types';
import { Landmark, Wallet, CreditCard, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

export default function CashBook() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getAccounts(), api.getCashTransactions()])
      .then(([accs, txns]) => {
        setAccounts(accs);
        setTransactions(txns);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
          <Landmark className="w-6 h-6 text-cyan-600" /> Cash Book & Bank Accounts
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Track cash in hand, bank accounts, UPI balances, and daily cash transactions.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {accounts.map(acc => (
          <div key={acc._id} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">{acc.accountType} Account</p>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white mt-1">{acc.name}</h3>
              {acc.accountNumber && <p className="text-[10px] text-slate-400 font-mono mt-0.5">A/c: {acc.accountNumber}</p>}
            </div>
            <div className="text-right">
              <span className="text-xl font-extrabold text-cyan-600">₹{acc.balance.toLocaleString('en-IN')}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <h3 className="text-base font-bold text-slate-800 dark:text-white mb-4">Cash & Bank Transaction Ledger</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Txn # & Date</th>
                <th className="pb-3 font-semibold">Account Name</th>
                <th className="pb-3 font-semibold">Type</th>
                <th className="pb-3 font-semibold">Description</th>
                <th className="pb-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.length > 0 ? (
                transactions.map(t => (
                  <tr key={t._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3.5 font-bold text-slate-800 dark:text-white">
                      {t.transactionNumber}
                      <div className="text-[10px] text-slate-400">{new Date(t.date).toLocaleDateString()}</div>
                    </td>
                    <td className="py-3.5 font-semibold text-slate-700 dark:text-slate-300">{t.accountName}</td>
                    <td className="py-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${t.type === 'CashIn' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {t.type === 'CashIn' ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                        {t.type}
                      </span>
                    </td>
                    <td className="py-3.5 text-slate-500">{t.description || 'N/A'}</td>
                    <td className={`py-3.5 text-right font-bold ${t.type === 'CashIn' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {t.type === 'CashIn' ? '+' : '-'}₹{t.amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={5} className="py-6 text-center text-slate-500">No cash transactions recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
