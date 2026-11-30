import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Customer, Supplier, Payment } from '../types';
import { CreditCard, Plus, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

export default function Payments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [showModal, setShowModal] = useState(false);

  const [type, setType] = useState<'CustomerCollection' | 'SupplierPayment'>('CustomerCollection');
  const [partyId, setPartyId] = useState('');
  const [amount, setAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');

  const loadData = () => {
    Promise.all([api.getPayments(), api.getCustomers(), api.getSuppliers()])
      .then(([p, c, s]) => {
        setPayments(p);
        setCustomers(c);
        setSuppliers(s);
      })
      .catch(err => console.error(err));
  };

  useEffect(() => { loadData(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyId) { alert('Please select a party'); return; }
    const party = type === 'CustomerCollection' ? customers.find(c => c._id === partyId) : suppliers.find(s => s._id === partyId);
    if (!party) return;

    try {
      await api.createPayment({
        type,
        partyId,
        partyName: party.name,
        amount,
        paymentMethod,
        referenceNumber,
        notes
      });
      setShowModal(false);
      setAmount(0);
      setReferenceNumber('');
      setNotes('');
      loadData();
      alert('Payment recorded successfully & account ledger updated!');
    } catch (err: any) {
      alert(err.message || 'Failed to record payment');
    }
  };

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-emerald-600" /> Payments & Receipts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Manage customer collections, supplier disbursements, and cash/bank inflows.</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-medium transition shadow-md shadow-emerald-600/30 flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Record New Payment
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Payment # & Date</th>
                <th className="pb-3 font-semibold">Type</th>
                <th className="pb-3 font-semibold">Party Name</th>
                <th className="pb-3 font-semibold">Method</th>
                <th className="pb-3 font-semibold">Reference</th>
                <th className="pb-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.length > 0 ? (
                payments.map(p => (
                  <tr key={p._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3.5 font-bold text-slate-800 dark:text-white">
                      {p.paymentNumber}
                      <div className="text-[10px] text-slate-400">{new Date(p.paymentDate).toLocaleDateString()}</div>
                    </td>
                    <td className="py-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${p.type === 'CustomerCollection' ? 'bg-emerald-100 text-emerald-700' : 'bg-purple-100 text-purple-700'}`}>
                        {p.type === 'CustomerCollection' ? <ArrowDownLeft className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                        {p.type === 'CustomerCollection' ? 'Collection' : 'Disbursement'}
                      </span>
                    </td>
                    <td className="py-3.5 font-semibold text-slate-800 dark:text-white">{p.partyName}</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-400">{p.paymentMethod}</td>
                    <td className="py-3.5 font-mono text-slate-500">{p.referenceNumber || 'N/A'}</td>
                    <td className={`py-3.5 text-right font-bold ${p.type === 'CustomerCollection' ? 'text-emerald-600' : 'text-purple-600'}`}>
                      {p.type === 'CustomerCollection' ? '+' : '-'}₹{p.amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">No payment records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Record Payment Transaction</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Payment Type</label>
                <select
                  value={type}
                  onChange={e => { setType(e.target.value as any); setPartyId(''); }}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                >
                  <option value="CustomerCollection">Customer Collection (Money In)</option>
                  <option value="SupplierPayment">Supplier Payment (Money Out)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Select {type === 'CustomerCollection' ? 'Customer' : 'Supplier'} *</label>
                <select
                  required
                  value={partyId}
                  onChange={e => setPartyId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                >
                  <option value="">-- Choose Party --</option>
                  {type === 'CustomerCollection' ? (
                    customers.map(c => <option key={c._id} value={c._id}>{c.name} (Due: ₹{c.currentBalance})</option>)
                  ) : (
                    suppliers.map(s => <option key={s._id} value={s._id}>{s.name} (Payable: ₹{s.currentBalance})</option>)
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={amount}
                    onChange={e => setAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="UPI">UPI / GPay</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Reference Number / Txn ID</label>
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={e => setReferenceNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  placeholder="UPIref123456"
                />
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-xl text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm shadow">Save Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
