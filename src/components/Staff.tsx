import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { Employee, Salary, Settings, WorkShift } from '../types';
import { Plus, Search, Edit2, Trash2, CheckCircle2, Eye, Download, X, Wallet, RotateCcw, FileDown, CalendarCheck2 } from 'lucide-react';
import { useUI } from './ToastContext';
import PageLoader from './PageLoader';
import { exportToCsv } from '../utils/exportCsv';
import { exportPayslipPdf, exportTablePdf, pdfMoney } from '../utils/exportPdf';
import { formatINR } from '../utils/format';
import TablePagination, { usePagination } from './TablePagination';
import { canAccessModule, getModuleAccess, getStoredUser } from '../utils/rbac';

interface StaffProps {
  onNavigate?: (module: string) => void;
}

export default function Staff({ onNavigate }: StaffProps) {
  const { notify, confirmAction } = useUI();
  const signedInUser = getStoredUser();
  const staffAccess = getModuleAccess(signedInUser, 'staff');
  const canViewAttendance = canAccessModule(signedInUser, 'attendance');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [shifts, setShifts] = useState<WorkShift[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'staff' | 'payroll'>('staff');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'default' | 'amount_desc' | 'amount_asc'>('default');

  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [empForm, setEmpForm] = useState({
    employeeCode: '',
    name: '',
    phone: '',
    email: '',
    address: '',
    department: 'Operations',
    designation: 'Sales Executive',
    salary: 25000,
    shiftId: '',
    workMode: 'On-Site' as NonNullable<Employee['workMode']>,
    status: 'Active' as 'Active' | 'Inactive'
  });

  const [showSalModal, setShowSalModal] = useState(false);
  const [editingSal, setEditingSal] = useState<Salary | null>(null);
  const [payslip, setPayslip] = useState<Salary | null>(null);
  const [salForm, setSalForm] = useState({ employeeId: '', month: '2026-12', basicSalary: 25000, allowances: 0, deductions: 0, status: 'Pending' as 'Paid' | 'Pending' });

  const loadData = () => {
    setLoading(true);
    Promise.all([api.getEmployees(), api.getSalaries(), api.getShifts().catch(() => []), api.getSettings()])
      .then(([emp, sal, shf, st]) => { setEmployees(emp); setSalaries(sal); setShifts(shf); setSettings(st); })
      .catch((err) => notify(err.message || 'Load failed', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const openCreateEmp = () => {
    setEditingEmp(null);
    const defShift = shifts.find((s) => s.isDefault) || shifts[0];
    setEmpForm({
      employeeCode: `EMP-${String(employees.length + 1).padStart(3, '0')}`,
      name: '',
      phone: '',
      email: '',
      address: '',
      department: 'Operations',
      designation: 'Sales Executive',
      salary: 25000,
      shiftId: defShift?._id || '',
      workMode: 'On-Site',
      status: 'Active'
    });
    setShowEmpModal(true);
  };
  const openEditEmp = (e: Employee) => {
    setEditingEmp(e);
    setEmpForm({
      employeeCode: e.employeeCode || '',
      name: e.name,
      phone: e.phone,
      email: e.email || '',
      address: e.address || '',
      department: e.department || 'Operations',
      designation: e.designation,
      salary: e.salary,
      shiftId: e.shiftId || shifts[0]?._id || '',
      workMode: e.workMode || 'On-Site',
      status: e.status
    });
    setShowEmpModal(true);
  };

  const handleSaveEmp = async (ev: React.FormEvent) => {
    ev.preventDefault();
    try {
      if (editingEmp) { await api.updateEmployee(editingEmp._id, empForm); notify('Employee updated!', 'success'); }
      else { await api.createEmployee(empForm); notify('Employee added!', 'success'); }
      setShowEmpModal(false); loadData();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleDeleteEmp = async (e: Employee) => {
    const ok = await confirmAction({ title: `Remove "${e.name}"?`, message: 'Employee record will be permanently deleted.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteEmployee(e._id); notify('Employee deleted', 'success'); loadData(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const openCreateSal = () => {
    setEditingSal(null);
    const first = employees[0];
    setSalForm({ employeeId: first?._id || '', month: new Date().toISOString().slice(0, 7), basicSalary: first?.salary || 25000, allowances: 0, deductions: 0, status: 'Pending' });
    setShowSalModal(true);
  };

  const openEditSal = (s: Salary) => {
    setEditingSal(s);
    const empId = typeof s.employeeId === 'object' ? s.employeeId?._id : s.employeeId;
    setSalForm({ employeeId: empId || '', month: s.month, basicSalary: s.basicSalary, allowances: s.allowances, deductions: s.deductions, status: s.status });
    setShowSalModal(true);
  };

  const handleSaveSal = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!salForm.employeeId) { notify('Select an employee', 'warning'); return; }
    try {
      if (editingSal) { await api.updateSalary(editingSal._id, salForm); notify('Payroll updated!', 'success'); }
      else { await api.createSalary(salForm); notify('Salary slip generated!', 'success'); }
      setShowSalModal(false); loadData();
    } catch (err: any) { notify(err.message || 'Save failed', 'error'); }
  };

  const handleToggleSalaryPaid = async (s: Salary) => {
    try { await api.updateSalary(s._id, { status: s.status === 'Paid' ? 'Pending' : 'Paid' }); notify(`Marked ${s.status === 'Paid' ? 'Pending' : 'Paid'}`, 'success'); loadData(); }
    catch (err: any) { notify(err.message || 'Update failed', 'error'); }
  };

  const handleDeleteSal = async (s: Salary) => {
    const ok = await confirmAction({ title: `Delete ${s.employeeName}'s ${s.month} salary?`, message: 'Removes this payroll record.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try { await api.deleteSalary(s._id); notify('Payroll deleted', 'success'); loadData(); }
    catch (err: any) { notify(err.message || 'Delete failed', 'error'); }
  };

  const months = useMemo(() => Array.from(new Set(salaries.map((s) => s.month).filter(Boolean))).sort().reverse(), [salaries]);

  const filteredEmps = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = employees.filter((e) => {
      const mSearch = !q || `${e.name} ${e.designation} ${e.phone} ${e.email || ''}`.toLowerCase().includes(q);
      const mStatus = statusFilter === 'ALL' || e.status === statusFilter;
      return mSearch && mStatus;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'amount_desc') return b.salary - a.salary;
      if (sortBy === 'amount_asc') return a.salary - b.salary;
      return a.name.localeCompare(b.name);
    });
  }, [employees, search, statusFilter, sortBy]);

  const filteredSals = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = salaries.filter((s) => {
      const mSearch = !q || `${s.employeeName} ${s.month}`.toLowerCase().includes(q);
      const mStatus = statusFilter === 'ALL' || s.status === statusFilter;
      const mMonth = monthFilter === 'ALL' || s.month === monthFilter;
      return mSearch && mStatus && mMonth;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'amount_desc') return b.netPayable - a.netPayable;
      if (sortBy === 'amount_asc') return a.netPayable - b.netPayable;
      return b.month.localeCompare(a.month);
    });
  }, [salaries, search, statusFilter, monthFilter, sortBy]);

  const empPage = usePagination(filteredEmps, 10);
  const salPage = usePagination(filteredSals, 10);
  const activePage = tab === 'staff' ? empPage : salPage;

  const hasFilters = Boolean(search || statusFilter !== 'ALL' || (tab === 'payroll' && monthFilter !== 'ALL') || sortBy !== 'default');
  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setMonthFilter('ALL');
    setSortBy('default');
  };

  const handleExport = () => {
    if (tab === 'staff') exportToCsv('employees', ['Name', 'Phone', 'Email', 'Designation', 'Salary', 'Status'], filteredEmps.map((e) => [e.name, e.phone, e.email || '', e.designation, e.salary, e.status]));
    else exportToCsv('payroll', ['Employee', 'Month', 'Basic', 'Allowances', 'Deductions', 'Net', 'Status'], filteredSals.map((s) => [s.employeeName, s.month, s.basicSalary, s.allowances, s.deductions, s.netPayable, s.status]));
    notify('Exported as CSV', 'info');
  };

  const handleExportPdf = () => {
    if (tab === 'staff') {
      exportTablePdf({
        filename: 'employees-directory',
        title: 'Employees Directory',
        subtitle: `${filteredEmps.length} Employees`,
        columns: ['Name', 'Phone', 'Email', 'Designation', 'Monthly Salary', 'Status'],
        rows: filteredEmps.map((e) => [e.name, e.phone, e.email || '—', e.designation, pdfMoney(e.salary), e.status]),
        rightAlignCols: [4],
        settings
      });
    } else {
      exportTablePdf({
        filename: 'payroll-report',
        title: 'Staff Payroll Register',
        subtitle: `${filteredSals.length} Salary Slips`,
        columns: ['Employee', 'Month', 'Basic', 'Allowances', 'Deductions', 'Net Payable', 'Status'],
        rows: filteredSals.map((s) => [
          s.employeeName, s.month, pdfMoney(s.basicSalary), pdfMoney(s.allowances), pdfMoney(s.deductions), pdfMoney(s.netPayable), s.status
        ]),
        rightAlignCols: [2, 3, 4, 5],
        settings
      });
    }
    notify('Staff PDF downloaded', 'success');
  };

  const netPreview = Number(salForm.basicSalary || 0) + Number(salForm.allowances || 0) - Number(salForm.deductions || 0);

  if (loading) {
    return <PageLoader label="staff & payroll" variant="table" />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Active Employees</p><p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">{employees.filter((e) => e.status === 'Active').length} / {employees.length}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Monthly Payroll Budget</p><p className="text-lg sm:text-xl font-black text-indigo-600 mt-0.5">{formatINR(employees.filter((e) => e.status === 'Active').reduce((s, e) => s + e.salary, 0))}</p></div>
        <div className="erp-card px-4 py-3"><p className="text-[11px] font-bold text-slate-500">Pending Salary Payouts</p><p className="text-lg sm:text-xl font-black text-rose-600 mt-0.5">{formatINR(salaries.filter((s) => s.status === 'Pending').reduce((s, x) => s + x.netPayable, 0))}</p></div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="flex gap-1">
              <button onClick={() => { setTab('staff'); setStatusFilter('ALL'); setMonthFilter('ALL'); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${tab === 'staff' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Employees ({employees.length})</button>
              <button onClick={() => { setTab('payroll'); setStatusFilter('ALL'); }} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${tab === 'payroll' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>Payroll ({salaries.length})</button>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input id="staff-search" name="search" type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search staff, role, month..." className="input-light pl-9" />
            </div>
            <select id="staff-status-filter" name="status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select-compact">
              <option value="ALL">All Status</option>
              {tab === 'staff' ? (
                <>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </>
              ) : (
                <>
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </>
              )}
            </select>
            {tab === 'payroll' && (
              <select id="staff-month-filter" name="month-filter" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className="select-compact">
                <option value="ALL">All Months</option>
                {months.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            )}
            <select id="staff-sort-by" name="sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="select-compact">
              <option value="default">Sort: Default</option>
              <option value="amount_desc">Salary: High–Low</option>
              <option value="amount_asc">Salary: Low–High</option>
            </select>
            {hasFilters && (
              <button onClick={resetFilters} className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1 transition">
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onNavigate && canViewAttendance && (
              <button onClick={() => onNavigate('attendance')} className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold flex items-center gap-1.5">
                <CalendarCheck2 className="w-3.5 h-3.5" /> Attendance &amp; Shifts
              </button>
            )}
            <button onClick={handleExport} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>
            <button onClick={handleExportPdf} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5"><FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF</button>
            {(staffAccess.canCreate || staffAccess.canManage) && (
              <button onClick={openCreateSal} className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> Run Payroll</button>
            )}
            {staffAccess.canCreate && (
              <button onClick={openCreateEmp} className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Add Employee</button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {tab === 'staff' ? (
            <table className="w-full text-left text-xs min-w-[660px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr><th className="py-2.5 px-4 font-bold">Employee</th><th className="py-2.5 px-3 font-bold">Contact</th><th className="py-2.5 px-3 font-bold">Designation</th><th className="py-2.5 px-3 font-bold text-right">Monthly Salary</th><th className="py-2.5 px-3 font-bold">Status</th><th className="py-2.5 px-4 font-bold text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td colSpan={6} className="py-8 text-center text-slate-500">Loading...</td></tr> : empPage.paginatedItems.length > 0 ? empPage.paginatedItems.map((e) => (
                  <tr key={e._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4">
                      <span className="font-bold text-slate-900 block">{e.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {e.employeeCode || 'STAFF'} • {e.department || 'Operations'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3"><span className="font-medium text-slate-700 block">{e.phone}</span><span className="text-[10px] text-slate-400">{e.email || '—'}</span></td>
                    <td className="py-2.5 px-3">
                      <span className="text-slate-700 font-medium block">{e.designation}</span>
                      <span className="text-[10px] text-indigo-600 font-semibold">
                        {e.shiftName || 'General Shift'} • {e.workMode || 'On-Site'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-amber-600">{formatINR(e.salary)}</td>
                    <td className="py-2.5 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${e.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{e.status}</span></td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        {staffAccess.canEdit && (
                          <button onClick={() => openEditEmp(e)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        )}
                        {staffAccess.canDelete && (
                          <button onClick={() => handleDeleteEmp(e)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-500">No matching employees found.</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr><th className="py-2.5 px-4 font-bold">Employee</th><th className="py-2.5 px-3 font-bold">Month</th><th className="py-2.5 px-3 font-bold text-right">Basic</th><th className="py-2.5 px-3 font-bold">Allow / Ded</th><th className="py-2.5 px-3 font-bold text-right">Net Payable</th><th className="py-2.5 px-3 font-bold">Status</th><th className="py-2.5 px-4 font-bold text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salPage.paginatedItems.length > 0 ? salPage.paginatedItems.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4">
                      <span className="font-bold text-slate-900 block">{s.employeeName}</span>
                      {s.attendanceSynced && (
                        <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-indigo-600">
                          Attendance Synced {s.lopDays ? `• ${s.lopDays}d LOP` : ''} {s.overtimeHours ? `• +${s.overtimeHours}h OT` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">{s.month}</td>
                    <td className="py-2.5 px-3 text-right">{formatINR(s.basicSalary)}</td>
                    <td className="py-2.5 px-3 text-[11px]"><span className="text-emerald-600 font-semibold">+{formatINR(s.allowances)}</span> / <span className="text-rose-600 font-semibold">-{formatINR(s.deductions)}</span></td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700">{formatINR(s.netPayable)}</td>
                    <td className="py-2.5 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{s.status}</span></td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        {(staffAccess.canEdit || staffAccess.canManage) && (
                          <button onClick={() => handleToggleSalaryPaid(s)} title="Toggle Paid" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><CheckCircle2 className="w-3.5 h-3.5" /></button>
                        )}
                        <button onClick={() => setPayslip(s)} title="View Payslip" className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"><Eye className="w-3.5 h-3.5" /></button>
                        <button onClick={() => { exportPayslipPdf(s, settings); notify(`Downloaded payslip for ${s.employeeName}`, 'success'); }} title="Download Payslip PDF" className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"><FileDown className="w-3.5 h-3.5" /></button>
                        {(staffAccess.canEdit || staffAccess.canManage) && (
                          <button onClick={() => openEditSal(s)} className="p-1.5 text-sky-600 hover:bg-sky-50 rounded-lg"><Edit2 className="w-3.5 h-3.5" /></button>
                        )}
                        {staffAccess.canDelete && (
                          <button onClick={() => handleDeleteSal(s)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching payroll records found.</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
        <TablePagination
          page={activePage.page}
          totalPages={activePage.totalPages}
          pageSize={activePage.pageSize}
          totalItems={activePage.totalItems}
          onPageChange={activePage.setPage}
          onPageSizeChange={activePage.setPageSize}
        />
      </div>

      {showEmpModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <h3 className="text-sm font-extrabold">{editingEmp ? 'Edit Employee' : 'Add Employee'}</h3>
              <button onClick={() => setShowEmpModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveEmp} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label htmlFor="staff-emp-code" className="block text-xs font-bold text-slate-600 mb-1">Emp Code</label><input id="staff-emp-code" name="emp-code" type="text" value={empForm.employeeCode} onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value.toUpperCase() })} placeholder="EMP-001" className="input-light font-mono" /></div>
                <div className="sm:col-span-2"><label htmlFor="staff-full-name" className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label><input id="staff-full-name" name="full-name" type="text" required value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} placeholder="e.g. Priya Sharma" className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="staff-phone" className="block text-xs font-bold text-slate-600 mb-1">Phone *</label><input id="staff-phone" name="phone" type="text" required value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} placeholder="e.g. 9822334455" className="input-light" /></div>
                <div><label htmlFor="staff-email" className="block text-xs font-bold text-slate-600 mb-1">Email</label><input id="staff-email" name="email" type="email" autoComplete="email" value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} placeholder="e.g. priya@bizerppro.in" className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="staff-department" className="block text-xs font-bold text-slate-600 mb-1">Department</label><input id="staff-department" name="department" type="text" value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} placeholder="Accounts, Sales, Warehouse..." className="input-light" /></div>
                <div><label htmlFor="staff-designation" className="block text-xs font-bold text-slate-600 mb-1">Designation *</label><input id="staff-designation" name="designation" type="text" required value={empForm.designation} onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })} placeholder="e.g. Senior Accounts Manager" className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="staff-assigned-shift" className="block text-xs font-bold text-slate-600 mb-1">Assigned Shift</label>
                  <select id="staff-assigned-shift" name="assigned-shift" value={empForm.shiftId} onChange={(e) => setEmpForm({ ...empForm, shiftId: e.target.value })} className="input-light">
                    <option value="">Default Shift</option>
                    {shifts.map((sh) => <option key={sh._id} value={sh._id}>{sh.name} ({sh.startTime}–{sh.endTime})</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="staff-work-mode" className="block text-xs font-bold text-slate-600 mb-1">Work Mode</label>
                  <select id="staff-work-mode" name="work-mode" value={empForm.workMode} onChange={(e) => setEmpForm({ ...empForm, workMode: e.target.value as any })} className="input-light">
                    <option value="On-Site">On-Site</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote</option>
                    <option value="Field">Field</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="staff-salary" className="block text-xs font-bold text-slate-600 mb-1">Salary (₹) *</label><input id="staff-salary" name="salary" type="number" min={0} required value={empForm.salary} onChange={(e) => setEmpForm({ ...empForm, salary: Number(e.target.value) })} placeholder="e.g. 25000" className="input-light" /></div>
                <div><label htmlFor="staff-status" className="block text-xs font-bold text-slate-600 mb-1">Status</label><select id="staff-status" name="status" value={empForm.status} onChange={(e) => setEmpForm({ ...empForm, status: e.target.value as any })} className="input-light"><option value="Active">Active</option><option value="Inactive">Inactive</option></select></div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEmpModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold">{editingEmp ? 'Update' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSalModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <h3 className="text-sm font-extrabold">{editingSal ? 'Edit Salary Slip' : 'Run Employee Payroll'}</h3>
              <button onClick={() => setShowSalModal(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveSal} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div><label htmlFor="staff-employee" className="block text-xs font-bold text-slate-600 mb-1">Employee *</label><select id="staff-employee" name="employee" required disabled={Boolean(editingSal)} value={salForm.employeeId} onChange={(e) => { const emp = employees.find((x) => x._id === e.target.value); setSalForm({ ...salForm, employeeId: e.target.value, basicSalary: emp ? emp.salary : salForm.basicSalary }); }} className="input-light"><option value="">-- Select --</option>{employees.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}</select></div>
                <div><label htmlFor="staff-month" className="block text-xs font-bold text-slate-600 mb-1">Month *</label><input id="staff-month" name="month" type="month" required value={salForm.month} onChange={(e) => setSalForm({ ...salForm, month: e.target.value })} className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label htmlFor="staff-basic" className="block text-xs font-bold text-slate-600 mb-1">Basic (₹)</label><input id="staff-basic" name="basic" type="number" min={0} required value={salForm.basicSalary} onChange={(e) => setSalForm({ ...salForm, basicSalary: Number(e.target.value) })} placeholder="e.g. 25000" className="input-light" /></div>
                <div><label htmlFor="staff-allowances" className="block text-xs font-bold text-slate-600 mb-1">Allowances</label><input id="staff-allowances" name="allowances" type="number" min={0} value={salForm.allowances} onChange={(e) => setSalForm({ ...salForm, allowances: Number(e.target.value) })} placeholder="e.g. 2000" className="input-light" /></div>
                <div><label htmlFor="staff-deductions" className="block text-xs font-bold text-slate-600 mb-1">Deductions</label><input id="staff-deductions" name="deductions" type="number" min={0} value={salForm.deductions} onChange={(e) => setSalForm({ ...salForm, deductions: Number(e.target.value) })} placeholder="e.g. 500" className="input-light" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-center">
                <div><label htmlFor="staff-status-2" className="block text-xs font-bold text-slate-600 mb-1">Status</label><select id="staff-status-2" name="status" value={salForm.status} onChange={(e) => setSalForm({ ...salForm, status: e.target.value as any })} className="input-light"><option value="Pending">Pending</option><option value="Paid">Paid</option></select></div>
                <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200 text-right"><p className="text-[10px] font-bold text-emerald-700 uppercase">Net Payable</p><p className="text-base font-black text-emerald-700">{formatINR(netPreview)}</p></div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowSalModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold">{editingSal ? 'Update' : 'Generate Slip'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {payslip && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-3">
            <div className="text-center border-b border-slate-200 pb-3"><h3 className="text-base font-black text-indigo-600">SALARY PAYSLIP</h3><p className="text-xs font-bold text-slate-500">Period: {payslip.month}</p></div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Employee:</span><span className="font-bold">{payslip.employeeName}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Basic:</span><span>{formatINR(payslip.basicSalary)}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Allowances:</span><span className="text-emerald-600">+{formatINR(payslip.allowances)}</span></div>
              <div className="flex justify-between py-1 border-b border-slate-100"><span className="text-slate-500">Deductions:</span><span className="text-rose-600">-{formatINR(payslip.deductions)}</span></div>
              {(payslip.attendanceSynced || payslip.workingDays) && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1 text-[11px]">
                  <p className="font-bold text-indigo-700">Attendance Breakdown</p>
                  <div className="flex justify-between"><span className="text-slate-500">Working / Present:</span><span className="font-semibold">{payslip.workingDays ?? '-'}d / {payslip.presentDays ?? 0}d</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">LOP Days / Deduction:</span><span className="font-semibold text-rose-600">{payslip.lopDays ?? 0}d (-{formatINR(payslip.lopDeduction || 0)})</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Approved Overtime:</span><span className="font-semibold text-emerald-600">{payslip.overtimeHours ?? 0}h (+{formatINR(payslip.overtimePay || 0)})</span></div>
                </div>
              )}
              <div className="flex justify-between py-2.5 px-3 bg-indigo-50 rounded-xl font-black text-sm text-indigo-700"><span>Net Payable:</span><span>{formatINR(payslip.netPayable)}</span></div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => {
                  exportPayslipPdf(payslip, settings);
                  notify(`Downloaded payslip for ${payslip.employeeName}`, 'success');
                }}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
              >
                <FileDown className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button onClick={() => setPayslip(null)} className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
