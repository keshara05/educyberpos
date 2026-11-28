# GEMINI.md — Master Project Rules & Architecture Specification
**Project Name:** Eduflex & Cybercore Unified ERP & POS System  
**Business Entities:**  
1. **Eduflex Bookshop** (Books, Stationery, Photocopy, Printouts, Laminating, Mobile Reloads, Utility Bill Payments)  
2. **Cybercore Computers & Mobile** (Mobile Phones, Laptops, Accessories, Spare Parts, Device Repairs & Servicing)  
**Target Locale:** Sri Lanka (Currency: `LKR` / `Rs.`, Timezone: `Asia/Colombo`, Thermal Receipt: `80mm` / `58mm`)

---

## 1. Tech Stack & Coding Standards
- **Framework:** React 18+ with Vite & TypeScript (Strict Mode enabled; zero `any` types).
- **Styling:** Tailwind CSS + Shadcn/UI + Radix UI primitives.
- **Animations:** Framer Motion (mandatory for layout transitions, modal/drawer springs, and dynamic business-unit theme shifting).
- **State & Data Fetching:** TanStack Query (React Query) for server state + Zustand for fast local POS cart & active business-unit state.
- **Backend & Database:** Supabase (PostgreSQL, Row Level Security, Realtime).
- **Icons:** `lucide-react` (consistent `1.5px` or `2px` stroke width).
- **Charts:** `recharts` with custom dark-mode tooltips.
- **Form Validation:** `react-hook-form` + `zod`.
- **Number & Currency Formatting:** Always format currency as `Rs. 1,250.00` using a centralized `formatLKR(amount: number)` utility. Never use `$` signs.

---

## 2. UI/UX & "Butter-Smooth" Design Rules
The user operates this system 10+ hours daily. Visual comfort, zero eye strain, and keyboard-first speed are top priorities.

### A. Color Palette & Dynamic Business Context
- **Default Theme:** Deep Slate Dark Mode (`#090D16` app canvas, `#111827` elevated cards, `#1F2937` subtle borders) with an optional crisp Light Mode toggle.
- **Context-Aware Accent Shifting:** The header contains a global `BusinessSwitcher` (`COMBINED` | `EDUFLEX` | `CYBERCORE`). Switching units MUST smoothly animate CSS custom properties (`--accent-primary`, `--accent-glow`) via Framer Motion:
  - **`EDUFLEX`:** Emerald Green (`#10B981`) & Warm Amber (`#F59E0B`)
  - **`CYBERCORE`:** Electric Cyan (`#06B6D4`) & Neon Blue (`#3B82F6`)
  - **`COMBINED` (Master View):** Royal Indigo (`#6366F1`)
- **Micro-Interactions:** Every button press uses subtle tactile scale (`whileTap={{ scale: 0.97 }}`). Modals and slide-over drawers use spring physics (`stiffness: 350, damping: 30`).

### B. Keyboard-First POS Ergonomics
- `Ctrl + K` / `Cmd + K`: Global Command Palette (search pages, invoices, customers, or serial numbers).
- `F1`: Jump to POS Terminal & auto-focus barcode/search input.
- `F2`: Open Inventory / Quick Add Product.
- `F3`: Open Cybercore Repair Job Intake.
- `F4`: Focus Reload & Utility Bill Counter.
- `F9`: Trigger Instant Checkout Modal in POS.
- `Esc`: Close active modal or clear search input.

---

## 3. Core Business Logic & Accounting Rules (CRITICAL)

### Rule 1: Unified Multi-Unit Checkout
- A single customer invoice (`sales` table) can contain items from **both** Eduflex and Cybercore simultaneously (e.g., an exercise book + 5 A4 printouts + a Dialog reload + a phone charger).
- However, every row in `sale_items` MUST record its specific `business_unit` (`EDUFLEX` or `CYBERCORE`) and `line_type` (`PRODUCT`, `SERVICE`, `RELOAD`, `BILL_PAY`) so financial reports can accurately split revenue and net profit by shop.

### Rule 2: True Profit vs. Cash Flow Isolation
1. **Physical Products (`PRODUCT`):**
   - `line_profit = (unit_selling_price - unit_buying_price) * qty - item_discount`
   - Must deduct `qty` from `products.stock_qty`.
   - If `products.has_serial === true` (Cybercore phones/devices), the POS MUST prompt the cashier to select specific `serial_no` / `IMEI` records from `product_serials` (`status = 'IN_STOCK'`), marking them `SOLD` upon checkout.
   - **Margin Guardrail:** If a cashier applies a discount that drops `unit_selling_price < unit_buying_price`, show a prominent red warning badge (`Below Cost Warning`).
2. **Photocopy, Printouts & Laminating (`SERVICE`):**
   - No stock deduction (`stock_qty` ignored), but uses `buying_price` as estimated consumable cost (paper/toner/pouch).
   - `line_profit = (unit_selling_price - estimated_unit_cost) * qty`
3. **Mobile Reloads & Data Packages (`RELOAD`):**
   - Deducts `face_amount * (1 - commission_percent / 100)` from the selected `wallets.current_balance`.
   - `line_profit = face_amount * (commission_percent / 100)`
   - *Example:* Rs. 100 Dialog reload at 5% commission deducts Rs. 95.00 from wallet float, collects Rs. 100.00 cash, and records **Rs. 5.00** as net profit.
