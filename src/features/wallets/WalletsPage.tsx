import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Plus,
  ReceiptText,
  Smartphone,
  Trash2,
  Wallet as WalletIcon,
} from 'lucide-react';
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
  useErpMutations,
  useSalesQuery,
  useWalletTopupsQuery,
  useWalletsQuery,
} from '@/hooks/useErpData';
import { formatDateTimeSL, formatLKR, getColomboTodayISO } from '@/lib/formatters';
import type { Wallet, WalletType } from '@/types/erp';

const PROVIDER_PRESETS: Array<{ name: string; type: WalletType; commission: string }> = [
  { name: 'Dialog', type: 'RELOAD', commission: '5.0' },
  { name: 'Mobitel', type: 'RELOAD', commission: '4.5' },
  { name: 'Hutch', type: 'RELOAD', commission: '5.5' },
  { name: 'Airtel', type: 'RELOAD', commission: '5.0' },
  { name: 'Utility Float', type: 'BILL_PAY', commission: '0' },
];

export function WalletsPage() {
  const { data: wallets = [] } = useWalletsQuery();
  const { data: topups = [] } = useWalletTopupsQuery();
  const { data: sales = [] } = useSalesQuery();
  const { topupWalletMutation, createWalletMutation, deleteWalletMutation } =
    useErpMutations();

  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  const [topupAmount, setTopupAmount] = useState('5000');
  const [topupNotes, setTopupNotes] = useState('');
  const [commissionRate, setCommissionRate] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newProvider, setNewProvider] = useState('');
  const [newWalletType, setNewWalletType] = useState<WalletType>('RELOAD');
  const [newBalance, setNewBalance] = useState('0');
  const [newCommission, setNewCommission] = useState('5.0');

  const todayISO = getColomboTodayISO();

  const walletStats = useMemo(() => {
    const map = new Map<string, { volume: number; profit: number; count: number }>();
    for (const sale of sales) {
      for (const item of sale.items) {
        if (!item.wallet_id) continue;
        const curr = map.get(item.wallet_id) ?? { volume: 0, profit: 0, count: 0 };
        curr.volume += item.unit_price * item.qty;
        curr.profit += item.line_profit;
        curr.count += 1;
        map.set(item.wallet_id, curr);
      }
    }
    return map;
  }, [sales]);

  const totalFloatHeld = useMemo(
    () => wallets.reduce((sum, w) => sum + w.current_balance, 0),
    [wallets]
  );

  const digitalTransactions = useMemo(() => {
    const list: Array<{
      id: string;
      invoiceNo: string;
      createdAt: string;
      lineType: string;
      description: string;
      ref: string | null;
      faceAmount: number;
      serviceFee: number;
      profit: number;
    }> = [];
    for (const sale of sales) {
      for (const item of sale.items) {
        if (item.line_type === 'RELOAD' || item.line_type === 'BILL_PAY') {
          list.push({
            id: item.id,
            invoiceNo: sale.invoice_no,
            createdAt: sale.created_at,
            lineType: item.line_type,
            description: item.description,
            ref: item.reference_no,
            faceAmount: item.unit_price * item.qty,
            serviceFee: item.service_fee,
            profit: item.line_profit,
          });
        }
      }
    }
    return list.slice(0, 12);
  }, [sales]);

  const openTopupModal = (wallet: Wallet) => {
    setSelectedWallet(wallet);
    setTopupAmount('5000');
    setTopupNotes('');
    setCommissionRate(String(wallet.commission_percent));
  };

  const openCreateModal = () => {
    setNewProvider('');
    setNewWalletType('RELOAD');
    setNewBalance('0');
    setNewCommission('5.0');
    setCreateOpen(true);
  };

  const handleConfirmTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWallet) return;
    const amt = Number.parseFloat(topupAmount || '0');
    const comm = Number.parseFloat(commissionRate || '0');
    if (amt < 0) return;

    try {
      await topupWalletMutation.mutateAsync({
        walletId: selectedWallet.id,
        amount: amt,
        notes: topupNotes.trim() || undefined,
        newCommissionPercent: Number.isFinite(comm) ? comm : selectedWallet.commission_percent,
      });
      notifyToast({
        kind: 'success',
        title: `${selectedWallet.provider_name} float updated`,
        description: amt > 0 ? `Added ${formatLKR(amt)}` : 'Commission updated',
      });
      setSelectedWallet(null);
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Wallet update failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const handleCreateWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    const balanceVal = Number.parseFloat(newBalance || '0');
    const commVal = Number.parseFloat(newCommission || '0');
    if (!newProvider.trim()) {
      notifyToast({ kind: 'error', title: 'Enter provider name' });
      return;
    }

    try {
      const created = await createWalletMutation.mutateAsync({
        provider_name: newProvider.trim(),
        wallet_type: newWalletType,
        current_balance: Number.isFinite(balanceVal) ? balanceVal : 0,
        commission_percent: Number.isFinite(commVal) ? commVal : 0,
      });
      notifyToast({
        kind: 'success',
        title: `${created.provider_name} wallet added`,
        description: `Opening balance: ${formatLKR(created.current_balance)}`,
      });
      setCreateOpen(false);
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Could not add wallet',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const handleDeleteWallet = async (wallet: Wallet) => {
    try {
      await deleteWalletMutation.mutateAsync(wallet.id);
      notifyToast({
        kind: 'info',
        title: `${wallet.provider_name} wallet removed`,
      });
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Could not delete wallet',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">
            Reload & Utility Bill Float Wallets
          </h2>
          <p className="text-xs text-muted-foreground">
            Pass-through float is strictly isolated from earned commission & service-fee profit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl border border-border bg-card px-4 py-2 text-right">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Total Float Across Wallets ({todayISO})
            </p>
            <p className="font-mono text-lg font-bold text-foreground tabular-nums">
              {formatLKR(totalFloatHeld)}
            </p>
          </div>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            Add Wallet
          </Button>
        </div>
      </div>

      {/* Wallet Cards */}
      {wallets.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <WalletIcon className="mb-3 h-8 w-8 text-muted-foreground/50" strokeWidth={1.5} />
            <h3 className="text-sm font-semibold text-foreground">
              No reload or utility float wallets added yet
            </h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Add your mobile reload providers (Dialog, Mobitel, Hutch, Airtel) and a Utility
              Float wallet for CEB/Water/SLT bill payments to start using the POS Reload Counter.
            </p>
            <Button className="mt-4" onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Add First Wallet
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {wallets.map((w) => {
            const stats = walletStats.get(w.id) ?? { volume: 0, profit: 0, count: 0 };
            const isLow = w.current_balance < 3000;
            return (
              <Card key={w.id} className={isLow ? 'border-amber-500/40' : undefined}>
                <CardHeader className="flex flex-row items-start justify-between pb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      {w.wallet_type === 'RELOAD' ? (
                        <Smartphone className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <ReceiptText className="h-4 w-4 text-indigo-400" />
                      )}
                      <CardTitle className="text-base">{w.provider_name}</CardTitle>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {w.wallet_type === 'RELOAD'
                        ? `Reload Commission: ${w.commission_percent.toFixed(2)}%`
                        : 'Pass-through Utility Float (Fee = 100% Profit)'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={isLow ? 'warning' : 'success'}>
                      {isLow ? 'Low Float' : 'Healthy'}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => handleDeleteWallet(w)}
                      title="Remove wallet"
                      className="rounded p-1 text-muted-foreground hover:bg-red-500/15 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Current Float Balance</p>
                    <p className="font-mono text-2xl font-bold text-foreground tabular-nums">
                      {formatLKR(w.current_balance)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-elevated/50 p-2.5 text-[11px]">
                    <div>
                      <span className="text-muted-foreground block">Processed Volume</span>
                      <strong className="font-mono text-foreground tabular-nums">
                        {formatLKR(stats.volume)}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-muted-foreground block">Net Profit Earned</span>
                      <strong className="font-mono text-emerald-400 tabular-nums">
                        +{formatLKR(stats.profit)}
                      </strong>
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={() => openTopupModal(w)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Top-Up Float / Edit Commission
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Audit Tables */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <WalletIcon className="h-4 w-4 text-[var(--accent-primary)]" />
              Float Top-Up Audit Log
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {topups.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No float deposits recorded yet.
                </p>
              ) : (
                topups.map((t) => {
                  const wallet = wallets.find((w) => w.id === t.wallet_id);
                  return (
                    <div key={t.id} className="flex items-center justify-between px-5 py-3 text-xs">
                      <div>
                        <p className="font-semibold text-foreground">
                          {wallet?.provider_name ?? 'Wallet'} Top-Up
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {t.notes || 'Float deposit'} • {formatDateTimeSL(t.created_at)}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-emerald-400 tabular-nums">
                        +{formatLKR(t.amount)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ArrowUpRight className="h-4 w-4 text-amber-400" />
              Recent Reload & Utility Bill Transactions
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {digitalTransactions.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No reload or utility bill transactions yet.
                </p>
              ) : (
                digitalTransactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={tx.lineType === 'RELOAD' ? 'success' : 'secondary'}>
                          {tx.lineType}
                        </Badge>
                        <span className="font-semibold text-foreground">{tx.description}</span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {tx.invoiceNo} • Ref: {tx.ref || '—'} • {formatDateTimeSL(tx.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold text-foreground tabular-nums">
                        {formatLKR(tx.faceAmount + tx.serviceFee)}
                      </p>
                      <p className="font-mono text-[11px] text-emerald-400 tabular-nums">
                        Profit: +{formatLKR(tx.profit)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Create Wallet Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Reload or Utility Float Wallet</DialogTitle>
            <DialogDescription>
              Quick-pick a Sri Lankan provider or enter a custom wallet name.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateWallet} className="mt-4 space-y-3">
            <div>
              <Label className="mb-1.5 block">Quick Presets</Label>
              <div className="flex flex-wrap gap-1.5">
                {PROVIDER_PRESETS.map((preset) => (
                  <Button
                    key={preset.name}
                    type="button"
                    size="sm"
                    variant={
                      newProvider.toLowerCase() === preset.name.toLowerCase()
                        ? 'default'
                        : 'outline'
                    }
                    onClick={() => {
                      setNewProvider(preset.name);
                      setNewWalletType(preset.type);
                      setNewCommission(preset.commission);
                    }}
                    className="h-7 px-2.5 text-xs"
                  >
                    {preset.name}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1 block">Provider Name</Label>
                <Input
                  value={newProvider}
                  onChange={(e) => setNewProvider(e.target.value)}
                  placeholder="e.g., Dialog / Utility Float"
                  required
                />
              </div>
              <div>
                <Label className="mb-1 block">Wallet Type</Label>
                <Select
                  value={newWalletType}
                  onValueChange={(v) => setNewWalletType(v as WalletType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RELOAD">Mobile Reload</SelectItem>
                    <SelectItem value="BILL_PAY">Utility Bill Float</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1 block">Opening Float (LKR)</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={newBalance}
                  onChange={(e) => setNewBalance(e.target.value)}
                  className="font-mono"
                />
              </div>
              {newWalletType === 'RELOAD' && (
                <div>
                  <Label className="mb-1 block">Commission (%)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={newCommission}
                    onChange={(e) => setNewCommission(e.target.value)}
                    className="font-mono"
                  />
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createWalletMutation.isPending}>
                Create Wallet
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Top-up Modal */}
      <Dialog
        open={Boolean(selectedWallet)}
        onOpenChange={(open) => !open && setSelectedWallet(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Top-Up {selectedWallet?.provider_name} Float</DialogTitle>
            <DialogDescription>
              Current balance: {selectedWallet ? formatLKR(selectedWallet.current_balance) : '—'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmTopup} className="mt-4 space-y-3">
            <div>
              <Label className="mb-1 block">Top-Up Deposit Amount (LKR)</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                className="font-mono"
              />
            </div>
            {selectedWallet?.wallet_type === 'RELOAD' && (
              <div>
                <Label className="mb-1 block">Commission Percent (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  className="font-mono"
                />
              </div>
            )}
            <div>
              <Label className="mb-1 block">Notes / Deposit Reference</Label>
              <Input
                value={topupNotes}
                onChange={(e) => setTopupNotes(e.target.value)}
                placeholder="e.g., Bank transfer / Agent reload"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedWallet(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={topupWalletMutation.isPending}>
                Save Wallet Update
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
