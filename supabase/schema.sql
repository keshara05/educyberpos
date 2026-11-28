-- ============================================================================
-- Eduflex & Cybercore Unified ERP & POS System — PostgreSQL / Supabase Schema
-- Target Locale: Sri Lanka (LKR, Asia/Colombo)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Products & Quick Services (Photocopy/Print)
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_unit TEXT NOT NULL CHECK (business_unit IN ('EDUFLEX', 'CYBERCORE')),
  item_type TEXT NOT NULL CHECK (item_type IN ('PHYSICAL', 'SERVICE')),
  name TEXT NOT NULL,
  barcode TEXT UNIQUE,
  category TEXT NOT NULL,
  buying_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  selling_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  wholesale_price NUMERIC(10,2),
  stock_qty INTEGER NOT NULL DEFAULT 0,
  min_stock_alert INTEGER NOT NULL DEFAULT 5,
  warranty_months INTEGER NOT NULL DEFAULT 0,
  has_serial BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. IMEI / Serial Number Tracking (Cybercore Devices)
CREATE TABLE IF NOT EXISTS product_serials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  serial_no TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'IN_STOCK' CHECK (status IN ('IN_STOCK', 'SOLD', 'WARRANTY_RETURN')),
  sale_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Reload & Utility Bill Float Wallets
CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_name TEXT NOT NULL,
  wallet_type TEXT NOT NULL CHECK (wallet_type IN ('RELOAD', 'BILL_PAY')),
  current_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Wallet Top-Ups & Float Audit Log
CREATE TABLE IF NOT EXISTS wallet_topups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Customers, Credit Ledger & Saved Utility Accounts
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  credit_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  saved_utility_accounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Unified Sales Invoices
CREATE TABLE IF NOT EXISTS sales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_no TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES customers(id),
  subtotal NUMERIC(12,2) NOT NULL,
  discount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL,
  total_profit NUMERIC(12,2) NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('CASH', 'CARD', 'TRANSFER', 'CREDIT', 'SPLIT')),
  paid_amount NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE product_serials
  DROP CONSTRAINT IF EXISTS fk_product_serials_sale;
ALTER TABLE product_serials
  ADD CONSTRAINT fk_product_serials_sale
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL;

-- 7. Sale Line Items
CREATE TABLE IF NOT EXISTS sale_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  business_unit TEXT NOT NULL CHECK (business_unit IN ('EDUFLEX', 'CYBERCORE')),
  line_type TEXT NOT NULL CHECK (line_type IN ('PRODUCT', 'SERVICE', 'RELOAD', 'BILL_PAY')),
  product_id UUID REFERENCES products(id),
  wallet_id UUID REFERENCES wallets(id),
  description TEXT NOT NULL,
  reference_no TEXT,
  qty INTEGER NOT NULL DEFAULT 1,
  unit_cost NUMERIC(10,2) NOT NULL,
  unit_price NUMERIC(10,2) NOT NULL,
  service_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  line_profit NUMERIC(10,2) NOT NULL
);

-- 8. Cybercore Repair & Service Jobs
CREATE TABLE IF NOT EXISTS repairs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_no TEXT UNIQUE NOT NULL,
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

-- 8b. Repair Spare Parts Audit Table
CREATE TABLE IF NOT EXISTS repair_parts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  repair_id UUID NOT NULL REFERENCES repairs(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  part_name TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  unit_cost NUMERIC(10,2) NOT NULL,
  unit_billed NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Daily Petty Cash & Operating Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_unit TEXT NOT NULL CHECK (business_unit IN ('EDUFLEX', 'CYBERCORE', 'SHARED')),
  category TEXT NOT NULL,
  description TEXT,
  amount NUMERIC(10,2) NOT NULL,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Credit Settlements Audit Log
CREATE TABLE IF NOT EXISTS credit_settlements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('CASH', 'CARD', 'TRANSFER')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpful Indexes
CREATE INDEX IF NOT EXISTS idx_products_unit_active ON products(business_unit, is_active);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
CREATE INDEX IF NOT EXISTS idx_serials_status ON product_serials(product_id, status);
CREATE INDEX IF NOT EXISTS idx_sales_created ON sales(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_repairs_status ON repairs(status);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date DESC);

-- Auto-update timestamps trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_repairs_updated_at ON repairs;
CREATE TRIGGER trg_repairs_updated_at
  BEFORE UPDATE ON repairs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_wallets_updated_at ON wallets;
CREATE TRIGGER trg_wallets_updated_at
  BEFORE UPDATE ON wallets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Enable Row Level Security (configure authenticated policies for production)
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_serials ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_topups ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE repairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE repair_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_settlements ENABLE ROW LEVEL SECURITY;

-- Default authenticated access policies (replace with role-based policies in production)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'products', 'product_serials', 'wallets', 'wallet_topups',
    'customers', 'sales', 'sale_items', 'repairs', 'repair_parts',
    'expenses', 'credit_settlements'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow authenticated full access" ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY "Allow authenticated full access" ON %I FOR ALL TO authenticated, anon USING (true) WITH CHECK (true);',
      tbl
    );
  END LOOP;
