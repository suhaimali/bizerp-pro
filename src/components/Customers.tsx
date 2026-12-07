import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Customer } from '../types';
import { Plus, Phone, Search, Trash2, Edit2, Download, X, Eye, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

const emptyCustomer = {
  name: '', phone: '', alternatePhone: '', email: '', address: '', city: '',
  state: 'Maharashtra', pinCode: '', gstin: '', openingBalance: 0, currentBalance: 0,
  customerType: 'Retail' as 'Retail' | 'Wholesale' | 'Distributor', notes: ''
};

export default function Customers() {
  const { notify, confirmAction } = useUI();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Customer | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Retail' | 'Wholesale' | 'Distributor'>('ALL');
  const [balanceFilter, setBalanceFilter] = useState<'ALL' | 'DUE' | 'CLEAR'>('ALL');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'name_asc' | 'due_desc' | 'due_asc'>('name_asc');
  const [formData, setFormData] = useState(emptyCustomer);

  const loadCustomers = () => {
    setLoading(true);
    api.getCustomers().then(setCustomers).catch((err) => notify(err.message || 'Load failed', 'error')).finally(() => setLoading(false));
  };

  useEffect(() => { loadCustomers(); }, []);

  const openCreate = () => { setEditingId(null); setFormData(emptyCustomer); setShowModal(true); };
  const openEdit = (c: Customer) => {
    setEditingId(c._id);
    setFormData({
      name: c.name, phone: c.phone, alternatePhone: c.alternatePhone || '', email: c.email || '',
      address: c.address || '', city: c.city || '', state: c.state || 'Maharashtra', pinCode: c.pinCode || '',
      gstin: c.gstin || '', openingBalance: c.openingBalance || 0, currentBalance: c.currentBalance || 0,
      customerType: c.customerType, notes: c.notes || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) { await api.updateCustomer(editingId, formData); notify('Customer updated!', 'success'); }
      else { await api.createCustomer(formData); notify('Customer added!', 'success'); }
      setShowModal(false); setEditingId(null); setFormData(emptyCustomer); loadCustomers();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleDelete = async (c: Customer) => {
    const ok = await confirmAction({ title: `Delete "${c.name}"?`, message: 'Customer record will be removed.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteCustomer(c._id); notify('Customer deleted', 'success'); loadCustomers(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const states = useMemo(() => Array.from(new Set(customers.map((c) => c.state).filter(Boolean) as string[])).sort(), [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers.filter((c) => {
      const mSearch = !q || `${c.name} ${c.phone} ${c.city || ''} ${c.state || ''} ${c.gstin || ''} ${c.email || ''}`.toLowerCase().includes(q);
      const mType = typeFilter === 'ALL' || c.customerType === typeFilter;
      const due = c.currentBalance || 0;
      const mBal = balanceFilter === 'ALL' || (balanceFilter === 'DUE' ? due > 0 : due <= 0);
      const mState = stateFilter === 'ALL' || c.state === stateFilter;
      return mSearch && mType && mBal && mState;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'due_desc') return (b.currentBalance || 0) - (a.currentBalance || 0);
      if (sortBy === 'due_asc') return (a.currentBalance || 0) - (b.currentBalance || 0);
      return a.name.localeCompare(b.name);
    });
  }, [customers, search, typeFilter, balanceFilter, stateFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || typeFilter !== 'ALL' || balanceFilter !== 'ALL' || stateFilter !== 'ALL' || sortBy !== 'name_asc');
  const resetFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setBalanceFilter('ALL');
    setStateFilter('ALL');
    setSortBy('name_asc');
  };

  const handleExport = () => {
    exportToCsv('customers', ['Name', 'Phone', 'Email', 'City', 'State', 'GSTIN', 'Type', 'Outstanding'],
      filtered.map((c) => [c.name, c.phone, c.email || '', c.city || '', c.state || '', c.gstin || '', c.customerType, c.currentBalance]));
    notify('Customers exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'customers-directory',
      title: 'Customers Directory',
      subtitle: `${filtered.length} Customers`,
      summary: [
        { label: 'Total Customers', value: String(filtered.length) },
        { label: 'Total Receivables', value: pdfMoney(filtered.reduce((s, c) => s + (c.currentBalance || 0), 0), false) }
      ],
      columns: ['Customer Name', 'Phone', 'City / State', 'GSTIN', 'Type', 'Due Balance'],
      rows: filtered.map((c) => [c.name, c.phone, `${c.city || '—'}, ${c.state || 'India'}`, c.gstin || 'Unregistered', c.customerType, pdfMoney(c.currentBalance)]),
      rightAlignCols: [5]
    });
    notify('Customers PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="customers" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Total Customers</p><p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">{customers.length}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Total Receivables</p><p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">{formatINR(customers.reduce((s, c) => s + (c.currentBalance || 0), 0))}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Wholesale / Dist.</p><p className="text-lg sm:text-xl font-black text-indigo-700 mt-0.5">{customers.filter((c) => c.customerType !== 'Retail').length}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">With Balance Due</p><p className="text-lg sm:text-xl font-black text-amber-600 mt-0.5">{customers.filter((c) => (c.currentBalance || 0) > 0).length}</p></div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="customers-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, city, GSTIN..." className="input-light pl-9" />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['ALL', 'Retail', 'Wholesale', 'Distributor'] as const).map((t) => (
                <button key={t} onClick={() => setTypeFilter(t)} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${typeFilter === t ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {t}
                </button>
              ))}
            </div>
            <select id="customers-balance-filter" name="balance-filter" value={balanceFilter} onChange={(e) => setBalanceFilter(e.target.value as any)} className="select-compact">
              <option value="ALL">All Balances</option>
              <option value="DUE">Has Balance Due</option>
              <option value="CLEAR">Settled (₹0)</option>
            </select>
            <select id="customers-state-filter" name="state-filter" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="select-compact">
              <option value="ALL">All States</option>
              {states.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <select id="customers-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="name_asc">Sort: Name A–Z</option>
              <option value="due_desc">Highest Due</option>
              <option value="due_asc">Lowest Due</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-sky-600" /> PDF</button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Add Customer</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[720px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr><th className="py-2.5 px-4 font-bold">Customer Name</th><th className="py-2.5 px-3 font-bold">Contact</th><th className="py-2.5 px-3 font-bold">Location</th><th className="py-2.5 px-3 font-bold">GSTIN</th><th className="py-2.5 px-3 font-bold">Type</th><th className="py-2.5 px-3 font-bold text-right">Due Balance</th><th className="py-2.5 px-4 font-bold text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading customers...</td></tr> : pagination.paginatedItems.length > 0 ? pagination.paginatedItems.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4 font-bold text-slate-900">{c.name}</td>
                  <td className="py-2.5 px-3"><span className="flex items-center gap-1 font-medium text-slate-700"><Phone className="w-3 h-3 text-sky-600" /> {c.phone}</span>{c.email && <span className="text-[10px] text-slate-400">{c.email}</span>}</td>
                  <td className="py-2.5 px-3 text-slate-600">{c.city || '—'}, {c.state || 'India'}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-500">{c.gstin || 'Unregistered'}</td>
                  <td className="py-2.5 px-3"><span className="px-2 py-0.5 bg-sky-50 text-sky-700 rounded font-bold text-[10px]">{c.customerType}</span></td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700">{formatINR(c.currentBalance)}</td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-0.5">
                      <button onClick={() => setViewing(c)} className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"><Eye className="w-3.5 h-3.5" /></button>
                      <button onClick={() => openEdit(c)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(c)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching customers found.</td></tr>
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
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl my-auto max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-extrabold text-slate-900">{editingId ? 'Edit Customer' : 'Add New Customer'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="customers-name" className="block text-xs font-bold text-slate-600 mb-1">Name *</label><input id="customers-name" name="name" type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g. Rahul Traders" className="input-light" /></div>
                <div><label htmlFor="customers-phone" className="block text-xs font-bold text-slate-600 mb-1">Phone *</label><input id="customers-phone" name="phone" type="text" required value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="e.g. 9876543210" className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="customers-email" className="block text-xs font-bold text-slate-600 mb-1">Email</label><input id="customers-email" name="email" type="email" autoComplete="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="e.g. billing@company.in" className="input-light" /></div>
                <div><label htmlFor="customers-gstin-optional" className="block text-xs font-bold text-slate-600 mb-1">GSTIN <span className="text-slate-400 font-medium">(Optional)</span></label><input id="customers-gstin-optional" name="gstin-optional" type="text" value={formData.gstin} onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} placeholder="Optional — leave blank for Non-GST" className="input-light font-mono uppercase" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div><label htmlFor="customers-city" className="block text-xs font-bold text-slate-600 mb-1">City</label><input id="customers-city" name="city" type="text" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} placeholder="e.g. Mumbai" className="input-light" /></div>
                <div><label htmlFor="customers-state" className="block text-xs font-bold text-slate-600 mb-1">State</label><input id="customers-state" name="state" type="text" value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} placeholder="e.g. Maharashtra" className="input-light" /></div>
                <div><label htmlFor="customers-type" className="block text-xs font-bold text-slate-600 mb-1">Type</label><select id="customers-type" name="type" value={formData.customerType} onChange={(e) => setFormData({ ...formData, customerType: e.target.value as any })} className="input-light"><option value="Retail">Retail</option><option value="Wholesale">Wholesale</option><option value="Distributor">Distributor</option></select></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="customers-form-data-opening-balance" className="block text-xs font-bold text-slate-600 mb-1">{editingId ? 'Balance Due (₹)' : 'Opening Balance (₹)'}</label><input id="customers-form-data-opening-balance" name="form-data-opening-balance" type="number" value={editingId ? formData.currentBalance : formData.openingBalance} onChange={(e) => editingId ? setFormData({ ...formData, currentBalance: Number(e.target.value) }) : setFormData({ ...formData, openingBalance: Number(e.target.value), currentBalance: Number(e.target.value) })} placeholder="e.g. 0" className="input-light" /></div>
                <div><label htmlFor="customers-pin-code" className="block text-xs font-bold text-slate-600 mb-1">PIN Code</label><input id="customers-pin-code" name="pin-code" type="text" value={formData.pinCode} onChange={(e) => setFormData({ ...formData, pinCode: e.target.value })} placeholder="e.g. 400001" className="input-light" /></div>
              </div>
              <div><label htmlFor="customers-address" className="block text-xs font-bold text-slate-600 mb-1">Address</label><textarea id="customers-address" name="address" rows={2} value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} placeholder="Shop/Building, Street, Area..." className="input-light" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold">{editingId ? 'Update' : 'Save Customer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div><h3 className="text-sm font-extrabold text-slate-900">{viewing.name}</h3><span className="text-[11px] font-bold text-sky-600">{viewing.customerType}</span></div>
              <button onClick={() => setViewing(null)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Phone:</span><span className="font-bold">{viewing.phone}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Email:</span><span>{viewing.email || '—'}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">GSTIN:</span><span className="font-mono">{viewing.gstin || 'Unregistered'}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Address:</span><span className="text-right">{[viewing.address, viewing.city, viewing.state].filter(Boolean).join(', ') || '—'}</span></div>
              <div className="flex justify-between py-2 px-3 bg-emerald-50 rounded-xl font-extrabold text-emerald-700"><span>Balance Due:</span><span>{formatINR(viewing.currentBalance)}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => { const t = viewing; setViewing(null); openEdit(t); }} className="px-4 py-1.5 bg-sky-600 text-white rounded-lg text-xs font-bold">Edit</button>
              <button onClick={() => setViewing(null)} className="px-4 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
