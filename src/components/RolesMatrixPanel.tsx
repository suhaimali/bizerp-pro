import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { PermissionAction, RoleDefinition, Settings } from '../types';
import {
  PERMISSION_MODULES,
  PermissionModuleMeta,
  ROLE_BADGE_STYLES,
  expandAllModulePermissions,
  getModulePermissionSummary,
  normalizePermissionList
} from '../utils/rbac';
import { exportToCsv } from '../utils/exportCsv';
import { exportTablePdf } from '../utils/exportPdf';

interface RolesMatrixPanelProps {
  roles: Array<RoleDefinition & { userCount?: number }>;
  canManage: boolean;
  isBusinessOwner: boolean;
  onCreateRole: (payload: Partial<RoleDefinition>) => Promise<RoleDefinition>;
  onUpdateRole: (id: string, payload: Partial<RoleDefinition>) => Promise<RoleDefinition>;
  onDeleteRole: (id: string, name: string) => Promise<void>;
  onResetRoles: () => Promise<void>;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const COLORS: RoleDefinition['color'][] = [
  'indigo', 'violet', 'blue', 'emerald', 'amber', 'teal', 'sky', 'rose', 'slate'
];

const GROUPS: Array<'All' | PermissionModuleMeta['group']> = [
  'All',
  'Core & Analytics',
  'Sales & Inventory',
  'Procurement & Fleet',
  'Finance & Taxation',
  'HR & Staff',
  'Admin & Security'
];

export function RolesMatrixPanel({
  roles,
  canManage,
  onCreateRole,
  onUpdateRole,
  onDeleteRole,
  onResetRoles,
  notify
}: RolesMatrixPanelProps) {
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [roleSearch, setRoleSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'All' | PermissionModuleMeta['group']>('All');
  const [draftName, setDraftName] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftColor, setDraftColor] = useState<RoleDefinition['color']>('indigo');
  const [draftLevel, setDraftLevel] = useState(45);
  const [draftPerms, setDraftPerms] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Create Role Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState<{
    name: string;
    description: string;
    color: RoleDefinition['color'];
    level: number;
    cloneFrom: string;
  }>({
    name: '',
    description: '',
    color: 'blue',
    level: 45,
    cloneFrom: 'Sales Staff'
  });

  useEffect(() => {
    if (roles.length === 0) return;
    const stillExists = roles.some((r) => (r._id || r.id) === selectedRoleId);
    if (!stillExists) {
      const preferred = roles.find((r) => r.name === 'Manager') || roles[0];
      setSelectedRoleId(preferred._id || preferred.id || '');
    }
  }, [roles, selectedRoleId]);

  const selectedRole = useMemo(
    () => roles.find((r) => (r._id || r.id) === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  useEffect(() => {
    if (!selectedRole) return;
    setDraftName(selectedRole.name);
    setDraftDesc(selectedRole.description || '');
    setDraftColor(selectedRole.color || 'indigo');
    setDraftLevel(Number(selectedRole.level ?? 45));
    setDraftPerms(
      selectedRole.permissions.includes('ALL')
        ? expandAllModulePermissions()
        : normalizePermissionList(selectedRole.permissions)
    );
  }, [selectedRole]);

  const isLockedOwner = selectedRole?.name === 'Business Owner';

  const visibleRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return q
      ? roles.filter((r) => `${r.name} ${r.description}`.toLowerCase().includes(q))
      : roles;
  }, [roles, roleSearch]);

  const visibleModules = useMemo(
    () => (groupFilter === 'All' ? PERMISSION_MODULES : PERMISSION_MODULES.filter((m) => m.group === groupFilter)),
    [groupFilter]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedRole || isLockedOwner) return false;
    const origPerms = selectedRole.permissions.includes('ALL')
      ? expandAllModulePermissions()
      : normalizePermissionList(selectedRole.permissions);
    const a = [...origPerms].sort().join('|');
    const b = [...normalizePermissionList(draftPerms)].sort().join('|');
    return (
      a !== b ||
      draftName.trim() !== selectedRole.name ||
      draftDesc.trim() !== (selectedRole.description || '') ||
      draftColor !== (selectedRole.color || 'indigo') ||
      Number(draftLevel) !== Number(selectedRole.level ?? 45)
    );
  }, [selectedRole, isLockedOwner, draftPerms, draftName, draftDesc, draftColor, draftLevel]);

  const hasDraftPerm = (modId: string, act: PermissionAction) =>
    isLockedOwner || draftPerms.includes('ALL') || draftPerms.includes(`${modId}:${act}`);

  const togglePerm = (mod: PermissionModuleMeta, act: PermissionAction) => {
    if (isLockedOwner || !canManage) return;
    const key = `${mod.id}:${act}`;
    setDraftPerms((prev) => {
      const next = new Set(prev.filter((x) => x !== 'ALL'));
      if (next.has(key)) {
        next.delete(key);
        if (act === 'view') {
          // Removing View clears write/manage actions for consistency
          mod.actions.forEach((a) => next.delete(`${mod.id}:${a}`));
        }
      } else {
        next.add(key);
        if (act !== 'view' && mod.actions.includes('view')) {
          next.add(`${mod.id}:view`);
        }
      }
      return Array.from(next);
    });
  };

  const setModuleMode = (mod: PermissionModuleMeta, mode: 'full' | 'view' | 'none') => {
    if (isLockedOwner || !canManage) return;
    setDraftPerms((prev) => {
      const next = new Set(prev.filter((x) => x !== 'ALL' && !x.startsWith(`${mod.id}:`)));
      if (mode === 'full') {
        mod.actions.forEach((a) => next.add(`${mod.id}:${a}`));
      } else if (mode === 'view') {
        next.add(`${mod.id}:view`);
      }
      return Array.from(next);
    });
  };

  const applyGlobalPreset = (preset: 'full' | 'view' | 'clear') => {
    if (isLockedOwner || !canManage) return;
    if (preset === 'full') {
      setDraftPerms(expandAllModulePermissions());
    } else if (preset === 'view') {
      setDraftPerms(PERMISSION_MODULES.map((m) => `${m.id}:view`));
    } else {
      setDraftPerms(['dashboard:view']);
    }
  };

  const handleSaveRole = async () => {
    if (!selectedRole || isLockedOwner || !canManage) return;
    const id = selectedRole._id || selectedRole.id;
    if (!id) return;
    setSaving(true);
    try {
      await onUpdateRole(id, {
        name: selectedRole.isSystem ? selectedRole.name : draftName.trim(),
        description: draftDesc.trim(),
        color: draftColor,
        level: Number(draftLevel || 40),
        permissions: normalizePermissionList(draftPerms)
      });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenClone = (r: RoleDefinition) => {
    setCreateForm({
      name: `${r.name} Copy`,
      description: r.description || '',
      color: r.color || 'blue',
      level: Math.min(85, Number(r.level || 45)),
      cloneFrom: r.name
    });
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim()) return;
    const source = roles.find((r) => r.name === createForm.cloneFrom);
    const seedPerms = source
      ? source.permissions.includes('ALL')
        ? expandAllModulePermissions()
        : [...source.permissions]
      : ['dashboard:view'];
    try {
      const created = await onCreateRole({
        name: createForm.name.trim(),
        description: createForm.description.trim(),
        color: createForm.color,
        level: Number(createForm.level || 45),
        permissions: seedPerms
      });
      setSelectedRoleId(created._id || created.id || '');
      setShowCreateModal(false);
      setCreateForm({ name: '', description: '', color: 'blue', level: 45, cloneFrom: 'Sales Staff' });
    } catch {
      // handled cleanly by parent toast
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
      {/* Left: Role Directory */}
      <div className="lg:col-span-4 erp-card overflow-hidden flex flex-col">
        <div className="p-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-indigo-600" /> Roles ({roles.length})
            </h3>
            <p className="text-[11px] text-slate-500">Select a role to configure permissions</p>
          </div>
          {canManage && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onResetRoles}
                title="Restore built-in default role permissions"
                className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg border border-slate-200 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateForm({ name: '', description: '', color: 'blue', level: 45, cloneFrom: 'Sales Staff' });
                  setShowCreateModal(true);
                }}
                className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" /> New Role
              </button>
            </div>
          )}
        </div>

        <div className="p-3 border-b border-slate-100 bg-slate-50/60">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="roles-matrix-panel-role-search"
              name="role-search"
              type="text"
              value={roleSearch}
              onChange={(e) => setRoleSearch(e.target.value)}
              placeholder="Filter roles by name..."
              className="input-light pl-8 py-1.5 text-xs bg-white"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {visibleRoles.map((r) => {
            const id = r._id || r.id || r.name;
            const active = id === selectedRoleId;
            const badgeClass = ROLE_BADGE_STYLES[r.color || 'slate'] || ROLE_BADGE_STYLES.slate;
            const permLabel = r.permissions.includes('ALL') ? 'Full Access' : `${r.permissions.length} rules`;
            return (
              <div
                key={id}
                onClick={() => setSelectedRoleId(id)}
                className={`p-3.5 cursor-pointer transition flex items-start justify-between gap-2 ${
                  active ? 'bg-indigo-50/70 border-l-3 border-l-indigo-600' : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${badgeClass}`}>
                      {r.name}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Lv {r.level ?? 30}</span>
                    {r.isSystem ? (
                      <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-500">
                        System
                      </span>
                    ) : (
                      <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded bg-violet-50 text-violet-700">
                        Custom
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{r.description || 'Custom ERP role'}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-[10.5px] font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3 text-slate-400" /> {r.userCount ?? 0} users
                    </span>
                    <span className="inline-flex items-center gap-1 text-indigo-700">
                      <ShieldCheck className="w-3 h-3" /> {permLabel}
                    </span>
                  </div>
                </div>

                {canManage && (
                  <div className="flex flex-col gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleOpenClone(r)}
                      title="Clone role into a new custom role"
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {!r.isSystem && (
                      <button
                        type="button"
                        onClick={() => onDeleteRole(id, r.name)}
                        title="Delete custom role"
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Selected Role Access Breakdown Footer (balances height & eliminates trailing blank column space) */}
        {selectedRole && (
          <div className="mt-auto p-3.5 bg-slate-50/80 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-extrabold text-slate-700">Selected Role Coverage</span>
              <span className="font-bold text-indigo-700">
                {selectedRole.permissions.includes('ALL') ? '100% Super-Admin' : `${draftPerms.length} Active`}
              </span>
            </div>
            <div className="space-y-1.5">
              {GROUPS.filter((g) => g !== 'All').map((g) => {
                const grpMods = PERMISSION_MODULES.filter((m) => m.group === g);
                const enabledCount = grpMods.filter((m) =>
                  selectedRole.permissions.includes('ALL') || m.actions.some((a) => draftPerms.includes(`${m.id}:${a}`))
                ).length;
                const pct = grpMods.length > 0 ? Math.round((enabledCount / grpMods.length) * 100) : 0;
                return (
                  <div key={g} className="text-[10.5px]">
                    <div className="flex justify-between mb-0.5">
                      <span className="font-semibold text-slate-600">{g}</span>
                      <span className="font-bold text-slate-800">{enabledCount}/{grpMods.length}</span>
                    </div>
                    <div className="h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Right: Granular Module x Action Permission Matrix */}
      <div className="lg:col-span-8 erp-card overflow-hidden">
        {selectedRole ? (
          <>
            {/* Role Metadata & Save Header */}
            <div className="p-4 border-b border-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${
                      ROLE_BADGE_STYLES[draftColor] || ROLE_BADGE_STYLES.slate
                    }`}
                  >
                    {selectedRole.name}
                  </span>
                  {isLockedOwner ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10.5px] font-bold">
                      <Lock className="w-3 h-3" /> Root Super-Admin (Locked Full Access)
                    </span>
                  ) : hasUnsavedChanges ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10.5px] font-bold">
                      Unsaved Changes
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-bold">
                      {draftPerms.length} Permissions Active
                    </span>
                  )}
                </div>

                {canManage && !isLockedOwner && (
                  <button
                    type="button"
                    disabled={saving || !hasUnsavedChanges}
                    onClick={handleSaveRole}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Role Permissions'}
                  </button>
                )}
              </div>

              {/* Editable Role Properties (Name editable for custom roles) */}
              {!isLockedOwner && canManage && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-3">
                    <label htmlFor="roles-matrix-panel-role-name" className="block text-[10.5px] font-bold text-slate-500 mb-1">Role Name</label>
                    <input
                      id="roles-matrix-panel-role-name"
                      name="role-name"
                      type="text"
                      disabled={Boolean(selectedRole.isSystem)}
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="e.g. Store Supervisor"
                      className="input-light py-1.5 text-xs disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label htmlFor="roles-matrix-panel-role-description" className="block text-[10.5px] font-bold text-slate-500 mb-1">Role Description</label>
                    <input
                      id="roles-matrix-panel-role-description"
                      name="role-description"
                      type="text"
                      value={draftDesc}
                      onChange={(e) => setDraftDesc(e.target.value)}
                      placeholder="Describe responsibilities & scope..."
                      className="input-light py-1.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="roles-matrix-panel-badge-color" className="block text-[10.5px] font-bold text-slate-500 mb-1">Badge Color</label>
                    <select
                      id="roles-matrix-panel-badge-color"
                      name="badge-color"
                      value={draftColor}
                      onChange={(e) => setDraftColor(e.target.value as any)}
                      className="input-light py-1.5 text-xs capitalize"
                    >
                      {COLORS.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="roles-matrix-panel-priority-lv" className="block text-[10.5px] font-bold text-slate-500 mb-1">Priority Lv</label>
                    <input
                      id="roles-matrix-panel-priority-lv"
                      name="priority-lv"
                      type="number"
                      min={1}
                      max={95}
                      value={draftLevel}
                      onChange={(e) => setDraftLevel(Number(e.target.value))}
                      placeholder="45"
                      className="input-light py-1.5 text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Group Filter & Bulk Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-1">
                  {GROUPS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGroupFilter(g)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                        groupFilter === g
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {g === 'All' ? 'All Modules (20)' : g}
                    </button>
                  ))}
                </div>

                {canManage && !isLockedOwner && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyGlobalPreset('full')}
                      className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10.5px] font-bold"
                    >
                      Grant All
                    </button>
                    <button
                      type="button"
                      onClick={() => applyGlobalPreset('view')}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-bold"
                    >
                      View Only
                    </button>
                    <button
                      type="button"
                      onClick={() => applyGlobalPreset('clear')}
                      className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10.5px] font-bold"
                    >
                      Minimal
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Granular Matrix Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead className="bg-slate-50 text-[10.5px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">ERP Module</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">View</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Create</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Edit</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Delete</th>
                    <th className="py-2.5 px-2.5 font-bold text-center">Approve / Manage</th>
                    {canManage && !isLockedOwner && <th className="py-2.5 px-3 font-bold text-right">Quick Row</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleModules.map((mod) => {
                    const specialAct = mod.actions.includes('approve')
                      ? 'approve'
                      : mod.actions.includes('manage')
                      ? 'manage'
                      : null;
                    return (
                      <tr key={mod.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-2 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{mod.label}</span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-500">
                              {mod.group}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-500 mt-0.5 truncate max-w-[270px]" title={mod.specialActionLabel ? `${mod.description} (${mod.specialActionLabel})` : mod.description}>
                            {mod.specialActionLabel ? `${mod.description} (${mod.specialActionLabel})` : mod.description}
                          </p>
                        </td>

                        {(['view', 'create', 'edit', 'delete'] as PermissionAction[]).map((act) => {
                          const supported = mod.actions.includes(act);
                          const checked = supported && hasDraftPerm(mod.id, act);
                          return (
                            <td key={act} className="py-2.5 px-2.5 text-center">
                              {supported ? (
                                <button
                                  type="button"
                                  disabled={isLockedOwner || !canManage}
                                  onClick={() => togglePerm(mod, act)}
                                  className={`w-6 h-6 rounded-lg inline-flex items-center justify-center border transition ${
                                    checked
                                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                                      : 'bg-white border-slate-300 text-transparent hover:border-indigo-400'
                                  } disabled:opacity-65`}
                                  title={`${mod.label}: ${act}`}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}

                        <td className="py-2.5 px-2.5 text-center">
                          {specialAct ? (
                            <button
                              type="button"
                              disabled={isLockedOwner || !canManage}
                              onClick={() => togglePerm(mod, specialAct)}
                              className={`w-6 h-6 rounded-lg inline-flex items-center justify-center border transition ${
                                hasDraftPerm(mod.id, specialAct)
                                  ? 'bg-violet-600 border-violet-600 text-white shadow-xs'
                                  : 'bg-white border-slate-300 text-transparent hover:border-violet-400'
                              } disabled:opacity-65`}
                              title={mod.specialActionLabel || specialAct}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>

                        {canManage && !isLockedOwner && (
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => setModuleMode(mod, 'full')}
                                className="px-1.5 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold"
                              >
                                Full
                              </button>
                              <button
                                type="button"
                                onClick={() => setModuleMode(mod, 'view')}
                                className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold"
                              >
                                Read
                              </button>
                              <button
                                type="button"
                                onClick={() => setModuleMode(mod, 'none')}
                                className="px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10px] font-bold"
                              >
                                Off
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="p-10 text-center text-slate-400 text-xs">Select a role to configure permissions.</div>
        )}
      </div>

      {/* Create Custom Role Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" /> Create Custom ERP Role
              </h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="p-5 space-y-3.5">
              <div>
                <label htmlFor="roles-matrix-panel-role-name-2" className="block text-xs font-bold text-slate-600 mb-1">Role Name *</label>
                <input
                  id="roles-matrix-panel-role-name-2"
                  name="role-name"
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  placeholder="e.g. Store Supervisor, Junior Accountant"
                  className="input-light"
                />
              </div>
              <div>
                <label htmlFor="roles-matrix-panel-description" className="block text-xs font-bold text-slate-600 mb-1">Description</label>
                <input
                  id="roles-matrix-panel-description"
                  name="description"
                  type="text"
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder="Briefly explain responsibilities..."
                  className="input-light"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="roles-matrix-panel-clone-permissions-from" className="block text-xs font-bold text-slate-600 mb-1">Clone Permissions From</label>
                  <select
                    id="roles-matrix-panel-clone-permissions-from"
                    name="clone-permissions-from"
                    value={createForm.cloneFrom}
                    onChange={(e) => setCreateForm({ ...createForm, cloneFrom: e.target.value })}
                    className="input-light"
                  >
                    {roles.map((r) => (
                      <option key={r.name} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="roles-matrix-panel-color" className="block text-xs font-bold text-slate-600 mb-1">Color</label>
                  <select
                    id="roles-matrix-panel-color"
                    name="color"
                    value={createForm.color}
                    onChange={(e) => setCreateForm({ ...createForm, color: e.target.value as any })}
                    className="input-light capitalize"
                  >
                    {COLORS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                >
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface RoleComparisonProps {
  roles: Array<RoleDefinition & { userCount?: number }>;
  settings: Settings | null;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function RoleComparisonMatrix({ roles, settings, notify }: RoleComparisonProps) {
  const [search, setSearch] = useState('');

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? PERMISSION_MODULES.filter((m) => `${m.label} ${m.group}`.toLowerCase().includes(q))
      : PERMISSION_MODULES;
  }, [search]);

  const badgeForSummary = (sum: ReturnType<typeof getModulePermissionSummary>) => {
    if (sum === 'Full') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (sum === 'Read & Write') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    if (sum === 'View Only') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-slate-50 text-slate-400 border-slate-200/70';
  };

  const handleExportCsv = () => {
    exportToCsv(
      'rbac-access-matrix',
      ['Module', 'Group', ...roles.map((r) => r.name)],
      filteredModules.map((m) => [
        m.label,
        m.group,
        ...roles.map((r) => getModulePermissionSummary(r.permissions, m))
      ])
    );
    notify('Role comparison matrix exported to CSV', 'success');
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: 'rbac-access-matrix',
      title: 'ROLE-BASED ACCESS CONTROL MATRIX',
      subtitle: `${roles.length} Roles × ${filteredModules.length} ERP Modules`,
      settings,
      columns: ['Module', ...roles.map((r) => r.name)],
      rows: filteredModules.map((m) => [
        m.label,
        ...roles.map((r) => getModulePermissionSummary(r.permissions, m))
      ])
    });
    notify('RBAC matrix exported to A4 Portrait PDF', 'success');
  };

  return (
    <div className="erp-card overflow-hidden">
      <div className="p-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="roles-matrix-panel-search"
            name="search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter ERP modules..."
            className="input-light pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1"
          >
            <FileDown className="w-3.5 h-3.5 text-indigo-600" /> PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[820px]">
          <thead className="bg-slate-50 text-[10.5px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-4 font-bold sticky left-0 bg-slate-50 z-10">Module</th>
              {roles.map((r) => (
                <th key={r.name} className="py-2.5 px-3 font-bold text-center whitespace-nowrap">
                  <div>{r.name}</div>
                  <div className="text-[9.5px] font-semibold text-slate-400 normal-case">{r.userCount ?? 0} users</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredModules.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50/70">
                <td className="py-2.5 px-4 sticky left-0 bg-white z-10 border-r border-slate-100">
                  <p className="font-bold text-slate-900">{m.label}</p>
                  <p className="text-[10px] text-slate-400">{m.group}</p>
                </td>
                {roles.map((r) => {
                  const sum = getModulePermissionSummary(r.permissions, m);
                  return (
                    <td key={`${m.id}-${r.name}`} className="py-2.5 px-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${badgeForSummary(sum)}`}>
                        {sum === 'None' ? 'No Access' : sum}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
