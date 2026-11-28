import { useEffect, useState } from 'react';
import { Check, Smartphone } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatLKR } from '@/lib/formatters';
import type { Product, ProductSerial } from '@/types/erp';
import { cn } from '@/lib/utils';

export function SerialPickerDialog({
  open,
  onOpenChange,
  product,
  availableSerials,
  initialSelectedIds = [],
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  availableSerials: ProductSerial[];
  initialSelectedIds?: string[];
  onConfirm: (selected: ProductSerial[]) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedIds);

  useEffect(() => {
    if (open) {
      setSelectedIds(initialSelectedIds);
    }
  }, [open, initialSelectedIds]);

  if (!product) return null;

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    const selected = availableSerials.filter((s) => selectedIds.includes(s.id));
    if (selected.length === 0) return;
    onConfirm(selected);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-cyan-400" strokeWidth={1.75} />
            <span>Select Serial / IMEI</span>
          </DialogTitle>
          <DialogDescription>
            {product.name} • {formatLKR(product.selling_price)} each
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-2 max-h-64 overflow-y-auto pr-1">
          {availableSerials.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No <span className="font-mono">IN_STOCK</span> serials available for this item.
              Receive stock via Inventory GRN first.
            </div>
          ) : (
            availableSerials.map((serial) => {
              const checked = selectedIds.includes(serial.id);
              return (
                <button
                  key={serial.id}
                  type="button"
                  onClick={() => toggleId(serial.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-colors',
                    checked
                      ? 'border-cyan-500/60 bg-cyan-500/10'
                      : 'border-border bg-elevated/50 hover:bg-accent/60'
                  )}
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-foreground">
                      {serial.serial_no}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Status: {serial.status}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'flex h-5 w-5 items-center justify-center rounded border',
                      checked
                        ? 'border-cyan-500 bg-cyan-500 text-slate-950'
                        : 'border-border bg-card'
                    )}
                  >
                    {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <DialogFooter className="items-center justify-between sm:justify-between">
          <Badge variant="cyber" className="font-mono">
            {selectedIds.length} selected
          </Badge>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={selectedIds.length === 0}
              onClick={handleConfirm}
            >
              Add to Invoice ({selectedIds.length})
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
