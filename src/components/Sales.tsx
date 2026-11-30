import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Customer, Product, Service, Sale } from '../types';
import { FileText, Plus, Trash2, Printer, CheckCircle, Search } from 'lucide-react';

export default function Sales() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Sale | null>(null);

  // Form state
  const [customerId, setCustomerId] = useState('');
  const [items, setItems] = useState<Array<{ itemType: 'Product' | 'Service'; id: string; name: string; hsnCode: string; quantity: number; unit: string; price: number; discount: number; gstRate: number }>>([]);
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    Promise.all([api.getSales(), api.getCustomers(), api.getProducts(), api.getServices()])
      .then(([s, c, p, sv]) => {
        setSales(s);
        setCustomers(c);
        setProducts(p);
        setServices(sv);
      })
      .catch(err => console.error(err));
  };

  useEffect(() => { loadData(); }, []);

  const addItem = (type: 'Product' | 'Service', id: string) => {
    if (type === 'Product') {
      const p = products.find(prod => prod._id === id);
      if (p) {
        setItems([...items, { itemType: 'Product', id: p._id, name: p.name, hsnCode: p.hsnCode || '8517', quantity: 1, unit: p.unit, price: p.sellingPrice, discount: 0, gstRate: p.gstRate }]);
      }
    } else {
      const s = services.find(srv => srv._id === id);
      if (s) {
        setItems([...items, { itemType: 'Service', id: s._id, name: s.name, hsnCode: '9987', quantity: 1, unit: 'Nos', price: s.price, discount: 0, gstRate: s.gstRate }]);
      }
    }
  };

  const updateItemQty = (index: number, qty: number) => {
    const updated = [...items];
    updated[index].quantity = Math.max(1, qty);
    setItems(updated);
  };

  const updateItemPrice = (index: number, price: number) => {
    const updated = [...items];
    updated[index].price = Math.max(0, price);
    setItems(updated);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  // Calculations
  const subtotal = items.reduce((sum, item) => sum + (item.quantity * item.price - item.discount), 0);
  const totalTax = items.reduce((sum, item) => {
    const taxable = (item.quantity * item.price - item.discount);
    return sum + (taxable * item.gstRate) / 100;
  }, 0);
  const grandTotal = subtotal + totalTax;

  const handleCreateSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId) { alert('Please select a customer'); return; }
    if (items.length === 0) { alert('Please add at least one product or service'); return; }

    const formattedItems = items.map(item => {
      const taxable = item.quantity * item.price - item.discount;
      const tax = (taxable * item.gstRate) / 100;
      return {
        productId: item.itemType === 'Product' ? item.id : undefined,
        serviceId: item.itemType === 'Service' ? item.id : undefined,
        itemType: item.itemType,
        itemName: item.name,
        hsnCode: item.hsnCode,
        quantity: item.quantity,
        unit: item.unit,
        price: item.price,
        discount: item.discount,
        gstRate: item.gstRate,
        taxableAmount: taxable,
        cgst: tax / 2,
        sgst: tax / 2,
        igst: 0,
        totalAmount: taxable + tax
      };
    });

    try {
      await api.createSale({
        customerId,
        items: formattedItems,
        subtotal,
        totalDiscount: 0,
        totalTax,
        cgstTotal: totalTax / 2,
        sgstTotal: totalTax / 2,
        igstTotal: 0,
        grandTotal,
        amountPaid: amountPaid === 0 ? grandTotal : amountPaid,
        paymentMethod,
        notes
      });
      setShowCreate(false);
      setItems([]);
      setAmountPaid(0);
      setNotes('');
      loadData();
      alert('Sales invoice created successfully & inventory/ledger updated!');
    } catch (err: any) {
      alert(err.message || 'Failed to create sale');
    }
  };

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-600" /> Sales & GST Invoicing
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Create tax invoices, manage bill payments, and print GST receipts.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition shadow-md shadow-blue-600/30 flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Create Sales Invoice
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Invoice # & Date</th>
                <th className="pb-3 font-semibold">Customer</th>
                <th className="pb-3 font-semibold">Grand Total</th>
                <th className="pb-3 font-semibold">Amount Paid</th>
                <th className="pb-3 font-semibold">Balance Due</th>
                <th className="pb-3 font-semibold">Payment Status</th>
                <th className="pb-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sales.length > 0 ? (
                sales.map(s => (
                  <tr key={s._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3.5">
                      <div className="font-bold text-blue-600">{s.invoiceNumber}</div>
                      <div className="text-[10px] text-slate-400">{new Date(s.invoiceDate).toLocaleDateString()}</div>
                    </td>
                    <td className="py-3.5 font-semibold text-slate-800 dark:text-white">{s.customerName}</td>
                    <td className="py-3.5 font-bold text-slate-800 dark:text-white">₹{s.grandTotal.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 font-medium text-emerald-600">₹{s.amountPaid.toLocaleString('en-IN')}</td>
                    <td className="py-3.5 font-medium text-rose-600">₹{s.balanceDue.toLocaleString('en-IN')}</td>
                    <td className="py-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.paymentStatus === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {s.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 text-right">
                      <button
                        onClick={() => setSelectedInvoice(s)}
                        className="px-3 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 transition"
                      >
                        View Bill
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={7} className="py-6 text-center text-slate-500">No sales invoices generated yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Sale Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl my-8">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Create New GST Sales Invoice</h3>
            <form onSubmit={handleCreateSale} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Select Customer *</label>
                  <select
                    required
                    value={customerId}
                    onChange={e => setCustomerId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm"
                  >
                    <option value="">-- Choose Customer --</option>
                    {customers.map(c => <option key={c._id} value={c._id}>{c.name} ({c.phone})</option>)}
                  </select>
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
                    <option value="UPI">UPI / GPay</option>
                    <option value="Card">Credit/Debit Card</option>
                    <option value="Credit">Credit (Pay Later)</option>
                  </select>
                </div>
              </div>

              {/* Add item selectors */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Add Products or Services to Bill</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <select
                    onChange={e => { if (e.target.value) { addItem('Product', e.target.value); e.target.value = ''; } }}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                    defaultValue=""
                  >
                    <option value="">+ Add Product from Inventory</option>
                    {products.map(p => <option key={p._id} value={p._id}>{p.name} (Stock: {p.currentStock}) - ₹{p.sellingPrice}</option>)}
                  </select>

                  <select
                    onChange={e => { if (e.target.value) { addItem('Service', e.target.value); e.target.value = ''; } }}
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                    defaultValue=""
                  >
                    <option value="">+ Add Service</option>
                    {services.map(s => <option key={s._id} value={s._id}>{s.name} - ₹{s.price}</option>)}
                  </select>
                </div>
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="pb-2">Item Name</th>
                      <th className="pb-2">Qty</th>
                      <th className="pb-2">Price (₹)</th>
                      <th className="pb-2">GST %</th>
                      <th className="pb-2">Total (₹)</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.length > 0 ? (
                      items.map((it, idx) => {
                        const taxable = it.quantity * it.price - it.discount;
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
                                onChange={e => updateItemQty(idx, Number(e.target.value))}
                                className="w-16 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded text-xs"
                              />
                            </td>
                            <td className="py-2.5">
                              <input
                                type="number"
                                value={it.price}
                                onChange={e => updateItemPrice(idx, Number(e.target.value))}
                                className="w-24 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded text-xs"
                              />
                            </td>
                            <td className="py-2.5">{it.gstRate}%</td>
                            <td className="py-2.5 font-bold">₹{total.toFixed(2)}</td>
                            <td className="py-2.5 text-right">
                              <button type="button" onClick={() => removeItem(idx)} className="text-red-500 hover:text-red-700">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr><td colSpan={6} className="py-4 text-center text-slate-500">No items added to invoice yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals & Payment */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pt-4 border-t border-slate-200 dark:border-slate-800 gap-4">
                <div className="space-y-1 text-xs">
                  <p>Subtotal: <span className="font-bold">₹{subtotal.toFixed(2)}</span></p>
                  <p>Total GST (CGST + SGST): <span className="font-bold text-emerald-600">₹{totalTax.toFixed(2)}</span></p>
                  <p className="text-base font-extrabold text-slate-800 dark:text-white">Grand Total: ₹{grandTotal.toFixed(2)}</p>
                </div>

                <div className="w-full sm:w-auto flex items-center gap-3">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-1">Amount Paid (₹)</label>
                    <input
                      type="number"
                      value={amountPaid}
                      onChange={e => setAmountPaid(Number(e.target.value))}
                      className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm w-36"
                      placeholder={String(grandTotal)}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium shadow-md shadow-blue-600/30"
                >
                  Save & Generate Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice View Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white text-slate-800 rounded-2xl max-w-2xl w-full p-8 shadow-2xl relative my-8">
            <div className="flex justify-between items-start border-b pb-4 mb-6">
              <div>
                <h2 className="text-xl font-black text-blue-600">TAX INVOICE</h2>
                <p className="text-xs text-slate-500">BizERP Pro Enterprise Suite</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold">{selectedInvoice.invoiceNumber}</p>
                <p className="text-xs text-slate-500">{new Date(selectedInvoice.invoiceDate).toLocaleDateString()}</p>
              </div>
            </div>

            <div className="mb-6 text-xs space-y-1">
              <p className="font-semibold">Billed To: <span className="font-normal">{selectedInvoice.customerName}</span></p>
              <p className="font-semibold">Payment Method: <span className="font-normal">{selectedInvoice.paymentMethod}</span></p>
              <p className="font-semibold">Status: <span className="font-normal">{selectedInvoice.paymentStatus}</span></p>
            </div>

            <table className="w-full text-left text-xs mb-6 border-collapse">
              <thead>
                <tr className="border-b bg-slate-100">
                  <th className="p-2">Item</th>
                  <th className="p-2">Qty</th>
                  <th className="p-2">Rate</th>
                  <th className="p-2">GST</th>
                  <th className="p-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {selectedInvoice.items.map((it, idx) => (
                  <tr key={idx} className="border-b">
                    <td className="p-2 font-medium">{it.itemName}</td>
                    <td className="p-2">{it.quantity} {it.unit}</td>
                    <td className="p-2">₹{it.price}</td>
                    <td className="p-2">{it.gstRate}%</td>
                    <td className="p-2 text-right font-bold">₹{it.totalAmount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end text-xs space-y-1 mb-8">
              <div className="w-64 space-y-1">
                <div className="flex justify-between"><span>Subtotal:</span><span>₹{selectedInvoice.subtotal.toFixed(2)}</span></div>
                <div className="flex justify-between"><span>Total GST:</span><span>₹{selectedInvoice.totalTax.toFixed(2)}</span></div>
                <div className="flex justify-between text-sm font-bold border-t pt-1"><span>Grand Total:</span><span>₹{selectedInvoice.grandTotal.toFixed(2)}</span></div>
                <div className="flex justify-between text-emerald-600 font-semibold"><span>Amount Paid:</span><span>₹{selectedInvoice.amountPaid.toFixed(2)}</span></div>
                <div className="flex justify-between text-rose-600 font-semibold"><span>Balance Due:</span><span>₹{selectedInvoice.balanceDue.toFixed(2)}</span></div>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-800 text-white rounded-xl text-xs font-semibold flex items-center gap-2"
              >
                <Printer className="w-4 h-4" /> Print Invoice
              </button>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="px-4 py-2 bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
