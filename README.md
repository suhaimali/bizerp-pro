# BizERP Pro — Business ERP, Optional GST Accounting, Fleet & Attendance Suite

> A modern, pure-light, fully responsive **Business ERP Web Application & Standalone PWA** for SMEs, wholesalers, distributors, and service businesses — featuring optional GST / Non-GST invoicing, role-scoped access control (RBAC), clean URL routing (`/login`, `/dashboard`, `/sales`, etc.), double-entry accounting, inventory control, A-to-Z Vehicles & Fleet management, Staff Attendance & Payroll sync, and print-ready **A4 Portrait jsPDF** exports.

**Designed by [SuhaimSoft](https://suhaimsoft.com)**

---

## Table of Contents

1. [Key Highlights](#key-highlights)
2. [Tech Stack](#tech-stack)
3. [All 20 ERP Modules & Features (A to Z)](#all-20-erp-modules--features-a-to-z)
4. [Complete Folder & File Structure](#complete-folder--file-structure)
5. [REST API Endpoints Reference](#rest-api-endpoints-reference)
6. [Getting Started & Installation](#getting-started--installation)
7. [Environment Variables](#environment-variables)
8. [Available Scripts](#available-scripts)
9. [Default Login Credentials](#default-login-credentials)
10. [PWA & Offline Support](#pwa--offline-support)
11. [Credits](#credits)

---

## Key Highlights

- **Pure Light, Modern Executive UI** — Crisp white and warm-slate pure-light interface across every screen with a clean minimal login page, simple dashboard welcome header, and fully responsive `SuhaimSoft` footer.
- **100% Responsive Web App & Clean URLs** — Adapts smoothly across mobile, tablet, and desktop with clean History API URLs (`/login`, `/dashboard`, `/sales`, `/purchases`, `/vehicles`, `/attendance`, `/settings`, etc.) and browser Back/Forward support.
- **Role-Based Access Control (RBAC)** — Includes 8 built-in roles (`Business Owner`, `Administrator`, `Manager`, `Accountant`, `Sales Staff`, `Inventory Officer`, `Fleet Coordinator`, `Viewer`), unlimited custom roles, live granular `Module × Action` Permission Matrix, and role-scoped Dashboard & navigation.
- **Optional GST & Non-GST Billing** — Switch business-wide tax defaults in **Business Settings** or toggle **With GST / Without GST** 1-click on every invoice and purchase bill with automatic GST/Non-GST PDF formatting.
- **Instant Navigation & Accessible Forms** — Smooth zero-overlay module transitions (`PageLoader` disabled) and full browser/DevTools form compliance (`id`, `name`, `htmlFor`, `autoComplete`, and ARIA labels across all forms).
- **Full CRUD + Filtering + Pagination on Every Table** — Multi-criteria filters, live search, sorting, Reset Filters, and row controls (`5 / 10 / 25 / 50 / All`).
- **A4 Portrait jsPDF Engine + CSV Exports** — Every register, invoice, purchase voucher, payment receipt, salary payslip, Profit & Loss statement, and vehicle profile downloads directly as a clean **A4 Portrait PDF** (no browser print popups) or **CSV**.
- **Vehicles & Fleet Document Uploading System** — Register fleet vehicles, update live statuses in 1 click, track Insurance/PUC/Permit/Fitness expiry alerts, upload vehicle photos and multi-file compliance documents (PDF/JPG/PNG/WEBP/DOC) with built-in preview & download.
- **Zero-Setup Dual Storage** — Runs with **Express + Mongoose + MongoDB** (auto-starts an in-memory `mongodb-memory-server` with realistic Indian seed data if `MONGODB_URI` is not set) and seamlessly falls back to a persistent `localStorage` Dummy DB when offline.
- **Clean Standalone PWA** — Standard `manifest.json` (`display: "standalone"`, white `#FFFFFF` titlebar) and network-first `service-worker.js`.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React Icons |
| **Backend** | Node.js, Express 4, TSX, CORS, Express Rate Limit |
| **Database** | MongoDB + Mongoose 9 (`mongodb-memory-server` auto-fallback) |
| **Authentication** | JWT (`jsonwebtoken`) + `bcryptjs` password hashing |
| **PDF & Data Exports** | `jspdf` + `jspdf-autotable` (A4 Portrait), custom CSV exporter |
| **PWA** | Web App Manifest (`manifest.json`), Network-First Service Worker (`service-worker.js`) |

---

## All 20 ERP Modules & Features (A to Z)

### Overview
1. **Dashboard (`Dashboard.tsx`)**
   - Clean personalized time-of-day welcome header (`Good morning/afternoon/evening, <Name>` + current date) and role-scoped quick-action shortcuts (`+ New Invoice`, `Purchase`, `Stock`, `Fleet`, `Payment`, `Attendance`, `Refresh`).
   - Role-scoped executive KPI cards (Total Revenue, Net Profit & Margin, Total Liquidity, Receivables & Low Stock) plus Today's Staff Attendance and Live Fleet status strips.
   - Smooth cubic-spline SVG **Monthly Sales Trend** chart with 6M Total, Monthly Avg, and Peak badges.
   - Segmented **Treasury Breakdown** (Bank Accounts, Cash in Hand, UPI/Online), directory counts, Low Stock watchlist, and Recent Sales & Purchases tables.

### Sales & Parties
2. **Sales & Invoicing (`Sales.tsx`)**
   - Full GST Tax Invoice creation & editing with multiple product/service line items, automatic CGST/SGST/IGST calculation, discounts, payment status (`Paid` / `Partial` / `Unpaid`), and automatic stock deduction + General Ledger double-entry posting.
   - Invoice preview modal, 1-click A4 Portrait GST Invoice PDF, Sales Register PDF, and CSV export.
3. **Purchases (`Purchases.tsx`)**
   - Supplier purchase bills with GST input tax credit (ITC), additional charges, payment status tracking, automatic stock addition, and General Ledger posting.
   - Individual Purchase Voucher A4 PDF, Purchase Register PDF, and CSV export.
4. **Customers (`Customers.tsx`)**
   - Customer directory (`Retail`, `Wholesale`, `Distributor`) with GSTIN, address, opening/current receivable balance tracking, profile view, full CRUD, CSV & PDF exports.
5. **Suppliers (`Suppliers.tsx`)**
   - Vendor directory with GSTIN, state, contact details, payable balance tracking, full CRUD, CSV & PDF exports.

### Inventory & Fleet
6. **Products & Stock (`Products.tsx`)**
   - Complete product SKU catalog with HSN codes, purchase/selling/wholesale pricing, GST slabs, categories, brands, minimum stock thresholds, low-stock badges, full CRUD, CSV & PDF exports.
7. **Services (`Services.tsx`)**
   - Service catalog (AMC, installation, consulting, maintenance) with service codes, GST rates, categories, pricing, full CRUD, CSV & PDF exports.
8. **Stock Movements (`Inventory.tsx`)**
   - Complete stock ledger tracking `Opening`, `Purchase`, `Sale`, `SalesReturn`, `PurchaseReturn`, and manual `Adjustment` entries with low-stock alert banner, full CRUD, CSV & PDF exports.
9. **Vehicles & Fleet (`Vehicles.tsx`)**
   - Complete fleet register with Registration/Plate No., Model, Make, Type (`Truck`, `Mini Truck / Tempo`, `Delivery Van`, `Pickup`, `Car`, `Two-Wheeler`, `Heavy Trailer`), Fuel Type, Load Capacity, Year, Color, Odometer (km), Assigned Driver Name & Phone, Location/Route, RC/Chassis/Engine numbers, and Service dates.
   - **Live 1-Click Status Switcher**: `Active`, `On Trip`, `Under Maintenance`, `Idle`, `Inactive`.
   - **Compliance Expiry Alerts**: Automatic color-coded status (`Valid`, `Expiring Soon ≤30d`, `Expired`) for **Insurance**, **PUC / Pollution**, **Permit**, and **Fitness Certificate**.
   - **Photo & Document Uploading System**: Upload vehicle photos (auto-compressed) and attach unlimited documents (`RC Book`, `Insurance`, `PUC / Pollution`, `Permit`, `Fitness Certificate`, `Driver License`, `Service Bill`, `Vehicle Photo`, `Other`) in PDF, JPG, PNG, WEBP, or DOC formats via drag-and-drop or file picker, with built-in **Image & PDF Preview Modal**, **Download**, and **Delete**.
   - Exports: Fleet Register CSV, Fleet Register A4 Portrait PDF, and Individual Vehicle Profile Sheet A4 Portrait PDF.

### Finance & Tax
10. **Payments (`Payments.tsx`)**
    - Record **Customer Collections** (Money In) and **Supplier Payments** (Money Out) across Cash, Bank Transfer, UPI, Cheque, etc., automatically reconciling party balances and accounts.
    - Individual Payment Receipt A4 PDF, Payments Register PDF, and CSV export.
11. **Bank Accounts (`BankAccounts.tsx`)**
    - Dedicated treasury manager for Cash, Bank Current/Savings, and UPI accounts with account numbers, bank names, IFSC codes, live balances, full CRUD, CSV & PDF exports.
12. **Cash Book (`CashBook.tsx`)**
    - Dedicated cash & bank flow ledger tracking `CashIn`, `CashOut`, and inter-account `Transfer` transactions with account filtering, full CRUD, CSV & PDF exports.
13. **Income & Expenses (`Expenses.tsx`)**
    - Dual-tab manager for **Operating Expenses** (Rent, Utilities, Fuel, Maintenance, etc.) and **Other Business Incomes**, linked to payment accounts and double-entry ledger, with full CRUD, CSV & PDF exports.
14. **GST & Filings (`GST.tsx`)**
    - Live GST summary calculating Output Tax, Input Tax Credit (ITC), and Net GST Payable from Sales & Purchases, plus a full **GST Return Filing Register** (`GSTR-1`, `GSTR-3B`, `GSTR-9`) with ARN numbers, filing status (`Pending` / `Filed` / `Paid`), CSV & PDF exports.
15. **Financial Reports (`Reports.tsx`)**
    - **Profit & Loss Statement** (Gross Profit, Operating Expenses, Net Profit & Margin, Liquidity Snapshot + dedicated A4 Portrait P&L PDF).
    - **Trial Balance** (auto-aggregated debits & credits across all account heads).
    - **General Ledger** (complete double-entry voucher journal with manual journal entry creation, edit/delete, filtering, CSV & PDF exports).

### Admin, Staff & Configuration
16. **Staff & Payroll (`Staff.tsx`)**
    - Dual-tab **Employee Directory** and **Monthly Payroll / Salary Slips** synced directly with worked days, LOP deductions, and approved overtime hours, with 1-click **Salary Payslip A4 Portrait PDF**, CSV & PDF exports.
17. **Staff Attendance (`Attendance.tsx`)**
    - Full Attendance & Workforce suite: **Live Self-Service Punch (In / Break / Out)**, **Daily Attendance Register** (with Bulk CSV/Code import), **Monthly Muster Matrix**, **Leave Management & Balances**, **Leave & Overtime Approvals**, **Shifts & Holiday Calendar**, and **Payroll Sync & Policy**.
18. **Team & Users (`TeamUsers.tsx` + `RolesMatrixPanel.tsx`)**
    - Portal team directory with live role assignment, Active/Inactive access state, custom role builder, cloning, and granular **Module × Action Permission Matrix** (`view`, `create`, `edit`, `delete`, `approve` / `manage`).
19. **Audit Logs (`AuditLogs.tsx`)**
    - Complete activity & compliance trail logging `CREATE`, `UPDATE`, `DELETE`, `LOGIN`, and `LOGOUT` events across every module, with payload inspection modal, manual compliance notes, CSV & A4 Portrait PDF exports.
20. **Business Settings (`Settings.tsx`)**
    - Configure company name, tagline, optional **GST Tax Billing Mode** (`With GST` / `Without GST`), optional GSTIN, address, invoice prefix, financial year, footer terms, JSON backup export, and Reset Defaults.

---

## Complete Folder & File Structure

```text
BizERP-Pro/
├── index.html                        # HTML entry point, pure-light meta tags, icons & /manifest.json link
├── metadata.json                     # App metadata descriptor
├── package.json                      # Dependencies & npm scripts (dev, devtools, build, lint, start, preview)
├── package-lock.json                 # npm lockfile
├── tsconfig.json                     # TypeScript compiler configuration
├── vite.config.ts                    # Vite 8 + React + Tailwind v4 build, dev React DevTools auto-connect & clean console plugin
├── .env.example                      # Sample MongoDB & JWT environment variable definitions
├── .gitignore                        # Git ignore rules (node_modules, dist, .env)
├── README.md                         # Complete A-to-Z project documentation (this file)
├── server.ts                         # Express REST API server, Mongoose schemas, JWT auth, accounting engine & auto seed
│
├── .vscode/
│   └── settings.json                 # Workspace IDE defaults (PowerShell terminal, debug auto-attach disabled)
│
├── public/                           # Static public assets served at root (/)
│   ├── favicon.svg                   # Vector browser favicon
│   ├── manifest.json                 # Clean standalone PWA web manifest (#FFFFFF white theme)
│   ├── service-worker.js             # Minimal normal PWA service worker (bizerp-pwa-v17)
│   └── icons/
│       ├── apple-touch-icon.png      # iOS home screen icon (180x180)
│       ├── favicon-32x32.png         # Standard 32x32 PNG favicon
│       ├── icon.svg                  # Scalable app brand icon
│       ├── icon-192x192.png          # PWA standard icon (192x192)
│       ├── icon-512x512.png          # PWA splash/desktop icon (512x512)
│       └── icon-maskable-512x512.png # Adaptive maskable PWA icon (512x512)
│
└── src/                              # React + TypeScript frontend source
    ├── main.tsx                      # React root mount + automatic legacy SW cleanup & /service-worker.js registration
    ├── App.tsx                       # Main application shell, module router, RBAC guard & responsive SuhaimSoft footer
    ├── index.css                     # Tailwind CSS v4 setup, pure-light theme variables, @layer components & .no-scrollbar
    ├── types.ts                      # Complete TypeScript interfaces for all ERP entities & Vehicle documents
    │
    ├── components/                   # Modular UI screens & shared components
    │   ├── AppLogo.tsx               # Reusable BizERP Pro brand icon component (sm / md / lg)
    │   ├── Login.tsx                 # Minimal pure-light JWT login screen (accessible email/password form)
    │   ├── Sidebar.tsx               # Role-filtered collapsible sidebar navigation (20 ERP modules)
    │   ├── Navbar.tsx                # Top navigation header, sidebar toggle, live alerts bell & profile menu
    │   ├── PageLoader.tsx            # Instant no-overlay page loader component
    │   ├── TablePagination.tsx       # Reusable usePagination hook & table pagination controls (5/10/25/50/All)
    │   ├── ToastContext.tsx          # Global toast notifications & confirmation dialog context provider
    │   ├── Dashboard.tsx             # Simple welcome header, role-scoped KPIs, Monthly Sales spline chart, Attendance & Fleet strips
    │   ├── Sales.tsx                 # Optional GST/Non-GST Sales Invoices CRUD, multi-item builder & Invoice A4 PDF
    │   ├── Purchases.tsx             # Optional GST/Non-GST Purchase Bills CRUD, ITC tracking & Voucher A4 PDF
    │   ├── Customers.tsx             # Customer directory, ledgers, filters & exports
    │   ├── Suppliers.tsx             # Supplier directory, payables, filters & exports
    │   ├── Products.tsx              # Product SKU inventory, categories, brands & stock alerts
    │   ├── Services.tsx              # Services catalog, optional GST rates & exports
    │   ├── Inventory.tsx             # Stock movements ledger & manual stock adjustments
    │   ├── Vehicles.tsx              # Vehicles & Fleet suite (Overview, Vehicles & Docs, Service, Trips, Fuel tabs)
    │   ├── Payments.tsx              # Customer collections & supplier payouts with Receipt A4 PDF
    │   ├── BankAccounts.tsx          # Bank, Cash & UPI accounts manager
    │   ├── CashBook.tsx              # Cash In / Cash Out / Transfer ledger
    │   ├── Expenses.tsx              # Operating Expenses & Other Incomes dual-tab manager
    │   ├── GST.tsx                   # GST Output vs ITC summary & GSTR-1/3B/9 filing tracker
    │   ├── Reports.tsx               # Profit & Loss statement, Trial Balance & General Ledger
    │   ├── Staff.tsx                 # Employee roster & monthly Payroll / Salary Payslip A4 PDF
    │   ├── Attendance.tsx            # Complete Staff Attendance portal (Punch, Muster, Leaves, Approvals, Shifts, Payroll Sync)
    │   ├── TeamUsers.tsx             # Portal team members, role assignment & permission overrides
    │   ├── RolesMatrixPanel.tsx      # Custom role builder & live Module × Action permission matrix
    │   ├── AuditLogs.tsx             # System activity & compliance audit trail
    │   ├── Settings.tsx              # Business profile, Optional GST mode toggle, invoice settings & JSON backup
    │   │
    │   ├── attendance/               # Staff Attendance modular tab & modal views
    │   │   ├── AttendanceAnalyticsTab.tsx
    │   │   ├── AttendanceApprovalsTab.tsx
    │   │   ├── AttendanceDailyTab.tsx
    │   │   ├── AttendanceLeavesTab.tsx
    │   │   ├── AttendanceModals.tsx
    │   │   ├── AttendanceMusterTab.tsx
    │   │   ├── AttendancePayrollPolicyTab.tsx
    │   │   └── AttendanceShiftsHolidaysTab.tsx
    │   │
    │   └── vehicles/                 # Vehicles & Fleet modular tab views
    │       ├── VehicleFuelTab.tsx
    │       ├── VehicleOverviewTab.tsx
    │       ├── VehicleServicesTab.tsx
    │       └── VehicleTripsTab.tsx
    │
    ├── services/                     # API client & offline data persistence
    │   ├── api.ts                    # Authenticated fetch wrapper, auto JWT refresh & seamless Dummy DB fallback
    │   └── dummyDb.ts                # Persistent localStorage enterprise dummy database mirroring all API endpoints
    │
    └── utils/                        # Role security, attendance helpers & export engines
        ├── rbac.ts                   # Permission matrix catalog, 8 seeded roles & access/landing guards
        ├── attendanceCalc.ts         # Attendance hours, overtime, shift & monthly summary calculations
        ├── format.ts                 # INR currency formatting (formatINR) & Indian date formatting (formatDate)
        ├── exportCsv.ts              # RFC-4180 safe CSV generator & browser downloader
        └── exportPdf.ts              # A4 Portrait jsPDF engine (tables, GST/Non-GST invoices, vouchers, receipts, payslips, P&L, fleet)
```

---

## REST API Endpoints Reference

All protected routes require `Authorization: Bearer <accessToken>`.

| Module | Endpoints |
|---|---|
| **Auth** | `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/register`, `GET /api/auth/me` |
| **Dashboard & Search** | `GET /api/dashboard/stats`, `GET /api/search?q=...` |
| **Customers** | `GET /api/customers`, `POST /api/customers`, `PUT /api/customers/:id`, `DELETE /api/customers/:id` |
| **Suppliers** | `GET /api/suppliers`, `POST /api/suppliers`, `PUT /api/suppliers/:id`, `DELETE /api/suppliers/:id` |
| **Products & Catalog** | `GET/POST/PUT/DELETE /api/products`, `GET/POST/DELETE /api/categories`, `GET/POST/DELETE /api/brands` |
| **Services** | `GET /api/services`, `POST /api/services`, `PUT /api/services/:id`, `DELETE /api/services/:id` |
| **Sales & Invoices** | `GET /api/sales`, `POST /api/sales`, `PUT /api/sales/:id`, `DELETE /api/sales/:id` |
| **Purchases** | `GET /api/purchases`, `POST /api/purchases`, `PUT /api/purchases/:id`, `DELETE /api/purchases/:id` |
| **Vehicles & Fleet** | `GET/POST/PUT/PATCH/DELETE /api/vehicles`, `/api/vehicle-services`, `/api/vehicle-trips`, `/api/vehicle-fuel` |
| **Payments** | `GET /api/payments`, `POST /api/payments`, `PUT /api/payments/:id`, `DELETE /api/payments/:id` |
| **Bank & Cash Book** | `GET/POST/PUT/DELETE /api/accounts`, `GET/POST/PUT/DELETE /api/cash-transactions` |
| **Expenses & Incomes** | `GET/POST/PUT/DELETE /api/expenses`, `GET/POST/PUT/DELETE /api/incomes`, `PATCH /api/expenses/:id/status`, `PATCH /api/incomes/:id/status` |
| **Inventory Movements** | `GET /api/stock-movements`, `POST /api/stock-movements`, `PUT /api/stock-movements/:id`, `DELETE /api/stock-movements/:id` |
| **GST Filings** | `GET /api/gst-filings`, `POST /api/gst-filings`, `PUT /api/gst-filings/:id`, `DELETE /api/gst-filings/:id` |
| **General Ledger** | `GET /api/general-ledger`, `POST /api/general-ledger`, `PUT /api/general-ledger/:id`, `DELETE /api/general-ledger/:id` |
| **Staff & Payroll** | `GET/POST/PUT/DELETE /api/employees`, `GET/POST/PUT/DELETE /api/salaries` |
| **Staff Attendance** | `/api/attendance`, `/api/attendance/punch`, `/api/attendance/bulk`, `/api/shifts`, `/api/leaves`, `/api/regularizations`, `/api/holidays`, `/api/attendance-policy`, `POST /api/salaries/sync-attendance` |
| **Team, Roles & Users** | `GET/POST/PUT/DELETE /api/users`, `GET /api/roles/catalog`, `GET/POST/PUT/DELETE /api/roles`, `POST /api/roles/reset` |
| **Audit Logs** | `GET /api/audit-logs`, `POST /api/audit-logs`, `DELETE /api/audit-logs/:id`, `DELETE /api/audit-logs` |
| **Settings & Seed** | `GET /api/settings`, `PUT /api/settings/:id`, `POST /api/settings/reset`, `POST /api/seed` |

---

## Getting Started & Installation

### Prerequisites
- **Node.js** `v18+` (recommended `v20+`)
- **npm** `v9+`
- *(Optional)* Local or Atlas **MongoDB** URI — if omitted, the server automatically starts `mongodb-memory-server` with complete seeded business data.

### 1. Install Dependencies
```bash
cd BizERP-Pro
npm install
```

### 2. Configure Environment *(Optional)*
Copy `.env.example` to `.env` and customize if connecting to a persistent MongoDB database:
```bash
cp .env.example .env
```

### 3. Run in Development Mode
```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

### 4. Type Check & Production Build
```bash
npm run lint
npm run build
```

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3000` | HTTP server port |
| `MONGODB_URI` | No | In-memory MongoDB | MongoDB connection string for persistent production storage |
| `JWT_SECRET` | Recommended | Dev fallback key | Secret key for signing JWT access tokens |
| `JWT_REFRESH_SECRET` | Recommended | Dev fallback key | Secret key for signing JWT refresh tokens |
| `NODE_ENV` | No | `development` | Set to `production` to serve compiled static assets from `dist/` |

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts Express API + Vite dev middleware on port `3000` (`tsx watch ... server.ts`) |
| `npm run devtools` | Launches standalone `react-devtools` cleanly (auto-connects in dev mode on port `8097`) |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`) |
| `npm run build` | Builds the optimized production bundle into `dist/` (`vite build`) |
| `npm start` | Runs the Express API serving the optimized production bundle from `dist/` (no React dev warnings) |
| `npm run preview` | Previews the production Vite build locally |
| `npm run clean` | Removes `dist/` build artifacts |

---

## Default Login Credentials

Open **`http://localhost:3000/login`** — pre-seeded demo role accounts:

- **Business Owner:** `admin@bizerppro.in` / `admin123`
- **Manager:** `arjun@bizerppro.in` / `user123`
- **Accountant:** `priya@bizerppro.in` / `user123`
- **Sales Staff:** `sneha@bizerppro.in` / `user123`
- **Inventory Officer:** `vikram@bizerppro.in` / `user123`
- **Fleet Coordinator:** `suresh@bizerppro.in` / `user123`

> **Production Note:** Update the default password and set strong `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `MONGODB_URI` values in `.env` before deploying to production.

---

## PWA & Offline Support

- **Web App Manifest:** [`public/manifest.json`](public/manifest.json) configures a clean standalone window (`"display": "standalone"`, `"theme_color": "#FFFFFF"`, `"background_color": "#FFFFFF"`).
- **Service Worker:** [`public/service-worker.js`](public/service-worker.js) uses a **network-first** caching strategy so UI updates appear immediately on reload while keeping the shell resilient offline.
- **Native Install:** Open the app in Chrome, Edge, or Safari and click the browser's built-in **Install** icon in the address bar (or **Add to Home Screen** on mobile).

---

## Credits

**BizERP Pro** — Designed & Developed by **[SuhaimSoft](https://suhaimsoft.com)**
