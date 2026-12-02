import { ModuleId, PermissionAction, RoleDefinition, User } from '../types';

export interface PermissionModuleMeta {
  id: ModuleId;
  label: string;
  group:
    | 'Core & Analytics'
    | 'Sales & Inventory'
    | 'Procurement & Fleet'
    | 'Finance & Taxation'
    | 'HR & Staff'
    | 'Admin & Security';
  description: string;
  actions: PermissionAction[];
  specialActionLabel?: string;
}

export const PERMISSION_MODULES: PermissionModuleMeta[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    group: 'Core & Analytics',
    description: 'Executive KPI cards, revenue trends, and daily attendance overview',
    actions: ['view']
  },
  {
    id: 'sales',
    label: 'Sales & Invoicing',
    group: 'Sales & Inventory',
    description: 'Create GST invoices, record invoice receipts, export PDFs',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'customers',
    label: 'Customers',
    group: 'Sales & Inventory',
    description: 'Customer CRM directory, credit balances, GSTIN records',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'products',
    label: 'Products & Stock',
    group: 'Sales & Inventory',
    description: 'Product catalog, pricing tiers, categories, brands & stock alerts',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'services',
    label: 'Services Catalog',
    group: 'Sales & Inventory',
    description: 'Service offerings, SAC/rate card, GST rates',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'inventory',
    label: 'Stock Movements',
    group: 'Sales & Inventory',
    description: 'Stock in/out adjustments, wastage logs, warehouse transfers',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'purchases',
    label: 'Purchases',
    group: 'Procurement & Fleet',
    description: 'Purchase bills, inward stock updates, supplier payables',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'suppliers',
    label: 'Suppliers',
    group: 'Procurement & Fleet',
    description: 'Vendor directory, purchase terms, payable balances',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'vehicles',
    label: 'Vehicles & Fleet',
    group: 'Procurement & Fleet',
    description: 'Delivery fleet register, driver assignment, RC/insurance/PUC tracking',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'payments',
    label: 'Payments & Receipts',
    group: 'Finance & Taxation',
    description: 'Customer receipts and supplier payouts linked to bank/cash balances',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'accounts',
    label: 'Bank Accounts',
    group: 'Finance & Taxation',
    description: 'Bank, Cash, UPI & Online wallets with live balance adjustments',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'cashbook',
    label: 'Cash Book',
    group: 'Finance & Taxation',
    description: 'Daily cash & bank ledger entries and account transfers',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'expenses',
    label: 'Income & Expenses',
    group: 'Finance & Taxation',
    description: 'Operating expenses, misc income, and status approvals',
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
    specialActionLabel: 'Approve / Settle Status'
  },
  {
    id: 'gst',
    label: 'GST Reports & Tax',
    group: 'Finance & Taxation',
    description: 'GSTR-1/3B tax summaries, HSN breakdown & filing status',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'reports',
    label: 'Financial Reports',
    group: 'Finance & Taxation',
    description: 'P&L Statement, Trial Balance, and Manual General Ledger vouchers',
    actions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'staff',
    label: 'Staff & Payroll',
    group: 'HR & Staff',
    description: 'Employee directory, salary structures, payslips & payroll runs',
    actions: ['view', 'create', 'edit', 'delete', 'manage'],
    specialActionLabel: 'Run & Sync Payroll'
  },
  {
    id: 'attendance',
    label: 'Staff Attendance',
    group: 'HR & Staff',
    description: 'Live clock-in/out, muster roll, leaves, OT & attendance policy',
    actions: ['view', 'create', 'edit', 'delete', 'approve'],
    specialActionLabel: 'Approve Leaves/OT & Manage Shifts/Policy'
  },
  {
    id: 'team-users',
    label: 'Team & Users',
    group: 'Admin & Security',
    description: 'Portal user accounts, activation state, roles & permission matrix',
    actions: ['view', 'create', 'edit', 'delete', 'manage'],
    specialActionLabel: 'Create & Edit Roles / Permissions'
  },
  {
    id: 'audit-logs',
    label: 'Audit Logs',
    group: 'Admin & Security',
    description: 'Security activity trail, user change history & manual log notes',
    actions: ['view', 'create', 'delete']
  },
  {
    id: 'settings',
    label: 'Business Settings',
    group: 'Admin & Security',
    description: 'Company profile, GSTIN, invoice numbering & database reset',
    actions: ['view', 'edit', 'manage'],
    specialActionLabel: 'Reset Settings & Reseed DB'
  }
];

