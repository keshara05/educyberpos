import { motion } from 'framer-motion';
import {
  BookOpen,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Cpu,
  LayoutDashboard,
  Receipt,
  ShoppingCart,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useBusinessStore, type AppRoute } from '@/store/useBusinessStore';
import { cn } from '@/lib/utils';

interface NavItem {
  id: AppRoute;
  label: string;
  shortcut?: string;
  icon: typeof LayoutDashboard;
  badgeText?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'pos', label: 'POS Terminal', shortcut: 'F1', icon: ShoppingCart },
  { id: 'dashboard', label: 'Master Dashboard', icon: LayoutDashboard },
  { id: 'inventory', label: 'Inventory & IMEI', shortcut: 'F2', icon: Boxes },
  { id: 'wallets', label: 'Reload & Bill Floats', shortcut: 'F4', icon: Wallet },
  {
    id: 'repairs',
    label: 'Repair Pipeline',
    shortcut: 'F3',
    icon: Wrench,
    badgeText: 'CYB',
  },
  { id: 'credit-ledger', label: 'Credit Ledger (ණය)', icon: Users },
  { id: 'expenses', label: 'Expenses & EOD Cash', icon: Receipt },
];

export function Sidebar({
  lowStockCount,
  activeRepairCount,
}: {
  lowStockCount: number;
  activeRepairCount: number;
}) {
  const activeRoute = useBusinessStore((s) => s.activeRoute);
  const setActiveRoute = useBusinessStore((s) => s.setActiveRoute);
  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const collapsed = useBusinessStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useBusinessStore((s) => s.toggleSidebar);

  return (
    <aside
      className={cn(
        'no-print flex h-screen shrink-0 flex-col border-r border-border bg-surface/90 backdrop-blur-md transition-all duration-200',
        collapsed ? 'w-[72px]' : 'w-[244px]'
      )}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-border px-3.5">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            style={{
              background:
                activeUnit === 'EDUFLEX'
                  ? 'linear-gradient(135deg, #10B981, #F59E0B)'
                  : activeUnit === 'CYBERCORE'
                  ? 'linear-gradient(135deg, #06B6D4, #3B82F6)'
                  : 'linear-gradient(135deg, #6366F1, #10B981)',
            }}
          >
            {activeUnit === 'EDUFLEX' ? (
              <BookOpen className="h-4 w-4" strokeWidth={2} />
            ) : activeUnit === 'CYBERCORE' ? (
              <Cpu className="h-4 w-4" strokeWidth={2} />
            ) : (
              <span className="text-xs font-bold tracking-tight">EC</span>
            )}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-foreground">
                Eduflex & Cybercore
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                Unified Sri Lanka ERP
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={toggleSidebar}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-2.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          const alertCount =
            item.id === 'inventory'
              ? lowStockCount
              : item.id === 'repairs'
              ? activeRepairCount
              : 0;

          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => setActiveRoute(item.id)}
              className={cn(
                'relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors',
                isActive
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebar-active-indicator"
                  transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                  className="absolute inset-0 -z-10 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/12"
                />
              )}
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  isActive ? 'text-[var(--accent-primary)]' : 'text-muted-foreground'
                )}
                strokeWidth={1.75}
              />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {alertCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-400">
                      {alertCount}
                    </span>
                  )}
                  {item.shortcut && (
                    <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {item.shortcut}
                    </kbd>
                  )}
                </>
              )}
            </motion.button>
          );
        })}
      </nav>

      {/* Keyboard Legend Footer */}
      {!collapsed && (
        <div className="border-t border-border p-3 text-[11px] text-muted-foreground">
          <div className="flex items-center justify-between">
            <span>Command Palette</span>
            <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px]">
              Ctrl + K
            </kbd>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span>Instant Checkout</span>
            <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px]">
              F9
            </kbd>
          </div>
        </div>
      )}
    </aside>
  );
}
