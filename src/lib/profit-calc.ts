import type { CartLineItem, LineType } from '@/types/erp';
import { roundCurrency } from './formatters';

export interface LineCalculationResult {
  grossAmount: number;
  customerPayable: number;
  lineProfit: number;
  walletDeduction: number;
  effectiveUnitPrice: number;
  isBelowCost: boolean;
}

export function calculateProductOrServiceLine(params: {
  unitPrice: number;
  unitCost: number;
  qty: number;
  itemDiscount?: number;
}): LineCalculationResult {
  const qty = Math.max(1, Math.floor(params.qty));
  const unitPrice = Math.max(0, params.unitPrice);
  const unitCost = Math.max(0, params.unitCost);
  const maxDiscount = unitPrice * qty;
  const itemDiscount = Math.min(maxDiscount, Math.max(0, params.itemDiscount ?? 0));

  const customerPayable = roundCurrency(unitPrice * qty - itemDiscount);
  const effectiveUnitPrice = roundCurrency(customerPayable / qty);
  const lineProfit = roundCurrency((unitPrice - unitCost) * qty - itemDiscount);
  const isBelowCost = effectiveUnitPrice < unitCost - 0.005;

  return {
    grossAmount: roundCurrency(unitPrice * qty),
    customerPayable,
    lineProfit,
    walletDeduction: 0,
    effectiveUnitPrice,
    isBelowCost,
  };
}

export function calculateReloadLine(params: {
  faceAmount: number;
  commissionPercent: number;
}): LineCalculationResult {
  const faceAmount = Math.max(0, params.faceAmount);
  const commissionPercent = Math.min(100, Math.max(0, params.commissionPercent));
  const lineProfit = roundCurrency(faceAmount * (commissionPercent / 100));
  const walletDeduction = roundCurrency(faceAmount * (1 - commissionPercent / 100));

  return {
    grossAmount: roundCurrency(faceAmount),
    customerPayable: roundCurrency(faceAmount),
    lineProfit,
    walletDeduction,
    effectiveUnitPrice: roundCurrency(faceAmount),
    isBelowCost: false,
  };
}

export function calculateBillPayLine(params: {
  billAmount: number;
  serviceFee: number;
}): LineCalculationResult {
  const billAmount = Math.max(0, params.billAmount);
  const serviceFee = Math.max(0, params.serviceFee);

  return {
    grossAmount: roundCurrency(billAmount),
    customerPayable: roundCurrency(billAmount + serviceFee),
    lineProfit: roundCurrency(serviceFee),
    walletDeduction: roundCurrency(billAmount),
    effectiveUnitPrice: roundCurrency(billAmount),
    isBelowCost: false,
  };
}

export function calculateCartLine(item: {
  line_type: LineType;
  unit_price: number;
  unit_cost: number;
  qty: number;
  item_discount: number;
  service_fee: number;
  commission_percent: number;
}): LineCalculationResult {
  switch (item.line_type) {
    case 'PRODUCT':
    case 'SERVICE':
      return calculateProductOrServiceLine({
        unitPrice: item.unit_price,
        unitCost: item.unit_cost,
        qty: item.qty,
        itemDiscount: item.item_discount,
      });
    case 'RELOAD':
      return calculateReloadLine({
        faceAmount: item.unit_price * item.qty,
        commissionPercent: item.commission_percent,
      });
    case 'BILL_PAY':
      return calculateBillPayLine({
        billAmount: item.unit_price * item.qty,
        serviceFee: item.service_fee,
      });
  }
}

export interface CartTotalsSummary {
  subtotal: number;
  invoiceDiscount: number;
  totalAmount: number;
  totalProfit: number;
  eduflexRevenue: number;
  cybercoreRevenue: number;
  eduflexProfit: number;
  cybercoreProfit: number;
  hasBelowCostItems: boolean;
}

export function calculateCartTotals(
  items: CartLineItem[],
  invoiceDiscount: number
): CartTotalsSummary {
  let subtotal = 0;
  let grossProfit = 0;
  let eduflexRevenue = 0;
  let cybercoreRevenue = 0;
  let eduflexProfit = 0;
  let cybercoreProfit = 0;
  let hasBelowCostItems = false;

  for (const item of items) {
    const calc = calculateCartLine(item);
    subtotal += calc.customerPayable;
    grossProfit += calc.lineProfit;
    if (calc.isBelowCost) hasBelowCostItems = true;

    if (item.business_unit === 'EDUFLEX') {
      eduflexRevenue += calc.customerPayable;
      eduflexProfit += calc.lineProfit;
    } else {
      cybercoreRevenue += calc.customerPayable;
      cybercoreProfit += calc.lineProfit;
    }
  }

  subtotal = roundCurrency(subtotal);
  const appliedDiscount = roundCurrency(Math.min(subtotal, Math.max(0, invoiceDiscount)));
  const totalAmount = roundCurrency(Math.max(0, subtotal - appliedDiscount));
  const totalProfit = roundCurrency(grossProfit - appliedDiscount);

  return {
    subtotal,
    invoiceDiscount: appliedDiscount,
    totalAmount,
    totalProfit,
    eduflexRevenue: roundCurrency(eduflexRevenue),
    cybercoreRevenue: roundCurrency(cybercoreRevenue),
    eduflexProfit: roundCurrency(eduflexProfit),
    cybercoreProfit: roundCurrency(cybercoreProfit),
    hasBelowCostItems,
  };
}

export function calculateRepairFinancials(params: {
  partsCost: number;
  serviceCharge: number;
  totalBill: number;
  advancePaid: number;
}): {
  partsBilled: number;
  repairProfit: number;
  balanceDue: number;
} {
  const partsBilled = roundCurrency(Math.max(0, params.totalBill - params.serviceCharge));
  const repairProfit = roundCurrency(
    params.serviceCharge + partsBilled - params.partsCost
  );
  const balanceDue = roundCurrency(Math.max(0, params.totalBill - params.advancePaid));
  return { partsBilled, repairProfit, balanceDue };
}
