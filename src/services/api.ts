import {
  User, RoleDefinition, Customer, Supplier, Product, Service, Sale, Purchase, Payment,
  Expense, Income, Account, CashTransaction, GeneralLedger, StockMovement,
  Employee, Salary, GstFiling, AuditLog, Settings, DashboardStats, SearchResultItem, Vehicle, VehicleStatus,
  VehicleServiceRecord, VehicleTripRecord, VehicleFuelRecord,
  WorkShift, AttendanceRecord, LeaveRequest, AttendanceRegularization, Holiday, AttendancePolicy
} from '../types';
import { handleDummyRequest, resetLocalDummyDb } from './dummyDb';

let accessToken: string | null = localStorage.getItem('bizerp_access_token');
let refreshToken: string | null = localStorage.getItem('bizerp_refresh_token');
let usingLocalDummyDb = false;

export function isUsingLocalDummyDb() {
  return usingLocalDummyDb;
}

export function setTokens(access: string, refresh: string) {
  accessToken = access;
  refreshToken = refresh;
  localStorage.setItem('bizerp_access_token', access);
  localStorage.setItem('bizerp_refresh_token', refresh);
}

export function clearTokens() {
  accessToken = null;
  refreshToken = null;
  localStorage.removeItem('bizerp_access_token');
  localStorage.removeItem('bizerp_refresh_token');
  localStorage.removeItem('bizerp_user');
}

async function request(endpoint: string, options: RequestInit = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  try {
    let response = await fetch(endpoint, { cache: 'no-store', ...options, headers });

    // If static preview / offline SW / gateway error (no live Express API), seamlessly use Local Dummy DB
    const contentType = response.headers.get('content-type') || '';
    if (
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504 ||
      (response.status === 404 && !contentType.includes('application/json')) ||
      (response.ok && !contentType.includes('application/json'))
    ) {
      usingLocalDummyDb = true;
      return handleDummyRequest(endpoint, options);
    }

    if (response.status === 401) {
      if (refreshToken && !endpoint.startsWith('/api/auth/')) {
        try {
          const refRes = await fetch('/api/auth/refresh', {
            method: 'POST',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken })
          });
          if (refRes.ok) {
            const data = await refRes.json();
            accessToken = data.accessToken;
            localStorage.setItem('bizerp_access_token', data.accessToken);
            headers['Authorization'] = `Bearer ${accessToken}`;
            response = await fetch(endpoint, { cache: 'no-store', ...options, headers });
          } else {
            clearTokens();
            window.location.reload();
          }
        } catch {
          clearTokens();
          window.location.reload();
        }
      } else if (!endpoint.startsWith('/api/auth/')) {
        clearTokens();
        window.location.reload();
      }
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && !endpoint.startsWith('/api/auth/')) {
        clearTokens();
        window.location.reload();
      }
      throw new Error(data.error || 'API Request failed');
    }
    usingLocalDummyDb = false;
    return data;
  } catch (err: any) {
    // Network error / offline -> fallback cleanly to persistent localStorage Dummy DB
    if (err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(err?.message || '')) {
      usingLocalDummyDb = true;
      return handleDummyRequest(endpoint, options);
    }
    throw err;
  }
}