4. **Utility Bill Payments — CEB, LECO, Water, SLT, TV (`BILL_PAY`):**
   - `face_amount` (the bill value) is **pass-through float**, NEVER counted as profit.
   - Deducts `face_amount` from `wallets.current_balance`.
   - Collects `face_amount + service_fee` from customer.
   - `line_profit = service_fee` (100% of the service charge is profit).

### Rule 3: Customer Credit (ණය පොත) & Split Payments
- Invoices support `CASH`, `CARD`, `TRANSFER`, `CREDIT`, and `SPLIT` (e.g., partial cash + remaining balance on credit).
- Any unpaid amount (`total_amount - paid_amount`) automatically increments `customers.credit_balance`.
- Customer profiles store `saved_utility_accounts` (JSON array of `{ provider, account_no, nickname }`) to auto-suggest account numbers during repeat bill payments.

### Rule 4: Cybercore Repair Pipeline
- Repair statuses follow a strict Kanban flow: `PENDING` -> `DIAGNOSING` -> `WAITING_PARTS` -> `READY` -> `DELIVERED`.
- Adding a spare part from inventory to a repair job deducts stock from `products` and adds to `repairs.parts_cost`.
- `repair_profit = (service_charge + parts_billed_to_customer) - actual_parts_cost`.

---

## 4. PostgreSQL / Supabase Database Schema

```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Products & Quick Services (Photocopy/Print)
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_unit TEXT NOT NULL CHECK (business_unit IN ('EDUFLEX', 'CYBERCORE')),
  item_type TEXT NOT NULL CHECK (item_type IN ('PHYSICAL', 'SERVICE')),
  name TEXT NOT NULL,
  barcode TEXT UNIQUE,
  category TEXT NOT NULL,
  buying_price NUMERIC(10,2) NOT NULL DEFAULT 0, -- Cost price or estimated consumable cost
  selling_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  wholesale_price NUMERIC(10,2),
  stock_qty INTEGER NOT NULL DEFAULT 0,
  min_stock_alert INTEGER NOT NULL DEFAULT 5,
  warranty_months INTEGER NOT NULL DEFAULT 0,
  has_serial BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB DEFAULT '{}'::jsonb, -- { grade, publisher, brand, model }
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. IMEI / Serial Number Tracking (Cybercore Devices)
CREATE TABLE product_serials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  serial_no TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'IN_STOCK' CHECK (status IN ('IN_STOCK', 'SOLD', 'WARRANTY_RETURN')),
  sale_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Reload & Utility Bill Float Wallets
CREATE TABLE wallets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_name TEXT NOT NULL, -- e.g., 'Dialog', 'Mobitel', 'Hutch', 'Airtel', 'Utility Float'
  wallet_type TEXT NOT NULL CHECK (wallet_type IN ('RELOAD', 'BILL_PAY')),
  current_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Wallet Top-Ups & Float Audit Log
CREATE TABLE wallet_topups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Customers, Credit Ledger & Saved Utility Accounts
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  credit_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  saved_utility_accounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Unified Sales Invoices
CREATE TABLE sales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_no TEXT UNIQUE NOT NULL, -- Format: INV-YYYYMMDD-XXXX
  customer_id UUID REFERENCES customers(id),
  subtotal NUMERIC(12,2) NOT NULL,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL,
  total_profit NUMERIC(12,2) NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('CASH', 'CARD', 'TRANSFER', 'CREDIT', 'SPLIT')),
  paid_amount NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Sale Line Items
CREATE TABLE sale_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  business_unit TEXT NOT NULL CHECK (business_unit IN ('EDUFLEX', 'CYBERCORE')),
  line_type TEXT NOT NULL CHECK (line_type IN ('PRODUCT', 'SERVICE', 'RELOAD', 'BILL_PAY')),
  product_id UUID REFERENCES products(id),
  wallet_id UUID REFERENCES wallets(id),
  description TEXT NOT NULL,
  reference_no TEXT, -- IMEI/Serial, Reload Phone No, or Utility Account No
  qty INTEGER NOT NULL DEFAULT 1,
  unit_cost NUMERIC(10,2) NOT NULL,
  unit_price NUMERIC(10,2) NOT NULL,
  service_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  line_profit NUMERIC(10,2) NOT NULL
);

-- 8. Cybercore Repair & Service Jobs
CREATE TABLE repairs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_no TEXT UNIQUE NOT NULL, -- Format: JOB-YYYY-XXXX
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  device_model TEXT NOT NULL,
  serial_imei TEXT,
  accessories_received TEXT,
  issue TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DIAGNOSING', 'WAITING_PARTS', 'READY', 'DELIVERED')),
  parts_cost NUMERIC(10,2) NOT NULL DEFAULT 0,
  service_charge NUMERIC(10,2) NOT NULL DEFAULT 0,
  advance_paid NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_bill NUMERIC(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Daily Petty Cash & Operating Expenses
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_unit TEXT NOT NULL CHECK (business_unit IN ('EDUFLEX', 'CYBERCORE', 'SHARED')),
  category TEXT NOT NULL, -- 'Electricity', 'Rent', 'Toner/Paper', 'Tea/Meals', 'Transport', 'Other'
  description TEXT,
  amount NUMERIC(10,2) NOT NULL,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
