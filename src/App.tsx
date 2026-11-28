import { useEffect, useMemo, useState } from 'react';
import { animate, AnimatePresence, motion } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ToastViewport } from '@/components/ui/toast-banner';
import { Sidebar } from '@/components/layout/Sidebar';
import { Topbar } from '@/components/layout/Topbar';
import { CommandPalette } from '@/components/layout/CommandPalette';
import {
  ThermalReceiptModal,
  type PrintableReceiptTarget,
} from '@/components/receipts/ThermalReceiptModal';
import { PosTerminal } from '@/features/pos/PosTerminal';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { InventoryPage } from '@/features/inventory/InventoryPage';
import { QuickProductModal } from '@/features/inventory/QuickProductModal';
import { WalletsPage } from '@/features/wallets/WalletsPage';
import { RepairsPage } from '@/features/repairs/RepairsPage';
import { RepairIntakeDrawer } from '@/features/repairs/RepairIntakeDrawer';
import { CreditLedgerPage } from '@/features/credit-ledger/CreditLedgerPage';
import { ExpensesPage } from '@/features/expenses/ExpensesPage';
import {
  useProductsQuery,
  useRepairsQuery,
  useSalesQuery,
  useSupabaseRealtimeSync,
} from '@/hooks/useErpData';
import { erpApi } from '@/lib/erp-api';
import { UNIT_ACCENTS, useBusinessStore } from '@/store/useBusinessStore';
import { useCartStore } from '@/store/useCartStore';
import type { Product } from '@/types/erp';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      refetchOnWindowFocus: false,
    },
  },
});

function AppShell() {
  useSupabaseRealtimeSync();

  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const themeMode = useBusinessStore((s) => s.themeMode);
  const activeRoute = useBusinessStore((s) => s.activeRoute);
  const setActiveRoute = useBusinessStore((s) => s.setActiveRoute);
  const commandPaletteOpen = useBusinessStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useBusinessStore((s) => s.setCommandPaletteOpen);
  const quickAddProductOpen = useBusinessStore((s) => s.quickAddProductOpen);
  const setQuickAddProductOpen = useBusinessStore((s) => s.setQuickAddProductOpen);
  const quickRepairIntakeOpen = useBusinessStore((s) => s.quickRepairIntakeOpen);
  const setQuickRepairIntakeOpen = useBusinessStore((s) => s.setQuickRepairIntakeOpen);
  const setCheckoutModalOpen = useBusinessStore((s) => s.setCheckoutModalOpen);
  const triggerPosFocus = useBusinessStore((s) => s.triggerPosFocus);

  const cartItemsCount = useCartStore((s) => s.items.length);

  const { data: products = [] } = useProductsQuery();
  const { data: repairs = [] } = useRepairsQuery();
  const { data: sales = [] } = useSalesQuery();

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<PrintableReceiptTarget>(null);

  useEffect(() => {
    void erpApi.ensureSeededDemo();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [themeMode]);

  // Global Keyboard-First POS Ergonomics
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }

      if (e.key === 'F1') {
        e.preventDefault();
        triggerPosFocus('search');
        return;
      }

      if (e.key === 'F2') {
        e.preventDefault();
        setEditingProduct(null);
        setQuickAddProductOpen(true);
        return;
      }

      if (e.key === 'F3') {
        e.preventDefault();
        setQuickRepairIntakeOpen(true);
        return;
      }

      if (e.key === 'F4') {
        e.preventDefault();
        triggerPosFocus('reload');
        return;
      }

      if (e.key === 'F9') {
        e.preventDefault();
        if (cartItemsCount > 0) {
          setActiveRoute('pos');
          setCheckoutModalOpen(true);
        }
        return;
      }

      if (e.key === 'Escape') {
        if (receiptTarget) {
          setReceiptTarget(null);
        } else if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
        } else if (quickAddProductOpen) {
          setQuickAddProductOpen(false);
        } else if (quickRepairIntakeOpen) {
          setQuickRepairIntakeOpen(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    cartItemsCount,
    commandPaletteOpen,
    quickAddProductOpen,
    quickRepairIntakeOpen,
    receiptTarget,
    setActiveRoute,
    setCheckoutModalOpen,
    setCommandPaletteOpen,
    setQuickAddProductOpen,
    setQuickRepairIntakeOpen,
    triggerPosFocus,
  ]);

  const lowStockCount = useMemo(
    () =>
      products.filter(
        (p) => p.item_type === 'PHYSICAL' && p.stock_qty <= p.min_stock_alert
      ).length,
    [products]
  );

  const activeRepairCount = useMemo(
    () => repairs.filter((r) => r.status !== 'DELIVERED').length,
    [repairs]
  );

  const accent = UNIT_ACCENTS[activeUnit];

  useEffect(() => {
    const controls = animate(
      document.documentElement,
      {
        '--accent-primary': accent.primary,
        '--accent-secondary': accent.secondary,
        '--accent-glow': accent.glow,
      } as Record<string, string>,
      { duration: 0.35, ease: 'easeOut' }
    );
    return () => controls.stop();
  }, [accent.glow, accent.primary, accent.secondary]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-foreground">
      <Sidebar
        lowStockCount={lowStockCount}
        activeRepairCount={activeRepairCount}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar />

        <main
          className="no-print relative flex-1 overflow-y-auto p-4 lg:p-5"
          style={{
            backgroundImage: `radial-gradient(circle at 88% 0%, var(--accent-glow), transparent 36%)`,
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRoute}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="h-full"
            >
              {activeRoute === 'pos' && (
                <PosTerminal
                  onSaleCompleted={(sale) =>
                    setReceiptTarget({ kind: 'SALE', sale })
                  }
                />
              )}
              {activeRoute === 'dashboard' && (
                <DashboardPage
                  onPrintSale={(sale) => setReceiptTarget({ kind: 'SALE', sale })}
                />
              )}
              {activeRoute === 'inventory' && (
                <InventoryPage
                  onEditProduct={(prod) => {
                    setEditingProduct(prod);
                    setQuickAddProductOpen(true);
                  }}
                />
              )}
              {activeRoute === 'wallets' && <WalletsPage />}
              {activeRoute === 'repairs' && (
                <RepairsPage
                  onPrintJobSheet={(repair) =>
                    setReceiptTarget({ kind: 'REPAIR', repair })
                  }
                />
              )}
              {activeRoute === 'credit-ledger' && <CreditLedgerPage />}
              {activeRoute === 'expenses' && <ExpensesPage />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Global Overlays */}
      <CommandPalette
        onSelectInvoice={(saleId) => {
          const found = sales.find((s) => s.id === saleId);
          if (found) setReceiptTarget({ kind: 'SALE', sale: found });
        }}
      />

      <QuickProductModal
        open={quickAddProductOpen}
        onOpenChange={(open) => {
          setQuickAddProductOpen(open);
          if (!open) setEditingProduct(null);
        }}
        editingProduct={editingProduct}
      />

      <RepairIntakeDrawer
        open={quickRepairIntakeOpen}
        onOpenChange={setQuickRepairIntakeOpen}
        onJobCreated={(repair) => setReceiptTarget({ kind: 'REPAIR', repair })}
      />

      <ThermalReceiptModal
        target={receiptTarget}
        onClose={() => setReceiptTarget(null)}
      />

      <ToastViewport />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppShell />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
