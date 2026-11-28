import { describe, expect, it } from 'vitest';
import {
  formatLKR,
  generateInvoiceNo,
  generateRepairJobNo,
} from '@/lib/formatters';
import {
  calculateBillPayLine,
  calculateCartTotals,
  calculateProductOrServiceLine,
  calculateReloadLine,
  calculateRepairFinancials,
} from '@/lib/profit-calc';
import type { CartLineItem } from '@/types/erp';

describe('Sri Lankan Currency & ID Formatters', () => {
  it('formats LKR strictly with Rs. prefix and zero dollar signs', () => {
    expect(formatLKR(1250)).toBe('Rs. 1,250.00');
    expect(formatLKR(0)).toBe('Rs. 0.00');
    expect(formatLKR(-350.5)).toBe('-Rs. 350.50');
    expect(formatLKR(1250)).not.toContain('$');
  });

  it('generates sequential invoice numbers and repair job numbers', () => {
    const inv1 = generateInvoiceNo([]);
    expect(inv1).toMatch(/^INV-\d{8}-0001$/);
    const inv2 = generateInvoiceNo([inv1]);
    expect(inv2.endsWith('-0002')).toBe(true);

    const job1 = generateRepairJobNo([]);
    expect(job1).toMatch(/^JOB-\d{4}-0001$/);
    const job2 = generateRepairJobNo([job1]);
    expect(job2.endsWith('-0002')).toBe(true);
  });
});

describe('True Profit vs Cash Flow Isolation Rules', () => {
  it('Rule 2.1: computes product line profit and flags below-cost discounts', () => {
    const normal = calculateProductOrServiceLine({
      unitPrice: 290,
      unitCost: 220,
      qty: 2,
      itemDiscount: 20,
    });
    expect(normal.customerPayable).toBe(560);
    expect(normal.lineProfit).toBe(120);
    expect(normal.isBelowCost).toBe(false);

    const belowCost = calculateProductOrServiceLine({
      unitPrice: 290,
      unitCost: 220,
      qty: 1,
      itemDiscount: 100,
    });
    expect(belowCost.effectiveUnitPrice).toBe(190);
    expect(belowCost.lineProfit).toBe(-30);
    expect(belowCost.isBelowCost).toBe(true);
  });

  it('Rule 2.3: Rs. 100 Dialog reload at 5% commission deducts Rs. 95 float and records Rs. 5 profit', () => {
    const reload = calculateReloadLine({
      faceAmount: 100,
      commissionPercent: 5,
    });
    expect(reload.customerPayable).toBe(100);
    expect(reload.walletDeduction).toBe(95);
    expect(reload.lineProfit).toBe(5);
  });

  it('Rule 2.4: Utility bill pass-through float never counts as profit; only service fee is profit', () => {
    const bill = calculateBillPayLine({
      billAmount: 4300,
      serviceFee: 50,
    });
    expect(bill.customerPayable).toBe(4350);
    expect(bill.walletDeduction).toBe(4300);
    expect(bill.lineProfit).toBe(50);
  });

  it('Rule 1: Splits unified multi-unit checkout totals accurately across Eduflex & Cybercore', () => {
    const items: CartLineItem[] = [
      {
        cart_id: '1',
        business_unit: 'EDUFLEX',
        line_type: 'PRODUCT',
        product_id: 'p1',
        wallet_id: null,
        description: 'CR Book',
        reference_no: null,
        qty: 2,
        unit_cost: 220,
        unit_price: 290,
        item_discount: 0,
        service_fee: 0,
        commission_percent: 0,
        has_serial: false,
        selected_serial_ids: [],
        selected_serial_nos: [],
        stock_available: 10,
        warranty_months: 0,
      },
      {
        cart_id: '2',
        business_unit: 'EDUFLEX',
        line_type: 'BILL_PAY',
        product_id: null,
        wallet_id: 'w1',
        description: 'CEB Bill',
        reference_no: '1045982210',
        qty: 1,
        unit_cost: 5000,
        unit_price: 5000,
        item_discount: 0,
        service_fee: 50,
        commission_percent: 0,
        has_serial: false,
        selected_serial_ids: [],
        selected_serial_nos: [],
        stock_available: null,
        warranty_months: 0,
      },
      {
        cart_id: '3',
        business_unit: 'CYBERCORE',
        line_type: 'PRODUCT',
        product_id: 'p2',
        wallet_id: null,
        description: 'Anker 20W Charger',
        reference_no: null,
        qty: 1,
        unit_cost: 2650,
        unit_price: 3900,
        item_discount: 0,
        service_fee: 0,
        commission_percent: 0,
        has_serial: false,
        selected_serial_ids: [],
        selected_serial_nos: [],
        stock_available: 5,
        warranty_months: 6,
      },
    ];

    const totals = calculateCartTotals(items, 100);
    expect(totals.eduflexRevenue).toBe(5630);
    expect(totals.eduflexProfit).toBe(190); // 140 (books) + 50 (bill fee)
    expect(totals.cybercoreRevenue).toBe(3900);
    expect(totals.cybercoreProfit).toBe(1250);
    expect(totals.subtotal).toBe(9530);
    expect(totals.totalAmount).toBe(9430);
    expect(totals.totalProfit).toBe(1340); // 190 + 1250 - 100 invoice discount
  });

  it('Rule 4: Computes Cybercore repair profit and balance due accurately', () => {
    const fin = calculateRepairFinancials({
      partsCost: 18500,
      serviceCharge: 4500,
      totalBill: 31000, // 4500 service + 26500 parts billed
      advancePaid: 10000,
    });
    expect(fin.partsBilled).toBe(26500);
    expect(fin.repairProfit).toBe(12500);
    expect(fin.balanceDue).toBe(21000);
  });
});
