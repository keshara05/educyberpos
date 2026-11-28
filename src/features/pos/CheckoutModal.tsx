import { useEffect, useState } from 'react';
import { Banknote, CreditCard, Landmark, Split, UserCheck, Users } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { formatLKR, roundCurrency } from '@/lib/formatters';
import type { Customer, PaymentMethod } from '@/types/erp';
import { cn } from '@/lib/utils';

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  icon: typeof Banknote;
}> = [
  { id: 'CASH', label: 'Cash', icon: Banknote },
  { id: 'CARD', label: 'Card', icon: CreditCard },
  { id: 'TRANSFER', label: 'Bank Transfer', icon: Landmark },
  { id: 'CREDIT', label: 'Credit (ණය)', icon: Users },
  { id: 'SPLIT', label: 'Split Pay', icon: Split },
];

const QUICK_CASH = [500, 1000, 2000, 5000];

export function CheckoutModal({
  open,
  onOpenChange,
  totalAmount,
  totalProfit,
  paymentMethod,
  onPaymentMethodChange,
  selectedCustomer,
  paidAmountInput,
  onPaidAmountChange,
  isSubmitting,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  totalAmount: number;
  totalProfit: number;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  selectedCustomer: Customer | null;
  paidAmountInput: number | null;
  onPaidAmountChange: (val: number | null) => void;
  isSubmitting: boolean;
  onConfirm: (paidAmount: number) => void;
}) {
  const [cashTendered, setCashTendered] = useState<string>('');

  useEffect(() => {
    if (open) {
      setCashTendered(totalAmount > 0 ? String(totalAmount) : '');
    }
  }, [open, totalAmount]);

  const effectivePaidAmount = (() => {
    if (paymentMethod === 'CREDIT') return 0;
    if (paymentMethod === 'SPLIT') {
      return roundCurrency(
        Math.min(totalAmount, Math.max(0, paidAmountInput ?? 0))
      );
    }
    return totalAmount;
  })();

  const creditAdded = roundCurrency(Math.max(0, totalAmount - effectivePaidAmount));
  const needsCustomer = creditAdded > 0 && !selectedCustomer;
  const parsedCashTender = Number.parseFloat(cashTendered) || 0;
  const changeDue =
    paymentMethod === 'CASH' ? roundCurrency(Math.max(0, parsedCashTender - totalAmount)) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Instant Checkout</DialogTitle>
          <DialogDescription>
            Confirm payment mode, split credit balance, and print 80mm/58mm thermal receipt.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {/* Summary Banner */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-elevated/60 p-3.5">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Grand Total Payable
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-foreground tabular-nums">
                {formatLKR(totalAmount)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Net Profit
              </p>
              <p
                className={cn(
                  'mt-1 font-mono text-lg font-bold tabular-nums',
                  totalProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                )}
              >
                {formatLKR(totalProfit)}
              </p>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div>
            <Label className="mb-2 block">Payment Method</Label>
            <div className="grid grid-cols-5 gap-1.5">
              {PAYMENT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onPaymentMethodChange(opt.id)}
                    className={cn(
                      'flex flex-col items-center justify-center gap-1 rounded-lg border py-2.5 px-1 text-[11px] font-medium transition-colors',
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-foreground'
                        : 'border-border bg-elevated/40 text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cash Tender Helper */}
          {paymentMethod === 'CASH' && (
            <div className="space-y-2 rounded-lg border border-border bg-elevated/40 p-3">
              <div className="flex items-center justify-between">
                <Label>Cash Tendered (LKR)</Label>
                <span className="text-xs text-muted-foreground">
                  Balance / Change:{' '}
                  <strong className="font-mono text-emerald-400 tabular-nums">
                    {formatLKR(changeDue)}
                  </strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCashTendered(String(totalAmount))}
                  className="h-7 font-mono text-xs"
                >
                  Exact
                </Button>
                {QUICK_CASH.map((val) => (
                  <Button
                    key={val}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setCashTendered(String(val))}
                    className="h-7 font-mono text-xs"
                  >
                    {val}
                  </Button>
                ))}
              </div>
              <Input
                type="number"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                className="font-mono text-base font-semibold"
              />
            </div>
          )}

          {/* Split / Credit Breakdown */}
          {(paymentMethod === 'SPLIT' || paymentMethod === 'CREDIT') && (
            <div className="space-y-2.5 rounded-lg border border-border bg-elevated/40 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <UserCheck className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
                  Customer Account (ණය පොත)
                </span>
                {selectedCustomer ? (
                  <Badge variant="success">
                    {selectedCustomer.name} • Due: {formatLKR(selectedCustomer.credit_balance)}
                  </Badge>
                ) : (
                  <Badge variant="destructive">Customer required for credit</Badge>
                )}
              </div>

              {paymentMethod === 'SPLIT' && (
                <div>
                  <Label className="mb-1 block">Paid Now (Cash / Card / Transfer)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={totalAmount}
                    step="0.01"
                    value={paidAmountInput ?? ''}
                    onChange={(e) =>
                      onPaidAmountChange(
                        e.target.value === '' ? 0 : Number.parseFloat(e.target.value)
                      )
                    }
                    placeholder="Enter partial payment received"
                    className="font-mono"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-muted-foreground">Added to Customer Credit Balance:</span>
                <span className="font-mono font-bold text-amber-400 tabular-nums">
                  {formatLKR(creditAdded)}
                </span>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel (Esc)
          </Button>
          <Button
            disabled={isSubmitting || needsCustomer}
            onClick={() => onConfirm(effectivePaidAmount)}
          >
            {isSubmitting ? 'Processing...' : 'Complete Sale & Print Receipt'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
