import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { fileURLToPath } from 'url';
import path from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'bizerp_pro_jwt_secret_key_2026';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'bizerp_pro_refresh_secret_key_2026';

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '25mb' }));

// Rate Limiting with validation options bypassed for proxy compatibility
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false, forwardedHeader: false },
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  validate: { xForwardedForHeader: false, forwardedHeader: false },
  message: { error: 'Too many login attempts, please try again later.' }
});

app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// ----------------------------------------------------
// Mongoose Models & Schemas
// ----------------------------------------------------

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'Administrator' },
  permissions: [{ type: String }],
  isActive: { type: Boolean, default: true },
  refreshToken: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName: { type: String },
  action: { type: String, enum: ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'], required: true },
  collectionName: { type: String, required: true },
  recordId: { type: String },
  details: { type: mongoose.Schema.Types.Mixed },
  ipAddress: { type: String },
  timestamp: { type: Date, default: Date.now }
});

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  alternatePhone: { type: String },
  email: { type: String },
  address: { type: String },
  city: { type: String },
  state: { type: String, default: 'Maharashtra' },
  pinCode: { type: String },
  gstin: { type: String },
  openingBalance: { type: Number, default: 0 },
  currentBalance: { type: Number, default: 0 },
  customerType: { type: String, enum: ['Retail', 'Wholesale', 'Distributor'], default: 'Retail' },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const supplierSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String },
  address: { type: String },
  state: { type: String, default: 'Maharashtra' },
  gstin: { type: String },
  openingBalance: { type: Number, default: 0 },
  currentBalance: { type: Number, default: 0 },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String }
});

const brandSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: { type: String }
});

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  barcode: { type: String },
  category: { type: String, required: true },
  brand: { type: String },
  description: { type: String },
  purchasePrice: { type: Number, required: true, default: 0 },
  sellingPrice: { type: Number, required: true, default: 0 },
  wholesalePrice: { type: Number, required: true, default: 0 },
  unit: { type: String, default: 'Pcs' },
  openingStock: { type: Number, default: 0 },
  currentStock: { type: Number, default: 0 },
  minimumStock: { type: Number, default: 5 },
  gstRate: { type: Number, default: 18 },
  hsnCode: { type: String },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
  createdAt: { type: Date, default: Date.now }
});

const serviceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  description: { type: String },
  price: { type: Number, required: true, default: 0 },
  gstRate: { type: Number, default: 18 },
  category: { type: String, default: 'General' },
  createdAt: { type: Date, default: Date.now }
});

const saleItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
  itemType: { type: String, enum: ['Product', 'Service'], default: 'Product' },
  itemName: { type: String, required: true },
  hsnCode: { type: String },
  quantity: { type: Number, required: true, default: 1 },
  unit: { type: String, default: 'Pcs' },
  price: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  gstRate: { type: Number, default: 18 },
  taxableAmount: { type: Number, default: 0 },
  cgst: { type: Number, default: 0 },
  sgst: { type: Number, default: 0 },
  igst: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true }
});

const saleSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  invoiceDate: { type: Date, default: Date.now },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  customerName: { type: String, required: true },
  customerGstin: { type: String },
  items: [saleItemSchema],
  subtotal: { type: Number, required: true },
  totalDiscount: { type: Number, default: 0 },
  totalTax: { type: Number, required: true },
  cgstTotal: { type: Number, default: 0 },
  sgstTotal: { type: Number, default: 0 },
  igstTotal: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true },
  amountPaid: { type: Number, default: 0 },
  balanceDue: { type: Number, default: 0 },
  paymentMethod: { type: String, enum: ['Cash', 'Bank Transfer', 'UPI', 'Card', 'Cheque', 'Credit'], default: 'Cash' },
  paymentStatus: { type: String, enum: ['Paid', 'Partial', 'Unpaid'], default: 'Paid' },
  notes: { type: String },
  createdBy: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const purchaseItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  itemName: { type: String, required: true },
  hsnCode: { type: String },
  quantity: { type: Number, required: true },
  purchaseRate: { type: Number, required: true },
  discount: { type: Number, default: 0 },
  gstRate: { type: Number, default: 18 },
  taxableAmount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true }
});

