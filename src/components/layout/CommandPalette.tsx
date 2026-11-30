import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Boxes,
  FileText,
  LayoutDashboard,
  PlusCircle,
  Search,
  ShoppingCart,
  Smartphone,
  User,
  Wallet,
  Wrench,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useBusinessStore, type AppRoute } from '@/store/useBusinessStore';
import {
  useCustomersQuery,
  useProductSerialsQuery,
  useProductsQuery,
  useRepairsQuery,
  useSalesQuery,
} from '@/hooks/useErpData';
import { formatLKR } from '@/lib/formatters';
import { cn } from '@/lib/utils';

interface PaletteEntry {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  badge?: string;
  icon: typeof Search;
  onSelect: () => void;
}

export function CommandPalette({
  onSelectInvoice,
}: {
  onSelectInvoice: (saleId: string) => void;
}) {
  const open = useBusinessStore((s) => s.commandPaletteOpen);
  const setOpen = useBusinessStore((s) => s.setCommandPaletteOpen);
  const setActiveRoute = useBusinessStore((s) => s.setActiveRoute);
  const setQuickAddProductOpen = useBusinessStore((s) => s.setQuickAddProductOpen);
  const setQuickRepairIntakeOpen = useBusinessStore((s) => s.setQuickRepairIntakeOpen);
  const triggerPosFocus = useBusinessStore((s) => s.triggerPosFocus);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: products = [] } = useProductsQuery();
  const { data: serials = [] } = useProductSerialsQuery();
  const { data: sales = [] } = useSalesQuery();
  const { data: customers = [] } = useCustomersQuery();
  const { data: repairs = [] } = useRepairsQuery();

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteEntry[] = [];

    const navPages: Array<{
      route: AppRoute;
      title: string;
      subtitle: string;
      icon: typeof LayoutDashboard;
      badge?: string;
    }> = [
      { route: 'pos', title: 'POS Terminal', subtitle: '3-Column Unified Billing Counter', icon: ShoppingCart, badge: 'F1' },
      { route: 'dashboard', title: 'Master Dashboard', subtitle: 'Revenue, Profit Split & Alerts', icon: LayoutDashboard },
      { route: 'inventory', title: 'Inventory & IMEI Manager', subtitle: 'Products, GRN Stock-In & Serials', icon: Boxes, badge: 'F2' },
      { route: 'wallets', title: 'Reload & Utility Bill Floats', subtitle: 'Dialog, Mobitel, Hutch, Airtel & Bills', icon: Wallet, badge: 'F4' },
      { route: 'repairs', title: 'Cybercore Repair Pipeline', subtitle: 'Kanban Board & Job Intake', icon: Wrench, badge: 'F3' },
      { route: 'credit-ledger', title: 'Customer Credit Ledger (ණය පොත)', subtitle: 'Outstanding Balances & Settlements', icon: User },
      { route: 'expenses', title: 'Expenses & EOD Reconciliation', subtitle: 'Petty Cash & Daily Drawer Close', icon: FileText },
    ];

    for (const p of navPages) {
      list.push({
        id: `nav-${p.route}`,
        group: 'Pages',
        title: p.title,
        subtitle: p.subtitle,
        badge: p.badge,
        icon: p.icon,
        onSelect: () => {
          setActiveRoute(p.route);
          setOpen(false);
        },
      });
    }

    list.push({
      id: 'act-add-prod',
      group: 'Quick Actions',
      title: 'Quick Add Product / Service',
      subtitle: 'Create a new Eduflex or Cybercore SKU',
      badge: 'F2',
      icon: PlusCircle,
      onSelect: () => {
        setOpen(false);
        setQuickAddProductOpen(true);
      },
    });
    list.push({
      id: 'act-new-repair',
      group: 'Quick Actions',
      title: 'New Cybercore Repair Job Intake',
      subtitle: 'Receive a phone/laptop for servicing',
      badge: 'F3',
      icon: Wrench,
      onSelect: () => {
        setOpen(false);
        setQuickRepairIntakeOpen(true);
      },
    });
    list.push({
      id: 'act-reload',
      group: 'Quick Actions',
      title: 'Focus Reload & Utility Bill Counter',
      subtitle: 'Jump to POS digital wallet counter',
      badge: 'F4',
      icon: Wallet,
      onSelect: () => {
        setOpen(false);
        triggerPosFocus('reload');
      },
    });

    if (q.length > 0) {
      for (const prod of products) {
        if (!prod.is_active) continue;
        if (
          prod.name.toLowerCase().includes(q) ||
          (prod.barcode && prod.barcode.toLowerCase().includes(q)) ||
          prod.category.toLowerCase().includes(q)
        ) {
          list.push({
            id: `prod-${prod.id}`,
            group: 'Products & Services',
            title: prod.name,
            subtitle: `${prod.business_unit} • ${formatLKR(prod.selling_price)} • Stock: ${
              prod.item_type === 'SERVICE' ? 'Service' : prod.stock_qty
            }`,
            badge: prod.barcode ?? undefined,
            icon: Boxes,
            onSelect: () => {
              setActiveRoute('inventory');
              setOpen(false);
            },
          });
        }
      }

      for (const ser of serials) {
        if (ser.serial_no.toLowerCase().includes(q)) {
          const prod = products.find((p) => p.id === ser.product_id);
          list.push({
            id: `ser-${ser.id}`,
            group: 'Serial / IMEI Numbers',
            title: ser.serial_no,
            subtitle: `${prod?.name ?? 'Device'} • Status: ${ser.status}`,
            badge: ser.status,
            icon: Smartphone,
            onSelect: () => {
              setActiveRoute('inventory');
              setOpen(false);
            },
          });
        }
      }

      for (const sale of sales) {
        if (
          sale.invoice_no.toLowerCase().includes(q) ||
          (sale.customer_name && sale.customer_name.toLowerCase().includes(q))
        ) {
          list.push({
            id: `sale-${sale.id}`,
            group: 'Invoices',
            title: sale.invoice_no,
            subtitle: `${sale.customer_name ?? 'Walk-in Customer'} • ${formatLKR(
              sale.total_amount
            )} (${sale.payment_method})`,
            icon: FileText,
            onSelect: () => {
              setOpen(false);
              onSelectInvoice(sale.id);
            },
          });
        }
      }

      for (const cust of customers) {
        if (
          cust.name.toLowerCase().includes(q) ||
          cust.phone.toLowerCase().includes(q)
        ) {
          list.push({
            id: `cust-${cust.id}`,
            group: 'Customers',
            title: cust.name,
            subtitle: `${cust.phone} • Credit Due: ${formatLKR(cust.credit_balance)}`,
            icon: User,
            onSelect: () => {
              setActiveRoute('credit-ledger');
              setOpen(false);
            },
          });
        }
      }

      for (const rep of repairs) {
        if (
          rep.job_no.toLowerCase().includes(q) ||
          rep.device_model.toLowerCase().includes(q) ||
          rep.customer_name.toLowerCase().includes(q) ||
          (rep.serial_imei && rep.serial_imei.toLowerCase().includes(q))
        ) {
          list.push({
            id: `rep-${rep.id}`,
            group: 'Repairs',
            title: `${rep.job_no} — ${rep.device_model}`,
            subtitle: `${rep.customer_name} (${rep.customer_phone}) • ${rep.status}`,
            badge: rep.status,
            icon: Wrench,
            onSelect: () => {
              setActiveRoute('repairs');
              setOpen(false);
            },
          });
        }
      }
    }

    return list
      .filter((entry) => {
        if (!q) return entry.group === 'Pages' || entry.group === 'Quick Actions';
        return (
          entry.title.toLowerCase().includes(q) ||
          entry.subtitle.toLowerCase().includes(q) ||
          (entry.badge && entry.badge.toLowerCase().includes(q)) ||
          entry.group.toLowerCase().includes(q)
        );
      })
      .slice(0, 14);
  }, [
    customers,
    onSelectInvoice,
    products,
    query,
    repairs,
    sales,
    serials,
    setActiveRoute,
    setOpen,
    setQuickAddProductOpen,
    setQuickRepairIntakeOpen,
    triggerPosFocus,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [entries.length]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (entries.length ? (prev + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        entries.length ? (prev - 1 + entries.length) % entries.length : 0
      );
    } else if (e.key === 'Enter' && entries[selectedIndex]) {
      e.preventDefault();
      entries[selectedIndex].onSelect();
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-xl p-0 overflow-hidden">
        <DialogTitle className="sr-only">Global Command Palette</DialogTitle>
        <div className="-m-6">
          <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
            <Search className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search pages, products, barcodes, IMEI, invoices, or customers..."
              className="h-7 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>

          <div className="max-h-96 overflow-y-auto p-2">
            {entries.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                No matching pages, products, invoices, or serial numbers.
              </div>
            ) : (
              entries.map((entry, idx) => {
                const Icon = entry.icon;
                const active = idx === selectedIndex;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={entry.onSelect}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                      active ? 'bg-[var(--accent-primary)]/15' : 'hover:bg-accent/60'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        active ? 'text-[var(--accent-primary)]' : 'text-muted-foreground'
                      )}
                      strokeWidth={1.75}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {entry.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {entry.group} • {entry.subtitle}
                      </p>
                    </div>
                    {entry.badge && (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {entry.badge}
                      </Badge>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
