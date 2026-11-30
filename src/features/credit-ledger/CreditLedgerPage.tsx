import { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Search, UserPlus, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  useCustomersQuery,
  useErpMutations,
  useSalesQuery,
} from '@/hooks/useErpData';
import { formatDateTimeSL, formatLKR } from '@/lib/formatters';
import type { Customer } from '@/types/erp';

export function CreditLedgerPage() {
  const { data: customers = [] } = useCustomersQuery();
  const { data: settlements = [] } = useCreditSettlementsQuery();
  const { data: sales = [] } = useSalesQuery();
  const { settleCreditMutation, createCustomerMutation } = useErpMutations();

  const [search, setSearch] = useState('');
  const [settleTarget, setSettleTarget] = useState<Customer | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleMethod, setSettleMethod] = useState<'CASH' | 'CARD' | 'TRANSFER'>('CASH');
  const [settleNotes, setSettleNotes] = useState('');

  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q)
      )
      .sort((a, b) => b.credit_balance - a.credit_balance);
  }, [customers, search]);

  const totalReceivable = useMemo(
    () => customers.reduce((sum, c) => sum + c.credit_balance, 0),
    [customers]
  );

  const customersWithDebt = useMemo(
    () => customers.filter((c) => c.credit_balance > 0).length,
    [customers]
  );

  const openSettleModal = (c: Customer) => {
    setSettleTarget(c);
    setSettleAmount(String(c.credit_balance));
    setSettleMethod('CASH');
    setSettleNotes('');
  };

  const handleSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const amt = Number.parseFloat(settleAmount || '0');
    if (amt <= 0) {
      notifyToast({ kind: 'error', title: 'Enter amount greater than zero' });
      return;
    }
    try {
      await settleCreditMutation.mutateAsync({
        customerId: settleTarget.id,
        amount: amt,
        paymentMethod: settleMethod,
        notes: settleNotes.trim() || undefined,
      });
      notifyToast({
        kind: 'success',
        title: `Settled ${formatLKR(amt)} for ${settleTarget.name}`,
      });
      setSettleTarget(null);
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Settlement failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createCustomerMutation.mutateAsync({
        name: newName.trim(),
        phone: newPhone.trim(),
      });
      notifyToast({ kind: 'success', title: `Customer ${newName} created` });
      setNewName('');
      setNewPhone('');
      setNewCustomerOpen(false);
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Could not create customer',
        description: err instanceof Error ? err.message : 'Check phone number',
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Outstanding Credit (ණය පොත)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
              {formatLKR(totalReceivable)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {customersWithDebt} customer(s) with unpaid balance
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Registered Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold tabular-nums">{customers.length}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Includes saved CEB/Water/SLT utility accounts
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Recorded Settlements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {formatLKR(settlements.reduce((sum, s) => sum + s.amount, 0))}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {settlements.length} payment(s) collected
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Customer Ledger Table */}
        <Card className="xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer name or phone..."
                className="pl-9"
              />
            </div>
            <Button onClick={() => setNewCustomerOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Add Customer
            </Button>
          </div>

          <div className="divide-y divide-border">
            {filtered.map((c) => {
              const custSales = sales.filter((s) => s.customer_id === c.id);
              return (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-elevated/40"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{c.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">{c.phone}</span>
                      {c.credit_balance === 0 && (
                        <Badge variant="success">Settled</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {custSales.length} invoice(s) • {c.saved_utility_accounts.length} saved
                      utility bill account(s)
                    </p>
                    {c.saved_utility_accounts.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {c.saved_utility_accounts.map((acc) => (
                          <Badge
                            key={`${acc.provider}-${acc.account_no}`}
                            variant="outline"
                            className="font-mono text-[10px]"
                          >
                            {acc.provider}: {acc.account_no} ({acc.nickname})
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        Credit Due
                      </p>
                      <p
                        className={`font-mono text-base font-bold tabular-nums ${
                          c.credit_balance > 0 ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {formatLKR(c.credit_balance)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={c.credit_balance <= 0}
                      onClick={() => openSettleModal(c)}
                    >
                      <Banknote className="h-3.5 w-3.5" />
                      Settle
                    </Button>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-12 text-center text-xs text-muted-foreground">
                <Users className="mx-auto mb-2 h-6 w-6 opacity-40" />
                No matching customer accounts.
              </div>
            )}
          </div>
        </Card>

        {/* Settlement History */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Credit Settlement History
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {settlements.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  No credit settlements recorded yet.
                </p>
              ) : (
                settlements.map((s) => {
                  const cust = customers.find((c) => c.id === s.customer_id);
                  return (
                    <div key={s.id} className="flex items-center justify-between px-5 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-foreground">
                          {cust?.name ?? 'Customer'}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {s.payment_method} • {s.notes || 'Credit payment'}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatDateTimeSL(s.created_at)}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-emerald-400 tabular-nums">
                        +{formatLKR(s.amount)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Settle Modal */}
      <Dialog
        open={Boolean(settleTarget)}
        onOpenChange={(open) => !open && setSettleTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Settle Customer Credit</DialogTitle>
            <DialogDescription>
              {settleTarget?.name} • Current Due:{' '}
              {settleTarget ? formatLKR(settleTarget.credit_balance) : '—'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSettle} className="mt-4 space-y-3">
            <div>
              <Label className="mb-1 block">Settlement Amount (LKR)</Label>
              <Input
                type="number"
                min={1}
                max={settleTarget?.credit_balance}
                step="0.01"
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                className="font-mono"
              />
            </div>
            <div>
              <Label className="mb-1 block">Payment Method</Label>
              <Select
                value={settleMethod}
                onValueChange={(v) => setSettleMethod(v as 'CASH' | 'CARD' | 'TRANSFER')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="CARD">Card</SelectItem>
                  <SelectItem value="TRANSFER">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1 block">Notes</Label>
              <Input
                value={settleNotes}
                onChange={(e) => setSettleNotes(e.target.value)}
                placeholder="Partial or full settlement note"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSettleTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={settleCreditMutation.isPending}>
                Confirm Payment
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Customer Modal */}
      <Dialog open={newCustomerOpen} onOpenChange={setNewCustomerOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Customer Account</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCustomer} className="mt-3 space-y-3">
            <div>
              <Label className="mb-1 block">Full Name</Label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </div>
            <div>
              <Label className="mb-1 block">Phone Number</Label>
              <Input
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="0771234567"
                className="font-mono"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewCustomerOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Customer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
