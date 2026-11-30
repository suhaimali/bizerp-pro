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
app.use(express.json({ limit: '10mb' }));

// Rate Limiting with validation options bypassed for proxy compatibility
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false, forwardedHeader: false },
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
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

const salesReturnSchema = new mongoose.Schema({
  returnNumber: { type: String, required: true, unique: true },
  originalInvoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Sale' },
  invoiceNumber: { type: String },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
  customerName: { type: String },
  returnDate: { type: Date, default: Date.now },
  items: [saleItemSchema],
  refundAmount: { type: Number, required: true },
  reason: { type: String },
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

const settingsSchema = new mongoose.Schema({
  businessName: { type: String, default: 'My Enterprise India Pvt Ltd' },
  tagline: { type: String, default: 'Wholesale & Retail ERP Solution' },
  phone: { type: String, default: '+91 98765 43210' },
  email: { type: String, default: 'support@bizerppro.in' },
  address: { type: String, default: '104, Commercial Plaza, MG Road, Mumbai' },
  state: { type: String, default: 'Maharashtra' },
  pinCode: { type: String, default: '400001' },
  gstin: { type: String, default: '27AABCU9603R1ZN' },
  invoicePrefix: { type: String, default: 'INV-2026-' },
  currencySymbol: { type: String, default: '₹' },
  financialYear: { type: String, default: '2026-2027' },
  invoiceFooter: { type: String, default: 'Thank you for your business! Goods once sold will not be taken back.' }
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
const SalesReturn = mongoose.model('SalesReturn', salesReturnSchema);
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
const Settings = mongoose.model('Settings', settingsSchema);

// ----------------------------------------------------
// Centralized AccountingService (Double-Entry & Transactions)
// ----------------------------------------------------
class AccountingService {
  static async recordTransaction(voucherNumber: string, voucherType: any, entries: Array<{ accountHead: string; debit: number; credit: number }>, narration: string, session?: any) {
    for (const entry of entries) {
      if (session) {
        await GeneralLedger.create([{
          voucherNumber,
          voucherType,
          accountHead: entry.accountHead,
          debit: entry.debit,
          credit: entry.credit,
          narration
        }], { session });
      } else {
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
  }

  static async recordCashTransaction(accountId: string, accountName: string, type: 'CashIn' | 'CashOut' | 'Transfer', amount: number, referenceId: string, description: string, session?: any) {
    const txnNo = 'TXN-' + Math.floor(100000 + Math.random() * 900000);
    if (session) {
      await CashTransaction.create([{
        transactionNumber: txnNo,
        accountId,
        accountName,
        type,
        amount,
        referenceId,
        description
      }], { session });
      await Account.findByIdAndUpdate(accountId, { $inc: { balance: type === 'CashIn' ? amount : -amount } }, { session });
    } else {
      await CashTransaction.create({
        transactionNumber: txnNo,
        accountId,
        accountName,
        type,
        amount,
        referenceId,
        description
      });
      await Account.findByIdAndUpdate(accountId, { $inc: { balance: type === 'CashIn' ? amount : -amount } });
    }
  }
}

// ----------------------------------------------------
// Audit Logging Helper
// ----------------------------------------------------
async function logAudit(req: Request, action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT', collectionName: string, recordId?: string, details?: any) {
  try {
    const user = (req as any).user;
    const xForwarded = req.headers['x-forwarded-for'];
    const ip = Array.isArray(xForwarded) ? xForwarded[0] : (xForwarded || req.ip || '127.0.0.1');

    await AuditLog.create({
      userId: user?._id || null,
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
async function seedDatabase() {
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await User.create({
      name: 'Super Admin',
      email: 'admin@bizerppro.in',
      password: hashedPassword,
      role: 'Business Owner',
      permissions: ['ALL']
    });

    await Account.create([
      { name: 'Cash in Hand', accountType: 'Cash', balance: 50000 },
      { name: 'HDFC Current Account', accountType: 'Bank', accountNumber: '50200012345678', bankName: 'HDFC Bank', ifscCode: 'HDFC0001234', balance: 250000 },
      { name: 'UPI / Google Pay', accountType: 'UPI', accountNumber: '9876543210@paytm', balance: 15000 }
    ]);

    await Settings.create({});

    await Category.create([
      { name: 'Electronics', description: 'Computers, Phones, Gadgets' },
      { name: 'Groceries', description: 'Staples, Packaged Foods' },
      { name: 'Hardware', description: 'Tools and Building supplies' }
    ]);

    await Brand.create([
      { name: 'Samsung', description: 'Global electronics brand' },
      { name: 'Dell', description: 'Computing solutions' },
      { name: 'Tata', description: 'Trusted Indian consumer products' }
    ]);

    const cust = await Customer.create({
      name: 'Rahul Traders',
      phone: '9876543210',
      email: 'rahul@traders.in',
      address: 'Shop 12, Market Yard',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411001',
      gstin: '27AAAAA0000A1Z5',
      openingBalance: 0,
      currentBalance: 0,
      customerType: 'Wholesale'
    });

    const supp = await Supplier.create({
      name: 'Apex Distributors',
      phone: '9123456789',
      email: 'sales@apexdist.in',
      address: 'Industrial Area',
      state: 'Maharashtra',
      gstin: '27BBBBB1111B1Z2',
      openingBalance: 0,
      currentBalance: 0
    });

    await Product.create({
      name: 'Wireless Bluetooth Keyboard',
      code: 'PRD-001',
      barcode: '8901234567890',
      category: 'Electronics',
      brand: 'Dell',
      description: 'Ergonomic wireless keyboard with USB receiver',
      purchasePrice: 800,
      sellingPrice: 1299,
      wholesalePrice: 1100,
      unit: 'Pcs',
      openingStock: 50,
      currentStock: 50,
      minimumStock: 5,
      gstRate: 18,
      hsnCode: '8471',
      supplierId: supp._id
    });

    await Service.create({
      name: 'Computer Annual Maintenance (AMC)',
      code: 'SRV-001',
      description: 'Yearly hardware and software support service',
      price: 5000,
      gstRate: 18,
      category: 'IT Services'
    });

    console.log('Database seeded successfully with initial enterprise records.');
  }
}

// ----------------------------------------------------
// API Routes
// ----------------------------------------------------

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: 'User already exists with this email' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashedPassword, role: role || 'Administrator', permissions: ['ALL'] });
    
    await logAudit(req, 'CREATE', 'User', user._id.toString(), { name, email, role });
    res.status(201).json({ message: 'User registered successfully', userId: user._id });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !user.isActive) return res.status(401).json({ error: 'Invalid credentials or inactive account' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: 'Invalid credentials' });

    const accessToken = jwt.sign({ userId: user._id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '1d' });
    const refreshToken = jwt.sign({ userId: user._id }, JWT_REFRESH_SECRET, { expiresIn: '7d' });

    user.refreshToken = refreshToken;
    await user.save();

    await logAudit(req, 'LOGIN', 'User', user._id.toString(), { email });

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

      const accessToken = jwt.sign({ userId: user._id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '1d' });
      res.json({ accessToken });
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/dashboard/stats', authenticateToken, async (req: Request, res: Response) => {
  try {
    const totalSalesAgg = await Sale.aggregate([{ $group: { _id: null, total: { $sum: '$grandTotal' }, paid: { $sum: '$amountPaid' }, due: { $sum: '$balanceDue' } } }]);
    const totalPurchasesAgg = await Purchase.aggregate([{ $group: { _id: null, total: { $sum: '$grandTotal' }, paid: { $sum: '$amountPaid' }, due: { $sum: '$balanceDue' } } }]);
    const totalExpensesAgg = await Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]);
    const totalIncomesAgg = await Income.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]);

    const totalCustomers = await Customer.countDocuments();
    const totalSuppliers = await Supplier.countDocuments();
    const totalProducts = await Product.countDocuments();
    const lowStockProducts = await Product.countDocuments({ $expr: { $lte: ['$currentStock', '$minimumStock'] } });

    const custBalanceAgg = await Customer.aggregate([{ $group: { _id: null, total: { $sum: '$currentBalance' } } }]);
    const suppBalanceAgg = await Supplier.aggregate([{ $group: { _id: null, total: { $sum: '$currentBalance' } } }]);

    const accounts = await Account.find();
    const cashInHand = accounts.find(a => a.name === 'Cash in Hand')?.balance || 0;
    const bankBalance = accounts.filter(a => a.accountType === 'Bank').reduce((sum, a) => sum + a.balance, 0);
    const onlineBalance = accounts.filter(a => a.accountType === 'UPI' || a.accountType === 'Online').reduce((sum, a) => sum + a.balance, 0);

    const recentSales = await Sale.find().sort({ createdAt: -1 }).limit(5);
    const recentPurchases = await Purchase.find().sort({ createdAt: -1 }).limit(5);

    const monthlySales = await Sale.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$invoiceDate' } },
          totalSales: { $sum: '$grandTotal' },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } },
      { $limit: 6 }
    ]);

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
      lowStockProducts,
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

