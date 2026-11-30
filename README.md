# Eduflex & Cybercore Unified ERP & POS System

A full-featured, keyboard-first Point-of-Sale and ERP web application for two Sri Lankan businesses:

- 📚 **Eduflex Bookshop** — Books, Stationery, Photocopy, Printouts, Laminating, Mobile Reloads, Utility Bill Payments
- 💻 **Cybercore Computers & Mobile** — Mobile Phones, Laptops, Accessories, Spare Parts, Device Repairs & Servicing

Built with React 18 + Vite + TypeScript (strict) + Supabase + Tailwind CSS.

---

## ✨ Features

| Module | Description |
|---|---|
| **POS Terminal** | Barcode/IMEI scan, quick services, reload/bill pay counter, split payments |
| **Dashboard** | KPI cards, revenue & profit charts, low-stock & repair alerts |
| **Inventory** | Product management, GRN stock-in, IMEI/serial registry |
| **Wallets** | Reload & utility float management with audit log |
| **Repair Pipeline** | 5-stage Kanban (Pending → Delivered), spare-part linking |
| **Credit Ledger** | Customer ණය පොත (credit book), settlement modal |
| **Expenses** | Daily petty cash, EOD cash drawer reconciliation |

---

## 🚀 Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Supabase (optional)

Copy `.env.example` to `.env` and fill in your Supabase project details:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

> **No Supabase?** The app runs in **Local Storage** mode automatically, starting completely clean so you can enter your own products, wallets, customers, repairs, and expenses right away in `localStorage`. No config needed.

### 3. Run the database schema (if using Supabase)

Execute `supabase/schema.sql` in your Supabase SQL editor (and optionally `supabase/seed.sql` only if you want sample test records).

### 4. Start the dev server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|---|---|
| `Ctrl + K` | Global Command Palette |
| `F1` | Jump to POS Terminal |
| `F2` | Open Inventory / Quick Add Product |
| `F3` | Open Cybercore Repair Job Intake |
| `F4` | Focus Reload & Utility Bill Counter |
| `F9` | Trigger Instant Checkout Modal |
| `Esc` | Close active modal |

---

## 🏗️ Tech Stack

- **Frontend:** React 18, Vite, TypeScript (strict mode)
- **Styling:** Tailwind CSS, Shadcn/UI, Radix UI, Framer Motion
- **State:** Zustand (cart/UI) + TanStack Query (server state)
- **Backend:** Supabase (PostgreSQL, RLS, Realtime)
- **Charts:** Recharts
- **Forms:** react-hook-form + zod
- **Icons:** lucide-react

---

## 💰 Business Logic Highlights

- **Currency:** Always `Rs. X,XXX.00` (LKR) — zero `$` signs
- **Timezone:** `Asia/Colombo`
- **Thermal Receipts:** 80mm & 58mm formats
- **Profit isolation:** RELOAD commission & BILL_PAY service fee tracked separately from pass-through float
- **Atomic checkout:** PostgreSQL RPC `process_pos_checkout` for ACID transactions (live mode)
- **Below-cost guardrail:** Red warning badge when discount drops price below buying price

---

## 🧪 Testing & Build

```bash
npm run test    # 7 unit tests (profit calc, formatters)
npm run lint    # TypeScript strict check
npm run build   # Production build
```

---

## 📄 License

MIT
