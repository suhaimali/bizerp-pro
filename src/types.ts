export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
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
  name: string;
  phone: string;
  email?: string;
  address?: string;
  designation: string;
  salary: number;
  joiningDate?: string;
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
  customerOutstanding: number;
  supplierOutstanding: number;
  cashInHand: number;
  bankBalance: number;
  onlinePaymentBalance: number;
  recentSales: Sale[];
  recentPurchases: Purchase[];
  monthlySales: Array<{ _id: string; totalSales: number; count: number }>;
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
  purchaseDate?: string;
  photoUrl?: string;
  documents: VehicleDocument[];
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}
