import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Cpu,
  Plus,
  Printer,
  Search,
  Wrench,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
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
  useProductsQuery,
  useRepairPartsQuery,
  useRepairsQuery,
} from '@/hooks/useErpData';
import { formatDateSL, formatLKR } from '@/lib/formatters';
import { calculateRepairFinancials } from '@/lib/profit-calc';
import { useBusinessStore } from '@/store/useBusinessStore';
import type { RepairJob, RepairStatus } from '@/types/erp';
import { cn } from '@/lib/utils';

const PIPELINE_STAGES: Array<{
  status: RepairStatus;
  label: string;
  accent: string;
}> = [
  { status: 'PENDING', label: 'Pending Intake', accent: 'border-slate-500/40' },
  { status: 'DIAGNOSING', label: 'Diagnosing', accent: 'border-amber-500/40' },
  { status: 'WAITING_PARTS', label: 'Waiting Parts', accent: 'border-purple-500/40' },
  { status: 'READY', label: 'Ready for Pickup', accent: 'border-emerald-500/50' },
  { status: 'DELIVERED', label: 'Delivered', accent: 'border-cyan-500/40' },
];

export function RepairsPage({
  onPrintJobSheet,
}: {
  onPrintJobSheet: (repair: RepairJob) => void;
}) {
  const setQuickRepairIntakeOpen = useBusinessStore((s) => s.setQuickRepairIntakeOpen);

  const { data: repairs = [] } = useRepairsQuery();
  const { data: repairParts = [] } = useRepairPartsQuery();
  const { data: products = [] } = useProductsQuery();
  const {
    updateRepairStatusMutation,
    updateRepairFinancialsMutation,
    addRepairPartMutation,
  } = useErpMutations();

  const [search, setSearch] = useState('');
  const [selectedRepairId, setSelectedRepairId] = useState<string | null>(null);

  const [partProductId, setPartProductId] = useState('');
  const [partQty, setPartQty] = useState('1');
  const [partBilledPrice, setPartBilledPrice] = useState('');

  const [editServiceCharge, setEditServiceCharge] = useState('');
  const [editAdvancePaid, setEditAdvancePaid] = useState('');
  const [editTotalBill, setEditTotalBill] = useState('');

  const selectedRepair = useMemo(
    () => repairs.find((r) => r.id === selectedRepairId) ?? null,
    [repairs, selectedRepairId]
  );

  const sparePartsCatalog = useMemo(
    () =>
      products.filter(
        (p) =>
          p.is_active &&
          p.business_unit === 'CYBERCORE' &&
          p.item_type === 'PHYSICAL' &&
          p.stock_qty > 0
      ),
    [products]
  );

  const filteredRepairs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return repairs;
    return repairs.filter(
      (r) =>
        r.job_no.toLowerCase().includes(q) ||
        r.customer_name.toLowerCase().includes(q) ||
        r.customer_phone.toLowerCase().includes(q) ||
        r.device_model.toLowerCase().includes(q) ||
        (r.serial_imei && r.serial_imei.toLowerCase().includes(q))
    );
  }, [repairs, search]);

  const openRepairDetail = (job: RepairJob) => {
    setSelectedRepairId(job.id);
    setEditServiceCharge(String(job.service_charge));
    setEditAdvancePaid(String(job.advance_paid));
    setEditTotalBill(String(job.total_bill));
    const defaultPart = sparePartsCatalog[0];
    if (defaultPart) {
      setPartProductId(defaultPart.id);
      setPartBilledPrice(String(defaultPart.selling_price));
    }
  };

  const handleStatusChange = async (jobId: string, nextStatus: RepairStatus) => {
    try {
      await updateRepairStatusMutation.mutateAsync({ id: jobId, status: nextStatus });
      notifyToast({
        kind: 'success',
        title: `Moved job to ${nextStatus.replace('_', ' ')}`,
      });
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const handleLinkPart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepair || !partProductId) return;
    const qty = Number.parseInt(partQty || '1', 10);
    const billed = Number.parseFloat(partBilledPrice || '0');
    try {
      await addRepairPartMutation.mutateAsync({
        repairId: selectedRepair.id,
        productId: partProductId,
        qty,
        unitBilled: billed,
      });
      notifyToast({
        kind: 'success',
        title: 'Spare part linked & stock deducted',
      });
      setEditTotalBill((prev) => String((Number.parseFloat(prev || '0') || 0) + billed * qty));
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Could not link spare part',
        description: err instanceof Error ? err.message : 'Insufficient stock',
      });
    }
  };

  const handleSaveFinancials = async () => {
    if (!selectedRepair) return;
    try {
      await updateRepairFinancialsMutation.mutateAsync({
        id: selectedRepair.id,
        service_charge: Number.parseFloat(editServiceCharge || '0') || 0,
        advance_paid: Number.parseFloat(editAdvancePaid || '0') || 0,
        total_bill: Number.parseFloat(editTotalBill || '0') || 0,
      });
      notifyToast({ kind: 'success', title: 'Repair billing updated' });
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const linkedPartsForSelected = useMemo(
    () =>
      selectedRepair
        ? repairParts.filter((p) => p.repair_id === selectedRepair.id)
        : [],
    [repairParts, selectedRepair]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <Cpu className="h-5 w-5 text-cyan-400" />
            <span>Cybercore Repair Pipeline</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Strict Kanban flow: Pending → Diagnosing → Waiting Parts → Ready → Delivered
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search job #, device, IMEI..."
              className="pl-8"
            />
          </div>
          <Button onClick={() => setQuickRepairIntakeOpen(true)}>
            <Plus className="h-4 w-4" />
            New Job Intake (F3)
          </Button>
        </div>
      </div>

      {/* 5-Column Kanban Board */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
        {PIPELINE_STAGES.map((stage, stageIdx) => {
          const jobsInStage = filteredRepairs.filter((r) => r.status === stage.status);
          const nextStage = PIPELINE_STAGES[stageIdx + 1];

          return (
            <div
              key={stage.status}
              className={cn(
                'flex min-h-[460px] flex-col rounded-xl border bg-card/70 p-3',
                stage.accent
              )}
            >
              <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                <span className="text-xs font-semibold text-foreground">
                  {stage.label}
                </span>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  {jobsInStage.length}
                </Badge>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto">
                {jobsInStage.length === 0 && (
                  <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border/70 text-[11px] text-muted-foreground">
                    No jobs
                  </div>
                )}
                {jobsInStage.map((job) => {
                  const fin = calculateRepairFinancials({
                    partsCost: job.parts_cost,
                    serviceCharge: job.service_charge,
                    totalBill: job.total_bill,
                    advancePaid: job.advance_paid,
                  });

                  return (
                    <motion.div
                      key={job.id}
                      layout
                      whileTap={{ scale: 0.98 }}
                      className="rounded-xl border border-border bg-elevated/70 p-3 transition-colors hover:border-cyan-500/50"
                    >
                      <button
                        type="button"
                        onClick={() => openRepairDetail(job)}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-cyan-400">
                            {job.job_no}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {formatDateSL(job.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-foreground">
                          {job.device_model}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {job.customer_name} • {job.customer_phone}
                        </p>
                        <p className="mt-1.5 text-[11px] text-muted-foreground line-clamp-2">
                          {job.issue}
                        </p>
                      </button>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2 text-[11px]">
                        <div className="whitespace-nowrap">
                          <span className="text-muted-foreground">Due: </span>
                          <strong className="font-mono text-foreground tabular-nums">
                            {formatLKR(fin.balanceDue)}
                          </strong>
                        </div>
                        <span className="whitespace-nowrap font-mono text-emerald-400 tabular-nums">
                          +{formatLKR(fin.repairProfit)}
                        </span>
                      </div>

                      {nextStage && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusChange(job.id, nextStage.status)}
                          className="mt-2 h-7 w-full justify-between px-2.5 text-[10px]"
                        >
                          <span className="truncate">→ {nextStage.label}</span>
                          <ArrowRight className="h-3 w-3 shrink-0" />
                        </Button>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Repair Job Detail & Spare Part Linker Drawer */}
      <Drawer
        open={Boolean(selectedRepair)}
        onOpenChange={(open) => !open && setSelectedRepairId(null)}
      >
        <DrawerContent widthClass="max-w-xl">
          {selectedRepair && (
            <>
              <DrawerHeader>
                <div className="flex items-center justify-between gap-2">
                  <DrawerTitle className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-cyan-400" />
                    <span>
                      {selectedRepair.job_no} — {selectedRepair.device_model}
                    </span>
                  </DrawerTitle>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onPrintJobSheet(selectedRepair)}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Slip
                  </Button>
                </div>
                <DrawerDescription>
                  {selectedRepair.customer_name} ({selectedRepair.customer_phone}) • IMEI:{' '}
                  {selectedRepair.serial_imei || 'N/A'}
                </DrawerDescription>
              </DrawerHeader>

              <div className="space-y-4">
                {/* Status Bar */}
                <div className="rounded-xl border border-border bg-elevated/50 p-3">
                  <Label className="mb-2 block">Pipeline Status</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {PIPELINE_STAGES.map((st) => (
                      <Button
                        key={st.status}
                        type="button"
                        size="sm"
                        variant={selectedRepair.status === st.status ? 'default' : 'outline'}
                        onClick={() => handleStatusChange(selectedRepair.id, st.status)}
                        className="h-7 text-[11px]"
                      >
                        {st.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Issue & Accessories */}
                <Card className="p-3.5 text-xs space-y-1">
                  <p>
                    <span className="text-muted-foreground">Reported Issue: </span>
                    <span className="font-medium text-foreground">{selectedRepair.issue}</span>
                  </p>
                  <p>
                    <span className="text-muted-foreground">Accessories: </span>
                    <span className="font-medium text-foreground">
                      {selectedRepair.accessories_received || 'Device Only'}
                    </span>
                  </p>
                </Card>

                {/* Link Spare Part from Cybercore Inventory */}
                <form
                  onSubmit={handleLinkPart}
                  className="rounded-xl border border-border bg-elevated/40 p-3.5 space-y-3"
                >
                  <p className="text-xs font-semibold text-foreground">
                    Link Spare Part from Cybercore Inventory (Auto-deducts Stock)
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <div className="sm:col-span-2">
                      <Select
                        value={partProductId}
                        onValueChange={(id) => {
                          setPartProductId(id);
                          const p = sparePartsCatalog.find((x) => x.id === id);
                          if (p) setPartBilledPrice(String(p.selling_price));
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Choose part" />
                        </SelectTrigger>
                        <SelectContent>
                          {sparePartsCatalog.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} (Qty: {p.stock_qty})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input
                      type="number"
                      min={1}
                      value={partQty}
                      onChange={(e) => setPartQty(e.target.value)}
                      placeholder="Qty"
                      className="font-mono"
                    />
                    <Input
                      type="number"
                      step="50"
                      value={partBilledPrice}
                      onChange={(e) => setPartBilledPrice(e.target.value)}
                      placeholder="Billed Rs."
                      className="font-mono"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={
                      addRepairPartMutation.isPending || sparePartsCatalog.length === 0
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Attach Spare Part & Deduct Inventory
                  </Button>
                  {sparePartsCatalog.length === 0 && (
                    <p className="text-[11px] text-muted-foreground">
                      No Cybercore physical spare parts in stock yet. Add parts in Inventory.
                    </p>
                  )}

                  {linkedPartsForSelected.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-border">
                      {linkedPartsForSelected.map((lp) => (
                        <div
                          key={lp.id}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span>
                            {lp.qty}x {lp.part_name}
                          </span>
                          <span className="font-mono text-muted-foreground">
                            Cost {formatLKR(lp.unit_cost * lp.qty)} → Billed{' '}
                            <strong className="text-foreground">
                              {formatLKR(lp.unit_billed * lp.qty)}
                            </strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </form>

                {/* Billing & Profit Math */}
                <div className="rounded-xl border border-border bg-elevated/40 p-3.5 space-y-3">
                  <p className="text-xs font-semibold text-foreground">
                    Billing & Profit Summary
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <Label className="mb-1 block">Service Charge</Label>
                      <Input
                        type="number"
                        value={editServiceCharge}
                        onChange={(e) => setEditServiceCharge(e.target.value)}
                        className="font-mono"
                      />
                    </div>
                    <div>
                      <Label className="mb-1 block">Total Bill</Label>
                      <Input
                        type="number"
                        value={editTotalBill}
                        onChange={(e) => setEditTotalBill(e.target.value)}
                        className="font-mono"
                      />
                    </div>
                    <div>
                      <Label className="mb-1 block">Advance Paid</Label>
                      <Input
                        type="number"
                        value={editAdvancePaid}
                        onChange={(e) => setEditAdvancePaid(e.target.value)}
                        className="font-mono"
                      />
                    </div>
                  </div>

                  {(() => {
                    const fin = calculateRepairFinancials({
                      partsCost: selectedRepair.parts_cost,
                      serviceCharge: Number.parseFloat(editServiceCharge || '0') || 0,
                      totalBill: Number.parseFloat(editTotalBill || '0') || 0,
                      advancePaid: Number.parseFloat(editAdvancePaid || '0') || 0,
                    });
                    return (
                      <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-card p-2.5 text-[11px]">
                        <div>
                          <span className="text-muted-foreground block">Parts Cost</span>
                          <strong className="font-mono tabular-nums">
                            {formatLKR(selectedRepair.parts_cost)}
                          </strong>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">Repair Profit</span>
                          <strong className="font-mono text-emerald-400 tabular-nums">
                            {formatLKR(fin.repairProfit)}
                          </strong>
                        </div>
                        <div className="text-right">
                          <span className="text-muted-foreground block">Balance Due</span>
                          <strong className="font-mono text-amber-400 tabular-nums">
                            {formatLKR(fin.balanceDue)}
                          </strong>
                        </div>
                      </div>
                    );
                  })()}

                  <Button
                    type="button"
                    className="w-full"
                    onClick={handleSaveFinancials}
                    disabled={updateRepairFinancialsMutation.isPending}
                  >
                    Save Repair Billing
                  </Button>
                </div>
              </div>
            </>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