export const api = {
  // Auth
  login: async (email: string, password: string) => {
    const res = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setTokens(res.accessToken, res.refreshToken);
    localStorage.setItem('bizerp_user', JSON.stringify(res.user));
    return res.user;
  },

  register: async (name: string, email: string, password: string, role: string) => {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role })
    });
  },

  getMe: async (): Promise<User & { roleDetails?: RoleDefinition | null }> => request('/api/auth/me'),

  seed: async (reset = false) => {
    resetLocalDummyDb();
    return request('/api/seed', {
      method: 'POST',
      body: JSON.stringify({ reset })
    });
  },

  // Global Search & Dashboard
  globalSearch: async (q: string): Promise<SearchResultItem[]> =>
    request(`/api/search?q=${encodeURIComponent(q)}`),

  getDashboardStats: async (): Promise<DashboardStats> => request('/api/dashboard/stats'),

  // Roles & Permissions (RBAC)
  getRoles: async (): Promise<(RoleDefinition & { userCount?: number })[]> => request('/api/roles'),
  createRole: async (data: Partial<RoleDefinition>): Promise<RoleDefinition & { userCount?: number }> =>
    request('/api/roles', { method: 'POST', body: JSON.stringify(data) }),
  updateRole: async (id: string, data: Partial<RoleDefinition>): Promise<RoleDefinition & { userCount?: number }> =>
    request(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRole: async (id: string) => request(`/api/roles/${id}`, { method: 'DELETE' }),
  resetRoles: async (): Promise<RoleDefinition[]> => request('/api/roles/reset', { method: 'POST' }),

  // Users
  getUsers: async (): Promise<User[]> => request('/api/users'),
  createUser: async (data: any) => request('/api/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: async (id: string, data: any) => request(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: async (id: string) => request(`/api/users/${id}`, { method: 'DELETE' }),

  // Customers
  getCustomers: async (): Promise<Customer[]> => request('/api/customers'),
  createCustomer: async (data: Partial<Customer>) => request('/api/customers', { method: 'POST', body: JSON.stringify(data) }),
  updateCustomer: async (id: string, data: Partial<Customer>) => request(`/api/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCustomer: async (id: string) => request(`/api/customers/${id}`, { method: 'DELETE' }),

  // Suppliers
  getSuppliers: async (): Promise<Supplier[]> => request('/api/suppliers'),
  createSupplier: async (data: Partial<Supplier>) => request('/api/suppliers', { method: 'POST', body: JSON.stringify(data) }),
  updateSupplier: async (id: string, data: Partial<Supplier>) => request(`/api/suppliers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSupplier: async (id: string) => request(`/api/suppliers/${id}`, { method: 'DELETE' }),

  // Products
  getProducts: async (): Promise<Product[]> => request('/api/products'),
  createProduct: async (data: Partial<Product>) => request('/api/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: async (id: string, data: Partial<Product>) => request(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProduct: async (id: string) => request(`/api/products/${id}`, { method: 'DELETE' }),

  // Services
  getServices: async (): Promise<Service[]> => request('/api/services'),
  createService: async (data: Partial<Service>) => request('/api/services', { method: 'POST', body: JSON.stringify(data) }),
  updateService: async (id: string, data: Partial<Service>) => request(`/api/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteService: async (id: string) => request(`/api/services/${id}`, { method: 'DELETE' }),

  // Categories & Brands
  getCategories: async () => request('/api/categories'),
  createCategory: async (name: string, description: string) => request('/api/categories', { method: 'POST', body: JSON.stringify({ name, description }) }),
  deleteCategory: async (id: string) => request(`/api/categories/${id}`, { method: 'DELETE' }),

  getBrands: async () => request('/api/brands'),
  createBrand: async (name: string, description: string) => request('/api/brands', { method: 'POST', body: JSON.stringify({ name, description }) }),
  deleteBrand: async (id: string) => request(`/api/brands/${id}`, { method: 'DELETE' }),

  // Sales
  getSales: async (): Promise<Sale[]> => request('/api/sales'),
  createSale: async (data: any) => request('/api/sales', { method: 'POST', body: JSON.stringify(data) }),
  updateSale: async (id: string, data: any) => request(`/api/sales/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSale: async (id: string) => request(`/api/sales/${id}`, { method: 'DELETE' }),

  // Purchases
  getPurchases: async (): Promise<Purchase[]> => request('/api/purchases'),
  createPurchase: async (data: any) => request('/api/purchases', { method: 'POST', body: JSON.stringify(data) }),
  updatePurchase: async (id: string, data: any) => request(`/api/purchases/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePurchase: async (id: string) => request(`/api/purchases/${id}`, { method: 'DELETE' }),

  // Payments
  getPayments: async (): Promise<Payment[]> => request('/api/payments'),
  createPayment: async (data: any) => request('/api/payments', { method: 'POST', body: JSON.stringify(data) }),
  updatePayment: async (id: string, data: any) => request(`/api/payments/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePayment: async (id: string) => request(`/api/payments/${id}`, { method: 'DELETE' }),

  // Expenses & Incomes
  getExpenses: async (): Promise<Expense[]> => request('/api/expenses'),
  createExpense: async (data: any) => request('/api/expenses', { method: 'POST', body: JSON.stringify(data) }),
  updateExpense: async (id: string, data: any) => request(`/api/expenses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateExpenseStatus: async (id: string, status: NonNullable<Expense['status']>) =>
    request(`/api/expenses/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteExpense: async (id: string) => request(`/api/expenses/${id}`, { method: 'DELETE' }),

  getIncomes: async (): Promise<Income[]> => request('/api/incomes'),
  createIncome: async (data: any) => request('/api/incomes', { method: 'POST', body: JSON.stringify(data) }),
  updateIncome: async (id: string, data: any) => request(`/api/incomes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateIncomeStatus: async (id: string, status: NonNullable<Income['status']>) =>
    request(`/api/incomes/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteIncome: async (id: string) => request(`/api/incomes/${id}`, { method: 'DELETE' }),

  // Accounts & Cash Transactions
  getAccounts: async (): Promise<Account[]> => request('/api/accounts'),
  createAccount: async (data: any) => request('/api/accounts', { method: 'POST', body: JSON.stringify(data) }),
  updateAccount: async (id: string, data: any) => request(`/api/accounts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteAccount: async (id: string) => request(`/api/accounts/${id}`, { method: 'DELETE' }),

  getCashTransactions: async (): Promise<CashTransaction[]> => request('/api/cash-transactions'),
  createCashTransaction: async (data: any) => request('/api/cash-transactions', { method: 'POST', body: JSON.stringify(data) }),
  updateCashTransaction: async (id: string, data: any) => request(`/api/cash-transactions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCashTransaction: async (id: string) => request(`/api/cash-transactions/${id}`, { method: 'DELETE' }),

  // General Ledger
  getGeneralLedger: async (): Promise<GeneralLedger[]> => request('/api/general-ledger'),
  createLedgerEntry: async (data: any) => request('/api/general-ledger', { method: 'POST', body: JSON.stringify(data) }),
  updateLedgerEntry: async (id: string, data: any) => request(`/api/general-ledger/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteLedgerEntry: async (id: string) => request(`/api/general-ledger/${id}`, { method: 'DELETE' }),

  // Inventory Stock Movements
  getStockMovements: async (): Promise<StockMovement[]> => request('/api/stock-movements'),
  createStockMovement: async (data: any) => request('/api/stock-movements', { method: 'POST', body: JSON.stringify(data) }),
  updateStockMovement: async (id: string, data: any) => request(`/api/stock-movements/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStockMovement: async (id: string) => request(`/api/stock-movements/${id}`, { method: 'DELETE' }),

  // Staff & Payroll
  getEmployees: async (): Promise<Employee[]> => request('/api/employees'),
  createEmployee: async (data: any) => request('/api/employees', { method: 'POST', body: JSON.stringify(data) }),
  updateEmployee: async (id: string, data: any) => request(`/api/employees/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteEmployee: async (id: string) => request(`/api/employees/${id}`, { method: 'DELETE' }),

  getSalaries: async (): Promise<Salary[]> => request('/api/salaries'),
  createSalary: async (data: any) => request('/api/salaries', { method: 'POST', body: JSON.stringify(data) }),
  updateSalary: async (id: string, data: any) => request(`/api/salaries/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSalary: async (id: string) => request(`/api/salaries/${id}`, { method: 'DELETE' }),
  syncAttendancePayroll: async (month: string, items: any[]) =>
    request('/api/salaries/sync-attendance', { method: 'POST', body: JSON.stringify({ month, items }) }),

  // Staff Attendance Management (A-to-Z)
  getShifts: async (): Promise<WorkShift[]> => request('/api/shifts'),
  createShift: async (data: Partial<WorkShift>): Promise<WorkShift> =>
    request('/api/shifts', { method: 'POST', body: JSON.stringify(data) }),
  updateShift: async (id: string, data: Partial<WorkShift>): Promise<WorkShift> =>
    request(`/api/shifts/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteShift: async (id: string) => request(`/api/shifts/${id}`, { method: 'DELETE' }),

  getAttendance: async (query?: { date?: string; month?: string; employeeId?: string; status?: string; department?: string }): Promise<AttendanceRecord[]> => {
    const sp = new URLSearchParams();
    if (query?.date) sp.set('date', query.date);
    if (query?.month) sp.set('month', query.month);
    if (query?.employeeId) sp.set('employeeId', query.employeeId);
    if (query?.status) sp.set('status', query.status);
    if (query?.department) sp.set('department', query.department);
    const qs = sp.toString();
    return request(`/api/attendance${qs ? `?${qs}` : ''}`);
  },
  upsertAttendance: async (data: Partial<AttendanceRecord>): Promise<AttendanceRecord> =>
    request('/api/attendance', { method: 'POST', body: JSON.stringify(data) }),
  punchAttendance: async (data: {
    employeeId: string;
    action: 'check_in' | 'break_start' | 'break_end' | 'check_out';
    date?: string;
    time?: string;
    workMode?: 'On-Site' | 'Remote' | 'Field';
    location?: string;
    geoCoords?: { lat: number; lng: number; accuracy?: number };
    notes?: string;
    reason?: string;
  }): Promise<AttendanceRecord> =>
    request('/api/attendance/punch', { method: 'POST', body: JSON.stringify(data) }),
  bulkAttendance: async (items: any[]) =>
    request('/api/attendance/bulk', { method: 'POST', body: JSON.stringify({ items }) }),
  updateAttendance: async (id: string, data: Partial<AttendanceRecord>): Promise<AttendanceRecord> =>
    request(`/api/attendance/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  approveOvertime: async (id: string, overtimeApproved: boolean): Promise<AttendanceRecord> =>
    request(`/api/attendance/${id}/overtime`, { method: 'PATCH', body: JSON.stringify({ overtimeApproved }) }),
  bulkApproveOvertime: async (month: string, approved: boolean) =>
    request('/api/attendance/overtime/approve-bulk', { method: 'POST', body: JSON.stringify({ month, approved }) }),
  deleteAttendance: async (id: string) => request(`/api/attendance/${id}`, { method: 'DELETE' }),

  getLeaves: async (): Promise<LeaveRequest[]> => request('/api/leaves'),
  createLeave: async (data: Partial<LeaveRequest>): Promise<LeaveRequest> =>
    request('/api/leaves', { method: 'POST', body: JSON.stringify(data) }),
  updateLeaveStatus: async (id: string, status: LeaveRequest['status'], reviewerNote?: string): Promise<LeaveRequest> =>
    request(`/api/leaves/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, reviewerNote }) }),
  deleteLeave: async (id: string) => request(`/api/leaves/${id}`, { method: 'DELETE' }),

  getRegularizations: async (): Promise<AttendanceRegularization[]> => request('/api/regularizations'),
  createRegularization: async (data: Partial<AttendanceRegularization>): Promise<AttendanceRegularization> =>
    request('/api/regularizations', { method: 'POST', body: JSON.stringify(data) }),
  updateRegularizationStatus: async (id: string, status: AttendanceRegularization['status'], reviewerNote?: string): Promise<AttendanceRegularization> =>
    request(`/api/regularizations/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, reviewerNote }) }),
  deleteRegularization: async (id: string) => request(`/api/regularizations/${id}`, { method: 'DELETE' }),

  getHolidays: async (): Promise<Holiday[]> => request('/api/holidays'),
  createHoliday: async (data: Partial<Holiday>): Promise<Holiday> =>
    request('/api/holidays', { method: 'POST', body: JSON.stringify(data) }),
  updateHoliday: async (id: string, data: Partial<Holiday>): Promise<Holiday> =>
    request(`/api/holidays/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  applyHolidayToAttendance: async (id: string) =>
    request(`/api/holidays/${id}/apply`, { method: 'POST' }),
  deleteHoliday: async (id: string) => request(`/api/holidays/${id}`, { method: 'DELETE' }),

  getAttendancePolicy: async (): Promise<AttendancePolicy> => request('/api/attendance-policy'),
  updateAttendancePolicy: async (data: Partial<AttendancePolicy>): Promise<AttendancePolicy> =>
    request('/api/attendance-policy', { method: 'PUT', body: JSON.stringify(data) }),

  // GST Filings
  getGstFilings: async (): Promise<GstFiling[]> => request('/api/gst-filings'),
  createGstFiling: async (data: Partial<GstFiling>) => request('/api/gst-filings', { method: 'POST', body: JSON.stringify(data) }),
  updateGstFiling: async (id: string, data: Partial<GstFiling>) => request(`/api/gst-filings/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteGstFiling: async (id: string) => request(`/api/gst-filings/${id}`, { method: 'DELETE' }),

  // Audit Logs
  getAuditLogs: async (): Promise<AuditLog[]> => request('/api/audit-logs'),
  createAuditLog: async (data: any) => request('/api/audit-logs', { method: 'POST', body: JSON.stringify(data) }),
  deleteAuditLog: async (id: string) => request(`/api/audit-logs/${id}`, { method: 'DELETE' }),
  clearAuditLogs: async () => request('/api/audit-logs', { method: 'DELETE' }),

  // Vehicles & Fleet
  getVehicles: async (): Promise<Vehicle[]> => request('/api/vehicles'),
  getVehicle: async (id: string): Promise<Vehicle> => request(`/api/vehicles/${id}`),
  createVehicle: async (data: Partial<Vehicle>): Promise<Vehicle> =>
    request('/api/vehicles', { method: 'POST', body: JSON.stringify(data) }),
  updateVehicle: async (id: string, data: Partial<Vehicle>): Promise<Vehicle> =>
    request(`/api/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateVehicleStatus: async (id: string, status: VehicleStatus): Promise<Vehicle> =>
    request(`/api/vehicles/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteVehicle: async (id: string) => request(`/api/vehicles/${id}`, { method: 'DELETE' }),

  getVehicleServices: async (): Promise<VehicleServiceRecord[]> => request('/api/vehicle-services'),
  createVehicleService: async (data: Partial<VehicleServiceRecord>): Promise<VehicleServiceRecord> =>
    request('/api/vehicle-services', { method: 'POST', body: JSON.stringify(data) }),
  updateVehicleService: async (id: string, data: Partial<VehicleServiceRecord>): Promise<VehicleServiceRecord> =>
    request(`/api/vehicle-services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteVehicleService: async (id: string) => request(`/api/vehicle-services/${id}`, { method: 'DELETE' }),

  getVehicleTrips: async (): Promise<VehicleTripRecord[]> => request('/api/vehicle-trips'),
  createVehicleTrip: async (data: Partial<VehicleTripRecord>): Promise<VehicleTripRecord> =>
    request('/api/vehicle-trips', { method: 'POST', body: JSON.stringify(data) }),
  updateVehicleTrip: async (id: string, data: Partial<VehicleTripRecord>): Promise<VehicleTripRecord> =>
    request(`/api/vehicle-trips/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteVehicleTrip: async (id: string) => request(`/api/vehicle-trips/${id}`, { method: 'DELETE' }),

  getVehicleFuel: async (): Promise<VehicleFuelRecord[]> => request('/api/vehicle-fuel'),
  createVehicleFuel: async (data: Partial<VehicleFuelRecord>): Promise<VehicleFuelRecord> =>
    request('/api/vehicle-fuel', { method: 'POST', body: JSON.stringify(data) }),
  updateVehicleFuel: async (id: string, data: Partial<VehicleFuelRecord>): Promise<VehicleFuelRecord> =>
    request(`/api/vehicle-fuel/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteVehicleFuel: async (id: string) => request(`/api/vehicle-fuel/${id}`, { method: 'DELETE' }),

  // Settings
  getSettings: async (): Promise<Settings> => request('/api/settings'),
  updateSettings: async (id: string, data: any) => request(`/api/settings/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  resetSettings: async () => request('/api/settings/reset', { method: 'POST' })
};
