import type {
  CreditSettlement,
  Customer,
  Expense,
  Product,
  ProductSerial,
  RepairJob,
  RepairPartLink,
  SaleWithItems,
  Wallet,
  WalletTopup,
} from '@/types/erp';

export interface DemoDatabaseState {
  products: Product[];
  productSerials: ProductSerial[];
  wallets: Wallet[];
  walletTopups: WalletTopup[];
  customers: Customer[];
  sales: SaleWithItems[];
  repairs: RepairJob[];
  repairParts: RepairPartLink[];
  expenses: Expense[];
  creditSettlements: CreditSettlement[];
}

const STORAGE_KEY = 'eduflex_cybercore_erp_v2';
const LEGACY_DEMO_STORAGE_KEY = 'eduflex_cybercore_erp_v1';

/** Creates an empty local database structure with zero preloaded records. */
export function createEmptyDemoState(): DemoDatabaseState {
  return {
    products: [],
    productSerials: [],
    wallets: [],
    walletTopups: [],
    customers: [],
    sales: [],
    repairs: [],
    repairParts: [],
    expenses: [],
    creditSettlements: [],
  };
}

function purgeLegacyDemoStorage(): void {
  try {
    if (window.localStorage.getItem(LEGACY_DEMO_STORAGE_KEY) !== null) {
      window.localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
}

function normalizeLoadedState(rawState: Partial<DemoDatabaseState>): DemoDatabaseState {
  return {
    products: Array.isArray(rawState.products) ? rawState.products : [],
    productSerials: Array.isArray(rawState.productSerials) ? rawState.productSerials : [],
    wallets: Array.isArray(rawState.wallets) ? rawState.wallets : [],
    walletTopups: Array.isArray(rawState.walletTopups) ? rawState.walletTopups : [],
    customers: Array.isArray(rawState.customers) ? rawState.customers : [],
    sales: Array.isArray(rawState.sales) ? rawState.sales : [],
    repairs: Array.isArray(rawState.repairs) ? rawState.repairs : [],
    repairParts: Array.isArray(rawState.repairParts) ? rawState.repairParts : [],
    expenses: Array.isArray(rawState.expenses) ? rawState.expenses : [],
    creditSettlements: Array.isArray(rawState.creditSettlements)
      ? rawState.creditSettlements
      : [],
  };
}

/** Loads persisted local ERP data, initializing a clean blank database on first run. */
export function loadDemoState(): DemoDatabaseState {
  purgeLegacyDemoStorage();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createEmptyDemoState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return normalizeLoadedState(JSON.parse(raw) as Partial<DemoDatabaseState>);
  } catch {
    return createEmptyDemoState();
  }
}

/** Persists the current local ERP database state into localStorage. */
export function saveDemoState(state: DemoDatabaseState): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** Clears all local ERP records so data entry can start completely fresh. */
export function clearDemoState(): DemoDatabaseState {
  purgeLegacyDemoStorage();
  const fresh = createEmptyDemoState();
  saveDemoState(fresh);
  return fresh;
}
