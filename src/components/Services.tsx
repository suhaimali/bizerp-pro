import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Service, Settings } from '../types';
import { Plus, Search, Edit2, Trash2, Download, X, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

const initialService = (defaultGst = 18) => ({
  name: '', code: 'SRV-' + Math.floor(1000 + Math.random() * 9000), description: '',
  price: 1500, gstRate: defaultGst, category: 'IT & Consulting'
});

export default function Services() {
  const { notify, confirmAction } = useUI();
  const [services, setServices] = useState<Service[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [gstFilter, setGstFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'name_asc' | 'price_desc' | 'price_asc'>('name_asc');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(initialService());

  const defaultGst = settings?.gstEnabled === false ? 0 : 18;

  const loadServices = () => {
    setLoading(true);
    Promise.all([api.getServices(), api.getSettings().catch(() => null)])
      .then(([sv, st]) => {
        setServices(sv);
        if (st) setSettings(st);
      })
      .catch((err) => notify(err.message || 'Load failed', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadServices(); }, []);

  const openCreate = () => { setEditingId(null); setFormData(initialService(defaultGst)); setShowModal(true); };
  const openEdit = (s: Service) => {
    setEditingId(s._id);
    setFormData({ name: s.name, code: s.code, description: s.description || '', price: s.price, gstRate: s.gstRate, category: s.category });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) { await api.updateService(editingId, formData); notify('Service updated!', 'success'); }
      else { await api.createService(formData); notify('Service added!', 'success'); }
      setShowModal(false); setEditingId(null); setFormData(initialService()); loadServices();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleDelete = async (s: Service) => {
    const ok = await confirmAction({ title: `Delete "${s.name}"?`, message: 'Remove service from catalog?', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteService(s._id); notify('Service deleted', 'success'); loadServices(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const categories = useMemo(() => Array.from(new Set(services.map((s) => s.category).filter(Boolean))).sort(), [services]);
  const gstRates = useMemo(() => Array.from(new Set(services.map((s) => s.gstRate))).sort((a, b) => a - b), [services]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = services.filter((s) => {
      const mSearch = !q || `${s.name} ${s.code} ${s.category} ${s.description || ''}`.toLowerCase().includes(q);
      const mCat = categoryFilter === 'ALL' || s.category === categoryFilter;
      const mGst = gstFilter === 'ALL' || String(s.gstRate) === gstFilter;
      return mSearch && mCat && mGst;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'price_asc') return a.price - b.price;
      return a.name.localeCompare(b.name);
    });
  }, [services, search, categoryFilter, gstFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || categoryFilter !== 'ALL' || gstFilter !== 'ALL' || sortBy !== 'name_asc');
  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('ALL');
    setGstFilter('ALL');
    setSortBy('name_asc');
  };

  const avgPrice = filtered.length ? Math.round(filtered.reduce((a, b) => a + b.price, 0) / filtered.length) : 0;

  const handleExport = () => {
    exportToCsv('services-catalog', ['Code', 'Name', 'Category', 'Description', 'Price', 'GST %'],
      filtered.map((s) => [s.code, s.name, s.category, s.description || '', s.price, s.gstRate]));
    notify('Services exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'services-catalog',
      title: 'Services Catalog',
      subtitle: `${filtered.length} Services`,
      columns: ['Code', 'Service Name', 'Category', 'Description', 'Price', 'GST'],
      rows: filtered.map((s) => [s.code, s.name, s.category, s.description || '—', pdfMoney(s.price), `${s.gstRate}%`]),
      rightAlignCols: [4]
    });
    notify('Services PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="services catalog" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="services-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search service, code, description..." className="input-light pl-9" />
            </div>
            <select id="services-category-filter" name="category-filter" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select id="services-gst-filter" name="gst-filter" value={gstFilter} onChange={(e) => setGstFilter(e.target.value)} className="select-compact">
              <option value="ALL">All GST</option>
              {gstRates.map((g) => <option key={g} value={String(g)}>GST {g}%</option>)}
            </select>
            <select id="services-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="name_asc">Sort: Name A–Z</option>
              <option value="price_desc">Price: High–Low</option>
              <option value="price_asc">Price: Low–High</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
            <span className="text-xs font-bold text-slate-500 ml-1">
              {filtered.length} Services • Avg: <strong className="text-teal-700">{formatINR(avgPrice)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-teal-600" /> PDF</button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Add Service</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Service &amp; Code</th>
                <th className="py-2.5 px-3 font-bold">Category</th>
                <th className="py-2.5 px-3 font-bold">Description</th>
                <th className="py-2.5 px-3 font-bold text-right">Standard Price</th>
                <th className="py-2.5 px-3 font-bold">GST</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={6} className="py-8 text-center text-slate-500">Loading services...</td></tr> : pagination.paginatedItems.length > 0 ? pagination.paginatedItems.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4"><span className="font-bold text-slate-900 block">{s.name}</span><span className="text-[10px] font-mono text-slate-400">{s.code}</span></td>
                  <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 font-bold text-[10px]">{s.category}</span></td>
                  <td className="py-2.5 px-3 text-slate-500 max-w-md truncate">{s.description || '—'}</td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-teal-700">{formatINR(s.price)}</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-600">{s.gstRate}%</td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-0.5">
                      <button onClick={() => openEdit(s)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                      <button onClick={() => handleDelete(s)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No matching services found.</td></tr>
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
              <h3 className="text-sm font-extrabold text-slate-900">{editingId ? 'Edit Service' : 'Add New Service'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="services-service-name" className="block text-xs font-bold text-slate-600 mb-1">Service Name *</label><input id="services-service-name" name="service-name" type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g. Annual IT Maintenance (AMC)" className="input-light" /></div>
                <div><label htmlFor="services-code" className="block text-xs font-bold text-slate-600 mb-1">Code *</label><input id="services-code" name="code" type="text" required value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })} placeholder="e.g. SRV-007" className="input-light font-mono uppercase" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div><label htmlFor="services-category" className="block text-xs font-bold text-slate-600 mb-1">Category</label><input id="services-category" name="category" type="text" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} placeholder="e.g. IT Services" className="input-light" /></div>
                <div><label htmlFor="services-price" className="block text-xs font-bold text-slate-600 mb-1">Price (₹) *</label><input id="services-price" name="price" type="number" min={0} required value={formData.price} onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })} placeholder="e.g. 5000" className="input-light" /></div>
                <div><label htmlFor="services-gst-optional" className="block text-xs font-bold text-slate-600 mb-1">GST % <span className="text-slate-400 font-medium">(Optional)</span></label><select id="services-gst-optional" name="gst-optional" value={formData.gstRate} onChange={(e) => setFormData({ ...formData, gstRate: Number(e.target.value) })} className="input-light"><option value={0}>0% (No GST / Exempt)</option><option value={5}>5%</option><option value={12}>12%</option><option value={18}>18%</option><option value={28}>28%</option></select></div>
              </div>
              <div><label htmlFor="services-description" className="block text-xs font-bold text-slate-600 mb-1">Description</label><textarea id="services-description" name="description" rows={2} value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Scope of service, SLA, deliverables..." className="input-light" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold">{editingId ? 'Update' : 'Save Service'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
