import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Expense, Income } from '../types';
import { Wallet, Plus, TrendingDown, TrendingUp } from 'lucide-react';

export default function Expenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState<'expense' | 'income'>('expense');

  const [category, setCategory] = useState('Rent');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(0);
  const [paymentAccount, setPaymentAccount] = useState('Cash in Hand');

  const loadData = () => {
    Promise.all([api.getExpenses(), api.getIncomes()])
      .then(([exp, inc]) => {
        setExpenses(exp);
        setIncomes(inc);
      })
      .catch(err => console.error(err));
  };

  useEffect(() => { loadData(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (tab === 'expense') {
        await api.createExpense({ category, description, amount, paymentAccount, paymentMethod: 'Cash' });
      } else {
        await api.createIncome({ category, description, amount, paymentAccount });
      }
      setShowModal(false);
      setAmount(0);
      setDescription('');
      loadData();
      alert('Recorded successfully & accounting ledger updated!');
    } catch (err: any) {
      alert(err.message || 'Failed to save');
    }
  };

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <Wallet className="w-6 h-6 text-rose-600" /> Income & Expense Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Track operating expenses, rent, salaries, utilities, and other business revenues.</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-medium transition shadow-md shadow-rose-600/30 flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Add Income / Expense
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <div className="flex gap-4 mb-6 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            onClick={() => setTab('expense')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${tab === 'expense' ? 'bg-rose-600 text-white shadow' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            Operating Expenses ({expenses.length})
          </button>
          <button
            onClick={() => setTab('income')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${tab === 'income' ? 'bg-emerald-600 text-white shadow' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            Other Incomes ({incomes.length})
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Voucher # & Date</th>
                <th className="pb-3 font-semibold">Category</th>
                <th className="pb-3 font-semibold">Description</th>
                <th className="pb-3 font-semibold">Account</th>
                <th className="pb-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tab === 'expense' ? (
                expenses.length > 0 ? (
                  expenses.map(ex => (
                    <tr key={ex._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3.5 font-bold text-rose-600">
                        {ex.expenseNumber}
                        <div className="text-[10px] text-slate-400">{new Date(ex.date).toLocaleDateString()}</div>
                      </td>
                      <td className="py-3.5 font-semibold text-slate-800 dark:text-white">{ex.category}</td>
                      <td className="py-3.5 text-slate-500">{ex.description || 'N/A'}</td>
                      <td className="py-3.5 text-slate-600 dark:text-slate-300">{ex.paymentAccount}</td>
                      <td className="py-3.5 text-right font-bold text-rose-600">-₹{ex.amount.toLocaleString('en-IN')}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-500">No expenses recorded.</td></tr>
                )
              ) : (
                incomes.length > 0 ? (
                  incomes.map(inc => (
                    <tr key={inc._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3.5 font-bold text-emerald-600">
                        {inc.incomeNumber}
                        <div className="text-[10px] text-slate-400">{new Date(inc.date).toLocaleDateString()}</div>
                      </td>
                      <td className="py-3.5 font-semibold text-slate-800 dark:text-white">{inc.category}</td>
                      <td className="py-3.5 text-slate-500">{inc.description || 'N/A'}</td>
                      <td className="py-3.5 text-slate-600 dark:text-slate-300">{inc.paymentAccount}</td>
                      <td className="py-3.5 text-right font-bold text-emerald-600">+₹{inc.amount.toLocaleString('en-IN')}</td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-500">No other incomes recorded.</td></tr>
                )
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Add {tab === 'expense' ? 'Expense' : 'Income'}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  >
                    {tab === 'expense' ? (
                      <>
                        <option value="Rent">Rent</option>
                        <option value="Salary">Salary & Wages</option>
                        <option value="Electricity">Electricity</option>
                        <option value="Internet">Internet & Phone</option>
                        <option value="Transportation">Transportation & Logistics</option>
                        <option value="Office">Office Supplies</option>
                        <option value="Other">Other Expenses</option>
                      </>
                    ) : (
                      <>
                        <option value="Commission">Commission Received</option>
                        <option value="Service Revenue">Service Revenue</option>
                        <option value="Interest">Interest Income</option>
                        <option value="Other">Other Revenue</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={amount}
                    onChange={e => setAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Payment Account</label>
                <select
                  value={paymentAccount}
                  onChange={e => setPaymentAccount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                >
                  <option value="Cash in Hand">Cash in Hand</option>
                  <option value="HDFC Current Account">HDFC Current Account</option>
                  <option value="UPI / Google Pay">UPI / Google Pay</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  placeholder="Details..."
                />
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-xl text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm shadow">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
