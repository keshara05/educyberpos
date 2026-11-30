import {
  loadDemoState,
  clearDemoState,
  saveDemoState,
} from './demo-db';
import {
  generateInvoiceNo,
  generateRepairJobNo,
  getColomboTodayISO,
  roundCurrency,
} from './formatters';
import { isSupabaseConfigured, supabase } from './supabase';
import type {
  CheckoutPayload,
  CreditSettlement,
  Customer,
  Expense,
  Product,
  ProductSerial,
  RepairJob,
  RepairPartLink,
  RepairStatus,
  Sale,
  SaleItem,
  SaleWithItems,
  Wallet,
  WalletTopup,
  WalletType,
} from '@/types/erp';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getClient() {
  if (!supabase) throw new Error('Supabase client is not configured');
  return supabase;
}

export const erpApi = {
  isLiveSupabase(): boolean {
    return isSupabaseConfigured;
  },

  async clearAllLocalData(): Promise<void> {
    if (!isSupabaseConfigured) {
      clearDemoState();
    }
  },

  // ---------------- PRODUCTS & SERIALS ----------------
  async getProducts(): Promise<Product[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row) => ({
        ...(row as Product),
        buying_price: Number(row.buying_price),
        selling_price: Number(row.selling_price),
        wholesale_price: row.wholesale_price !== null ? Number(row.wholesale_price) : null,
      }));
    }
    return loadDemoState().products;
  },

  async createProduct(
    input: Omit<Product, 'id' | 'created_at' | 'is_active'> & {
      is_active?: boolean;
      serialNos?: string[];
    }
  ): Promise<Product> {
    const { serialNos = [], ...productFields } = input;
    const cleanSerials = Array.from(
      new Set(serialNos.map((s) => s.trim()).filter((s) => s.length > 0))
    );
    const effectiveStockQty =
      productFields.item_type === 'SERVICE'
        ? 0
        : productFields.has_serial && cleanSerials.length > 0
        ? cleanSerials.length
        : productFields.stock_qty;

    if (isSupabaseConfigured) {
      const client = getClient();
      const { data, error } = await client
        .from('products')
        .insert({
          ...productFields,
          stock_qty: effectiveStockQty,
          is_active: productFields.is_active ?? true,
        })
        .select()
        .single();
      if (error) throw error;
      const created = data as Product;

      if (created.has_serial && cleanSerials.length > 0) {
        const rows = cleanSerials.map((serial_no) => ({
          product_id: created.id,
          serial_no,
          status: 'IN_STOCK',
        }));
        const { error: serErr } = await client.from('product_serials').insert(rows);
        if (serErr) throw serErr;
      }

      return created;
    }

    const db = loadDemoState();
    if (
      productFields.barcode &&
      db.products.some(
        (p) => p.is_active && p.barcode?.toLowerCase() === productFields.barcode?.toLowerCase()
      )
    ) {
      throw new Error(`Duplicate barcode detected: ${productFields.barcode}`);
    }
    if (productFields.has_serial && cleanSerials.length > 0) {
      for (const sn of cleanSerials) {
        if (db.productSerials.some((s) => s.serial_no.toLowerCase() === sn.toLowerCase())) {
          throw new Error(`Duplicate serial / IMEI detected: ${sn}`);
        }
      }
    }

    const now = new Date().toISOString();
    const created: Product = {
      ...productFields,
      stock_qty: effectiveStockQty,
      id: createId('prod'),
      is_active: productFields.is_active ?? true,
      created_at: now,
    };
    db.products.unshift(created);

    if (created.has_serial && cleanSerials.length > 0) {
      for (const sn of cleanSerials) {
        db.productSerials.unshift({
          id: createId('ser'),
          product_id: created.id,
          serial_no: sn,
          status: 'IN_STOCK',
          sale_id: null,
          created_at: now,
        });
      }
    }

    saveDemoState(db);
    return created;
  },

  async deleteProduct(id: string): Promise<{ archived: boolean }> {
    if (isSupabaseConfigured) {
      const client = getClient();
      const [{ data: saleRef }, { data: repairRef }] = await Promise.all([
        client.from('sale_items').select('id').eq('product_id', id).limit(1),
        client.from('repair_parts').select('id').eq('product_id', id).limit(1),
      ]);
      const isReferenced = (saleRef?.length ?? 0) > 0 || (repairRef?.length ?? 0) > 0;
      if (isReferenced) {
        const { error } = await client.from('products').update({ is_active: false }).eq('id', id);
        if (error) throw error;
        return { archived: true };
      }
      const { error } = await client.from('products').delete().eq('id', id);
      if (error) throw error;
      return { archived: false };
    }

    const db = loadDemoState();
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Product not found');
    const isReferenced =
      db.sales.some((sale) => sale.items.some((item) => item.product_id === id)) ||
      db.repairParts.some((rp) => rp.product_id === id);

    if (isReferenced) {
      db.products[idx] = { ...db.products[idx], is_active: false };
      saveDemoState(db);
      return { archived: true };
    }

    db.products = db.products.filter((p) => p.id !== id);
    db.productSerials = db.productSerials.filter((s) => s.product_id !== id);
    saveDemoState(db);
    return { archived: false };
  },

  async updateProduct(id: string, patch: Partial<Product>): Promise<Product> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('products')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Product;
    }
    const db = loadDemoState();
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Product not found');
    const updated: Product = { ...db.products[idx], ...patch };
    db.products[idx] = updated;
    saveDemoState(db);
    return updated;
  },

  async getProductSerials(productId?: string): Promise<ProductSerial[]> {
    if (isSupabaseConfigured) {
      let query = getClient()
        .from('product_serials')
        .select('*')
        .order('created_at', { ascending: false });
      if (productId) query = query.eq('product_id', productId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as ProductSerial[];
    }
    const all = loadDemoState().productSerials;
    return productId ? all.filter((s) => s.product_id === productId) : all;
  },

  async grnStockIn(params: {
    productId: string;
    addedQty: number;
    buyingPrice?: number;
    sellingPrice?: number;
    serialNos?: string[];
  }): Promise<void> {
    const cleanSerials = (params.serialNos ?? [])
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (isSupabaseConfigured) {
      const client = getClient();
      const { data: prod, error: fetchErr } = await client
        .from('products')
        .select('*')
        .eq('id', params.productId)
        .single();
      if (fetchErr) throw fetchErr;

      const qtyToAdd = cleanSerials.length > 0 ? cleanSerials.length : params.addedQty;
      const { error: updErr } = await client
        .from('products')
        .update({
          stock_qty: Number(prod.stock_qty) + qtyToAdd,
          buying_price: params.buyingPrice ?? Number(prod.buying_price),
          selling_price: params.sellingPrice ?? Number(prod.selling_price),
        })
        .eq('id', params.productId);
      if (updErr) throw updErr;

      if (cleanSerials.length > 0) {
        const rows = cleanSerials.map((serial_no) => ({
          product_id: params.productId,
          serial_no,
          status: 'IN_STOCK',
        }));
        const { error: serErr } = await client.from('product_serials').insert(rows);
        if (serErr) throw serErr;
      }
      return;
    }

    const db = loadDemoState();
    const idx = db.products.findIndex((p) => p.id === params.productId);
    if (idx === -1) throw new Error('Product not found');
    const existing = db.products[idx];
    const qtyToAdd = existing.has_serial && cleanSerials.length > 0 ? cleanSerials.length : params.addedQty;

    for (const sn of cleanSerials) {
      if (db.productSerials.some((s) => s.serial_no.toLowerCase() === sn.toLowerCase())) {
        throw new Error(`Duplicate serial / IMEI detected: ${sn}`);
      }
    }

    db.products[idx] = {
      ...existing,
      stock_qty: existing.stock_qty + qtyToAdd,
      buying_price: params.buyingPrice ?? existing.buying_price,
      selling_price: params.sellingPrice ?? existing.selling_price,
    };

    const now = new Date().toISOString();
    for (const sn of cleanSerials) {
      db.productSerials.unshift({
        id: createId('ser'),
        product_id: params.productId,
        serial_no: sn,
        status: 'IN_STOCK',
        sale_id: null,
        created_at: now,
      });
    }
    saveDemoState(db);
  },

  // ---------------- WALLETS ----------------
  async getWallets(): Promise<Wallet[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('wallets')
        .select('*')
        .order('provider_name');
      if (error) throw error;
      return (data ?? []).map((w) => ({
        ...(w as Wallet),
        current_balance: Number(w.current_balance),
        commission_percent: Number(w.commission_percent),
      }));
    }
    return loadDemoState().wallets;
  },

  async getWalletTopups(): Promise<WalletTopup[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('wallet_topups')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((t) => ({
        ...(t as WalletTopup),
        amount: Number(t.amount),
      }));
    }
    return loadDemoState().walletTopups;
  },

  async createWallet(input: {
    provider_name: string;
    wallet_type: WalletType;
    current_balance: number;
    commission_percent: number;
  }): Promise<Wallet> {
    const providerName = input.provider_name.trim();
    if (!providerName) throw new Error('Provider name is required');
    const openingBalance = roundCurrency(Math.max(0, input.current_balance));
    const commission =
      input.wallet_type === 'BILL_PAY'
        ? 0
        : roundCurrency(Math.max(0, Math.min(100, input.commission_percent)));

    if (isSupabaseConfigured) {
      const client = getClient();
      const { data, error } = await client
        .from('wallets')
        .insert({
          provider_name: providerName,
          wallet_type: input.wallet_type,
          current_balance: openingBalance,
          commission_percent: commission,
        })
        .select()
        .single();
      if (error) throw error;
      const created = {
        ...(data as Wallet),
        current_balance: Number(data.current_balance),
        commission_percent: Number(data.commission_percent),
      };

      if (openingBalance > 0) {
        const { error: logErr } = await client.from('wallet_topups').insert({
          wallet_id: created.id,
          amount: openingBalance,
          notes: 'Opening Float Balance',
        });
        if (logErr) throw logErr;
      }
      return created;
    }

    const db = loadDemoState();
    if (
      db.wallets.some(
        (w) =>
          w.wallet_type === input.wallet_type &&
          w.provider_name.toLowerCase() === providerName.toLowerCase()
      )
    ) {
      throw new Error(`Wallet "${providerName}" already exists for ${input.wallet_type}`);
    }

    const now = new Date().toISOString();
    const created: Wallet = {
      id: createId('wal'),
      provider_name: providerName,
      wallet_type: input.wallet_type,
      current_balance: openingBalance,
      commission_percent: commission,
      updated_at: now,
    };
    db.wallets.push(created);

    if (openingBalance > 0) {
      db.walletTopups.unshift({
        id: createId('top'),
        wallet_id: created.id,
        amount: openingBalance,
        notes: 'Opening Float Balance',
        created_at: now,
      });
    }

    saveDemoState(db);
    return created;
  },

  async deleteWallet(id: string): Promise<void> {
    if (isSupabaseConfigured) {
      const client = getClient();
      const { data: refs } = await client
        .from('sale_items')
        .select('id')
        .eq('wallet_id', id)
        .limit(1);
      if ((refs?.length ?? 0) > 0) {
        throw new Error('Cannot delete a wallet that has recorded invoice transactions.');
      }
      const { error } = await client.from('wallets').delete().eq('id', id);
      if (error) throw error;
      return;
    }

    const db = loadDemoState();
    const hasSales = db.sales.some((s) => s.items.some((item) => item.wallet_id === id));
    if (hasSales) {
      throw new Error('Cannot delete a wallet that has recorded invoice transactions.');
    }
    db.wallets = db.wallets.filter((w) => w.id !== id);
    db.walletTopups = db.walletTopups.filter((t) => t.wallet_id !== id);
    saveDemoState(db);
  },

  async topupWallet(params: {
    walletId: string;
    amount: number;
    notes?: string;
    newCommissionPercent?: number;
  }): Promise<void> {
    if (isSupabaseConfigured) {
      const client = getClient();
      const { data: wallet, error: fetchErr } = await client
        .from('wallets')
        .select('*')
        .eq('id', params.walletId)
        .single();
      if (fetchErr) throw fetchErr;

      const { error: updErr } = await client
        .from('wallets')
        .update({
          current_balance: roundCurrency(Number(wallet.current_balance) + params.amount),
          commission_percent:
            params.newCommissionPercent ?? Number(wallet.commission_percent),
        })
        .eq('id', params.walletId);
      if (updErr) throw updErr;

      if (params.amount > 0) {
        const { error: logErr } = await client.from('wallet_topups').insert({
          wallet_id: params.walletId,
          amount: params.amount,
          notes: params.notes ?? null,
        });
        if (logErr) throw logErr;
      }
      return;
    }

    const db = loadDemoState();
    const idx = db.wallets.findIndex((w) => w.id === params.walletId);
    if (idx === -1) throw new Error('Wallet not found');
    const now = new Date().toISOString();
    db.wallets[idx] = {
      ...db.wallets[idx],
      current_balance: roundCurrency(db.wallets[idx].current_balance + params.amount),
      commission_percent:
        params.newCommissionPercent ?? db.wallets[idx].commission_percent,
      updated_at: now,
    };
    if (params.amount > 0) {
      db.walletTopups.unshift({
        id: createId('top'),
        wallet_id: params.walletId,
        amount: params.amount,
        notes: params.notes ?? null,
        created_at: now,
      });
    }
    saveDemoState(db);
  },

  // ---------------- CUSTOMERS & CREDIT LEDGER ----------------
  async getCustomers(): Promise<Customer[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('customers')
        .select('*')
        .order('name');
      if (error) throw error;
      return (data ?? []).map((c) => ({
        ...(c as Customer),
        credit_balance: Number(c.credit_balance),
        saved_utility_accounts: Array.isArray(c.saved_utility_accounts)
          ? c.saved_utility_accounts
          : [],
      }));
    }
    return loadDemoState().customers;
  },

  async createCustomer(input: {
    name: string;
    phone: string;
    credit_balance?: number;
  }): Promise<Customer> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('customers')
        .insert({
          name: input.name,
          phone: input.phone,
          credit_balance: input.credit_balance ?? 0,
          saved_utility_accounts: [],
        })
        .select()
        .single();
      if (error) throw error;
      return data as Customer;
    }
    const db = loadDemoState();
    if (db.customers.some((c) => c.phone === input.phone.trim())) {
      throw new Error('A customer with this phone number already exists');
    }
    const created: Customer = {
      id: createId('cust'),
      name: input.name.trim(),
      phone: input.phone.trim(),
      credit_balance: input.credit_balance ?? 0,
      saved_utility_accounts: [],
      created_at: new Date().toISOString(),
    };
    db.customers.unshift(created);
    saveDemoState(db);
    return created;
  },

  async getCreditSettlements(): Promise<CreditSettlement[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('credit_settlements')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((s) => ({
        ...(s as CreditSettlement),
        amount: Number(s.amount),
      }));
    }
    return loadDemoState().creditSettlements;
  },

  async settleCustomerCredit(params: {
    customerId: string;
    amount: number;
    paymentMethod: 'CASH' | 'CARD' | 'TRANSFER';
    notes?: string;
  }): Promise<void> {
    if (params.amount <= 0) throw new Error('Settlement amount must be greater than zero');

    if (isSupabaseConfigured) {
      const client = getClient();
      const { data: cust, error: fetchErr } = await client
        .from('customers')
        .select('*')
        .eq('id', params.customerId)
        .single();
      if (fetchErr) throw fetchErr;

      const updatedBalance = roundCurrency(
        Math.max(0, Number(cust.credit_balance) - params.amount)
      );
      const { error: updErr } = await client
        .from('customers')
        .update({ credit_balance: updatedBalance })
        .eq('id', params.customerId);
      if (updErr) throw updErr;

      const { error: logErr } = await client.from('credit_settlements').insert({
        customer_id: params.customerId,
        amount: params.amount,
        payment_method: params.paymentMethod,
        notes: params.notes ?? null,
      });
      if (logErr) throw logErr;
      return;
    }

    const db = loadDemoState();
    const idx = db.customers.findIndex((c) => c.id === params.customerId);
    if (idx === -1) throw new Error('Customer not found');
    const applied = Math.min(db.customers[idx].credit_balance, params.amount);
    db.customers[idx] = {
      ...db.customers[idx],
      credit_balance: roundCurrency(Math.max(0, db.customers[idx].credit_balance - applied)),
    };
    db.creditSettlements.unshift({
      id: createId('cs'),
      customer_id: params.customerId,
      amount: applied,
      payment_method: params.paymentMethod,
      notes: params.notes ?? null,
      created_at: new Date().toISOString(),
    });
    saveDemoState(db);
  },

  // ---------------- SALES & UNIFIED CHECKOUT ----------------
  async getSales(): Promise<SaleWithItems[]> {
    if (isSupabaseConfigured) {
      const client = getClient();
      const { data: salesRows, error: sErr } = await client
        .from('sales')
        .select('*, customers(name)')
        .order('created_at', { ascending: false });
      if (sErr) throw sErr;

      const { data: itemRows, error: iErr } = await client.from('sale_items').select('*');
      if (iErr) throw iErr;

      const itemsBySale = new Map<string, SaleItem[]>();
      for (const rawItem of itemRows ?? []) {
        const item: SaleItem = {
          ...(rawItem as SaleItem),
          unit_cost: Number(rawItem.unit_cost),
          unit_price: Number(rawItem.unit_price),
          service_fee: Number(rawItem.service_fee),
          line_profit: Number(rawItem.line_profit),
        };
        const list = itemsBySale.get(item.sale_id) ?? [];
        list.push(item);
        itemsBySale.set(item.sale_id, list);
      }

      return (salesRows ?? []).map((row) => {
        const customerJoin = row.customers as { name?: string } | null;
        return {
          ...(row as Sale),
          subtotal: Number(row.subtotal),
          discount: Number(row.discount),
          total_amount: Number(row.total_amount),
          total_profit: Number(row.total_profit),
          paid_amount: Number(row.paid_amount),
          customer_name: customerJoin?.name,
          items: itemsBySale.get(row.id as string) ?? [],
        };
      });
    }
    return loadDemoState().sales;
  },

  async processCheckout(payload: CheckoutPayload): Promise<SaleWithItems> {
    if (isSupabaseConfigured) {
      const client = getClient();
      const { data: saleId, error } = await client.rpc('process_pos_checkout', {
        payload,
      });
      if (error) throw error;

      if (payload.save_utility_account) {
        const { customer_id, account } = payload.save_utility_account;
        const { data: cust } = await client
          .from('customers')
          .select('saved_utility_accounts')
          .eq('id', customer_id)
          .single();
        const existingAccounts = Array.isArray(cust?.saved_utility_accounts)
          ? cust.saved_utility_accounts
          : [];
        const duplicate = existingAccounts.some(
          (a: { account_no?: string }) => a.account_no === account.account_no
        );
        if (!duplicate) {
          await client
            .from('customers')
            .update({ saved_utility_accounts: [...existingAccounts, account] })
            .eq('id', customer_id);
        }
      }

      const allSales = await this.getSales();
      const created = allSales.find((s) => s.id === saleId);
      if (created) return created;
      throw new Error('Sale created but could not be reloaded');
    }

    const db = loadDemoState();
    const saleId = createId('sale');
    const now = new Date().toISOString();
    const invoiceNo =
      payload.invoice_no ||
      generateInvoiceNo(db.sales.map((s) => s.invoice_no));

    // Validate stock, serials, and wallet float balances before mutating
    for (const item of payload.items) {
      if (item.line_type === 'PRODUCT' && item.product_id) {
        const prod = db.products.find((p) => p.id === item.product_id);
        if (!prod) throw new Error(`Product missing: ${item.description}`);
        if (prod.item_type === 'PHYSICAL' && prod.stock_qty < item.qty) {
          throw new Error(`Insufficient stock for ${prod.name}`);
        }
        if (prod.has_serial && item.serial_ids.length !== item.qty) {
          throw new Error(
            `Please select ${item.qty} serial/IMEI number(s) for ${prod.name}`
          );
        }
      }
      if (
        (item.line_type === 'RELOAD' || item.line_type === 'BILL_PAY') &&
        item.wallet_id
      ) {
        const wallet = db.wallets.find((w) => w.id === item.wallet_id);
        if (!wallet) throw new Error(`Wallet missing for ${item.description}`);
        if (wallet.current_balance < item.wallet_deduction - 0.01) {
          throw new Error(
            `Insufficient ${wallet.provider_name} float balance (${wallet.current_balance.toFixed(2)})`
          );
        }
      }
    }

    const saleItems: SaleItem[] = payload.items.map((item) => {
      if (item.line_type === 'PRODUCT' && item.product_id) {
        const prodIdx = db.products.findIndex((p) => p.id === item.product_id);
        if (prodIdx !== -1 && db.products[prodIdx].item_type === 'PHYSICAL') {
          db.products[prodIdx] = {
            ...db.products[prodIdx],
            stock_qty: Math.max(0, db.products[prodIdx].stock_qty - item.qty),
          };
        }
        for (const serId of item.serial_ids) {
          const serIdx = db.productSerials.findIndex((s) => s.id === serId);
          if (serIdx !== -1) {
            db.productSerials[serIdx] = {
              ...db.productSerials[serIdx],
              status: 'SOLD',
              sale_id: saleId,
            };
          }
        }
      } else if (
        (item.line_type === 'RELOAD' || item.line_type === 'BILL_PAY') &&
        item.wallet_id
      ) {
        const wIdx = db.wallets.findIndex((w) => w.id === item.wallet_id);
        if (wIdx !== -1) {
          db.wallets[wIdx] = {
            ...db.wallets[wIdx],
            current_balance: roundCurrency(
              db.wallets[wIdx].current_balance - item.wallet_deduction
            ),
            updated_at: now,
          };
        }
      }

      return {
        id: createId('si'),
        sale_id: saleId,
        business_unit: item.business_unit,
        line_type: item.line_type,
        product_id: item.product_id,
        wallet_id: item.wallet_id,
        description: item.description,
        reference_no: item.reference_no,
        qty: item.qty,
        unit_cost: item.unit_cost,
        unit_price: item.unit_price,
        service_fee: item.service_fee,
        line_profit: item.line_profit,
      };
    });

    let customerName: string | undefined;
    if (payload.customer_id) {
      const cIdx = db.customers.findIndex((c) => c.id === payload.customer_id);
      if (cIdx !== -1) {
        customerName = db.customers[cIdx].name;
        const creditDelta = roundCurrency(
          Math.max(0, payload.total_amount - payload.paid_amount)
        );
        let updatedAccounts = db.customers[cIdx].saved_utility_accounts;
        if (payload.save_utility_account) {
          const acc = payload.save_utility_account.account;
          if (!updatedAccounts.some((a) => a.account_no === acc.account_no)) {
            updatedAccounts = [...updatedAccounts, acc];
          }
        }
        db.customers[cIdx] = {
          ...db.customers[cIdx],
          credit_balance: roundCurrency(
            db.customers[cIdx].credit_balance + creditDelta
          ),
          saved_utility_accounts: updatedAccounts,
        };
      }
    }

    const newSale: SaleWithItems = {
      id: saleId,
      invoice_no: invoiceNo,
      customer_id: payload.customer_id,
      customer_name: customerName,
      subtotal: payload.subtotal,
      discount: payload.discount,
      total_amount: payload.total_amount,
      total_profit: payload.total_profit,
      payment_method: payload.payment_method,
      paid_amount: payload.paid_amount,
      created_at: now,
      items: saleItems,
    };

    db.sales.unshift(newSale);
    saveDemoState(db);
    return newSale;
  },

  // ---------------- REPAIRS ----------------
  async getRepairs(): Promise<RepairJob[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('repairs')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...(r as RepairJob),
        parts_cost: Number(r.parts_cost),
        service_charge: Number(r.service_charge),
        advance_paid: Number(r.advance_paid),
        total_bill: Number(r.total_bill),
      }));
    }
    return loadDemoState().repairs;
  },

  async getRepairParts(repairId?: string): Promise<RepairPartLink[]> {
    if (isSupabaseConfigured) {
      let q = getClient()
        .from('repair_parts')
        .select('*')
        .order('created_at', { ascending: false });
      if (repairId) q = q.eq('repair_id', repairId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as RepairPartLink[];
    }
    const all = loadDemoState().repairParts;
    return repairId ? all.filter((p) => p.repair_id === repairId) : all;
  },

  async createRepairJob(input: {
    customer_name: string;
    customer_phone: string;
    device_model: string;
    serial_imei: string | null;
    accessories_received: string | null;
    issue: string;
    service_charge: number;
    advance_paid: number;
  }): Promise<RepairJob> {
    if (isSupabaseConfigured) {
      const existing = await this.getRepairs();
      const job_no = generateRepairJobNo(existing.map((r) => r.job_no));
      const { data, error } = await getClient()
        .from('repairs')
        .insert({
          ...input,
          job_no,
          status: 'PENDING',
          parts_cost: 0,
          total_bill: input.service_charge,
        })
        .select()
        .single();
      if (error) throw error;
      return data as RepairJob;
    }

    const db = loadDemoState();
    const now = new Date().toISOString();
    const created: RepairJob = {
      id: createId('rep'),
      job_no: generateRepairJobNo(db.repairs.map((r) => r.job_no)),
      customer_name: input.customer_name,
      customer_phone: input.customer_phone,
      device_model: input.device_model,
      serial_imei: input.serial_imei,
      accessories_received: input.accessories_received,
      issue: input.issue,
      status: 'PENDING',
      parts_cost: 0,
      service_charge: input.service_charge,
      advance_paid: input.advance_paid,
      total_bill: input.service_charge,
      created_at: now,
      updated_at: now,
    };
    db.repairs.unshift(created);
    saveDemoState(db);
    return created;
  },

  async updateRepairStatus(id: string, status: RepairStatus): Promise<void> {
    if (isSupabaseConfigured) {
      const { error } = await getClient().from('repairs').update({ status }).eq('id', id);
      if (error) throw error;
      return;
    }
    const db = loadDemoState();
    const idx = db.repairs.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('Repair job not found');
    db.repairs[idx] = {
      ...db.repairs[idx],
      status,
      updated_at: new Date().toISOString(),
    };
    saveDemoState(db);
  },

  async updateRepairFinancials(params: {
    id: string;
    service_charge: number;
    advance_paid: number;
    total_bill: number;
  }): Promise<void> {
    if (isSupabaseConfigured) {
      const { error } = await getClient()
        .from('repairs')
        .update({
          service_charge: params.service_charge,
          advance_paid: params.advance_paid,
          total_bill: params.total_bill,
        })
        .eq('id', params.id);
      if (error) throw error;
      return;
    }
    const db = loadDemoState();
    const idx = db.repairs.findIndex((r) => r.id === params.id);
    if (idx === -1) throw new Error('Repair job not found');
    db.repairs[idx] = {
      ...db.repairs[idx],
      service_charge: params.service_charge,
      advance_paid: params.advance_paid,
      total_bill: params.total_bill,
      updated_at: new Date().toISOString(),
    };
    saveDemoState(db);
  },

  async addRepairSparePart(params: {
    repairId: string;
    productId: string;
    qty: number;
    unitBilled?: number;
  }): Promise<void> {
    if (params.qty <= 0) throw new Error('Quantity must be positive');

    if (isSupabaseConfigured) {
      const client = getClient();
      const { data: prod, error: pErr } = await client
        .from('products')
        .select('*')
        .eq('id', params.productId)
        .single();
      if (pErr) throw pErr;
      if (Number(prod.stock_qty) < params.qty) {
        throw new Error(`Insufficient stock for ${prod.name}`);
      }
      const { data: rep, error: rErr } = await client
        .from('repairs')
        .select('*')
        .eq('id', params.repairId)
        .single();
      if (rErr) throw rErr;

      const unitCost = Number(prod.buying_price);
      const unitBilled = params.unitBilled ?? Number(prod.selling_price);
      const addedCost = roundCurrency(unitCost * params.qty);
      const addedBill = roundCurrency(unitBilled * params.qty);

      await client
        .from('products')
        .update({ stock_qty: Number(prod.stock_qty) - params.qty })
        .eq('id', params.productId);

      await client.from('repair_parts').insert({
        repair_id: params.repairId,
        product_id: params.productId,
        part_name: prod.name,
        qty: params.qty,
        unit_cost: unitCost,
        unit_billed: unitBilled,
      });

      await client
        .from('repairs')
        .update({
          parts_cost: roundCurrency(Number(rep.parts_cost) + addedCost),
          total_bill: roundCurrency(Number(rep.total_bill) + addedBill),
        })
        .eq('id', params.repairId);
      return;
    }

    const db = loadDemoState();
    const pIdx = db.products.findIndex((p) => p.id === params.productId);
    const rIdx = db.repairs.findIndex((r) => r.id === params.repairId);
    if (pIdx === -1) throw new Error('Spare part not found');
    if (rIdx === -1) throw new Error('Repair job not found');

    const prod = db.products[pIdx];
    if (prod.stock_qty < params.qty) {
      throw new Error(`Insufficient stock for ${prod.name}`);
    }
    const unitCost = prod.buying_price;
    const unitBilled = params.unitBilled ?? prod.selling_price;
    const addedCost = roundCurrency(unitCost * params.qty);
    const addedBill = roundCurrency(unitBilled * params.qty);

    db.products[pIdx] = { ...prod, stock_qty: prod.stock_qty - params.qty };
    db.repairs[rIdx] = {
      ...db.repairs[rIdx],
      parts_cost: roundCurrency(db.repairs[rIdx].parts_cost + addedCost),
      total_bill: roundCurrency(db.repairs[rIdx].total_bill + addedBill),
      updated_at: new Date().toISOString(),
    };
    db.repairParts.unshift({
      id: createId('rp'),
      repair_id: params.repairId,
      product_id: params.productId,
      part_name: prod.name,
      qty: params.qty,
      unit_cost: unitCost,
      unit_billed: unitBilled,
      created_at: new Date().toISOString(),
    });
    saveDemoState(db);
  },

  // ---------------- EXPENSES ----------------
  async getExpenses(): Promise<Expense[]> {
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('expenses')
        .select('*')
        .order('expense_date', { ascending: false });
      if (error) throw error;
      return (data ?? []).map((e) => ({
        ...(e as Expense),
        amount: Number(e.amount),
      }));
    }
    return loadDemoState().expenses;
  },

  async createExpense(input: {
    business_unit: Expense['business_unit'];
    category: string;
    description: string | null;
    amount: number;
    expense_date?: string;
  }): Promise<Expense> {
    const expenseDate = input.expense_date ?? getColomboTodayISO();
    if (isSupabaseConfigured) {
      const { data, error } = await getClient()
        .from('expenses')
        .insert({ ...input, expense_date: expenseDate })
        .select()
        .single();
      if (error) throw error;
      return data as Expense;
    }
    const db = loadDemoState();
    const created: Expense = {
      id: createId('exp'),
      business_unit: input.business_unit,
      category: input.category,
      description: input.description,
      amount: input.amount,
      expense_date: expenseDate,
      created_at: new Date().toISOString(),
    };
    db.expenses.unshift(created);
    saveDemoState(db);
    return created;
  },

  async deleteExpense(id: string): Promise<void> {
    if (isSupabaseConfigured) {
      const { error } = await getClient().from('expenses').delete().eq('id', id);
      if (error) throw error;
      return;
    }
    const db = loadDemoState();
    db.expenses = db.expenses.filter((e) => e.id !== id);
    saveDemoState(db);
  },
};
