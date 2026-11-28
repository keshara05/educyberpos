import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Wrench } from 'lucide-react';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useErpMutations } from '@/hooks/useErpData';
import { notifyToast } from '@/components/ui/toast-banner';
import type { RepairJob } from '@/types/erp';

const repairSchema = z.object({
  customer_name: z.string().min(2, 'Customer name is required'),
  customer_phone: z.string().min(9, 'Valid phone number required'),
  device_model: z.string().min(2, 'Device model is required'),
  serial_imei: z.string().optional(),
  accessories_received: z.string().optional(),
  issue: z.string().min(4, 'Describe fault or service required'),
  service_charge: z.coerce.number().min(0),
  advance_paid: z.coerce.number().min(0),
});

type RepairFormValues = z.infer<typeof repairSchema>;

export function RepairIntakeDrawer({
  open,
  onOpenChange,
  onJobCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onJobCreated?: (job: RepairJob) => void;
}) {
  const { createRepairMutation } = useErpMutations();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RepairFormValues>({
    resolver: zodResolver(repairSchema),
    defaultValues: {
      customer_name: '',
      customer_phone: '',
      device_model: '',
      serial_imei: '',
      accessories_received: '',
      issue: '',
      service_charge: 1500,
      advance_paid: 0,
    },
  });

  const onSubmit = async (values: RepairFormValues) => {
    try {
      const created = await createRepairMutation.mutateAsync({
        customer_name: values.customer_name.trim(),
        customer_phone: values.customer_phone.trim(),
        device_model: values.device_model.trim(),
        serial_imei: values.serial_imei?.trim() || null,
        accessories_received: values.accessories_received?.trim() || null,
        issue: values.issue.trim(),
        service_charge: values.service_charge,
        advance_paid: values.advance_paid,
      });
      notifyToast({
        kind: 'success',
        title: `Repair Job ${created.job_no} logged`,
        description: `${created.device_model} • ${created.customer_name}`,
      });
      reset();
      onOpenChange(false);
      onJobCreated?.(created);
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Failed to create repair job',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent widthClass="max-w-lg">
        <DrawerHeader>
          <DrawerTitle className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-cyan-400" />
            <span>Cybercore Repair Job Intake (F3)</span>
          </DrawerTitle>
          <DrawerDescription>
            Log device condition, IMEI/serial, accessories received, and advance payment.
          </DrawerDescription>
        </DrawerHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1 block">Customer Name</Label>
              <Input {...register('customer_name')} placeholder="e.g., Sahan Bandara" />
              {errors.customer_name && (
                <p className="mt-1 text-[11px] text-red-400">{errors.customer_name.message}</p>
              )}
            </div>
            <div>
              <Label className="mb-1 block">Phone Number</Label>
              <Input {...register('customer_phone')} placeholder="0771234567" className="font-mono" />
              {errors.customer_phone && (
                <p className="mt-1 text-[11px] text-red-400">{errors.customer_phone.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1 block">Device Make & Model</Label>
              <Input {...register('device_model')} placeholder="iPhone 13 / HP Pavilion 15" />
              {errors.device_model && (
                <p className="mt-1 text-[11px] text-red-400">{errors.device_model.message}</p>
              )}
            </div>
            <div>
              <Label className="mb-1 block">IMEI / Serial No</Label>
              <Input {...register('serial_imei')} placeholder="Optional IMEI or SN" className="font-mono" />
            </div>
          </div>

          <div>
            <Label className="mb-1 block">Accessories Received</Label>
            <Input
              {...register('accessories_received')}
              placeholder="e.g., Charger, SIM tray, Back cover"
            />
          </div>

          <div>
            <Label className="mb-1 block">Reported Fault / Service Notes</Label>
            <Textarea
              rows={3}
              {...register('issue')}
              placeholder="Describe screen damage, battery drain, OS issue, etc."
            />
            {errors.issue && (
              <p className="mt-1 text-[11px] text-red-400">{errors.issue.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1 block">Initial Service Charge (LKR)</Label>
              <Input type="number" step="50" {...register('service_charge')} className="font-mono" />
            </div>
            <div>
              <Label className="mb-1 block">Advance Paid (LKR)</Label>
              <Input type="number" step="50" {...register('advance_paid')} className="font-mono" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createRepairMutation.isPending}>
              {createRepairMutation.isPending ? 'Saving...' : 'Create Job & Print Slip'}
            </Button>
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
