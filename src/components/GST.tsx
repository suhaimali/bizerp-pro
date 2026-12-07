import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Sale, Purchase, GstFiling, Settings } from '../types';
import { Download, Plus, Edit2, Trash2, CheckCircle2, X, Search, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR, formatDate } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

export default function GST() {
  const { notify, confirmAction } = useUI();
  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [filings, setFilings] = useState<GstFiling[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'filings' | 'sales' | 'purchases'>('filings');
  const [search, setSearch] = useState('');
  const [returnTypeFilter, setReturnTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<GstFiling | null>(null);
  const [form, setForm] = useState({
    returnType: 'GSTR-3B' as GstFiling['returnType'], period: 'Dec 2026',
    taxableValue: 0, outputTax: 0, inputTaxCredit: 0, status: 'Pending' as GstFiling['status'], arnNumber: '', notes: ''
  });

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getSales(), api.getPurchases(), api.getGstFilings(), api.getSettings()])
      .then(([s, p, f, st]) => { setSales(s); setPurchases(p); setFilings(f); setSettings(st); })
      .catch((err) => notify(err.message || 'Load failed', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const totalOutputTax = sales.reduce((sum, s) => sum + s.totalTax, 0);
  const totalInputTax = purchases.reduce((sum, p) => sum + p.totalTax, 0);
  const totalTaxableSales = sales.reduce((sum, s) => sum + s.subtotal, 0);
  const netTaxPayable = Math.max(0, totalOutputTax - totalInputTax);

  const openCreate = () => {
    setEditing(null);
    setForm({ returnType: 'GSTR-3B', period: 'Dec 2026', taxableValue: Number(totalTaxableSales.toFixed(2)), outputTax: Number(totalOutputTax.toFixed(2)), inputTaxCredit: Number(totalInputTax.toFixed(2)), status: 'Pending', arnNumber: '', notes: '' });
    setShowModal(true);
  };

  const openEdit = (f: GstFiling) => {
    setEditing(f);
    setForm({ returnType: f.returnType, period: f.period, taxableValue: f.taxableValue, outputTax: f.outputTax, inputTaxCredit: f.inputTaxCredit, status: f.status, arnNumber: f.arnNumber || '', notes: f.notes || '' });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const netPayable = Math.max(0, Number((form.outputTax - form.inputTaxCredit).toFixed(2)));
    try {
      const payload = { ...form, netPayable, filedDate: form.status !== 'Pending' ? new Date().toISOString() : undefined };
      if (editing) { await api.updateGstFiling(editing._id, payload); notify('GST return updated!', 'success'); }
      else { await api.createGstFiling(payload); notify('GST return added!', 'success'); }
      setShowModal(false); loadData();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleMarkFiled = async (f: GstFiling) => {
    try {
      await api.updateGstFiling(f._id, { status: f.status === 'Pending' ? 'Filed' : 'Paid', filedDate: new Date().toISOString() });
      notify(`${f.returnType} (${f.period}) updated!`, 'success');
      loadData();
    } catch (err: any) { notify(err.message || 'Failed', 'error'); }
  };

  const handleDelete = async (f: GstFiling) => {
    const ok = await confirmAction({ title: `Delete ${f.returnType} (${f.period})?`, message: 'Removes filing record from tax history.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteGstFiling(f._id); notify('GST filing deleted', 'success'); loadData(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const filteredFilings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return filings.filter((f) => {
      const mSearch = !q || `${f.returnType} ${f.period} ${f.arnNumber || ''} ${f.notes || ''}`.toLowerCase().includes(q);
      const mType = returnTypeFilter === 'ALL' || f.returnType === returnTypeFilter;
      const mStatus = statusFilter === 'ALL' || f.status === statusFilter;
      return mSearch && mType && mStatus;
    });
  }, [filings, search, returnTypeFilter, statusFilter]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => !q || `${s.invoiceNumber} ${s.customerName} ${s.customerGstin || ''}`.toLowerCase().includes(q));
  }, [sales, search]);

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchases.filter((p) => !q || `${p.purchaseInvoiceNumber} ${p.supplierName}`.toLowerCase().includes(q));
  }, [purchases, search]);

  const filingsPage = usePagination(filteredFilings, 10);
  const salesPage = usePagination(filteredSales, 10);
  const purchasesPage = usePagination(filteredPurchases, 10);
  const activePage = tab === 'filings' ? filingsPage : tab === 'sales' ? salesPage : purchasesPage;

  const hasFilters = Boolean(search || (tab === 'filings' && (returnTypeFilter !== 'ALL' || statusFilter !== 'ALL')));
  const resetFilters = () => {
    setSearch('');
    setReturnTypeFilter('ALL');
    setStatusFilter('ALL');
  };

  const handleExport = () => {
    if (tab === 'sales') exportToCsv('gstr1-sales', ['Invoice #', 'Date', 'Customer', 'GSTIN', 'Taxable', 'CGST', 'SGST', 'Total GST'], filteredSales.map((s) => [s.invoiceNumber, formatDate(s.invoiceDate), s.customerName, s.customerGstin || '', s.subtotal, s.cgstTotal, s.sgstTotal, s.totalTax]));
    else if (tab === 'purchases') exportToCsv('gstr2b-itc', ['Purchase #', 'Date', 'Supplier', 'Taxable', 'ITC', 'Total'], filteredPurchases.map((p) => [p.purchaseInvoiceNumber, formatDate(p.purchaseDate), p.supplierName, p.subtotal, p.totalTax, p.grandTotal]));
    else exportToCsv('gst-filings', ['Return', 'Period', 'Taxable', 'Output', 'ITC', 'Net', 'Status', 'ARN'], filteredFilings.map((f) => [f.returnType, f.period, f.taxableValue, f.outputTax, f.inputTaxCredit, f.netPayable, f.status, f.arnNumber || '']));
    notify('GST data exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    const summary = [
      { label: 'Taxable Turnover', value: pdfMoney(totalTaxableSales, false) },
      { label: 'Output GST', value: pdfMoney(totalOutputTax, false) },
      { label: 'Input Tax Credit', value: pdfMoney(totalInputTax, false) },
      { label: 'Net GST Payable', value: pdfMoney(netTaxPayable, false) }
    ];
    if (tab === 'sales') {
      exportTablePdf({
        filename: 'gstr1-sales-register',
        title: 'GSTR-1 Outward Sales Register',
        subtitle: `${filteredSales.length} Invoices`,
        summary,
        columns: ['Invoice #', 'Date', 'Customer', 'GSTIN', 'Taxable', 'CGST', 'SGST', 'Total GST'],
        rows: filteredSales.map((s) => [
          s.invoiceNumber, formatDate(s.invoiceDate), s.customerName, s.customerGstin || 'Unregistered',
          pdfMoney(s.subtotal), pdfMoney(s.cgstTotal), pdfMoney(s.sgstTotal), pdfMoney(s.totalTax)
        ]),
        rightAlignCols: [4, 5, 6, 7],
        settings
      });
    } else if (tab === 'purchases') {
      exportTablePdf({
        filename: 'gstr2b-itc-register',
        title: 'GSTR-2B Input Tax Credit Register',
        subtitle: `${filteredPurchases.length} Purchases`,
        summary,
        columns: ['Purchase #', 'Supplier', 'Date', 'Taxable Value', 'Input GST (ITC)'],
        rows: filteredPurchases.map((p) => [
          p.purchaseInvoiceNumber, p.supplierName, formatDate(p.purchaseDate), pdfMoney(p.subtotal), pdfMoney(p.totalTax)
        ]),
        rightAlignCols: [3, 4],
        settings
      });
    } else {
      exportTablePdf({
        filename: 'gst-filings-report',
        title: 'GST Filings & Tax Summary',
        subtitle: `${filteredFilings.length} Returns`,
        summary,
        columns: ['Return', 'Period', 'Taxable', 'Output GST', 'ITC', 'Net Payable', 'Status', 'ARN'],
        rows: filteredFilings.map((f) => [
          f.returnType, f.period, pdfMoney(f.taxableValue), pdfMoney(f.outputTax),
          pdfMoney(f.inputTaxCredit), pdfMoney(f.netPayable), f.status, f.arnNumber || '—'
        ]),
        rightAlignCols: [2, 3, 4, 5],
        settings
      });
    }
    notify('GST PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="GST & filings" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {settings?.gstEnabled === false && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Non-GST Mode Active:</strong> GST billing is currently off by default in Business Settings. Invoices with <strong>With GST</strong> enabled still appear here automatically.
          </span>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Taxable Turnover</p><p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">{formatINR(totalTaxableSales)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Output Tax (Sales)</p><p className="text-lg sm:text-xl font-black text-indigo-700 mt-0.5">{formatINR(totalOutputTax)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Input Tax Credit (ITC)</p><p className="text-lg sm:text-xl font-black text-purple-700 mt-0.5">{formatINR(totalInputTax)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Net GST Payable</p><p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">{formatINR(netTaxPayable)}</p></div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 no-print">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="flex flex-wrap gap-1">
              {[
                { id: 'filings', label: `Filings (${filings.length})` },
                { id: 'sales', label: `GSTR-1 Sales (${sales.length})` },
                { id: 'purchases', label: `GSTR-2B ITC (${purchases.length})` }
              ].map((t) => (
                <button key={t.id} onClick={() => setTab(t.id as any)} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${tab === t.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="gst-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search period, party, ARN..." className="input-light pl-9" />
            </div>
            {tab === 'filings' && (
              <>
                <select id="gst-return-type-filter" name="return-type-filter" value={returnTypeFilter} onChange={(e) => setReturnTypeFilter(e.target.value)} className="select-compact">
                  <option value="ALL">All Returns</option>
                  <option value="GSTR-1">GSTR-1</option>
                  <option value="GSTR-3B">GSTR-3B</option>
                  <option value="GSTR-9">GSTR-9</option>
                </select>
                <select id="gst-status-filter" name="status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select-compact">
                  <option value="ALL">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Filed">Filed</option>
                  <option value="Paid">Paid</option>
                </select>
              </>
            )}
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF</button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> New Return</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {tab === 'filings' ? (
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr><th className="py-2.5 px-4 font-bold">Return &amp; Period</th><th className="py-2.5 px-3 font-bold text-right">Taxable</th><th className="py-2.5 px-3 font-bold text-right">Output GST</th><th className="py-2.5 px-3 font-bold text-right">ITC</th><th className="py-2.5 px-3 font-bold text-right">Net Payable</th><th className="py-2.5 px-3 font-bold">Status / ARN</th><th className="py-2.5 px-4 font-bold text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading...</td></tr> : filingsPage.paginatedItems.length > 0 ? filingsPage.paginatedItems.map((f) => (
                  <tr key={f._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4"><span className="font-bold text-indigo-600 block">{f.returnType}</span><span className="text-[10px] text-slate-500">{f.period}</span></td>
                    <td className="py-2.5 px-3 text-right">{formatINR(f.taxableValue)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-indigo-600">{formatINR(f.outputTax)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-purple-600">{formatINR(f.inputTaxCredit)}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700">{formatINR(f.netPayable)}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${f.status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : f.status === 'Filed' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>{f.status}</span>
                      {f.arnNumber && <span className="block text-[10px] font-mono text-slate-400 mt-0.5">{f.arnNumber}</span>}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        {f.status !== 'Paid' && <button onClick={() => handleMarkFiled(f)} title="Advance Status" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><CheckCircle2 className="w-3.5 h-3.5" /></button>}
                        <button onClick={() => openEdit(f)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(f)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching GST filings found.</td></tr>
                )}
              </tbody>
            </table>
          ) : tab === 'sales' ? (
            <table className="w-full text-left text-xs min-w-[620px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr><th className="py-2.5 px-4 font-bold">Invoice #</th><th className="py-2.5 px-3 font-bold">Customer &amp; GSTIN</th><th className="py-2.5 px-3 font-bold text-right">Taxable</th><th className="py-2.5 px-3 font-bold text-right">CGST</th><th className="py-2.5 px-3 font-bold text-right">SGST</th><th className="py-2.5 px-4 font-bold text-right">Total GST</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesPage.paginatedItems.length > 0 ? salesPage.paginatedItems.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-bold text-indigo-600">
                      {s.invoiceNumber}
                      {(s.gstEnabled === false || s.totalTax === 0) && (
                        <span className="ml-1.5 px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 text-[9.5px] font-bold">
                          Non-GST
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3"><span className="font-semibold text-slate-800 block">{s.customerName}</span><span className="text-[10px] font-mono text-slate-400">{s.customerGstin || 'Unregistered'}</span></td>
                    <td className="py-2.5 px-3 text-right">{formatINR(s.subtotal)}</td>
                    <td className="py-2.5 px-3 text-right">{formatINR(s.cgstTotal)}</td>
                    <td className="py-2.5 px-3 text-right">{formatINR(s.sgstTotal)}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-emerald-600">{formatINR(s.totalTax)}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-500">No matching GSTR-1 sales found.</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs min-w-[600px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr><th className="py-2.5 px-4 font-bold">Purchase #</th><th className="py-2.5 px-3 font-bold">Supplier</th><th className="py-2.5 px-3 font-bold">Date</th><th className="py-2.5 px-3 font-bold text-right">Taxable</th><th className="py-2.5 px-4 font-bold text-right">Input GST (ITC)</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchasesPage.paginatedItems.length > 0 ? purchasesPage.paginatedItems.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-bold text-violet-600">
                      {p.purchaseInvoiceNumber}
                      {(p.gstEnabled === false || p.totalTax === 0) && (
                        <span className="ml-1.5 px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 text-[9.5px] font-bold">
                          Non-GST
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{p.supplierName}</td>
                    <td className="py-2.5 px-3 text-slate-500">{formatDate(p.purchaseDate)}</td>
                    <td className="py-2.5 px-3 text-right">{formatINR(p.subtotal)}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-purple-600">{formatINR(p.totalTax)}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={5} className="py-8 text-center text-slate-500">No matching GSTR-2B purchases found.</td></tr>
                )}
              </tbody>
            </table>
          )}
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
              <h3 className="text-sm font-extrabold text-slate-900">{editing ? 'Edit GST Filing' : 'Create GST Filing'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="gst-return-type" className="block text-xs font-bold text-slate-600 mb-1">Return Type</label><select id="gst-return-type" name="return-type" value={form.returnType} onChange={(e) => setForm({ ...form, returnType: e.target.value as any })} className="input-light"><option value="GSTR-1">GSTR-1</option><option value="GSTR-3B">GSTR-3B</option><option value="GSTR-9">GSTR-9</option></select></div>
                <div><label htmlFor="gst-period" className="block text-xs font-bold text-slate-600 mb-1">Period *</label><input id="gst-period" name="period" type="text" required value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} placeholder="e.g. Dec 2026" className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label htmlFor="gst-taxable" className="block text-xs font-bold text-slate-600 mb-1">Taxable (₹)</label><input id="gst-taxable" name="taxable" type="number" step="0.01" value={form.taxableValue} onChange={(e) => setForm({ ...form, taxableValue: Number(e.target.value) })} placeholder="0.00" className="input-light" /></div>
                <div><label htmlFor="gst-output" className="block text-xs font-bold text-slate-600 mb-1">Output (₹)</label><input id="gst-output" name="output" type="number" step="0.01" value={form.outputTax} onChange={(e) => setForm({ ...form, outputTax: Number(e.target.value) })} placeholder="0.00" className="input-light" /></div>
                <div><label htmlFor="gst-itc" className="block text-xs font-bold text-slate-600 mb-1">ITC (₹)</label><input id="gst-itc" name="itc" type="number" step="0.01" value={form.inputTaxCredit} onChange={(e) => setForm({ ...form, inputTaxCredit: Number(e.target.value) })} placeholder="0.00" className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="gst-status" className="block text-xs font-bold text-slate-600 mb-1">Status</label><select id="gst-status" name="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as any })} className="input-light"><option value="Pending">Pending</option><option value="Filed">Filed</option><option value="Paid">Paid</option></select></div>
                <div><label htmlFor="gst-arn-number" className="block text-xs font-bold text-slate-600 mb-1">ARN Number</label><input id="gst-arn-number" name="arn-number" type="text" value={form.arnNumber} onChange={(e) => setForm({ ...form, arnNumber: e.target.value.toUpperCase() })} placeholder="e.g. AA2712260991234" className="input-light font-mono uppercase" /></div>
              </div>
              <div><label htmlFor="gst-notes" className="block text-xs font-bold text-slate-600 mb-1">Notes</label><textarea id="gst-notes" name="notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. Filed on GST portal via HDFC NetBanking" className="input-light" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold">{editing ? 'Update' : 'Save Return'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