const expand = (id: ModuleId, actions: PermissionAction[]): string[] =>
  actions.map((act) => `${id}:${act}`);

export function expandAllModulePermissions(): string[] {
  return PERMISSION_MODULES.flatMap((m) => expand(m.id, m.actions));
}

export const DEFAULT_ROLES: RoleDefinition[] = [
  {
    _id: 'role_owner',
    id: 'role_owner',
    name: 'Business Owner',
    description: 'Unrestricted super-admin control across all finance, HR, operations, settings, and security roles.',
    color: 'indigo',
    level: 100,
    isSystem: true,
    permissions: ['ALL']
  },
  {
    _id: 'role_admin',
    id: 'role_admin',
    name: 'Administrator',
    description: 'Full day-to-day ERP administration across all modules, team access, and settings.',
    color: 'violet',
    level: 90,
    isSystem: true,
    permissions: expandAllModulePermissions()
  },
  {
    _id: 'role_manager',
    id: 'role_manager',
    name: 'Manager',
    description: 'Operations & HR manager: full Sales, Purchases, Inventory, Fleet, Staff & Attendance approvals.',
    color: 'blue',
    level: 70,
    isSystem: true,
    permissions: [
      'dashboard:view',
      ...expand('sales', ['view', 'create', 'edit', 'delete']),
      ...expand('customers', ['view', 'create', 'edit', 'delete']),
      ...expand('products', ['view', 'create', 'edit', 'delete']),
      ...expand('services', ['view', 'create', 'edit', 'delete']),
      ...expand('inventory', ['view', 'create', 'edit', 'delete']),
      ...expand('purchases', ['view', 'create', 'edit', 'delete']),
      ...expand('suppliers', ['view', 'create', 'edit', 'delete']),
      ...expand('vehicles', ['view', 'create', 'edit', 'delete']),
      ...expand('payments', ['view', 'create', 'edit']),
      'accounts:view',
      ...expand('cashbook', ['view', 'create']),
      ...expand('expenses', ['view', 'create', 'edit', 'approve']),
      'gst:view',
      'reports:view',
      ...expand('staff', ['view', 'create', 'edit']),
      ...expand('attendance', ['view', 'create', 'edit', 'approve'])
    ]
  },
  {
    _id: 'role_accountant',
    id: 'role_accountant',
    name: 'Accountant',
    description: 'Finance & compliance lead: Payments, Bank Accounts, Cash Book, Expenses, GST, Reports & Payroll.',
    color: 'emerald',
    level: 60,
    isSystem: true,
    permissions: [
      'dashboard:view',
      'sales:view',
      ...expand('purchases', ['view', 'create', 'edit']),
      'customers:view',
      'suppliers:view',
      ...expand('payments', ['view', 'create', 'edit', 'delete']),
      ...expand('accounts', ['view', 'create', 'edit', 'delete']),
      ...expand('cashbook', ['view', 'create', 'edit', 'delete']),
      ...expand('expenses', ['view', 'create', 'edit', 'delete', 'approve']),
      ...expand('gst', ['view', 'create', 'edit', 'delete']),
      ...expand('reports', ['view', 'create', 'edit', 'delete']),
      ...expand('staff', ['view', 'manage']),
      ...expand('attendance', ['view', 'create', 'approve']),
      'audit-logs:view'
    ]
  },
  {
    _id: 'role_sales',
    id: 'role_sales',
    name: 'Sales Staff',
    description: 'Front-office billing executive: create/edit invoices, manage customers, record payments & mark own attendance.',
    color: 'amber',
    level: 40,
    isSystem: true,
    permissions: [
      'dashboard:view',
      ...expand('sales', ['view', 'create', 'edit']),
      ...expand('customers', ['view', 'create', 'edit']),
      'products:view',
      'services:view',
      ...expand('payments', ['view', 'create']),
      ...expand('attendance', ['view', 'create'])
    ]
  },
  {
    _id: 'role_inventory',
    id: 'role_inventory',
    name: 'Inventory Officer',
    description: 'Warehouse & procurement controller: Products, Stock Movements, Purchases, Suppliers & Attendance punch.',
    color: 'teal',
    level: 40,
    isSystem: true,
    permissions: [
      'dashboard:view',
      ...expand('products', ['view', 'create', 'edit', 'delete']),
      'services:view',
      ...expand('inventory', ['view', 'create', 'edit', 'delete']),
      ...expand('purchases', ['view', 'create', 'edit']),
      ...expand('suppliers', ['view', 'create', 'edit']),
      'vehicles:view',
      ...expand('attendance', ['view', 'create'])
    ]
  },
  {
    _id: 'role_fleet',
    id: 'role_fleet',
    name: 'Fleet Coordinator',
    description: 'Transport & dispatch lead: full Vehicles & Fleet management, trip expenses, and attendance punch.',
    color: 'sky',
    level: 35,
    isSystem: true,
    permissions: [
      'dashboard:view',
      ...expand('vehicles', ['view', 'create', 'edit', 'delete']),
      'suppliers:view',
      ...expand('expenses', ['view', 'create']),
      ...expand('attendance', ['view', 'create'])
    ]
  },
  {
    _id: 'role_viewer',
    id: 'role_viewer',
    name: 'Viewer',
    description: 'Read-only auditor/observer access for core KPIs, invoices, stock & financial statements.',
    color: 'slate',
    level: 10,
    isSystem: true,
    permissions: [
      'dashboard:view',
      'sales:view',
      'purchases:view',
      'customers:view',
      'suppliers:view',
      'products:view',
      'services:view',
      'reports:view'
    ]
  }
];

