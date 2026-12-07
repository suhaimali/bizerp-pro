import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Account } from '../types';
import { Plus, Edit2, Trash2, Search, Download, X, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

export default function BankAccounts() {
  const { notify, confirmAction } = useUI();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | Account['accountType']>('ALL');
  const [sortBy, setSortBy] = useState<'name_asc' | 'bal_desc' | 'bal_asc'>('bal_desc');

  const [showModal, setShowModal] = useState(false);
  const [editingAcc, setEditingAcc] = useState<Account | null>(null);
  const [form, setForm] = useState({
    name: '',
    accountType: 'Bank' as Account['accountType'],
    accountNumber: '',
    bankName: '',
    ifscCode: '',
    balance: 0
  });

  const loadAccounts = () => {
    setLoading(true);
    api
      .getAccounts()
      .then(setAccounts)
      .catch((err) => notify(err.message || 'Failed to load accounts', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const openCreate = () => {
    setEditingAcc(null);
    setForm({ name: '', accountType: 'Bank', accountNumber: '', bankName: '', ifscCode: '', balance: 0 });
    setShowModal(true);
  };

  const openEdit = (acc: Account) => {
    setEditingAcc(acc);
    setForm({
      name: acc.name,
      accountType: acc.accountType,
      accountNumber: acc.accountNumber || '',
      bankName: acc.bankName || '',
      ifscCode: acc.ifscCode || '',
      balance: acc.balance
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingAcc) {
        await api.updateAccount(editingAcc._id, form);
        notify('Account updated!', 'success');
      } else {
        await api.createAccount(form);
        notify('New account added!', 'success');
      }
      setShowModal(false);
      loadAccounts();
    } catch (err: any) {
      notify(err.message || 'Failed to save account', 'error');
    }
  };

  const handleDelete = async (acc: Account) => {
    const ok = await confirmAction({
      title: `Delete Account "${acc.name}"?`,
      message: 'This account will be permanently removed.',
      confirmLabel: 'Delete Account',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteAccount(acc._id);
      notify('Account deleted', 'success');
      loadAccounts();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = accounts.filter((a) => {
      const mSearch =
        !q ||
        a.name.toLowerCase().includes(q) ||
        (a.bankName || '').toLowerCase().includes(q) ||
        (a.accountNumber || '').toLowerCase().includes(q) ||
        (a.ifscCode || '').toLowerCase().includes(q);
      const mType = typeFilter === 'ALL' || a.accountType === typeFilter;
      return mSearch && mType;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      if (sortBy === 'bal_asc') return a.balance - b.balance;
      return b.balance - a.balance;
    });
  }, [accounts, search, typeFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || typeFilter !== 'ALL' || sortBy !== 'bal_desc');
  const resetFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setSortBy('bal_desc');
  };

  const totalLiquidity = accounts.reduce((s, a) => s + a.balance, 0);
  const bankTotal = accounts.filter((a) => a.accountType === 'Bank').reduce((s, a) => s + a.balance, 0);
  const cashUpiTotal = accounts.filter((a) => a.accountType !== 'Bank').reduce((s, a) => s + a.balance, 0);

  const handleExport = () => {
    exportToCsv(
      'bank-and-cash-accounts',
      ['Account Name', 'Type', 'Bank Name', 'Account / UPI #', 'IFSC', 'Available Balance'],
      filtered.map((a) => [a.name, a.accountType, a.bankName || '', a.accountNumber || '', a.ifscCode || '', a.balance])
    );
    notify('Accounts exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'bank-and-cash-accounts',
      title: 'Bank & Cash Accounts',
      subtitle: `${filtered.length} Active Accounts`,
      summary: [
        { label: 'Total Liquidity', value: pdfMoney(totalLiquidity, false) },
        { label: 'Bank Accounts', value: pdfMoney(bankTotal, false) },
        { label: 'Cash & UPI', value: pdfMoney(cashUpiTotal, false) }
      ],
      columns: ['Account Name', 'Type', 'Bank / Provider', 'Account / UPI #', 'IFSC', 'Balance'],
      rows: filtered.map((a) => [a.name, a.accountType, a.bankName || '—', a.accountNumber || '—', a.ifscCode || '—', pdfMoney(a.balance)]),
      rightAlignCols: [5]
    });
    notify('Bank Accounts PDF downloaded', 'success');
  };

  const typeBadge = (t: Account['accountType']) => {
    if (t === 'Cash') return 'bg-emerald-50 text-emerald-700';
    if (t === 'Bank') return 'bg-indigo-50 text-indigo-700';
    return 'bg-sky-50 text-sky-700';
  };

  if (loading) {
    return <PageLoader label="bank & cash accounts" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {/* Simple 3-Col KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Total Liquidity ({accounts.length} Accounts)</p>
          <p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">{formatINR(totalLiquidity)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Bank Accounts</p>
          <p className="text-lg sm:text-xl font-black text-indigo-700 mt-0.5">{formatINR(bankTotal)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Cash &amp; UPI Wallets</p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">{formatINR(cashUpiTotal)}</p>
        </div>
      </div>

      {/* Accounts Table Card */}
      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="bank-accounts-search"
                name="search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search account, bank, IFSC..."
                className="input-light pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['ALL', 'Cash', 'Bank', 'UPI', 'Online'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    typeFilter === t ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <select id="bank-accounts-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="bal_desc">Balance: High–Low</option>
              <option value="bal_asc">Balance: Low–High</option>
              <option value="name_asc">Name: A–Z</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5">
              <FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF
            </button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add Account
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[660px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Account Name</th>
                <th className="py-2.5 px-3 font-bold">Type</th>
                <th className="py-2.5 px-3 font-bold">Bank / Provider</th>
                <th className="py-2.5 px-3 font-bold">Account / UPI #</th>
                <th className="py-2.5 px-3 font-bold">IFSC</th>
                <th className="py-2.5 px-3 font-bold text-right">Available Balance</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading accounts...</td></tr>
              ) : pagination.paginatedItems.length > 0 ? (
                pagination.paginatedItems.map((acc) => (
                  <tr key={acc._id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4 font-bold text-slate-900">{acc.name}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${typeBadge(acc.accountType)}`}>
                        {acc.accountType}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{acc.bankName || '—'}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">{acc.accountNumber || '—'}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{acc.ifscCode || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-slate-900">{formatINR(acc.balance)}</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <button onClick={() => openEdit(acc)} title="Edit" className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(acc)} title="Delete" className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching accounts found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={pagination.totalItems}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
        />
      </div>

      {/* Add / Edit Account Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <h3 className="text-sm font-extrabold text-slate-900">{editingAcc ? 'Edit Account' : 'Add Cash / Bank Account'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="bank-accounts-account-name" className="block text-xs font-bold text-slate-600 mb-1">Account Name *</label>
                  <input id="bank-accounts-account-name" name="account-name" type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-light" placeholder="e.g. ICICI Business Account" />
                </div>
                <div>
                  <label htmlFor="bank-accounts-account-type" className="block text-xs font-bold text-slate-600 mb-1">Account Type</label>
                  <select id="bank-accounts-account-type" name="account-type" value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value as any })} className="input-light">
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                    <option value="UPI">UPI</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="bank-accounts-account-upi-number" className="block text-xs font-bold text-slate-600 mb-1">Account / UPI Number</label>
                  <input id="bank-accounts-account-upi-number" name="account-upi-number" type="text" value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} className="input-light font-mono" placeholder={form.accountType === 'UPI' ? 'e.g. business@okhdfcbank' : 'e.g. 50200012345678'} />
                </div>
                <div>
                  <label htmlFor="bank-accounts-opening-current-balance" className="block text-xs font-bold text-slate-600 mb-1">Opening / Current Balance (₹) *</label>
                  <input id="bank-accounts-opening-current-balance" name="opening-current-balance" type="number" required value={form.balance} onChange={(e) => setForm({ ...form, balance: Number(e.target.value) })} className="input-light" placeholder="e.g. 50000" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="bank-accounts-bank-name" className="block text-xs font-bold text-slate-600 mb-1">Bank Name</label>
                  <input id="bank-accounts-bank-name" name="bank-name" type="text" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className="input-light" placeholder="e.g. HDFC Bank, ICICI Bank" />
                </div>
                <div>
                  <label htmlFor="bank-accounts-ifsc-code" className="block text-xs font-bold text-slate-600 mb-1">IFSC Code</label>
                  <input id="bank-accounts-ifsc-code" name="ifsc-code" type="text" value={form.ifscCode} onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })} className="input-light font-mono uppercase" placeholder="e.g. HDFC0001234" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold">{editingAcc ? 'Update' : 'Create Account'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
