import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Employee, Salary } from '../types';
import { FolderTree, Plus, Users, DollarSign } from 'lucide-react';

export default function Staff() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState<'staff' | 'payroll'>('staff');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [designation, setDesignation] = useState('Sales Executive');
  const [salary, setSalary] = useState(25000);

  const loadData = () => {
    Promise.all([api.getEmployees(), api.getSalaries()])
      .then(([emp, sal]) => {
        setEmployees(emp);
        setSalaries(sal);
      })
      .catch(err => console.error(err));
  };

  useEffect(() => { loadData(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createEmployee({ name, phone, email, designation, salary, status: 'Active' });
      setShowModal(false);
      setName('');
      setPhone('');
      setEmail('');
      loadData();
      alert('Employee added successfully!');
    } catch (err: any) {
      alert(err.message || 'Failed to save employee');
    }
  };

  return (
    <div className="p-8 space-y-6 bg-slate-50 dark:bg-slate-950 min-h-screen">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <FolderTree className="w-6 h-6 text-amber-600" /> Staff & Payroll Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Manage employee records, designations, monthly salaries, and staff disbursements.</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-medium transition shadow-md shadow-amber-600/30 flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" /> Add New Employee
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-6">
        <div className="flex gap-4 mb-6 border-b border-slate-200 dark:border-slate-800 pb-3">
          <button
            onClick={() => setTab('staff')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${tab === 'staff' ? 'bg-amber-600 text-white shadow' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            Employees ({employees.length})
          </button>
          <button
            onClick={() => setTab('payroll')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${tab === 'payroll' ? 'bg-amber-600 text-white shadow' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            Payroll History ({salaries.length})
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="pb-3 font-semibold">Employee Name</th>
                <th className="pb-3 font-semibold">Phone / Email</th>
                <th className="pb-3 font-semibold">Designation</th>
                <th className="pb-3 font-semibold">Monthly Salary</th>
                <th className="pb-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tab === 'staff' ? (
                employees.length > 0 ? (
                  employees.map(e => (
                    <tr key={e._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3.5 font-bold text-slate-800 dark:text-white">{e.name}</td>
                      <td className="py-3.5">
                        <div className="text-slate-700 dark:text-slate-300">{e.phone}</div>
                        <div className="text-[10px] text-slate-400">{e.email || 'N/A'}</div>
                      </td>
                      <td className="py-3.5 text-slate-600 dark:text-slate-300">{e.designation}</td>
                      <td className="py-3.5 font-bold text-amber-600">₹{e.salary.toLocaleString('en-IN')}</td>
                      <td className="py-3.5">
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-semibold">{e.status}</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-500">No employees found.</td></tr>
                )
              ) : (
                salaries.length > 0 ? (
                  salaries.map(s => (
                    <tr key={s._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3.5 font-bold text-slate-800 dark:text-white">{s.employeeName}</td>
                      <td className="py-3.5 font-mono text-slate-500">{s.month}</td>
                      <td className="py-3.5">₹{s.basicSalary.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 font-bold text-emerald-600">₹{s.netPayable.toLocaleString('en-IN')}</td>
                      <td className="py-3.5"><span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-semibold">{s.status}</span></td>
                    </tr>
                  ))
                ) : (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-500">No payroll records found.</td></tr>
                )
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4">Add Employee</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Employee Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Phone *</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Designation</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={e => setDesignation(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Monthly Salary (₹)</label>
                  <input
                    type="number"
                    required
                    value={salary}
                    onChange={e => setSalary(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-100 dark:bg-slate-800 border rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-xl text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm shadow">Save Employee</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