END $$;

-- Atomic Checkout RPC for live Supabase deployments
CREATE OR REPLACE FUNCTION process_pos_checkout(payload JSONB)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
  v_sale_id UUID;
  v_customer_id UUID;
  v_total_amount NUMERIC(12,2);
  v_paid_amount NUMERIC(12,2);
  v_credit_delta NUMERIC(12,2);
  v_item JSONB;
  v_serial_id UUID;
  v_wallet_deduction NUMERIC(12,2);
BEGIN
  v_customer_id := NULLIF(payload->>'customer_id', '')::UUID;
  v_total_amount := (payload->>'total_amount')::NUMERIC(12,2);
  v_paid_amount := (payload->>'paid_amount')::NUMERIC(12,2);

  INSERT INTO sales (
    invoice_no, customer_id, subtotal, discount,
    total_amount, total_profit, payment_method, paid_amount
  ) VALUES (
    payload->>'invoice_no',
    v_customer_id,
    (payload->>'subtotal')::NUMERIC(12,2),
    (payload->>'discount')::NUMERIC(12,2),
    v_total_amount,
    (payload->>'total_profit')::NUMERIC(12,2),
    payload->>'payment_method',
    v_paid_amount
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(payload->'items')
  LOOP
    INSERT INTO sale_items (
      sale_id, business_unit, line_type, product_id, wallet_id,
      description, reference_no, qty, unit_cost, unit_price, service_fee, line_profit
    ) VALUES (
      v_sale_id,
      v_item->>'business_unit',
      v_item->>'line_type',
      NULLIF(v_item->>'product_id', '')::UUID,
      NULLIF(v_item->>'wallet_id', '')::UUID,
      v_item->>'description',
      NULLIF(v_item->>'reference_no', ''),
      (v_item->>'qty')::INTEGER,
      (v_item->>'unit_cost')::NUMERIC(10,2),
      (v_item->>'unit_price')::NUMERIC(10,2),
      COALESCE((v_item->>'service_fee')::NUMERIC(10,2), 0),
      (v_item->>'line_profit')::NUMERIC(10,2)
    );

    IF v_item->>'line_type' = 'PRODUCT' AND NULLIF(v_item->>'product_id', '') IS NOT NULL THEN
      UPDATE products
      SET stock_qty = GREATEST(0, stock_qty - (v_item->>'qty')::INTEGER)
      WHERE id = (v_item->>'product_id')::UUID AND item_type = 'PHYSICAL';

      IF v_item ? 'serial_ids' THEN
        FOR v_serial_id IN
          SELECT (value)::UUID FROM jsonb_array_elements_text(v_item->'serial_ids')
        LOOP
          UPDATE product_serials
          SET status = 'SOLD', sale_id = v_sale_id
          WHERE id = v_serial_id AND status = 'IN_STOCK';
        END LOOP;
      END IF;
    ELSIF v_item->>'line_type' IN ('RELOAD', 'BILL_PAY') AND NULLIF(v_item->>'wallet_id', '') IS NOT NULL THEN
      v_wallet_deduction := COALESCE((v_item->>'wallet_deduction')::NUMERIC(12,2), 0);
      UPDATE wallets
      SET current_balance = current_balance - v_wallet_deduction
      WHERE id = (v_item->>'wallet_id')::UUID;
    END IF;
  END LOOP;

  v_credit_delta := GREATEST(0, v_total_amount - v_paid_amount);
  IF v_credit_delta > 0 AND v_customer_id IS NOT NULL THEN
    UPDATE customers
    SET credit_balance = credit_balance + v_credit_delta
    WHERE id = v_customer_id;
  END IF;

  RETURN v_sale_id;
END;
$$;
