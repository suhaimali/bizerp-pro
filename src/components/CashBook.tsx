import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Account, CashTransaction } from '../types';
import {
  ArrowUpRight, ArrowDownLeft, Edit2, Trash2, Search, Download, X, ArrowLeftRight, RotateCcw, FileDown
} from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR, formatDate } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

export default function CashBook() {
  const { notify, confirmAction } = useUI();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [txnFilter, setTxnFilter] = useState<'ALL' | 'CashIn' | 'CashOut' | 'Transfer'>('ALL');
  const [accountFilter, setAccountFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  const [showTxnModal, setShowTxnModal] = useState(false);
  const [editingTxn, setEditingTxn] = useState<CashTransaction | null>(null);
  const [txnForm, setTxnForm] = useState({
    accountId: '',
    toAccountId: '',
    type: 'CashIn' as 'CashIn' | 'CashOut' | 'Transfer',
    amount: 0,
    description: ''
  });

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getAccounts(), api.getCashTransactions()])
      .then(([accs, txns]) => {
        setAccounts(accs);
        setTransactions(txns);
      })
      .catch((err) => notify(err.message || 'Failed to load cash book', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateTxn = () => {
    setEditingTxn(null);
    setTxnForm({
      accountId: accounts[0]?._id || '',
      toAccountId: accounts[1]?._id || '',
      type: 'CashIn',
      amount: 0,
      description: ''
    });
    setShowTxnModal(true);
  };

  const openEditTxn = (t: CashTransaction) => {
    setEditingTxn(t);
    setTxnForm({
      accountId: t.accountId || accounts.find((a) => a.name === t.accountName)?._id || '',
      toAccountId: '',
      type: t.type,
      amount: t.amount,
      description: t.description || ''
    });
    setShowTxnModal(true);
  };

  const handleSaveTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txnForm.accountId) {
      notify('Please select an account', 'warning');
      return;
    }
    try {
      if (editingTxn) {
        await api.updateCashTransaction(editingTxn._id, txnForm);
        notify('Transaction updated & balance synced!', 'success');
      } else {
        await api.createCashTransaction(txnForm);
        notify('Cash transaction recorded!', 'success');
      }
      setShowTxnModal(false);
      loadData();
    } catch (err: any) {
      notify(err.message || 'Failed to save transaction', 'error');
    }
  };

  const handleDeleteTxn = async (t: CashTransaction) => {
    const ok = await confirmAction({
      title: `Delete Transaction ${t.transactionNumber}?`,
      message: 'Account balance will be automatically restored.',
      confirmLabel: 'Delete Entry',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteCashTransaction(t._id);
      notify('Transaction deleted & balance restored', 'success');
      loadData();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const filteredTxns = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((t) => {
      const matchSearch =
        !q ||
        t.transactionNumber.toLowerCase().includes(q) ||
        t.accountName.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q);
      const matchType = txnFilter === 'ALL' || t.type === txnFilter;
      const matchAccount = accountFilter === 'ALL' || t.accountName === accountFilter;
      return matchSearch && matchType && matchAccount;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
      if (sortBy === 'amount_desc') return b.amount - a.amount;
      if (sortBy === 'amount_asc') return a.amount - b.amount;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [transactions, search, txnFilter, accountFilter, sortBy]);

  const pagination = usePagination(filteredTxns, 10);
  const hasFilters = Boolean(search || txnFilter !== 'ALL' || accountFilter !== 'ALL' || sortBy !== 'date_desc');
  const resetFilters = () => {
    setSearch('');
    setTxnFilter('ALL');
    setAccountFilter('ALL');
    setSortBy('date_desc');
  };

  const totalIn = filteredTxns.filter((t) => t.type === 'CashIn').reduce((s, t) => s + t.amount, 0);
  const totalOut = filteredTxns.filter((t) => t.type === 'CashOut').reduce((s, t) => s + t.amount, 0);
  const totalTransfers = filteredTxns.filter((t) => t.type === 'Transfer').reduce((s, t) => s + t.amount, 0);

  const handleExport = () => {
    exportToCsv(
      'cashbook-ledger',
      ['Transaction #', 'Date', 'Account', 'Type', 'Description', 'Amount'],
      filteredTxns.map((t) => [t.transactionNumber, formatDate(t.date), t.accountName, t.type, t.description || '', t.amount])
    );
    notify('Cash book exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'cashbook-ledger',
      title: 'Cash Book Ledger',
      subtitle: `${filteredTxns.length} Transactions`,
      summary: [
        { label: 'Cash In', value: pdfMoney(totalIn, false) },
        { label: 'Cash Out', value: pdfMoney(totalOut, false) },
        { label: 'Transfers', value: pdfMoney(totalTransfers, false) }
      ],
      columns: ['Txn #', 'Date', 'Account', 'Type', 'Description', 'Amount'],
      rows: filteredTxns.map((t) => [
        t.transactionNumber, formatDate(t.date), t.accountName, t.type, t.description || '—',
        `${t.type === 'CashIn' ? '+' : '-'}${pdfMoney(t.amount)}`
      ]),
      rightAlignCols: [5]
    });
    notify('Cash Book PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="cash book ledger" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {/* Clean 3-Col Cashflow Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Cash In (Deposits)</p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">+{formatINR(totalIn)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Cash Out (Withdrawals)</p>
          <p className="text-lg sm:text-xl font-black text-rose-600 mt-0.5">-{formatINR(totalOut)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Internal Transfers ({filteredTxns.length} Entries)</p>
          <p className="text-lg sm:text-xl font-black text-indigo-700 mt-0.5">{formatINR(totalTransfers)}</p>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="cash-book-search"
                name="search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search txn #, account, description..."
                className="input-light pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['ALL', 'CashIn', 'CashOut', 'Transfer'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTxnFilter(t)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    txnFilter === t ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <select id="cash-book-account-filter" name="account-filter" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Accounts</option>
              {accounts.map((a) => <option key={a._id} value={a.name}>{a.name}</option>)}
            </select>
            <select id="cash-book-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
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
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5">
              <FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF
            </button>
            <button onClick={openCreateTxn} className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" /> New Cash Entry
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[660px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Txn # &amp; Date</th>
                <th className="py-2.5 px-3 font-bold">Account</th>
                <th className="py-2.5 px-3 font-bold">Type</th>
                <th className="py-2.5 px-3 font-bold">Description</th>
                <th className="py-2.5 px-3 font-bold text-right">Amount</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">Loading ledger...</td></tr>
              ) : pagination.paginatedItems.length > 0 ? (
                pagination.paginatedItems.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4">
                      <span className="font-bold text-slate-900 block">{t.transactionNumber}</span>
                      <span className="text-[10px] text-slate-400">{formatDate(t.date)}</span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700">{t.accountName}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                        t.type === 'CashIn' ? 'bg-emerald-100 text-emerald-700' : t.type === 'Transfer' ? 'bg-indigo-100 text-indigo-700' : 'bg-rose-100 text-rose-700'
                      }`}>
                        {t.type === 'CashIn' ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                        {t.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-md truncate">{t.description || '—'}</td>
                    <td className={`py-2.5 px-3 text-right font-extrabold ${t.type === 'CashIn' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {t.type === 'CashIn' ? '+' : '-'}{formatINR(t.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => openEditTxn(t)} title="Edit" className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDeleteTxn(t)} title="Delete" className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No cash transactions found.</td></tr>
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

      {/* Transaction Modal */}
      {showTxnModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <h3 className="text-sm font-extrabold text-slate-900">{editingTxn ? 'Edit Cash Entry' : 'Record Cash / Bank Entry'}</h3>
              <button onClick={() => setShowTxnModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveTxn} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="cash-book-entry-type" className="block text-xs font-bold text-slate-600 mb-1">Entry Type</label>
                  <select id="cash-book-entry-type" name="entry-type" value={txnForm.type} onChange={(e) => setTxnForm({ ...txnForm, type: e.target.value as any })} className="input-light">
                    <option value="CashIn">Cash In (Deposit)</option>
                    <option value="CashOut">Cash Out (Withdrawal)</option>
                    {!editingTxn && <option value="Transfer">Account Transfer</option>}
                  </select>
                </div>
                <div>
                  <label htmlFor="cash-book-amount" className="block text-xs font-bold text-slate-600 mb-1">Amount (₹) *</label>
                  <input id="cash-book-amount" name="amount" type="number" required min={1} step="0.01" value={txnForm.amount} onChange={(e) => setTxnForm({ ...txnForm, amount: Number(e.target.value) })} placeholder="e.g. 15000" className="input-light" />
                </div>
              </div>
              <div>
                <label htmlFor="cash-book-txn-form-account-id" className="block text-xs font-bold text-slate-600 mb-1">{txnForm.type === 'Transfer' ? 'From Account *' : 'Account *'}</label>
                <select id="cash-book-txn-form-account-id" name="txn-form-account-id" required value={txnForm.accountId} onChange={(e) => setTxnForm({ ...txnForm, accountId: e.target.value })} className="input-light">
                  <option value="">-- Choose Account --</option>
                  {accounts.map((a) => <option key={a._id} value={a._id}>{a.name} ({formatINR(a.balance)})</option>)}
                </select>
              </div>
              {txnForm.type === 'Transfer' && !editingTxn && (
                <div>
                  <label htmlFor="cash-book-to-account" className="block text-xs font-bold text-slate-600 mb-1">To Account *</label>
                  <select id="cash-book-to-account" name="to-account" required value={txnForm.toAccountId} onChange={(e) => setTxnForm({ ...txnForm, toAccountId: e.target.value })} className="input-light">
                    <option value="">-- Choose Destination --</option>
                    {accounts.filter((a) => a._id !== txnForm.accountId).map((a) => <option key={a._id} value={a._id}>{a.name} ({formatINR(a.balance)})</option>)}
                  </select>
                </div>
              )}
              <div>
                <label htmlFor="cash-book-description" className="block text-xs font-bold text-slate-600 mb-1">Description</label>
                <textarea id="cash-book-description" name="description" rows={2} value={txnForm.description} onChange={(e) => setTxnForm({ ...txnForm, description: e.target.value })} className="input-light" placeholder="Deposit, withdrawal, bank transfer..." />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTxnModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold">{editingTxn ? 'Update Entry' : 'Save Entry'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