// Customers
app.get('/api/customers', authenticateToken, async (req, res) => { res.json(await Customer.find().sort({ name: 1 })); });
app.post('/api/customers', authenticateToken, async (req, res) => {
  try {
    const item = await Customer.create(req.body);
    await logAudit(req, 'CREATE', 'Customer', item._id.toString(), req.body);
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/customers/:id', authenticateToken, async (req, res) => {
  try {
    const item = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true });
    await logAudit(req, 'UPDATE', 'Customer', req.params.id, req.body);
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

// Suppliers
app.get('/api/suppliers', authenticateToken, async (req, res) => { res.json(await Supplier.find().sort({ name: 1 })); });
app.post('/api/suppliers', authenticateToken, async (req, res) => {
  try {
    const item = await Supplier.create(req.body);
    await logAudit(req, 'CREATE', 'Supplier', item._id.toString(), req.body);
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/suppliers/:id', authenticateToken, async (req, res) => {
  try {
    const item = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true });
    await logAudit(req, 'UPDATE', 'Supplier', req.params.id, req.body);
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

// Categories & Brands
app.get('/api/categories', authenticateToken, async (req, res) => { res.json(await Category.find()); });
app.post('/api/categories', authenticateToken, async (req, res) => { res.status(201).json(await Category.create(req.body)); });
app.get('/api/brands', authenticateToken, async (req, res) => { res.json(await Brand.find()); });
app.post('/api/brands', authenticateToken, async (req, res) => { res.status(201).json(await Brand.create(req.body)); });

// Products
app.get('/api/products', authenticateToken, async (req, res) => { res.json(await Product.find().sort({ name: 1 })); });
app.post('/api/products', authenticateToken, async (req, res) => {
  try {
    const data = { ...req.body, currentStock: req.body.openingStock || 0 };
    const item = await Product.create(data);
    if (data.openingStock > 0) {
      await StockMovement.create({
        productId: item._id,
        productName: item.name,
        type: 'Opening',
        quantity: data.openingStock,
        notes: 'Opening Stock Entry'
      });
    }
    await logAudit(req, 'CREATE', 'Product', item._id.toString(), data);
    res.status(201).json(item);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});
app.put('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    const item = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    await logAudit(req, 'UPDATE', 'Product', req.params.id, req.body);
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

// Services
app.get('/api/services', authenticateToken, async (req, res) => { res.json(await Service.find().sort({ name: 1 })); });
app.post('/api/services', authenticateToken, async (req, res) => { res.status(201).json(await Service.create(req.body)); });

// Sales
app.get('/api/sales', authenticateToken, async (req, res) => { res.json(await Sale.find().sort({ createdAt: -1 })); });

app.post('/api/sales', authenticateToken, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { customerId, items, subtotal, totalDiscount, totalTax, cgstTotal, sgstTotal, igstTotal, grandTotal, amountPaid, paymentMethod, notes } = req.body;
    const balanceDue = Math.max(0, grandTotal - amountPaid);
    const paymentStatus = balanceDue === 0 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Unpaid';

    const count = await Sale.countDocuments();
    const invoiceNumber = 'INV-2026-' + String(count + 1).padStart(4, '0');

    const customer = await Customer.findById(customerId).session(session);
    if (!customer) throw new Error('Customer not found');

    const sale = await Sale.create([{
      invoiceNumber,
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
      grandTotal,
      amountPaid,
      balanceDue,
      paymentMethod,
      paymentStatus,
      notes,
      createdBy: (req as any).user?.name || 'Admin'
    }], { session });

    const newSale = sale[0];

    for (const item of items) {
      if (item.itemType === 'Product' && item.productId) {
        const prod = await Product.findById(item.productId).session(session);
        if (prod) {
          prod.currentStock -= item.quantity;
          await prod.save({ session });

          await StockMovement.create([{
            productId: prod._id,
            productName: prod.name,
            type: 'Sale',
            quantity: -item.quantity,
            referenceNumber: invoiceNumber,
            notes: `Sold to ${customer.name}`
          }], { session });
        }
      }
    }

    customer.currentBalance += balanceDue;
    await customer.save({ session });

    const debitAccount = amountPaid > 0 ? (paymentMethod === 'Cash' ? 'Cash in Hand' : 'Bank Account') : 'Accounts Receivable';
    const accountingEntries = [
      { accountHead: debitAccount, debit: grandTotal, credit: 0 },
      { accountHead: 'Sales Revenue', debit: 0, credit: subtotal }
    ];
    if (totalTax > 0) {
      accountingEntries.push({ accountHead: 'Output GST Payable', debit: 0, credit: totalTax });
    }

    await AccountingService.recordTransaction(invoiceNumber, 'Sale', accountingEntries, `Sales Invoice ${invoiceNumber} for ${customer.name}`, session);

    if (amountPaid > 0) {
      const accountName = paymentMethod === 'Cash' ? 'Cash in Hand' : 'HDFC Current Account';
      const acc = await Account.findOne({ name: accountName }).session(session);
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', amountPaid, newSale._id.toString(), `Collection for Sale ${invoiceNumber}`, session);
      }
    }

    await session.commitTransaction();
    session.endSession();

    await logAudit(req, 'CREATE', 'Sale', newSale._id.toString(), { invoiceNumber, grandTotal });
    res.status(201).json(newSale);
  } catch (err: any) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ error: err.message });
  }
});

