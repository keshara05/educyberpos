import { create } from 'zustand';
import { roundCurrency } from '@/lib/formatters';
import type {
  CartLineItem,
  PaymentMethod,
  Product,
  ProductSerial,
  Wallet,
} from '@/types/erp';

export interface PendingBillAccountSave {
  provider: string;
  account_no: string;
  nickname: string;
}

interface CartState {
  items: CartLineItem[];
  selectedCustomerId: string | null;
  invoiceDiscount: number;
  paymentMethod: PaymentMethod;
  paidAmountInput: number | null;
  pendingBillAccount: PendingBillAccountSave | null;

  addProductOrService: (product: Product, selectedSerials?: ProductSerial[]) => void;
  addReloadLine: (params: {
    wallet: Wallet;
    phoneNo: string;
    faceAmount: number;
  }) => void;
  addBillPayLine: (params: {
    wallet: Wallet;
    providerName: string;
    accountNo: string;
    billAmount: number;
    serviceFee: number;
    saveNickname?: string;
  }) => void;
  updateItemQty: (cartId: string, qty: number) => void;
  updateItemDiscount: (cartId: string, discount: number) => void;
  updateItemPrice: (cartId: string, unitPrice: number) => void;
  setItemSerials: (cartId: string, serials: ProductSerial[]) => void;
  removeItem: (cartId: string) => void;
  setCustomerId: (customerId: string | null) => void;
  setInvoiceDiscount: (discount: number) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setPaidAmountInput: (amount: number | null) => void;
  clearPendingBillAccount: () => void;
  clearCart: () => void;
}

