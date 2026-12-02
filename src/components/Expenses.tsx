import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Account, Expense, Income } from '../types';
import { Plus, Search, Edit2, Trash2, Download, X, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR, formatDate } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

const EXPENSE_CATS = ['Rent', 'Salary', 'Electricity', 'Internet', 'Transportation', 'Office', 'Marketing', 'Maintenance', 'Other'];
const INCOME_CATS = ['Commission', 'Service Revenue', 'Interest', 'Scrap Sales', 'Rental Income', 'Other'];

export default function Expenses() {
  const { notify, confirmAction } = useUI();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'expense' | 'income'>('expense');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [accountFilter, setAccountFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState('Rent');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(0);
  const [paymentAccount, setPaymentAccount] = useState('Cash in Hand');

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getExpenses(), api.getIncomes(), api.getAccounts()])
      .then(([exp, inc, accs]) => { setExpenses(exp); setIncomes(inc); setAccounts(accs); })
      .catch((err) => notify(err.message || 'Load failed', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const openCreate = () => {
    setEditingId(null); setCategory(tab === 'expense' ? 'Rent' : 'Commission'); setDescription(''); setAmount(0);
    setPaymentAccount(accounts[0]?.name || 'Cash in Hand'); setShowModal(true);
  };

  const openEditExpense = (ex: Expense) => {
    setTab('expense'); setEditingId(ex._id); setCategory(ex.category); setDescription(ex.description || '');
    setAmount(ex.amount); setPaymentAccount(ex.paymentAccount); setShowModal(true);
  };

  const openEditIncome = (inc: Income) => {
    setTab('income'); setEditingId(inc._id); setCategory(inc.category); setDescription(inc.description || '');
    setAmount(inc.amount); setPaymentAccount(inc.paymentAccount); setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (tab === 'expense') {
        const payload = { category, description, amount: Number(amount), paymentAccount, paymentMethod: 'Cash' };
        if (editingId) { await api.updateExpense(editingId, payload); notify('Expense updated!', 'success'); }
        else { await api.createExpense(payload); notify('Expense recorded!', 'success'); }
      } else {
        const payload = { category, description, amount: Number(amount), paymentAccount };
        if (editingId) { await api.updateIncome(editingId, payload); notify('Income updated!', 'success'); }
        else { await api.createIncome(payload); notify('Income recorded!', 'success'); }
      }
      setShowModal(false); setEditingId(null); loadData();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleDelete = async (id: string, kind: 'expense' | 'income', code: string) => {
    const ok = await confirmAction({ title: `Delete ${code}?`, message: 'Reverses linked cash/bank balance.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      if (kind === 'expense') await api.deleteExpense(id); else await api.deleteIncome(id);
      notify('Entry deleted', 'success'); loadData();
    } catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const activeCategories = useMemo(() => {
    const src = tab === 'expense' ? expenses : incomes;
    return Array.from(new Set(src.map((x) => x.category).filter(Boolean))).sort();
  }, [tab, expenses, incomes]);

  const activeAccounts = useMemo(() => {
    const src = tab === 'expense' ? expenses : incomes;
    return Array.from(new Set(src.map((x) => x.paymentAccount).filter(Boolean))).sort();
  }, [tab, expenses, incomes]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = expenses.filter((e) => {
      const mSearch = !q || `${e.expenseNumber} ${e.category} ${e.description || ''} ${e.paymentAccount}`.toLowerCase().includes(q);
      const mCat = categoryFilter === 'ALL' || e.category === categoryFilter;
      const mAcc = accountFilter === 'ALL' || e.paymentAccount === accountFilter;
      return mSearch && mCat && mAcc;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
      if (sortBy === 'amount_desc') return b.amount - a.amount;
      if (sortBy === 'amount_asc') return a.amount - b.amount;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [expenses, search, categoryFilter, accountFilter, sortBy]);

  const filteredIncomes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = incomes.filter((i) => {
      const mSearch = !q || `${i.incomeNumber} ${i.category} ${i.description || ''} ${i.paymentAccount}`.toLowerCase().includes(q);
      const mCat = categoryFilter === 'ALL' || i.category === categoryFilter;
      const mAcc = accountFilter === 'ALL' || i.paymentAccount === accountFilter;
      return mSearch && mCat && mAcc;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
      if (sortBy === 'amount_desc') return b.amount - a.amount;
      if (sortBy === 'amount_asc') return a.amount - b.amount;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [incomes, search, categoryFilter, accountFilter, sortBy]);

  const expPage = usePagination(filteredExpenses, 10);
  const incPage = usePagination(filteredIncomes, 10);
  const activePage = tab === 'expense' ? expPage : incPage;

  const hasFilters = Boolean(search || categoryFilter !== 'ALL' || accountFilter !== 'ALL' || sortBy !== 'date_desc');
  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('ALL');
    setAccountFilter('ALL');
    setSortBy('date_desc');
  };

  const totalExp = expenses.reduce((s, e) => s + e.amount, 0);
  const totalInc = incomes.reduce((s, i) => s + i.amount, 0);

  const handleExport = () => {
    if (tab === 'expense') exportToCsv('expenses', ['Voucher #', 'Date', 'Category', 'Description', 'Account', 'Amount'], filteredExpenses.map((e) => [e.expenseNumber, formatDate(e.date), e.category, e.description || '', e.paymentAccount, e.amount]));
    else exportToCsv('incomes', ['Voucher #', 'Date', 'Category', 'Description', 'Account', 'Amount'], filteredIncomes.map((i) => [i.incomeNumber, formatDate(i.date), i.category, i.description || '', i.paymentAccount, i.amount]));
    notify('Exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    if (tab === 'expense') {
      exportTablePdf({
        filename: 'expenses-report',
        title: 'Operating Expenses Report',
        subtitle: `${filteredExpenses.length} Vouchers`,
        summary: [
          { label: 'Total Expenses', value: pdfMoney(totalExp, false) },
          { label: 'Other Incomes', value: pdfMoney(totalInc, false) },
          { label: 'Net Impact', value: pdfMoney(totalInc - totalExp, false) }
        ],
        columns: ['Voucher #', 'Date', 'Category', 'Description', 'Account', 'Amount'],
        rows: filteredExpenses.map((e) => [e.expenseNumber, formatDate(e.date), e.category, e.description || '—', e.paymentAccount, `-${pdfMoney(e.amount)}`]),
        rightAlignCols: [5]
      });
    } else {
      exportTablePdf({
        filename: 'other-incomes-report',
        title: 'Other Business Incomes',
        subtitle: `${filteredIncomes.length} Vouchers`,
        summary: [
          { label: 'Other Incomes', value: pdfMoney(totalInc, false) },
          { label: 'Total Expenses', value: pdfMoney(totalExp, false) },
          { label: 'Net Impact', value: pdfMoney(totalInc - totalExp, false) }
        ],
        columns: ['Voucher #', 'Date', 'Category', 'Description', 'Account', 'Amount'],
        rows: filteredIncomes.map((i) => [i.incomeNumber, formatDate(i.date), i.category, i.description || '—', i.paymentAccount, `+${pdfMoney(i.amount)}`]),
        rightAlignCols: [5]
      });
    }
    notify('PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="income & expenses" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Operating Expenses ({expenses.length})</p><p className="text-lg sm:text-xl font-black text-rose-600 mt-0.5">-{formatINR(totalExp)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Other Incomes ({incomes.length})</p><p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">+{formatINR(totalInc)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Net Non-Operating Impact</p><p className={`text-lg sm:text-xl font-black mt-0.5 ${totalInc - totalExp >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatINR(totalInc - totalExp)}</p></div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="flex gap-1">
              <button onClick={() => { setTab('expense'); setCategoryFilter('ALL'); setAccountFilter('ALL'); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${tab === 'expense' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Expenses ({expenses.length})</button>
              <button onClick={() => { setTab('income'); setCategoryFilter('ALL'); setAccountFilter('ALL'); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${tab === 'income' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Other Incomes ({incomes.length})</button>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search voucher, description..." className="input-light pl-9" />
            </div>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Categories</option>
              {activeCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Accounts</option>
              {activeAccounts.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="date_desc">Sort: Newest</option>
              <option value="date_asc">Sort: Oldest</option>
              <option value="amount_desc">Amount: High–Low</option>
              <option value="amount_asc">Amount: Low–High</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-rose-600" /> PDF</button>
            <button onClick={openCreate} className={`px-3.5 py-1.5 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5 ${tab === 'expense' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
              <Plus className="w-3.5 h-3.5" /> Add {tab === 'expense' ? 'Expense' : 'Income'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[660px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr><th className="py-2.5 px-4 font-bold">Voucher # &amp; Date</th><th className="py-2.5 px-3 font-bold">Category</th><th className="py-2.5 px-3 font-bold">Description</th><th className="py-2.5 px-3 font-bold">Account</th><th className="py-2.5 px-3 font-bold text-right">Amount</th><th className="py-2.5 px-4 font-bold text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={6} className="py-8 text-center text-slate-500">Loading...</td></tr> : tab === 'expense' ? (
                expPage.paginatedItems.length > 0 ? expPage.paginatedItems.map((ex) => (
                  <tr key={ex._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4"><span className="font-bold text-rose-600 block">{ex.expenseNumber}</span><span className="text-[10px] text-slate-400">{formatDate(ex.date)}</span></td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{ex.category}</td>
                    <td className="py-2.5 px-3 text-slate-500 max-w-md truncate">{ex.description || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{ex.paymentAccount}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-rose-600">-{formatINR(ex.amount)}</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <button onClick={() => openEditExpense(ex)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(ex._id, 'expense', ex.expenseNumber)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-500">No matching expenses found.</td></tr>
                )
              ) : (
                incPage.paginatedItems.length > 0 ? incPage.paginatedItems.map((inc) => (
                  <tr key={inc._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4"><span className="font-bold text-emerald-600 block">{inc.incomeNumber}</span><span className="text-[10px] text-slate-400">{formatDate(inc.date)}</span></td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{inc.category}</td>
                    <td className="py-2.5 px-3 text-slate-500 max-w-md truncate">{inc.description || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-600">{inc.paymentAccount}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-emerald-600">+{formatINR(inc.amount)}</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <button onClick={() => openEditIncome(inc)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(inc._id, 'income', inc.incomeNumber)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-500">No matching incomes found.</td></tr>
                )
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={activePage.page}
          totalPages={activePage.totalPages}
          pageSize={activePage.pageSize}
          totalItems={activePage.totalItems}
          onPageChange={activePage.setPage}
          onPageSizeChange={activePage.setPageSize}
        />
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <h3 className="text-sm font-extrabold">{editingId ? 'Edit' : 'Add'} {tab === 'expense' ? 'Expense' : 'Income'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3.5">
                <div><label className="block text-xs font-bold text-slate-600 mb-1">Category</label><select value={category} onChange={(e) => setCategory(e.target.value)} className="input-light">{(tab === 'expense' ? EXPENSE_CATS : INCOME_CATS).map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
                <div><label className="block text-xs font-bold text-slate-600 mb-1">Amount (₹) *</label><input type="number" required min={1} step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="input-light" /></div>
              </div>
              <div><label className="block text-xs font-bold text-slate-600 mb-1">Account</label><select value={paymentAccount} onChange={(e) => setPaymentAccount(e.target.value)} className="input-light">{accounts.map((a) => <option key={a._id} value={a.name}>{a.name} ({formatINR(a.balance)})</option>)}</select></div>
              <div><label className="block text-xs font-bold text-slate-600 mb-1">Description</label><textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="input-light" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className={`px-5 py-2 text-white rounded-lg text-xs font-bold ${tab === 'expense' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>{editingId ? 'Update' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