// Purchases
app.get('/api/purchases', authenticateToken, async (req, res) => { res.json(await Purchase.find().sort({ createdAt: -1 })); });

app.post('/api/purchases', authenticateToken, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { supplierId, supplierBillNumber, items, subtotal, totalTax, additionalCharges, grandTotal, amountPaid, paymentMethod, notes } = req.body;
    const balanceDue = Math.max(0, grandTotal - amountPaid);
    const paymentStatus = balanceDue === 0 ? 'Paid' : amountPaid > 0 ? 'Partial' : 'Unpaid';

    const count = await Purchase.countDocuments();
    const purchaseInvoiceNumber = 'PUR-2026-' + String(count + 1).padStart(4, '0');

    const supplier = await Supplier.findById(supplierId).session(session);
    if (!supplier) throw new Error('Supplier not found');

    const purchase = await Purchase.create([{
      purchaseInvoiceNumber,
      supplierId,
      supplierName: supplier.name,
      supplierBillNumber,
      items,
      subtotal,
      totalTax,
      additionalCharges,
      grandTotal,
      amountPaid,
      balanceDue,
      paymentMethod,
      paymentStatus,
      notes
    }], { session });

    const newPurchase = purchase[0];

    for (const item of items) {
      const prod = await Product.findById(item.productId).session(session);
      if (prod) {
        prod.currentStock += item.quantity;
        prod.purchasePrice = item.purchaseRate;
        await prod.save({ session });

        await StockMovement.create([{
          productId: prod._id,
          productName: prod.name,
          type: 'Purchase',
          quantity: item.quantity,
          referenceNumber: purchaseInvoiceNumber,
          notes: `Purchased from ${supplier.name}`
        }], { session });
      }
    }

    supplier.currentBalance += balanceDue;
    await supplier.save({ session });

    const creditAccount = amountPaid > 0 ? (paymentMethod === 'Cash' ? 'Cash in Hand' : 'Bank Account') : 'Accounts Payable';
    await AccountingService.recordTransaction(purchaseInvoiceNumber, 'Purchase', [
      { accountHead: 'Purchase Inventory', debit: subtotal, credit: 0 },
      { accountHead: 'Input GST Receivable', debit: totalTax, credit: 0 },
      { accountHead: creditAccount, debit: 0, credit: grandTotal }
    ], `Purchase Bill ${purchaseInvoiceNumber} from ${supplier.name}`, session);

    if (amountPaid > 0) {
      const accountName = paymentMethod === 'Cash' ? 'Cash in Hand' : 'HDFC Current Account';
      const acc = await Account.findOne({ name: accountName }).session(session);
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', amountPaid, newPurchase._id.toString(), `Payment for Purchase ${purchaseInvoiceNumber}`, session);
      }
    }

    await session.commitTransaction();
    session.endSession();

    await logAudit(req, 'CREATE', 'Purchase', newPurchase._id.toString(), { purchaseInvoiceNumber, grandTotal });
    res.status(201).json(newPurchase);
  } catch (err: any) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ error: err.message });
  }
});

