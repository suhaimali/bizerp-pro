export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'manage';

export type ModuleId =
  | 'dashboard'
  | 'sales'
  | 'purchases'
  | 'customers'
  | 'suppliers'
  | 'products'
  | 'services'
  | 'vehicles'
  | 'payments'
  | 'accounts'
  | 'cashbook'
  | 'expenses'
  | 'gst'
  | 'inventory'
  | 'staff'
  | 'attendance'
  | 'team-users'
  | 'reports'
  | 'audit-logs'
  | 'settings';

export interface RoleDefinition {
  _id?: string;
  id?: string;
  name: string;
  description: string;
  color: 'indigo' | 'violet' | 'blue' | 'emerald' | 'amber' | 'teal' | 'sky' | 'rose' | 'slate';
  level: number;
  isSystem?: boolean;
  permissions: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
  useCustomPermissions?: boolean;
  isActive?: boolean;
  createdAt?: string;
}

export interface Customer {
  _id: string;
  name: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  gstin?: string;
  openingBalance: number;
  currentBalance: number;
  customerType: 'Retail' | 'Wholesale' | 'Distributor';
  notes?: string;
  createdAt?: string;
}

export interface Supplier {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  state?: string;
  gstin?: string;
  openingBalance: number;
  currentBalance: number;
  notes?: string;
  createdAt?: string;
}

export interface Product {
  _id: string;
  name: string;
  code: string;
  barcode?: string;
  category: string;
  brand?: string;
  description?: string;
  purchasePrice: number;
  sellingPrice: number;
  wholesalePrice: number;
  unit: string;
  openingStock: number;
  currentStock: number;
  minimumStock: number;
  gstRate: number;
  hsnCode?: string;
  supplierId?: string;
}

export interface Service {
  _id: string;
  name: string;
  code: string;
  description?: string;
  price: number;
  gstRate: number;
  category: string;
}

export interface SaleItem {
  productId?: string;
  serviceId?: string;
  itemType: 'Product' | 'Service';
  itemName: string;
  hsnCode?: string;
  quantity: number;
  unit: string;
  price: number;
  discount: number;
  gstRate: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
}

export interface Sale {
  _id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerId: string;
  customerName: string;
  customerGstin?: string;
  items: SaleItem[];
  subtotal: number;
  totalDiscount: number;
  totalTax: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  gstEnabled?: boolean;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentMethod: string;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
  notes?: string;
  createdBy?: string;
  createdAt: string;
}

export interface PurchaseItem {
  productId: string;
  itemName: string;
  hsnCode?: string;
  quantity: number;
  purchaseRate: number;
  discount: number;
  gstRate: number;
  taxableAmount: number;
  totalAmount: number;
}

export interface Purchase {
  _id: string;
  purchaseInvoiceNumber: string;
  supplierId: string;
  supplierName: string;
  supplierBillNumber?: string;
  purchaseDate: string;
  items: PurchaseItem[];
  subtotal: number;
  totalTax: number;
  gstEnabled?: boolean;
  additionalCharges: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentMethod: string;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
  notes?: string;
  createdAt: string;
}

export interface Payment {
  _id: string;
  paymentNumber: string;
  type: 'CustomerCollection' | 'SupplierPayment';
  partyId: string;
  partyName: string;
  amount: number;
  paymentMethod: string;
  referenceNumber?: string;
  paymentDate: string;
  notes?: string;
  createdAt: string;
}

export interface Expense {
  _id: string;
  expenseNumber: string;
  category: string;
  description?: string;
  amount: number;
  date: string;
  paymentAccount: string;
  paymentMethod: string;
  referenceNumber?: string;
  status?: 'Paid' | 'Pending' | 'Approved';
  createdAt: string;
}

export interface Income {
  _id: string;
  incomeNumber: string;
  category: string;
  description?: string;
  amount: number;
  date: string;
  paymentAccount: string;
  paymentMethod?: string;
  referenceNumber?: string;
  status?: 'Received' | 'Pending';
  createdAt: string;
}

export interface Account {
  _id: string;
  name: string;
  accountType: 'Cash' | 'Bank' | 'UPI' | 'Online';
  accountNumber?: string;
  bankName?: string;
  ifscCode?: string;
  balance: number;
}

