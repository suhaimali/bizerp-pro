import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Supplier } from '../types';
import { Plus, Phone, Search, Trash2, Edit2, Download, X, Eye, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

const emptySupplier = { name: '', phone: '', email: '', address: '', state: 'Maharashtra', gstin: '', openingBalance: 0, currentBalance: 0, notes: '' };

export default function Suppliers() {
  const { notify, confirmAction } = useUI();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Supplier | null>(null);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [payableFilter, setPayableFilter] = useState<'ALL' | 'DUE' | 'CLEAR'>('ALL');
  const [gstFilter, setGstFilter] = useState<'ALL' | 'REGISTERED' | 'UNREGISTERED'>('ALL');
  const [sortBy, setSortBy] = useState<'name_asc' | 'due_desc' | 'due_asc'>('name_asc');
  const [formData, setFormData] = useState(emptySupplier);

  const loadSuppliers = () => {
    setLoading(true);
    api.getSuppliers().then(setSuppliers).catch((err) => notify(err.message || 'Load failed', 'error')).finally(() => setLoading(false));
  };

  useEffect(() => { loadSuppliers(); }, []);

  const openCreate = () => { setEditingId(null); setFormData(emptySupplier); setShowModal(true); };
  const openEdit = (s: Supplier) => {
    setEditingId(s._id);
    setFormData({ name: s.name, phone: s.phone, email: s.email || '', address: s.address || '', state: s.state || 'Maharashtra', gstin: s.gstin || '', openingBalance: s.openingBalance || 0, currentBalance: s.currentBalance || 0, notes: s.notes || '' });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) { await api.updateSupplier(editingId, formData); notify('Supplier updated!', 'success'); }
      else { await api.createSupplier(formData); notify('Supplier added!', 'success'); }
      setShowModal(false); setEditingId(null); setFormData(emptySupplier); loadSuppliers();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleDelete = async (s: Supplier) => {
    const ok = await confirmAction({ title: `Delete "${s.name}"?`, message: 'Vendor record will be permanently removed.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteSupplier(s._id); notify('Supplier deleted', 'success'); loadSuppliers(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const states = useMemo(() => Array.from(new Set(suppliers.map((s) => s.state).filter(Boolean) as string[])).sort(), [suppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = suppliers.filter((s) => {
      const mSearch = !q || `${s.name} ${s.phone} ${s.gstin || ''} ${s.state || ''} ${s.email || ''}`.toLowerCase().includes(q);
      const mState = stateFilter === 'ALL' || s.state === stateFilter;
      const due = s.currentBalance || 0;
      const mPay = payableFilter === 'ALL' || (payableFilter === 'DUE' ? due > 0 : due <= 0);
      const hasGst = Boolean(s.gstin && s.gstin.trim());
      const mGst = gstFilter === 'ALL' || (gstFilter === 'REGISTERED' ? hasGst : !hasGst);
      return mSearch && mState && mPay && mGst;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'due_desc') return (b.currentBalance || 0) - (a.currentBalance || 0);
      if (sortBy === 'due_asc') return (a.currentBalance || 0) - (b.currentBalance || 0);
      return a.name.localeCompare(b.name);
    });
  }, [suppliers, search, stateFilter, payableFilter, gstFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || stateFilter !== 'ALL' || payableFilter !== 'ALL' || gstFilter !== 'ALL' || sortBy !== 'name_asc');
  const resetFilters = () => {
    setSearch('');
    setStateFilter('ALL');
    setPayableFilter('ALL');
    setGstFilter('ALL');
    setSortBy('name_asc');
  };

  const handleExport = () => {
    exportToCsv('suppliers', ['Name', 'Phone', 'Email', 'State', 'GSTIN', 'Payable'],
      filtered.map((s) => [s.name, s.phone, s.email || '', s.state || '', s.gstin || '', s.currentBalance]));
    notify('Suppliers exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'suppliers-directory',
      title: 'Suppliers Directory',
      subtitle: `${filtered.length} Suppliers`,
      summary: [
        { label: 'Total Suppliers', value: String(filtered.length) },
        { label: 'Payables Due', value: pdfMoney(filtered.reduce((sum, s) => sum + (s.currentBalance || 0), 0), false) }
      ],
      columns: ['Supplier Name', 'Phone', 'Email', 'State', 'GSTIN', 'Payable Balance'],
      rows: filtered.map((s) => [s.name, s.phone, s.email || '—', s.state || 'India', s.gstin || 'Unregistered', pdfMoney(s.currentBalance)]),
      rightAlignCols: [5]
    });
    notify('Suppliers PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="suppliers" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Active Suppliers</p><p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">{suppliers.length}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Total Payables Due</p><p className="text-lg sm:text-xl font-black text-amber-600 mt-0.5">{formatINR(suppliers.reduce((sum, s) => sum + (s.currentBalance || 0), 0))}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">GST Registered Vendors</p><p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">{suppliers.filter((s) => Boolean(s.gstin)).length}</p></div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="suppliers-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search supplier, phone, GSTIN..." className="input-light pl-9" />
            </div>
            <select id="suppliers-state-filter" name="state-filter" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="select-compact">
              <option value="ALL">All States</option>
              {states.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <select id="suppliers-payable-filter" name="payable-filter" value={payableFilter} onChange={(e) => setPayableFilter(e.target.value as any)} className="select-compact">
              <option value="ALL">All Payables</option>
              <option value="DUE">Payable Due</option>
              <option value="CLEAR">Settled (₹0)</option>
            </select>
            <select id="suppliers-gst-filter" name="gst-filter" value={gstFilter} onChange={(e) => setGstFilter(e.target.value as any)} className="select-compact">
              <option value="ALL">All GST Status</option>
              <option value="REGISTERED">GST Registered</option>
              <option value="UNREGISTERED">Unregistered</option>
            </select>
            <select id="suppliers-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="name_asc">Sort: Name A–Z</option>
              <option value="due_desc">Highest Payable</option>
              <option value="due_asc">Lowest Payable</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-purple-600" /> PDF</button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Add Supplier</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[660px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr><th className="py-2.5 px-4 font-bold">Supplier Name</th><th className="py-2.5 px-3 font-bold">Contact</th><th className="py-2.5 px-3 font-bold">State</th><th className="py-2.5 px-3 font-bold">GSTIN</th><th className="py-2.5 px-3 font-bold text-right">Payable Balance</th><th className="py-2.5 px-4 font-bold text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={6} className="py-8 text-center text-slate-500">Loading suppliers...</td></tr> : pagination.paginatedItems.length > 0 ? pagination.paginatedItems.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4 font-bold text-slate-900">{s.name}</td>
                  <td className="py-2.5 px-3"><span className="flex items-center gap-1 font-medium text-slate-700"><Phone className="w-3 h-3 text-purple-600" /> {s.phone}</span>{s.email && <span className="text-[10px] text-slate-400">{s.email}</span>}</td>
                  <td className="py-2.5 px-3 text-slate-600">{s.state || 'India'}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-500">{s.gstin || 'Unregistered'}</td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-amber-600">{formatINR(s.currentBalance)}</td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-0.5">
                      <button onClick={() => setViewing(s)} className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"><Eye className="w-3.5 h-3.5" /></button>
                      <button onClick={() => openEdit(s)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(s)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No matching suppliers found.</td></tr>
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
              <h3 className="text-sm font-extrabold text-slate-900">{editingId ? 'Edit Supplier' : 'Add New Supplier'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="suppliers-supplier-name" className="block text-xs font-bold text-slate-600 mb-1">Supplier Name *</label><input id="suppliers-supplier-name" name="supplier-name" type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g. Apex Distributors" className="input-light" /></div>
                <div><label htmlFor="suppliers-phone" className="block text-xs font-bold text-slate-600 mb-1">Phone *</label><input id="suppliers-phone" name="phone" type="text" required value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="e.g. 9876543210" className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="suppliers-email" className="block text-xs font-bold text-slate-600 mb-1">Email</label><input id="suppliers-email" name="email" type="email" autoComplete="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="e.g. sales@supplier.in" className="input-light" /></div>
                <div><label htmlFor="suppliers-gstin-optional" className="block text-xs font-bold text-slate-600 mb-1">GSTIN <span className="text-slate-400 font-medium">(Optional)</span></label><input id="suppliers-gstin-optional" name="gstin-optional" type="text" value={formData.gstin} onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} placeholder="Optional — leave blank for Non-GST" className="input-light font-mono uppercase" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="suppliers-state" className="block text-xs font-bold text-slate-600 mb-1">State</label><input id="suppliers-state" name="state" type="text" value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} placeholder="e.g. Maharashtra" className="input-light" /></div>
                <div><label htmlFor="suppliers-form-data-opening-balance" className="block text-xs font-bold text-slate-600 mb-1">{editingId ? 'Payable (₹)' : 'Opening Payable (₹)'}</label><input id="suppliers-form-data-opening-balance" name="form-data-opening-balance" type="number" value={editingId ? formData.currentBalance : formData.openingBalance} onChange={(e) => editingId ? setFormData({ ...formData, currentBalance: Number(e.target.value) }) : setFormData({ ...formData, openingBalance: Number(e.target.value), currentBalance: Number(e.target.value) })} placeholder="e.g. 0" className="input-light" /></div>
              </div>
              <div><label htmlFor="suppliers-address" className="block text-xs font-bold text-slate-600 mb-1">Address</label><textarea id="suppliers-address" name="address" rows={2} value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} placeholder="Plot/Office, Industrial Area, City..." className="input-light" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold">{editingId ? 'Update' : 'Save Supplier'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5"><h3 className="text-sm font-extrabold">{viewing.name}</h3><button onClick={() => setViewing(null)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button></div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Phone:</span><span className="font-bold">{viewing.phone}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Email:</span><span>{viewing.email || '—'}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">GSTIN:</span><span className="font-mono">{viewing.gstin || 'Unregistered'}</span></div>
              <div className="flex justify-between py-2 px-3 bg-amber-50 rounded-xl font-extrabold text-amber-700"><span>Payable Balance:</span><span>{formatINR(viewing.currentBalance)}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => { const t = viewing; setViewing(null); openEdit(t); }} className="px-4 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold">Edit</button>
              <button onClick={() => setViewing(null)} className="px-4 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