// Payments
app.get('/api/payments', authenticateToken, async (req, res) => { res.json(await Payment.find().sort({ createdAt: -1 })); });

app.post('/api/payments', authenticateToken, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { type, partyId, partyName, amount, paymentMethod, referenceNumber, notes } = req.body;
    const paymentNumber = 'PAY-' + Math.floor(100000 + Math.random() * 900000);

    const payment = await Payment.create([{
      paymentNumber,
      type,
      partyId,
      partyName,
      amount,
      paymentMethod,
      referenceNumber,
      notes
    }], { session });

    if (type === 'CustomerCollection') {
      const cust = await Customer.findById(partyId).session(session);
      if (cust) {
        cust.currentBalance = Math.max(0, cust.currentBalance - amount);
        await cust.save({ session });
      }
      const acc = await Account.findOne({ name: paymentMethod === 'Cash' ? 'Cash in Hand' : 'HDFC Current Account' }).session(session);
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', amount, payment[0]._id.toString(), `Collection from ${partyName}`, session);
      }
    } else {
      const supp = await Supplier.findById(partyId).session(session);
      if (supp) {
        supp.currentBalance = Math.max(0, supp.currentBalance - amount);
        await supp.save({ session });
      }
      const acc = await Account.findOne({ name: paymentMethod === 'Cash' ? 'Cash in Hand' : 'HDFC Current Account' }).session(session);
      if (acc) {
        await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', amount, payment[0]._id.toString(), `Payment to ${partyName}`, session);
      }
    }

    await session.commitTransaction();
    session.endSession();

    await logAudit(req, 'CREATE', 'Payment', payment[0]._id.toString(), { type, amount, partyName });
    res.status(201).json(payment[0]);
  } catch (err: any) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ error: err.message });
  }
});

