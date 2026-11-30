import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Supplier, Product, Purchase } from '../types';
import { ShoppingCart, Plus, Trash2, Printer } from 'lucide-react';

export default function Purchases() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [supplierId, setSupplierId] = useState('');
  const [supplierBillNumber, setSupplierBillNumber] = useState('');
  const [items, setItems] = useState<Array<{ productId: string; name: string; quantity: number; purchaseRate: number; gstRate: number }>>([]);
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    Promise.all([api.getPurchases(), api.getSuppliers(), api.getProducts()])
      .then(([p, sup, prod]) => {
        setPurchases(p);
        setSuppliers(sup);
        setProducts(prod);
      })
      .catch(err => console.error(err));
  };

  useEffect(() => { loadData(); }, []);

  const addProductItem = (productId: string) => {
    const p = products.find(prod => prod._id === productId);
    if (p) {
      setItems([...items, { productId: p._id, name: p.name, quantity: 1, purchaseRate: p.purchasePrice, gstRate: p.gstRate }]);
    }
  };

  const updateQty = (index: number, q: number) => {
    const updated = [...items];
    updated[index].quantity = Math.max(1, q);
    setItems(updated);
  };

  const updateRate = (index: number, r: number) => {
    const updated = [...items];
    updated[index].purchaseRate = Math.max(0, r);
    setItems(updated);
  };

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.purchaseRate, 0);
  const totalTax = items.reduce((sum, item) => sum + (item.quantity * item.purchaseRate * item.gstRate) / 100, 0);
  const grandTotal = subtotal + totalTax;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) { alert('Please select a supplier'); return; }
    if (items.length === 0) { alert('Please add at least one product'); return; }

    const formattedItems = items.map(item => {
      const taxable = item.quantity * item.purchaseRate;
      const tax = (taxable * item.gstRate) / 100;
      return {
        productId: item.productId,
        itemName: item.name,
        quantity: item.quantity,
        purchaseRate: item.purchaseRate,
        gstRate: item.gstRate,
        taxableAmount: taxable,
        totalAmount: taxable + tax
      };
    });

    try {
      await api.createPurchase({
        supplierId,
        supplierBillNumber,
        items: formattedItems,
        subtotal,
        totalTax,
        additionalCharges: 0,
        grandTotal,
        amountPaid: amountPaid === 0 ? grandTotal : amountPaid,
        paymentMethod,
        notes
      });
      setShowCreate(false);
      setItems([]);
      setAmountPaid(0);
      setSupplierBillNumber('');
      loadData();
      alert('Purchase recorded successfully, inventory increased & supplier ledger updated!');
    } catch (err: any) {
      alert(err.message || 'Failed to record purchase');
    }
  };

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-purple-600" /> Purchase Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Record supplier purchase bills, increase stock, and manage payables.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-medium transition shadow-md shadow-purple-600/30 flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Create Purchase Bill
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Purchase # & Bill No</th>
                <th className="pb-3 font-semibold">Supplier Name</th>
                <th className="pb-3 font-semibold">Grand Total</th>
                <th className="pb-3 font-semibold">Amount Paid</th>
                <th className="pb-3 font-semibold">Balance Due</th>
                <th className="pb-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {purchases.length > 0 ? (
                purchases.map(p => (
                  <tr key={p._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3.5">
                      <div className="font-bold text-purple-600">{p.purchaseInvoiceNumber}</div>
                      <div className="text-[10px] text-slate-400">Bill: {p.supplierBillNumber || 'N/A'}</div>
                    </td>
                    <td className="py-3.5 font-semibold text-slate-800 dark:text-white">{p.supplierName}</td>
                    <td className="py-3.5 font-bold text-slate-800 dark:text-white">₹{p.grandTotal.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 font-medium text-emerald-600">₹{p.amountPaid.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 font-medium text-amber-600">₹{p.balanceDue.toLocaleString('en-IN')}</td>
                    <td className="py-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${p.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {p.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">No purchase bills recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl my-8">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Record Purchase Bill</h3>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Select Supplier *</label>
                  <select
                    required
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm"
                  >
                    <option value="">-- Choose Supplier --</option>
                    {suppliers.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Supplier Bill Number</label>
                  <input
                    type="text"
                    value={supplierBillNumber}
                    onChange={e => setSupplierBillNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm"
                    placeholder="INV-SUP-992"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="Credit">Credit (Pay Later)</option>
                  </select>
                </div>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">Add Products to Purchase</label>
                <select
                  onChange={e => { if (e.target.value) { addProductItem(e.target.value); e.target.value = ''; } }}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                  defaultValue=""
                >
                  <option value="">+ Select Product to Add</option>
                  {products.map(p => <option key={p._id} value={p._id}>{p.name} (Cost: ₹{p.purchasePrice})</option>)}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="pb-2">Product Name</th>
                      <th className="pb-2">Qty</th>
                      <th className="pb-2">Purchase Rate (₹)</th>
                      <th className="pb-2">GST %</th>
                      <th className="pb-2">Total (₹)</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.length > 0 ? (
                      items.map((it, idx) => {
                        const taxable = it.quantity * it.purchaseRate;
                        const tax = (taxable * it.gstRate) / 100;
                        const total = taxable + tax;
                        return (
                          <tr key={idx}>
                            <td className="py-2.5 font-bold text-slate-800 dark:text-white">{it.name}</td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                min={1}
                                value={it.quantity}
                                onChange={e => updateQty(idx, Number(e.target.value))}
                                className="w-16 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded text-xs"
                              />
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                value={it.purchaseRate}
                                onChange={e => updateRate(idx, Number(e.target.value))}
                                className="w-24 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded text-xs"
                              />
                            </td>
                            <td className="py-2.5">{it.gstRate}%</td>
                            <td className="py-2.5 font-bold">₹{total.toFixed(2)}</td>
                            <td className="py-2.5 text-right">
                              <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-red-500">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr><td colSpan={6} className="py-4 text-center text-slate-500">No items added to purchase bill.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pt-4 border-t gap-4">
                <div className="text-xs space-y-1">
                  <p>Subtotal: <span className="font-bold">₹{subtotal.toFixed(2)}</span></p>
                  <p>Tax: <span className="font-bold">₹{totalTax.toFixed(2)}</span></p>
                  <p className="text-base font-extrabold">Grand Total: ₹{grandTotal.toFixed(2)}</p>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    value={amountPaid}
                    onChange={e => setAmountPaid(Number(e.target.value))}
                    className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm w-36"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 border rounded-xl text-sm font-medium">Cancel</button>
                <button type="submit" className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-medium shadow">Save Purchase</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
