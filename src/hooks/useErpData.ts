import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { erpApi } from '@/lib/erp-api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { CheckoutPayload, Product, RepairStatus, WalletType } from '@/types/erp';

export const ERP_QUERY_KEYS = {
  products: ['erp', 'products'] as const,
  serials: ['erp', 'serials'] as const,
  wallets: ['erp', 'wallets'] as const,
  walletTopups: ['erp', 'walletTopups'] as const,
  customers: ['erp', 'customers'] as const,
  sales: ['erp', 'sales'] as const,
  repairs: ['erp', 'repairs'] as const,
  repairParts: ['erp', 'repairParts'] as const,
  expenses: ['erp', 'expenses'] as const,
  creditSettlements: ['erp', 'creditSettlements'] as const,
};

export function useSupabaseRealtimeSync(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel('erp-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['erp'] });
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [queryClient]);
}

export function useProductsQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.products,
    queryFn: () => erpApi.getProducts(),
  });
}

export function useProductSerialsQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.serials,
    queryFn: () => erpApi.getProductSerials(),
  });
}

export function useWalletsQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.wallets,
    queryFn: () => erpApi.getWallets(),
  });
}

export function useWalletTopupsQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.walletTopups,
    queryFn: () => erpApi.getWalletTopups(),
  });
}

export function useCustomersQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.customers,
    queryFn: () => erpApi.getCustomers(),
  });
}

export function useSalesQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.sales,
    queryFn: () => erpApi.getSales(),
  });
}

export function useRepairsQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.repairs,
    queryFn: () => erpApi.getRepairs(),
  });
}

export function useRepairPartsQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.repairParts,
    queryFn: () => erpApi.getRepairParts(),
  });
}

export function useExpensesQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.expenses,
    queryFn: () => erpApi.getExpenses(),
  });
}

export function useCreditSettlementsQuery() {
  return useQuery({
    queryKey: ERP_QUERY_KEYS.creditSettlements,
    queryFn: () => erpApi.getCreditSettlements(),
  });
}

export function useErpMutations() {
  const qc = useQueryClient();

  const invalidateAll = () => qc.invalidateQueries({ queryKey: ['erp'] });

  const checkoutMutation = useMutation({
    mutationFn: (payload: CheckoutPayload) => erpApi.processCheckout(payload),
    onSuccess: invalidateAll,
  });

  const createProductMutation = useMutation({
    mutationFn: (
      input: Omit<Product, 'id' | 'created_at' | 'is_active'> & {
        is_active?: boolean;
        serialNos?: string[];
      }
    ) => erpApi.createProduct(input),
    onSuccess: invalidateAll,
  });

  const updateProductMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Product> }) =>
      erpApi.updateProduct(id, patch),
    onSuccess: invalidateAll,
  });

  const deleteProductMutation = useMutation({
    mutationFn: (id: string) => erpApi.deleteProduct(id),
    onSuccess: invalidateAll,
  });

  const grnStockInMutation = useMutation({
    mutationFn: (params: {
      productId: string;
      addedQty: number;
      buyingPrice?: number;
      sellingPrice?: number;
      serialNos?: string[];
    }) => erpApi.grnStockIn(params),
    onSuccess: invalidateAll,
  });

  const createWalletMutation = useMutation({
    mutationFn: (input: {
      provider_name: string;
      wallet_type: WalletType;
      current_balance: number;
      commission_percent: number;
    }) => erpApi.createWallet(input),
    onSuccess: invalidateAll,
  });

  const deleteWalletMutation = useMutation({
    mutationFn: (id: string) => erpApi.deleteWallet(id),
    onSuccess: invalidateAll,
  });

  const topupWalletMutation = useMutation({
    mutationFn: (params: {
      walletId: string;
      amount: number;
      notes?: string;
      newCommissionPercent?: number;
    }) => erpApi.topupWallet(params),
    onSuccess: invalidateAll,
  });

  const createCustomerMutation = useMutation({
    mutationFn: (input: { name: string; phone: string; credit_balance?: number }) =>
      erpApi.createCustomer(input),
    onSuccess: invalidateAll,
  });

  const settleCreditMutation = useMutation({
    mutationFn: (params: {
      customerId: string;
      amount: number;
      paymentMethod: 'CASH' | 'CARD' | 'TRANSFER';
      notes?: string;
    }) => erpApi.settleCustomerCredit(params),
    onSuccess: invalidateAll,
  });

  const createRepairMutation = useMutation({
    mutationFn: (input: {
      customer_name: string;
      customer_phone: string;
      device_model: string;
      serial_imei: string | null;
      accessories_received: string | null;
      issue: string;
      service_charge: number;
      advance_paid: number;
    }) => erpApi.createRepairJob(input),
    onSuccess: invalidateAll,
  });

  const updateRepairStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: RepairStatus }) =>
      erpApi.updateRepairStatus(id, status),
    onSuccess: invalidateAll,
  });

  const updateRepairFinancialsMutation = useMutation({
    mutationFn: (params: {
      id: string;
      service_charge: number;
      advance_paid: number;
      total_bill: number;
    }) => erpApi.updateRepairFinancials(params),
    onSuccess: invalidateAll,
  });

  const addRepairPartMutation = useMutation({
    mutationFn: (params: {
      repairId: string;
      productId: string;
      qty: number;
      unitBilled?: number;
    }) => erpApi.addRepairSparePart(params),
    onSuccess: invalidateAll,
  });

  const createExpenseMutation = useMutation({
    mutationFn: (input: {
      business_unit: 'EDUFLEX' | 'CYBERCORE' | 'SHARED';
      category: string;
      description: string | null;
      amount: number;
      expense_date?: string;
    }) => erpApi.createExpense(input),
    onSuccess: invalidateAll,
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id: string) => erpApi.deleteExpense(id),
    onSuccess: invalidateAll,
  });

  const clearAllLocalDataMutation = useMutation({
    mutationFn: () => erpApi.clearAllLocalData(),
    onSuccess: invalidateAll,
  });

  return {
    checkoutMutation,
    createProductMutation,
    updateProductMutation,
    deleteProductMutation,
    grnStockInMutation,
    createWalletMutation,
    deleteWalletMutation,
    topupWalletMutation,
    createCustomerMutation,
    settleCreditMutation,
    createRepairMutation,
    updateRepairStatusMutation,
    updateRepairFinancialsMutation,
    addRepairPartMutation,
    createExpenseMutation,
    deleteExpenseMutation,
    clearAllLocalDataMutation,
  };
}