export interface CashTransaction {
  _id: string;
  transactionNumber: string;
  accountId?: string;
  accountName: string;
  type: 'CashIn' | 'CashOut' | 'Transfer';
  amount: number;
  referenceId?: string;
  description?: string;
  date: string;
}

export interface GeneralLedger {
  _id: string;
  date: string;
  voucherNumber: string;
  voucherType: 'Sale' | 'Purchase' | 'Payment' | 'Receipt' | 'Expense' | 'Income' | 'Journal';
  accountHead: string;
  debit: number;
  credit: number;
  narration?: string;
}

export interface StockMovement {
  _id: string;
  productId?: string;
  productName: string;
  type: 'Opening' | 'Purchase' | 'Sale' | 'SalesReturn' | 'PurchaseReturn' | 'Adjustment';
  quantity: number;
  referenceNumber?: string;
  notes?: string;
  date: string;
}

export interface Employee {
  _id: string;
  employeeCode?: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  department?: string;
  designation: string;
  salary: number;
  joiningDate?: string;
  shiftId?: string;
  shiftName?: string;
  workMode?: 'On-Site' | 'Remote' | 'Hybrid' | 'Field';
  weeklyOffDays?: number[];
  overtimeHourlyRate?: number;
  leaveQuota?: {
    casual: number;
    sick: number;
    earned: number;
  };
  status: 'Active' | 'Inactive';
}

export interface Salary {
  _id: string;
  employeeId: any;
  employeeName: string;
  month: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netPayable: number;
  status: 'Paid' | 'Pending';
  paymentDate?: string;
  workingDays?: number;
  presentDays?: number;
  paidLeaveDays?: number;
  halfDays?: number;
  lateDays?: number;
  lopDays?: number;
  lopDeduction?: number;
  overtimeHours?: number;
  overtimePay?: number;
  attendanceSynced?: boolean;
  notes?: string;
  createdAt: string;
}

export interface GstFiling {
  _id: string;
  returnType: 'GSTR-1' | 'GSTR-3B' | 'GSTR-9';
  period: string;
  taxableValue: number;
  outputTax: number;
  inputTaxCredit: number;
  netPayable: number;
  status: 'Pending' | 'Filed' | 'Paid';
  arnNumber?: string;
  filedDate?: string;
  notes?: string;
  createdAt?: string;
}

export interface AuditLog {
  _id: string;
  userName?: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT';
  collectionName: string;
  recordId?: string;
  details?: any;
  ipAddress?: string;
  timestamp: string;
}

export interface Settings {
  _id: string;
  businessName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  state: string;
  pinCode: string;
  gstin: string;
  gstEnabled?: boolean;
  invoicePrefix: string;
  currencySymbol: string;
  financialYear: string;
  invoiceFooter: string;
}

export interface DashboardStats {
  totalSales: number;
  totalPurchases: number;
  totalRevenue: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  totalCustomers: number;
  totalSuppliers: number;
  totalProducts: number;
  lowStockProducts: number;
  lowStockList?: Product[];
  unpaidSalesCount?: number;
  pendingSalariesCount?: number;
  pendingLeavesCount?: number;
  pendingRegularizationsCount?: number;
  attendanceToday?: {
    date: string;
    totalActive: number;
    present: number;
    late: number;
    wfh: number;
    halfDay: number;
    onLeave: number;
    absent: number;
    onDuty: number;
    holiday: number;
    weekOff: number;
    unmarked: number;
    attendanceRate: number;
  };
  customerOutstanding: number;
  supplierOutstanding: number;
  cashInHand: number;
  bankBalance: number;
  onlinePaymentBalance: number;
  recentSales: Sale[];
  recentPurchases: Purchase[];
  monthlySales: Array<{ _id: string; totalSales: number; count: number }>;
  fleetSummary?: {
    totalVehicles: number;
    active: number;
    onTrip: number;
    maintenance: number;
    activeTrips: number;
    openServices: number;
  };
}

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  module: string;
  badge: string;
}

export type VehicleStatus = 'Active' | 'On Trip' | 'Under Maintenance' | 'Idle' | 'Inactive';

