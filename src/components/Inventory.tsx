import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Product, StockMovement } from '../types';
import { ArrowUpRight, ArrowDownLeft, Plus, Search, Edit2, Trash2, Download, X, AlertTriangle, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf } from '../utils/exportPdf';
import { formatDate } from '../utils/format';
import { getModuleAccess, getStoredUser } from '../utils/rbac';
import TablePagination, { usePagination } from './TablePagination';

export default function Inventory() {
  const { notify, confirmAction } = useUI();
  const invAccess = getModuleAccess(getStoredUser(), 'inventory');
  const canCreate = invAccess.canCreate;
  const canEdit = invAccess.canEdit;
  const canDelete = invAccess.canDelete;
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dirFilter, setDirFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'qty_desc'>('date_desc');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StockMovement | null>(null);
  const [productId, setProductId] = useState('');
  const [type, setType] = useState<StockMovement['type']>('Adjustment');
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [absQty, setAbsQty] = useState(5);
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getStockMovements(), api.getProducts()])
      .then(([m, p]) => { setMovements(m); setProducts(p); })
      .catch((err) => notify(err.message || 'Failed to load stock movements', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const openCreate = () => {
    setEditing(null); setProductId(products[0]?._id || ''); setType('Adjustment');
    setDirection('in'); setAbsQty(5); setReferenceNumber(''); setNotes(''); setShowModal(true);
  };

  const openEdit = (m: StockMovement) => {
    setEditing(m); setProductId(m.productId || ''); setType(m.type);
    setDirection(m.quantity >= 0 ? 'in' : 'out'); setAbsQty(Math.abs(m.quantity));
    setReferenceNumber(m.referenceNumber || ''); setNotes(m.notes || ''); setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing && !productId) { notify('Please select a product', 'warning'); return; }
    const signedQty = direction === 'in' ? Math.abs(absQty) : -Math.abs(absQty);
    try {
      if (editing) { await api.updateStockMovement(editing._id, { type, quantity: signedQty, referenceNumber, notes }); notify('Movement updated!', 'success'); }
      else { await api.createStockMovement({ productId, type, quantity: signedQty, referenceNumber, notes }); notify('Stock adjustment applied!', 'success'); }
      setShowModal(false); loadData();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleDelete = async (m: StockMovement) => {
    const ok = await confirmAction({ title: 'Delete Stock Movement?', message: `Reverses ${m.quantity > 0 ? '+' : ''}${m.quantity} units for ${m.productName}.`, confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteStockMovement(m._id); notify('Movement deleted & stock synced', 'success'); loadData(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = movements.filter((m) => {
      const mSearch = !q || `${m.productName} ${m.referenceNumber || ''} ${m.notes || ''}`.toLowerCase().includes(q);
      const mType = typeFilter === 'ALL' || m.type === typeFilter;
      const mDir = dirFilter === 'ALL' || (dirFilter === 'IN' ? m.quantity > 0 : m.quantity < 0);
      return mSearch && mType && mDir;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
      if (sortBy === 'qty_desc') return Math.abs(b.quantity) - Math.abs(a.quantity);
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
  }, [movements, search, typeFilter, dirFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || typeFilter !== 'ALL' || dirFilter !== 'ALL' || sortBy !== 'date_desc');
  const resetFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setDirFilter('ALL');
    setSortBy('date_desc');
  };

  const lowStockItems = products.filter((p) => p.currentStock <= p.minimumStock);

  const handleExport = () => {
    exportToCsv('stock-movements', ['Date', 'Product', 'Type', 'Reference', 'Notes', 'Qty Change'],
      filtered.map((m) => [formatDate(m.date), m.productName, m.type, m.referenceNumber || '', m.notes || '', m.quantity]));
    notify('Stock ledger exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'stock-movements-report',
      title: 'Stock Movements Ledger',
      subtitle: `${filtered.length} Movements`,
      columns: ['Date', 'Product', 'Type', 'Reference', 'Notes', 'Qty Change'],
      rows: filtered.map((m) => [
        formatDate(m.date), m.productName, m.type, m.referenceNumber || '—', m.notes || '—', m.quantity > 0 ? `+${m.quantity}` : String(m.quantity)
      ]),
      rightAlignCols: [5]
    });
    notify('Stock Movements PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="stock movements" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {lowStockItems.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-amber-900 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">
              <strong>Low Stock ({lowStockItems.length}):</strong> {lowStockItems.map((p) => `${p.name} (${p.currentStock})`).join(' • ')}
            </span>
          </div>
          {canCreate && (
            <button
              onClick={() => { setEditing(null); setProductId(lowStockItems[0]._id); setType('Adjustment'); setDirection('in'); setAbsQty(10); setNotes('Quick restock'); setShowModal(true); }}
              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shrink-0 self-start sm:self-center"
            >
              Quick Restock
            </button>
          )}
        </div>
      )}

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="inventory-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, ref, notes..." className="input-light pl-9" />
            </div>
            <select id="inventory-type-filter" name="type-filter" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Types</option>
              <option value="Opening">Opening</option>
              <option value="Purchase">Purchase</option>
              <option value="Sale">Sale</option>
              <option value="Adjustment">Adjustment</option>
              <option value="SalesReturn">Sales Return</option>
              <option value="PurchaseReturn">Purchase Return</option>
            </select>
            <select id="inventory-dir-filter" name="dir-filter" value={dirFilter} onChange={(e) => setDirFilter(e.target.value as any)} className="select-compact">
              <option value="ALL">All Directions</option>
              <option value="IN">Stock In (+)</option>
              <option value="OUT">Stock Out (-)</option>
            </select>
            <select id="inventory-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="date_desc">Sort: Newest</option>
              <option value="date_asc">Sort: Oldest</option>
              <option value="qty_desc">Largest Qty</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-amber-600" /> PDF</button>
            {canCreate && (
              <button onClick={openCreate} className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Adjust Stock</button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold">Product</th>
                <th className="py-2.5 px-3 font-bold">Type</th>
                <th className="py-2.5 px-3 font-bold">Reference</th>
                <th className="py-2.5 px-3 font-bold">Notes</th>
                <th className="py-2.5 px-3 font-bold text-right">Qty Change</th>
                {(canEdit || canDelete) && <th className="py-2.5 px-4 font-bold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading movements...</td></tr> : pagination.paginatedItems.length > 0 ? pagination.paginatedItems.map((m) => (
                <tr key={m._id} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">{formatDate(m.date)}</td>
                  <td className="py-2.5 px-3 font-bold text-slate-900">{m.productName}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${m.quantity > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                      {m.quantity > 0 ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />} {m.type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{m.referenceNumber || '—'}</td>
                  <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate">{m.notes || '—'}</td>
                  <td className={`py-2.5 px-3 text-right font-extrabold ${m.quantity > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                  {(canEdit || canDelete) && (
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        {canEdit && <button onClick={() => openEdit(m)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>}
                        {canDelete && <button onClick={() => handleDelete(m)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>}
                      </div>
                    </td>
                  )}
                </tr>
              )) : (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching stock movements found.</td></tr>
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
              <h3 className="text-sm font-extrabold text-slate-900">{editing ? 'Edit Stock Movement' : 'Record Stock Adjustment'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              {!editing && (
                <div><label htmlFor="inventory-product" className="block text-xs font-bold text-slate-600 mb-1">Product *</label><select id="inventory-product" name="product" required value={productId} onChange={(e) => setProductId(e.target.value)} className="input-light"><option value="">-- Select Product --</option>{products.map((p) => <option key={p._id} value={p._id}>{p.name} (Stock: {p.currentStock})</option>)}</select></div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label htmlFor="inventory-type" className="block text-xs font-bold text-slate-600 mb-1">Type</label><select id="inventory-type" name="type" value={type} onChange={(e) => setType(e.target.value as any)} className="input-light"><option value="Adjustment">Adjustment</option><option value="Opening">Opening</option><option value="SalesReturn">Sales Return</option><option value="PurchaseReturn">Purchase Return</option></select></div>
                <div><label htmlFor="inventory-direction" className="block text-xs font-bold text-slate-600 mb-1">Direction</label><select id="inventory-direction" name="direction" value={direction} onChange={(e) => setDirection(e.target.value as any)} className="input-light"><option value="in">Stock In (+)</option><option value="out">Stock Out (-)</option></select></div>
                <div><label htmlFor="inventory-qty" className="block text-xs font-bold text-slate-600 mb-1">Qty *</label><input id="inventory-qty" name="qty" type="number" min={1} required value={absQty} onChange={(e) => setAbsQty(Number(e.target.value))} placeholder="e.g. 5" className="input-light" /></div>
              </div>
              <div><label htmlFor="inventory-reference" className="block text-xs font-bold text-slate-600 mb-1">Reference #</label><input id="inventory-reference" name="reference" type="text" value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} placeholder="e.g. ADJ-2026-014" className="input-light font-mono" /></div>
              <div><label htmlFor="inventory-notes" className="block text-xs font-bold text-slate-600 mb-1">Notes</label><textarea id="inventory-notes" name="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Physical warehouse stock audit correction" className="input-light" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold">{editing ? 'Update' : 'Apply Stock'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
