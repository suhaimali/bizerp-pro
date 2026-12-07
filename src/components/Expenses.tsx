import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Account, Expense, Income, Settings } from '../types';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Download,
  X,
  RotateCcw,
  FileDown,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  CheckCircle2,
  Wallet
} from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR, formatDate } from '../utils/format';
import { toLocalDateIso } from '../utils/attendanceCalc';
import TablePagination, { usePagination } from './TablePagination';

const EXPENSE_CATS = ['Rent', 'Salary', 'Electricity', 'Internet', 'Transportation', 'Office', 'Marketing', 'Maintenance', 'Other'];
const INCOME_CATS = ['Commission', 'Service Revenue', 'Interest', 'Scrap Sales', 'Rental Income', 'Other'];
const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Cheque'];

const EXPENSE_STATUS_STYLE: Record<string, string> = {
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Approved: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200'
};

const INCOME_STATUS_STYLE: Record<string, string> = {
  Received: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200'
};

export default function Expenses() {
  const { notify, confirmAction } = useUI();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<'expense' | 'income'>('expense');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [accountFilter, setAccountFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState('Rent');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(toLocalDateIso());
  const [paymentAccount, setPaymentAccount] = useState('Cash in Hand');
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [status, setStatus] = useState<string>('Paid');

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getExpenses(), api.getIncomes(), api.getAccounts(), api.getSettings().catch(() => null)])
      .then(([exp, inc, accs, st]) => {
        setExpenses(exp);
        setIncomes(inc);
        setAccounts(accs);
        if (st) setSettings(st);
      })
      .catch((err) => notify(err.message || 'Load failed', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setCategory(tab === 'expense' ? 'Rent' : 'Commission');
    setDescription('');
    setAmount('');
    setDate(toLocalDateIso());
    setPaymentAccount(accounts[0]?.name || 'Cash in Hand');
    setPaymentMethod(tab === 'expense' ? 'UPI' : 'Bank Transfer');
    setReferenceNumber('');
    setStatus(tab === 'expense' ? 'Paid' : 'Received');
    setShowModal(true);
  };

  const safeDateInput = (val?: string) => {
    if (!val) return toLocalDateIso();
    if (/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return val.trim();
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return toLocalDateIso();
    return toLocalDateIso(d);
  };

  const openEditExpense = (ex: Expense) => {
    setTab('expense');
    setEditingId(ex._id);
    setCategory(ex.category);
    setDescription(ex.description || '');
    setAmount(String(ex.amount));
    setDate(safeDateInput(ex.date));
    setPaymentAccount(ex.paymentAccount);
    setPaymentMethod(ex.paymentMethod || 'Cash');
    setReferenceNumber(ex.referenceNumber || '');
    setStatus(ex.status || 'Paid');
    setShowModal(true);
  };

  const openEditIncome = (inc: Income) => {
    setTab('income');
    setEditingId(inc._id);
    setCategory(inc.category);
    setDescription(inc.description || '');
    setAmount(String(inc.amount));
    setDate(safeDateInput(inc.date));
    setPaymentAccount(inc.paymentAccount);
    setPaymentMethod(inc.paymentMethod || 'Bank Transfer');
    setReferenceNumber(inc.referenceNumber || '');
    setStatus(inc.status || 'Received');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      notify('Enter a valid amount greater than 0', 'warning');
      return;
    }
    try {
      if (tab === 'expense') {
        const payload = {
          category,
          description: description.trim(),
          amount: amt,
          date,
          paymentAccount,
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
          status: status as NonNullable<Expense['status']>
        };
        if (editingId) {
          await api.updateExpense(editingId, payload);
          notify('Expense updated!', 'success');
        } else {
          await api.createExpense(payload);
          notify('Expense recorded!', 'success');
        }
      } else {
        const payload = {
          category,
          description: description.trim(),
          amount: amt,
          date,
          paymentAccount,
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
          status: status as NonNullable<Income['status']>
        };
        if (editingId) {
          await api.updateIncome(editingId, payload);
          notify('Income updated!', 'success');
        } else {
          await api.createIncome(payload);
          notify('Income recorded!', 'success');
        }
      }
      setShowModal(false);
      setEditingId(null);
      loadData();
    } catch (err: any) {
      notify(err.message || 'Save failed', 'error');
    }
  };

  const handleQuickExpenseStatus = async (ex: Expense, nextStatus: NonNullable<Expense['status']>) => {
    try {
      const updated = await api.updateExpenseStatus(ex._id, nextStatus);
      setExpenses((prev) => prev.map((item) => (item._id === ex._id ? { ...item, status: updated.status || nextStatus } : item)));
      notify(`${ex.expenseNumber} marked as ${nextStatus}`, 'success');
    } catch (err: any) {
      notify(err.message || 'Status update failed', 'error');
    }
  };

  const handleQuickIncomeStatus = async (inc: Income, nextStatus: NonNullable<Income['status']>) => {
    try {
      const updated = await api.updateIncomeStatus(inc._id, nextStatus);
      setIncomes((prev) => prev.map((item) => (item._id === inc._id ? { ...item, status: updated.status || nextStatus } : item)));
      notify(`${inc.incomeNumber} marked as ${nextStatus}`, 'success');
    } catch (err: any) {
      notify(err.message || 'Status update failed', 'error');
    }
  };

  const handleDelete = async (id: string, kind: 'expense' | 'income', code: string) => {
    const ok = await confirmAction({
      title: `Delete ${code}?`,
      message: 'This removes the voucher and reverses the linked account balance.',
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;
    try {
      if (kind === 'expense') await api.deleteExpense(id);
      else await api.deleteIncome(id);
      notify('Entry deleted', 'success');
      loadData();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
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
      const st = e.status || 'Paid';
      const mSearch =
        !q ||
        `${e.expenseNumber} ${e.category} ${e.description || ''} ${e.paymentAccount} ${e.referenceNumber || ''} ${st}`
          .toLowerCase()
          .includes(q);
      const mStatus = statusFilter === 'ALL' || st === statusFilter;
      const mCat = categoryFilter === 'ALL' || e.category === categoryFilter;
      const mAcc = accountFilter === 'ALL' || e.paymentAccount === accountFilter;
      return mSearch && mStatus && mCat && mAcc;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
      if (sortBy === 'amount_desc') return b.amount - a.amount;
      if (sortBy === 'amount_asc') return a.amount - b.amount;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [expenses, search, statusFilter, categoryFilter, accountFilter, sortBy]);

  const filteredIncomes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = incomes.filter((i) => {
      const st = i.status || 'Received';
      const mSearch =
        !q ||
        `${i.incomeNumber} ${i.category} ${i.description || ''} ${i.paymentAccount} ${i.referenceNumber || ''} ${st}`
          .toLowerCase()
          .includes(q);
      const mStatus = statusFilter === 'ALL' || st === statusFilter;
      const mCat = categoryFilter === 'ALL' || i.category === categoryFilter;
      const mAcc = accountFilter === 'ALL' || i.paymentAccount === accountFilter;
      return mSearch && mStatus && mCat && mAcc;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
      if (sortBy === 'amount_desc') return b.amount - a.amount;
      if (sortBy === 'amount_asc') return a.amount - b.amount;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [incomes, search, statusFilter, categoryFilter, accountFilter, sortBy]);

  const expPage = usePagination(filteredExpenses, 10);
  const incPage = usePagination(filteredIncomes, 10);
  const activePage = tab === 'expense' ? expPage : incPage;

  const hasFilters = Boolean(search || statusFilter !== 'ALL' || categoryFilter !== 'ALL' || accountFilter !== 'ALL' || sortBy !== 'date_desc');
  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setAccountFilter('ALL');
    setSortBy('date_desc');
  };

  const totalExp = expenses.reduce((s, e) => s + e.amount, 0);
  const totalInc = incomes.reduce((s, i) => s + i.amount, 0);
  const pendingExp = expenses.filter((e) => (e.status || 'Paid') === 'Pending');
  const pendingInc = incomes.filter((i) => (i.status || 'Received') === 'Pending');
  const pendingTotal = pendingExp.reduce((s, e) => s + e.amount, 0) + pendingInc.reduce((s, i) => s + i.amount, 0);

  const handleExport = () => {
    if (tab === 'expense') {
      exportToCsv(
        'expenses',
        ['Voucher #', 'Date', 'Category', 'Description', 'Account', 'Mode', 'Reference #', 'Status', 'Amount'],
        filteredExpenses.map((e) => [
          e.expenseNumber,
          formatDate(e.date),
          e.category,
          e.description || '',
          e.paymentAccount,
          e.paymentMethod || 'Cash',
          e.referenceNumber || '',
          e.status || 'Paid',
          e.amount
        ])
      );
    } else {
      exportToCsv(
        'incomes',
        ['Voucher #', 'Date', 'Category', 'Description', 'Account', 'Mode', 'Reference #', 'Status', 'Amount'],
        filteredIncomes.map((i) => [
          i.incomeNumber,
          formatDate(i.date),
          i.category,
          i.description || '',
          i.paymentAccount,
          i.paymentMethod || 'Bank Transfer',
          i.referenceNumber || '',
          i.status || 'Received',
          i.amount
        ])
      );
    }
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
          { label: 'Pending Bills', value: `${pendingExp.length} (${pdfMoney(pendingExp.reduce((s, e) => s + e.amount, 0), false)})` },
          { label: 'Net Impact', value: pdfMoney(totalInc - totalExp, false) }
        ],
        columns: ['Voucher #', 'Date', 'Category', 'Account', 'Status', 'Amount'],
        rows: filteredExpenses.map((e) => [
          e.expenseNumber,
          formatDate(e.date),
          e.category,
          e.paymentAccount,
          e.status || 'Paid',
          `-${pdfMoney(e.amount)}`
        ]),
        rightAlignCols: [5],
        settings
      });
    } else {
      exportTablePdf({
        filename: 'other-incomes-report',
        title: 'Other Business Incomes',
        subtitle: `${filteredIncomes.length} Vouchers`,
        summary: [
          { label: 'Other Incomes', value: pdfMoney(totalInc, false) },
          { label: 'Pending Receipts', value: `${pendingInc.length}` },
          { label: 'Net Impact', value: pdfMoney(totalInc - totalExp, false) }
        ],
        columns: ['Voucher #', 'Date', 'Category', 'Account', 'Status', 'Amount'],
        rows: filteredIncomes.map((i) => [
          i.incomeNumber,
          formatDate(i.date),
          i.category,
          i.paymentAccount,
          i.status || 'Received',
          `+${pdfMoney(i.amount)}`
        ]),
        rightAlignCols: [5],
        settings
      });
    }
    notify('PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="income & expenses" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {/* Clean 4-Card KPI Row matching BankAccounts / TeamUsers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="erp-card px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-slate-500">Operating Expenses ({expenses.length})</p>
            <p className="text-lg sm:text-xl font-black text-rose-600 mt-0.5 tabular-nums">-{formatINR(totalExp)}</p>
          </div>
          <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-4 h-4" />
          </span>
        </div>

        <div className="erp-card px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-slate-500">Other Incomes ({incomes.length})</p>
            <p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5 tabular-nums">+{formatINR(totalInc)}</p>
          </div>
          <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <ArrowDownRight className="w-4 h-4" />
          </span>
        </div>

        <div className="erp-card px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-slate-500">Net Non-Operating Impact</p>
            <p className={`text-lg sm:text-xl font-black mt-0.5 tabular-nums ${totalInc - totalExp >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {formatINR(totalInc - totalExp)}
            </p>
          </div>
          <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </span>
        </div>

        <div className="erp-card px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-slate-500">Pending Settlement ({pendingExp.length + pendingInc.length})</p>
            <p className="text-lg sm:text-xl font-black text-amber-600 mt-0.5 tabular-nums">{formatINR(pendingTotal)}</p>
          </div>
          <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </span>
        </div>
      </div>

      {/* Unified Register Card */}
      <div className="erp-card overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            {/* Switch Tabs */}
            <div className="flex gap-1 bg-slate-100 p-0.5 rounded-xl">
              <button
                type="button"
                onClick={() => { setTab('expense'); setStatusFilter('ALL'); setCategoryFilter('ALL'); setAccountFilter('ALL'); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  tab === 'expense' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Expenses ({expenses.length})
              </button>
              <button
                type="button"
                onClick={() => { setTab('income'); setStatusFilter('ALL'); setCategoryFilter('ALL'); setAccountFilter('ALL'); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  tab === 'income' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Other Incomes ({incomes.length})
              </button>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="expenses-search"
                name="search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search voucher, ref #, note..."
                className="input-light pl-9"
              />
            </div>

            {/* Quick Status Filter Pills */}
            <div className="flex flex-wrap gap-1">
              {(tab === 'expense' ? ['ALL', 'Paid', 'Approved', 'Pending'] : ['ALL', 'Received', 'Pending']).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    statusFilter === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <select id="expenses-category-filter" name="category-filter" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Categories</option>
              {activeCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>

            <select id="expenses-account-filter" name="account-filter" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Accounts</option>
              {activeAccounts.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>

            <select id="expenses-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="date_desc">Sort: Newest</option>
              <option value="date_asc">Sort: Oldest</option>
              <option value="amount_desc">Amount: High–Low</option>
              <option value="amount_asc">Amount: Low–High</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button onClick={handleExportPdf} className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5">
              <FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF
            </button>
            <button
              onClick={openCreate}
              className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add {tab === 'expense' ? 'Expense' : 'Income'}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Voucher # &amp; Date</th>
                <th className="py-2.5 px-3 font-semibold">Category &amp; Ref</th>
                <th className="py-2.5 px-3 font-semibold">Description</th>
                <th className="py-2.5 px-3 font-semibold">Account / Mode</th>
                <th className="py-2.5 px-3 font-semibold">Quick Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tab === 'expense' ? (
                expPage.paginatedItems.length > 0 ? (
                  expPage.paginatedItems.map((ex) => {
                    const st = ex.status || 'Paid';
                    return (
                      <tr key={ex._id} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 px-4">
                          <span className="font-bold text-slate-900 block">{ex.expenseNumber}</span>
                          <span className="text-[10.5px] text-slate-400">{formatDate(ex.date)}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-bold text-[10.5px]">
                            {ex.category}
                          </span>
                          {ex.referenceNumber && (
                            <span className="block text-[10px] font-mono text-slate-400 mt-0.5">Ref: {ex.referenceNumber}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate" title={ex.description}>
                          {ex.description || '—'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-700 block">{ex.paymentAccount}</span>
                          <span className="text-[10px] text-slate-400">{ex.paymentMethod || 'Cash'}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            name="st"
                            aria-label={`Status for ${ex.expenseNumber}`}
                            value={st}
                            onChange={(e) => handleQuickExpenseStatus(ex, e.target.value as NonNullable<Expense['status']>)}
                            className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/25 ${
                              EXPENSE_STATUS_STYLE[st] || EXPENSE_STATUS_STYLE.Paid
                            }`}
                          >
                            <option value="Paid">Paid</option>
                            <option value="Approved">Approved</option>
                            <option value="Pending">Pending</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-rose-600 tabular-nums">
                          -{formatINR(ex.amount)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-0.5">
                            {st !== 'Paid' && (
                              <button
                                type="button"
                                onClick={() => handleQuickExpenseStatus(ex, 'Paid')}
                                title="Mark as Paid"
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditExpense(ex)}
                              title="Edit Expense"
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(ex._id, 'expense', ex.expenseNumber)}
                              title="Delete Expense"
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No matching expenses found.
                    </td>
                  </tr>
                )
              ) : incPage.paginatedItems.length > 0 ? (
                incPage.paginatedItems.map((inc) => {
                  const st = inc.status || 'Received';
                  return (
                    <tr key={inc._id} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-4">
                        <span className="font-bold text-slate-900 block">{inc.incomeNumber}</span>
                        <span className="text-[10.5px] text-slate-400">{formatDate(inc.date)}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold text-[10.5px]">
                          {inc.category}
                        </span>
                        {inc.referenceNumber && (
                          <span className="block text-[10px] font-mono text-slate-400 mt-0.5">Ref: {inc.referenceNumber}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate" title={inc.description}>
                        {inc.description || '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-700 block">{inc.paymentAccount}</span>
                        <span className="text-[10px] text-slate-400">{inc.paymentMethod || 'Bank Transfer'}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => handleQuickIncomeStatus(inc, st === 'Received' ? 'Pending' : 'Received')}
                          title="Click to toggle Received / Pending"
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border transition ${
                            INCOME_STATUS_STYLE[st] || INCOME_STATUS_STYLE.Received
                          }`}
                        >
                          {st}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-emerald-600 tabular-nums">
                        +{formatINR(inc.amount)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditIncome(inc)}
                            title="Edit Income"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(inc._id, 'income', inc.incomeNumber)}
                            title="Delete Income"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No matching incomes found.
                  </td>
                </tr>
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

      {/* Add / Edit Expense or Income Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingId ? 'Edit' : 'Add'} {tab === 'expense' ? 'Operating Expense' : 'Other Income'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[85dvh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="expenses-category" className="block text-xs font-bold text-slate-600 mb-1">Category *</label>
                  <select id="expenses-category" name="category" value={category} onChange={(e) => setCategory(e.target.value)} className="input-light">
                    {(tab === 'expense' ? EXPENSE_CATS : INCOME_CATS).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="expenses-amount" className="block text-xs font-bold text-slate-600 mb-1">Amount (₹) *</label>
                  <input
                    id="expenses-amount"
                    name="amount"
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 4500"
                    className="input-light"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="expenses-voucher-date" className="block text-xs font-bold text-slate-600 mb-1">Voucher Date *</label>
                  <input id="expenses-voucher-date" name="voucher-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="input-light" />
                </div>
                <div>
                  <label htmlFor="expenses-status" className="block text-xs font-bold text-slate-600 mb-1">Status *</label>
                  <select id="expenses-status" name="status" value={status} onChange={(e) => setStatus(e.target.value)} className="input-light">
                    {tab === 'expense' ? (
                      <>
                        <option value="Paid">Paid</option>
                        <option value="Approved">Approved</option>
                        <option value="Pending">Pending</option>
                      </>
                    ) : (
                      <>
                        <option value="Received">Received</option>
                        <option value="Pending">Pending</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="expenses-payment-account" className="block text-xs font-bold text-slate-600 mb-1">Payment Account</label>
                  <select id="expenses-payment-account" name="payment-account" value={paymentAccount} onChange={(e) => setPaymentAccount(e.target.value)} className="input-light">
                    {accounts.map((a) => (
                      <option key={a._id} value={a.name}>
                        {a.name} ({formatINR(a.balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="expenses-payment-mode" className="block text-xs font-bold text-slate-600 mb-1">Payment Mode</label>
                  <select id="expenses-payment-mode" name="payment-mode" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input-light">
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="expenses-bill-reference" className="block text-xs font-bold text-slate-600 mb-1">Bill / Reference #</label>
                <input
                  id="expenses-bill-reference"
                  name="bill-reference"
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="e.g. BILL-2026-089 or UTR / Receipt No"
                  className="input-light font-mono"
                />
              </div>

              <div>
                <label htmlFor="expenses-description-notes" className="block text-xs font-bold text-slate-600 mb-1">Description / Notes</label>
                <textarea
                  id="expenses-description-notes"
                  name="description-notes"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={tab === 'expense' ? 'e.g. Monthly office electricity & AC maintenance bill' : 'e.g. Quarterly partner incentive payout'}
                  className="input-light resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold">
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs"
                >
                  {editingId ? 'Save Changes' : tab === 'expense' ? 'Save Expense' : 'Save Income'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
