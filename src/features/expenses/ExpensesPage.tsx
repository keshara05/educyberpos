import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calculator, Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { notifyToast } from '@/components/ui/toast-banner';
import {
  useCreditSettlementsQuery,
  useErpMutations,
  useExpensesQuery,
  useSalesQuery,
} from '@/hooks/useErpData';
import { formatDateSL, formatLKR, getColomboTodayISO, roundCurrency } from '@/lib/formatters';
import { useBusinessStore } from '@/store/useBusinessStore';
import { cn } from '@/lib/utils';

const EXPENSE_CATEGORIES = [
  'Electricity',
  'Rent',
  'Toner/Paper',
  'Tea/Meals',
  'Transport',
  'Other',
];

const expenseSchema = z.object({
  business_unit: z.enum(['EDUFLEX', 'CYBERCORE', 'SHARED']),
  category: z.string().min(1),
  description: z.string().optional(),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  expense_date: z.string().min(10),
});

type ExpenseFormValues = z.infer<typeof expenseSchema>;

export function ExpensesPage() {
  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const { data: expenses = [] } = useExpensesQuery();
  const { data: sales = [] } = useSalesQuery();
  const { data: settlements = [] } = useCreditSettlementsQuery();
  const { createExpenseMutation, deleteExpenseMutation } = useErpMutations();

  const todayISO = getColomboTodayISO();
  const [openingCashFloat, setOpeningCashFloat] = useState('0');
  const [countedCash, setCountedCash] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      business_unit: activeUnit === 'COMBINED' ? 'SHARED' : activeUnit,
      category: 'Toner/Paper',
      description: '',
      amount: 0,
      expense_date: todayISO,
    },
  });

  const filteredExpenses = useMemo(() => {
    if (activeUnit === 'COMBINED') return expenses;
    return expenses.filter(
      (e) => e.business_unit === activeUnit || e.business_unit === 'SHARED'
    );
  }, [activeUnit, expenses]);

  // EOD Cash Drawer Reconciliation Math (Today in Asia/Colombo)
  const eodSummary = useMemo(() => {
    const isToday = (iso: string) => {
      const dateStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Colombo',
      }).format(new Date(iso));
      return dateStr === todayISO;
    };

    const todayCashSales = sales
      .filter(
        (s) =>
          isToday(s.created_at) &&
          (s.payment_method === 'CASH' || s.payment_method === 'SPLIT')
      )
      .reduce((sum, s) => sum + s.paid_amount, 0);

    const todayCardSales = sales
      .filter((s) => isToday(s.created_at) && s.payment_method === 'CARD')
      .reduce((sum, s) => sum + s.paid_amount, 0);

    const todayTransferSales = sales
      .filter((s) => isToday(s.created_at) && s.payment_method === 'TRANSFER')
      .reduce((sum, s) => sum + s.paid_amount, 0);

    const todayCashSettlements = settlements
      .filter((st) => isToday(st.created_at) && st.payment_method === 'CASH')
      .reduce((sum, st) => sum + st.amount, 0);

    const todayExpenses = expenses
      .filter((ex) => ex.expense_date === todayISO)
      .reduce((sum, ex) => sum + ex.amount, 0);

    const opening = Number.parseFloat(openingCashFloat || '0') || 0;
    const expectedDrawerCash = roundCurrency(
      opening + todayCashSales + todayCashSettlements - todayExpenses
    );
    const counted = Number.parseFloat(countedCash || '0');
    const hasCounted = countedCash.trim().length > 0 && Number.isFinite(counted);
    const variance = hasCounted ? roundCurrency(counted - expectedDrawerCash) : 0;

    return {
      todayCashSales,
      todayCardSales,
      todayTransferSales,
      todayCashSettlements,
      todayExpenses,
      expectedDrawerCash,
      hasCounted,
      variance,
    };
  }, [countedCash, expenses, openingCashFloat, sales, settlements, todayISO]);

  const onSubmit = async (values: ExpenseFormValues) => {
    try {
      await createExpenseMutation.mutateAsync({
        business_unit: values.business_unit,
        category: values.category,
        description: values.description?.trim() || null,
        amount: values.amount,
        expense_date: values.expense_date,
      });
      notifyToast({
        kind: 'success',
        title: `Expense recorded (${formatLKR(values.amount)})`,
      });
      reset({
        business_unit: values.business_unit,
        category: values.category,
        description: '',
        amount: 0,
        expense_date: todayISO,
      });
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Could not save expense',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Expense Entry & History */}
      <div className="space-y-4 xl:col-span-7">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Record Daily Petty Cash / Operating Expense</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <Label className="mb-1 block">Business Unit</Label>
                  <Select
                    value={watch('business_unit')}
                    onValueChange={(v) =>
                      setValue('business_unit', v as 'EDUFLEX' | 'CYBERCORE' | 'SHARED')
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="EDUFLEX">Eduflex</SelectItem>
                      <SelectItem value="CYBERCORE">Cybercore</SelectItem>
                      <SelectItem value="SHARED">Shared Shop Overhead</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="mb-1 block">Category</Label>
                  <Select
                    value={watch('category')}
                    onValueChange={(v) => setValue('category', v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="mb-1 block">Date</Label>
                  <Input type="date" {...register('expense_date')} className="font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <Label className="mb-1 block">Description</Label>
                  <Input
                    {...register('description')}
                    placeholder="e.g., Double A A4 Ream / Staff Tea / Courier"
                  />
                </div>
                <div>
                  <Label className="mb-1 block">Amount (LKR)</Label>
                  <Input type="number" step="0.01" {...register('amount')} className="font-mono" />
                  {errors.amount && (
                    <p className="mt-1 text-[11px] text-red-400">{errors.amount.message}</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={createExpenseMutation.isPending}>
                  <Plus className="h-4 w-4" />
                  Add Expense
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Expense Ledger</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {filteredExpenses.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  No expenses recorded yet.
                </p>
              ) : (
                filteredExpenses.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between px-5 py-3 text-xs hover:bg-elevated/40"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            ex.business_unit === 'EDUFLEX'
                              ? 'success'
                              : ex.business_unit === 'CYBERCORE'
                              ? 'cyber'
                              : 'secondary'
                          }
                        >
                          {ex.business_unit}
                        </Badge>
                        <span className="font-semibold text-foreground">{ex.category}</span>
                        <span className="text-muted-foreground">
                          {formatDateSL(ex.expense_date)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {ex.description || 'No description'}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-red-400 tabular-nums">
                        -{formatLKR(ex.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteExpenseMutation.mutate(ex.id)}
                        className="rounded p-1 text-muted-foreground hover:bg-red-500/15 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right: EOD Cash Drawer Reconciliation */}
      <div className="xl:col-span-5">
        <Card className="sticky top-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calculator className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>End-of-Day Cash Drawer Reconciliation</span>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Asia/Colombo Date: {todayISO}
            </p>
          </CardHeader>

          <CardContent className="space-y-3.5 text-xs">
            <div>
              <Label className="mb-1 block">Opening Drawer Float (LKR)</Label>
              <Input
                type="number"
                value={openingCashFloat}
                onChange={(e) => setOpeningCashFloat(e.target.value)}
                className="font-mono font-semibold"
              />
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-elevated/50 p-3.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">(+) Today Cash / Split Paid Sales</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {formatLKR(eodSummary.todayCashSales)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">(+) Today Cash Credit Settlements</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {formatLKR(eodSummary.todayCashSettlements)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">(-) Today Operating Expenses</span>
                <span className="font-mono font-semibold text-red-400 tabular-nums">
                  -{formatLKR(eodSummary.todayExpenses)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-sm font-bold">
                <span>Expected Cash in Drawer</span>
                <span className="font-mono tabular-nums">
                  {formatLKR(eodSummary.expectedDrawerCash)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-elevated/30 p-2.5 text-[11px]">
              <div>
                <span className="text-muted-foreground block">Card Settlements Today</span>
                <strong className="font-mono">{formatLKR(eodSummary.todayCardSales)}</strong>
              </div>
              <div className="text-right">
                <span className="text-muted-foreground block">Bank Transfers Today</span>
                <strong className="font-mono">{formatLKR(eodSummary.todayTransferSales)}</strong>
              </div>
            </div>

            <div>
              <Label className="mb-1 block">Physical Cash Counted in Till (LKR)</Label>
              <Input
                type="number"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                placeholder="Enter actual drawer cash count"
                className="font-mono text-base font-bold"
              />
            </div>

            {eodSummary.hasCounted && (
              <div
                className={cn(
                  'flex items-center justify-between rounded-xl border p-3 font-semibold',
                  Math.abs(eodSummary.variance) < 0.01
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                    : eodSummary.variance > 0
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                    : 'border-red-500/40 bg-red-500/10 text-red-400'
                )}
              >
                <span>Drawer Variance (Over / Short)</span>
                <span className="font-mono text-sm tabular-nums">
                  {eodSummary.variance >= 0 ? '+' : ''}
                  {formatLKR(eodSummary.variance)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
