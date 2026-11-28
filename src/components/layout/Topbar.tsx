import {
  Database,
  Moon,
  PlusCircle,
  RotateCcw,
  Search,
  Sun,
  Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BusinessSwitcher } from './BusinessSwitcher';
import { UNIT_ACCENTS, useBusinessStore } from '@/store/useBusinessStore';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useErpMutations } from '@/hooks/useErpData';
import { notifyToast } from '@/components/ui/toast-banner';

export function Topbar() {
  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const themeMode = useBusinessStore((s) => s.themeMode);
  const toggleThemeMode = useBusinessStore((s) => s.toggleThemeMode);
  const setCommandPaletteOpen = useBusinessStore((s) => s.setCommandPaletteOpen);
  const setQuickAddProductOpen = useBusinessStore((s) => s.setQuickAddProductOpen);
  const setQuickRepairIntakeOpen = useBusinessStore((s) => s.setQuickRepairIntakeOpen);
  const { resetDemoMutation } = useErpMutations();

  const unitMeta = UNIT_ACCENTS[activeUnit];

  return (
    <header className="no-print flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface/80 px-5 backdrop-blur-md">
      {/* Left: Active Unit Subtitle & Search Trigger */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="hidden 2xl:block shrink-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: unitMeta.primary,
                boxShadow: `0 0 10px ${unitMeta.primary}`,
              }}
            />
            <span className="whitespace-nowrap text-xs font-semibold text-foreground">
              {unitMeta.label}
            </span>
          </div>
          <p className="whitespace-nowrap text-[11px] text-muted-foreground">
            {unitMeta.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex h-9 w-full min-w-[140px] max-w-[280px] items-center justify-between gap-2 rounded-lg border border-border bg-elevated/70 px-3 text-xs text-muted-foreground transition-colors hover:border-[var(--accent-primary)]/50 hover:text-foreground"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Search items, IMEI, invoices...</span>
          </span>
          <kbd className="hidden sm:inline-block shrink-0 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px]">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Center: Context-Aware BusinessSwitcher */}
      <div className="shrink-0">
        <BusinessSwitcher />
      </div>

      {/* Right: Quick F2/F3 Actions, Data Mode Pill & Theme Toggle */}
      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setQuickAddProductOpen(true)}
          className="hidden sm:inline-flex"
          title="Quick Add Product (F2)"
        >
          <PlusCircle className="h-3.5 w-3.5 text-[var(--accent-primary)]" strokeWidth={1.75} />
          <span>Product</span>
          <kbd className="ml-0.5 rounded bg-elevated px-1 font-mono text-[10px] text-muted-foreground">
            F2
          </kbd>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setQuickRepairIntakeOpen(true)}
          className="hidden md:inline-flex"
          title="New Cybercore Repair Intake (F3)"
        >
          <Wrench className="h-3.5 w-3.5 text-cyan-400" strokeWidth={1.75} />
          <span>Repair</span>
          <kbd className="ml-0.5 rounded bg-elevated px-1 font-mono text-[10px] text-muted-foreground">
            F3
          </kbd>
        </Button>

        <Badge
          variant={isSupabaseConfigured ? 'success' : 'secondary'}
          className="hidden xl:inline-flex h-8 shrink-0 whitespace-nowrap px-2.5"
        >
          <Database className="h-3 w-3" strokeWidth={1.75} />
          <span>{isSupabaseConfigured ? 'Supabase Live' : 'Local Demo Mode'}</span>
        </Badge>

        {!isSupabaseConfigured && (
          <Button
            variant="ghost"
            size="icon"
            title="Reset Local Demo Dataset"
            onClick={() => {
              resetDemoMutation.mutate(undefined, {
                onSuccess: () =>
                  notifyToast({
                    kind: 'info',
                    title: 'Demo dataset restored',
                    description: 'Sample Sri Lankan ERP records have been reset.',
                  }),
              });
            }}
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleThemeMode}
          title={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Deep Slate Dark Mode'}
        >
          {themeMode === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" strokeWidth={1.75} />
          ) : (
            <Moon className="h-4 w-4 text-indigo-500" strokeWidth={1.75} />
          )}
        </Button>
      </div>
    </header>
  );
}
