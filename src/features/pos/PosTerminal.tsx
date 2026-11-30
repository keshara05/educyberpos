import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Barcode,
  CheckCircle2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Smartphone,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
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
  useCustomersQuery,
  useErpMutations,
  useProductSerialsQuery,
  useProductsQuery,
  useSalesQuery,
  useWalletsQuery,
} from '@/hooks/useErpData';
import { formatLKR, generateInvoiceNo } from '@/lib/formatters';
import { calculateCartLine, calculateCartTotals } from '@/lib/profit-calc';
import { useBusinessStore } from '@/store/useBusinessStore';
import { useCartStore } from '@/store/useCartStore';
import type { ActiveBusinessContext, Product, ProductSerial, SaleWithItems } from '@/types/erp';
import { cn } from '@/lib/utils';
import { QuickServicePanel } from './QuickServicePanel';
import { ReloadBillCounter } from './ReloadBillCounter';
import { SerialPickerDialog } from './SerialPickerDialog';
import { CheckoutModal } from './CheckoutModal';

export function PosTerminal({
  onSaleCompleted,
}: {
  onSaleCompleted: (sale: SaleWithItems) => void;
}) {
  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const posFocusTarget = useBusinessStore((s) => s.posFocusTarget);
  const posFocusNonce = useBusinessStore((s) => s.posFocusNonce);
  const checkoutModalOpen = useBusinessStore((s) => s.checkoutModalOpen);
  const setCheckoutModalOpen = useBusinessStore((s) => s.setCheckoutModalOpen);
  const setQuickAddProductOpen = useBusinessStore((s) => s.setQuickAddProductOpen);

  const items = useCartStore((s) => s.items);
  const selectedCustomerId = useCartStore((s) => s.selectedCustomerId);
  const invoiceDiscount = useCartStore((s) => s.invoiceDiscount);
  const paymentMethod = useCartStore((s) => s.paymentMethod);
  const paidAmountInput = useCartStore((s) => s.paidAmountInput);
  const pendingBillAccount = useCartStore((s) => s.pendingBillAccount);

  const addProductOrService = useCartStore((s) => s.addProductOrService);
  const updateItemQty = useCartStore((s) => s.updateItemQty);
  const updateItemDiscount = useCartStore((s) => s.updateItemDiscount);
  const setItemSerials = useCartStore((s) => s.setItemSerials);
  const removeItem = useCartStore((s) => s.removeItem);
  const setCustomerId = useCartStore((s) => s.setCustomerId);
  const setInvoiceDiscount = useCartStore((s) => s.setInvoiceDiscount);
  const setPaymentMethod = useCartStore((s) => s.setPaymentMethod);
  const setPaidAmountInput = useCartStore((s) => s.setPaidAmountInput);
  const clearCart = useCartStore((s) => s.clearCart);

  const { data: products = [] } = useProductsQuery();
  const { data: serials = [] } = useProductSerialsQuery();
  const { data: wallets = [] } = useWalletsQuery();
  const { data: customers = [] } = useCustomersQuery();
  const { data: sales = [] } = useSalesQuery();
  const { checkoutMutation, createCustomerMutation } = useErpMutations();

  const [catalogSearch, setCatalogSearch] = useState('');
  const [unitFilter, setUnitFilter] = useState<ActiveBusinessContext>(activeUnit);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [serialPickerProduct, setSerialPickerProduct] = useState<Product | null>(null);
  const [editingCartSerialLineId, setEditingCartSerialLineId] = useState<string | null>(null);

  const [newCustModalOpen, setNewCustModalOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');

  const searchInputRef = useRef<HTMLInputElement>(null);
  const reloadPhoneRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUnitFilter(activeUnit);
  }, [activeUnit]);

  useEffect(() => {
    if (posFocusTarget === 'search') {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    } else if (posFocusTarget === 'reload') {
      reloadPhoneRef.current?.focus();
    }
  }, [posFocusNonce, posFocusTarget]);

  const physicalProducts = useMemo(
    () => products.filter((p) => p.is_active && p.item_type === 'PHYSICAL'),
    [products]
  );

  const serviceProducts = useMemo(
    () => products.filter((p) => p.is_active && p.item_type === 'SERVICE'),
    [products]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of physicalProducts) {
      if (unitFilter === 'COMBINED' || p.business_unit === unitFilter) {
        set.add(p.category);
      }
    }
    return ['ALL', ...Array.from(set)];
  }, [physicalProducts, unitFilter]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return physicalProducts.filter((p) => {
      if (unitFilter !== 'COMBINED' && p.business_unit !== unitFilter) return false;
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [catalogSearch, categoryFilter, physicalProducts, unitFilter]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const cartTotals = useMemo(
    () => calculateCartTotals(items, invoiceDiscount),
    [items, invoiceDiscount]
  );

  const handleSelectProduct = (product: Product) => {
    if (product.stock_qty <= 0) {
      notifyToast({
        kind: 'error',
        title: `${product.name} is out of stock`,
        description: 'Receive stock in Inventory GRN first.',
      });
      return;
    }
    if (product.has_serial) {
      setEditingCartSerialLineId(null);
      setSerialPickerProduct(product);
      return;
    }
    addProductOrService(product);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setCatalogSearch('');
      return;
    }
    if (e.key === 'Enter' && catalogSearch.trim().length > 0) {
      const q = catalogSearch.trim().toLowerCase();
      // 1. Exact barcode match
      const exactProduct = products.find(
        (p) => p.is_active && p.barcode && p.barcode.toLowerCase() === q
      );
      if (exactProduct) {
        e.preventDefault();
        if (exactProduct.item_type === 'SERVICE') {
          addProductOrService(exactProduct);
        } else {
          handleSelectProduct(exactProduct);
        }
        setCatalogSearch('');
        return;
      }

      // 2. Exact IMEI / Serial match
      const matchedSerial = serials.find(
        (s) => s.status === 'IN_STOCK' && s.serial_no.toLowerCase() === q
      );
      if (matchedSerial) {
        const prod = products.find((p) => p.id === matchedSerial.product_id);
        if (prod) {
          e.preventDefault();
          addProductOrService(prod, [matchedSerial]);
          setCatalogSearch('');
          notifyToast({
            kind: 'success',
            title: `Scanned IMEI ${matchedSerial.serial_no}`,
            description: prod.name,
          });
        }
      }
    }
  };

  const handleAddService = (service: Product, qty: number) => {
    for (let i = 0; i < qty; i += 1) {
      addProductOrService(service);
    }
    notifyToast({
      kind: 'success',
      title: `Added ${qty}x ${service.name}`,
      description: formatLKR(service.selling_price * qty),
    });
  };

  const availableSerialsForPicker = useMemo(() => {
    if (!serialPickerProduct) return [];
    const usedIdsInOtherLines = new Set<string>();
    for (const line of items) {
      if (line.cart_id !== editingCartSerialLineId) {
        for (const sid of line.selected_serial_ids) usedIdsInOtherLines.add(sid);
      }
    }
    return serials.filter(
      (s) =>
        s.product_id === serialPickerProduct.id &&
        s.status === 'IN_STOCK' &&
        !usedIdsInOtherLines.has(s.id)
    );
  }, [editingCartSerialLineId, items, serialPickerProduct, serials]);

  const handleCompleteCheckout = async (paidAmount: number) => {
    if (items.length === 0) return;

    for (const line of items) {
      if (line.has_serial && line.selected_serial_ids.length !== line.qty) {
        notifyToast({
          kind: 'error',
          title: `Select serial/IMEI for ${line.description}`,
        });
        return;
      }
    }

    const invoiceNo = generateInvoiceNo(sales.map((s) => s.invoice_no));
    try {
      const completed = await checkoutMutation.mutateAsync({
        invoice_no: invoiceNo,
        customer_id: selectedCustomerId,
        subtotal: cartTotals.subtotal,
        discount: cartTotals.invoiceDiscount,
        total_amount: cartTotals.totalAmount,
        total_profit: cartTotals.totalProfit,
        payment_method: paymentMethod,
        paid_amount: paidAmount,
        save_utility_account:
          selectedCustomerId && pendingBillAccount
            ? { customer_id: selectedCustomerId, account: pendingBillAccount }
            : undefined,
        items: items.map((line) => {
          const calc = calculateCartLine(line);
          return {
            business_unit: line.business_unit,
            line_type: line.line_type,
            product_id: line.product_id,
            wallet_id: line.wallet_id,
            description: line.description,
            reference_no: line.reference_no,
            qty: line.qty,
            unit_cost: line.unit_cost,
            unit_price: line.unit_price,
            service_fee: line.service_fee,
            line_profit: calc.lineProfit,
            serial_ids: line.selected_serial_ids,
            wallet_deduction: calc.walletDeduction,
          };
        }),
      });

      clearCart();
      setCheckoutModalOpen(false);
      notifyToast({
        kind: 'success',
        title: `Invoice ${completed.invoice_no} completed`,
        description: `Collected ${formatLKR(completed.paid_amount)} • Net Profit ${formatLKR(
          completed.total_profit
        )}`,
      });
      onSaleCompleted(completed);
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Checkout failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    }
  };

  const handleQuickCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim() || !newCustPhone.trim()) return;
    try {
      const created = await createCustomerMutation.mutateAsync({
        name: newCustName.trim(),
        phone: newCustPhone.trim(),
      });
      setCustomerId(created.id);
      setNewCustModalOpen(false);
      setNewCustName('');
      setNewCustPhone('');
      notifyToast({
        kind: 'success',
        title: `Customer ${created.name} added`,
      });
    } catch (err) {
      notifyToast({
        kind: 'error',
        title: 'Could not add customer',
        description: err instanceof Error ? err.message : 'Check duplicate phone number',
      });
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:h-full xl:grid-cols-12">
      {/* COLUMN 1: Inventory Grid & Barcode Scanner */}
      <div className="flex flex-col rounded-xl border border-border bg-card p-3.5 xl:col-span-4 min-h-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
            />
            <Input
              ref={searchInputRef}
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Scan Barcode, IMEI or search product (F1)..."
              className="pl-9 pr-12"
              autoFocus
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              F1
            </kbd>
          </div>
        </div>

        {/* Multi-Unit Filter Pills */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-elevated/60 p-0.5">
            {(['COMBINED', 'EDUFLEX', 'CYBERCORE'] as ActiveBusinessContext[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => {
                  setUnitFilter(u);
                  setCategoryFilter('ALL');
                }}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  unitFilter === u
                    ? 'bg-[var(--accent-primary)] text-white'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {u === 'COMBINED' ? 'All Shops' : u}
              </button>
            ))}
          </div>
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <Barcode className="h-3.5 w-3.5" strokeWidth={1.75} />
            Enter scans exact code
          </span>
        </div>

        {/* Category Pills */}
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                categoryFilter === cat
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-foreground'
                  : 'border-border bg-elevated/40 text-muted-foreground hover:text-foreground'
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Product Tiles */}
        <div className="mt-2.5 grid flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 content-start">
          {filteredProducts.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed border-border p-8 text-center">
              <ShoppingBag className="mb-2 h-7 w-7 text-muted-foreground/40" strokeWidth={1.5} />
              <p className="text-xs font-medium text-muted-foreground">
                {physicalProducts.length === 0
                  ? 'No products added yet. Add your inventory items to start selling.'
                  : 'No products match the current search or filter.'}
              </p>
              {physicalProducts.length === 0 && (
                <Button
                  type="button"
                  size="sm"
                  className="mt-3"
                  onClick={() => setQuickAddProductOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add First Product (F2)
                </Button>
              )}
            </div>
          ) : (
            filteredProducts.map((product) => {
            const isEdu = product.business_unit === 'EDUFLEX';
            const outOfStock = product.stock_qty <= 0;
            const lowStock =
              product.stock_qty > 0 && product.stock_qty <= product.min_stock_alert;

            return (
              <motion.button
                key={product.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => handleSelectProduct(product)}
                className={cn(
                  'flex flex-col justify-between rounded-xl border p-3 text-left transition-colors',
                  outOfStock
                    ? 'border-red-500/20 bg-elevated/20 opacity-60'
                    : 'border-border bg-elevated/60 hover:border-[var(--accent-primary)]/50 hover:bg-elevated'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <Badge variant={isEdu ? 'success' : 'cyber'} className="text-[10px]">
                    {product.business_unit}
                  </Badge>
                  {product.has_serial && (
                    <Badge variant="outline" className="text-[10px] font-mono">
                      <Smartphone className="h-2.5 w-2.5" strokeWidth={1.75} />
                      IMEI
                    </Badge>
                  )}
                </div>

                <p className="mt-2 text-xs font-semibold leading-snug text-foreground line-clamp-2">
                  {product.name}
                </p>

                <div className="mt-2.5 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-foreground tabular-nums">
                    {formatLKR(product.selling_price)}
                  </span>
                  <span
                    className={cn(
                      'font-mono text-[11px] font-medium tabular-nums',
                      outOfStock
                        ? 'text-red-400'
                        : lowStock
                        ? 'text-amber-400'
                        : 'text-muted-foreground'
                    )}
                  >
                    {outOfStock ? 'Out' : `Qty: ${product.stock_qty}`}
                  </span>
                  </div>
                </motion.button>
              );
            })
          )}
        </div>
      </div>

      {/* COLUMN 2: Quick Services + Reload & Utility Bill Mini-Form */}
      <div className="flex flex-col gap-4 xl:col-span-4 min-h-0 overflow-y-auto">
        <QuickServicePanel
          services={serviceProducts}
          onAddService={handleAddService}
        />
        <ReloadBillCounter
          wallets={wallets}
          selectedCustomer={selectedCustomer}
          phoneInputRef={reloadPhoneRef}
        />
      </div>

      {/* COLUMN 3: Unified Cart & Instant Checkout */}
      <div className="flex flex-col rounded-xl border border-border bg-card p-3.5 xl:col-span-4 min-h-0">
        {/* Customer Selector Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[var(--accent-primary)]" strokeWidth={1.75} />
            <h3 className="text-sm font-semibold text-foreground">Unified Invoice</h3>
            <Badge variant="secondary" className="font-mono">
              {items.length}
            </Badge>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-[11px] font-medium text-muted-foreground hover:text-red-400"
            >
              Clear All
            </button>
          )}
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <div className="flex-1">
            <Select
              value={selectedCustomerId ?? 'WALK_IN'}
              onValueChange={(val) => setCustomerId(val === 'WALK_IN' ? null : val)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Walk-in Customer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="WALK_IN">Walk-in Customer (Cash/Card)</SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                    {c.credit_balance > 0 ? ` — Due ${formatLKR(c.credit_balance)}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            title="New Customer"
            onClick={() => setNewCustModalOpen(true)}
          >
            <UserPlus className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </div>

        {/* Cart Line Items */}
        <div className="mt-3 min-h-[220px] flex-1 space-y-2 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border p-6 text-center">
              <ShoppingBag className="h-7 w-7 text-muted-foreground/50 mb-2" strokeWidth={1.5} />
              <p className="text-xs font-medium text-muted-foreground">
                Cart is empty. Mix Eduflex books, printouts, reloads, bills & Cybercore gear in one bill.
              </p>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {items.map((line) => {
                const calc = calculateCartLine(line);
                const isEdu = line.business_unit === 'EDUFLEX';
                const canEditQty =
                  (line.line_type === 'PRODUCT' || line.line_type === 'SERVICE') &&
                  !line.has_serial;

                return (
                  <motion.div
                    key={line.cart_id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.14 }}
                    className={cn(
                      'rounded-xl border p-2.5 transition-colors',
                      calc.isBelowCost
                        ? 'border-red-500/60 bg-red-500/10'
                        : 'border-border bg-elevated/50'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <Badge variant={isEdu ? 'success' : 'cyber'} className="text-[10px]">
                            {line.business_unit}
                          </Badge>
                          <Badge variant="outline" className="text-[10px]">
                            {line.line_type}
                          </Badge>
                          {calc.isBelowCost && (
                            <Badge variant="destructive" className="text-[10px] font-semibold">
                              <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                              Below Cost Warning
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-foreground leading-snug">
                          {line.description}
                        </p>
                        {line.reference_no && (
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground truncate">
                            Ref: {line.reference_no}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(line.cart_id)}
                        className="rounded p-1 text-muted-foreground hover:bg-red-500/15 hover:text-red-400"
                        title="Remove line item"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      {canEditQty ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateItemQty(line.cart_id, line.qty - 1)}
                            className="flex h-6 w-6 items-center justify-center rounded border border-border bg-card hover:bg-accent"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateItemQty(line.cart_id, line.qty + 1)}
                            className="flex h-6 w-6 items-center justify-center rounded border border-border bg-card hover:bg-accent"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      ) : line.has_serial ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const prod = products.find((p) => p.id === line.product_id);
                            if (prod) {
                              setEditingCartSerialLineId(line.cart_id);
                              setSerialPickerProduct(prod);
                            }
                          }}
                          className="h-6 px-2 text-[11px]"
                        >
                          {line.qty} IMEI(s)
                        </Button>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">
                          {line.line_type === 'BILL_PAY'
                            ? `Fee: ${formatLKR(line.service_fee)}`
                            : `Comm: ${line.commission_percent}%`}
                        </span>
                      )}

                      {/* Item Discount Input for Product/Service */}
                      {(line.line_type === 'PRODUCT' || line.line_type === 'SERVICE') && (
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-muted-foreground">Disc:</span>
                          <input
                            type="number"
                            min={0}
                            step="10"
                            value={line.item_discount || ''}
                            onChange={(e) =>
                              updateItemDiscount(
                                line.cart_id,
                                Number.parseFloat(e.target.value || '0')
                              )
                            }
                            placeholder="0"
                            className="h-6 w-16 rounded border border-input bg-card px-1.5 text-right font-mono text-[11px] text-foreground focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
                          />
                        </div>
                      )}

                      <div className="text-right">
                        <p className="font-mono text-xs font-bold text-foreground tabular-nums">
                          {formatLKR(calc.customerPayable)}
                        </p>
                        <p
                          className={cn(
                            'font-mono text-[10px] tabular-nums',
                            calc.lineProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                          )}
                        >
                          Profit: {formatLKR(calc.lineProfit)}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {/* Cart Totals & Checkout Trigger */}
        <div className="mt-3 space-y-2 border-t border-border pt-3">
          {cartTotals.hasBelowCostItems && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/50 bg-red-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-red-400">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>Below Cost Warning: Check discounted line items before checkout.</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
            <div className="rounded-lg bg-elevated/50 px-2.5 py-1.5">
              <span>Eduflex Split: </span>
              <strong className="font-mono text-emerald-400 tabular-nums">
                {formatLKR(cartTotals.eduflexRevenue)}
              </strong>
            </div>
            <div className="rounded-lg bg-elevated/50 px-2.5 py-1.5 text-right">
              <span>Cybercore Split: </span>
              <strong className="font-mono text-cyan-400 tabular-nums">
                {formatLKR(cartTotals.cybercoreRevenue)}
              </strong>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Invoice Discount (LKR)</span>
            <input
              type="number"
              min={0}
              step="10"
              value={invoiceDiscount || ''}
              onChange={(e) =>
                setInvoiceDiscount(Number.parseFloat(e.target.value || '0'))
              }
              placeholder="0.00"
              className="h-7 w-28 rounded-md border border-input bg-elevated px-2 text-right font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">True Net Profit</span>
            <span
              className={cn(
                'font-mono font-semibold tabular-nums',
                cartTotals.totalProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
              )}
            >
              {formatLKR(cartTotals.totalProfit)}
            </span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-sm font-semibold text-foreground">Total Payable</span>
            <span className="font-mono text-xl font-bold text-foreground tabular-nums">
              {formatLKR(cartTotals.totalAmount)}
            </span>
          </div>

          <Button
            size="lg"
            className="w-full"
            disabled={items.length === 0}
            onClick={() => setCheckoutModalOpen(true)}
          >
            <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
            <span>Checkout & Print Receipt</span>
            <kbd className="ml-1 rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px]">
              F9
            </kbd>
          </Button>
        </div>
      </div>

      {/* Serial / IMEI Picker Modal */}
      <SerialPickerDialog
        open={Boolean(serialPickerProduct)}
        onOpenChange={(open) => {
          if (!open) {
            setSerialPickerProduct(null);
            setEditingCartSerialLineId(null);
          }
        }}
        product={serialPickerProduct}
        availableSerials={availableSerialsForPicker}
        initialSelectedIds={
          editingCartSerialLineId
            ? items.find((l) => l.cart_id === editingCartSerialLineId)
                ?.selected_serial_ids ?? []
            : []
        }
        onConfirm={(selected: ProductSerial[]) => {
          if (editingCartSerialLineId) {
            setItemSerials(editingCartSerialLineId, selected);
          } else if (serialPickerProduct) {
            addProductOrService(serialPickerProduct, selected);
          }
        }}
      />

      {/* Checkout Modal */}
      <CheckoutModal
        open={checkoutModalOpen}
        onOpenChange={setCheckoutModalOpen}
        totalAmount={cartTotals.totalAmount}
        totalProfit={cartTotals.totalProfit}
        paymentMethod={paymentMethod}
        onPaymentMethodChange={setPaymentMethod}
        selectedCustomer={selectedCustomer}
        paidAmountInput={paidAmountInput}
        onPaidAmountChange={setPaidAmountInput}
        isSubmitting={checkoutMutation.isPending}
        onConfirm={handleCompleteCheckout}
      />

      {/* Quick Create Customer Modal */}
      <Dialog open={newCustModalOpen} onOpenChange={setNewCustModalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New Customer Profile</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleQuickCreateCustomer} className="mt-3 space-y-3">
            <div>
              <Label className="mb-1 block">Full Name</Label>
              <Input
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="e.g., Kamal Perera"
                required
              />
            </div>
            <div>
              <Label className="mb-1 block">Mobile Phone</Label>
              <Input
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                placeholder="0771234567"
                className="font-mono"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewCustModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createCustomerMutation.isPending}>
                Save Customer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
