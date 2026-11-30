import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useErpMutations } from '@/hooks/useErpData';
import { useBusinessStore } from '@/store/useBusinessStore';
import { notifyToast } from '@/components/ui/toast-banner';
import type { Product } from '@/types/erp';

const productSchema = z.object({
  business_unit: z.enum(['EDUFLEX', 'CYBERCORE']),
  item_type: z.enum(['PHYSICAL', 'SERVICE']),
  name: z.string().min(2, 'Product name is required'),
  barcode: z.string().optional(),
  category: z.string().min(2, 'Category is required'),
  buying_price: z.coerce.number().min(0, 'Must be >= 0'),
  selling_price: z.coerce.number().min(0, 'Must be >= 0'),
  wholesale_price: z.string().optional(),
  stock_qty: z.coerce.number().int().min(0),
  min_stock_alert: z.coerce.number().int().min(0),
  warranty_months: z.coerce.number().int().min(0),
  has_serial: z.boolean(),
});

type ProductFormValues = z.infer<typeof productSchema>;

export function QuickProductModal({
  open,
  onOpenChange,
  editingProduct,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingProduct?: Product | null;
}) {
  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const { createProductMutation, updateProductMutation } = useErpMutations();
  const [initialSerialsRaw, setInitialSerialsRaw] = useState('');

  const defaultUnit = activeUnit === 'CYBERCORE' ? 'CYBERCORE' : 'EDUFLEX';

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      business_unit: defaultUnit,
      item_type: 'PHYSICAL',
      name: '',
      barcode: '',
      category: 'Stationery',
      buying_price: 0,
      selling_price: 0,
      wholesale_price: '',
      stock_qty: 0,
      min_stock_alert: 5,
      warranty_months: 0,
      has_serial: false,
    },
  });

  useEffect(() => {
    if (open) {
      setInitialSerialsRaw('');
      if (editingProduct) {
        reset({
          business_unit: editingProduct.business_unit,
          item_type: editingProduct.item_type,
          name: editingProduct.name,
          barcode: editingProduct.barcode ?? '',
          category: editingProduct.category,
          buying_price: editingProduct.buying_price,
          selling_price: editingProduct.selling_price,
          wholesale_price:
            editingProduct.wholesale_price !== null
              ? String(editingProduct.wholesale_price)
              : '',
          stock_qty: editingProduct.stock_qty,
          min_stock_alert: editingProduct.min_stock_alert,
          warranty_months: editingProduct.warranty_months,
          has_serial: editingProduct.has_serial,
        });
      } else {
        reset({
          business_unit: defaultUnit,
          item_type: 'PHYSICAL',
          name: '',
          barcode: '',
          category: defaultUnit === 'CYBERCORE' ? 'Accessories' : 'Stationery',
          buying_price: 0,
          selling_price: 0,
          wholesale_price: '',
          stock_qty: 0,
          min_stock_alert: 5,
          warranty_months: defaultUnit === 'CYBERCORE' ? 6 : 0,
          has_serial: false,
        });
      }
    }
  }, [defaultUnit, editingProduct, open, reset]);

  const itemType = watch('item_type');
  const businessUnit = watch('business_unit');
  const hasSerial = watch('has_serial');

  const onSubmit = async (values: ProductFormValues) => {
    const parsedWholesale =
      values.wholesale_price && values.wholesale_price.trim() !== ''
        ? Number.parseFloat(values.wholesale_price)
        : null;

    try {
      if (editingProduct) {
        await updateProductMutation.mutateAsync({
          id: editingProduct.id,
          patch: {
            business_unit: values.business_unit,
            item_type: values.item_type,
            name: values.name.trim(),
            barcode: values.barcode?.trim() || null,
            category: values.category.trim(),
            buying_price: values.buying_price,
            selling_price: values.selling_price,
            wholesale_price: parsedWholesale,
            stock_qty: values.item_type === 'SERVICE' ? 0 : values.stock_qty,
            min_stock_alert: values.item_type === 'SERVICE' ? 0 : values.min_stock_alert,
            warranty_months: values.warranty_months,
            has_serial: values.item_type === 'SERVICE' ? false : values.has_serial,
          },
        });
        notifyToast({ kind: 'success', title: `Updated ${values.name}` });
      } else {
        const parsedSerials = values.has_serial
          ? initialSerialsRaw
              .split(/[\n,]+/)
              .map((s) => s.trim())
              .filter((s) => s.length > 0)
          : [];
        await createProductMutation.mutateAsync({
          business_unit: values.business_unit,
          item_type: values.item_type,
          name: values.name.trim(),
          barcode: values.barcode?.trim() || null,
          category: values.category.trim(),
          buying_price: values.buying_price,
          selling_price: values.selling_price,
          wholesale_price: parsedWholesale,
          stock_qty:
            values.item_type === 'SERVICE'
              ? 0
              : parsedSerials.length > 0
              ? parsedSerials.length
              : values.stock_qty,
          min_stock_alert: values.item_type === 'SERVICE' ? 0 : values.min_stock_alert,
          warranty_months: values.warranty_months,
          has_serial: values.item_type === 'SERVICE' ? false : values.has_serial,
          metadata: {},
          serialNos: parsedSerials,
        });
        notifyToast({ kind: 'success', title: `Added ${values.name}` });
      }
      onOpenChange(false);
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Failed to save product',
        description: err instanceof Error ? err.message : 'Check duplicate barcode',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingProduct ? 'Edit Product / Service' : 'Quick Add Product / Service'}
          </DialogTitle>
          <DialogDescription>
            Configure Eduflex Bookshop or Cybercore inventory & consumable pricing in LKR.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1 block">Business Unit</Label>
              <Select
                value={businessUnit}
                onValueChange={(v) => setValue('business_unit', v as 'EDUFLEX' | 'CYBERCORE')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EDUFLEX">Eduflex Bookshop</SelectItem>
                  <SelectItem value="CYBERCORE">Cybercore Tech & Mobile</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1 block">Item Type</Label>
              <Select
                value={itemType}
                onValueChange={(v) => setValue('item_type', v as 'PHYSICAL' | 'SERVICE')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PHYSICAL">Physical Stock Item</SelectItem>
                  <SelectItem value="SERVICE">Service (Copy / Print / Lam)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="mb-1 block">Item Name</Label>
            <Input {...register('name')} placeholder="e.g., Atlas CR Book 200 Pages" />
            {errors.name && (
              <p className="mt-1 text-[11px] text-red-400">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1 block">Barcode / SKU</Label>
              <Input {...register('barcode')} placeholder="Scan or enter code" className="font-mono" />
            </div>
            <div>
              <Label className="mb-1 block">Category</Label>
              <Input {...register('category')} placeholder="Exercise Books / Mobile Phones" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="mb-1 block">
                {itemType === 'SERVICE' ? 'Est. Consumable Cost' : 'Buying Price (LKR)'}
              </Label>
              <Input type="number" step="0.01" {...register('buying_price')} className="font-mono" />
            </div>
            <div>
              <Label className="mb-1 block">Selling Price (LKR)</Label>
              <Input type="number" step="0.01" {...register('selling_price')} className="font-mono" />
            </div>
            <div>
              <Label className="mb-1 block">Wholesale (Optional)</Label>
              <Input type="number" step="0.01" {...register('wholesale_price')} className="font-mono" />
            </div>
          </div>

          {itemType === 'PHYSICAL' && (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="mb-1 block">Current Stock Qty</Label>
                <Input type="number" {...register('stock_qty')} className="font-mono" />
              </div>
              <div>
                <Label className="mb-1 block">Low Stock Alert</Label>
                <Input type="number" {...register('min_stock_alert')} className="font-mono" />
              </div>
              <div>
                <Label className="mb-1 block">Warranty (Months)</Label>
                <Input type="number" {...register('warranty_months')} className="font-mono" />
              </div>
            </div>
          )}

          {itemType === 'PHYSICAL' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-border bg-elevated/50 px-3 py-2.5">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Track IMEI / Serial Numbers
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Requires selecting specific IN_STOCK serial numbers at POS checkout.
                  </p>
                </div>
                <Switch
                  checked={hasSerial}
                  onCheckedChange={(checked) => setValue('has_serial', checked)}
                />
              </div>

              {!editingProduct && hasSerial && (
                <div>
                  <Label className="mb-1 block">
                    Initial IMEI / Serial Numbers (Optional — One per line)
                  </Label>
                  <Textarea
                    rows={3}
                    value={initialSerialsRaw}
                    onChange={(e) => setInitialSerialsRaw(e.target.value)}
                    placeholder={'358912094451001\n358912094451002'}
                    className="font-mono text-xs"
                  />
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    If entered, opening stock quantity is automatically set to the number of IMEIs
                    listed. You can also add serials anytime via GRN.
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createProductMutation.isPending || updateProductMutation.isPending}
            >
              {editingProduct ? 'Save Changes' : 'Create Item'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
