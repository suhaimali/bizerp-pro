import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import { PermissionAction, RoleDefinition, Settings, User } from '../types';
import {
  Check,
  Download,
  Edit2,
  Eye,
  FileDown,
  LayoutGrid,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  Sliders,
  Trash2,
  Users as UsersIcon,
  X
} from 'lucide-react';
import { useUI } from './ToastContext';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf } from '../utils/exportPdf';
import TablePagination, { usePagination } from './TablePagination';
import PageLoader from './PageLoader';
import {
  DEFAULT_ROLES,
  PERMISSION_MODULES,
  PermissionModuleMeta,
  dispatchAuthRefresh,
  expandAllModulePermissions,
  getDefaultPermissionsForRole,
  getModuleAccess,
  getModulePermissionSummary,
  getRoleBadgeClass,
  getStoredUser,
  normalizePermissionList
} from '../utils/rbac';
import { RoleComparisonMatrix, RolesMatrixPanel } from './RolesMatrixPanel';

export default function TeamUsers() {
  const { notify, confirmAction } = useUI();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Array<RoleDefinition & { userCount?: number }>>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'members' | 'roles' | 'matrix'>('members');

  const currentUser = getStoredUser();
  const access = getModuleAccess(currentUser, 'team-users');
  const isBusinessOwner = currentUser?.role === 'Business Owner';

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [sortBy, setSortBy] = useState<'name' | 'role' | 'newest'>('newest');

  // Member Add/Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Accountant',
    isActive: true,
    useCustomPermissions: false,
    permissions: getDefaultPermissionsForRole('Accountant')
  });

  // Member Effective Permissions Drawer / Modal
  const [inspectUser, setInspectUser] = useState<User | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [uList, rList, s] = await Promise.all([
        api.getUsers(),
        api.getRoles().catch(() => DEFAULT_ROLES.map((r) => ({ ...r, userCount: 0 }))),
        api.getSettings().catch(() => null)
      ]);
      setUsers(uList);
      setRoles(rList);
      if (s) setSettings(s);
    } catch (err: any) {
      notify(err.message || 'Failed to load team members & roles', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const syncLiveSessionIfNeeded = async () => {
    try {
      const me = await api.getMe();
      const { roleDetails: _rd, ...safeMe } = me;
      localStorage.setItem('bizerp_user', JSON.stringify(safeMe));
      dispatchAuthRefresh(safeMe);
    } catch {
      // ignore if offline or unauthenticated
    }
  };

  const rolesCatalog = roles.length > 0 ? roles : DEFAULT_ROLES;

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

  const getRolePermissions = (roleName: string): string[] => {
    const found = rolesCatalog.find((r) => r.name === roleName);
    if (!found) return getDefaultPermissionsForRole(roleName);
    return found.permissions.includes('ALL') ? expandAllModulePermissions() : [...found.permissions];
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: '',
      email: '',
      password: '',
      role: 'Sales Staff',
      isActive: true,
      useCustomPermissions: false,
      permissions: getRolePermissions('Sales Staff')
    });
    setShowModal(true);
  };

  const openEdit = (u: User) => {
    setEditingId(u._id || u.id);
    const roleName = u.role || 'Accountant';
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: roleName,
      isActive: u.isActive !== false,
      useCustomPermissions: Boolean(u.useCustomPermissions),
      permissions: u.useCustomPermissions
        ? normalizePermissionList(u.permissions)
        : getRolePermissions(roleName)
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
      if (access.canManage && form.role !== 'Business Owner') {
        payload.useCustomPermissions = form.useCustomPermissions;
        payload.permissions = form.useCustomPermissions
          ? normalizePermissionList(form.permissions)
          : getRolePermissions(form.role);
      }
      if (form.password.trim()) payload.password = form.password.trim();

      if (editingId) {
        await api.updateUser(editingId, payload);
        notify('Team member & access updated', 'success');
      } else {
        if (!payload.password) {
          notify('Password is required for new team member', 'error');
          return;
        }
        await api.createUser(payload);
        notify('Team member created with assigned role', 'success');
      }
      setShowModal(false);
      await Promise.all([loadData(), syncLiveSessionIfNeeded()]);
    } catch (err: any) {
      notify(err.message || 'Failed to save user', 'error');
    }
  };

  const handleToggleActive = async (u: User) => {
    if (!access.canEdit) return notify('Requires edit permission for Team & Users', 'error');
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
      notify('Team member removed', 'info');
      await loadData();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  // Role CRUD handlers
  const handleCreateRole = async (payload: Partial<RoleDefinition>) => {
    try {
      const created = await api.createRole(payload);
      notify(`Role "${created.name}" created`, 'success');
      await loadData();
      return created;
    } catch (err: any) {
      notify(err.message || 'Failed to create role', 'error');
      throw err;
    }
  };

  const handleUpdateRole = async (id: string, payload: Partial<RoleDefinition>) => {
    try {
      const updated = await api.updateRole(id, payload);
      notify(`Updated permissions for "${updated.name}"`, 'success');
      await Promise.all([loadData(), syncLiveSessionIfNeeded()]);
      return updated;
    } catch (err: any) {
      notify(err.message || 'Failed to update role', 'error');
      throw err;
    }
  };

  const handleDeleteRole = async (id: string, name: string) => {
    const ok = await confirmAction({
      title: `Delete Role "${name}"?`,
      message: 'Custom role will be permanently removed. Roles still assigned to users cannot be deleted.',
      confirmLabel: 'Delete Role',
      danger: true
    });
    if (!ok) return;
    try {
      await api.deleteRole(id);
      notify(`Role "${name}" deleted`, 'info');
      await loadData();
    } catch (err: any) {
      notify(err.message || 'Failed to delete role', 'error');
    }
  };

  const handleResetRoles = async () => {
    const ok = await confirmAction({
      title: 'Restore Default System Role Permissions?',
      message: 'All built-in roles (Manager, Accountant, Sales Staff, etc.) will revert to default ERP permissions.',
      confirmLabel: 'Restore Defaults'
    });
    if (!ok) return;
    try {
      await api.resetRoles();
      notify('Default system role permissions restored', 'success');
      await Promise.all([loadData(), syncLiveSessionIfNeeded()]);
    } catch (err: any) {
      notify(err.message || 'Failed to reset roles', 'error');
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      'team-users',
      ['Name', 'Email', 'Role', 'Access Mode', 'Permissions Count', 'Status'],
      filtered.map((u) => [
        u.name,
        u.email,
        u.role,
        u.useCustomPermissions ? 'Custom Override' : 'Role Inherited',
        u.permissions?.includes('ALL') ? 'ALL' : String(u.permissions?.length || 0),
        u.isActive !== false ? 'Active' : 'Inactive'
      ])
    );
    notify('Team & access directory exported to CSV', 'success');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'team-users',
      title: 'TEAM MEMBERS & ROLE ACCESS DIRECTORY',
      subtitle: `${filtered.length} portal accounts across ${roles.length} roles`,
      settings,
      summary: [
        { label: 'Total Members', value: String(users.length) },
        { label: 'Active Accounts', value: String(users.filter((u) => u.isActive !== false).length) },
        { label: 'Configured Roles', value: String(roles.length) }
      ],
      columns: ['Name', 'Email', 'Role', 'Access Mode', 'Status'],
      rows: filtered.map((u) => [
        u.name,
        u.email,
        u.role,
        u.useCustomPermissions ? 'Custom Override' : 'Role Default',
        u.isActive !== false ? 'Active' : 'Inactive'
      ])
    });
    notify('Team directory exported to A4 Portrait PDF', 'success');
  };

  const toggleUserCustomPerm = (mod: PermissionModuleMeta, act: PermissionAction) => {
    const key = `${mod.id}:${act}`;
    setForm((prev) => {
      const next = new Set(prev.permissions.filter((p) => p !== 'ALL'));
      if (next.has(key)) {
        next.delete(key);
        if (act === 'view') {
          mod.actions.forEach((a) => next.delete(`${mod.id}:${a}`));
        }
      } else {
        next.add(key);
        if (act !== 'view' && mod.actions.includes('view')) {
          next.add(`${mod.id}:view`);
        }
      }
      return { ...prev, permissions: Array.from(next) };
    });
  };

  if (loading) {
    return <PageLoader label="team, roles & permissions" variant="table" />;
  }

  const activeCount = users.filter((u) => u.isActive !== false).length;
  const customOverrideCount = users.filter((u) => u.useCustomPermissions).length;
  const assignableRoles = rolesCatalog.filter((r) => isBusinessOwner || r.name !== 'Business Owner');

  return (
    <div className="p-3 sm:p-4 lg:p-5 space-y-3.5 w-full">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Total Team Members</p>
          <p className="text-lg sm:text-xl font-black text-slate-900 mt-0.5 tabular-nums">{users.length}</p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Active Portal Accounts</p>
          <p className="text-lg sm:text-xl font-black text-emerald-700 mt-0.5 tabular-nums">
            {activeCount} <span className="text-xs font-semibold text-slate-400">/ {users.length}</span>
          </p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Configured Roles</p>
          <p className="text-lg sm:text-xl font-black text-indigo-700 mt-0.5 tabular-nums">
            {roles.length}{' '}
            <span className="text-xs font-semibold text-slate-400">
              ({roles.filter((r) => !r.isSystem).length} custom)
            </span>
          </p>
        </div>
        <div className="erp-card px-4 py-3">
          <p className="text-[11px] font-bold text-slate-500">Custom User Overrides</p>
          <p className="text-lg sm:text-xl font-black text-violet-700 mt-0.5 tabular-nums">{customOverrideCount}</p>
        </div>
      </div>

      {/* Unified Module Navigation Tabs */}
      <div className="erp-card p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setTab('members')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition shrink-0 ${
            tab === 'members' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <UsersIcon className="w-3.5 h-3.5" /> Team Members ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition shrink-0 ${
            tab === 'roles' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Roles &amp; Permissions ({roles.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('matrix')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition shrink-0 ${
            tab === 'matrix' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" /> Access Comparison Matrix
        </button>
      </div>

      {tab === 'members' && (
        <div className="erp-card overflow-hidden">
          <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="team-users-search"
                name="search"
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search member name, email, role..."
                className="input-light pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                id="team-users-role-filter"
                name="role-filter"
                value={roleFilter}
                onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                className="select-compact"
              >
                <option value="All">All Roles</option>
                {Array.from(new Set([...rolesCatalog.map((r) => r.name), ...users.map((u) => u.role)])).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>

              <select
                id="team-users-status-filter"
                name="status-filter"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value as any); setPage(1); }}
                className="select-compact"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              <select
                id="team-users-sort-by"
                name="sort-by"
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
                <FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF
              </button>
              {access.canCreate && (
                <button
                  onClick={openCreate}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Member
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Team Member</th>
                  <th className="py-2.5 px-4 font-semibold">Email Address</th>
                  <th className="py-2.5 px-4 font-semibold">Role</th>
                  <th className="py-2.5 px-4 font-semibold">Access Scope</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedItems.length > 0 ? (
                  paginatedItems.map((u) => {
                    const active = u.isActive !== false;
                    const badgeClass = getRoleBadgeClass(u.role, rolesCatalog);
                    const permCount = u.permissions?.includes('ALL') ? 'Full ERP' : `${u.permissions?.length || 0} rules`;
                    const isSelf = (currentUser?.id || currentUser?._id) === (u._id || u.id);
                    const canModifyRow = access.canEdit && (isBusinessOwner || u.role !== 'Business Owner');
                    const canDeleteRow = access.canDelete && !isSelf && (isBusinessOwner || u.role !== 'Business Owner');

                    return (
                      <tr key={u._id || u.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                              {u.name.charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <span className="font-bold text-slate-900">{u.name}</span>
                              {isSelf && (
                                <span className="ml-1.5 px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700 text-[9.5px] font-bold">
                                  You
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">{u.email}</td>
                        <td className="py-2.5 px-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border font-bold text-[11px] ${badgeClass}`}>
                            <Shield className="w-3 h-3" />
                            {u.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
                              u.useCustomPermissions
                                ? 'bg-violet-50 text-violet-700 border border-violet-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {u.useCustomPermissions ? <Sliders className="w-3 h-3" /> : null}
                            {u.useCustomPermissions ? `Custom (${permCount})` : `Role Default (${permCount})`}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            disabled={!canModifyRow || isSelf}
                            onClick={() => handleToggleActive(u)}
                            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold transition ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                            } disabled:opacity-70`}
                            title={isSelf ? 'Cannot deactivate own session' : 'Click to toggle Active / Inactive'}
                          >
                            {active ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setInspectUser(u)}
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                              title="Inspect effective permissions"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {canModifyRow && (
                              <button
                                onClick={() => openEdit(u)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                                title="Edit member & role"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDeleteRow && (
                              <button
                                onClick={() => handleDelete(u)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                title="Delete member"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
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
      )}

      {tab === 'roles' && (
        <RolesMatrixPanel
          roles={rolesCatalog}
          canManage={access.canManage}
          isBusinessOwner={isBusinessOwner}
          onCreateRole={handleCreateRole}
          onUpdateRole={handleUpdateRole}
          onDeleteRole={handleDeleteRole}
          onResetRoles={handleResetRoles}
          notify={notify}
        />
      )}

      {tab === 'matrix' && (
        <RoleComparisonMatrix roles={rolesCatalog} settings={settings} notify={notify} />
      )}

      {/* Add / Edit Member Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingId ? 'Edit Team Member & Access' : 'Add Team Member'}
              </h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="team-users-full-name" className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
                  <input
                    id="team-users-full-name"
                    name="full-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-light"
                    placeholder="e.g. Priya Sharma"
                  />
                </div>
                <div>
                  <label htmlFor="team-users-email-address" className="block text-xs font-bold text-slate-600 mb-1">Email Address *</label>
                  <input
                    id="team-users-email-address"
                    name="email-address"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-light"
                    placeholder="member@company.in"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="team-users-password" className="block text-xs font-bold text-slate-600 mb-1">
                    {editingId ? 'New Password (optional)' : 'Password *'}
                  </label>
                  <input
                    id="team-users-password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required={!editingId}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="input-light"
                    placeholder="••••••••"
                  />
                </div>
                <div>
                  <label htmlFor="team-users-role" className="block text-xs font-bold text-slate-600 mb-1">Role</label>
                  <select
                    id="team-users-role"
                    name="role"
                    value={form.role}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        role: nextRole,
                        useCustomPermissions: nextRole === 'Business Owner' ? false : prev.useCustomPermissions,
                        permissions: nextRole === 'Business Owner' || !prev.useCustomPermissions
                          ? getRolePermissions(nextRole)
                          : prev.permissions
                      }));
                    }}
                    className="input-light"
                  >
                    {assignableRoles.map((r) => (
                      <option key={r.name} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="team-users-status" className="block text-xs font-bold text-slate-600 mb-1">Status</label>
                  <select
                    id="team-users-status"
                    name="status"
                    value={form.isActive ? 'Active' : 'Inactive'}
                    onChange={(e) => setForm({ ...form, isActive: e.target.value === 'Active' })}
                    className="input-light"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Access Scope Selector */}
              {access.canManage && form.role !== 'Business Owner' && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-800">Access Mode</p>
                      <p className="text-[11px] text-slate-500">
                        Use inherited Role permissions or customize per-module rules for this user
                      </p>
                    </div>
                    <div className="flex gap-1 bg-white p-1 rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            useCustomPermissions: false,
                            permissions: getRolePermissions(prev.role)
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                          !form.useCustomPermissions ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Role Default
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            useCustomPermissions: true,
                            permissions:
                              prev.permissions.length > 0 ? prev.permissions : getRolePermissions(prev.role)
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                          form.useCustomPermissions ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Custom Override
                      </button>
                    </div>
                  </div>

                  {form.useCustomPermissions ? (
                    <div className="max-h-60 overflow-y-auto bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                      {PERMISSION_MODULES.map((mod) => (
                        <div key={mod.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11.5px] font-bold text-slate-800 min-w-[140px]">{mod.label}</span>
                          <div className="flex flex-wrap gap-1">
                            {mod.actions.map((act) => {
                              const active = form.permissions.includes(`${mod.id}:${act}`);
                              return (
                                <button
                                  key={act}
                                  type="button"
                                  onClick={() => toggleUserCustomPerm(mod, act)}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold border capitalize transition ${
                                    active
                                      ? 'bg-indigo-600 text-white border-indigo-600'
                                      : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-indigo-300'
                                  }`}
                                >
                                  {act}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] font-semibold text-indigo-700 bg-indigo-50/70 border border-indigo-200/70 rounded-lg px-3 py-2">
                      Inheriting {getRolePermissions(form.role).length} live permissions from <strong>{form.role}</strong> role.
                    </p>
                  )}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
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

      {/* Inspect Effective User Permissions Modal */}
      {inspectUser && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  Effective Access — {inspectUser.name}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Role: <strong>{inspectUser.role}</strong> • Mode:{' '}
                  <strong>{inspectUser.useCustomPermissions ? 'Custom Override' : 'Role Inherited'}</strong>
                </p>
              </div>
              <button onClick={() => setInspectUser(null)} className="p-1 text-slate-400 hover:text-slate-700 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-slate-100">
              {PERMISSION_MODULES.map((m) => {
                const summary = getModulePermissionSummary(inspectUser.permissions || [], m);
                const granted = m.actions.filter(
                  (a) => inspectUser.permissions?.includes('ALL') || inspectUser.permissions?.includes(`${m.id}:${a}`)
                );
                return (
                  <div key={m.id} className="py-2 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{m.label}</p>
                      <p className="text-[10.5px] text-slate-500">{m.group}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {granted.length > 0 ? (
                        granted.map((act) => (
                          <span
                            key={act}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold capitalize"
                          >
                            <Check className="w-2.5 h-2.5" /> {act}
                          </span>
                        ))
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-400 text-[10px] font-semibold">
                          {summary === 'None' ? 'No Access' : summary}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