const purchaseSchema = new mongoose.Schema({
  purchaseInvoiceNumber: { type: String, required: true, unique: true },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
  supplierName: { type: String, required: true },
  supplierBillNumber: { type: String },
  purchaseDate: { type: Date, default: Date.now },
  items: [purchaseItemSchema],
  subtotal: { type: Number, required: true },
  totalTax: { type: Number, required: true },
  additionalCharges: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true },
  amountPaid: { type: Number, default: 0 },
  balanceDue: { type: Number, default: 0 },
  paymentMethod: { type: String, enum: ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Credit'], default: 'Cash' },
  paymentStatus: { type: String, enum: ['Paid', 'Partial', 'Unpaid'], default: 'Paid' },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const paymentSchema = new mongoose.Schema({
  paymentNumber: { type: String, required: true, unique: true },
  type: { type: String, enum: ['CustomerCollection', 'SupplierPayment'], required: true },
  partyId: { type: mongoose.Schema.Types.ObjectId, required: true },
  partyName: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentMethod: { type: String, enum: ['Cash', 'Bank Transfer', 'UPI', 'Google Pay', 'PhonePe', 'Card', 'Cheque', 'Other'], default: 'Cash' },
  referenceNumber: { type: String },
  paymentDate: { type: Date, default: Date.now },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const expenseSchema = new mongoose.Schema({
  expenseNumber: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  description: { type: String },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  paymentAccount: { type: String, default: 'Cash in Hand' },
  paymentMethod: { type: String, default: 'Cash' },
  referenceNumber: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const incomeSchema = new mongoose.Schema({
  incomeNumber: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  description: { type: String },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  paymentAccount: { type: String, default: 'Cash in Hand' },
  createdAt: { type: Date, default: Date.now }
});

const accountSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  accountType: { type: String, enum: ['Cash', 'Bank', 'UPI', 'Online'], required: true },
  accountNumber: { type: String },
  bankName: { type: String },
  ifscCode: { type: String },
  balance: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

const cashTransactionSchema = new mongoose.Schema({
  transactionNumber: { type: String, required: true, unique: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
  accountName: { type: String, required: true },
  type: { type: String, enum: ['CashIn', 'CashOut', 'Transfer'], required: true },
  amount: { type: Number, required: true },
  referenceId: { type: String },
  description: { type: String },
  date: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now }
});

const generalLedgerSchema = new mongoose.Schema({
  date: { type: Date, default: Date.now },
  voucherNumber: { type: String, required: true },
  voucherType: { type: String, enum: ['Sale', 'Purchase', 'Payment', 'Receipt', 'Expense', 'Income', 'Journal'], required: true },
  accountHead: { type: String, required: true },
  debit: { type: Number, default: 0 },
  credit: { type: Number, default: 0 },
  narration: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const stockMovementSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  type: { type: String, enum: ['Opening', 'Purchase', 'Sale', 'SalesReturn', 'PurchaseReturn', 'Adjustment'], required: true },
  quantity: { type: Number, required: true },
  referenceNumber: { type: String },
  notes: { type: String },
  date: { type: Date, default: Date.now }
});

const employeeSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String },
  address: { type: String },
  designation: { type: String, required: true },
  salary: { type: Number, required: true },
  joiningDate: { type: Date, default: Date.now },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' }
});

const salarySchema = new mongoose.Schema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  employeeName: { type: String, required: true },
  month: { type: String, required: true },
  basicSalary: { type: Number, required: true },
  allowances: { type: Number, default: 0 },
  deductions: { type: Number, default: 0 },
  netPayable: { type: Number, required: true },
  status: { type: String, enum: ['Paid', 'Pending'], default: 'Pending' },
  paymentDate: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

const gstFilingSchema = new mongoose.Schema({
  returnType: { type: String, enum: ['GSTR-1', 'GSTR-3B', 'GSTR-9'], default: 'GSTR-3B' },
  period: { type: String, required: true },
  taxableValue: { type: Number, default: 0 },
  outputTax: { type: Number, default: 0 },
  inputTaxCredit: { type: Number, default: 0 },
  netPayable: { type: Number, default: 0 },
  status: { type: String, enum: ['Pending', 'Filed', 'Paid'], default: 'Pending' },
  arnNumber: { type: String },
  filedDate: { type: Date },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const DEFAULT_SETTINGS = {
  businessName: 'My Enterprise India Pvt Ltd',
  tagline: 'Wholesale & Retail ERP Solution',
  phone: '+91 98765 43210',
  email: 'support@bizerppro.in',
  address: '104, Commercial Plaza, MG Road, Mumbai',
  state: 'Maharashtra',
  pinCode: '400001',
  gstin: '27AABCU9603R1ZN',
  invoicePrefix: 'INV-2026-',
  currencySymbol: '₹',
  financialYear: '2026-2027',
  invoiceFooter: 'Thank you for your business! Goods once sold will not be taken back.'
};

const settingsSchema = new mongoose.Schema({
  businessName: { type: String, default: DEFAULT_SETTINGS.businessName },
  tagline: { type: String, default: DEFAULT_SETTINGS.tagline },
  phone: { type: String, default: DEFAULT_SETTINGS.phone },
  email: { type: String, default: DEFAULT_SETTINGS.email },
  address: { type: String, default: DEFAULT_SETTINGS.address },
  state: { type: String, default: DEFAULT_SETTINGS.state },
  pinCode: { type: String, default: DEFAULT_SETTINGS.pinCode },
  gstin: { type: String, default: DEFAULT_SETTINGS.gstin },
  invoicePrefix: { type: String, default: DEFAULT_SETTINGS.invoicePrefix },
  currencySymbol: { type: String, default: DEFAULT_SETTINGS.currencySymbol },
  financialYear: { type: String, default: DEFAULT_SETTINGS.financialYear },
  invoiceFooter: { type: String, default: DEFAULT_SETTINGS.invoiceFooter }
});

const vehicleDocumentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    category: { type: String, default: 'Other' },
    fileName: { type: String, required: true },
    fileType: { type: String, default: 'application/octet-stream' },
    fileSize: { type: Number, default: 0 },
    dataUrl: { type: String, required: true },
    expiryDate: { type: String },
    notes: { type: String },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const vehicleSchema = new mongoose.Schema({
  registrationNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  vehicleName: { type: String, required: true, trim: true },
  make: { type: String, trim: true },
  vehicleType: {
    type: String,
    enum: ['Truck', 'Mini Truck / Tempo', 'Delivery Van', 'Pickup', 'Car', 'Two-Wheeler', 'Heavy Trailer'],
    default: 'Delivery Van'
  },
  fuelType: {
    type: String,
    enum: ['Diesel', 'Petrol', 'CNG', 'Electric', 'Hybrid'],
    default: 'Diesel'
  },
  year: { type: Number },
  color: { type: String },
  loadCapacity: { type: String },
  status: {
    type: String,
    enum: ['Active', 'On Trip', 'Under Maintenance', 'Idle', 'Inactive'],
    default: 'Active'
  },
  driverName: { type: String },
  driverPhone: { type: String },
  currentLocation: { type: String },
  odometerKm: { type: Number, default: 0 },
  rcNumber: { type: String },
  chassisNumber: { type: String },
  engineNumber: { type: String },
  insuranceProvider: { type: String },
  insurancePolicyNumber: { type: String },
  insuranceExpiry: { type: String },
  pucExpiry: { type: String },
  permitExpiry: { type: String },
  fitnessExpiry: { type: String },
  lastServiceDate: { type: String },
  nextServiceDate: { type: String },
  purchaseDate: { type: String },
  photoUrl: { type: String },
  documents: [vehicleDocumentSchema],
  notes: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Compile Models
const User = mongoose.model('User', userSchema);
const AuditLog = mongoose.model('AuditLog', auditLogSchema);
const Customer = mongoose.model('Customer', customerSchema);
const Supplier = mongoose.model('Supplier', supplierSchema);
const Category = mongoose.model('Category', categorySchema);
const Brand = mongoose.model('Brand', brandSchema);
const Product = mongoose.model('Product', productSchema);
const Service = mongoose.model('Service', serviceSchema);
const Sale = mongoose.model('Sale', saleSchema);
const Purchase = mongoose.model('Purchase', purchaseSchema);
const Payment = mongoose.model('Payment', paymentSchema);
const Expense = mongoose.model('Expense', expenseSchema);
const Income = mongoose.model('Income', incomeSchema);
const Account = mongoose.model('Account', accountSchema);
const CashTransaction = mongoose.model('CashTransaction', cashTransactionSchema);
const GeneralLedger = mongoose.model('GeneralLedger', generalLedgerSchema);
const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
const Employee = mongoose.model('Employee', employeeSchema);
const Salary = mongoose.model('Salary', salarySchema);
const GstFiling = mongoose.model('GstFiling', gstFilingSchema);
const Settings = mongoose.model('Settings', settingsSchema);
const Vehicle = mongoose.model('Vehicle', vehicleSchema);

// ----------------------------------------------------
// Helpers: Unique Number Generator & Accounting Service
// ----------------------------------------------------
async function generateSequenceNumber(Model: any, field: string, prefix: string): Promise<string> {
  const latest = await Model.findOne({ [field]: new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\d+$`) })
    .sort({ [field]: -1 })
    .lean();
  let nextNum = 1;
  if (latest && latest[field]) {
    const suffix = String(latest[field]).slice(prefix.length);
    const parsed = parseInt(suffix, 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }
  let candidate = `${prefix}${String(nextNum).padStart(4, '0')}`;
  while (await Model.exists({ [field]: candidate })) {
    nextNum += 1;
    candidate = `${prefix}${String(nextNum).padStart(4, '0')}`;
  }
  return candidate;
}

function randomCode(prefix: string): string {
  return `${prefix}-${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 89)}`;
}

async function resolveAccountForMethod(paymentMethod: string) {
  if (paymentMethod === 'Cash') {
    return (await Account.findOne({ name: 'Cash in Hand' })) || (await Account.findOne({ accountType: 'Cash' }));
  }
  if (paymentMethod === 'UPI' || paymentMethod === 'Google Pay' || paymentMethod === 'PhonePe') {
    return (
      (await Account.findOne({ accountType: 'UPI' })) ||
      (await Account.findOne({ accountType: 'Bank' })) ||
      (await Account.findOne())
    );
  }
  return (await Account.findOne({ accountType: 'Bank' })) || (await Account.findOne());
}

class AccountingService {
  static async recordTransaction(
    voucherNumber: string,
    voucherType: any,
    entries: Array<{ accountHead: string; debit: number; credit: number }>,
    narration: string
  ) {
    for (const entry of entries) {
      await GeneralLedger.create({
        voucherNumber,
        voucherType,
        accountHead: entry.accountHead,
        debit: entry.debit,
        credit: entry.credit,
        narration
      });
    }
  }

  static async recordCashTransaction(
    accountId: string,
    accountName: string,
    type: 'CashIn' | 'CashOut' | 'Transfer',
    amount: number,
    referenceId: string,
    description: string
  ) {
    const txnNo = randomCode('TXN');
    const created = await CashTransaction.create({
      transactionNumber: txnNo,
      accountId,
      accountName,
      type,
      amount,
      referenceId,
      description
    });
    const delta = type === 'CashIn' ? amount : -amount;
    await Account.findByIdAndUpdate(accountId, { $inc: { balance: delta } });
    return created;
  }
}

// ----------------------------------------------------
// Audit Logging Helper
// ----------------------------------------------------
async function logAudit(
  req: Request,
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT',
  collectionName: string,
  recordId?: string,
  details?: any
) {
  try {
    const user = (req as any).user;
    const xForwarded = req.headers['x-forwarded-for'];
    const ip = Array.isArray(xForwarded) ? xForwarded[0] : (xForwarded || req.ip || '127.0.0.1');

    await AuditLog.create({
      userId: user?.userId || null,
      userName: user?.name || 'System / Guest',
      action,
      collectionName,
      recordId: recordId || '',
      details: details || {},
      ipAddress: ip
    });
  } catch (err) {
    console.error('AuditLog error:', err);
  }
}

// ----------------------------------------------------
// Authentication Middleware
// ----------------------------------------------------
function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired access token' });
    (req as any).user = user;
    next();
  });
}

// ----------------------------------------------------
// Seed Initial Data
// ----------------------------------------------------
async function seedDatabase(forceReset = false) {
  if (forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Account.deleteMany({}),
      Settings.deleteMany({}),
      Category.deleteMany({}),
      Brand.deleteMany({}),
      Customer.deleteMany({}),
      Supplier.deleteMany({}),
      Product.deleteMany({}),
      Service.deleteMany({}),
      Sale.deleteMany({}),
      Purchase.deleteMany({}),
      Payment.deleteMany({}),
      Expense.deleteMany({}),
      Income.deleteMany({}),
      CashTransaction.deleteMany({}),
      GeneralLedger.deleteMany({}),
      StockMovement.deleteMany({}),
      Employee.deleteMany({}),
      Salary.deleteMany({}),
      GstFiling.deleteMany({}),
      Vehicle.deleteMany({}),
      AuditLog.deleteMany({})
    ]);
  }

  const userCount = await User.countDocuments();
  if (userCount === 0 || forceReset) {
    const daysAgo = (n: number) => new Date(Date.now() - n * 86400000);
    const makeDate = (year: number, month: number, day: number) => new Date(year, month - 1, day, 11, 30);

    const adminPass = await bcrypt.hash('admin123', 10);
    const staffPass = await bcrypt.hash('user123', 10);
    await User.create([
      { name: 'Super Admin', email: 'admin@bizerppro.in', password: adminPass, role: 'Business Owner', permissions: ['ALL'], isActive: true },
      { name: 'Priya Sharma', email: 'priya@bizerppro.in', password: staffPass, role: 'Accountant', permissions: ['ALL'], isActive: true },
      { name: 'Arjun Deshmukh', email: 'arjun@bizerppro.in', password: staffPass, role: 'Manager', permissions: ['ALL'], isActive: true },
      { name: 'Sneha Kulkarni', email: 'sneha@bizerppro.in', password: staffPass, role: 'Sales Staff', permissions: ['ALL'], isActive: true }
    ]);

    const [cashAcc, bankAcc, iciciAcc, upiAcc] = await Account.create([
      { name: 'Cash in Hand', accountType: 'Cash', balance: 84500 },
      { name: 'HDFC Current Account', accountType: 'Bank', accountNumber: '50200012345678', bankName: 'HDFC Bank', ifscCode: 'HDFC0001234', balance: 485200 },
      { name: 'ICICI Business Savings', accountType: 'Bank', accountNumber: '004205009871', bankName: 'ICICI Bank', ifscCode: 'ICIC0000042', balance: 192500 },
      { name: 'UPI / Google Pay', accountType: 'UPI', accountNumber: 'bizerppro@okhdfcbank', balance: 46800 }
    ]);

    await Settings.create({});

    await Category.create([
      { name: 'Electronics', description: 'Computers, Monitors, Peripherals' },
      { name: 'Networking', description: 'Routers, Switches, Cables' },
      { name: 'Office Supplies', description: 'Printers, Toners, Stationery' },
      { name: 'Accessories', description: 'Hubs, Docks, Stands, Bags' },
      { name: 'Power & Backup', description: 'UPS, Surge Protectors, Inverters' }
    ]);

    await Brand.create([
      { name: 'Dell', description: 'Enterprise computing' },
      { name: 'Samsung', description: 'Displays & SSD storage' },
      { name: 'HP', description: 'Printers & business hardware' },
      { name: 'Logitech', description: 'Office peripherals' },
      { name: 'TP-Link', description: 'Networking hardware' },
      { name: 'APC', description: 'Power backup solutions' }
    ]);

    const [cust1, cust2, cust3, cust4, cust5, cust6, cust7, cust8] = await Customer.create([
      { name: 'Rahul Traders', phone: '9876543210', email: 'rahul@traders.in', address: 'Shop 12, Market Yard', city: 'Pune', state: 'Maharashtra', pinCode: '411001', gstin: '27AAAAA0000A1Z5', openingBalance: 0, currentBalance: 14500, customerType: 'Wholesale' },
      { name: 'Mehta Digital Solutions', phone: '9820112233', email: 'billing@mehtadigital.in', address: '205 Tech Park, Andheri East', city: 'Mumbai', state: 'Maharashtra', pinCode: '400069', gstin: '27AABCM1234F1Z8', openingBalance: 0, currentBalance: 0, customerType: 'Distributor' },
      { name: 'Shree Ganesh Enterprises', phone: '9765001122', email: 'accounts@shreeganesh.in', address: 'Plot 8, Satpur MIDC', city: 'Nashik', state: 'Maharashtra', pinCode: '422007', gstin: '27AAECS4455K1Z2', openingBalance: 5000, currentBalance: 22800, customerType: 'Wholesale' },
      { name: 'Kiran Retail Mart', phone: '9890123456', email: 'kiran.mart@gmail.com', address: 'MG Road, Camp', city: 'Bengaluru', state: 'Karnataka', pinCode: '560001', gstin: '29AABCK9911M1Z4', openingBalance: 0, currentBalance: 6400, customerType: 'Retail' },
      { name: 'Patel Tech Distributors', phone: '9825098250', email: 'orders@pateltech.in', address: 'CG Road, Navrangpura', city: 'Ahmedabad', state: 'Gujarat', pinCode: '380009', gstin: '24AAACP7788N1Z6', openingBalance: 0, currentBalance: 0, customerType: 'Distributor' },
      { name: 'Vikas Office Systems', phone: '9811223344', email: 'vikas@officesys.in', address: 'Nehru Place, Block B', city: 'New Delhi', state: 'Delhi', pinCode: '110019', gstin: '07AABCV3322P1Z1', openingBalance: 0, currentBalance: 18900, customerType: 'Wholesale' },
      { name: 'Ananya Studio & Print', phone: '9922334455', email: 'hello@ananyastudio.in', address: 'FC Road, Deccan', city: 'Pune', state: 'Maharashtra', pinCode: '411004', gstin: '', openingBalance: 0, currentBalance: 0, customerType: 'Retail' },
      { name: 'Deccan Logistics Hub', phone: '9849011223', email: 'finance@deccanlogistics.in', address: 'Hitech City, Phase 2', city: 'Hyderabad', state: 'Telangana', pinCode: '500081', gstin: '36AABCD8899Q1Z3', openingBalance: 0, currentBalance: 9200, customerType: 'Distributor' }
    ]);

    const [supp1, supp2, supp3, supp4, supp5, supp6] = await Supplier.create([
      { name: 'Apex Distributors', phone: '9123456789', email: 'sales@apexdist.in', address: 'Plot 44, MIDC Industrial Area', state: 'Maharashtra', gstin: '27BBBBB1111B1Z2', openingBalance: 0, currentBalance: 18500 },
      { name: 'Vertex Tech Imports', phone: '9898765432', email: 'orders@vertextech.in', address: 'Bandra Kurla Complex', state: 'Maharashtra', gstin: '27CCCVT2222C1Z9', openingBalance: 0, currentBalance: 0 },
      { name: 'Global Micro Components', phone: '9845012345', email: 'supply@globalmicro.in', address: 'Electronic City Phase 1', state: 'Karnataka', gstin: '29AABCG5566D1Z7', openingBalance: 0, currentBalance: 24000 },
      { name: 'Surya Office Wholesale', phone: '9826054321', email: 'billing@suryaoffice.in', address: 'Lamington Road', state: 'Maharashtra', gstin: '27AAACS6677E1Z5', openingBalance: 0, currentBalance: 7200 },
      { name: 'NetLink India Pvt Ltd', phone: '9810987654', email: 'sales@netlinkindia.in', address: 'Okhla Industrial Estate', state: 'Delhi', gstin: '07AABCN1122F1Z3', openingBalance: 0, currentBalance: 0 },
      { name: 'PowerGrid Backup Systems', phone: '9825112233', email: 'support@powergrid.in', address: 'GIDC Vatva', state: 'Gujarat', gstin: '24AAACP9988G1Z1', openingBalance: 0, currentBalance: 11400 }
    ]);

    const [prod1, prod2, prod3, prod4, prod5, prod6, prod7, prod8, prod9, prod10] = await Product.create([
      { name: 'Wireless Bluetooth Keyboard', code: 'PRD-001', barcode: '8901234567890', category: 'Electronics', brand: 'Dell', description: 'Ergonomic dual-mode wireless keyboard', purchasePrice: 800, sellingPrice: 1299, wholesalePrice: 1100, unit: 'Pcs', openingStock: 60, currentStock: 42, minimumStock: 10, gstRate: 18, hsnCode: '8471', supplierId: supp1._id },
      { name: '24" Full HD IPS Business Monitor', code: 'PRD-002', barcode: '8901234567891', category: 'Electronics', brand: 'Samsung', description: '75Hz borderless HDMI/DP display', purchasePrice: 7800, sellingPrice: 10500, wholesalePrice: 9600, unit: 'Pcs', openingStock: 15, currentStock: 3, minimumStock: 5, gstRate: 18, hsnCode: '8528', supplierId: supp2._id },
      { name: 'LaserJet Pro Toner Cartridge 88A', code: 'PRD-003', barcode: '8901234567892', category: 'Office Supplies', brand: 'HP', description: 'High-yield black laser toner', purchasePrice: 1450, sellingPrice: 2150, wholesalePrice: 1900, unit: 'Pcs', openingStock: 40, currentStock: 26, minimumStock: 8, gstRate: 12, hsnCode: '8443', supplierId: supp4._id },
      { name: 'Ergonomic Wireless Mouse M331', code: 'PRD-004', barcode: '8901234567893', category: 'Accessories', brand: 'Logitech', description: 'Silent click optical wireless mouse', purchasePrice: 520, sellingPrice: 899, wholesalePrice: 750, unit: 'Pcs', openingStock: 80, currentStock: 58, minimumStock: 15, gstRate: 18, hsnCode: '8471', supplierId: supp1._id },
      { name: 'Gigabit 8-Port Managed Switch', code: 'PRD-005', barcode: '8901234567894', category: 'Networking', brand: 'TP-Link', description: 'Metal chassis desktop rack switch', purchasePrice: 1650, sellingPrice: 2499, wholesalePrice: 2200, unit: 'Pcs', openingStock: 25, currentStock: 4, minimumStock: 6, gstRate: 18, hsnCode: '8517', supplierId: supp5._id },
      { name: '1TB NVMe Gen4 SSD Drive', code: 'PRD-006', barcode: '8901234567895', category: 'Electronics', brand: 'Samsung', description: 'High-speed internal M.2 solid state drive', purchasePrice: 4900, sellingPrice: 6850, wholesalePrice: 6200, unit: 'Pcs', openingStock: 30, currentStock: 19, minimumStock: 6, gstRate: 18, hsnCode: '8471', supplierId: supp3._id },
      { name: '600VA Line-Interactive UPS', code: 'PRD-007', barcode: '8901234567896', category: 'Power & Backup', brand: 'APC', description: 'Desktop battery backup with AVR', purchasePrice: 2300, sellingPrice: 3250, wholesalePrice: 2950, unit: 'Pcs', openingStock: 20, currentStock: 2, minimumStock: 5, gstRate: 18, hsnCode: '8504', supplierId: supp6._id },
      { name: 'USB-C 7-in-1 Multiport Hub', code: 'PRD-008', barcode: '8901234567897', category: 'Accessories', brand: 'Dell', description: 'HDMI 4K, PD 100W, Gigabit LAN, SD', purchasePrice: 1200, sellingPrice: 1999, wholesalePrice: 1750, unit: 'Pcs', openingStock: 45, currentStock: 31, minimumStock: 10, gstRate: 18, hsnCode: '8544', supplierId: supp2._id },
      { name: 'A4 Copier Paper Box (5 Reams)', code: 'PRD-009', barcode: '8901234567898', category: 'Office Supplies', brand: 'HP', description: '75 GSM bright white office paper', purchasePrice: 1100, sellingPrice: 1480, wholesalePrice: 1350, unit: 'Boxes', openingStock: 50, currentStock: 37, minimumStock: 10, gstRate: 12, hsnCode: '4802', supplierId: supp4._id },
      { name: 'Dual-Band Wi-Fi 6 Business Router', code: 'PRD-010', barcode: '8901234567899', category: 'Networking', brand: 'TP-Link', description: 'AX3000 Gigabit enterprise router', purchasePrice: 3100, sellingPrice: 4450, wholesalePrice: 4000, unit: 'Pcs', openingStock: 18, currentStock: 12, minimumStock: 4, gstRate: 18, hsnCode: '8517', supplierId: supp5._id }
    ]);

    const [srv1, srv2, srv3] = await Service.create([
      { name: 'Computer Annual Maintenance (AMC)', code: 'SRV-001', description: 'Yearly hardware, OS, and preventive support per workstation', price: 5000, gstRate: 18, category: 'IT Services' },
      { name: 'Office Network Setup & Audit', code: 'SRV-002', description: 'Structured LAN cabling, Wi-Fi tuning & firewall hardening', price: 8500, gstRate: 18, category: 'Networking' },
      { name: 'Cloud Backup & Server Migration', code: 'SRV-003', description: 'Automated daily encrypted backup configuration', price: 12000, gstRate: 18, category: 'Cloud & IT' },
      { name: 'ERP & GST Billing Staff Training', code: 'SRV-004', description: 'Full-day hands-on onboarding workshop for accounting staff', price: 6500, gstRate: 18, category: 'Consulting' },
      { name: 'Printer & Toner Preventive Servicing', code: 'SRV-005', description: 'Laser printer drum cleaning and roller calibration', price: 1200, gstRate: 18, category: 'Maintenance' },
      { name: 'On-Site Hardware Diagnostic Visit', code: 'SRV-006', description: 'Same-day technician visit within city limits', price: 950, gstRate: 18, category: 'Support' }
    ]);

    const seededSales = await Sale.create([
      {
        invoiceNumber: 'INV-2026-0001', invoiceDate: makeDate(2026, 7, 14), customerId: cust5._id, customerName: cust5.name, customerGstin: cust5.gstin,
        items: [{ productId: prod6._id, itemType: 'Product', itemName: prod6.name, hsnCode: prod6.hsnCode, quantity: 5, unit: 'Pcs', price: 6850, discount: 0, gstRate: 18, taxableAmount: 34250, cgst: 3082.5, sgst: 3082.5, igst: 0, totalAmount: 40415 }],
        subtotal: 34250, totalDiscount: 0, totalTax: 6165, cgstTotal: 3082.5, sgstTotal: 3082.5, igstTotal: 0,
        grandTotal: 40415, amountPaid: 40415, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Dispatched via BlueDart', createdBy: 'Super Admin'
      },
      {
        invoiceNumber: 'INV-2026-0002', invoiceDate: makeDate(2026, 8, 19), customerId: cust2._id, customerName: cust2.name, customerGstin: cust2.gstin,
        items: [
          { productId: prod2._id, itemType: 'Product', itemName: prod2.name, hsnCode: prod2.hsnCode, quantity: 4, unit: 'Pcs', price: 10500, discount: 1000, gstRate: 18, taxableAmount: 41000, cgst: 3690, sgst: 3690, igst: 0, totalAmount: 48380 },
          { serviceId: srv2._id, itemType: 'Service', itemName: srv2.name, hsnCode: '9987', quantity: 1, unit: 'Nos', price: 8500, discount: 0, gstRate: 18, taxableAmount: 8500, cgst: 765, sgst: 765, igst: 0, totalAmount: 10030 }
        ],
        subtotal: 49500, totalDiscount: 1000, totalTax: 8910, cgstTotal: 4455, sgstTotal: 4455, igstTotal: 0,
        grandTotal: 58410, amountPaid: 58410, balanceDue: 0, paymentMethod: 'UPI', paymentStatus: 'Paid', notes: 'Complete workstation rollout', createdBy: 'Super Admin'
      },
      {
        invoiceNumber: 'INV-2026-0003', invoiceDate: makeDate(2026, 9, 11), customerId: cust3._id, customerName: cust3.name, customerGstin: cust3.gstin,
        items: [{ productId: prod10._id, itemType: 'Product', itemName: prod10.name, hsnCode: prod10.hsnCode, quantity: 6, unit: 'Pcs', price: 4450, discount: 0, gstRate: 18, taxableAmount: 26700, cgst: 2403, sgst: 2403, igst: 0, totalAmount: 31506 }],
        subtotal: 26700, totalDiscount: 0, totalTax: 4806, cgstTotal: 2403, sgstTotal: 2403, igstTotal: 0,
        grandTotal: 31506, amountPaid: 8706, balanceDue: 22800, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Balance due within 30 days', createdBy: 'Arjun Deshmukh'
      },
      {
        invoiceNumber: 'INV-2026-0004', invoiceDate: makeDate(2026, 10, 8), customerId: cust1._id, customerName: cust1.name, customerGstin: cust1.gstin,
        items: [
          { productId: prod1._id, itemType: 'Product', itemName: prod1.name, hsnCode: prod1.hsnCode, quantity: 12, unit: 'Pcs', price: 1299, discount: 0, gstRate: 18, taxableAmount: 15588, cgst: 1402.92, sgst: 1402.92, igst: 0, totalAmount: 18393.84 },
          { productId: prod4._id, itemType: 'Product', itemName: prod4.name, hsnCode: prod4.hsnCode, quantity: 15, unit: 'Pcs', price: 899, discount: 0, gstRate: 18, taxableAmount: 13485, cgst: 1213.65, sgst: 1213.65, igst: 0, totalAmount: 15912.3 }
        ],
        subtotal: 29073, totalDiscount: 0, totalTax: 5233.14, cgstTotal: 2616.57, sgstTotal: 2616.57, igstTotal: 0,
        grandTotal: 34306.14, amountPaid: 19806.14, balanceDue: 14500, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Festive wholesale lot', createdBy: 'Super Admin'
      },
      {
        invoiceNumber: 'INV-2026-0005', invoiceDate: makeDate(2026, 10, 25), customerId: cust7._id, customerName: cust7.name, customerGstin: cust7.gstin,
        items: [
          { productId: prod3._id, itemType: 'Product', itemName: prod3.name, hsnCode: prod3.hsnCode, quantity: 8, unit: 'Pcs', price: 2150, discount: 0, gstRate: 12, taxableAmount: 17200, cgst: 1032, sgst: 1032, igst: 0, totalAmount: 19264 },
          { productId: prod9._id, itemType: 'Product', itemName: prod9.name, hsnCode: prod9.hsnCode, quantity: 10, unit: 'Boxes', price: 1480, discount: 0, gstRate: 12, taxableAmount: 14800, cgst: 888, sgst: 888, igst: 0, totalAmount: 16576 }
        ],
        subtotal: 32000, totalDiscount: 0, totalTax: 3840, cgstTotal: 1920, sgstTotal: 1920, igstTotal: 0,
        grandTotal: 35840, amountPaid: 35840, balanceDue: 0, paymentMethod: 'Cash', paymentStatus: 'Paid', notes: 'Paid in full on delivery', createdBy: 'Sneha Kulkarni'
      },
      {
        invoiceNumber: 'INV-2026-0006', invoiceDate: makeDate(2026, 11, 9), customerId: cust6._id, customerName: cust6.name, customerGstin: cust6.gstin,
        items: [
          { productId: prod5._id, itemType: 'Product', itemName: prod5.name, hsnCode: prod5.hsnCode, quantity: 8, unit: 'Pcs', price: 2499, discount: 0, gstRate: 18, taxableAmount: 19992, cgst: 1799.28, sgst: 1799.28, igst: 0, totalAmount: 23590.56 },
          { serviceId: srv3._id, itemType: 'Service', itemName: srv3.name, hsnCode: '9987', quantity: 1, unit: 'Nos', price: 12000, discount: 0, gstRate: 18, taxableAmount: 12000, cgst: 1080, sgst: 1080, igst: 0, totalAmount: 14160 }
        ],
        subtotal: 31992, totalDiscount: 0, totalTax: 5758.56, cgstTotal: 2879.28, sgstTotal: 2879.28, igstTotal: 0,
        grandTotal: 37750.56, amountPaid: 18850.56, balanceDue: 18900, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: '50% advance received', createdBy: 'Priya Sharma'
      },
      {
        invoiceNumber: 'INV-2026-0007', invoiceDate: makeDate(2026, 11, 24), customerId: cust4._id, customerName: cust4.name, customerGstin: cust4.gstin,
        items: [{ productId: prod7._id, itemType: 'Product', itemName: prod7.name, hsnCode: prod7.hsnCode, quantity: 6, unit: 'Pcs', price: 3250, discount: 0, gstRate: 18, taxableAmount: 19500, cgst: 1755, sgst: 1755, igst: 0, totalAmount: 23010 }],
        subtotal: 19500, totalDiscount: 0, totalTax: 3510, cgstTotal: 1755, sgstTotal: 1755, igstTotal: 0,
        grandTotal: 23010, amountPaid: 16610, balanceDue: 6400, paymentMethod: 'UPI', paymentStatus: 'Partial', notes: 'UPI installment settled', createdBy: 'Super Admin'
      },
      {
        invoiceNumber: 'INV-2026-0008', invoiceDate: makeDate(2026, 12, 1), customerId: cust8._id, customerName: cust8.name, customerGstin: cust8.gstin,
        items: [
          { productId: prod8._id, itemType: 'Product', itemName: prod8.name, hsnCode: prod8.hsnCode, quantity: 10, unit: 'Pcs', price: 1999, discount: 0, gstRate: 18, taxableAmount: 19990, cgst: 1799.1, sgst: 1799.1, igst: 0, totalAmount: 23588.2 },
          { serviceId: srv1._id, itemType: 'Service', itemName: srv1.name, hsnCode: '9987', quantity: 3, unit: 'Nos', price: 5000, discount: 0, gstRate: 18, taxableAmount: 15000, cgst: 1350, sgst: 1350, igst: 0, totalAmount: 17700 }
        ],
        subtotal: 34990, totalDiscount: 0, totalTax: 6298.2, cgstTotal: 3149.1, sgstTotal: 3149.1, igstTotal: 0,
        grandTotal: 41288.2, amountPaid: 0, balanceDue: 41288.2, paymentMethod: 'Credit', paymentStatus: 'Unpaid', notes: 'Net 15 Corporate PO #DLH-884', createdBy: 'Super Admin'
      }
    ]);

    await Purchase.create([
      {
        purchaseInvoiceNumber: 'PUR-2026-0001', supplierId: supp1._id, supplierName: supp1.name, supplierBillNumber: 'APX-26-441', purchaseDate: makeDate(2026, 8, 5),
        items: [
          { productId: prod1._id, itemName: prod1.name, hsnCode: prod1.hsnCode, quantity: 30, purchaseRate: 800, discount: 0, gstRate: 18, taxableAmount: 24000, totalAmount: 28320 },
          { productId: prod4._id, itemName: prod4.name, hsnCode: prod4.hsnCode, quantity: 40, purchaseRate: 520, discount: 0, gstRate: 18, taxableAmount: 20800, totalAmount: 24544 }
        ],
        subtotal: 44800, totalTax: 8064, additionalCharges: 0, grandTotal: 52864, amountPaid: 34364, balanceDue: 18500, paymentMethod: 'Bank Transfer', paymentStatus: 'Partial', notes: 'Balance payable end of quarter'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0002', supplierId: supp2._id, supplierName: supp2.name, supplierBillNumber: 'VTX-9012', purchaseDate: makeDate(2026, 9, 2),
        items: [{ productId: prod2._id, itemName: prod2.name, hsnCode: prod2.hsnCode, quantity: 6, purchaseRate: 7800, discount: 0, gstRate: 18, taxableAmount: 46800, totalAmount: 55224 }],
        subtotal: 46800, totalTax: 8424, additionalCharges: 500, grandTotal: 55724, amountPaid: 55724, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Settled via RTGS'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0003', supplierId: supp3._id, supplierName: supp3.name, supplierBillNumber: 'GMC-2026-88', purchaseDate: makeDate(2026, 10, 12),
        items: [{ productId: prod6._id, itemName: prod6.name, hsnCode: prod6.hsnCode, quantity: 10, purchaseRate: 4900, discount: 0, gstRate: 18, taxableAmount: 49000, totalAmount: 57820 }],
        subtotal: 49000, totalTax: 8820, additionalCharges: 0, grandTotal: 57820, amountPaid: 33820, balanceDue: 24000, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: '30-day credit window'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0004', supplierId: supp4._id, supplierName: supp4.name, supplierBillNumber: 'SOW-512', purchaseDate: makeDate(2026, 11, 3),
        items: [
          { productId: prod3._id, itemName: prod3.name, hsnCode: prod3.hsnCode, quantity: 15, purchaseRate: 1450, discount: 0, gstRate: 12, taxableAmount: 21750, totalAmount: 24360 },
          { productId: prod9._id, itemName: prod9.name, hsnCode: prod9.hsnCode, quantity: 20, purchaseRate: 1100, discount: 0, gstRate: 12, taxableAmount: 22000, totalAmount: 24640 }
        ],
        subtotal: 43750, totalTax: 5250, additionalCharges: 0, grandTotal: 49000, amountPaid: 41800, balanceDue: 7200, paymentMethod: 'UPI', paymentStatus: 'Partial', notes: 'Paper & toner restock'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0005', supplierId: supp5._id, supplierName: supp5.name, supplierBillNumber: 'NLI-7740', purchaseDate: makeDate(2026, 11, 18),
        items: [{ productId: prod10._id, itemName: prod10.name, hsnCode: prod10.hsnCode, quantity: 8, purchaseRate: 3100, discount: 0, gstRate: 18, taxableAmount: 24800, totalAmount: 29264 }],
        subtotal: 24800, totalTax: 4464, additionalCharges: 0, grandTotal: 29264, amountPaid: 29264, balanceDue: 0, paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', notes: 'Immediate payment discount applied'
      },
      {
        purchaseInvoiceNumber: 'PUR-2026-0006', supplierId: supp6._id, supplierName: supp6.name, supplierBillNumber: 'PGB-310', purchaseDate: makeDate(2026, 11, 29),
        items: [{ productId: prod7._id, itemName: prod7.name, hsnCode: prod7.hsnCode, quantity: 5, purchaseRate: 2300, discount: 0, gstRate: 18, taxableAmount: 11500, totalAmount: 13570 }],
        subtotal: 11500, totalTax: 2070, additionalCharges: 0, grandTotal: 13570, amountPaid: 2170, balanceDue: 11400, paymentMethod: 'Credit', paymentStatus: 'Partial', notes: 'Pending testing confirmation'
      }
    ]);

    await Payment.create([
      { paymentNumber: 'PAY-202601', type: 'CustomerCollection', partyId: cust5._id, partyName: cust5.name, amount: 40415, paymentMethod: 'Bank Transfer', referenceNumber: 'NEFT88234101', paymentDate: daysAgo(35), notes: 'Full settlement INV-2026-0001' },
      { paymentNumber: 'PAY-202602', type: 'CustomerCollection', partyId: cust2._id, partyName: cust2.name, amount: 58410, paymentMethod: 'UPI', referenceNumber: 'UPI442019881', paymentDate: daysAgo(28), notes: 'Instant UPI settlement' },
      { paymentNumber: 'PAY-202603', type: 'SupplierPayment', partyId: supp2._id, partyName: supp2.name, amount: 55724, paymentMethod: 'Bank Transfer', referenceNumber: 'RTGS00912442', paymentDate: daysAgo(22), notes: 'Against PUR-2026-0002' },
      { paymentNumber: 'PAY-202604', type: 'CustomerCollection', partyId: cust1._id, partyName: cust1.name, amount: 19806.14, paymentMethod: 'Bank Transfer', referenceNumber: 'IMPS55210044', paymentDate: daysAgo(16), notes: 'Part payment INV-2026-0004' },
      { paymentNumber: 'PAY-202605', type: 'SupplierPayment', partyId: supp1._id, partyName: supp1.name, amount: 34364, paymentMethod: 'Cheque', referenceNumber: 'CHQ-004819', paymentDate: daysAgo(12), notes: 'HDFC Cheque cleared' },
      { paymentNumber: 'PAY-202606', type: 'CustomerCollection', partyId: cust7._id, partyName: cust7.name, amount: 35840, paymentMethod: 'Cash', referenceNumber: 'CASH-RC-81', paymentDate: daysAgo(6), notes: 'Counter cash receipt' },
      { paymentNumber: 'PAY-202607', type: 'SupplierPayment', partyId: supp5._id, partyName: supp5.name, amount: 29264, paymentMethod: 'Bank Transfer', referenceNumber: 'NEFT99102218', paymentDate: daysAgo(2), notes: 'Router batch payment' }
    ]);

    await Expense.create([
      { expenseNumber: 'EXP-2601', category: 'Rent', description: 'Monthly commercial office & godown lease', amount: 24000, date: daysAgo(27), paymentAccount: 'HDFC Current Account', paymentMethod: 'Bank Transfer', referenceNumber: 'RENT-NOV26' },
      { expenseNumber: 'EXP-2602', category: 'Electricity', description: 'MSEB commercial power & AC bill', amount: 6850, date: daysAgo(21), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'ELEC-8812' },
      { expenseNumber: 'EXP-2603', category: 'Internet', description: 'Airtel Xstream 300Mbps Business Fiber', amount: 2499, date: daysAgo(18), paymentAccount: 'UPI / Google Pay', paymentMethod: 'UPI', referenceNumber: 'AIR-4410' },
      { expenseNumber: 'EXP-2604', category: 'Transportation', description: 'Local tempo & courier shipping charges', amount: 4320, date: daysAgo(13), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'LOG-109' },
      { expenseNumber: 'EXP-2605', category: 'Marketing', description: 'Google Ads & festive catalog printing', amount: 8500, date: daysAgo(9), paymentAccount: 'HDFC Current Account', paymentMethod: 'Card', referenceNumber: 'MKT-221' },
      { expenseNumber: 'EXP-2606', category: 'Office', description: 'Pantry, tea, water cans & stationery', amount: 3150, date: daysAgo(5), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'OFF-332' },
      { expenseNumber: 'EXP-2607', category: 'Maintenance', description: 'Office AC servicing & CCTV tune-up', amount: 2800, date: daysAgo(2), paymentAccount: 'Cash in Hand', paymentMethod: 'Cash', referenceNumber: 'MNT-044' }
    ]);

    await Income.create([
      { incomeNumber: 'INC-2601', category: 'Commission', description: 'Dell Partner quarterly target incentive', amount: 12500, date: daysAgo(24), paymentAccount: 'HDFC Current Account' },
      { incomeNumber: 'INC-2602', category: 'Service Revenue', description: 'Priority warranty facilitation & RMA fee', amount: 4200, date: daysAgo(15), paymentAccount: 'UPI / Google Pay' },
      { incomeNumber: 'INC-2603', category: 'Interest', description: 'ICICI quarterly business sweep interest', amount: 3850, date: daysAgo(10), paymentAccount: 'ICICI Business Savings' },
      { incomeNumber: 'INC-2604', category: 'Scrap Sales', description: 'Old cardboard packaging & e-waste recycling', amount: 1950, date: daysAgo(4), paymentAccount: 'Cash in Hand' }
    ]);

    await CashTransaction.create([
      { transactionNumber: 'TXN-601001', accountId: bankAcc._id, accountName: bankAcc.name, type: 'CashIn', amount: 40415, referenceId: seededSales[0]._id.toString(), description: 'Collection for Sale INV-2026-0001 (Patel Tech)', date: daysAgo(35) },
      { transactionNumber: 'TXN-601002', accountId: upiAcc._id, accountName: upiAcc.name, type: 'CashIn', amount: 58410, referenceId: seededSales[1]._id.toString(), description: 'UPI receipt for Sale INV-2026-0002 (Mehta Digital)', date: daysAgo(28) },
      { transactionNumber: 'TXN-601003', accountId: bankAcc._id, accountName: bankAcc.name, type: 'CashOut', amount: 24000, description: 'Expense: Rent - Commercial office lease', date: daysAgo(27) },
      { transactionNumber: 'TXN-601004', accountId: bankAcc._id, accountName: bankAcc.name, type: 'CashIn', amount: 12500, description: 'Other Income: Dell Partner incentive', date: daysAgo(24) },
      { transactionNumber: 'TXN-601005', accountId: bankAcc._id, accountName: bankAcc.name, type: 'CashOut', amount: 55724, description: 'Purchase payment to Vertex Tech Imports', date: daysAgo(22) },
      { transactionNumber: 'TXN-601006', accountId: upiAcc._id, accountName: upiAcc.name, type: 'CashOut', amount: 9349, description: 'Utilities: Electricity & Fiber Internet', date: daysAgo(18) },
      { transactionNumber: 'TXN-601007', accountId: iciciAcc._id, accountName: iciciAcc.name, type: 'Transfer', amount: 25000, description: 'Bank sweep transfer from HDFC Current Account', date: daysAgo(14) },
      { transactionNumber: 'TXN-601008', accountId: cashAcc._id, accountName: cashAcc.name, type: 'CashIn', amount: 35840, description: 'Cash Sale INV-2026-0005 (Ananya Studio)', date: daysAgo(6) },
      { transactionNumber: 'TXN-601009', accountId: cashAcc._id, accountName: cashAcc.name, type: 'CashOut', amount: 5950, description: 'Office pantry & AC maintenance cash payout', date: daysAgo(2) }
    ]);

    await GeneralLedger.create([
      { date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'HDFC Current Account', debit: 40415, credit: 0, narration: 'Sales Invoice INV-2026-0001 for Patel Tech' },
      { date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'Sales Revenue', debit: 0, credit: 34250, narration: 'Taxable sales revenue INV-2026-0001' },
      { date: daysAgo(35), voucherNumber: 'INV-2026-0001', voucherType: 'Sale', accountHead: 'Output GST Payable', debit: 0, credit: 6165, narration: 'GST output tax INV-2026-0001' },
      { date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'UPI / Google Pay', debit: 58410, credit: 0, narration: 'Sales Invoice INV-2026-0002 for Mehta Digital' },
      { date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'Sales Revenue', debit: 0, credit: 49500, narration: 'Taxable sales revenue INV-2026-0002' },
      { date: daysAgo(28), voucherNumber: 'INV-2026-0002', voucherType: 'Sale', accountHead: 'Output GST Payable', debit: 0, credit: 8910, narration: 'GST output tax INV-2026-0002' },
      { date: daysAgo(27), voucherNumber: 'EXP-2601', voucherType: 'Expense', accountHead: 'Expense - Rent', debit: 24000, credit: 0, narration: 'Monthly commercial office lease' },
      { date: daysAgo(27), voucherNumber: 'EXP-2601', voucherType: 'Expense', accountHead: 'HDFC Current Account', debit: 0, credit: 24000, narration: 'Bank transfer for rent' },
      { date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'Purchase Inventory', debit: 46800, credit: 0, narration: 'Monitors purchased from Vertex Tech' },
      { date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'Input GST Receivable', debit: 8424, credit: 0, narration: 'ITC on PUR-2026-0002' },
      { date: daysAgo(22), voucherNumber: 'PUR-2026-0002', voucherType: 'Purchase', accountHead: 'HDFC Current Account', debit: 0, credit: 55224, narration: 'RTGS settlement to Vertex Tech' },
      { date: daysAgo(10), voucherNumber: 'JRN-2601', voucherType: 'Journal', accountHead: 'Office Equipment Asset', debit: 15000, credit: 0, narration: 'Capitalized barcode scanner & thermal printer' },
      { date: daysAgo(10), voucherNumber: 'JRN-2601', voucherType: 'Journal', accountHead: 'Owner Capital Account', debit: 0, credit: 15000, narration: 'Owner asset contribution entry' }
    ]);

    await StockMovement.create([
      { productId: prod1._id, productName: prod1.name, type: 'Opening', quantity: 54, referenceNumber: 'OPEN-001', notes: 'FY Opening inventory count', date: daysAgo(60) },
      { productId: prod2._id, productName: prod2.name, type: 'Purchase', quantity: 6, referenceNumber: 'PUR-2026-0002', notes: 'Received from Vertex Tech Imports', date: daysAgo(40) },
      { productId: prod2._id, productName: prod2.name, type: 'Sale', quantity: -4, referenceNumber: 'INV-2026-0002', notes: 'Sold to Mehta Digital Solutions', date: daysAgo(28) },
      { productId: prod1._id, productName: prod1.name, type: 'Sale', quantity: -12, referenceNumber: 'INV-2026-0004', notes: 'Wholesale dispatch to Rahul Traders', date: daysAgo(20) },
      { productId: prod6._id, productName: prod6.name, type: 'Purchase', quantity: 10, referenceNumber: 'PUR-2026-0003', notes: 'Batch received from Global Micro', date: daysAgo(16) },
      { productId: prod3._id, productName: prod3.name, type: 'Sale', quantity: -8, referenceNumber: 'INV-2026-0005', notes: 'Sold to Ananya Studio & Print', date: daysAgo(11) },
      { productId: prod5._id, productName: prod5.name, type: 'Sale', quantity: -8, referenceNumber: 'INV-2026-0006', notes: 'Sold to Vikas Office Systems', date: daysAgo(8) },
      { productId: prod7._id, productName: prod7.name, type: 'Sale', quantity: -6, referenceNumber: 'INV-2026-0007', notes: 'Sold to Kiran Retail Mart', date: daysAgo(5) },
      { productId: prod8._id, productName: prod8.name, type: 'Adjustment', quantity: 2, referenceNumber: 'ADJ-2611', notes: 'Found extra boxed units during rack audit', date: daysAgo(2) }
    ]);

    const [emp1, emp2, emp3, emp4, emp5] = await Employee.create([
      { name: 'Priya Sharma', phone: '9822334455', email: 'priya@bizerppro.in', designation: 'Senior Accounts Manager', salary: 48000, status: 'Active' },
      { name: 'Arjun Deshmukh', phone: '9765432109', email: 'arjun@bizerppro.in', designation: 'Sales & Channel Lead', salary: 38000, status: 'Active' },
      { name: 'Sneha Kulkarni', phone: '9890445566', email: 'sneha@bizerppro.in', designation: 'GST Billing Executive', salary: 26000, status: 'Active' },
      { name: 'Rohan Patil', phone: '9730112244', email: 'rohan@bizerppro.in', designation: 'Inventory & Warehouse Officer', salary: 24000, status: 'Active' },
      { name: 'Amit Joshi', phone: '9850667788', email: 'amit@bizerppro.in', designation: 'Field IT & AMC Technician', salary: 29000, status: 'Active' },
      { name: 'Neha Verma', phone: '9819223344', email: 'neha@bizerppro.in', designation: 'Customer Support Associate', salary: 22000, status: 'Inactive' }
    ]);

    await Salary.create([
      { employeeId: emp1._id, employeeName: emp1.name, month: '2026-11', basicSalary: 48000, allowances: 4000, deductions: 1800, netPayable: 50200, status: 'Paid', paymentDate: daysAgo(5) },
      { employeeId: emp2._id, employeeName: emp2.name, month: '2026-11', basicSalary: 38000, allowances: 5500, deductions: 1200, netPayable: 42300, status: 'Paid', paymentDate: daysAgo(5) },
      { employeeId: emp3._id, employeeName: emp3.name, month: '2026-11', basicSalary: 26000, allowances: 2000, deductions: 600, netPayable: 27400, status: 'Paid', paymentDate: daysAgo(5) },
      { employeeId: emp4._id, employeeName: emp4.name, month: '2026-11', basicSalary: 24000, allowances: 1500, deductions: 500, netPayable: 25000, status: 'Pending' },
      { employeeId: emp5._id, employeeName: emp5.name, month: '2026-11', basicSalary: 29000, allowances: 3000, deductions: 800, netPayable: 31200, status: 'Pending' },
      { employeeId: emp1._id, employeeName: emp1.name, month: '2026-12', basicSalary: 48000, allowances: 4000, deductions: 1800, netPayable: 50200, status: 'Pending' }
    ]);

    await GstFiling.create([
      { returnType: 'GSTR-1', period: 'Aug 2026', taxableValue: 49500, outputTax: 8910, inputTaxCredit: 8064, netPayable: 846, status: 'Paid', arnNumber: 'AA2708260911204', filedDate: makeDate(2026, 9, 10), notes: 'Filed & reconciled on GST portal' },
      { returnType: 'GSTR-3B', period: 'Aug 2026', taxableValue: 49500, outputTax: 8910, inputTaxCredit: 8064, netPayable: 846, status: 'Paid', arnNumber: 'AA2708260988741', filedDate: makeDate(2026, 9, 18), notes: 'Challan paid via HDFC NetBanking' },
      { returnType: 'GSTR-1', period: 'Sep 2026', taxableValue: 26700, outputTax: 4806, inputTaxCredit: 8424, netPayable: 0, status: 'Filed', arnNumber: 'AA2709260512890', filedDate: makeDate(2026, 10, 9), notes: 'Excess ITC carried forward' },
      { returnType: 'GSTR-3B', period: 'Oct 2026', taxableValue: 61073, outputTax: 9073.14, inputTaxCredit: 8820, netPayable: 253.14, status: 'Paid', arnNumber: 'AA2710260744312', filedDate: makeDate(2026, 11, 16), notes: 'Zero late fee' },
      { returnType: 'GSTR-1', period: 'Nov 2026', taxableValue: 51492, outputTax: 9268.56, inputTaxCredit: 9714, netPayable: 0, status: 'Filed', arnNumber: 'AA2711260991234', filedDate: makeDate(2026, 11, 30), notes: 'B2B invoices uploaded' },
      { returnType: 'GSTR-3B', period: 'Dec 2026', taxableValue: 34990, outputTax: 6298.2, inputTaxCredit: 2070, netPayable: 4228.2, status: 'Pending', notes: 'Due by 20th Jan 2027' }
    ]);

    await AuditLog.create([
      { userName: 'Super Admin', action: 'LOGIN', collectionName: 'User', details: { email: 'admin@bizerppro.in', device: 'Chrome Desktop' }, ipAddress: '127.0.0.1', timestamp: daysAgo(0) },
      { userName: 'Super Admin', action: 'CREATE', collectionName: 'Sale', details: { invoiceNumber: 'INV-2026-0008', grandTotal: 41288.2, customerName: 'Deccan Logistics Hub' }, ipAddress: '127.0.0.1', timestamp: daysAgo(1) },
      { userName: 'Priya Sharma', action: 'UPDATE', collectionName: 'GstFiling', details: { returnType: 'GSTR-1', period: 'Nov 2026', status: 'Filed' }, ipAddress: '192.168.1.18', timestamp: daysAgo(1) },
      { userName: 'Arjun Deshmukh', action: 'CREATE', collectionName: 'StockMovement', details: { productName: 'USB-C 7-in-1 Multiport Hub', quantity: 2, type: 'Adjustment' }, ipAddress: '192.168.1.24', timestamp: daysAgo(2) },
      { userName: 'Super Admin', action: 'CREATE', collectionName: 'Payment', details: { paymentNumber: 'PAY-202607', amount: 29264, partyName: 'NetLink India Pvt Ltd' }, ipAddress: '127.0.0.1', timestamp: daysAgo(2) },
      { userName: 'Priya Sharma', action: 'UPDATE', collectionName: 'Salary', details: { employeeName: 'Priya Sharma', status: 'Paid', netPayable: 50200 }, ipAddress: '192.168.1.18', timestamp: daysAgo(5) },
      { userName: 'Sneha Kulkarni', action: 'CREATE', collectionName: 'Sale', details: { invoiceNumber: 'INV-2026-0005', grandTotal: 35840 }, ipAddress: '192.168.1.31', timestamp: daysAgo(6) },
      { userName: 'System', action: 'CREATE', collectionName: 'Database', details: { message: 'Full enterprise dummy dataset seeded across all 16 modules' }, ipAddress: '127.0.0.1', timestamp: daysAgo(10) }
    ]);

    console.log('Database seeded successfully with full dummy records across all modules.');
  }

  const vehicleCount = await Vehicle.countDocuments();
  if (vehicleCount === 0 || forceReset) {
    const addDaysIso = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    await Vehicle.create([
      {
        registrationNumber: 'MH-12-TR-4521',
        vehicleName: 'Tata Ace Gold Diesel',
        make: 'Tata Motors',
        vehicleType: 'Mini Truck / Tempo',
        fuelType: 'Diesel',
        year: 2024,
        color: 'Arctic White',
        loadCapacity: '750 kg',
        status: 'On Trip',
        driverName: 'Suresh Jadhav',
        driverPhone: '9822114455',
        currentLocation: 'Pune — Nashik Highway',
        odometerKm: 28450,
        rcNumber: 'RC-MH12-2024-88412',
        chassisNumber: 'MAT445055P8E12451',
        engineNumber: '275IDI06EYZS44120',
        insuranceProvider: 'ICICI Lombard',
        insurancePolicyNumber: 'ILG-CV-9928410',
        insuranceExpiry: addDaysIso(165),
        pucExpiry: addDaysIso(74),
        permitExpiry: addDaysIso(240),
        fitnessExpiry: addDaysIso(310),
        lastServiceDate: addDaysIso(-22),
        nextServiceDate: addDaysIso(68),
        purchaseDate: '2024-03-14',
        documents: [],
        notes: 'Primary intra-city wholesale delivery tempo'
      },
      {
        registrationNumber: 'KL-07-CZ-8890',
        vehicleName: 'Ashok Leyland Dost+ LE',
        make: 'Ashok Leyland',
        vehicleType: 'Pickup',
        fuelType: 'Diesel',
        year: 2023,
        color: 'Silver White',
        loadCapacity: '1,500 kg',
        status: 'Active',
        driverName: 'Manoj Nair',
        driverPhone: '9847001122',
        currentLocation: 'Main Warehouse Hub',
        odometerKm: 44120,
        rcNumber: 'RC-KL07-2023-55210',
        chassisNumber: 'MB1AA22E8PR902114',
        engineNumber: 'ZD30DDTi-771209',
        insuranceProvider: 'HDFC ERGO',
        insurancePolicyNumber: 'HEG-231098441',
        insuranceExpiry: addDaysIso(18),
        pucExpiry: addDaysIso(42),
        permitExpiry: addDaysIso(190),
        fitnessExpiry: addDaysIso(215),
        lastServiceDate: addDaysIso(-40),
        nextServiceDate: addDaysIso(20),
        purchaseDate: '2023-07-20',
        documents: [],
        notes: 'Insurance renewal due in 18 days'
      },
      {
        registrationNumber: 'MH-04-DK-7104',
        vehicleName: 'Eicher Pro 2049 Box Truck',
        make: 'Eicher Motors',
        vehicleType: 'Truck',
        fuelType: 'Diesel',
        year: 2022,
        color: 'Pearl White',
        loadCapacity: '3.5 Ton',
        status: 'Active',
        driverName: 'Rajesh Shinde',
        driverPhone: '9765332211',
        currentLocation: 'Mumbai Bhiwandi Depot',
        odometerKm: 76890,
        rcNumber: 'RC-MH04-2022-33198',
        chassisNumber: 'MC2F7HRC0NC218904',
        engineNumber: 'E366CD-991043',
        insuranceProvider: 'New India Assurance',
        insurancePolicyNumber: 'NIA-2026-441092',
        insuranceExpiry: addDaysIso(220),
        pucExpiry: addDaysIso(12),
        permitExpiry: addDaysIso(320),
        fitnessExpiry: addDaysIso(185),
        lastServiceDate: addDaysIso(-14),
        nextServiceDate: addDaysIso(76),
        purchaseDate: '2022-11-05',
        documents: [],
        notes: 'National Permit active for inter-state cargo'
      },
      {
        registrationNumber: 'KA-01-MN-3312',
        vehicleName: 'Mahindra Bolero Pik-Up ExtraLong',
        make: 'Mahindra',
        vehicleType: 'Pickup',
        fuelType: 'Diesel',
        year: 2023,
        color: 'Diamond White',
        loadCapacity: '1,700 kg',
        status: 'Under Maintenance',
        driverName: 'Prakash Gowda',
        driverPhone: '9900445566',
        currentLocation: 'Authorized Service Center',
        odometerKm: 52340,
        rcNumber: 'RC-KA01-2023-71920',
        chassisNumber: 'MA1ZN2TBKP1B33120',
        engineNumber: 'M2DiCR-558901',
        insuranceProvider: 'Bajaj Allianz',
        insurancePolicyNumber: 'BAJ-OG-26-11904',
        insuranceExpiry: addDaysIso(95),
        pucExpiry: addDaysIso(-5),
        permitExpiry: addDaysIso(140),
        fitnessExpiry: addDaysIso(110),
        lastServiceDate: addDaysIso(-1),
        nextServiceDate: addDaysIso(90),
        purchaseDate: '2023-02-18',
        documents: [],
        notes: 'Scheduled brake pad replacement & clutch service; renew PUC'
      },
      {
        registrationNumber: 'MH-01-EV-9055',
        vehicleName: 'Maruti Suzuki Eeco Cargo CNG',
        make: 'Maruti Suzuki',
        vehicleType: 'Delivery Van',
        fuelType: 'CNG',
        year: 2025,
        color: 'Solid White',
        loadCapacity: '920 kg',
        status: 'Idle',
        driverName: 'Deepak Sawant',
        driverPhone: '9892556677',
        currentLocation: 'Head Office Parking',
        odometerKm: 11280,
        rcNumber: 'RC-MH01-2025-10445',
        chassisNumber: 'MA3ERLF1S00890551',
        engineNumber: 'K12N-1192044',
        insuranceProvider: 'TATA AIG',
        insurancePolicyNumber: 'TAIG-2025-883102',
        insuranceExpiry: addDaysIso(280),
        pucExpiry: addDaysIso(140),
        permitExpiry: addDaysIso(340),
        fitnessExpiry: addDaysIso(420),
        lastServiceDate: addDaysIso(-18),
        nextServiceDate: addDaysIso(72),
        purchaseDate: '2025-01-10',
        documents: [],
        notes: 'Express city delivery van for electronics & parcels'
      },
      {
        registrationNumber: 'GJ-01-HT-6208',
        vehicleName: 'TVS XL100 Heavy Duty Dispatch',
        make: 'TVS Motor',
        vehicleType: 'Two-Wheeler',
        fuelType: 'Petrol',
        year: 2024,
        color: 'Titanium Grey',
        loadCapacity: '130 kg',
        status: 'Active',
        driverName: 'Ketan Patel',
        driverPhone: '9825112233',
        currentLocation: 'Retail Dispatch Desk',
        odometerKm: 8420,
        rcNumber: 'RC-GJ01-2024-92011',
        chassisNumber: 'MD621BD29R1G62081',
        engineNumber: 'BD2R-441098',
        insuranceProvider: 'Digit Insurance',
        insurancePolicyNumber: 'DGT-TW-7741209',
        insuranceExpiry: addDaysIso(195),
        pucExpiry: addDaysIso(115),
        permitExpiry: '',
        fitnessExpiry: addDaysIso(520),
        lastServiceDate: addDaysIso(-10),
        nextServiceDate: addDaysIso(80),
        purchaseDate: '2024-06-01',
        documents: [],
        notes: 'Local urgent spares & invoice document runner'
      }
    ]);
  }
}

// ----------------------------------------------------
// Auth Routes
// ----------------------------------------------------
app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) return res.status(400).json({ error: 'User already exists with this email' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: role || 'Administrator',
      permissions: ['ALL']
    });

    await logAudit(req, 'CREATE', 'User', user._id.toString(), { name, email, role });
    res.status(201).json({ message: 'User registered successfully', userId: user._id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || '').toLowerCase().trim() });
    if (!user || !user.isActive) return res.status(401).json({ error: 'Invalid credentials or inactive account' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: 'Invalid credentials' });

    const accessToken = jwt.sign(
      { userId: user._id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '1d' }
    );
    const refreshToken = jwt.sign({ userId: user._id }, JWT_REFRESH_SECRET, { expiresIn: '7d' });

    user.refreshToken = refreshToken;
    await user.save();

    await logAudit(req, 'LOGIN', 'User', user._id.toString(), { email: user.email });

    res.json({
      accessToken,
      refreshToken,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, permissions: user.permissions }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ error: 'Refresh token required' });

    jwt.verify(refreshToken, JWT_REFRESH_SECRET, async (err: any, payload: any) => {
      if (err) return res.status(403).json({ error: 'Invalid refresh token' });
      const user = await User.findById(payload.userId);
      if (!user || user.refreshToken !== refreshToken) return res.status(403).json({ error: 'Token mismatch' });

      const accessToken = jwt.sign(
        { userId: user._id, email: user.email, role: user.role, name: user.name },
        JWT_SECRET,
        { expiresIn: '1d' }
      );
      res.json({ accessToken });
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Global Search & Dashboard Stats
// ----------------------------------------------------
app.get('/api/search', authenticateToken, async (req: Request, res: Response) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json([]);
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    const [customers, suppliers, products, services, sales, purchases, employees] = await Promise.all([
      Customer.find({ $or: [{ name: rx }, { phone: rx }, { email: rx }] }).limit(4).lean(),
      Supplier.find({ $or: [{ name: rx }, { phone: rx }] }).limit(4).lean(),
      Product.find({ $or: [{ name: rx }, { code: rx }, { category: rx }] }).limit(4).lean(),
      Service.find({ $or: [{ name: rx }, { code: rx }] }).limit(3).lean(),
      Sale.find({ $or: [{ invoiceNumber: rx }, { customerName: rx }] }).limit(4).lean(),
      Purchase.find({ $or: [{ purchaseInvoiceNumber: rx }, { supplierName: rx }] }).limit(4).lean(),
      Employee.find({ $or: [{ name: rx }, { designation: rx }] }).limit(3).lean()
    ]);

    const results = [
      ...sales.map((s: any) => ({ id: s._id, title: s.invoiceNumber, subtitle: `${s.customerName} • ₹${s.grandTotal.toLocaleString('en-IN')}`, module: 'sales', badge: 'Sale' })),
      ...purchases.map((p: any) => ({ id: p._id, title: p.purchaseInvoiceNumber, subtitle: `${p.supplierName} • ₹${p.grandTotal.toLocaleString('en-IN')}`, module: 'purchases', badge: 'Purchase' })),
      ...customers.map((c: any) => ({ id: c._id, title: c.name, subtitle: `${c.phone} • ${c.customerType}`, module: 'customers', badge: 'Customer' })),
      ...suppliers.map((s: any) => ({ id: s._id, title: s.name, subtitle: `${s.phone} • ${s.state || 'India'}`, module: 'suppliers', badge: 'Supplier' })),
      ...products.map((p: any) => ({ id: p._id, title: p.name, subtitle: `${p.code} • Stock: ${p.currentStock} ${p.unit}`, module: 'products', badge: 'Product' })),
      ...services.map((s: any) => ({ id: s._id, title: s.name, subtitle: `${s.code} • ₹${s.price}`, module: 'services', badge: 'Service' })),
      ...employees.map((e: any) => ({ id: e._id, title: e.name, subtitle: `${e.designation} • ${e.phone}`, module: 'staff', badge: 'Staff' }))
    ];
    res.json(results);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/dashboard/stats', authenticateToken, async (req: Request, res: Response) => {
  try {
    const [
      totalSalesAgg,
      totalPurchasesAgg,
      totalExpensesAgg,
      totalIncomesAgg,
      totalCustomers,
      totalSuppliers,
      totalProducts,
      lowStockList,
      unpaidSalesCount,
      pendingSalariesCount,
      custBalanceAgg,
      suppBalanceAgg,
      accounts,
      recentSales,
      recentPurchases,
      monthlySales
    ] = await Promise.all([
      Sale.aggregate([{ $group: { _id: null, total: { $sum: '$grandTotal' }, paid: { $sum: '$amountPaid' }, due: { $sum: '$balanceDue' } } }]),
      Purchase.aggregate([{ $group: { _id: null, total: { $sum: '$grandTotal' }, paid: { $sum: '$amountPaid' }, due: { $sum: '$balanceDue' } } }]),
      Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
      Income.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
      Customer.countDocuments(),
      Supplier.countDocuments(),
      Product.countDocuments(),
      Product.find({ $expr: { $lte: ['$currentStock', '$minimumStock'] } }).limit(10),
      Sale.countDocuments({ paymentStatus: { $ne: 'Paid' } }),
      Salary.countDocuments({ status: 'Pending' }),
      Customer.aggregate([{ $group: { _id: null, total: { $sum: '$currentBalance' } } }]),
      Supplier.aggregate([{ $group: { _id: null, total: { $sum: '$currentBalance' } } }]),
      Account.find(),
      Sale.find().sort({ invoiceDate: -1, createdAt: -1 }).limit(6),
      Purchase.find().sort({ purchaseDate: -1, createdAt: -1 }).limit(6),
      Sale.aggregate([
        { $match: { invoiceDate: { $ne: null } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$invoiceDate' } },
            totalSales: { $sum: '$grandTotal' },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: -1 } },
        { $limit: 6 },
        { $sort: { _id: 1 } }
      ])
    ]);

    const cashInHand = accounts.filter(a => a.accountType === 'Cash').reduce((sum, a) => sum + a.balance, 0);
    const bankBalance = accounts.filter(a => a.accountType === 'Bank').reduce((sum, a) => sum + a.balance, 0);
    const onlineBalance = accounts.filter(a => a.accountType === 'UPI' || a.accountType === 'Online').reduce((sum, a) => sum + a.balance, 0);

    const totalSalesAmount = totalSalesAgg[0]?.total || 0;
    const totalPurchasesAmount = totalPurchasesAgg[0]?.total || 0;
    const totalExpenseAmount = totalExpensesAgg[0]?.total || 0;
    const totalIncomeAmount = totalIncomesAgg[0]?.total || 0;
    const grossProfit = totalSalesAmount - totalPurchasesAmount;
    const netProfit = grossProfit + totalIncomeAmount - totalExpenseAmount;

    res.json({
      totalSales: totalSalesAmount,
      totalPurchases: totalPurchasesAmount,
      totalRevenue: totalSalesAmount + totalIncomeAmount,
      totalExpenses: totalExpenseAmount,
      grossProfit,
      netProfit,
      totalCustomers,
      totalSuppliers,
      totalProducts,
      lowStockProducts: lowStockList.length,
      lowStockList,
      unpaidSalesCount,
      pendingSalariesCount,
      customerOutstanding: custBalanceAgg[0]?.total || 0,
      supplierOutstanding: suppBalanceAgg[0]?.total || 0,
      cashInHand,
      bankBalance,
      onlinePaymentBalance: onlineBalance,
      recentSales,
      recentPurchases,
      monthlySales
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Users CRUD (Team Management in Settings)
// ----------------------------------------------------
app.get('/api/users', authenticateToken, async (req, res) => {
  const users = await User.find().select('-password -refreshToken').sort({ createdAt: -1 });
  res.json(users);
});
app.post('/api/users', authenticateToken, async (req, res) => {
  try {
    const { name, email, password, role, isActive } = req.body;
    const existing = await User.findOne({ email: (email || '').toLowerCase().trim() });
    if (existing) return res.status(400).json({ error: 'Email already in use' });
    const hashedPassword = await bcrypt.hash(password || 'user123', 10);
    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: role || 'Staff',
      isActive: isActive !== undefined ? isActive : true,
      permissions: ['ALL']
    });
    await logAudit(req, 'CREATE', 'User', user._id.toString(), { name, email, role });
    const obj = user.toObject();
    delete (obj as any).password;
    delete (obj as any).refreshToken;
    res.status(201).json(obj);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/users/:id', authenticateToken, async (req, res) => {
  try {
    const update: any = {
      name: req.body.name,
      email: req.body.email?.toLowerCase().trim(),
      role: req.body.role,
      isActive: req.body.isActive
    };
    if (req.body.password && req.body.password.trim()) {
      update.password = await bcrypt.hash(req.body.password, 10);
    }
    Object.keys(update).forEach(k => update[k] === undefined && delete update[k]);
    const user = await User.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after' }).select('-password -refreshToken');
    if (!user) return res.status(404).json({ error: 'User not found' });
    await logAudit(req, 'UPDATE', 'User', req.params.id, { name: update.name, role: update.role, isActive: update.isActive });
    res.json(user);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/users/:id', authenticateToken, async (req, res) => {
  try {
    const currentUserId = (req as any).user?.userId;
    if (String(currentUserId) === String(req.params.id)) {
      return res.status(400).json({ error: 'You cannot delete the currently signed-in account' });
    }
    await User.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'User', req.params.id);
    res.json({ message: 'User deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Customers CRUD
// ----------------------------------------------------
app.get('/api/customers', authenticateToken, async (req, res) => {
  res.json(await Customer.find().sort({ createdAt: -1 }));
});
app.post('/api/customers', authenticateToken, async (req, res) => {
  try {
    const payload = {
      ...req.body,
      openingBalance: Number(req.body.openingBalance || 0),
      currentBalance: req.body.currentBalance !== undefined ? Number(req.body.currentBalance) : Number(req.body.openingBalance || 0)
    };
    const item = await Customer.create(payload);
    await logAudit(req, 'CREATE', 'Customer', item._id.toString(), { name: item.name, phone: item.phone });
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/customers/:id', authenticateToken, async (req, res) => {
  try {
    const item = await Customer.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!item) return res.status(404).json({ error: 'Customer not found' });
    await logAudit(req, 'UPDATE', 'Customer', req.params.id, { name: item.name });
    res.json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/customers/:id', authenticateToken, async (req, res) => {
  try {
    await Customer.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Customer', req.params.id);
    res.json({ message: 'Customer deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Suppliers CRUD
// ----------------------------------------------------
app.get('/api/suppliers', authenticateToken, async (req, res) => {
  res.json(await Supplier.find().sort({ createdAt: -1 }));
});
app.post('/api/suppliers', authenticateToken, async (req, res) => {
  try {
    const payload = {
      ...req.body,
      openingBalance: Number(req.body.openingBalance || 0),
      currentBalance: req.body.currentBalance !== undefined ? Number(req.body.currentBalance) : Number(req.body.openingBalance || 0)
    };
    const item = await Supplier.create(payload);
    await logAudit(req, 'CREATE', 'Supplier', item._id.toString(), { name: item.name });
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/suppliers/:id', authenticateToken, async (req, res) => {
  try {
    const item = await Supplier.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!item) return res.status(404).json({ error: 'Supplier not found' });
    await logAudit(req, 'UPDATE', 'Supplier', req.params.id, { name: item.name });
    res.json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/suppliers/:id', authenticateToken, async (req, res) => {
  try {
    await Supplier.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Supplier', req.params.id);
    res.json({ message: 'Supplier deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Categories & Brands CRUD
// ----------------------------------------------------
app.get('/api/categories', authenticateToken, async (req, res) => { res.json(await Category.find().sort({ name: 1 })); });
app.post('/api/categories', authenticateToken, async (req, res) => {
  try { res.status(201).json(await Category.create(req.body)); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/categories/:id', authenticateToken, async (req, res) => {
  try { await Category.findByIdAndDelete(req.params.id); res.json({ message: 'Category deleted' }); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.get('/api/brands', authenticateToken, async (req, res) => { res.json(await Brand.find().sort({ name: 1 })); });
app.post('/api/brands', authenticateToken, async (req, res) => {
  try { res.status(201).json(await Brand.create(req.body)); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/brands/:id', authenticateToken, async (req, res) => {
  try { await Brand.findByIdAndDelete(req.params.id); res.json({ message: 'Brand deleted' }); }
  catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Products CRUD
// ----------------------------------------------------
app.get('/api/products', authenticateToken, async (req, res) => {
  res.json(await Product.find().sort({ createdAt: -1 }));
});
app.post('/api/products', authenticateToken, async (req, res) => {
  try {
    const opening = Number(req.body.openingStock || 0);
    const data = {
      ...req.body,
      openingStock: opening,
      currentStock: req.body.currentStock !== undefined ? Number(req.body.currentStock) : opening
    };
    const item = await Product.create(data);
    if (item.currentStock > 0) {
      await StockMovement.create({
        productId: item._id,
        productName: item.name,
        type: 'Opening',
        quantity: item.currentStock,
        referenceNumber: item.code,
        notes: 'Opening Stock Entry'
      });
    }
    await logAudit(req, 'CREATE', 'Product', item._id.toString(), { name: item.name, code: item.code });
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const oldStock = existing.currentStock;
    const item = await Product.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (item && req.body.currentStock !== undefined && Number(req.body.currentStock) !== oldStock) {
      const diff = Number(req.body.currentStock) - oldStock;
      await StockMovement.create({
        productId: item._id,
        productName: item.name,
        type: 'Adjustment',
        quantity: diff,
        referenceNumber: item.code,
        notes: 'Direct product stock update'
      });
    }
    await logAudit(req, 'UPDATE', 'Product', req.params.id, { name: item?.name });
    res.json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Product', req.params.id);
    res.json({ message: 'Product deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Services CRUD
// ----------------------------------------------------
app.get('/api/services', authenticateToken, async (req, res) => {
  res.json(await Service.find().sort({ createdAt: -1 }));
});
app.post('/api/services', authenticateToken, async (req, res) => {
  try {
    const item = await Service.create(req.body);
    await logAudit(req, 'CREATE', 'Service', item._id.toString(), { name: item.name, code: item.code });
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/services/:id', authenticateToken, async (req, res) => {
  try {
    const item = await Service.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!item) return res.status(404).json({ error: 'Service not found' });
    await logAudit(req, 'UPDATE', 'Service', req.params.id, { name: item.name });
    res.json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/services/:id', authenticateToken, async (req, res) => {
  try {
    await Service.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Service', req.params.id);
    res.json({ message: 'Service deleted successfully' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Sales CRUD (Standalone MongoDB Safe)
// ----------------------------------------------------
app.get('/api/sales', authenticateToken, async (req, res) => {
  res.json(await Sale.find().sort({ createdAt: -1 }));
});

app.post('/api/sales', authenticateToken, async (req, res) => {
  try {
    const {
      customerId, items, subtotal, totalDiscount = 0, totalTax, cgstTotal = 0, sgstTotal = 0, igstTotal = 0,
      grandTotal, amountPaid = 0, paymentMethod = 'Cash', notes, invoiceDate
    } = req.body;

    const paid = Math.max(0, Number(amountPaid));
    const total = Math.max(0, Number(grandTotal));
    const balanceDue = Math.max(0, Number((total - paid).toFixed(2)));
    const paymentStatus = balanceDue <= 0.01 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';

    const settings = await Settings.findOne();
    const prefix = settings?.invoicePrefix || 'INV-2026-';
    const invoiceNumber = await generateSequenceNumber(Sale, 'invoiceNumber', prefix);

    const customer = await Customer.findById(customerId);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const newSale = await Sale.create({
      invoiceNumber,
      invoiceDate: invoiceDate || new Date(),
      customerId,
      customerName: customer.name,
      customerGstin: customer.gstin,
      items,
      subtotal,
      totalDiscount,
      totalTax,
      cgstTotal,
      sgstTotal,
      igstTotal,
      grandTotal: total,
      amountPaid: paid,
      balanceDue,
      paymentMethod,
      paymentStatus,
      notes,
      createdBy: (req as any).user?.name || 'Admin'
    });

    for (const item of items) {
      if (item.itemType === 'Product' && item.productId) {
        const prod = await Product.findById(item.productId);
        if (prod) {
          prod.currentStock = Number(prod.currentStock) - Number(item.quantity);
          await prod.save();
          await StockMovement.create({
            productId: prod._id,
            productName: prod.name,
            type: 'Sale',
            quantity: -Number(item.quantity),
            referenceNumber: invoiceNumber,
            notes: `Sold to ${customer.name}`
          });
        }
      }
    }

    if (balanceDue > 0) {
      customer.currentBalance = Number((customer.currentBalance + balanceDue).toFixed(2));
      await customer.save();
    }

    const debitAccount = paid > 0 ? (paymentMethod === 'Cash' ? 'Cash in Hand' : 'Bank Account') : 'Accounts Receivable';
    const accountingEntries = [
      { accountHead: debitAccount, debit: total, credit: 0 },
      { accountHead: 'Sales Revenue', debit: 0, credit: subtotal }
    ];
    if (totalTax > 0) {
      accountingEntries.push({ accountHead: 'Output GST Payable', debit: 0, credit: totalTax });
    }
    await AccountingService.recordTransaction(invoiceNumber, 'Sale', accountingEntries, `Sales Invoice ${invoiceNumber} for ${customer.name}`);

    if (paid > 0) {
      const acc = await resolveAccountForMethod(paymentMethod);
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', paid, newSale._id.toString(), `Collection for Sale ${invoiceNumber}`);
      }
    }

    await logAudit(req, 'CREATE', 'Sale', newSale._id.toString(), { invoiceNumber, grandTotal: total, customerName: customer.name });
    res.status(201).json(newSale);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/sales/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Sale.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Sale invoice not found' });

    // Reverse old stock impact
    for (const oldItem of existing.items) {
      if (oldItem.itemType === 'Product' && oldItem.productId) {
        await Product.findByIdAndUpdate(oldItem.productId, { $inc: { currentStock: Number(oldItem.quantity) } });
      }
    }
    // Reverse old customer balance due
    if (existing.customerId && existing.balanceDue > 0) {
      const oldCust = await Customer.findById(existing.customerId);
      if (oldCust) {
        oldCust.currentBalance = Math.max(0, Number((oldCust.currentBalance - existing.balanceDue).toFixed(2)));
        await oldCust.save();
      }
    }
    // Reverse old cash received
    if (existing.amountPaid > 0) {
      const oldAcc = await resolveAccountForMethod(existing.paymentMethod);
      if (oldAcc) {
        await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: -existing.amountPaid } });
      }
    }

    const customerId = req.body.customerId || existing.customerId;
    const customer = await Customer.findById(customerId);
    const items = req.body.items || existing.items;
    const subtotal = req.body.subtotal !== undefined ? Number(req.body.subtotal) : existing.subtotal;
    const totalDiscount = req.body.totalDiscount !== undefined ? Number(req.body.totalDiscount) : existing.totalDiscount;
    const totalTax = req.body.totalTax !== undefined ? Number(req.body.totalTax) : existing.totalTax;
    const cgstTotal = req.body.cgstTotal !== undefined ? Number(req.body.cgstTotal) : existing.cgstTotal;
    const sgstTotal = req.body.sgstTotal !== undefined ? Number(req.body.sgstTotal) : existing.sgstTotal;
    const igstTotal = req.body.igstTotal !== undefined ? Number(req.body.igstTotal) : existing.igstTotal;
    const grandTotal = req.body.grandTotal !== undefined ? Number(req.body.grandTotal) : existing.grandTotal;
    const amountPaid = req.body.amountPaid !== undefined ? Math.max(0, Number(req.body.amountPaid)) : existing.amountPaid;
    const balanceDue = Math.max(0, Number((grandTotal - amountPaid).toFixed(2)));
    const paymentMethod = req.body.paymentMethod || existing.paymentMethod;
    const paymentStatus = balanceDue <= 0.01 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Unpaid';

    existing.customerId = customerId;
    existing.customerName = customer ? customer.name : existing.customerName;
    existing.customerGstin = customer ? customer.gstin : existing.customerGstin;
    existing.items = items;
    existing.subtotal = subtotal;
    existing.totalDiscount = totalDiscount;
    existing.totalTax = totalTax;
    existing.cgstTotal = cgstTotal;
    existing.sgstTotal = sgstTotal;
    existing.igstTotal = igstTotal;
    existing.grandTotal = grandTotal;
    existing.amountPaid = amountPaid;
    existing.balanceDue = balanceDue;
    existing.paymentMethod = paymentMethod;
    existing.paymentStatus = paymentStatus;
    if (req.body.notes !== undefined) existing.notes = req.body.notes;
    if (req.body.invoiceDate) existing.invoiceDate = req.body.invoiceDate;
    await existing.save();

    // Apply updated stock impact
    for (const item of existing.items) {
      if (item.itemType === 'Product' && item.productId) {
        await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: -Number(item.quantity) } });
      }
    }
    if (customer && balanceDue > 0) {
      customer.currentBalance = Number((customer.currentBalance + balanceDue).toFixed(2));
      await customer.save();
    }
    if (amountPaid > 0) {
      const newAcc = await resolveAccountForMethod(paymentMethod);
      if (newAcc) {
        await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: amountPaid } });
      }
    }

    await logAudit(req, 'UPDATE', 'Sale', existing._id.toString(), { invoiceNumber: existing.invoiceNumber, grandTotal, paymentStatus });
    res.json(existing);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/sales/:id', authenticateToken, async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id);
    if (!sale) return res.status(404).json({ error: 'Sale invoice not found' });

    for (const item of sale.items) {
      if (item.itemType === 'Product' && item.productId) {
        const prod = await Product.findById(item.productId);
        if (prod) {
          prod.currentStock += Number(item.quantity);
          await prod.save();
          await StockMovement.create({
            productId: prod._id,
            productName: prod.name,
            type: 'SalesReturn',
            quantity: Number(item.quantity),
            referenceNumber: sale.invoiceNumber,
            notes: `Stock restored after deleting invoice ${sale.invoiceNumber}`
          });
        }
      }
    }

    if (sale.customerId && sale.balanceDue > 0) {
      const cust = await Customer.findById(sale.customerId);
      if (cust) {
        cust.currentBalance = Math.max(0, Number((cust.currentBalance - sale.balanceDue).toFixed(2)));
        await cust.save();
      }
    }

    if (sale.amountPaid > 0) {
      const acc = await resolveAccountForMethod(sale.paymentMethod);
      if (acc) {
        await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -sale.amountPaid } });
      }
      await CashTransaction.deleteMany({ referenceId: sale._id.toString() });
    }

    await GeneralLedger.deleteMany({ voucherNumber: sale.invoiceNumber });
    await Sale.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Sale', req.params.id, { invoiceNumber: sale.invoiceNumber });
    res.json({ message: 'Sales invoice deleted and inventory/ledgers restored' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Purchases CRUD
// ----------------------------------------------------
app.get('/api/purchases', authenticateToken, async (req, res) => {
  res.json(await Purchase.find().sort({ createdAt: -1 }));
});

app.post('/api/purchases', authenticateToken, async (req, res) => {
  try {
    const {
      supplierId, supplierBillNumber, items, subtotal, totalTax, additionalCharges = 0,
      grandTotal, amountPaid = 0, paymentMethod = 'Cash', notes, purchaseDate
    } = req.body;

    const paid = Math.max(0, Number(amountPaid));
    const total = Math.max(0, Number(grandTotal));
    const balanceDue = Math.max(0, Number((total - paid).toFixed(2)));
    const paymentStatus = balanceDue <= 0.01 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid';

    const purchaseInvoiceNumber = await generateSequenceNumber(Purchase, 'purchaseInvoiceNumber', 'PUR-2026-');

    const supplier = await Supplier.findById(supplierId);
    if (!supplier) return res.status(404).json({ error: 'Supplier not found' });

    const newPurchase = await Purchase.create({
      purchaseInvoiceNumber,
      purchaseDate: purchaseDate || new Date(),
      supplierId,
      supplierName: supplier.name,
      supplierBillNumber,
      items,
      subtotal,
      totalTax,
      additionalCharges,
      grandTotal: total,
      amountPaid: paid,
      balanceDue,
      paymentMethod,
      paymentStatus,
      notes
    });

    for (const item of items) {
      const prod = await Product.findById(item.productId);
      if (prod) {
        prod.currentStock = Number(prod.currentStock) + Number(item.quantity);
        prod.purchasePrice = Number(item.purchaseRate);
        await prod.save();

        await StockMovement.create({
          productId: prod._id,
          productName: prod.name,
          type: 'Purchase',
          quantity: Number(item.quantity),
          referenceNumber: purchaseInvoiceNumber,
          notes: `Purchased from ${supplier.name}`
        });
      }
    }

    if (balanceDue > 0) {
      supplier.currentBalance = Number((supplier.currentBalance + balanceDue).toFixed(2));
      await supplier.save();
    }

    const creditAccount = paid > 0 ? (paymentMethod === 'Cash' ? 'Cash in Hand' : 'Bank Account') : 'Accounts Payable';
    await AccountingService.recordTransaction(
      purchaseInvoiceNumber,
      'Purchase',
      [
        { accountHead: 'Purchase Inventory', debit: subtotal, credit: 0 },
        { accountHead: 'Input GST Receivable', debit: totalTax, credit: 0 },
        { accountHead: creditAccount, debit: 0, credit: total }
      ],
      `Purchase Bill ${purchaseInvoiceNumber} from ${supplier.name}`
    );

    if (paid > 0) {
      const acc = await resolveAccountForMethod(paymentMethod);
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', paid, newPurchase._id.toString(), `Payment for Purchase ${purchaseInvoiceNumber}`);
      }
    }

    await logAudit(req, 'CREATE', 'Purchase', newPurchase._id.toString(), { purchaseInvoiceNumber, grandTotal: total });
    res.status(201).json(newPurchase);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/purchases/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Purchase.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Purchase bill not found' });

    for (const oldItem of existing.items) {
      if (oldItem.productId) {
        await Product.findByIdAndUpdate(oldItem.productId, { $inc: { currentStock: -Number(oldItem.quantity) } });
      }
    }
    if (existing.supplierId && existing.balanceDue > 0) {
      const oldSupp = await Supplier.findById(existing.supplierId);
      if (oldSupp) {
        oldSupp.currentBalance = Math.max(0, Number((oldSupp.currentBalance - existing.balanceDue).toFixed(2)));
        await oldSupp.save();
      }
    }
    if (existing.amountPaid > 0) {
      const oldAcc = await resolveAccountForMethod(existing.paymentMethod);
      if (oldAcc) {
        await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: existing.amountPaid } });
      }
    }

    const supplierId = req.body.supplierId || existing.supplierId;
    const supplier = await Supplier.findById(supplierId);
    const items = req.body.items || existing.items;
    const subtotal = req.body.subtotal !== undefined ? Number(req.body.subtotal) : existing.subtotal;
    const totalTax = req.body.totalTax !== undefined ? Number(req.body.totalTax) : existing.totalTax;
    const additionalCharges = req.body.additionalCharges !== undefined ? Number(req.body.additionalCharges) : existing.additionalCharges;
    const grandTotal = req.body.grandTotal !== undefined ? Number(req.body.grandTotal) : existing.grandTotal;
    const amountPaid = req.body.amountPaid !== undefined ? Math.max(0, Number(req.body.amountPaid)) : existing.amountPaid;
    const balanceDue = Math.max(0, Number((grandTotal - amountPaid).toFixed(2)));
    const paymentMethod = req.body.paymentMethod || existing.paymentMethod;
    const paymentStatus = balanceDue <= 0.01 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Unpaid';

    existing.supplierId = supplierId;
    existing.supplierName = supplier ? supplier.name : existing.supplierName;
    if (req.body.supplierBillNumber !== undefined) existing.supplierBillNumber = req.body.supplierBillNumber;
    existing.items = items;
    existing.subtotal = subtotal;
    existing.totalTax = totalTax;
    existing.additionalCharges = additionalCharges;
    existing.grandTotal = grandTotal;
    existing.amountPaid = amountPaid;
    existing.balanceDue = balanceDue;
    existing.paymentMethod = paymentMethod;
    existing.paymentStatus = paymentStatus;
    if (req.body.notes !== undefined) existing.notes = req.body.notes;
    await existing.save();

    for (const item of existing.items) {
      if (item.productId) {
        await Product.findByIdAndUpdate(item.productId, { $inc: { currentStock: Number(item.quantity) } });
      }
    }
    if (supplier && balanceDue > 0) {
      supplier.currentBalance = Number((supplier.currentBalance + balanceDue).toFixed(2));
      await supplier.save();
    }
    if (amountPaid > 0) {
      const newAcc = await resolveAccountForMethod(paymentMethod);
      if (newAcc) {
        await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: -amountPaid } });
      }
    }

    await logAudit(req, 'UPDATE', 'Purchase', existing._id.toString(), { purchaseInvoiceNumber: existing.purchaseInvoiceNumber, grandTotal });
    res.json(existing);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/purchases/:id', authenticateToken, async (req, res) => {
  try {
    const purchase = await Purchase.findById(req.params.id);
    if (!purchase) return res.status(404).json({ error: 'Purchase not found' });

    for (const item of purchase.items) {
      if (item.productId) {
        const prod = await Product.findById(item.productId);
        if (prod) {
          prod.currentStock = Math.max(0, prod.currentStock - Number(item.quantity));
          await prod.save();
          await StockMovement.create({
            productId: prod._id,
            productName: prod.name,
            type: 'PurchaseReturn',
            quantity: -Number(item.quantity),
            referenceNumber: purchase.purchaseInvoiceNumber,
            notes: `Stock reversed after deleting purchase ${purchase.purchaseInvoiceNumber}`
          });
        }
      }
    }

    if (purchase.supplierId && purchase.balanceDue > 0) {
      const supp = await Supplier.findById(purchase.supplierId);
      if (supp) {
        supp.currentBalance = Math.max(0, Number((supp.currentBalance - purchase.balanceDue).toFixed(2)));
        await supp.save();
      }
    }

    if (purchase.amountPaid > 0) {
      const acc = await resolveAccountForMethod(purchase.paymentMethod);
      if (acc) {
        await Account.findByIdAndUpdate(acc._id, { $inc: { balance: purchase.amountPaid } });
      }
      await CashTransaction.deleteMany({ referenceId: purchase._id.toString() });
    }

    await GeneralLedger.deleteMany({ voucherNumber: purchase.purchaseInvoiceNumber });
    await Purchase.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Purchase', req.params.id, { purchaseInvoiceNumber: purchase.purchaseInvoiceNumber });
    res.json({ message: 'Purchase deleted and inventory/ledgers updated' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Payments CRUD
// ----------------------------------------------------
app.get('/api/payments', authenticateToken, async (req, res) => {
  res.json(await Payment.find().sort({ createdAt: -1 }));
});

app.post('/api/payments', authenticateToken, async (req, res) => {
  try {
    const { type, partyId, partyName, amount, paymentMethod = 'Cash', referenceNumber, notes, paymentDate } = req.body;
    const amt = Number(amount);
    const paymentNumber = randomCode('PAY');

    const payment = await Payment.create({
      paymentNumber,
      type,
      partyId,
      partyName,
      amount: amt,
      paymentMethod,
      referenceNumber,
      paymentDate: paymentDate || new Date(),
      notes
    });

    const acc = await resolveAccountForMethod(paymentMethod);
    if (type === 'CustomerCollection') {
      const cust = await Customer.findById(partyId);
      if (cust) {
        cust.currentBalance = Math.max(0, Number((cust.currentBalance - amt).toFixed(2)));
        await cust.save();
      }
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', amt, payment._id.toString(), `Collection from ${partyName}`);
      }
    } else {
      const supp = await Supplier.findById(partyId);
      if (supp) {
        supp.currentBalance = Math.max(0, Number((supp.currentBalance - amt).toFixed(2)));
        await supp.save();
      }
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', amt, payment._id.toString(), `Payment to ${partyName}`);
      }
    }

    await logAudit(req, 'CREATE', 'Payment', payment._id.toString(), { type, amount: amt, partyName });
    res.status(201).json(payment);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/payments/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Payment.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Payment not found' });

    // Reverse old effects
    const oldAcc = await resolveAccountForMethod(existing.paymentMethod);
    if (existing.type === 'CustomerCollection') {
      await Customer.findByIdAndUpdate(existing.partyId, { $inc: { currentBalance: existing.amount } });
      if (oldAcc) await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: -existing.amount } });
    } else {
      await Supplier.findByIdAndUpdate(existing.partyId, { $inc: { currentBalance: existing.amount } });
      if (oldAcc) await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: existing.amount } });
    }

    const updated = await Payment.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!updated) return res.status(404).json({ error: 'Payment not found' });

    // Apply new effects
    const newAcc = await resolveAccountForMethod(updated.paymentMethod);
    if (updated.type === 'CustomerCollection') {
      const cust = await Customer.findById(updated.partyId);
      if (cust) {
        cust.currentBalance = Math.max(0, Number((cust.currentBalance - updated.amount).toFixed(2)));
        await cust.save();
      }
      if (newAcc) await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: updated.amount } });
    } else {
      const supp = await Supplier.findById(updated.partyId);
      if (supp) {
        supp.currentBalance = Math.max(0, Number((supp.currentBalance - updated.amount).toFixed(2)));
        await supp.save();
      }
      if (newAcc) await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: -updated.amount } });
    }

    await logAudit(req, 'UPDATE', 'Payment', updated._id.toString(), { paymentNumber: updated.paymentNumber, amount: updated.amount });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/payments/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Payment.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Payment not found' });

    const acc = await resolveAccountForMethod(existing.paymentMethod);
    if (existing.type === 'CustomerCollection') {
      await Customer.findByIdAndUpdate(existing.partyId, { $inc: { currentBalance: existing.amount } });
      if (acc) await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -existing.amount } });
    } else {
      await Supplier.findByIdAndUpdate(existing.partyId, { $inc: { currentBalance: existing.amount } });
      if (acc) await Account.findByIdAndUpdate(acc._id, { $inc: { balance: existing.amount } });
    }

    await CashTransaction.deleteMany({ referenceId: existing._id.toString() });
    await Payment.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Payment', req.params.id, { paymentNumber: existing.paymentNumber });
    res.json({ message: 'Payment deleted and balances reversed' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Expenses CRUD
// ----------------------------------------------------
app.get('/api/expenses', authenticateToken, async (req, res) => {
  res.json(await Expense.find().sort({ createdAt: -1 }));
});
app.post('/api/expenses', authenticateToken, async (req, res) => {
  try {
    const { category, description, amount, paymentAccount = 'Cash in Hand', paymentMethod = 'Cash', referenceNumber, date } = req.body;
    const amt = Number(amount);
    const expenseNumber = randomCode('EXP');

    const expense = await Expense.create({
      expenseNumber,
      category,
      description,
      amount: amt,
      date: date || new Date(),
      paymentAccount,
      paymentMethod,
      referenceNumber
    });

    const acc = await Account.findOne({ name: paymentAccount });
    if (acc) {
      await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', amt, expense._id.toString(), `Expense: ${category} - ${description || ''}`);
    }

    await AccountingService.recordTransaction(
      expenseNumber,
      'Expense',
      [
        { accountHead: `Expense - ${category}`, debit: amt, credit: 0 },
        { accountHead: paymentAccount, debit: 0, credit: amt }
      ],
      `Expense payment for ${category}`
    );

    await logAudit(req, 'CREATE', 'Expense', expense._id.toString(), { expenseNumber, amount: amt, category });
    res.status(201).json(expense);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
app.put('/api/expenses/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Expense.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Expense not found' });

    const oldAcc = await Account.findOne({ name: existing.paymentAccount });
    if (oldAcc) await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: existing.amount } });

    const updated = await Expense.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (updated) {
      const newAcc = await Account.findOne({ name: updated.paymentAccount });
      if (newAcc) await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: -updated.amount } });
    }

    await logAudit(req, 'UPDATE', 'Expense', req.params.id, { category: updated?.category, amount: updated?.amount });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/expenses/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Expense.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Expense not found' });

    const acc = await Account.findOne({ name: existing.paymentAccount });
    if (acc) await Account.findByIdAndUpdate(acc._id, { $inc: { balance: existing.amount } });
    await CashTransaction.deleteMany({ referenceId: existing._id.toString() });
    await GeneralLedger.deleteMany({ voucherNumber: existing.expenseNumber });
    await Expense.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Expense', req.params.id, { expenseNumber: existing.expenseNumber });
    res.json({ message: 'Expense deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Incomes CRUD
// ----------------------------------------------------
app.get('/api/incomes', authenticateToken, async (req, res) => {
  res.json(await Income.find().sort({ createdAt: -1 }));
});
app.post('/api/incomes', authenticateToken, async (req, res) => {
  try {
    const incNo = randomCode('INC');
    const amt = Number(req.body.amount);
    const inc = await Income.create({ incomeNumber: incNo, ...req.body, amount: amt });
    const acc = await Account.findOne({ name: req.body.paymentAccount || 'Cash in Hand' });
    if (acc) {
      await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', amt, inc._id.toString(), `Other Income: ${req.body.category}`);
    }
    await AccountingService.recordTransaction(
      incNo,
      'Income',
      [
        { accountHead: req.body.paymentAccount || 'Cash in Hand', debit: amt, credit: 0 },
        { accountHead: `Income - ${req.body.category}`, debit: 0, credit: amt }
      ],
      `Other income: ${req.body.category}`
    );
    await logAudit(req, 'CREATE', 'Income', inc._id.toString(), { incomeNumber: incNo, amount: amt });
    res.status(201).json(inc);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/incomes/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Income.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Income not found' });

    const oldAcc = await Account.findOne({ name: existing.paymentAccount });
    if (oldAcc) await Account.findByIdAndUpdate(oldAcc._id, { $inc: { balance: -existing.amount } });

    const updated = await Income.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (updated) {
      const newAcc = await Account.findOne({ name: updated.paymentAccount });
      if (newAcc) await Account.findByIdAndUpdate(newAcc._id, { $inc: { balance: updated.amount } });
    }
    await logAudit(req, 'UPDATE', 'Income', req.params.id, { category: updated?.category, amount: updated?.amount });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/incomes/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Income.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Income not found' });

    const acc = await Account.findOne({ name: existing.paymentAccount });
    if (acc) await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -existing.amount } });
    await CashTransaction.deleteMany({ referenceId: existing._id.toString() });
    await GeneralLedger.deleteMany({ voucherNumber: existing.incomeNumber });
    await Income.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Income', req.params.id, { incomeNumber: existing.incomeNumber });
    res.json({ message: 'Income deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Accounts & Cash Transactions CRUD
// ----------------------------------------------------
app.get('/api/accounts', authenticateToken, async (req, res) => {
  res.json(await Account.find().sort({ createdAt: 1 }));
});
app.post('/api/accounts', authenticateToken, async (req, res) => {
  try {
    const acc = await Account.create(req.body);
    await logAudit(req, 'CREATE', 'Account', acc._id.toString(), { name: acc.name, balance: acc.balance });
    res.status(201).json(acc);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/accounts/:id', authenticateToken, async (req, res) => {
  try {
    const acc = await Account.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!acc) return res.status(404).json({ error: 'Account not found' });
    await logAudit(req, 'UPDATE', 'Account', req.params.id, { name: acc.name, balance: acc.balance });
    res.json(acc);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/accounts/:id', authenticateToken, async (req, res) => {
  try {
    await Account.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Account', req.params.id);
    res.json({ message: 'Account deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.get('/api/cash-transactions', authenticateToken, async (req, res) => {
  res.json(await CashTransaction.find().sort({ date: -1, createdAt: -1 }).limit(200));
});
app.post('/api/cash-transactions', authenticateToken, async (req, res) => {
  try {
    const { accountId, toAccountId, type, amount, description, date } = req.body;
    const amt = Number(amount);
    const acc = await Account.findById(accountId);
    if (!acc) return res.status(404).json({ error: 'Account not found' });

    const txnNo = randomCode('TXN');
    const created = await CashTransaction.create({
      transactionNumber: txnNo,
      accountId: acc._id,
      accountName: acc.name,
      type,
      amount: amt,
      description,
      date: date || new Date()
    });

    if (type === 'CashIn') {
      await Account.findByIdAndUpdate(acc._id, { $inc: { balance: amt } });
    } else if (type === 'CashOut') {
      await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -amt } });
    } else if (type === 'Transfer') {
      await Account.findByIdAndUpdate(acc._id, { $inc: { balance: -amt } });
      if (toAccountId && toAccountId !== accountId) {
        const dest = await Account.findById(toAccountId);
        if (dest) {
          await Account.findByIdAndUpdate(dest._id, { $inc: { balance: amt } });
          await CashTransaction.create({
            transactionNumber: randomCode('TXN'),
            accountId: dest._id,
            accountName: dest.name,
            type: 'CashIn',
            amount: amt,
            referenceId: created._id.toString(),
            description: `Transfer from ${acc.name}${description ? `: ${description}` : ''}`,
            date: date || new Date()
          });
        }
      }
    }

    await logAudit(req, 'CREATE', 'CashTransaction', created._id.toString(), { type, amount: amt, accountName: acc.name });
    res.status(201).json(created);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/cash-transactions/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await CashTransaction.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Transaction not found' });

    // Reverse old balance effect
    const oldDelta = existing.type === 'CashIn' ? -existing.amount : existing.amount;
    await Account.findByIdAndUpdate(existing.accountId, { $inc: { balance: oldDelta } });

    const acc = req.body.accountId ? await Account.findById(req.body.accountId) : await Account.findById(existing.accountId);
    const updated = await CashTransaction.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        accountId: acc?._id || existing.accountId,
        accountName: acc?.name || existing.accountName,
        amount: Number(req.body.amount ?? existing.amount)
      },
      { returnDocument: 'after' }
    );

    if (updated) {
      const newDelta = updated.type === 'CashIn' ? updated.amount : -updated.amount;
      await Account.findByIdAndUpdate(updated.accountId, { $inc: { balance: newDelta } });
    }
    await logAudit(req, 'UPDATE', 'CashTransaction', req.params.id, { amount: updated?.amount, type: updated?.type });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/cash-transactions/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await CashTransaction.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Transaction not found' });

    const reverseDelta = existing.type === 'CashIn' ? -existing.amount : existing.amount;
    await Account.findByIdAndUpdate(existing.accountId, { $inc: { balance: reverseDelta } });
    await CashTransaction.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'CashTransaction', req.params.id, { transactionNumber: existing.transactionNumber });
    res.json({ message: 'Transaction deleted and account balance restored' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// General Ledger CRUD (Manual Journal Entries)
// ----------------------------------------------------
app.get('/api/general-ledger', authenticateToken, async (req, res) => {
  res.json(await GeneralLedger.find().sort({ date: -1, createdAt: -1 }).limit(250));
});
app.post('/api/general-ledger', authenticateToken, async (req, res) => {
  try {
    const voucherNumber = req.body.voucherNumber || randomCode('JRN');
    const entry = await GeneralLedger.create({
      ...req.body,
      voucherNumber,
      voucherType: req.body.voucherType || 'Journal',
      debit: Number(req.body.debit || 0),
      credit: Number(req.body.credit || 0)
    });
    await logAudit(req, 'CREATE', 'GeneralLedger', entry._id.toString(), { voucherNumber, accountHead: entry.accountHead });
    res.status(201).json(entry);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/general-ledger/:id', authenticateToken, async (req, res) => {
  try {
    const entry = await GeneralLedger.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!entry) return res.status(404).json({ error: 'Ledger entry not found' });
    await logAudit(req, 'UPDATE', 'GeneralLedger', req.params.id, { voucherNumber: entry.voucherNumber });
    res.json(entry);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/general-ledger/:id', authenticateToken, async (req, res) => {
  try {
    await GeneralLedger.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'GeneralLedger', req.params.id);
    res.json({ message: 'Ledger entry deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Inventory Stock Movements CRUD
// ----------------------------------------------------
app.get('/api/stock-movements', authenticateToken, async (req, res) => {
  res.json(await StockMovement.find().sort({ date: -1 }).limit(200));
});
app.post('/api/stock-movements', authenticateToken, async (req, res) => {
  try {
    const { productId, type = 'Adjustment', quantity, referenceNumber, notes, date } = req.body;
    const prod = await Product.findById(productId);
    if (!prod) return res.status(404).json({ error: 'Product not found' });

    const qty = Number(quantity);
    const movement = await StockMovement.create({
      productId: prod._id,
      productName: prod.name,
      type,
      quantity: qty,
      referenceNumber: referenceNumber || randomCode('STK'),
      notes,
      date: date || new Date()
    });

    prod.currentStock = Math.max(0, Number(prod.currentStock) + qty);
    await prod.save();

    await logAudit(req, 'CREATE', 'StockMovement', movement._id.toString(), { productName: prod.name, quantity: qty, type });
    res.status(201).json(movement);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/stock-movements/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await StockMovement.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Stock movement not found' });

    const newQty = Number(req.body.quantity ?? existing.quantity);
    const diff = newQty - existing.quantity;
    if (diff !== 0 && existing.productId) {
      await Product.findByIdAndUpdate(existing.productId, { $inc: { currentStock: diff } });
    }

    const updated = await StockMovement.findByIdAndUpdate(req.params.id, { ...req.body, quantity: newQty }, { returnDocument: 'after' });
    await logAudit(req, 'UPDATE', 'StockMovement', req.params.id, { quantity: newQty });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/stock-movements/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await StockMovement.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Stock movement not found' });

    if (existing.productId) {
      const prod = await Product.findById(existing.productId);
      if (prod) {
        prod.currentStock = Math.max(0, prod.currentStock - existing.quantity);
        await prod.save();
      }
    }
    await StockMovement.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'StockMovement', req.params.id, { productName: existing.productName });
    res.json({ message: 'Stock movement deleted and product stock adjusted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Staff & Payroll CRUD
// ----------------------------------------------------
app.get('/api/employees', authenticateToken, async (req, res) => {
  res.json(await Employee.find().sort({ name: 1 }));
});
app.post('/api/employees', authenticateToken, async (req, res) => {
  try {
    const emp = await Employee.create(req.body);
    await logAudit(req, 'CREATE', 'Employee', emp._id.toString(), { name: emp.name, designation: emp.designation });
    res.status(201).json(emp);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/employees/:id', authenticateToken, async (req, res) => {
  try {
    const emp = await Employee.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    await logAudit(req, 'UPDATE', 'Employee', req.params.id, { name: emp.name, status: emp.status });
    res.json(emp);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/employees/:id', authenticateToken, async (req, res) => {
  try {
    await Employee.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Employee', req.params.id);
    res.json({ message: 'Employee deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

app.get('/api/salaries', authenticateToken, async (req, res) => {
  res.json(await Salary.find().populate('employeeId').sort({ createdAt: -1 }));
});
app.post('/api/salaries', authenticateToken, async (req, res) => {
  try {
    const emp = await Employee.findById(req.body.employeeId);
    if (!emp) return res.status(404).json({ error: 'Employee not found' });
    const basic = Number(req.body.basicSalary || 0);
    const allowances = Number(req.body.allowances || 0);
    const deductions = Number(req.body.deductions || 0);
    const net = basic + allowances - deductions;
    const sal = await Salary.create({
      ...req.body,
      employeeName: emp.name,
      basicSalary: basic,
      allowances,
      deductions,
      netPayable: net,
      paymentDate: req.body.status === 'Paid' ? new Date() : undefined
    });
    await logAudit(req, 'CREATE', 'Salary', sal._id.toString(), { employeeName: emp.name, month: sal.month, netPayable: net });
    res.status(201).json(sal);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/salaries/:id', authenticateToken, async (req, res) => {
  try {
    const existing = await Salary.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Salary record not found' });
    const basic = Number(req.body.basicSalary ?? existing.basicSalary);
    const allowances = Number(req.body.allowances ?? existing.allowances);
    const deductions = Number(req.body.deductions ?? existing.deductions);
    const net = basic + allowances - deductions;
    const status = req.body.status ?? existing.status;

    const updated = await Salary.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        basicSalary: basic,
        allowances,
        deductions,
        netPayable: net,
        status,
        paymentDate: status === 'Paid' ? (existing.paymentDate || new Date()) : undefined
      },
      { returnDocument: 'after' }
    );
    await logAudit(req, 'UPDATE', 'Salary', req.params.id, { status, netPayable: net });
    res.json(updated);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/salaries/:id', authenticateToken, async (req, res) => {
  try {
    await Salary.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'Salary', req.params.id);
    res.json({ message: 'Salary record deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// GST Filings CRUD
// ----------------------------------------------------
app.get('/api/gst-filings', authenticateToken, async (req, res) => {
  res.json(await GstFiling.find().sort({ createdAt: -1 }));
});
app.post('/api/gst-filings', authenticateToken, async (req, res) => {
  try {
    const outputTax = Number(req.body.outputTax || 0);
    const inputTaxCredit = Number(req.body.inputTaxCredit || 0);
    const netPayable = req.body.netPayable !== undefined ? Number(req.body.netPayable) : Math.max(0, outputTax - inputTaxCredit);
    const filing = await GstFiling.create({ ...req.body, outputTax, inputTaxCredit, netPayable });
    await logAudit(req, 'CREATE', 'GstFiling', filing._id.toString(), { returnType: filing.returnType, period: filing.period });
    res.status(201).json(filing);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/gst-filings/:id', authenticateToken, async (req, res) => {
  try {
    const filing = await GstFiling.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!filing) return res.status(404).json({ error: 'GST filing not found' });
    await logAudit(req, 'UPDATE', 'GstFiling', req.params.id, { status: filing.status, period: filing.period });
    res.json(filing);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/gst-filings/:id', authenticateToken, async (req, res) => {
  try {
    await GstFiling.findByIdAndDelete(req.params.id);
    await logAudit(req, 'DELETE', 'GstFiling', req.params.id);
    res.json({ message: 'GST filing deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Audit Logs CRUD
// ----------------------------------------------------
app.get('/api/audit-logs', authenticateToken, async (req, res) => {
  const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(200);
  res.json(logs);
});
app.post('/api/audit-logs', authenticateToken, async (req, res) => {
  try {
    const user = (req as any).user;
    const log = await AuditLog.create({
      userId: user?.userId || null,
      userName: req.body.userName || user?.name || 'Admin',
      action: req.body.action || 'CREATE',
      collectionName: req.body.collectionName || 'ComplianceNote',
      recordId: req.body.recordId || '',
      details: req.body.details || { note: req.body.note || '' },
      ipAddress: req.ip || '127.0.0.1'
    });
    res.status(201).json(log);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/audit-logs/:id', authenticateToken, async (req, res) => {
  try {
    await AuditLog.findByIdAndDelete(req.params.id);
    res.json({ message: 'Audit log deleted' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.delete('/api/audit-logs', authenticateToken, async (req, res) => {
  try {
    await AuditLog.deleteMany({});
    await logAudit(req, 'DELETE', 'AuditLog', '', { message: 'Cleared audit log history' });
    res.json({ message: 'Audit logs cleared' });
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// ----------------------------------------------------
// Vehicles & Fleet Management CRUD + Document Uploads
// ----------------------------------------------------
app.get('/api/vehicles', authenticateToken, async (req, res) => {
  try {
    const vehicles = await Vehicle.find().sort({ createdAt: -1 });
    res.json(vehicles);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/vehicles/:id', authenticateToken, async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    res.json(vehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/vehicles', authenticateToken, async (req, res) => {
  try {
    const payload = {
      ...req.body,
      registrationNumber: String(req.body.registrationNumber || '').trim().toUpperCase(),
      odometerKm: Number(req.body.odometerKm || 0),
      year: req.body.year ? Number(req.body.year) : undefined,
      documents: Array.isArray(req.body.documents) ? req.body.documents : [],
      updatedAt: new Date()
    };
    if (!payload.registrationNumber || !payload.vehicleName) {
      return res.status(400).json({ error: 'Registration number and vehicle name are required' });
    }
    const existing = await Vehicle.findOne({ registrationNumber: payload.registrationNumber });
    if (existing) {
      return res.status(400).json({ error: `Vehicle ${payload.registrationNumber} already exists` });
    }
    const vehicle = await Vehicle.create(payload);
    await logAudit(req, 'CREATE', 'Vehicle', vehicle._id.toString(), {
      registrationNumber: vehicle.registrationNumber,
      vehicleName: vehicle.vehicleName,
      status: vehicle.status,
      documentsCount: vehicle.documents?.length || 0
    });
    res.status(201).json(vehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/vehicles/:id', authenticateToken, async (req, res) => {
  try {
    const payload: any = {
      ...req.body,
      updatedAt: new Date()
    };
    if (payload.registrationNumber) {
      payload.registrationNumber = String(payload.registrationNumber).trim().toUpperCase();
    }
    if (payload.odometerKm !== undefined) {
      payload.odometerKm = Number(payload.odometerKm || 0);
    }
    if (payload.year !== undefined && payload.year !== '') {
      payload.year = Number(payload.year);
    }
    const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, payload, { returnDocument: 'after' });
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    await logAudit(req, 'UPDATE', 'Vehicle', vehicle._id.toString(), {
      registrationNumber: vehicle.registrationNumber,
      status: vehicle.status,
      documentsCount: vehicle.documents?.length || 0
    });
    res.json(vehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/vehicles/:id/status', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ['Active', 'On Trip', 'Under Maintenance', 'Idle', 'Inactive'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid vehicle status' });
    }
    const vehicle = await Vehicle.findByIdAndUpdate(
      req.params.id,
      { status, updatedAt: new Date() },
      { returnDocument: 'after' }
    );
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    await logAudit(req, 'UPDATE', 'Vehicle', vehicle._id.toString(), {
      registrationNumber: vehicle.registrationNumber,
      status
    });
    res.json(vehicle);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/vehicles/:id', authenticateToken, async (req, res) => {
  try {
    const vehicle = await Vehicle.findByIdAndDelete(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    await logAudit(req, 'DELETE', 'Vehicle', req.params.id, {
      registrationNumber: vehicle.registrationNumber,
      vehicleName: vehicle.vehicleName
    });
    res.json({ message: 'Vehicle deleted' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Settings CRUD
// ----------------------------------------------------
app.get('/api/settings', async (req, res) => {
  const set = (await Settings.findOne()) || (await Settings.create({}));
  res.json(set);
});
app.put('/api/settings/:id', authenticateToken, async (req, res) => {
  try {
    const set = await Settings.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    await logAudit(req, 'UPDATE', 'Settings', req.params.id, { businessName: set?.businessName });
    res.json(set);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.post('/api/settings/reset', authenticateToken, async (req, res) => {
  try {
    let set = await Settings.findOne();
    if (set) {
      Object.assign(set, DEFAULT_SETTINGS);
      await set.save();
    } else {
      set = await Settings.create(DEFAULT_SETTINGS);
    }
    await logAudit(req, 'UPDATE', 'Settings', set._id.toString(), { message: 'Settings reset to defaults' });
    res.json(set);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Seed API (supports { reset: true } to cleanly reload full dummy DB across all pages)
app.post('/api/seed', async (req, res) => {
  try {
    const forceReset = Boolean(req.body?.reset || req.query.reset === 'true');
    await seedDatabase(forceReset);
    res.json({ message: forceReset ? 'Full dummy database reset & loaded across all pages!' : 'Database seeded successfully' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ----------------------------------------------------
// Global Express Error Handler & Process Stability
// ----------------------------------------------------
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Express route error:', err?.message || err);
  if (!res.headersSent) {
    res.status(err?.status || 500).json({ error: err?.message || 'Internal server error' });
  }
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection (server kept alive):', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception (server kept alive):', err);
});

// ----------------------------------------------------
// MongoDB Memory Server Startup & Server Listen
// ----------------------------------------------------
let activeMongod: MongoMemoryServer | null = null;

async function startServer() {
  try {
    let mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      activeMongod = await MongoMemoryServer.create();
      mongoUri = activeMongod.getUri();
      console.log('Started MongoMemoryServer at:', mongoUri);
    }
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err);
  }

  if (mongoose.connection.readyState === 1) {
    try {
      await seedDatabase();
    } catch (err) {
      console.error('Database seed warning:', err);
    }
  }

  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      appType: 'spa',
      server: { middlewareMode: true, hmr: false, watch: null }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('service-worker.js') ||
            filePath.endsWith('manifest.json')
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        }
      })
    );
    app.get('*', (req, res) => {
      // Never serve index.html for missing JS/CSS/image assets
      if (/\.(js|mjs|css|png|jpg|jpeg|svg|ico|webp|woff2?|json|map)$/i.test(req.path)) {
        return res.status(404).end();
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const httpServer = app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`BizERP Pro running on http://localhost:${PORT} (${isProd ? 'production' : 'development'})`);
  });

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Close the other running server or set PORT=3001.`);
    } else {
      console.error('HTTP server error:', err);
    }
  });

  const gracefulShutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}. Shutting down BizERP Pro cleanly...`);
    httpServer.close(async () => {
      try {
        await mongoose.disconnect();
        if (activeMongod) await activeMongod.stop();
      } catch {}
      process.exit(0);
    });
  };

  process.once('SIGINT', () => gracefulShutdown('SIGINT'));
  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
});
