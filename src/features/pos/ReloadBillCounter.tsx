import { useEffect, useMemo, useState, type RefObject } from 'react';
import { ReceiptText, Smartphone, Zap } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { formatLKR } from '@/lib/formatters';
import { calculateBillPayLine, calculateReloadLine } from '@/lib/profit-calc';
import { useBusinessStore } from '@/store/useBusinessStore';
import { useCartStore } from '@/store/useCartStore';
import { notifyToast } from '@/components/ui/toast-banner';
import type { Customer, Wallet } from '@/types/erp';

const RELOAD_PRESETS = [50, 100, 200, 500, 1000];
const UTILITY_PROVIDERS = ['CEB', 'LECO', 'Water Board', 'SLT Fiber', 'Dialog TV', 'Peo TV'];

export function ReloadBillCounter({
  wallets,
  selectedCustomer,
  phoneInputRef,
}: {
  wallets: Wallet[];
  selectedCustomer: Customer | null;
  phoneInputRef: RefObject<HTMLInputElement>;
}) {
  const setActiveRoute = useBusinessStore((s) => s.setActiveRoute);
  const addReloadLine = useCartStore((s) => s.addReloadLine);
  const addBillPayLine = useCartStore((s) => s.addBillPayLine);

  const reloadWallets = useMemo(
    () => wallets.filter((w) => w.wallet_type === 'RELOAD'),
    [wallets]
  );
  const billWallet = useMemo(
    () => wallets.find((w) => w.wallet_type === 'BILL_PAY') ?? null,
    [wallets]
  );

  const [activeTab, setActiveTab] = useState<'RELOAD' | 'BILL_PAY'>('RELOAD');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [phoneNo, setPhoneNo] = useState('');
  const [reloadAmount, setReloadAmount] = useState<string>('100');

  const [billProvider, setBillProvider] = useState<string>('CEB');
  const [accountNo, setAccountNo] = useState('');
  const [billAmount, setBillAmount] = useState<string>('');
  const [serviceFee, setServiceFee] = useState<string>('50');
  const [saveNickname, setSaveNickname] = useState('');

  useEffect(() => {
    if (reloadWallets.length === 0) {
      if (selectedWalletId) setSelectedWalletId('');
      return;
    }
    if (!reloadWallets.some((w) => w.id === selectedWalletId)) {
      setSelectedWalletId(reloadWallets[0].id);
    }
  }, [reloadWallets, selectedWalletId]);

  const activeReloadWallet =
    reloadWallets.find((w) => w.id === selectedWalletId) ?? reloadWallets[0] ?? null;

  const parsedReloadAmt = Number.parseFloat(reloadAmount) || 0;
  const reloadPreview = activeReloadWallet
    ? calculateReloadLine({
        faceAmount: parsedReloadAmt,
        commissionPercent: activeReloadWallet.commission_percent,
      })
    : null;

  const parsedBillAmt = Number.parseFloat(billAmount) || 0;
  const parsedFee = Number.parseFloat(serviceFee) || 0;
  const billPreview = calculateBillPayLine({
    billAmount: parsedBillAmt,
    serviceFee: parsedFee,
  });

  const handleAddReload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReloadWallet) {
      notifyToast({ kind: 'error', title: 'No reload wallet configured' });
      return;
    }
    if (!phoneNo.trim() || phoneNo.trim().length < 9) {
      notifyToast({
        kind: 'error',
        title: 'Enter valid Sri Lankan phone number',
        description: 'Example: 0771234567',
      });
      return;
    }
    if (parsedReloadAmt < 10) {
      notifyToast({ kind: 'error', title: 'Minimum reload amount is Rs. 10.00' });
      return;
    }
    const calc = calculateReloadLine({
      faceAmount: parsedReloadAmt,
      commissionPercent: activeReloadWallet.commission_percent,
    });
    if (activeReloadWallet.current_balance < calc.walletDeduction) {
      notifyToast({
        kind: 'error',
        title: `Insufficient ${activeReloadWallet.provider_name} float`,
        description: `Available: ${formatLKR(activeReloadWallet.current_balance)}`,
      });
      return;
    }
    addReloadLine({
      wallet: activeReloadWallet,
      phoneNo: phoneNo.trim(),
      faceAmount: parsedReloadAmt,
    });
    notifyToast({
      kind: 'success',
      title: `${activeReloadWallet.provider_name} reload added`,
      description: `${phoneNo.trim()} • ${formatLKR(parsedReloadAmt)} (+${formatLKR(
        calc.lineProfit
      )} profit)`,
    });
    setPhoneNo('');
  };

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billWallet) {
      notifyToast({ kind: 'error', title: 'No Utility Float wallet found' });
      return;
    }
    if (!accountNo.trim()) {
      notifyToast({ kind: 'error', title: 'Enter utility account number' });
      return;
    }
    if (parsedBillAmt <= 0) {
      notifyToast({ kind: 'error', title: 'Enter valid bill amount' });
      return;
    }
    if (billWallet.current_balance < parsedBillAmt) {
      notifyToast({
        kind: 'error',
        title: 'Insufficient Utility Float balance',
        description: `Available: ${formatLKR(billWallet.current_balance)}`,
      });
      return;
    }
    addBillPayLine({
      wallet: billWallet,
      providerName: billProvider,
      accountNo: accountNo.trim(),
      billAmount: parsedBillAmt,
      serviceFee: parsedFee,
      saveNickname: selectedCustomer ? saveNickname : undefined,
    });
    notifyToast({
      kind: 'success',
      title: `${billProvider} bill added`,
      description: `Bill ${formatLKR(parsedBillAmt)} + Fee ${formatLKR(parsedFee)}`,
    });
    setAccountNo('');
    setBillAmount('');
    setSaveNickname('');
  };

  return (
    <div className="flex flex-1 flex-col rounded-xl border border-border bg-card p-3.5">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-400" strokeWidth={1.75} />
          <h3 className="text-xs font-semibold text-foreground">
            Reload & Utility Bill Counter
          </h3>
        </div>
        <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          F4
        </kbd>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'RELOAD' | 'BILL_PAY')}
        className="mt-2.5 flex flex-1 flex-col"
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="RELOAD" className="gap-1.5">
            <Smartphone className="h-3.5 w-3.5" strokeWidth={1.75} />
            Mobile Reload
          </TabsTrigger>
          <TabsTrigger value="BILL_PAY" className="gap-1.5">
            <ReceiptText className="h-3.5 w-3.5" strokeWidth={1.75} />
            Utility Bill Pay
          </TabsTrigger>
        </TabsList>

        <TabsContent value="RELOAD" className="flex-1 space-y-3">
          {reloadWallets.length === 0 && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px]">
              <span className="text-muted-foreground">No reload wallets added yet.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveRoute('wallets')}
                className="h-7 px-2.5 text-[11px]"
              >
                Add Wallet
              </Button>
            </div>
          )}
          <form onSubmit={handleAddReload} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block">Network Wallet</Label>
                <Select value={selectedWalletId} onValueChange={setSelectedWalletId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {reloadWallets.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.provider_name} ({w.commission_percent}%)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1 block">Available Float</Label>
                <div className="flex h-9 items-center justify-between rounded-lg border border-border bg-elevated/50 px-3">
                  <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                    {activeReloadWallet
                      ? formatLKR(activeReloadWallet.current_balance)
                      : '—'}
                  </span>
                  {activeReloadWallet && activeReloadWallet.current_balance < 3000 && (
                    <Badge variant="warning" className="text-[10px]">
                      Low
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <div>
              <Label className="mb-1 block">Mobile Number</Label>
              <Input
                ref={phoneInputRef}
                value={phoneNo}
                onChange={(e) => setPhoneNo(e.target.value)}
                placeholder="077 123 4567"
                className="font-mono"
              />
            </div>

            <div>
              <Label className="mb-1 block">Face Amount (LKR)</Label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {RELOAD_PRESETS.map((amt) => (
                  <Button
                    key={amt}
                    type="button"
                    size="sm"
                    variant={reloadAmount === String(amt) ? 'default' : 'outline'}
                    onClick={() => setReloadAmount(String(amt))}
                    className="h-7 px-2 font-mono text-xs"
                  >
                    {amt}
                  </Button>
                ))}
              </div>
              <Input
                type="number"
                min={10}
                step="1"
                value={reloadAmount}
                onChange={(e) => setReloadAmount(e.target.value)}
                className="font-mono"
              />
            </div>

            {reloadPreview && (
              <div className="flex items-center justify-between rounded-lg border border-border bg-elevated/50 px-3 py-2 text-[11px]">
                <span className="text-muted-foreground">
                  Float Deducted:{' '}
                  <strong className="font-mono text-foreground">
                    {formatLKR(reloadPreview.walletDeduction)}
                  </strong>
                </span>
                <span className="text-emerald-400 font-semibold">
                  Profit: +{formatLKR(reloadPreview.lineProfit)}
                </span>
              </div>
            )}

            <Button type="submit" className="w-full">
              Add Reload to Invoice
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="BILL_PAY" className="flex-1 space-y-2.5">
          {!billWallet && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px]">
              <span className="text-muted-foreground">No Utility Float wallet added yet.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setActiveRoute('wallets')}
                className="h-7 px-2.5 text-[11px]"
              >
                Add Utility Wallet
              </Button>
            </div>
          )}
          {selectedCustomer && selectedCustomer.saved_utility_accounts.length > 0 && (
            <div className="rounded-lg border border-border bg-elevated/40 p-2">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                Saved Accounts for {selectedCustomer.name}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedCustomer.saved_utility_accounts.map((acc) => (
                  <button
                    key={`${acc.provider}-${acc.account_no}`}
                    type="button"
                    onClick={() => {
                      setBillProvider(acc.provider);
                      setAccountNo(acc.account_no);
                    }}
                    className="rounded-md border border-border bg-card px-2 py-1 text-[11px] hover:border-[var(--accent-primary)] transition-colors"
                  >
                    <span className="font-semibold">{acc.provider}</span>:{' '}
                    <span className="font-mono">{acc.account_no}</span> ({acc.nickname})
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleAddBill} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block">Provider</Label>
                <Select value={billProvider} onValueChange={setBillProvider}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UTILITY_PROVIDERS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="mb-1 block">Utility Float</Label>
                <div className="flex h-9 items-center rounded-lg border border-border bg-elevated/50 px-3 font-mono text-xs font-semibold tabular-nums">
                  {billWallet ? formatLKR(billWallet.current_balance) : '—'}
                </div>
              </div>
            </div>

            <div>
              <Label className="mb-1 block">Account / Meter Number</Label>
              <Input
                value={accountNo}
                onChange={(e) => setAccountNo(e.target.value)}
                placeholder="e.g., 1045982210"
                className="font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block">Bill Value (Pass-Through)</Label>
                <Input
                  type="number"
                  min={1}
                  step="0.01"
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  placeholder="0.00"
                  className="font-mono"
                />
              </div>
              <div>
                <Label className="mb-1 block">Service Fee (100% Profit)</Label>
                <Input
                  type="number"
                  min={0}
                  step="1"
                  value={serviceFee}
                  onChange={(e) => setServiceFee(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>

            {selectedCustomer && (
              <div>
                <Label className="mb-1 block">
                  Save Account Nickname (Optional for {selectedCustomer.name})
                </Label>
                <Input
                  value={saveNickname}
                  onChange={(e) => setSaveNickname(e.target.value)}
                  placeholder="e.g., Home CEB Meter"
                />
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border bg-elevated/50 px-3 py-2 text-[11px]">
              <span className="text-muted-foreground">
                Collect:{' '}
                <strong className="font-mono text-foreground">
                  {formatLKR(billPreview.customerPayable)}
                </strong>
              </span>
              <span className="text-emerald-400 font-semibold">
                Net Profit: +{formatLKR(billPreview.lineProfit)}
              </span>
            </div>

            <Button type="submit" className="w-full">
              Add Bill Payment to Invoice
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
