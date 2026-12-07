import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Product, Settings } from '../types';
import { Plus, Search, AlertTriangle, Trash2, Edit2, Download, X, PlusCircle, MinusCircle, RotateCcw, FileDown } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';

const initialForm = (defaultGst = 18) => ({
  name: '', code: 'PRD-' + Math.floor(1000 + Math.random() * 9000), barcode: '',
  category: 'Electronics', brand: 'Generic', description: '', purchasePrice: 100,
  sellingPrice: 150, wholesalePrice: 130, unit: 'Pcs', openingStock: 10,
  currentStock: 10, minimumStock: 5, gstRate: defaultGst, hsnCode: defaultGst > 0 ? '8517' : ''
});

export default function Products() {
  const { notify, confirmAction } = useUI();
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'IN_STOCK'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [gstFilter, setGstFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'name_asc' | 'stock_asc' | 'price_desc' | 'price_asc'>('name_asc');
  const [formData, setFormData] = useState(initialForm());

  const defaultGst = settings?.gstEnabled === false ? 0 : 18;

  const loadProducts = () => {
    setLoading(true);
    Promise.all([api.getProducts(), api.getSettings().catch(() => null)])
      .then(([p, st]) => {
        setProducts(p);
        if (st) setSettings(st);
      })
      .catch((err) => notify(err.message || 'Load failed', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadProducts(); }, []);

  const openCreate = () => { setEditingId(null); setFormData(initialForm(defaultGst)); setShowModal(true); };
  const openEdit = (p: Product) => {
    setEditingId(p._id);
    setFormData({
      name: p.name, code: p.code, barcode: p.barcode || '', category: p.category,
      brand: p.brand || 'Generic', description: p.description || '', purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice, wholesalePrice: p.wholesalePrice || p.sellingPrice,
      unit: p.unit, openingStock: p.openingStock, currentStock: p.currentStock,
      minimumStock: p.minimumStock, gstRate: p.gstRate, hsnCode: p.hsnCode || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) { await api.updateProduct(editingId, formData); notify('Product updated!', 'success'); }
      else { await api.createProduct(formData); notify('Product added!', 'success'); }
      setShowModal(false); setEditingId(null); setFormData(initialForm()); loadProducts();
    } catch (err: any) { notify(err.message || 'Failed to save product', 'error'); }
  };

  const handleQuickStock = async (p: Product, delta: number) => {
    const nextStock = Math.max(0, p.currentStock + delta);
    try {
      await api.updateProduct(p._id, { currentStock: nextStock });
      notify(`${p.name}: ${nextStock} ${p.unit}`, 'success');
      loadProducts();
    } catch (err: any) { notify(err.message || 'Update failed', 'error'); }
  };

  const handleDelete = async (p: Product) => {
    const ok = await confirmAction({ title: `Delete "${p.name}"?`, message: 'Permanently removes this SKU from inventory.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteProduct(p._id); notify('Product deleted', 'success'); loadProducts(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category).filter(Boolean))).sort(), [products]);
  const gstRates = useMemo(() => Array.from(new Set(products.map((p) => p.gstRate))).sort((a, b) => a - b), [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const mSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.hsnCode || '').toLowerCase().includes(q);
      const isLow = p.currentStock <= p.minimumStock;
      const mStock = stockFilter === 'ALL' || (stockFilter === 'LOW' ? isLow : !isLow);
      const mCat = categoryFilter === 'ALL' || p.category === categoryFilter;
      const mGst = gstFilter === 'ALL' || String(p.gstRate) === gstFilter;
      return mSearch && mStock && mCat && mGst;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'stock_asc') return a.currentStock - b.currentStock;
      if (sortBy === 'price_desc') return b.sellingPrice - a.sellingPrice;
      if (sortBy === 'price_asc') return a.sellingPrice - b.sellingPrice;
      return a.name.localeCompare(b.name);
    });
  }, [products, search, stockFilter, categoryFilter, gstFilter, sortBy]);

  const pagination = usePagination(filtered, 10);
  const hasFilters = Boolean(search || stockFilter !== 'ALL' || categoryFilter !== 'ALL' || gstFilter !== 'ALL' || sortBy !== 'name_asc');
  const resetFilters = () => {
    setSearch('');
    setStockFilter('ALL');
    setCategoryFilter('ALL');
    setGstFilter('ALL');
    setSortBy('name_asc');
  };

  const lowStockCount = products.filter((p) => p.currentStock <= p.minimumStock).length;
  const totalCostVal = products.reduce((s, p) => s + p.currentStock * p.purchasePrice, 0);
  const totalRetailVal = products.reduce((s, p) => s + p.currentStock * p.sellingPrice, 0);

  const handleExport = () => {
    exportToCsv('products-inventory', ['Code', 'Name', 'Category', 'Brand', 'HSN', 'Purchase', 'Selling', 'Stock', 'Min', 'Unit', 'GST %'],
      filtered.map((p) => [p.code, p.name, p.category, p.brand || '', p.hsnCode || '', p.purchasePrice, p.sellingPrice, p.currentStock, p.minimumStock, p.unit, p.gstRate]));
    notify('Products exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'products-stock-report',
      title: 'Products & Stock Inventory',
      subtitle: `${filtered.length} SKUs`,
      summary: [
        { label: 'Total SKUs', value: String(filtered.length) },
        { label: 'Cost Value', value: pdfMoney(totalCostVal, false) },
        { label: 'Retail Value', value: pdfMoney(totalRetailVal, false) },
        { label: 'Low Stock', value: `${lowStockCount} SKUs` }
      ],
      columns: ['Code', 'Product Name', 'Category', 'HSN', 'Purchase', 'Selling', 'Stock', 'GST'],
      rows: filtered.map((p) => [
        p.code, p.name, p.category, p.hsnCode || '—', pdfMoney(p.purchasePrice), pdfMoney(p.sellingPrice), `${p.currentStock} ${p.unit}`, `${p.gstRate}%`
      ]),
      rightAlignCols: [4, 5, 6]
    });
    notify('Products PDF downloaded', 'success');
  };

  if (loading) {
    return <PageLoader label="products & stock" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Total SKUs</p><p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">{products.length}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Stock Cost Value</p><p className="text-lg sm:text-xl font-black text-indigo-700 mt-0.5">{formatINR(totalCostVal)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Retail Value</p><p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5">{formatINR(totalRetailVal)}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Low Stock Alerts</p><p className={`text-lg sm:text-xl font-black mt-0.5 ${lowStockCount > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{lowStockCount} SKUs</p></div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="products-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, SKU, HSN..." className="input-light pl-9" />
            </div>
            <div className="flex gap-1">
              <button onClick={() => setStockFilter('ALL')} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${stockFilter === 'ALL' ? 'bg-cyan-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>All</button>
              <button onClick={() => setStockFilter('IN_STOCK')} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${stockFilter === 'IN_STOCK' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Healthy</button>
              <button onClick={() => setStockFilter('LOW')} className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${stockFilter === 'LOW' ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'}`}>
                <AlertTriangle className="w-3.5 h-3.5" /> Low ({lowStockCount})
              </button>
            </div>
            <select id="products-category-filter" name="category-filter" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select id="products-gst-filter" name="gst-filter" value={gstFilter} onChange={(e) => setGstFilter(e.target.value)} className="select-compact">
              <option value="ALL">All GST</option>
              {gstRates.map((g) => <option key={g} value={String(g)}>GST {g}%</option>)}
            </select>
            <select id="products-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="name_asc">Sort: Name A–Z</option>
              <option value="stock_asc">Stock: Low–High</option>
              <option value="price_desc">Price: High–Low</option>
              <option value="price_asc">Price: Low–High</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-cyan-600" /> PDF</button>
            <button onClick={openCreate} className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Add Product</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[740px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-bold">Product &amp; Code</th>
                <th className="py-2.5 px-3 font-bold">Category / Brand</th>
                <th className="py-2.5 px-3 font-bold text-right">Purchase</th>
                <th className="py-2.5 px-3 font-bold text-right">Selling</th>
                <th className="py-2.5 px-3 font-bold">Stock Level</th>
                <th className="py-2.5 px-3 font-bold">GST</th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={7} className="py-8 text-center text-slate-500">Loading products...</td></tr> : pagination.paginatedItems.length > 0 ? pagination.paginatedItems.map((p) => {
                const isLow = p.currentStock <= p.minimumStock;
                return (
                  <tr key={p._id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4"><span className="font-bold text-slate-900 block">{p.name}</span><span className="text-[10px] font-mono text-slate-400">{p.code}{p.hsnCode ? ` • HSN ${p.hsnCode}` : ''}</span></td>
                    <td className="py-2.5 px-3"><span className="font-medium text-slate-700 block">{p.category}</span><span className="text-[10px] text-slate-400">{p.brand || 'Generic'}</span></td>
                    <td className="py-2.5 px-3 text-right text-slate-600 font-medium">{formatINR(p.purchasePrice)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-600">{formatINR(p.sellingPrice)}</td>
                    <td className="py-2.5 px-3">
                      <div className="inline-flex items-center gap-1.5">
                        <button onClick={() => handleQuickStock(p, -1)} className="text-slate-400 hover:text-rose-600"><MinusCircle className="w-3.5 h-3.5" /></button>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${isLow ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {isLow && <AlertTriangle className="w-3 h-3" />} {p.currentStock} {p.unit}
                        </span>
                        <button onClick={() => handleQuickStock(p, 1)} className="text-slate-400 hover:text-emerald-600"><PlusCircle className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-600">{p.gstRate}%</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <button onClick={() => openEdit(p)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(p)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching products found.</td></tr>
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
              <h3 className="text-sm font-extrabold text-slate-900">{editingId ? 'Edit Product' : 'Add New Product'}</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="products-product-name" className="block text-xs font-bold text-slate-600 mb-1">Product Name *</label><input id="products-product-name" name="product-name" type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g. Wireless Bluetooth Keyboard" className="input-light" /></div>
                <div><label htmlFor="products-sku-code" className="block text-xs font-bold text-slate-600 mb-1">SKU Code *</label><input id="products-sku-code" name="sku-code" type="text" required value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })} placeholder="e.g. PRD-011" className="input-light font-mono uppercase" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div><label htmlFor="products-category" className="block text-xs font-bold text-slate-600 mb-1">Category *</label><input id="products-category" name="category" type="text" required value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} placeholder="e.g. Electronics" className="input-light" /></div>
                <div><label htmlFor="products-brand" className="block text-xs font-bold text-slate-600 mb-1">Brand</label><input id="products-brand" name="brand" type="text" value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} placeholder="e.g. Dell, HP, Samsung" className="input-light" /></div>
                <div><label htmlFor="products-unit" className="block text-xs font-bold text-slate-600 mb-1">Unit</label><select id="products-unit" name="unit" value={formData.unit} onChange={(e) => setFormData({ ...formData, unit: e.target.value })} className="input-light"><option value="Pcs">Pcs</option><option value="Kg">Kg</option><option value="Boxes">Boxes</option><option value="Litres">Litres</option><option value="Meters">Meters</option></select></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div><label htmlFor="products-purchase" className="block text-xs font-bold text-slate-600 mb-1">Purchase (₹) *</label><input id="products-purchase" name="purchase" type="number" min={0} required value={formData.purchasePrice} onChange={(e) => setFormData({ ...formData, purchasePrice: Number(e.target.value) })} placeholder="e.g. 800" className="input-light" /></div>
                <div><label htmlFor="products-selling" className="block text-xs font-bold text-slate-600 mb-1">Selling (₹) *</label><input id="products-selling" name="selling" type="number" min={0} required value={formData.sellingPrice} onChange={(e) => setFormData({ ...formData, sellingPrice: Number(e.target.value) })} placeholder="e.g. 1299" className="input-light" /></div>
                <div><label htmlFor="products-gst-optional" className="block text-xs font-bold text-slate-600 mb-1">GST % <span className="text-slate-400 font-medium">(Optional)</span></label><select id="products-gst-optional" name="gst-optional" value={formData.gstRate} onChange={(e) => setFormData({ ...formData, gstRate: Number(e.target.value) })} className="input-light"><option value={0}>0% (No GST / Exempt)</option><option value={5}>5%</option><option value={12}>12%</option><option value={18}>18%</option><option value={28}>28%</option></select></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div><label htmlFor="products-form-data-opening-stock" className="block text-xs font-bold text-slate-600 mb-1">{editingId ? 'Current Stock' : 'Opening Stock'}</label><input id="products-form-data-opening-stock" name="form-data-opening-stock" type="number" min={0} value={editingId ? formData.currentStock : formData.openingStock} onChange={(e) => editingId ? setFormData({ ...formData, currentStock: Number(e.target.value) }) : setFormData({ ...formData, openingStock: Number(e.target.value), currentStock: Number(e.target.value) })} placeholder="e.g. 50" className="input-light" /></div>
                <div><label htmlFor="products-min-alert" className="block text-xs font-bold text-slate-600 mb-1">Min Alert</label><input id="products-min-alert" name="min-alert" type="number" min={0} value={formData.minimumStock} onChange={(e) => setFormData({ ...formData, minimumStock: Number(e.target.value) })} placeholder="e.g. 10" className="input-light" /></div>
                <div><label htmlFor="products-hsn-code" className="block text-xs font-bold text-slate-600 mb-1">HSN Code</label><input id="products-hsn-code" name="hsn-code" type="text" value={formData.hsnCode} onChange={(e) => setFormData({ ...formData, hsnCode: e.target.value })} placeholder="e.g. 8471" className="input-light font-mono" /></div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-xs font-bold">{editingId ? 'Update' : 'Save Product'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