function nextCartId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useCartStore = create<CartState>((set) => ({
  items: [],
  selectedCustomerId: null,
  invoiceDiscount: 0,
  paymentMethod: 'CASH',
  paidAmountInput: null,
  pendingBillAccount: null,

  addProductOrService: (product, selectedSerials = []) =>
    set((state) => {
      if (!product.has_serial) {
        const existingIndex = state.items.findIndex(
          (item) =>
            item.product_id === product.id &&
            item.line_type === (product.item_type === 'SERVICE' ? 'SERVICE' : 'PRODUCT')
        );
        if (existingIndex !== -1) {
          const current = state.items[existingIndex];
          const maxQty =
            product.item_type === 'PHYSICAL' ? product.stock_qty : Number.MAX_SAFE_INTEGER;
          const nextQty = Math.min(maxQty, current.qty + 1);
          const updated = [...state.items];
          updated[existingIndex] = { ...current, qty: nextQty };
          return { items: updated };
        }
      }

      const qty =
        product.has_serial && selectedSerials.length > 0 ? selectedSerials.length : 1;

      const newLine: CartLineItem = {
        cart_id: nextCartId('line'),
        business_unit: product.business_unit,
        line_type: product.item_type === 'SERVICE' ? 'SERVICE' : 'PRODUCT',
        product_id: product.id,
        wallet_id: null,
        description: product.name,
        reference_no:
          selectedSerials.length > 0
            ? selectedSerials.map((s) => s.serial_no).join(', ')
            : null,
        qty,
        unit_cost: product.buying_price,
        unit_price: product.selling_price,
        item_discount: 0,
        service_fee: 0,
        commission_percent: 0,
        has_serial: product.has_serial,
        selected_serial_ids: selectedSerials.map((s) => s.id),
        selected_serial_nos: selectedSerials.map((s) => s.serial_no),
        stock_available: product.item_type === 'PHYSICAL' ? product.stock_qty : null,
        warranty_months: product.warranty_months,
      };

      return { items: [...state.items, newLine] };
    }),

  addReloadLine: ({ wallet, phoneNo, faceAmount }) =>
    set((state) => {
      const cleanAmount = roundCurrency(Math.max(10, faceAmount));
      const costRatio = 1 - wallet.commission_percent / 100;
      const newLine: CartLineItem = {
        cart_id: nextCartId('rld'),
        business_unit: 'EDUFLEX',
        line_type: 'RELOAD',
        product_id: null,
        wallet_id: wallet.id,
        description: `${wallet.provider_name} Mobile Reload`,
        reference_no: phoneNo.trim(),
        qty: 1,
        unit_cost: roundCurrency(cleanAmount * costRatio),
        unit_price: cleanAmount,
        item_discount: 0,
        service_fee: 0,
        commission_percent: wallet.commission_percent,
        has_serial: false,
        selected_serial_ids: [],
        selected_serial_nos: [],
        stock_available: null,
        warranty_months: 0,
      };
      return { items: [...state.items, newLine] };
    }),

  addBillPayLine: ({
    wallet,
    providerName,
    accountNo,
    billAmount,
    serviceFee,
    saveNickname,
  }) =>
    set((state) => {
      const cleanBill = roundCurrency(Math.max(1, billAmount));
      const cleanFee = roundCurrency(Math.max(0, serviceFee));
      const newLine: CartLineItem = {
        cart_id: nextCartId('bill'),
        business_unit: 'EDUFLEX',
        line_type: 'BILL_PAY',
        product_id: null,
        wallet_id: wallet.id,
        description: `${providerName} Utility Bill Payment`,
        reference_no: accountNo.trim(),
        qty: 1,
        unit_cost: cleanBill,
        unit_price: cleanBill,
        item_discount: 0,
        service_fee: cleanFee,
        commission_percent: 0,
        has_serial: false,
        selected_serial_ids: [],
        selected_serial_nos: [],
        stock_available: null,
        warranty_months: 0,
      };

      return {
        items: [...state.items, newLine],
        pendingBillAccount:
          saveNickname && saveNickname.trim().length > 0
            ? {
                provider: providerName,
                account_no: accountNo.trim(),
                nickname: saveNickname.trim(),
              }
            : state.pendingBillAccount,
      };
    }),

  updateItemQty: (cartId, qty) =>
    set((state) => ({
      items: state.items.map((item) => {
        if (item.cart_id !== cartId) return item;
        if (item.line_type === 'RELOAD' || item.line_type === 'BILL_PAY') return item;
        if (item.has_serial) return item;
        const maxQty =
          item.stock_available !== null ? item.stock_available : Number.MAX_SAFE_INTEGER;
        const clamped = Math.max(1, Math.min(maxQty, Math.floor(qty)));
        return { ...item, qty: clamped };
      }),
    })),

  updateItemDiscount: (cartId, discount) =>
    set((state) => ({
      items: state.items.map((item) => {
        if (item.cart_id !== cartId) return item;
        if (item.line_type === 'RELOAD' || item.line_type === 'BILL_PAY') return item;
        const maxDiscount = roundCurrency(item.unit_price * item.qty);
        const clamped = roundCurrency(Math.min(maxDiscount, Math.max(0, discount)));
        return { ...item, item_discount: clamped };
      }),
    })),

  updateItemPrice: (cartId, unitPrice) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.cart_id === cartId
          ? { ...item, unit_price: roundCurrency(Math.max(0, unitPrice)) }
          : item
      ),
    })),

  setItemSerials: (cartId, serials) =>
    set((state) => ({
      items: state.items.map((item) => {
        if (item.cart_id !== cartId) return item;
        const count = Math.max(1, serials.length);
        return {
          ...item,
          qty: count,
          selected_serial_ids: serials.map((s) => s.id),
          selected_serial_nos: serials.map((s) => s.serial_no),
          reference_no: serials.map((s) => s.serial_no).join(', ') || null,
        };
      }),
    })),

  removeItem: (cartId) =>
    set((state) => ({
      items: state.items.filter((item) => item.cart_id !== cartId),
    })),

  setCustomerId: (selectedCustomerId) => set({ selectedCustomerId }),
  setInvoiceDiscount: (invoiceDiscount) =>
    set({ invoiceDiscount: roundCurrency(Math.max(0, invoiceDiscount)) }),
  setPaymentMethod: (paymentMethod) =>
    set({
      paymentMethod,
      paidAmountInput: paymentMethod === 'CREDIT' ? 0 : null,
    }),
  setPaidAmountInput: (paidAmountInput) => set({ paidAmountInput }),
  clearPendingBillAccount: () => set({ pendingBillAccount: null }),
  clearCart: () =>
    set({
      items: [],
      selectedCustomerId: null,
      invoiceDiscount: 0,
      paymentMethod: 'CASH',
      paidAmountInput: null,
      pendingBillAccount: null,
    }),
}));
