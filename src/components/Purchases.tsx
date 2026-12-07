import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Supplier, Product, Purchase, Settings } from '../types';
import { Plus, Trash2, Edit2, Eye, CheckCircle, Search, Download, X, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportPurchasePdf, exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR, formatDate } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

interface DraftPurchaseItem {
  productId: string;
  name: string;
  quantity: number;
  purchaseRate: number;
  gstRate: number;
}

export default function Purchases() {
  const { notify, confirmAction } = useUI();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Paid' | 'Partial' | 'Unpaid'>('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'total_desc' | 'due_desc'>('date_desc');
  const [showModal, setShowModal] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);
  const [viewingPurchase, setViewingPurchase] = useState<Purchase | null>(null);

  const [supplierId, setSupplierId] = useState('');
  const [supplierBillNumber, setSupplierBillNumber] = useState('');
  const [items, setItems] = useState<DraftPurchaseItem[]>([]);
  const [applyGst, setApplyGst] = useState(true);
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getPurchases(), api.getSuppliers(), api.getProducts(), api.getSettings()])
      .then(([p, sup, prod, st]) => { setPurchases(p); setSuppliers(sup); setProducts(prod); setSettings(st); })
      .catch((err) => notify(err.message || 'Failed to load purchases', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const resetForm = () => {
    setEditingPurchase(null); setSupplierId(''); setSupplierBillNumber(''); setItems([]);
    setApplyGst(settings?.gstEnabled !== false);
    setAdditionalCharges(0); setAmountPaid(''); setPaymentMethod('Cash'); setNotes('');
  };

  const openCreate = () => { resetForm(); setShowModal(true); };

  const openEdit = (p: Purchase) => {
    setEditingPurchase(p);
    setSupplierId(p.supplierId);
    setSupplierBillNumber(p.supplierBillNumber || '');
    setApplyGst(p.gstEnabled ?? p.totalTax > 0);
    setItems(p.items.map((it) => ({ productId: it.productId, name: it.itemName, quantity: it.quantity, purchaseRate: it.purchaseRate, gstRate: it.gstRate })));
    setAdditionalCharges(p.additionalCharges || 0);
    setAmountPaid(String(p.amountPaid));
    setPaymentMethod(p.paymentMethod);
    setNotes(p.notes || '');
    setShowModal(true);
  };

  const addProductItem = (productId: string) => {
    const p = products.find((prod) => prod._id === productId);
    if (p) setItems((prev) => [...prev, { productId: p._id, name: p.name, quantity: 1, purchaseRate: p.purchasePrice, gstRate: p.gstRate }]);
  };

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.purchaseRate, 0);
  const totalTax = applyGst ? items.reduce((sum, item) => sum + (item.quantity * item.purchaseRate * item.gstRate) / 100, 0) : 0;
  const grandTotal = Number((subtotal + totalTax + Number(additionalCharges || 0)).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) { notify('Please select a supplier', 'warning'); return; }
    if (items.length === 0) { notify('Please add at least one product', 'warning'); return; }

    const formattedItems = items.map((item) => {
      const taxable = item.quantity * item.purchaseRate;
      const effectiveGstRate = applyGst ? item.gstRate : 0;
      const tax = (taxable * effectiveGstRate) / 100;
      return {
        productId: item.productId, itemName: item.name, quantity: Math.max(1, item.quantity),
        purchaseRate: item.purchaseRate, gstRate: effectiveGstRate, taxableAmount: Number(taxable.toFixed(2)),
        totalAmount: Number((taxable + tax).toFixed(2))
      };
    });

    const parsedPaid = amountPaid === '' ? (paymentMethod === 'Credit' ? 0 : grandTotal) : Math.min(grandTotal, Math.max(0, Number(amountPaid)));
    const payload = {
      supplierId, supplierBillNumber, items: formattedItems, subtotal: Number(subtotal.toFixed(2)),
      totalTax: Number(totalTax.toFixed(2)), gstEnabled: applyGst, additionalCharges: Number(additionalCharges || 0),
      grandTotal, amountPaid: parsedPaid, paymentMethod, notes
    };

    try {
      if (editingPurchase) {
        await api.updatePurchase(editingPurchase._id, payload);
        notify(`Purchase ${editingPurchase.purchaseInvoiceNumber} updated!`, 'success');
      } else {
        await api.createPurchase(payload);
        notify('Purchase bill recorded!', 'success');
      }
      setShowModal(false); resetForm(); loadData();
    } catch (err: any) { notify(err.message || 'Failed to save purchase', 'error'); }
  };

  const handleMarkPaid = async (p: Purchase) => {
    try {
      await api.updatePurchase(p._id, { amountPaid: p.grandTotal, paymentMethod: p.paymentMethod === 'Credit' ? 'Bank Transfer' : p.paymentMethod });
      notify(`Purchase ${p.purchaseInvoiceNumber} marked Paid!`, 'success');
      loadData();
    } catch (err: any) { notify(err.message || 'Update failed', 'error'); }
  };

  const handleDelete = async (p: Purchase) => {
    const ok = await confirmAction({
      title: `Delete Purchase ${p.purchaseInvoiceNumber}?`,
      message: 'Reverses added stock and supplier payable balances.',
      confirmLabel: 'Delete Purchase',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deletePurchase(p._id);
      notify(`Purchase ${p.purchaseInvoiceNumber} deleted`, 'success');
      loadData();
    } catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const paymentMethods = useMemo(() => Array.from(new Set(purchases.map((p) => p.paymentMethod).filter(Boolean))), [purchases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = purchases.filter((p) => {
      const matchesSearch =
        !q ||
        p.purchaseInvoiceNumber.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q) ||
        (p.supplierBillNumber || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || p.paymentStatus === statusFilter;
      const matchesMethod = methodFilter === 'ALL' || p.paymentMethod === methodFilter;
      return matchesSearch && matchesStatus && matchesMethod;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.purchaseDate).getTime() - new Date(b.purchaseDate).getTime();
      if (sortBy === 'total_desc') return b.grandTotal - a.grandTotal;
      if (sortBy === 'due_desc') return b.balanceDue - a.balanceDue;
      return new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime();
    });
  }, [purchases, search, statusFilter, methodFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || statusFilter !== 'ALL' || methodFilter !== 'ALL' || sortBy !== 'date_desc');
  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setMethodFilter('ALL');
    setSortBy('date_desc');
  };

  const handleExport = () => {
    exportToCsv(
      'purchase-bills',
      ['Purchase #', 'Supplier Bill #', 'Date', 'Supplier', 'Subtotal', 'Tax', 'Grand Total', 'Paid', 'Balance Due', 'Status'],
      filtered.map((p) => [p.purchaseInvoiceNumber, p.supplierBillNumber || '', formatDate(p.purchaseDate), p.supplierName, p.subtotal, p.totalTax, p.grandTotal, p.amountPaid, p.balanceDue, p.paymentStatus])
    );
    notify('Purchases exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'purchase-bills-report',
      title: 'Purchase Bills',
      subtitle: `${filtered.length} Bills`,
      summary: [
        { label: 'Total Purchases', value: pdfMoney(filtered.reduce((s, p) => s + p.grandTotal, 0), false) },
        { label: 'Paid to Vendors', value: pdfMoney(filtered.reduce((s, p) => s + p.amountPaid, 0), false) },
        { label: 'Payable Due', value: pdfMoney(filtered.reduce((s, p) => s + p.balanceDue, 0), false) },
        { label: 'Input Tax Credit', value: pdfMoney(filtered.reduce((s, p) => s + p.totalTax, 0), false) }
      ],
      columns: ['Purchase #', 'Bill #', 'Date', 'Supplier', 'Total', 'Paid', 'Due', 'Status'],
      rows: filtered.map((p) => [
        p.purchaseInvoiceNumber,
        p.supplierBillNumber || 'N/A',
        formatDate(p.purchaseDate),
        p.supplierName,
        pdfMoney(p.grandTotal),
        pdfMoney(p.amountPaid),
        pdfMoney(p.balanceDue),
        p.paymentStatus
      ]),
      rightAlignCols: [4, 5, 6],
      settings
    });
    notify('Purchases PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="purchase bills" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Total Purchases ({filtered.length})</p>
          <p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">{formatINR(filtered.reduce((s, p) => s + p.grandTotal, 0))}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Paid to Vendors</p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">{formatINR(filtered.reduce((s, p) => s + p.amountPaid, 0))}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Payable Due</p>
          <p className="text-lg sm:text-xl font-black text-amber-600 mt-0.5">{formatINR(filtered.reduce((s, p) => s + p.balanceDue, 0))}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Input Tax Credit</p>
          <p className="text-lg sm:text-xl font-black text-purple-700 mt-0.5">{formatINR(filtered.reduce((s, p) => s + p.totalTax, 0))}</p>
        </div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="purchases-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search purchase #, bill no, supplier..." className="input-light pl-9" />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['ALL', 'Paid', 'Partial', 'Unpaid'] as const).map((st) => (
                <button key={st} onClick={() => setStatusFilter(st)} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${statusFilter === st ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {st}
                </button>
              ))}
            </div>
            <select id="purchases-method-filter" name="method-filter" value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Methods</option>
              {paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <select id="purchases-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="date_desc">Sort: Newest</option>
              <option value="date_asc">Sort: Oldest</option>
              <option value="total_desc">Highest Total</option>
              <option value="due_desc">Highest Due</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-violet-600" /> PDF</button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> New Purchase</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Purchase # &amp; Bill</th>
                <th className="py-2.5 px-3 font-bold">Supplier</th>
                <th className="py-2.5 px-3 font-bold text-right">Grand Total</th>
                <th className="py-2.5 px-3 font-bold text-right">Paid</th>
                <th className="py-2.5 px-3 font-bold text-right">Balance Due</th>
                <th className="py-2.5 px-3 font-bold">Status</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading purchase bills...</td></tr>
              ) : pagination.paginatedItems.length > 0 ? pagination.paginatedItems.map((p) => {
                const isGst = p.gstEnabled ?? p.totalTax > 0;
                return (
                <tr key={p._id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-violet-600">{p.purchaseInvoiceNumber}</span>
                      {!isGst && (
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 text-[9.5px] font-bold">
                          Non-GST
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400">Bill: {p.supplierBillNumber || 'N/A'} • {formatDate(p.purchaseDate)}</span>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">{p.supplierName}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-900">{formatINR(p.grandTotal)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-emerald-600">{formatINR(p.amountPaid)}</td>
                  <td className="py-2.5 px-3 text-right font-semibold text-amber-600">{formatINR(p.balanceDue)}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-700' : p.paymentStatus === 'Partial' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}`}>
                      {p.paymentStatus}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-0.5">
                      {p.paymentStatus !== 'Paid' && (
                        <button onClick={() => handleMarkPaid(p)} title="Mark Paid" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><CheckCircle className="w-3.5 h-3.5" /></button>
                      )}
                      <button onClick={() => setViewingPurchase(p)} title="View" className="p-1.5 text-violet-600 hover:bg-violet-50 rounded-lg"><Eye className="w-3.5 h-3.5" /></button>
                      <button onClick={() => { exportPurchasePdf(p, settings); notify(`Downloaded ${p.purchaseInvoiceNumber}.pdf`, 'success'); }} title="Download PDF" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><FileDown className="w-3.5 h-3.5" /></button>
                      <button onClick={() => openEdit(p)} title="Edit" className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(p)} title="Delete" className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
                );
              }) : (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No purchase bills found.</td></tr>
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

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full border border-slate-200 shadow-2xl my-auto max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                {editingPurchase
                  ? `Edit ${applyGst ? 'GST Purchase' : 'Non-GST Purchase'} ${editingPurchase.purchaseInvoiceNumber}`
                  : applyGst
                  ? 'Record GST Purchase Bill'
                  : 'Record Non-GST Purchase Bill'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
              {/* Quick Optional GST Switch */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <span className="text-xs font-extrabold text-slate-800 block">
                    GST Tax Option <span className="font-semibold text-slate-400">(Optional)</span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {applyGst
                      ? 'Input GST (ITC) included per product'
                      : 'Simple Non-GST purchase bill — ₹0 GST applied'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setApplyGst(true)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                      applyGst
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    With GST
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyGst(false)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                      !applyGst
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Without GST
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="purchases-supplier" className="block text-xs font-bold text-slate-600 mb-1">Supplier *</label>
                  <select id="purchases-supplier" name="supplier" required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="input-light">
                    <option value="">-- Choose Supplier --</option>
                    {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="purchases-supplier-bill" className="block text-xs font-bold text-slate-600 mb-1">Supplier Bill #</label>
                  <input id="purchases-supplier-bill" name="supplier-bill" type="text" value={supplierBillNumber} onChange={(e) => setSupplierBillNumber(e.target.value)} className="input-light" placeholder="INV-SUP-992" />
                </div>
                <div>
                  <label htmlFor="purchases-payment-method" className="block text-xs font-bold text-slate-600 mb-1">Payment Method</label>
                  <select id="purchases-payment-method" name="payment-method" value={paymentMethod} onChange={(e) => { setPaymentMethod(e.target.value); if (e.target.value === 'Credit') setAmountPaid('0'); }} className="input-light">
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Credit">Credit</option>
                  </select>
                </div>
              </div>
              <div className="p-3 bg-violet-50/50 rounded-xl border border-violet-100">
                <select id="purchases-select-7" name="select-7" onChange={(e) => { if (e.target.value) { addProductItem(e.target.value); e.target.value = ''; } }} className="input-light bg-white" defaultValue="">
                  <option value="">+ Add Product to Purchase</option>
                  {products.map((p) => <option key={p._id} value={p._id}>{p.name} (Cost: {formatINR(p.purchasePrice)})</option>)}
                </select>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs min-w-[500px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3">Product</th>
                      <th className="py-2 px-2">Qty</th>
                      <th className="py-2 px-2">Rate (₹)</th>
                      {applyGst && <th className="py-2 px-2">GST %</th>}
                      <th className="py-2 px-2">Total</th>
                      <th className="py-2 px-3 text-right">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.length > 0 ? items.map((it, idx) => {
                      const taxable = it.quantity * it.purchaseRate;
                      const total = taxable + (applyGst ? (taxable * it.gstRate) / 100 : 0);
                      return (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-bold">{it.name}</td>
                          <td className="py-2 px-2"><input name="quantity" type="number" min={1} value={it.quantity} onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, quantity: Math.max(1, Number(e.target.value)) } : x)))} placeholder="Qty" className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs" /></td>
                          <td className="py-2 px-2"><input name="purchase-rate" type="number" min={0} value={it.purchaseRate} onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, purchaseRate: Math.max(0, Number(e.target.value)) } : x)))} placeholder="Rate" className="w-24 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs" /></td>
                          {applyGst && (
                            <td className="py-2 px-2">
                              <select
                                name="gst-rate"
                                value={it.gstRate}
                                onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, gstRate: Number(e.target.value) } : x)))}
                                className="px-1.5 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-semibold"
                              >
                                <option value={0}>0%</option>
                                <option value={5}>5%</option>
                                <option value={12}>12%</option>
                                <option value={18}>18%</option>
                                <option value={28}>28%</option>
                              </select>
                            </td>
                          )}
                          <td className="py-2 px-2 font-bold text-violet-700">{formatINR(total, true)}</td>
                          <td className="py-2 px-3 text-right"><button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))} className="text-rose-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button></td>
                        </tr>
                      );
                    }) : <tr><td colSpan={applyGst ? 6 : 5} className="py-5 text-center text-slate-400">No items added.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <div><label htmlFor="purchases-additional-charges" className="block text-xs font-bold text-slate-600 mb-1">Additional Charges (₹)</label><input id="purchases-additional-charges" name="additional-charges" type="number" min={0} value={additionalCharges} onChange={(e) => setAdditionalCharges(Number(e.target.value))} placeholder="e.g. 250 (freight / packaging)" className="input-light" /></div>
                  <div><label htmlFor="purchases-notes" className="block text-xs font-bold text-slate-600 mb-1">Notes</label><textarea id="purchases-notes" name="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Supplier bill reference, delivery remarks..." className="input-light" /></div>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between"><span>Subtotal:</span><span className="font-bold">{formatINR(subtotal, true)}</span></div>
                  <div className="flex justify-between">
                    <span>{applyGst ? 'Input GST:' : 'GST (Optional):'}</span>
                    <span className={`font-bold ${applyGst ? 'text-violet-600' : 'text-slate-400'}`}>
                      {applyGst ? formatINR(totalTax, true) : 'Off (Non-GST)'}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-black border-t border-slate-200 pt-1.5"><span>Grand Total:</span><span>{formatINR(grandTotal, true)}</span></div>
                  <div className="pt-1.5 flex items-center gap-2">
                    <input id="purchases-amount-paid" name="amount-paid" type="number" min={0} max={grandTotal} step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder={`Paid (${grandTotal})`} className="input-light bg-white flex-1" />
                    <button type="button" onClick={() => setAmountPaid(String(grandTotal))} className="px-2.5 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-[11px] font-bold">Full</button>
                    <button type="button" onClick={() => setAmountPaid('0')} className="px-2.5 py-1.5 bg-amber-100 text-amber-700 rounded-lg text-[11px] font-bold">Credit</button>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-xs font-bold">{editingPurchase ? 'Update Bill' : 'Save Purchase'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingPurchase && (() => {
        const purIsGst = viewingPurchase.gstEnabled ?? viewingPurchase.totalTax > 0;
        return (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-6 border border-slate-200 shadow-2xl space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start gap-2 border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-black text-violet-600">PURCHASE VOUCHER</h2>
                  {!purIsGst && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                      Non-GST
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">Supplier: <strong className="text-slate-900">{viewingPurchase.supplierName}</strong></p>
              </div>
              <div className="sm:text-right"><p className="text-sm font-black">{viewingPurchase.purchaseInvoiceNumber}</p><p className="text-xs text-slate-500">{formatDate(viewingPurchase.purchaseDate)}</p></div>
            </div>
            <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
              <table className="w-full text-left text-xs min-w-[440px]">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Product</th>
                    <th className="p-2.5 text-right">Qty</th>
                    <th className="p-2.5 text-right">Rate</th>
                    {purIsGst && <th className="p-2.5 text-center">GST</th>}
                    <th className="p-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {viewingPurchase.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-semibold text-slate-800">{it.itemName}</td>
                      <td className="p-2.5 text-right">{it.quantity}</td>
                      <td className="p-2.5 text-right">{formatINR(it.purchaseRate)}</td>
                      {purIsGst && <td className="p-2.5 text-center">{it.gstRate}%</td>}
                      <td className="p-2.5 text-right font-bold">{formatINR(it.totalAmount, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <div className="w-full sm:w-64 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                <div className="flex justify-between"><span>Subtotal:</span><span>{formatINR(viewingPurchase.subtotal, true)}</span></div>
                {purIsGst && <div className="flex justify-between"><span>Input GST:</span><span>{formatINR(viewingPurchase.totalTax, true)}</span></div>}
                <div className="flex justify-between font-black border-t border-slate-200 pt-1"><span>Total:</span><span>{formatINR(viewingPurchase.grandTotal, true)}</span></div>
                <div className="flex justify-between text-emerald-600 font-bold"><span>Paid:</span><span>{formatINR(viewingPurchase.amountPaid, true)}</span></div>
                <div className="flex justify-between text-amber-600 font-bold"><span>Balance Due:</span><span>{formatINR(viewingPurchase.balanceDue, true)}</span></div>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => {
                  exportPurchasePdf(viewingPurchase, settings);
                  notify(`Downloaded ${viewingPurchase.purchaseInvoiceNumber}.pdf`, 'success');
                }}
                className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <FileDown className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button onClick={() => setViewingPurchase(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
