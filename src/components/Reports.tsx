import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { GeneralLedger, DashboardStats, Settings } from '../types';
import { Download, Plus, Edit2, Trash2, Search, X, TrendingUp, Scale, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportPnlPdf, exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR, formatDate } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

export default function Reports() {
  const { notify, confirmAction } = useUI();
  const [ledger, setLedger] = useState<GeneralLedger[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'pnl' | 'ledger' | 'trial'>('pnl');
  const [search, setSearch] = useState('');
  const [voucherTypeFilter, setVoucherTypeFilter] = useState('ALL');
  const [accountHeadFilter, setAccountHeadFilter] = useState('ALL');
  const [trialSearch, setTrialSearch] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<GeneralLedger | null>(null);
  const [form, setForm] = useState({
    voucherNumber: '',
    voucherType: 'Journal' as GeneralLedger['voucherType'],
    accountHead: '',
    debit: 0,
    credit: 0,
    narration: ''
  });

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getGeneralLedger(), api.getDashboardStats(), api.getSettings()])
      .then(([l, s, st]) => {
        setLedger(l);
        setStats(s);
        setSettings(st);
      })
      .catch((err) => notify(err.message || 'Failed to load financial reports', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ voucherNumber: '', voucherType: 'Journal', accountHead: '', debit: 0, credit: 0, narration: '' });
    setShowModal(true);
  };

  const openEdit = (l: GeneralLedger) => {
    setEditing(l);
    setForm({
      voucherNumber: l.voucherNumber,
      voucherType: l.voucherType,
      accountHead: l.accountHead,
      debit: l.debit,
      credit: l.credit,
      narration: l.narration || ''
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.updateLedgerEntry(editing._id, form);
        notify('Journal entry updated!', 'success');
      } else {
        await api.createLedgerEntry(form);
        notify('Journal entry posted!', 'success');
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      notify(err.message || 'Failed to save entry', 'error');
    }
  };

  const handleDelete = async (l: GeneralLedger) => {
    const ok = await confirmAction({
      title: `Delete Ledger Entry ${l.voucherNumber}?`,
      message: `Remove ${l.accountHead} from General Ledger?`,
      confirmLabel: 'Delete Entry',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteLedgerEntry(l._id);
      notify('Ledger entry deleted', 'success');
      loadData();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const trialRows = useMemo(() => {
    const trialMap = new Map<string, { debit: number; credit: number }>();
    for (const row of ledger) {
      const cur = trialMap.get(row.accountHead) || { debit: 0, credit: 0 };
      cur.debit += row.debit || 0;
      cur.credit += row.credit || 0;
      trialMap.set(row.accountHead, cur);
    }
    return Array.from(trialMap.entries()).map(([accountHead, totals]) => ({ accountHead, ...totals }));
  }, [ledger]);

  const filteredTrialRows = useMemo(() => {
    const q = trialSearch.trim().toLowerCase();
    return trialRows.filter((r) => !q || r.accountHead.toLowerCase().includes(q));
  }, [trialRows, trialSearch]);

  const totalDebits = filteredTrialRows.reduce((s, r) => s + r.debit, 0);
  const totalCredits = filteredTrialRows.reduce((s, r) => s + r.credit, 0);

  const accountHeads = useMemo(() => Array.from(new Set(ledger.map((l) => l.accountHead).filter(Boolean))).sort(), [ledger]);
  const voucherTypes = useMemo(() => Array.from(new Set(ledger.map((l) => l.voucherType).filter(Boolean))).sort(), [ledger]);

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ledger.filter((l) => {
      const mSearch =
        !q ||
        l.voucherNumber.toLowerCase().includes(q) ||
        l.accountHead.toLowerCase().includes(q) ||
        (l.narration || '').toLowerCase().includes(q);
      const mType = voucherTypeFilter === 'ALL' || l.voucherType === voucherTypeFilter;
      const mHead = accountHeadFilter === 'ALL' || l.accountHead === accountHeadFilter;
      return mSearch && mType && mHead;
    });
  }, [ledger, search, voucherTypeFilter, accountHeadFilter]);

  const ledgerPage = usePagination(filteredLedger, 10);
  const trialPage = usePagination(filteredTrialRows, 10);
  const hasLedgerFilters = Boolean(search || voucherTypeFilter !== 'ALL' || accountHeadFilter !== 'ALL');
  const resetLedgerFilters = () => {
    setSearch('');
    setVoucherTypeFilter('ALL');
    setAccountHeadFilter('ALL');
  };

  const handleExport = () => {
    if (tab === 'ledger') {
      exportToCsv(
        'general-ledger',
        ['Date', 'Voucher #', 'Type', 'Account Head', 'Narration', 'Debit', 'Credit'],
        filteredLedger.map((l) => [formatDate(l.date), l.voucherNumber, l.voucherType, l.accountHead, l.narration || '', l.debit, l.credit])
      );
    } else if (tab === 'trial') {
      exportToCsv(
        'trial-balance',
        ['Account Head', 'Total Debit', 'Total Credit', 'Net Balance'],
        trialRows.map((r) => [r.accountHead, r.debit, r.credit, r.debit - r.credit])
      );
    } else if (stats) {
      exportToCsv(
        'profit-and-loss',
        ['Line Item', 'Amount (INR)'],
        [
          ['Total Sales Revenue', stats.totalSales],
          ['Other Incomes', stats.totalRevenue - stats.totalSales],
          ['Total Purchases Cost', stats.totalPurchases],
          ['Gross Profit', stats.grossProfit],
          ['Operating Expenses', stats.totalExpenses],
          ['Net Profit', stats.netProfit]
        ]
      );
    }
    notify('Financial report exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    if (tab === 'pnl' && stats) {
      exportPnlPdf(stats, settings);
      notify('Profit & Loss PDF downloaded', 'success');
    } else if (tab === 'trial') {
      exportTablePdf({
        filename: 'trial-balance-report',
        title: 'Trial Balance Summary',
        subtitle: `${filteredTrialRows.length} Account Heads`,
        summary: [
          { label: 'Total Debit', value: pdfMoney(totalDebits, false) },
          { label: 'Total Credit', value: pdfMoney(totalCredits, false) },
          { label: 'Status', value: Math.abs(totalDebits - totalCredits) < 1 ? 'Balanced' : pdfMoney(Math.abs(totalDebits - totalCredits), false) }
        ],
        columns: ['Account Head', 'Total Debit', 'Total Credit', 'Net Position'],
        rows: [
          ...filteredTrialRows.map((r) => [
            r.accountHead,
            pdfMoney(r.debit),
            pdfMoney(r.credit),
            `${pdfMoney(Math.abs(r.debit - r.credit))} ${r.debit >= r.credit ? 'Dr' : 'Cr'}`
          ]),
          ['GRAND TOTAL', pdfMoney(totalDebits), pdfMoney(totalCredits), Math.abs(totalDebits - totalCredits) < 1 ? 'Balanced' : pdfMoney(Math.abs(totalDebits - totalCredits))]
        ],
        rightAlignCols: [1, 2, 3],
        settings
      });
      notify('Trial Balance PDF downloaded', 'success');
    } else {
      exportTablePdf({
        filename: 'general-ledger-report',
        title: 'General Ledger',
        subtitle: `${filteredLedger.length} Journal Lines`,
        columns: ['Date', 'Voucher #', 'Type', 'Account Head', 'Narration', 'Debit', 'Credit'],
        rows: filteredLedger.map((l) => [
          formatDate(l.date),
          l.voucherNumber,
          l.voucherType,
          l.accountHead,
          l.narration || '—',
          l.debit > 0 ? pdfMoney(l.debit) : '—',
          l.credit > 0 ? pdfMoney(l.credit) : '—'
        ]),
        rightAlignCols: [5, 6],
        settings
      });
      notify('General Ledger PDF downloaded', 'success');
    }
  };

  const grossMargin = stats && stats.totalRevenue > 0 ? ((stats.grossProfit / stats.totalRevenue) * 100).toFixed(1) : '0.0';
  const netMargin = stats && stats.totalRevenue > 0 ? ((stats.netProfit / stats.totalRevenue) * 100).toFixed(1) : '0.0';
  const opexRatio = stats && stats.totalRevenue > 0 ? ((stats.totalExpenses / stats.totalRevenue) * 100).toFixed(1) : '0.0';
  const maxBar = stats ? Math.max(stats.totalRevenue, stats.totalPurchases, stats.totalExpenses, Math.abs(stats.netProfit), 1) : 1;

  if (loading) {
    return <PageLoader label="financial reports" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-4 w-full">
      {/* Compact Unified Control Bar */}
      <div className="erp-card px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'pnl', label: 'Profit & Loss Statement' },
            { id: 'ledger', label: `General Ledger (${ledger.length})` },
            { id: 'trial', label: `Trial Balance (${trialRows.length})` }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                tab === t.id ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5">
            <FileDown className="w-3.5 h-3.5 text-indigo-600" /> Download PDF
          </button>
          <button onClick={openCreate} className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Journal Entry
          </button>
        </div>
      </div>

      {loading ? (
        <div className="erp-card p-10 text-center text-xs text-slate-500">Loading financial reports...</div>
      ) : tab === 'pnl' && stats ? (
        /* Full-Width Balanced 12-Col P&L Layout — ZERO Empty Whitespace! */
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* Left 7 Cols: Structured Accounting Statement */}
            <div className="xl:col-span-7 erp-card overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">Profit &amp; Loss Statement</h3>
                  <p className="text-[11px] text-slate-500">Real-time double-entry income statement (INR ₹)</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                  FY 2026–2027
                </span>
              </div>

              <div className="p-5 space-y-4 text-xs sm:text-sm flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Income Section */}
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 mb-2">Income &amp; Revenue</p>
                    <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                      <div className="flex justify-between px-4 py-2.5 bg-white">
                        <span className="font-medium text-slate-700">Total Sales Revenue (GST Invoices)</span>
                        <span className="font-bold text-indigo-700">{formatINR(stats.totalSales, true)}</span>
                      </div>
                      <div className="flex justify-between px-4 py-2.5 bg-white">
                        <span className="font-medium text-slate-700">Other Business Incomes</span>
                        <span className="font-bold text-emerald-600">{formatINR(stats.totalRevenue - stats.totalSales, true)}</span>
                      </div>
                      <div className="flex justify-between px-4 py-2.5 bg-indigo-50/60 font-extrabold text-slate-900">
                        <span>Total Revenue</span>
                        <span>{formatINR(stats.totalRevenue, true)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Costs & Expenses Section */}
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-rose-600 mb-2">Direct Costs &amp; Operating Expenses</p>
                    <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                      <div className="flex justify-between px-4 py-2.5 bg-white">
                        <span className="font-medium text-slate-700">Cost of Goods Purchased</span>
                        <span className="font-bold text-violet-700">-{formatINR(stats.totalPurchases, true)}</span>
                      </div>
                      <div className="flex justify-between px-4 py-2.5 bg-slate-50 font-bold text-slate-900">
                        <span>Gross Profit ({grossMargin}% margin)</span>
                        <span>{formatINR(stats.grossProfit, true)}</span>
                      </div>
                      <div className="flex justify-between px-4 py-2.5 bg-white">
                        <span className="font-medium text-slate-700">Operating Expenses (Rent, Utilities, etc.)</span>
                        <span className="font-bold text-rose-600">-{formatINR(stats.totalExpenses, true)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Net Profit */}
                <div className={`flex items-center justify-between px-5 py-4 rounded-xl border ${
                  stats.netProfit >= 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider">Net Profit / (Loss)</p>
                    <p className="text-[11px] opacity-80">After direct purchases &amp; all operating expenses</p>
                  </div>
                  <span className="text-xl sm:text-2xl font-black">{formatINR(stats.netProfit, true)}</span>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: Executive Financial Ratios & Visual Breakdown */}
            <div className="xl:col-span-5 flex flex-col gap-4 h-full">
              <div className="erp-card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-600" /> Revenue vs Cost Breakdown
                  </h3>
                </div>
                <div className="space-y-3 text-xs">
                  {[
                    { label: 'Total Revenue', val: stats.totalRevenue, color: 'bg-indigo-600' },
                    { label: 'Purchase Cost', val: stats.totalPurchases, color: 'bg-violet-500' },
                    { label: 'Operating Expenses', val: stats.totalExpenses, color: 'bg-rose-500' },
                    { label: 'Net Profit', val: Math.max(0, stats.netProfit), color: 'bg-emerald-500' }
                  ].map((bar) => (
                    <div key={bar.label}>
                      <div className="flex justify-between mb-1">
                        <span className="font-semibold text-slate-600">{bar.label}</span>
                        <span className="font-bold text-slate-900">{formatINR(bar.val)}</span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${Math.max(4, Math.round((bar.val / maxBar) * 100))}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                <div className="erp-card p-4 flex flex-col justify-between h-full">
                  <p className="text-[11px] font-bold text-slate-500">Gross Margin</p>
                  <p className="text-xl font-black text-indigo-600 mt-1">{grossMargin}%</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Sales vs Purchases</p>
                </div>
                <div className="erp-card p-4 flex flex-col justify-between h-full">
                  <p className="text-[11px] font-bold text-slate-500">Net Margin</p>
                  <p className="text-xl font-black text-emerald-600 mt-1">{netMargin}%</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Bottom-line return</p>
                </div>
                <div className="erp-card p-4 flex flex-col justify-between h-full">
                  <p className="text-[11px] font-bold text-slate-500">Expense Ratio</p>
                  <p className="text-xl font-black text-rose-600 mt-1">{opexRatio}%</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">OpEx / Revenue</p>
                </div>
                <div className="erp-card p-4 flex flex-col justify-between h-full">
                  <p className="text-[11px] font-bold text-slate-500">Working Cash</p>
                  <p className="text-xl font-black text-cyan-700 mt-1">{formatINR(stats.cashInHand + stats.bankBalance + stats.onlinePaymentBalance)}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Cash + Bank + UPI</p>
                </div>
              </div>
            </div>
          </div>

          {/* Working Capital, Liquidity & Settlement Snapshot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="erp-card p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-slate-500">Cash in Hand</p>
                <p className="text-lg font-black text-emerald-700 mt-0.5">{formatINR(stats.cashInHand)}</p>
                <p className="text-[10px] text-slate-400">Counter &amp; petty cash</p>
              </div>
              <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold">Liquid</span>
            </div>
            <div className="erp-card p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-slate-500">Bank &amp; UPI Wallets</p>
                <p className="text-lg font-black text-indigo-700 mt-0.5">{formatINR(stats.bankBalance + stats.onlinePaymentBalance)}</p>
                <p className="text-[10px] text-slate-400">Bank {formatINR(stats.bankBalance)} + UPI {formatINR(stats.onlinePaymentBalance)}</p>
              </div>
              <span className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-extrabold">Bank/UPI</span>
            </div>
            <div className="erp-card p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-slate-500">Customer Receivables</p>
                <p className="text-lg font-black text-amber-700 mt-0.5">{formatINR(stats.customerOutstanding)}</p>
                <p className="text-[10px] text-slate-400">{stats.unpaidSalesCount || 0} open invoice(s) pending</p>
              </div>
              <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-extrabold">Receivable</span>
            </div>
            <div className="erp-card p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-slate-500">Supplier Payables</p>
                <p className="text-lg font-black text-rose-700 mt-0.5">{formatINR(stats.supplierOutstanding)}</p>
                <p className="text-[10px] text-slate-400">Net A/R vs A/P: {formatINR(stats.customerOutstanding - stats.supplierOutstanding, true)}</p>
              </div>
              <span className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-extrabold">Payable</span>
            </div>
          </div>
        </div>
      ) : tab === 'trial' ? (
        <div className="erp-card overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-teal-600" /> Trial Balance Summary
              </span>
              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input id="reports-trial-search" name="trial-search" type="text" value={trialSearch} onChange={(e) => setTrialSearch(e.target.value)} placeholder="Search account head..." className="input-light pl-9 bg-white" />
              </div>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold self-start sm:self-center ${
              Math.abs(totalDebits - totalCredits) < 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}>
              {Math.abs(totalDebits - totalCredits) < 1 ? 'Balanced (Dr = Cr)' : `Variance: ${formatINR(Math.abs(totalDebits - totalCredits))}`}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[560px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Account Head</th>
                  <th className="py-2.5 px-3 font-bold text-right">Total Debit (₹)</th>
                  <th className="py-2.5 px-3 font-bold text-right">Total Credit (₹)</th>
                  <th className="py-2.5 px-4 font-bold text-right">Net Position</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trialPage.paginatedItems.length > 0 ? trialPage.paginatedItems.map((r) => (
                  <tr key={r.accountHead} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-bold text-slate-800">{r.accountHead}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-600">{formatINR(r.debit, true)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-violet-600">{formatINR(r.credit, true)}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-slate-900">
                      {formatINR(Math.abs(r.debit - r.credit), true)} {r.debit >= r.credit ? 'Dr' : 'Cr'}
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={4} className="py-8 text-center text-slate-500">No matching accounts found.</td></tr>
                )}
                <tr className="bg-slate-50 font-black text-slate-900 border-t-2 border-slate-300">
                  <td className="py-3 px-4">GRAND TOTAL</td>
                  <td className="py-3 px-3 text-right text-emerald-700">{formatINR(totalDebits, true)}</td>
                  <td className="py-3 px-3 text-right text-violet-700">{formatINR(totalCredits, true)}</td>
                  <td className="py-3 px-4 text-right">{Math.abs(totalDebits - totalCredits) < 1 ? 'Balanced' : formatINR(Math.abs(totalDebits - totalCredits), true)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <TablePagination
            page={trialPage.page}
            totalPages={trialPage.totalPages}
            pageSize={trialPage.pageSize}
            totalItems={trialPage.totalItems}
            onPageChange={trialPage.setPage}
            onPageSizeChange={trialPage.setPageSize}
          />
        </div>
      ) : (
        <div className="erp-card overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input id="reports-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search voucher, account, narration..." className="input-light pl-9" />
              </div>
              <select id="reports-voucher-type-filter" name="voucher-type-filter" value={voucherTypeFilter} onChange={(e) => setVoucherTypeFilter(e.target.value)} className="select-compact">
                <option value="ALL">All Voucher Types</option>
                {voucherTypes.map((vt) => <option key={vt} value={vt}>{vt}</option>)}
              </select>
              <select id="reports-account-head-filter" name="account-head-filter" value={accountHeadFilter} onChange={(e) => setAccountHeadFilter(e.target.value)} className="select-compact">
                <option value="ALL">All Account Heads</option>
                {accountHeads.map((ah) => <option key={ah} value={ah}>{ah}</option>)}
              </select>
              {hasLedgerFilters && (
                <button onClick={resetLedgerFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              )}
            </div>
            <span className="text-xs font-bold text-slate-500">{filteredLedger.length} journal lines</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[720px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Voucher #</th>
                  <th className="py-2.5 px-3 font-bold">Type</th>
                  <th className="py-2.5 px-3 font-bold">Account Head</th>
                  <th className="py-2.5 px-3 font-bold">Narration</th>
                  <th className="py-2.5 px-3 font-bold text-right">Debit</th>
                  <th className="py-2.5 px-3 font-bold text-right">Credit</th>
                  <th className="py-2.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledgerPage.paginatedItems.length > 0 ? ledgerPage.paginatedItems.map((l) => (
                  <tr key={l._id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4">
                      <span className="font-bold text-slate-900 block">{l.voucherNumber}</span>
                      <span className="text-[10px] text-slate-400">{formatDate(l.date)}</span>
                    </td>
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded text-[10px] font-bold">{l.voucherType}</span></td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{l.accountHead}</td>
                    <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate">{l.narration || '—'}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-600">{l.debit > 0 ? formatINR(l.debit) : '—'}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-violet-600">{l.credit > 0 ? formatINR(l.credit) : '—'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => openEdit(l)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(l)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching ledger entries found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={ledgerPage.page}
            totalPages={ledgerPage.totalPages}
            pageSize={ledgerPage.pageSize}
            totalItems={ledgerPage.totalItems}
            onPageChange={ledgerPage.setPage}
            onPageSizeChange={ledgerPage.setPageSize}
          />
        </div>
      )}

      {/* Journal Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <h3 className="text-sm font-extrabold text-slate-900">{editing ? 'Edit Ledger Entry' : 'New Manual Journal Entry'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="reports-voucher-number" className="block text-xs font-bold text-slate-600 mb-1">Voucher Number</label>
                  <input id="reports-voucher-number" name="voucher-number" type="text" value={form.voucherNumber} onChange={(e) => setForm({ ...form, voucherNumber: e.target.value })} className="input-light font-mono" placeholder="Auto if blank" />
                </div>
                <div>
                  <label htmlFor="reports-voucher-type" className="block text-xs font-bold text-slate-600 mb-1">Voucher Type</label>
                  <select id="reports-voucher-type" name="voucher-type" value={form.voucherType} onChange={(e) => setForm({ ...form, voucherType: e.target.value as any })} className="input-light">
                    <option value="Journal">Journal</option>
                    <option value="Sale">Sale</option>
                    <option value="Purchase">Purchase</option>
                    <option value="Payment">Payment</option>
                    <option value="Receipt">Receipt</option>
                    <option value="Expense">Expense</option>
                    <option value="Income">Income</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="reports-account-head" className="block text-xs font-bold text-slate-600 mb-1">Account Head *</label>
                <input id="reports-account-head" name="account-head" type="text" required value={form.accountHead} onChange={(e) => setForm({ ...form, accountHead: e.target.value })} className="input-light" placeholder="e.g. Owner Capital, Depreciation" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="reports-debit" className="block text-xs font-bold text-slate-600 mb-1">Debit (₹)</label>
                  <input id="reports-debit" name="debit" type="number" min={0} step="0.01" value={form.debit} onChange={(e) => setForm({ ...form, debit: Number(e.target.value) })} placeholder="e.g. 5000" className="input-light" />
                </div>
                <div>
                  <label htmlFor="reports-credit" className="block text-xs font-bold text-slate-600 mb-1">Credit (₹)</label>
                  <input id="reports-credit" name="credit" type="number" min={0} step="0.01" value={form.credit} onChange={(e) => setForm({ ...form, credit: Number(e.target.value) })} placeholder="e.g. 5000" className="input-light" />
                </div>
              </div>
              <div>
                <label htmlFor="reports-narration" className="block text-xs font-bold text-slate-600 mb-1">Narration</label>
                <textarea id="reports-narration" name="narration" rows={2} value={form.narration} onChange={(e) => setForm({ ...form, narration: e.target.value })} placeholder="Journal adjustment details / voucher narration..." className="input-light" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold">{editing ? 'Update' : 'Post Journal'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