export const DEFAULT_ROLE_MAP = new Map<string, RoleDefinition>(
  DEFAULT_ROLES.map((r) => [r.name, r])
);

export function normalizePermissionList(perms: string[] | undefined | null): string[] {
  if (!Array.isArray(perms) || perms.length === 0) return [];
  const cleaned = Array.from(
    new Set(perms.map((p) => String(p || '').trim()).filter(Boolean))
  );
  if (cleaned.includes('ALL')) return ['ALL'];
  return cleaned;
}

export function getDefaultPermissionsForRole(roleName?: string): string[] {
  if (!roleName) return DEFAULT_ROLE_MAP.get('Sales Staff')?.permissions || [];
  const exact = DEFAULT_ROLE_MAP.get(roleName);
  if (exact) return [...exact.permissions];
  const ci = DEFAULT_ROLES.find((r) => r.name.toLowerCase() === roleName.trim().toLowerCase());
  if (ci) return [...ci.permissions];
  return ['dashboard:view'];
}

export function resolveEffectivePermissions(
  user: Pick<User, 'role' | 'permissions' | 'useCustomPermissions'> | null | undefined,
  rolesCatalog: RoleDefinition[] = DEFAULT_ROLES
): string[] {
  if (!user) return [];
  if (user.role === 'Business Owner') return ['ALL'];
  if (user.useCustomPermissions) {
    return normalizePermissionList(user.permissions);
  }
  const foundRole =
    rolesCatalog.find((r) => r.name === user.role) ||
    rolesCatalog.find((r) => r.name.toLowerCase() === String(user.role || '').trim().toLowerCase());
  if (foundRole) {
    return normalizePermissionList(foundRole.permissions);
  }
  // If user has explicit legacy non-blank permissions that are not the buggy ['ALL'] override, honor them
  const normalized = normalizePermissionList(user.permissions);
  if (normalized.length > 0 && !(normalized.length === 1 && normalized[0] === 'ALL')) {
    return normalized;
  }
  return getDefaultPermissionsForRole(user.role);
}

export function hasPermission(
  permissionsOrUser:
    | string[]
    | Pick<User, 'role' | 'permissions' | 'useCustomPermissions'>
    | null
    | undefined,
  moduleId: ModuleId | string,
  action: PermissionAction = 'view'
): boolean {
  if (!permissionsOrUser) return false;
  let perms: string[];
  if (Array.isArray(permissionsOrUser)) {
    perms = permissionsOrUser;
  } else {
    if (permissionsOrUser.role === 'Business Owner') return true;
    perms = Array.isArray(permissionsOrUser.permissions) && permissionsOrUser.permissions.length > 0
      ? permissionsOrUser.permissions
      : getDefaultPermissionsForRole(permissionsOrUser.role);
  }
  if (perms.includes('ALL')) return true;
  if (perms.includes(`${moduleId}:*`)) return true;
  if (perms.includes(`${moduleId}:${action}`)) return true;
  // View access is implied if any higher write/manage/approve permission exists on the same module
  if (action === 'view') {
    const prefix = `${moduleId}:`;
    return perms.some((p) => p.startsWith(prefix));
  }
  return false;
}