export type VehicleType =
  | 'Truck'
  | 'Mini Truck / Tempo'
  | 'Delivery Van'
  | 'Pickup'
  | 'Car'
  | 'Two-Wheeler'
  | 'Heavy Trailer';

export type VehicleDocCategory =
  | 'RC Book'
  | 'Insurance'
  | 'PUC / Pollution'
  | 'Permit'
  | 'Fitness Certificate'
  | 'Driver License'
  | 'Service Bill'
  | 'Vehicle Photo'
  | 'Other';

export interface VehicleDocument {
  id: string;
  title: string;
  category: VehicleDocCategory;
  fileName: string;
  fileType: string;
  fileSize: number;
  dataUrl: string;
  expiryDate?: string;
  notes?: string;
  uploadedAt: string;
}

export interface Vehicle {
  _id: string;
  registrationNumber: string;
  vehicleName: string;
  make?: string;
  vehicleType: VehicleType;
  fuelType: 'Diesel' | 'Petrol' | 'CNG' | 'Electric' | 'Hybrid';
  year?: number;
  color?: string;
  loadCapacity?: string;
  status: VehicleStatus;
  driverName?: string;
  driverPhone?: string;
  currentLocation?: string;
  odometerKm: number;
  rcNumber?: string;
  chassisNumber?: string;
  engineNumber?: string;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  insuranceExpiry?: string;
  pucExpiry?: string;
  permitExpiry?: string;
  fitnessExpiry?: string;
  lastServiceDate?: string;
  nextServiceDate?: string;
  nextServiceOdometerKm?: number;
  purchaseDate?: string;
  photoUrl?: string;
  documents: VehicleDocument[];
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type VehicleServiceType =
  | 'Periodic Service'
  | 'Engine & Mechanical'
  | 'Tyre & Alignment'
  | 'Brake & Clutch'
  | 'AC & Electrical'
  | 'Bodywork & Accident'
  | 'Inspection & Fitness';

export type VehicleServiceStatus = 'Completed' | 'In Progress' | 'Scheduled';

export interface VehicleServiceRecord {
  _id: string;
  vehicleId: string;
  registrationNumber: string;
  vehicleName: string;
  serviceType: VehicleServiceType;
  serviceDate: string;
  odometerKm: number;
  nextServiceDate?: string;
  nextServiceOdometerKm?: number;
  workshopName?: string;
  partsReplaced?: string;
  cost: number;
  billNumber?: string;
  status: VehicleServiceStatus;
  notes?: string;
  createdAt?: string;
}

export type VehicleTripStatus = 'Scheduled' | 'In Transit' | 'Completed' | 'Cancelled';

export interface VehicleTripRecord {
  _id: string;
  tripNumber: string;
  vehicleId: string;
  registrationNumber: string;
  vehicleName: string;
  driverName: string;
  driverPhone?: string;
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  startOdometerKm: number;
  endOdometerKm?: number;
  distanceKm: number;
  cargoDescription?: string;
  invoiceRef?: string;
  freightRevenue: number;
  tripExpense: number;
  status: VehicleTripStatus;
  notes?: string;
  createdAt?: string;
}

export interface VehicleFuelRecord {
  _id: string;
  vehicleId: string;
  registrationNumber: string;
  vehicleName: string;
  date: string;
  stationName?: string;
  fuelType: Vehicle['fuelType'];
  litres: number;
  ratePerLitre: number;
  totalCost: number;
  odometerKm: number;
  previousOdometerKm?: number;
  mileageKmpl?: number;
  fullTank: boolean;
  paymentRef?: string;
  notes?: string;
  createdAt?: string;
}

/* ============================================================
 * A-to-Z Staff Attendance Management Types
 * ============================================================ */
export type AttendanceStatus =
  | 'Present'
  | 'Late'
  | 'Half Day'
  | 'WFH'
  | 'On Duty'
  | 'On Leave'
  | 'Absent'
  | 'Holiday'
  | 'Week Off';

export type AttendanceWorkMode = 'On-Site' | 'Remote' | 'Field';

export type CheckInMethod =
  | 'Manual'
  | 'Live Clock'
  | 'Biometric'
  | 'QR / Kiosk'
  | 'Bulk Import'
  | 'Geofence';

export interface AttendanceBreak {
  start: string;
  end?: string;
  durationMinutes?: number;
  reason?: string;
}

export interface AttendanceGeoCoords {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface WorkShift {
  _id: string;
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  halfDayHours: number;
  fullDayHours: number;
  breakMinutes: number;
  overtimeAfterHours: number;
  overtimeMultiplier: number;
  weeklyOffDays: number[];
  color: 'indigo' | 'emerald' | 'amber' | 'sky' | 'violet' | 'rose';
  isDefault: boolean;
  isActive: boolean;
  createdAt?: string;
}

export interface AttendanceRecord {
  _id: string;
  employeeId: string;
  employeeName: string;
  employeeCode?: string;
  department?: string;
  date: string; // YYYY-MM-DD
  shiftId?: string;
  shiftName?: string;
  status: AttendanceStatus;
  checkIn?: string; // HH:mm
  checkOut?: string; // HH:mm
  breaks?: AttendanceBreak[];
  totalBreakMinutes: number;
  workHours: number;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  overtimeHours: number;
  overtimeApproved?: boolean;
  workMode: AttendanceWorkMode;
  checkInMethod: CheckInMethod;
  location?: string;
  geoCoords?: AttendanceGeoCoords;
  notes?: string;
  regularized?: boolean;
  regularizationReason?: string;
  markedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type LeaveType =
  | 'Casual Leave'
  | 'Sick Leave'
  | 'Earned Leave'
  | 'Unpaid / LOP'
  | 'Comp Off'
  | 'Maternity / Paternity';

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface LeaveRequest {
  _id: string;
  employeeId: string;
  employeeName: string;
  department?: string;
  leaveType: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  days: number;
  isHalfDay?: boolean;
  reason: string;
  status: LeaveStatus;
  appliedOn: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewerNote?: string;
}

export type RegularizationType =
  | 'Missed Punch'
  | 'Late Arrival Waiver'
  | 'Work From Home'
  | 'On-Duty / Field Visit'
  | 'Shift Correction';

export interface AttendanceRegularization {
  _id: string;
  employeeId: string;
  employeeName: string;
  department?: string;
  date: string; // YYYY-MM-DD
  requestType: RegularizationType;
  requestedStatus: AttendanceStatus;
  requestedCheckIn?: string;
  requestedCheckOut?: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  reviewerNote?: string;
  createdAt: string;
}

export type HolidayType = 'National' | 'Regional' | 'Company' | 'Optional';

export interface Holiday {
  _id: string;
  name: string;
  date: string; // YYYY-MM-DD
  type: HolidayType;
  description?: string;
  isPaid: boolean;
}

export interface AttendancePolicy {
  _id: string;
  standardWorkingDaysPerMonth: number;
  lateGraceMinutes: number;
  lateMarksPerHalfDay: number;
  enableLatePenalty: boolean;
  autoMarkAbsentAfterHour: string;
  overtimeEnabled: boolean;
  overtimeMultiplier: number;
  halfDayThresholdHours: number;
  fullDayThresholdHours: number;
  requireGeoLocation: boolean;
  allowWfh: boolean;
  defaultWeeklyOffDays: number[];
  defaultLeaveQuotas: {
    casual: number;
    sick: number;
    earned: number;
  };
}

export interface MonthlyAttendanceSummaryRow {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  shiftName: string;
  monthlySalary: number;
  totalDaysInMonth: number;
  workingDays: number;
  presentDays: number;
  lateDays: number;
  wfhDays: number;
  onDutyDays: number;
  halfDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  absentDays: number;
  holidayDays: number;
  weekOffDays: number;
  unmarkedDays: number;
  totalWorkHours: number;
  avgWorkHours: number;
  totalLateMinutes: number;
  totalOvertimeHours: number;
  approvedOvertimeHours: number;
  latePenaltyDays: number;
  lopDays: number;
  payableDays: number;
  lopDeduction: number;
  overtimePay: number;
  estimatedNetPay: number;
  attendancePercent: number;
  existingSalaryId?: string;
  existingSalaryStatus?: 'Paid' | 'Pending';
}
