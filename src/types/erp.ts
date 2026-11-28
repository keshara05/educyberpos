export type BusinessUnit = 'EDUFLEX' | 'CYBERCORE';
export type ActiveBusinessContext = 'COMBINED' | BusinessUnit;
export type ExpenseBusinessUnit = BusinessUnit | 'SHARED';
export type ItemType = 'PHYSICAL' | 'SERVICE';
export type SerialStatus = 'IN_STOCK' | 'SOLD' | 'WARRANTY_RETURN';
export type WalletType = 'RELOAD' | 'BILL_PAY';
export type LineType = 'PRODUCT' | 'SERVICE' | 'RELOAD' | 'BILL_PAY';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'CREDIT' | 'SPLIT';
export type RepairStatus =
  | 'PENDING'
  | 'DIAGNOSING'
  | 'WAITING_PARTS'
  | 'READY'
  | 'DELIVERED';

export interface ProductMetadata {
  grade?: string;
  publisher?: string;
  brand?: string;
  model?: string;
  unit?: string;
}

export interface Product {
  id: string;
  business_unit: BusinessUnit;
  item_type: ItemType;
  name: string;
  barcode: string | null;
  category: string;
  buying_price: number;
  selling_price: number;
  wholesale_price: number | null;
  stock_qty: number;
  min_stock_alert: number;
  warranty_months: number;
  has_serial: boolean;
  metadata: ProductMetadata;
  is_active: boolean;
  created_at: string;
}

export interface ProductSerial {
  id: string;
  product_id: string;
  serial_no: string;
  status: SerialStatus;
  sale_id: string | null;
  created_at: string;
}

export interface Wallet {
  id: string;
  provider_name: string;
  wallet_type: WalletType;
  current_balance: number;
  commission_percent: number;
  updated_at: string;
}

export interface WalletTopup {
  id: string;
  wallet_id: string;
  amount: number;
  notes: string | null;
  created_at: string;
}

export interface SavedUtilityAccount {
  provider: string;
  account_no: string;
  nickname: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  credit_balance: number;
  saved_utility_accounts: SavedUtilityAccount[];
  created_at: string;
}

export interface Sale {
  id: string;
  invoice_no: string;
  customer_id: string | null;
  subtotal: number;
  discount: number;
  total_amount: number;
  total_profit: number;
  payment_method: PaymentMethod;
  paid_amount: number;
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  business_unit: BusinessUnit;
  line_type: LineType;
  product_id: string | null;
  wallet_id: string | null;
  description: string;
  reference_no: string | null;
  qty: number;
  unit_cost: number;
  unit_price: number;
  service_fee: number;
  line_profit: number;
}

export interface SaleWithItems extends Sale {
  items: SaleItem[];
  customer_name?: string;
}

export interface RepairJob {
  id: string;
  job_no: string;
  customer_name: string;
  customer_phone: string;
  device_model: string;
  serial_imei: string | null;
  accessories_received: string | null;
  issue: string;
  status: RepairStatus;
  parts_cost: number;
  service_charge: number;
  advance_paid: number;
  total_bill: number;
  created_at: string;
  updated_at: string;
}

export interface RepairPartLink {
  id: string;
  repair_id: string;
  product_id: string;
  part_name: string;
  qty: number;
  unit_cost: number;
  unit_billed: number;
  created_at: string;
}

export interface Expense {
  id: string;
  business_unit: ExpenseBusinessUnit;
  category: string;
  description: string | null;
  amount: number;
  expense_date: string;
  created_at: string;
}

export interface CreditSettlement {
  id: string;
  customer_id: string;
  amount: number;
  payment_method: 'CASH' | 'CARD' | 'TRANSFER';
  notes: string | null;
  created_at: string;
}

export interface CartLineItem {
  cart_id: string;
  business_unit: BusinessUnit;
  line_type: LineType;
  product_id: string | null;
  wallet_id: string | null;
  description: string;
  reference_no: string | null;
  qty: number;
  unit_cost: number;
  unit_price: number;
  item_discount: number;
  service_fee: number;
  commission_percent: number;
  has_serial: boolean;
  selected_serial_ids: string[];
  selected_serial_nos: string[];
  stock_available: number | null;
  warranty_months: number;
}

export interface CheckoutPayload {
  invoice_no: string;
  customer_id: string | null;
  subtotal: number;
  discount: number;
  total_amount: number;
  total_profit: number;
  payment_method: PaymentMethod;
  paid_amount: number;
  save_utility_account?: {
    customer_id: string;
    account: SavedUtilityAccount;
  };
  items: Array<{
    business_unit: BusinessUnit;
    line_type: LineType;
    product_id: string | null;
    wallet_id: string | null;
    description: string;
    reference_no: string | null;
    qty: number;
    unit_cost: number;
    unit_price: number;
    service_fee: number;
    line_profit: number;
    serial_ids: string[];
    wallet_deduction: number;
  }>;
}
