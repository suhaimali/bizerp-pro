import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { User, Settings } from '../types';
import { Plus, Edit2, Trash2, Search, Download, X, RotateCcw, FileDown, Shield } from 'lucide-react';
import { useUI } from './ToastContext';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf } from '../utils/exportPdf';
import TablePagination, { usePagination } from './TablePagination';
import PageLoader from './PageLoader';

const ROLES = ['Business Owner', 'Administrator', 'Manager', 'Accountant', 'Sales Staff', 'Inventory Officer', 'Fleet Coordinator'];

export default function TeamUsers() {
  const { notify, confirmAction } = useUI();
  const [users, setUsers] = useState<User[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [sortBy, setSortBy] = useState<'name' | 'role' | 'newest'>('newest');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Accountant',
    isActive: true
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [uList, s] = await Promise.all([api.getUsers(), api.getSettings().catch(() => null)]);
      setUsers(uList);
      if (s) setSettings(s);
    } catch (err: any) {
      notify(err.message || 'Failed to load team members', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => {
      if (roleFilter !== 'All' && u.role !== roleFilter) return false;
      const active = u.isActive !== false;
      if (statusFilter === 'Active' && !active) return false;
      if (statusFilter === 'Inactive' && active) return false;
      if (q) {
        const hay = `${u.name} ${u.email} ${u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'role') return a.role.localeCompare(b.role);
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [users, search, roleFilter, statusFilter, sortBy]);

  const { page, setPage, pageSize, setPageSize, paginatedItems, totalPages } = usePagination(filtered, 10);

  const hasFilters = search !== '' || roleFilter !== 'All' || statusFilter !== 'All' || sortBy !== 'newest';
  const resetFilters = () => {
    setSearch('');
    setRoleFilter('All');
    setStatusFilter('All');
    setSortBy('newest');
    setPage(1);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ name: '', email: '', password: '', role: 'Accountant', isActive: true });
    setShowModal(true);
  };

  const openEdit = (u: User) => {
    setEditingId(u._id || u.id);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role || 'Accountant',
      isActive: u.isActive !== false
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        isActive: form.isActive
      };
      if (form.password.trim()) payload.password = form.password.trim();

      if (editingId) {
        const updated = await api.updateUser(editingId, payload);
        setUsers((prev) => prev.map((u) => ((u._id || u.id) === editingId ? updated : u)));
        notify('Team member updated', 'success');
      } else {
        if (!payload.password) {
          notify('Password is required for new team member', 'error');
          return;
        }
        const created = await api.createUser(payload);
        setUsers((prev) => [created, ...prev]);
        notify('Team member added', 'success');
      }
      setShowModal(false);
    } catch (err: any) {
      notify(err.message || 'Failed to save user', 'error');
    }
  };

  const handleToggleActive = async (u: User) => {
    const id = u._id || u.id;
    const nextState = u.isActive === false;
    try {
      const updated = await api.updateUser(id, { isActive: nextState });
      setUsers((prev) => prev.map((item) => ((item._id || item.id) === id ? updated : item)));
      notify(`${u.name} marked as ${nextState ? 'Active' : 'Inactive'}`, 'info');
    } catch (err: any) {
      notify(err.message || 'Failed to update status', 'error');
    }
  };

  const handleDelete = async (u: User) => {
    const ok = await confirmAction({
      title: 'Delete Team Member',
      message: `Remove ${u.name} (${u.email}) from portal access?`,
      confirmLabel: 'Remove',
      danger: true
    });
    if (!ok) return;
    try {
      const id = u._id || u.id;
      await api.deleteUser(id);
      setUsers((prev) => prev.filter((item) => (item._id || item.id) !== id));
      notify('Team member removed', 'info');
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      'team-users',
      ['Name', 'Email', 'Role', 'Status'],
      filtered.map((u) => [u.name, u.email, u.role, u.isActive !== false ? 'Active' : 'Inactive'])
    );
    notify('Team members exported to CSV', 'success');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'team-users',
      title: 'TEAM & USERS DIRECTORY',
      subtitle: `${filtered.length} portal accounts`,
      settings,
      summary: [
        { label: 'Total Members', value: String(users.length) },
        { label: 'Active Accounts', value: String(users.filter((u) => u.isActive !== false).length) },
        { label: 'Inactive', value: String(users.filter((u) => u.isActive === false).length) }
      ],
      columns: ['Name', 'Email', 'Role', 'Status'],
      rows: filtered.map((u) => [u.name, u.email, u.role, u.isActive !== false ? 'Active' : 'Inactive'])
    });
    notify('Team directory exported to A4 Portrait PDF', 'success');
  };

  if (loading) {
    return <PageLoader label="team & users" variant="table" />;
  }

  const activeCount = users.filter((u) => u.isActive !== false).length;

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Total Team Members</p>
          <p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5 tabular-nums">{users.length}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Active Portal Accounts</p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5 tabular-nums">{activeCount}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Inactive / Suspended</p>
          <p className="text-lg sm:text-xl font-black text-slate-600 mt-0.5 tabular-nums">{users.length - activeCount}</p>
        </div>
      </div>

      {/* Filter & Actions Card */}
      <div className="erp-card overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search member name, email, role..."
              className="input-light pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
              className="select-compact"
            >
              <option value="All">All Roles</option>
              {Array.from(new Set([...ROLES, ...users.map((u) => u.role)])).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as any); setPage(1); }}
              className="select-compact"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="select-compact"
            >
              <option value="newest">Sort: Newest</option>
              <option value="name">Sort: Name (A–Z)</option>
              <option value="role">Sort: Role</option>
            </select>

            {hasFilters && (
              <button
                onClick={resetFilters}
                className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            )}

            <button
              onClick={handleExportCsv}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={handleExportPdf}
              className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1"
            >
              <FileDown className="w-3.5 h-3.5" /> PDF
            </button>
            <button
              onClick={openCreate}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add Member
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Team Member</th>
                <th className="py-2.5 px-4 font-semibold">Email Address</th>
                <th className="py-2.5 px-4 font-semibold">Role</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedItems.length > 0 ? (
                paginatedItems.map((u) => {
                  const active = u.isActive !== false;
                  return (
                    <tr key={u._id || u.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                            {u.name.charAt(0).toUpperCase()}
                          </span>
                          <span className="font-bold text-slate-900">{u.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{u.email}</td>
                      <td className="py-2.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          <Shield className="w-3 h-3 text-indigo-600" />
                          {u.role}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold transition ${
                            active
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                          }`}
                          title="Click to toggle Active / Inactive"
                        >
                          {active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(u)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            title="Edit member"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(u)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                            title="Delete member"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No team members match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          page={page}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingId ? 'Edit Team Member' : 'Add Team Member'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-light"
                  placeholder="e.g. Priya Sharma"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-light"
                  placeholder="member@company.in"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {editingId ? 'New Password (leave blank to keep current)' : 'Password *'}
                </label>
                <input
                  type="password"
                  required={!editingId}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-light"
                  placeholder="••••••••"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Role</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="input-light"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Status</label>
                  <select
                    value={form.isActive ? 'Active' : 'Inactive'}
                    onChange={(e) => setForm({ ...form, isActive: e.target.value === 'Active' })}
                    className="input-light"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                >
                  {editingId ? 'Save Changes' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