export function hasAnyPermission(
  permissionsOrUser:
    | string[]
    | Pick<User, 'role' | 'permissions' | 'useCustomPermissions'>
    | null
    | undefined,
  checks: Array<[ModuleId | string, PermissionAction]>
): boolean {
  return checks.some(([mod, act]) => hasPermission(permissionsOrUser, mod, act));
}

export function canAccessModule(
  user: Pick<User, 'role' | 'permissions' | 'useCustomPermissions'> | null | undefined,
  moduleId: string
): boolean {
  return hasPermission(user, moduleId, 'view');
}

export function getModuleAccess(
  user: Pick<User, 'role' | 'permissions' | 'useCustomPermissions'> | null | undefined,
  moduleId: ModuleId | string
) {
  return {
    canView: hasPermission(user, moduleId, 'view'),
    canCreate: hasPermission(user, moduleId, 'create'),
    canEdit: hasPermission(user, moduleId, 'edit'),
    canDelete: hasPermission(user, moduleId, 'delete'),
    canApprove: hasPermission(user, moduleId, 'approve'),
    canManage: hasPermission(user, moduleId, 'manage')
  };
}

export function getFirstAllowedModule(
  user: Pick<User, 'role' | 'permissions' | 'useCustomPermissions'> | null | undefined
): string {
  for (const mod of PERMISSION_MODULES) {
    if (canAccessModule(user, mod.id)) return mod.id;
  }
  return 'dashboard';
}

/**
 * Resolves the clean default workspace when a user signs in:
 * executive/manager/finance/observer roles start on Dashboard (scoped to their access),
 * while specialized operational staff land straight in their primary operational module.
 */
export function getDefaultLandingModule(
  user: Pick<User, 'role' | 'permissions' | 'useCustomPermissions'> | null | undefined
): string {
  if (!user) return 'dashboard';
  const rolePrimaryMap: Record<string, string[]> = {
    'Sales Staff': ['sales', 'dashboard'],
    'Inventory Officer': ['products', 'inventory', 'dashboard'],
    'Fleet Coordinator': ['vehicles', 'dashboard']
  };
  const preferred = rolePrimaryMap[user.role];
  if (preferred) {
    for (const modId of preferred) {
      if (canAccessModule(user, modId)) return modId;
    }
  }
  if (canAccessModule(user, 'dashboard')) return 'dashboard';
  return getFirstAllowedModule(user);
}

export function getModulePermissionSummary(
  perms: string[],
  mod: PermissionModuleMeta
): 'Full' | 'Read & Write' | 'View Only' | 'None' {
  if (perms.includes('ALL') || perms.includes(`${mod.id}:*`)) return 'Full';
  const granted = mod.actions.filter((a) => perms.includes(`${mod.id}:${a}`));
  if (granted.length === 0) return 'None';
  if (granted.length === mod.actions.length) return 'Full';
  if (granted.length === 1 && granted[0] === 'view') return 'View Only';
  return 'Read & Write';
}

export const ROLE_BADGE_STYLES: Record<string, string> = {
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200'
};

export function getRoleBadgeClass(roleName?: string, rolesCatalog: RoleDefinition[] = DEFAULT_ROLES): string {
  const found =
    rolesCatalog.find((r) => r.name === roleName) ||
    DEFAULT_ROLES.find((r) => r.name === roleName);
  const color = found?.color || 'slate';
  return ROLE_BADGE_STYLES[color] || ROLE_BADGE_STYLES.slate;
}

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem('bizerp_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const AUTH_REFRESH_EVENT = 'bizerp-auth-refresh';

export function dispatchAuthRefresh(updatedUser?: User | null) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTH_REFRESH_EVENT, { detail: updatedUser || null }));
}
