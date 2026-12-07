import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Customer, Product, Service, Sale, Settings } from '../types';
import { Plus, Trash2, CheckCircle, Search, Edit2, Eye, Download, X, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportInvoicePdf, exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR, formatDate } from '../utils/format';
import AppLogo from './AppLogo';
import TablePagination, { usePagination } from './TablePagination';

interface DraftItem {
  itemType: 'Product' | 'Service';
  id: string;
  name: string;
  hsnCode: string;
  quantity: number;
  unit: string;
  price: number;
  discount: number;
  gstRate: number;
}

export default function Sales() {
  const { notify, confirmAction } = useUI();
  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Paid' | 'Partial' | 'Unpaid'>('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'total_desc' | 'due_desc'>('date_desc');
  const [showModal, setShowModal] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Sale | null>(null);

  const [customerId, setCustomerId] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [applyGst, setApplyGst] = useState(true);
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getSales(), api.getCustomers(), api.getProducts(), api.getServices(), api.getSettings()])
      .then(([s, c, p, sv, st]) => {
        setSales(s);
        setCustomers(c);
        setProducts(p);
        setServices(sv);
        setSettings(st);
      })
      .catch((err) => notify(err.message || 'Failed to load sales', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const resetForm = () => {
    setEditingSale(null);
    setCustomerId('');
    setItems([]);
    setApplyGst(settings?.gstEnabled !== false);
    setAmountPaid('');
    setPaymentMethod('Cash');
    setNotes('');
  };

  const openCreate = () => { resetForm(); setShowModal(true); };

  const openEdit = (sale: Sale) => {
    setEditingSale(sale);
    setCustomerId(sale.customerId);
    setApplyGst(
      sale.gstEnabled ??
        (sale.totalTax > 0 || (sale.cgstTotal || 0) > 0 || (sale.sgstTotal || 0) > 0 || (sale.igstTotal || 0) > 0)
    );
    setItems(sale.items.map((it) => ({
      itemType: it.itemType, id: it.productId || it.serviceId || '', name: it.itemName,
      hsnCode: it.hsnCode || '', quantity: it.quantity, unit: it.unit || 'Pcs',
      price: it.price, discount: it.discount || 0, gstRate: it.gstRate
    })));
    setAmountPaid(String(sale.amountPaid));
    setPaymentMethod(sale.paymentMethod);
    setNotes(sale.notes || '');
    setShowModal(true);
  };

  const addItem = (type: 'Product' | 'Service', id: string) => {
    if (type === 'Product') {
      const p = products.find((prod) => prod._id === id);
      if (p) setItems((prev) => [...prev, { itemType: 'Product', id: p._id, name: p.name, hsnCode: p.hsnCode || '8517', quantity: 1, unit: p.unit, price: p.sellingPrice, discount: 0, gstRate: p.gstRate }]);
    } else {
      const s = services.find((srv) => srv._id === id);
      if (s) setItems((prev) => [...prev, { itemType: 'Service', id: s._id, name: s.name, hsnCode: '9987', quantity: 1, unit: 'Nos', price: s.price, discount: 0, gstRate: s.gstRate }]);
    }
  };

  const updateItemField = (index: number, field: keyof DraftItem, val: number) => {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, [field]: Math.max(0, val) } : item)));
  };

  const subtotal = items.reduce((sum, item) => sum + Math.max(0, item.quantity * item.price - item.discount), 0);
  const totalDiscount = items.reduce((sum, item) => sum + (item.discount || 0), 0);
  const totalTax = applyGst
    ? items.reduce((sum, item) => sum + (Math.max(0, item.quantity * item.price - item.discount) * item.gstRate) / 100, 0)
    : 0;
  const grandTotal = Number((subtotal + totalTax).toFixed(2));

  const handleSaveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) { notify('Please select a customer', 'warning'); return; }
    if (items.length === 0) { notify('Please add at least one product or service', 'warning'); return; }

    const formattedItems = items.map((item) => {
      const taxable = Math.max(0, item.quantity * item.price - item.discount);
      const effectiveGstRate = applyGst ? item.gstRate : 0;
      const tax = (taxable * effectiveGstRate) / 100;
      return {
        productId: item.itemType === 'Product' && item.id ? item.id : undefined,
        serviceId: item.itemType === 'Service' && item.id ? item.id : undefined,
        itemType: item.itemType, itemName: item.name, hsnCode: item.hsnCode,
        quantity: Math.max(1, item.quantity), unit: item.unit, price: item.price, discount: item.discount, gstRate: effectiveGstRate,
        taxableAmount: Number(taxable.toFixed(2)), cgst: Number((tax / 2).toFixed(2)), sgst: Number((tax / 2).toFixed(2)), igst: 0,
        totalAmount: Number((taxable + tax).toFixed(2))
      };
    });

    const parsedPaid = amountPaid === '' ? (paymentMethod === 'Credit' ? 0 : grandTotal) : Math.min(grandTotal, Math.max(0, Number(amountPaid)));
    const payload = {
      customerId, items: formattedItems, subtotal: Number(subtotal.toFixed(2)), totalDiscount: Number(totalDiscount.toFixed(2)),
      totalTax: Number(totalTax.toFixed(2)), cgstTotal: Number((totalTax / 2).toFixed(2)), sgstTotal: Number((totalTax / 2).toFixed(2)),
      igstTotal: 0, gstEnabled: applyGst, grandTotal, amountPaid: parsedPaid, paymentMethod, notes
    };

    try {
      if (editingSale) {
        await api.updateSale(editingSale._id, payload);
        notify(`Invoice ${editingSale.invoiceNumber} updated!`, 'success');
      } else {
        await api.createSale(payload);
        notify('Sales invoice created!', 'success');
      }
      setShowModal(false);
      resetForm();
      loadData();
    } catch (err: any) { notify(err.message || 'Failed to save sale', 'error'); }
  };

  const handleMarkPaid = async (sale: Sale) => {
    try {
      await api.updateSale(sale._id, { amountPaid: sale.grandTotal, paymentMethod: sale.paymentMethod === 'Credit' ? 'Cash' : sale.paymentMethod });
      notify(`Invoice ${sale.invoiceNumber} marked Paid!`, 'success');
      loadData();
    } catch (err: any) { notify(err.message || 'Failed to mark paid', 'error'); }
  };

  const handleDeleteSale = async (sale: Sale) => {
    const ok = await confirmAction({
      title: `Delete Invoice ${sale.invoiceNumber}?`,
      message: 'Restores sold product stock and reverses customer/cash balances.',
      confirmLabel: 'Delete Invoice',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteSale(sale._id);
      notify(`Invoice ${sale.invoiceNumber} deleted`, 'success');
      loadData();
    } catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const paymentMethods = useMemo(() => Array.from(new Set(sales.map((s) => s.paymentMethod).filter(Boolean))), [sales]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = sales.filter((s) => {
      const matchesSearch =
        !q ||
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        (s.customerGstin || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || s.paymentStatus === statusFilter;
      const matchesMethod = methodFilter === 'ALL' || s.paymentMethod === methodFilter;
      return matchesSearch && matchesStatus && matchesMethod;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.invoiceDate).getTime() - new Date(b.invoiceDate).getTime();
      if (sortBy === 'total_desc') return b.grandTotal - a.grandTotal;
      if (sortBy === 'due_desc') return b.balanceDue - a.balanceDue;
      return new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime();
    });
  }, [sales, search, statusFilter, methodFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || statusFilter !== 'ALL' || methodFilter !== 'ALL' || sortBy !== 'date_desc');
  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setMethodFilter('ALL');
    setSortBy('date_desc');
  };

  const totalBilled = filtered.reduce((sum, s) => sum + s.grandTotal, 0);
  const totalCollected = filtered.reduce((sum, s) => sum + s.amountPaid, 0);
  const totalDue = filtered.reduce((sum, s) => sum + s.balanceDue, 0);
  const totalGst = filtered.reduce((sum, s) => sum + s.totalTax, 0);

  const handleExport = () => {
    exportToCsv(
      'sales-invoices',
      ['Invoice #', 'Date', 'Customer', 'Method', 'Subtotal', 'GST', 'Grand Total', 'Paid', 'Balance Due', 'Status'],
      filtered.map((s) => [s.invoiceNumber, formatDate(s.invoiceDate), s.customerName, s.paymentMethod, s.subtotal, s.totalTax, s.grandTotal, s.amountPaid, s.balanceDue, s.paymentStatus])
    );
    notify('Sales exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'sales-invoices-report',
      title: 'Sales & GST Invoices',
      subtitle: `${filtered.length} Invoices`,
      summary: [
        { label: 'Total Billed', value: pdfMoney(totalBilled, false) },
        { label: 'Collected', value: pdfMoney(totalCollected, false) },
        { label: 'Receivable Due', value: pdfMoney(totalDue, false) },
        { label: 'Output GST', value: pdfMoney(totalGst, false) }
      ],
      columns: ['Invoice #', 'Date', 'Customer', 'Method', 'Grand Total', 'Paid', 'Due', 'Status'],
      rows: filtered.map((s) => [
        s.invoiceNumber,
        formatDate(s.invoiceDate),
        s.customerName,
        s.paymentMethod,
        pdfMoney(s.grandTotal),
        pdfMoney(s.amountPaid),
        pdfMoney(s.balanceDue),
        s.paymentStatus
      ]),
      rightAlignCols: [4, 5, 6],
      settings
    });
    notify('Sales PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="sales & invoices" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {/* 4-Col KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Total Billed ({filtered.length})</p>
          <p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">{formatINR(totalBilled)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Collected</p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">{formatINR(totalCollected)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Receivable Due</p>
          <p className="text-lg sm:text-xl font-black text-rose-600 mt-0.5">{formatINR(totalDue)}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Output GST</p>
          <p className="text-lg sm:text-xl font-black text-sky-700 mt-0.5">{formatINR(totalGst)}</p>
        </div>
      </div>

      {/* Unified Toolbar + Table Card */}
      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="sales-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice # or customer..." className="input-light pl-9" />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['ALL', 'Paid', 'Partial', 'Unpaid'] as const).map((st) => (
                <button key={st} onClick={() => setStatusFilter(st)} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${statusFilter === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {st}
                </button>
              ))}
            </div>
            <select id="sales-method-filter" name="method-filter" value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Methods</option>
              {paymentMethods.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <select id="sales-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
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
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5">
              <FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF
            </button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> New Invoice
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[720px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Invoice # &amp; Date</th>
                <th className="py-2.5 px-3 font-bold">Customer</th>
                <th className="py-2.5 px-3 font-bold text-right">Grand Total</th>
                <th className="py-2.5 px-3 font-bold text-right">Paid</th>
                <th className="py-2.5 px-3 font-bold text-right">Balance Due</th>
                <th className="py-2.5 px-3 font-bold">Status</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading invoices...</td></tr>
              ) : pagination.paginatedItems.length > 0 ? (
                pagination.paginatedItems.map((s) => {
                  const isGst = s.gstEnabled ?? s.totalTax > 0;
                  return (
                  <tr key={s._id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-indigo-600">{s.invoiceNumber}</span>
                        {!isGst && (
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 text-[9.5px] font-bold">
                            Non-GST
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400">{formatDate(s.invoiceDate)} • {s.paymentMethod}</span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{s.customerName}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">{formatINR(s.grandTotal)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-600">{formatINR(s.amountPaid)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-rose-600">{formatINR(s.balanceDue)}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-700' : s.paymentStatus === 'Partial' ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                      }`}>
                        {s.paymentStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        {s.paymentStatus !== 'Paid' && (
                          <button onClick={() => handleMarkPaid(s)} title="Mark Paid" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><CheckCircle className="w-3.5 h-3.5" /></button>
                        )}
                        <button onClick={() => setSelectedInvoice(s)} title="View Invoice" className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"><Eye className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { exportInvoicePdf(s, settings); notify(`Downloaded ${s.invoiceNumber}.pdf`, 'success'); }} title="Download PDF" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><FileDown className="w-3.5 h-3.5" /></button>
                        <button onClick={() => openEdit(s)} title="Edit" className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDeleteSale(s)} title="Delete" className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching sales invoices found.</td></tr>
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
                {editingSale
                  ? `Edit ${applyGst ? 'Tax Invoice' : 'Non-GST Bill'} ${editingSale.invoiceNumber}`
                  : applyGst
                  ? 'Create GST Sales Invoice'
                  : 'Create Non-GST Sales Bill'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>

            <form onSubmit={handleSaveSale} className="p-5 space-y-4 overflow-y-auto">
              {/* Quick Optional GST Switch */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <span className="text-xs font-extrabold text-slate-800 block">
                    GST Tax Option <span className="font-semibold text-slate-400">(Optional)</span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {applyGst
                      ? 'Calculating item GST (CGST + SGST) on this invoice'
                      : 'Simple Non-GST bill — zero GST tax applied'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setApplyGst(true)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
                      applyGst
                        ? 'bg-indigo-600 text-white border-indigo-600'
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="sales-customer" className="block text-xs font-bold text-slate-600 mb-1">Customer *</label>
                  <select id="sales-customer" name="customer" required value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="input-light">
                    <option value="">-- Choose Customer --</option>
                    {customers.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.phone})</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="sales-payment-method" className="block text-xs font-bold text-slate-600 mb-1">Payment Method</label>
                  <select id="sales-payment-method" name="payment-method" value={paymentMethod} onChange={(e) => { setPaymentMethod(e.target.value); if (e.target.value === 'Credit') setAmountPaid('0'); }} className="input-light">
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="UPI">UPI / GPay</option>
                    <option value="Card">Card</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Credit">Credit (Pay Later)</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 bg-indigo-50/50 rounded-xl border border-indigo-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select id="sales-select-6" name="select-6" onChange={(e) => { if (e.target.value) { addItem('Product', e.target.value); e.target.value = ''; } }} className="input-light bg-white" defaultValue="">
                  <option value="">+ Add Product from Inventory</option>
                  {products.map((p) => <option key={p._id} value={p._id}>{p.name} (Stock: {p.currentStock}) — {formatINR(p.sellingPrice)}</option>)}
                </select>
                <select id="sales-select-7" name="select-7" onChange={(e) => { if (e.target.value) { addItem('Service', e.target.value); e.target.value = ''; } }} className="input-light bg-white" defaultValue="">
                  <option value="">+ Add Service</option>
                  {services.map((s) => <option key={s._id} value={s._id}>{s.name} — {formatINR(s.price)}</option>)}
                </select>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs min-w-[540px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-3">Item</th>
                      <th className="py-2 px-2">Qty</th>
                      <th className="py-2 px-2">Price (₹)</th>
                      <th className="py-2 px-2">Disc (₹)</th>
                      {applyGst && <th className="py-2 px-2">GST %</th>}
                      <th className="py-2 px-2">Total</th>
                      <th className="py-2 px-3 text-right">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.length > 0 ? items.map((it, idx) => {
                      const taxable = Math.max(0, it.quantity * it.price - it.discount);
                      const total = taxable + (applyGst ? (taxable * it.gstRate) / 100 : 0);
                      return (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-bold text-slate-800">{it.name}</td>
                          <td className="py-2 px-2"><input name="quantity" type="number" min={1} value={it.quantity} onChange={(e) => updateItemField(idx, 'quantity', Math.max(1, Number(e.target.value)))} placeholder="Qty" className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs" /></td>
                          <td className="py-2 px-2"><input name="price" type="number" min={0} value={it.price} onChange={(e) => updateItemField(idx, 'price', Number(e.target.value))} placeholder="Rate" className="w-24 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs" /></td>
                          <td className="py-2 px-2"><input name="discount" type="number" min={0} value={it.discount} onChange={(e) => updateItemField(idx, 'discount', Number(e.target.value))} placeholder="Disc" className="w-20 px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs" /></td>
                          {applyGst && (
                            <td className="py-2 px-2">
                              <select
                                name="gst-rate"
                                value={it.gstRate}
                                onChange={(e) => updateItemField(idx, 'gstRate', Number(e.target.value))}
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
                          <td className="py-2 px-2 font-bold text-indigo-700">{formatINR(total, true)}</td>
                          <td className="py-2 px-3 text-right"><button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))} className="text-rose-500 p-1 hover:bg-rose-50 rounded"><Trash2 className="w-3.5 h-3.5" /></button></td>
                        </tr>
                      );
                    }) : (
                      <tr><td colSpan={applyGst ? 7 : 6} className="py-5 text-center text-slate-400">Select a product or service above to add line items.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label htmlFor="sales-notes" className="block text-xs font-bold text-slate-600 mb-1">Notes</label>
                  <textarea id="sales-notes" name="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-light" placeholder="Payment terms, delivery notes..." />
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between"><span className="text-slate-500">Subtotal:</span><span className="font-bold">{formatINR(subtotal, true)}</span></div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{applyGst ? 'Total GST:' : 'GST (Optional):'}</span>
                    <span className={`font-bold ${applyGst ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {applyGst ? formatINR(totalTax, true) : 'Off (Non-GST)'}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-black border-t border-slate-200 pt-1.5"><span>Grand Total:</span><span>{formatINR(grandTotal, true)}</span></div>
                  <div className="pt-1.5 flex items-center gap-2">
                    <input id="sales-amount-paid" name="amount-paid" type="number" min={0} max={grandTotal} step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder={`Paid (${grandTotal})`} className="input-light bg-white flex-1" />
                    <button type="button" onClick={() => setAmountPaid(String(grandTotal))} className="px-2.5 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-[11px] font-bold">Full</button>
                    <button type="button" onClick={() => setAmountPaid('0')} className="px-2.5 py-1.5 bg-rose-100 text-rose-700 rounded-lg text-[11px] font-bold">Unpaid</button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold">
                  {editingSale ? 'Update Invoice' : 'Save & Generate Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Responsive Invoice Preview Modal with jsPDF Download */}
      {selectedInvoice && (() => {
        const invoiceIsGst =
          selectedInvoice.gstEnabled ??
          (selectedInvoice.totalTax > 0 || (selectedInvoice.cgstTotal || 0) > 0 || (selectedInvoice.sgstTotal || 0) > 0 || (selectedInvoice.igstTotal || 0) > 0);
        return (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-6 border border-slate-200 shadow-2xl my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start gap-3 border-b border-slate-200 pb-4 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <AppLogo size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-black text-indigo-600">
                      {invoiceIsGst ? 'TAX INVOICE' : 'SALES BILL'}
                    </h2>
                    {!invoiceIsGst && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                        Non-GST
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-800 truncate">{settings?.businessName || 'BizERP Pro'}</p>
                  <p className="text-[11px] text-slate-500">{settings?.address}</p>
                  {settings?.gstEnabled !== false && settings?.gstin && (
                    <p className="text-[10px] font-mono text-slate-500">GSTIN: {settings.gstin}</p>
                  )}
                </div>
              </div>
              <div className="sm:text-right shrink-0">
                <p className="text-sm font-black">{selectedInvoice.invoiceNumber}</p>
                <p className="text-xs text-slate-500">{formatDate(selectedInvoice.invoiceDate)}</p>
                <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${selectedInvoice.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                  {selectedInvoice.paymentStatus}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 p-3 bg-slate-50 rounded-xl text-xs">
              <div><p className="text-[10px] font-bold uppercase text-slate-400">Billed To</p><p className="font-bold text-slate-900">{selectedInvoice.customerName}</p>{selectedInvoice.customerGstin && <p className="font-mono text-[10px] text-slate-500">GSTIN: {selectedInvoice.customerGstin}</p>}</div>
              <div className="sm:text-right"><p className="text-[10px] font-bold uppercase text-slate-400">Payment Mode</p><p className="font-bold">{selectedInvoice.paymentMethod}</p></div>
            </div>
            <div className="overflow-x-auto mb-4 border border-slate-200/80 rounded-xl">
              <table className="w-full text-left text-xs min-w-[440px]">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="p-2.5">Item</th>
                    <th className="p-2.5">Qty</th>
                    <th className="p-2.5 text-right">Rate</th>
                    {invoiceIsGst && <th className="p-2.5 text-center">GST</th>}
                    <th className="p-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedInvoice.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-semibold text-slate-800">{it.itemName}</td>
                      <td className="p-2.5">{it.quantity} {it.unit}</td>
                      <td className="p-2.5 text-right">{formatINR(it.price)}</td>
                      {invoiceIsGst && <td className="p-2.5 text-center">{it.gstRate}%</td>}
                      <td className="p-2.5 text-right font-bold text-slate-900">{formatINR(it.totalAmount, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end mb-4">
              <div className="w-full sm:w-64 bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1 text-xs">
                <div className="flex justify-between"><span>Subtotal:</span><span>{formatINR(selectedInvoice.subtotal, true)}</span></div>
                {invoiceIsGst && <div className="flex justify-between"><span>GST:</span><span>{formatINR(selectedInvoice.totalTax, true)}</span></div>}
                <div className="flex justify-between font-black text-sm border-t border-slate-200 pt-1"><span>Grand Total:</span><span>{formatINR(selectedInvoice.grandTotal, true)}</span></div>
                <div className="flex justify-between text-emerald-600 font-bold"><span>Paid:</span><span>{formatINR(selectedInvoice.amountPaid, true)}</span></div>
                <div className="flex justify-between text-rose-600 font-bold"><span>Balance Due:</span><span>{formatINR(selectedInvoice.balanceDue, true)}</span></div>
              </div>
            </div>
            {settings?.invoiceFooter && <p className="text-[11px] text-slate-500 text-center border-t border-slate-100 pt-3 mb-4">{settings.invoiceFooter}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => {
                  exportInvoicePdf(selectedInvoice, settings);
                  notify(`Downloaded ${selectedInvoice.invoiceNumber}.pdf`, 'success');
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <FileDown className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button onClick={() => setSelectedInvoice(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
