import { useState } from 'react';
import { motion } from 'framer-motion';
import { Layers, Plus, Printer } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatLKR } from '@/lib/formatters';
import { useBusinessStore } from '@/store/useBusinessStore';
import type { Product } from '@/types/erp';

const QUICK_QTY_PRESETS = [1, 5, 10, 25, 50];

export function QuickServicePanel({
  services,
  onAddService,
}: {
  services: Product[];
  onAddService: (service: Product, qty: number) => void;
}) {
  const [selectedQty, setSelectedQty] = useState<number>(1);
  const setQuickAddProductOpen = useBusinessStore((s) => s.setQuickAddProductOpen);

  return (
    <div className="flex flex-col rounded-xl border border-border bg-card p-3.5">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Printer className="h-4 w-4 text-emerald-400" strokeWidth={1.75} />
          <h3 className="text-xs font-semibold text-foreground">
            Quick Services (Copy / Print / Laminating)
          </h3>
        </div>
        <Badge variant="success">Eduflex</Badge>
      </div>

      {/* Quick Multiplier Strip */}
      <div className="mt-2.5 flex items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground mr-1">Pages / Qty:</span>
        {QUICK_QTY_PRESETS.map((q) => (
          <Button
            key={q}
            type="button"
            size="sm"
            variant={selectedQty === q ? 'default' : 'outline'}
            onClick={() => setSelectedQty(q)}
            className="h-7 px-2.5 font-mono text-xs"
          >
            {q}x
          </Button>
        ))}
        <input
          type="number"
          min={1}
          value={selectedQty}
          onChange={(e) => setSelectedQty(Math.max(1, Number.parseInt(e.target.value || '1', 10)))}
          className="ml-auto h-7 w-16 rounded-md border border-input bg-elevated px-2 text-right font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
          aria-label="Custom service quantity"
        />
      </div>

      {/* One-Tap Service Tiles */}
      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {services.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-4 px-3 text-center">
            <p className="text-xs text-muted-foreground">
              No service items configured (Photocopy, Printouts, Laminating).
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-2 h-7 text-[11px]"
              onClick={() => setQuickAddProductOpen(true)}
            >
              <Plus className="h-3 w-3" />
              Add Service (F2)
            </Button>
          </div>
        ) : (
          services.map((srv) => {
            const marginPerUnit = srv.selling_price - srv.buying_price;
            return (
              <motion.button
                key={srv.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onAddService(srv, selectedQty)}
                className="flex flex-col justify-between rounded-lg border border-border bg-elevated/60 p-2.5 text-left transition-colors hover:border-emerald-500/50 hover:bg-emerald-500/5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold leading-snug text-foreground line-clamp-2">
                    {srv.name}
                  </span>
                  <Layers className="h-3.5 w-3.5 shrink-0 text-emerald-400" strokeWidth={1.75} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                    {formatLKR(srv.selling_price)}
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    Est. +{formatLKR(marginPerUnit)}/u
                  </span>
                </div>
              </motion.button>
            );
          })
        )}
      </div>
    </div>
  );
}
