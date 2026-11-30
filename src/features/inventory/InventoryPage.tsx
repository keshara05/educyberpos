import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Edit3,
  PackagePlus,
  Plus,
  Search,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { notifyToast } from '@/components/ui/toast-banner';
import {
  useErpMutations,
  useProductSerialsQuery,
  useProductsQuery,
} from '@/hooks/useErpData';
import { formatDateSL, formatLKR } from '@/lib/formatters';
import { useBusinessStore } from '@/store/useBusinessStore';
import type { Product } from '@/types/erp';
import { cn } from '@/lib/utils';

export function InventoryPage({
  onEditProduct,
}: {
  onEditProduct: (product: Product) => void;
}) {
  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const setQuickAddProductOpen = useBusinessStore((s) => s.setQuickAddProductOpen);

  const { data: products = [] } = useProductsQuery();
  const { data: serials = [] } = useProductSerialsQuery();
  const { grnStockInMutation, deleteProductMutation } = useErpMutations();

  const [search, setSearch] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  const [grnProduct, setGrnProduct] = useState<Product | null>(null);
  const [grnQty, setGrnQty] = useState('10');
  const [grnBuyPrice, setGrnBuyPrice] = useState('');
  const [grnSellPrice, setGrnSellPrice] = useState('');
  const [grnSerialsRaw, setGrnSerialsRaw] = useState('');

  const [serialDrawerProduct, setSerialDrawerProduct] = useState<Product | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.is_active) return false;
      if (activeUnit !== 'COMBINED' && p.business_unit !== activeUnit) return false;
      if (
        onlyLowStock &&
        !(p.item_type === 'PHYSICAL' && p.stock_qty <= p.min_stock_alert)
      ) {
        return false;
      }
      if (!q) return true;
      const productSerialMatches = serials.some(
        (s) => s.product_id === p.id && s.serial_no.toLowerCase().includes(q)
      );
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        productSerialMatches
      );
    });
  }, [activeUnit, onlyLowStock, products, search, serials]);

  const inventoryStats = useMemo(() => {
    let stockValuation = 0;
    let retailPotential = 0;
    let lowCount = 0;
    for (const p of filtered) {
      if (p.item_type === 'PHYSICAL') {
        stockValuation += p.buying_price * p.stock_qty;
        retailPotential += p.selling_price * p.stock_qty;
        if (p.stock_qty <= p.min_stock_alert) lowCount += 1;
      }
    }
    return { stockValuation, retailPotential, lowCount };
  }, [filtered]);

  const openGrnModal = (product: Product) => {
    setGrnProduct(product);
    setGrnQty(product.has_serial ? '1' : '10');
    setGrnBuyPrice(String(product.buying_price));
    setGrnSellPrice(String(product.selling_price));
    setGrnSerialsRaw('');
  };

  const handleConfirmGrn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grnProduct) return;
    const serialList = grnSerialsRaw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const qty = Number.parseInt(grnQty || '0', 10);

    if (grnProduct.has_serial && serialList.length === 0) {
      notifyToast({
        kind: 'error',
        title: 'Serial / IMEI numbers required',
        description: 'Enter one IMEI or serial number per line.',
      });
      return;
    }

    if (!grnProduct.has_serial && qty <= 0) {
      notifyToast({ kind: 'error', title: 'Quantity must be greater than zero' });
      return;
    }

    try {
      await grnStockInMutation.mutateAsync({
        productId: grnProduct.id,
        addedQty: grnProduct.has_serial ? serialList.length : qty,
        buyingPrice: Number.parseFloat(grnBuyPrice) || grnProduct.buying_price,
        sellingPrice: Number.parseFloat(grnSellPrice) || grnProduct.selling_price,
        serialNos: serialList,
      });
      notifyToast({
        kind: 'success',
        title: `GRN Stock-In completed for ${grnProduct.name}`,
      });
      setGrnProduct(null);
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'GRN Stock-In failed',
        description: err instanceof Error ? err.message : 'Check duplicate IMEI',
      });
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      const res = await deleteProductMutation.mutateAsync(product.id);
      notifyToast({
        kind: 'info',
        title: res.archived ? `Archived ${product.name}` : `Removed ${product.name}`,
        description: res.archived
          ? 'Product is linked to past invoices, so it was archived instead of deleted.'
          : undefined,
      });
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Could not remove product',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const drawerSerials = useMemo(
    () =>
      serialDrawerProduct
        ? serials.filter((s) => s.product_id === serialDrawerProduct.id)
        : [],
    [serialDrawerProduct, serials]
  );

  return (
    <div className="space-y-4">
      {/* Header Metrics */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Inventory Cost Valuation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold tabular-nums">
              {formatLKR(inventoryStats.stockValuation)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Retail Value: {formatLKR(inventoryStats.retailPotential)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Active SKUs & Services
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold tabular-nums">{filtered.length}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Filtered for {activeUnit}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Low Stock Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {inventoryStats.lowCount}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                At or below alert threshold
              </p>
            </div>
            <Button
              variant={onlyLowStock ? 'amber' : 'outline'}
              size="sm"
              onClick={() => setOnlyLowStock((prev) => !prev)}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {onlyLowStock ? 'Showing Low' : 'Filter Low'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Controls */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, category, barcode, or IMEI/serial..."
              className="pl-9"
            />
          </div>
          <Button onClick={() => setQuickAddProductOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={2} />
            Add Product / Service (F2)
          </Button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-elevated/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3 font-semibold">Item / Barcode</th>
                <th className="px-4 py-3 font-semibold">Unit & Type</th>
                <th className="px-4 py-3 font-semibold text-right">Cost Price</th>
                <th className="px-4 py-3 font-semibold text-right">Selling Price</th>
                <th className="px-4 py-3 font-semibold text-right">Margin</th>
                <th className="px-4 py-3 font-semibold text-right">Stock</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((p) => {
                const isLow =
                  p.item_type === 'PHYSICAL' && p.stock_qty <= p.min_stock_alert;
                const margin = p.selling_price - p.buying_price;
                const serialCount = serials.filter(
                  (s) => s.product_id === p.id && s.status === 'IN_STOCK'
                ).length;

                return (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-elevated/40"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{p.name}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {p.barcode || 'No Barcode'} • {p.category}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={p.business_unit === 'EDUFLEX' ? 'success' : 'cyber'}
                        >
                          {p.business_unit}
                        </Badge>
                        <Badge variant="outline">{p.item_type}</Badge>
                        {p.has_serial && (
                          <button
                            type="button"
                            onClick={() => setSerialDrawerProduct(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-400 hover:bg-cyan-500/20"
                          >
                            <Smartphone className="h-3 w-3" />
                            {serialCount} IMEI
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-muted-foreground">
                      {formatLKR(p.buying_price)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatLKR(p.selling_price)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-400 tabular-nums">
                      +{formatLKR(margin)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.item_type === 'SERVICE' ? (
                        <Badge variant="outline">Unlimited</Badge>
                      ) : (
                        <span
                          className={cn(
                            'font-mono font-bold tabular-nums',
                            p.stock_qty === 0
                              ? 'text-red-400'
                              : isLow
                              ? 'text-amber-400'
                              : 'text-foreground'
                          )}
                        >
                          {p.stock_qty}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {p.item_type === 'PHYSICAL' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openGrnModal(p)}
                            title="GRN Stock-In"
                          >
                            <PackagePlus className="h-3.5 w-3.5 text-emerald-400" />
                            <span>GRN</span>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onEditProduct(p)}
                          title="Edit Product"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteProduct(p)}
                          title="Delete / Archive Product"
                          className="text-muted-foreground hover:bg-red-500/15 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <Boxes className="mx-auto mb-2 h-6 w-6 opacity-40" />
                    <p>
                      {search
                        ? 'No matching inventory items.'
                        : 'No products or services added yet.'}
                    </p>
                    {!search && (
                      <Button
                        size="sm"
                        className="mt-3"
                        onClick={() => setQuickAddProductOpen(true)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add First Product / Service (F2)
                      </Button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* GRN Stock-In Modal */}
      <Dialog
        open={Boolean(grnProduct)}
        onOpenChange={(open) => !open && setGrnProduct(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>GRN Stock-In</DialogTitle>
            <DialogDescription>
              {grnProduct?.name} • Current Stock: {grnProduct?.stock_qty}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmGrn} className="mt-4 space-y-3">
            {grnProduct?.has_serial ? (
              <div>
                <Label className="mb-1 block">
                  Scan or Paste IMEI / Serial Numbers (One per line)
                </Label>
                <Textarea
                  rows={5}
                  value={grnSerialsRaw}
                  onChange={(e) => setGrnSerialsRaw(e.target.value)}
                  placeholder={'358912094451004\n358912094451005'}
                  className="font-mono text-xs"
                />
              </div>
            ) : (
              <div>
                <Label className="mb-1 block">Quantity Received</Label>
                <Input
                  type="number"
                  min={1}
                  value={grnQty}
                  onChange={(e) => setGrnQty(e.target.value)}
                  className="font-mono"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="mb-1 block">Updated Cost Price (LKR)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={grnBuyPrice}
                  onChange={(e) => setGrnBuyPrice(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <Label className="mb-1 block">Updated Selling Price (LKR)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={grnSellPrice}
                  onChange={(e) => setGrnSellPrice(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setGrnProduct(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={grnStockInMutation.isPending}>
                Confirm GRN Stock-In
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Serial / IMEI Registry Drawer */}
      <Drawer
        open={Boolean(serialDrawerProduct)}
        onOpenChange={(open) => !open && setSerialDrawerProduct(null)}
      >
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{serialDrawerProduct?.name}</DrawerTitle>
            <DrawerDescription>
              IMEI / Serial Number Audit Registry ({drawerSerials.length} records)
            </DrawerDescription>
          </DrawerHeader>
          <div className="space-y-2">
            {drawerSerials.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No IMEI or serial numbers registered for this product yet. Use the GRN button to
                add serial numbers.
              </div>
            ) : (
              drawerSerials.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-elevated/50 px-3 py-2.5"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-foreground">
                      {s.serial_no}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Added {formatDateSL(s.created_at)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      s.status === 'IN_STOCK'
                        ? 'success'
                        : s.status === 'SOLD'
                        ? 'secondary'
                        : 'warning'
                    }
                  >
                    {s.status}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
