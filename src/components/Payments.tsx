import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Customer, Supplier, Payment, Settings } from '../types';
import { Plus, ArrowDownLeft, ArrowUpRight, Search, Edit2, Trash2, Download, X, Eye, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportPaymentPdf, exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR, formatDate } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

export default function Payments() {
  const { notify, confirmAction } = useUI();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'CustomerCollection' | 'SupplierPayment'>('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Payment | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);

  const [type, setType] = useState<'CustomerCollection' | 'SupplierPayment'>('CustomerCollection');
  const [partyId, setPartyId] = useState('');
  const [amount, setAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getPayments(), api.getCustomers(), api.getSuppliers(), api.getSettings()])
      .then(([p, c, s, st]) => { setPayments(p); setCustomers(c); setSuppliers(s); setSettings(st); })
      .catch((err) => notify(err.message || 'Load failed', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const openCreate = () => { setEditing(null); setType('CustomerCollection'); setPartyId(''); setAmount(0); setPaymentMethod('Cash'); setReferenceNumber(''); setNotes(''); setShowModal(true); };
  const openEdit = (p: Payment) => { setEditing(p); setType(p.type); setPartyId(p.partyId); setAmount(p.amount); setPaymentMethod(p.paymentMethod); setReferenceNumber(p.referenceNumber || ''); setNotes(p.notes || ''); setShowModal(true); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyId) { notify('Please select a party', 'warning'); return; }
    const party = type === 'CustomerCollection' ? customers.find((c) => c._id === partyId) : suppliers.find((s) => s._id === partyId);
    const partyName = party?.name || editing?.partyName || 'Unknown Party';
    try {
      const payload = { type, partyId, partyName, amount: Number(amount), paymentMethod, referenceNumber, notes };
      if (editing) { await api.updatePayment(editing._id, payload); notify('Payment updated!', 'success'); }
      else { await api.createPayment(payload); notify('Payment recorded!', 'success'); }
      setShowModal(false); loadData();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleDelete = async (p: Payment) => {
    const ok = await confirmAction({ title: `Delete Payment ${p.paymentNumber}?`, message: 'Reverses linked party and cash/bank balances.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deletePayment(p._id); notify('Payment deleted', 'success'); loadData(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const methods = useMemo(() => Array.from(new Set(payments.map((p) => p.paymentMethod).filter(Boolean))).sort(), [payments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = payments.filter((p) => {
      const mSearch = !q || `${p.paymentNumber} ${p.partyName} ${p.referenceNumber || ''} ${p.notes || ''}`.toLowerCase().includes(q);
      const mType = typeFilter === 'ALL' || p.type === typeFilter;
      const mMethod = methodFilter === 'ALL' || p.paymentMethod === methodFilter;
      return mSearch && mType && mMethod;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime();
      if (sortBy === 'amount_desc') return b.amount - a.amount;
      if (sortBy === 'amount_asc') return a.amount - b.amount;
      return new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime();
    });
  }, [payments, search, typeFilter, methodFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || typeFilter !== 'ALL' || methodFilter !== 'ALL' || sortBy !== 'date_desc');
  const resetFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setMethodFilter('ALL');
    setSortBy('date_desc');
  };

  const totalCol = payments.filter((p) => p.type === 'CustomerCollection').reduce((s, p) => s + p.amount, 0);
  const totalDis = payments.filter((p) => p.type === 'SupplierPayment').reduce((s, p) => s + p.amount, 0);

  const handleExport = () => {
    exportToCsv('payments', ['Payment #', 'Date', 'Type', 'Party', 'Method', 'Ref', 'Amount'],
      filtered.map((p) => [p.paymentNumber, formatDate(p.paymentDate), p.type, p.partyName, p.paymentMethod, p.referenceNumber || '', p.amount]));
    notify('Payments exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'payments-report',
      title: 'Payments & Receipts',
      subtitle: `${filtered.length} Transactions`,
      summary: [
        { label: 'Collections (In)', value: pdfMoney(totalCol, false) },
        { label: 'Payouts (Out)', value: pdfMoney(totalDis, false) },
        { label: 'Net Cashflow', value: pdfMoney(totalCol - totalDis, false) }
      ],
      columns: ['Payment #', 'Date', 'Type', 'Party', 'Method', 'Reference', 'Amount'],
      rows: filtered.map((p) => [
        p.paymentNumber,
        formatDate(p.paymentDate),
        p.type === 'CustomerCollection' ? 'Collection' : 'Payout',
        p.partyName,
        p.paymentMethod,
        p.referenceNumber || '—',
        `${p.type === 'CustomerCollection' ? '+' : '-'}${pdfMoney(p.amount)}`
      ]),
      rightAlignCols: [6],
      settings
    });
    notify('Payments PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="payments & receipts" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Customer Collections (In)</p><p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">+{formatINR(totalCol)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Supplier Payouts (Out)</p><p className="text-lg sm:text-xl font-black text-purple-700 mt-0.5">-{formatINR(totalDis)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Net Payment Cashflow</p><p className={`text-lg sm:text-xl font-black mt-0.5 ${totalCol - totalDis >= 0 ? 'text-indigo-700' : 'text-rose-600'}`}>{formatINR(totalCol - totalDis)}</p></div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="payments-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search payment #, party, ref..." className="input-light pl-9" />
            </div>
            <div className="flex gap-1">
              {[{ id: 'ALL', label: 'All' }, { id: 'CustomerCollection', label: 'Collections' }, { id: 'SupplierPayment', label: 'Payouts' }].map((t) => (
                <button key={t.id} onClick={() => setTypeFilter(t.id as any)} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${typeFilter === t.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <select id="payments-method-filter" name="method-filter" value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Methods</option>
              {methods.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <select id="payments-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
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
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-emerald-600" /> PDF</button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Record Payment</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr><th className="py-2.5 px-4 font-bold">Payment # &amp; Date</th><th className="py-2.5 px-3 font-bold">Type</th><th className="py-2.5 px-3 font-bold">Party</th><th className="py-2.5 px-3 font-bold">Method</th><th className="py-2.5 px-3 font-bold">Reference</th><th className="py-2.5 px-3 font-bold text-right">Amount</th><th className="py-2.5 px-4 font-bold text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading payments...</td></tr> : pagination.paginatedItems.length > 0 ? pagination.paginatedItems.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4"><span className="font-bold text-slate-900 block">{p.paymentNumber}</span><span className="text-[10px] text-slate-400">{formatDate(p.paymentDate)}</span></td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${p.type === 'CustomerCollection' ? 'bg-emerald-100 text-emerald-700' : 'bg-purple-100 text-purple-700'}`}>
                      {p.type === 'CustomerCollection' ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                      {p.type === 'CustomerCollection' ? 'Collection' : 'Payout'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">{p.partyName}</td>
                  <td className="py-2.5 px-3 text-slate-600">{p.paymentMethod}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-500">{p.referenceNumber || '—'}</td>
                  <td className={`py-2.5 px-3 text-right font-extrabold ${p.type === 'CustomerCollection' ? 'text-emerald-600' : 'text-purple-600'}`}>{p.type === 'CustomerCollection' ? '+' : '-'}{formatINR(p.amount)}</td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-0.5">
                      <button onClick={() => setReceipt(p)} title="View Voucher" className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"><Eye className="w-3.5 h-3.5" /></button>
                      <button onClick={() => { exportPaymentPdf(p, settings); notify(`Downloaded ${p.paymentNumber}.pdf`, 'success'); }} title="Download PDF" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><FileDown className="w-3.5 h-3.5" /></button>
                      <button onClick={() => openEdit(p)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(p)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching payments found.</td></tr>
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

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <h3 className="text-sm font-extrabold">{editing ? `Edit ${editing.paymentNumber}` : 'Record Payment'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div><label htmlFor="payments-type" className="block text-xs font-bold text-slate-600 mb-1">Type</label><select id="payments-type" name="type" value={type} onChange={(e) => { setType(e.target.value as any); setPartyId(''); }} className="input-light"><option value="CustomerCollection">Customer Collection (In)</option><option value="SupplierPayment">Supplier Payout (Out)</option></select></div>
              <div><label htmlFor="payments-party" className="block text-xs font-bold text-slate-600 mb-1">Party *</label><select id="payments-party" name="party" required value={partyId} onChange={(e) => setPartyId(e.target.value)} className="input-light"><option value="">-- Select --</option>{type === 'CustomerCollection' ? customers.map((c) => <option key={c._id} value={c._id}>{c.name} (Due: {formatINR(c.currentBalance)})</option>) : suppliers.map((s) => <option key={s._id} value={s._id}>{s.name} (Payable: {formatINR(s.currentBalance)})</option>)}</select></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="payments-amount" className="block text-xs font-bold text-slate-600 mb-1">Amount (₹) *</label><input id="payments-amount" name="amount" type="number" required min={1} step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value))} placeholder="e.g. 12500" className="input-light" /></div>
                <div><label htmlFor="payments-method" className="block text-xs font-bold text-slate-600 mb-1">Method</label><select id="payments-method" name="method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input-light"><option value="Cash">Cash</option><option value="Bank Transfer">Bank Transfer</option><option value="UPI">UPI</option><option value="Card">Card</option><option value="Cheque">Cheque</option></select></div>
              </div>
              <div><label htmlFor="payments-reference-utr" className="block text-xs font-bold text-slate-600 mb-1">Reference / UTR</label><input id="payments-reference-utr" name="reference-utr" type="text" value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} placeholder="e.g. UTR4088129045 / NEFT Ref" className="input-light font-mono" /></div>
              <div><label htmlFor="payments-notes" className="block text-xs font-bold text-slate-600 mb-1">Notes</label><textarea id="payments-notes" name="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Settlement against Invoice INV-2026-0008" className="input-light" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold">{editing ? 'Update' : 'Save Payment'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {receipt && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-3">
            <div className="text-center border-b border-slate-200 pb-3"><h3 className="text-base font-black text-emerald-600">{receipt.type === 'CustomerCollection' ? 'PAYMENT RECEIPT' : 'PAYMENT VOUCHER'}</h3><p className="text-xs font-bold text-slate-500">{receipt.paymentNumber}</p></div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Party:</span><span className="font-bold">{receipt.partyName}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Date:</span><span>{formatDate(receipt.paymentDate)}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Method:</span><span>{receipt.paymentMethod}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Reference:</span><span className="font-mono">{receipt.referenceNumber || 'N/A'}</span></div>
              <div className="flex justify-between py-2.5 px-3 bg-emerald-50 rounded-xl font-black text-sm text-emerald-700"><span>Amount:</span><span>{formatINR(receipt.amount, true)}</span></div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => {
                  exportPaymentPdf(receipt, settings);
                  notify(`Downloaded ${receipt.paymentNumber}.pdf`, 'success');
                }}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <FileDown className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button onClick={() => setReceipt(null)} className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