// Expenses
app.get('/api/expenses', authenticateToken, async (req, res) => { res.json(await Expense.find().sort({ createdAt: -1 })); });
app.post('/api/expenses', authenticateToken, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { category, description, amount, paymentAccount, paymentMethod, referenceNumber } = req.body;
    const expenseNumber = 'EXP-' + Math.floor(100000 + Math.random() * 900000);

    const expense = await Expense.create([{
      expenseNumber,
      category,
      description,
      amount,
      paymentAccount,
      paymentMethod,
      referenceNumber
    }], { session });

    const acc = await Account.findOne({ name: paymentAccount }).session(session);
    if (acc) {
      await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashOut', amount, expense[0]._id.toString(), `Expense: ${category} - ${description}`, session);
    }

    await AccountingService.recordTransaction(expenseNumber, 'Expense', [
      { accountHead: `Expense - ${category}`, debit: amount, credit: 0 },
      { accountHead: paymentAccount, debit: 0, credit: amount }
    ], `Expense payment for ${category}`, session);

    await session.commitTransaction();
    session.endSession();

    await logAudit(req, 'CREATE', 'Expense', expense[0]._id.toString(), { expenseNumber, amount, category });
    res.status(201).json(expense[0]);
  } catch (err: any) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ error: err.message });
  }
});

