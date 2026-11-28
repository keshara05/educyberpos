import { create } from 'zustand';
import type { ActiveBusinessContext } from '@/types/erp';

export type AppRoute =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'wallets'
  | 'repairs'
  | 'credit-ledger'
  | 'expenses';

export type ThemeMode = 'dark' | 'light';
export type ThermalPaperWidth = '80mm' | '58mm';

interface BusinessState {
  activeUnit: ActiveBusinessContext;
  themeMode: ThemeMode;
  activeRoute: AppRoute;
  paperWidth: ThermalPaperWidth;
  sidebarCollapsed: boolean;
  commandPaletteOpen: boolean;
  quickAddProductOpen: boolean;
  quickRepairIntakeOpen: boolean;
  checkoutModalOpen: boolean;
  posFocusTarget: 'search' | 'reload' | null;
  posFocusNonce: number;

  setActiveUnit: (unit: ActiveBusinessContext) => void;
  toggleThemeMode: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  setActiveRoute: (route: AppRoute) => void;
  setPaperWidth: (width: ThermalPaperWidth) => void;
  toggleSidebar: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setQuickAddProductOpen: (open: boolean) => void;
  setQuickRepairIntakeOpen: (open: boolean) => void;
  setCheckoutModalOpen: (open: boolean) => void;
  triggerPosFocus: (target: 'search' | 'reload') => void;
}

export const UNIT_ACCENTS: Record<
  ActiveBusinessContext,
  { primary: string; secondary: string; glow: string; label: string; subtitle: string }
> = {
  COMBINED: {
    primary: '#6366F1',
    secondary: '#8B5CF6',
    glow: 'rgba(99, 102, 241, 0.22)',
    label: 'Combined Master View',
    subtitle: 'Eduflex Bookshop + Cybercore Tech',
  },
  EDUFLEX: {
    primary: '#10B981',
    secondary: '#F59E0B',
    glow: 'rgba(16, 185, 129, 0.22)',
    label: 'Eduflex Bookshop',
    subtitle: 'Books, Stationery, Print & Reloads',
  },
  CYBERCORE: {
    primary: '#06B6D4',
    secondary: '#3B82F6',
    glow: 'rgba(6, 182, 212, 0.22)',
    label: 'Cybercore Tech & Mobile',
    subtitle: 'Devices, Accessories & Repairs',
  },
};

export const useBusinessStore = create<BusinessState>((set) => ({
  activeUnit: 'COMBINED',
  themeMode: 'dark',
  activeRoute: 'pos',
  paperWidth: '80mm',
  sidebarCollapsed: false,
  commandPaletteOpen: false,
  quickAddProductOpen: false,
  quickRepairIntakeOpen: false,
  checkoutModalOpen: false,
  posFocusTarget: null,
  posFocusNonce: 0,

  setActiveUnit: (activeUnit) => set({ activeUnit }),
  toggleThemeMode: () =>
    set((state) => ({
      themeMode: state.themeMode === 'dark' ? 'light' : 'dark',
    })),
  setThemeMode: (themeMode) => set({ themeMode }),
  setActiveRoute: (activeRoute) => set({ activeRoute }),
  setPaperWidth: (paperWidth) => set({ paperWidth }),
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setQuickAddProductOpen: (quickAddProductOpen) => set({ quickAddProductOpen }),
  setQuickRepairIntakeOpen: (quickRepairIntakeOpen) => set({ quickRepairIntakeOpen }),
  setCheckoutModalOpen: (checkoutModalOpen) => set({ checkoutModalOpen }),
  triggerPosFocus: (posFocusTarget) =>
    set((state) => ({
      activeRoute: 'pos',
      posFocusTarget,
      posFocusNonce: state.posFocusNonce + 1,
    })),
}));
