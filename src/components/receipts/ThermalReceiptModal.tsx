import { Printer } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { formatDateTimeSL, formatLKR } from '@/lib/formatters';
import { calculateRepairFinancials } from '@/lib/profit-calc';
import { useBusinessStore } from '@/store/useBusinessStore';
import type { RepairJob, SaleWithItems } from '@/types/erp';
import { cn } from '@/lib/utils';

export type PrintableReceiptTarget =
  | { kind: 'SALE'; sale: SaleWithItems }
  | { kind: 'REPAIR'; repair: RepairJob }
  | null;

export function ThermalReceiptModal({
  target,
  onClose,
}: {
  target: PrintableReceiptTarget;
  onClose: () => void;
}) {
  const paperWidth = useBusinessStore((s) => s.paperWidth);
  const setPaperWidth = useBusinessStore((s) => s.setPaperWidth);

  if (!target) return null;

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader className="no-print">
          <DialogTitle>Thermal Receipt Preview</DialogTitle>
          <DialogDescription>
            Select 80mm or 58mm roll format for Sri Lankan thermal printers.
          </DialogDescription>
        </DialogHeader>

        <div className="no-print mt-3 flex items-center justify-between rounded-lg border border-border bg-elevated/50 px-3 py-2">
          <span className="text-xs font-medium text-muted-foreground">Roll Width:</span>
          <div className="flex gap-1.5">
            {(['80mm', '58mm'] as const).map((w) => (
              <Button
                key={w}
                type="button"
                size="sm"
                variant={paperWidth === w ? 'default' : 'outline'}
                onClick={() => setPaperWidth(w)}
                className="h-7 px-3 font-mono text-xs"
              >
                {w}
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex justify-center overflow-y-auto max-h-[60vh] rounded-lg bg-slate-950/60 p-4">
          <div
            className={cn(
              'thermal-print-area bg-white p-3 font-mono text-[11px] leading-tight text-black shadow-lg',
              paperWidth === '80mm' ? 'w-[302px]' : 'w-[220px] text-[10px]'
            )}
          >
            {/* Shop Header */}
            <div className="border-b border-dashed border-black pb-2 text-center">
              <p className="text-xs font-bold uppercase tracking-wide">
                EDUFLEX & CYBERCORE
              </p>
              <p className="text-[10px]">Bookshop • Mobile • Computer Lab</p>
              <p className="text-[10px]">Main Street, Sri Lanka • Tel: 011-2345678</p>
            </div>

            {target.kind === 'SALE' ? (
              <SaleReceiptBody sale={target.sale} />
            ) : (
              <RepairReceiptBody repair={target.repair} />
            )}

            <div className="mt-3 border-t border-dashed border-black pt-2 text-center text-[10px]">
              <p className="font-semibold">Thank you! Come Again!</p>
              <p>ස්තුතියි! • නැවත එන්න!</p>
            </div>
          </div>
        </div>

        <DialogFooter className="no-print">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print {paperWidth} Receipt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SaleReceiptBody({ sale }: { sale: SaleWithItems }) {
  const creditDue = Math.max(0, sale.total_amount - sale.paid_amount);

  return (
    <div className="mt-2 space-y-2">
      <div className="space-y-0.5 border-b border-dashed border-black pb-2 text-[10px]">
        <div className="flex justify-between">
          <span>Invoice:</span>
          <span className="font-bold">{sale.invoice_no}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span>{formatDateTimeSL(sale.created_at)}</span>
        </div>
        <div className="flex justify-between">
          <span>Customer:</span>
          <span>{sale.customer_name ?? 'Walk-in'}</span>
        </div>
        <div className="flex justify-between">
          <span>Payment:</span>
          <span className="font-semibold">{sale.payment_method}</span>
        </div>
      </div>

      <div className="space-y-1.5 border-b border-dashed border-black pb-2">
        {sale.items.map((item) => {
          const lineGross = item.unit_price * item.qty + item.service_fee;
          return (
            <div key={item.id}>
              <div className="flex justify-between font-semibold">
                <span className="pr-2">
                  [{item.business_unit === 'EDUFLEX' ? 'EDU' : 'CYB'}] {item.description}
                </span>
                <span className="shrink-0 tabular-nums">{formatLKR(lineGross)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-neutral-700">
                <span>
                  {item.qty} x {formatLKR(item.unit_price)}
                  {item.service_fee > 0 ? ` + Fee ${formatLKR(item.service_fee)}` : ''}
                </span>
                {item.reference_no && <span>Ref: {item.reference_no}</span>}
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-0.5 text-[10px]">
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span>{formatLKR(sale.subtotal)}</span>
        </div>
        {sale.discount > 0 && (
          <div className="flex justify-between">
            <span>Discount:</span>
            <span>-{formatLKR(sale.discount)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-black pt-1 text-xs font-bold">
          <span>TOTAL:</span>
          <span>{formatLKR(sale.total_amount)}</span>
        </div>
        <div className="flex justify-between">
          <span>Paid Amount:</span>
          <span>{formatLKR(sale.paid_amount)}</span>
        </div>
        {creditDue > 0 && (
          <div className="flex justify-between font-bold">
            <span>Credit Balance Added:</span>
            <span>{formatLKR(creditDue)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function RepairReceiptBody({ repair }: { repair: RepairJob }) {
  const { balanceDue } = calculateRepairFinancials({
    partsCost: repair.parts_cost,
    serviceCharge: repair.service_charge,
    totalBill: repair.total_bill,
    advancePaid: repair.advance_paid,
  });

  return (
    <div className="mt-2 space-y-2 text-[10px]">
      <div className="border-b border-dashed border-black pb-2 space-y-0.5">
        <p className="text-center text-xs font-bold">REPAIR JOB SHEET</p>
        <div className="flex justify-between">
          <span>Job No:</span>
          <span className="font-bold">{repair.job_no}</span>
        </div>
        <div className="flex justify-between">
          <span>Status:</span>
          <span className="font-bold">{repair.status}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span>{formatDateTimeSL(repair.created_at)}</span>
        </div>
      </div>

      <div className="border-b border-dashed border-black pb-2 space-y-0.5">
        <p>
          <strong>Customer:</strong> {repair.customer_name} ({repair.customer_phone})
        </p>
        <p>
          <strong>Device:</strong> {repair.device_model}
        </p>
        {repair.serial_imei && (
          <p>
            <strong>IMEI/SN:</strong> {repair.serial_imei}
          </p>
        )}
        {repair.accessories_received && (
          <p>
            <strong>Accessories:</strong> {repair.accessories_received}
          </p>
        )}
        <p>
          <strong>Issue:</strong> {repair.issue}
        </p>
      </div>

      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>Total Estimated / Final Bill:</span>
          <span className="font-bold">{formatLKR(repair.total_bill)}</span>
        </div>
        <div className="flex justify-between">
          <span>Advance Paid:</span>
          <span>{formatLKR(repair.advance_paid)}</span>
        </div>
        <div className="flex justify-between border-t border-black pt-1 text-xs font-bold">
          <span>BALANCE DUE:</span>
          <span>{formatLKR(balanceDue)}</span>
        </div>
      </div>

      <p className="pt-1 text-[9px] leading-snug text-neutral-700">
        Note: Please present this job sheet upon collection. Devices uncollected after 30 days
        are not covered against storage liability.
      </p>
    </div>
  );
}