// Incomes
app.get('/api/incomes', authenticateToken, async (req, res) => { res.json(await Income.find().sort({ createdAt: -1 })); });
app.post('/api/incomes', authenticateToken, async (req, res) => {
  try {
    const incNo = 'INC-' + Math.floor(100000 + Math.random() * 900000);
    const inc = await Income.create({ incomeNumber: incNo, ...req.body });
    const acc = await Account.findOne({ name: req.body.paymentAccount || 'Cash in Hand' });
    if (acc) {
      await AccountingService.recordCashTransaction(acc._id.toString(), acc.name, 'CashIn', req.body.amount, inc._id.toString(), `Other Income: ${req.body.category}`);
    }
    await logAudit(req, 'CREATE', 'Income', inc._id.toString(), req.body);
    res.status(201).json(inc);
  } catch (err: any) { res.status(400).json({ error: err.message }); }
});

// Accounts & Ledgers
app.get('/api/accounts', authenticateToken, async (req, res) => { res.json(await Account.find()); });
app.post('/api/accounts', authenticateToken, async (req, res) => { res.status(201).json(await Account.create(req.body)); });
app.get('/api/cash-transactions', authenticateToken, async (req, res) => { res.json(await CashTransaction.find().sort({ date: -1 }).limit(100)); });
app.get('/api/general-ledger', authenticateToken, async (req, res) => { res.json(await GeneralLedger.find().sort({ date: -1 }).limit(150)); });

// Inventory & Stock Movements
app.get('/api/stock-movements', authenticateToken, async (req, res) => { res.json(await StockMovement.find().sort({ date: -1 }).limit(100)); });

// Staff & Payroll
app.get('/api/employees', authenticateToken, async (req, res) => { res.json(await Employee.find()); });
app.post('/api/employees', authenticateToken, async (req, res) => { res.status(201).json(await Employee.create(req.body)); });
app.get('/api/salaries', authenticateToken, async (req, res) => { res.json(await Salary.find().populate('employeeId')); });
app.post('/api/salaries', authenticateToken, async (req, res) => {
  const emp = await Employee.findById(req.body.employeeId);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  const net = req.body.basicSalary + (req.body.allowances || 0) - (req.body.deductions || 0);
  const sal = await Salary.create({ ...req.body, employeeName: emp.name, netPayable: net });
  res.status(201).json(sal);
});

// Audit Logs
app.get('/api/audit-logs', authenticateToken, async (req, res) => {
  const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(100);
  res.json(logs);
});

// Settings
app.get('/api/settings', async (req, res) => {
  const set = await Settings.findOne() || await Settings.create({});
  res.json(set);
});
app.put('/api/settings/:id', authenticateToken, async (req, res) => {
  const set = await Settings.findByIdAndUpdate(req.params.id, req.body, { new: true });
  await logAudit(req, 'UPDATE', 'Settings', req.params.id, req.body);
  res.json(set);
});

// Seed API
app.post('/api/seed', async (req, res) => {
  await seedDatabase();
  res.json({ message: 'Database seeded successfully' });
});

// ----------------------------------------------------
// MongoDB Memory Server Startup & Server Listen
// ----------------------------------------------------
async function startServer() {
  try {
    let mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      const mongod = await MongoMemoryServer.create();
      mongoUri = mongod.getUri();
      console.log('Started MongoMemoryServer at:', mongod.getUri());
    }
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB successfully.');
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err);
  }

  await seedDatabase();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false }
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`BizERP Pro running on port ${PORT}`);
  });
}

startServer();
