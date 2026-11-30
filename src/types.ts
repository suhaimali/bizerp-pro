export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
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
  paymentStatus: string;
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
  paymentStatus: string;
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
  voucherType: string;
  accountHead: string;
  debit: number;
  credit: number;
  narration?: string;
}

export interface StockMovement {
  _id: string;
  productName: string;
  type: string;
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
  status: 'Active' | 'Inactive';
}

export interface Salary {
  _id: string;
  employeeName: string;
  month: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netPayable: number;
  status: 'Paid' | 'Pending';
  createdAt: string;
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
  customerOutstanding: number;
  supplierOutstanding: number;
  cashInHand: number;
  bankBalance: number;
  onlinePaymentBalance: number;
  recentSales: any[];
  recentPurchases: any[];
  monthlySales: any[];
}
