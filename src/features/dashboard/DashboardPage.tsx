import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Cpu,
  Printer,
  TrendingUp,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  useCustomersQuery,
  useExpensesQuery,
  useProductsQuery,
  useRepairsQuery,
  useSalesQuery,
  useWalletsQuery,
} from '@/hooks/useErpData';
import { formatDateTimeSL, formatLKR } from '@/lib/formatters';
import { useBusinessStore } from '@/store/useBusinessStore';
import type { SaleWithItems } from '@/types/erp';

interface ChartTooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
}

function DarkChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-card/95 p-2.5 shadow-xl backdrop-blur-md text-xs">
      <p className="mb-1.5 font-semibold text-foreground">{label}</p>
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color ?? '#6366F1' }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-foreground tabular-nums">
            {formatLKR(Number(entry.value ?? 0))}
          </span>
        </div>
      ))}
    </div>
  );
}

export function DashboardPage({
  onPrintSale,
}: {
  onPrintSale: (sale: SaleWithItems) => void;
}) {
  const activeUnit = useBusinessStore((s) => s.activeUnit);
  const setActiveRoute = useBusinessStore((s) => s.setActiveRoute);

  const { data: sales = [] } = useSalesQuery();
  const { data: products = [] } = useProductsQuery();
  const { data: wallets = [] } = useWalletsQuery();
  const { data: repairs = [] } = useRepairsQuery();
  const { data: customers = [] } = useCustomersQuery();
  const { data: expenses = [] } = useExpensesQuery();

  const metrics = useMemo(() => {
    let eduflexRevenue = 0;
    let eduflexProfit = 0;
    let cybercoreRevenue = 0;
    let cybercoreProfit = 0;
    let passThroughFloat = 0;

    const byLineType = {
      PRODUCT: { revenue: 0, profit: 0 },
      SERVICE: { revenue: 0, profit: 0 },
      RELOAD: { revenue: 0, profit: 0 },
      BILL_PAY: { revenue: 0, profit: 0 },
    };

    const dailyMap = new Map<
      string,
      { day: string; eduflexProfit: number; cybercoreProfit: number; revenue: number }
    >();

    for (const sale of sales) {
      const dayKey = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Colombo',
      }).format(new Date(sale.created_at));
      const dayLabel = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Colombo',
        day: '2-digit',
        month: 'short',
      }).format(new Date(sale.created_at));

      const dayRow = dailyMap.get(dayKey) ?? {
        day: dayLabel,
        eduflexProfit: 0,
        cybercoreProfit: 0,
        revenue: 0,
      };

      for (const item of sale.items) {
        if (activeUnit !== 'COMBINED' && item.business_unit !== activeUnit) continue;

        const grossCash = item.unit_price * item.qty + item.service_fee;
        if (item.line_type === 'BILL_PAY') {
          passThroughFloat += item.unit_price * item.qty;
        }
        byLineType[item.line_type].revenue += grossCash;
        byLineType[item.line_type].profit += item.line_profit;

        if (item.business_unit === 'EDUFLEX') {
          eduflexRevenue += grossCash;
          eduflexProfit += item.line_profit;
          dayRow.eduflexProfit += item.line_profit;
        } else {
          cybercoreRevenue += grossCash;
          cybercoreProfit += item.line_profit;
          dayRow.cybercoreProfit += item.line_profit;
        }
        dayRow.revenue += grossCash;
      }

      dailyMap.set(dayKey, dayRow);
    }

    const totalRevenue = eduflexRevenue + cybercoreRevenue;
    const totalProfit = eduflexProfit + cybercoreProfit;
    const totalExpenses = expenses
      .filter(
        (e) =>
          activeUnit === 'COMBINED' ||
          e.business_unit === activeUnit ||
          e.business_unit === 'SHARED'
      )
      .reduce((sum, e) => sum + e.amount, 0);

    const chartData = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    const mixData = [
      { name: 'Products', Revenue: byLineType.PRODUCT.revenue, Profit: byLineType.PRODUCT.profit },
      { name: 'Copy/Print', Revenue: byLineType.SERVICE.revenue, Profit: byLineType.SERVICE.profit },
      { name: 'Reloads', Revenue: byLineType.RELOAD.revenue, Profit: byLineType.RELOAD.profit },
      { name: 'Utility Bills', Revenue: byLineType.BILL_PAY.revenue, Profit: byLineType.BILL_PAY.profit },
    ];

    return {
      eduflexRevenue,
      eduflexProfit,
      cybercoreRevenue,
      cybercoreProfit,
      passThroughFloat,
      totalRevenue,
      totalProfit,
      totalExpenses,
      chartData,
      mixData,
    };
  }, [activeUnit, expenses, sales]);

  const lowStockItems = useMemo(
    () =>
      products.filter(
        (p) =>
          p.is_active &&
          p.item_type === 'PHYSICAL' &&
          p.stock_qty <= p.min_stock_alert &&
          (activeUnit === 'COMBINED' || p.business_unit === activeUnit)
      ),
    [activeUnit, products]
  );

  const lowWallets = useMemo(
    () => wallets.filter((w) => w.current_balance < 3000),
    [wallets]
  );

  const activeRepairs = useMemo(
    () => repairs.filter((r) => r.status !== 'DELIVERED'),
    [repairs]
  );

  const totalCredit = useMemo(
    () => customers.reduce((sum, c) => sum + c.credit_balance, 0),
    [customers]
  );

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Gross Cash Turnover
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[var(--accent-primary)]" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold tabular-nums">
              {formatLKR(metrics.totalRevenue)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Includes {formatLKR(metrics.passThroughFloat)} pass-through utility float
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              True Net Gross Profit
            </CardTitle>
            <ArrowUpRight className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {formatLKR(metrics.totalProfit)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Operating Expenses: {formatLKR(metrics.totalExpenses)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Eduflex vs Cybercore Profit
            </CardTitle>
            <div className="flex gap-1">
              <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
              <Cpu className="h-3.5 w-3.5 text-cyan-400" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-emerald-400 font-medium">Eduflex Profit</span>
              <span className="font-mono font-bold tabular-nums">
                {formatLKR(metrics.eduflexProfit)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-cyan-400 font-medium">Cybercore Profit</span>
              <span className="font-mono font-bold tabular-nums">
                {formatLKR(metrics.cybercoreProfit)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Repairs & Credit Due (ණය)
            </CardTitle>
            <Wrench className="h-4 w-4 text-amber-400" />
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Active Repairs</span>
              <span className="font-mono font-bold text-cyan-400">
                {activeRepairs.length} jobs
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Customer Credit</span>
              <span className="font-mono font-bold text-amber-400 tabular-nums">
                {formatLKR(totalCredit)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              Eduflex vs Cybercore Net Profit Trend
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {sales.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-border text-center text-xs text-muted-foreground px-4">
                No sales recorded yet. Profit trends will appear after your first invoice.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.chartData}>
                  <defs>
                    <linearGradient id="eduGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="cybGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="day" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip content={<DarkChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="eduflexProfit"
                    name="Eduflex Profit"
                    stroke="#10B981"
                    strokeWidth={2}
                    fill="url(#eduGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cybercoreProfit"
                    name="Cybercore Profit"
                    stroke="#06B6D4"
                    strokeWidth={2}
                    fill="url(#cybGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              Cash Flow vs True Profit by Line Type
            </CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.mixData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip content={<DarkChartTooltip />} />
                <Bar dataKey="Revenue" fill="#6366F1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Profit" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Recent Invoices & Action Alerts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Recent Unified Invoices</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setActiveRoute('pos')}>
              Open POS [F1]
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {sales.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  No invoices recorded yet. Open POS [F1] to ring up your first sale.
                </p>
              ) : (
                sales.slice(0, 6).map((sale) => (
                  <div
                    key={sale.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs hover:bg-elevated/40"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-foreground">
                          {sale.invoice_no}
                        </span>
                        <Badge variant="outline">{sale.payment_method}</Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {sale.customer_name ?? 'Walk-in'} • {sale.items.length} item(s) •{' '}
                        {formatDateTimeSL(sale.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-mono font-bold tabular-nums">
                          {formatLKR(sale.total_amount)}
                        </p>
                        <p className="font-mono text-[11px] text-emerald-400 tabular-nums">
                          Profit: {formatLKR(sale.total_profit)}
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Print Thermal Receipt"
                        onClick={() => onPrintSale(sale)}
                      >
                        <Printer className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Operational Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {lowWallets.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5"
              >
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-amber-400" />
                  <div>
                    <p className="font-semibold text-foreground">{w.provider_name} Float Low</p>
                    <p className="font-mono text-[11px] text-amber-400">
                      {formatLKR(w.current_balance)}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveRoute('wallets')}
                >
                  Top-Up
                </Button>
              </div>
            ))}

            {lowStockItems.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-border bg-elevated/50 p-2.5"
              >
                <div className="min-w-0 pr-2">
                  <p className="truncate font-semibold text-foreground">{p.name}</p>
                  <p className="text-[11px] text-amber-400 font-mono">
                    Stock: {p.stock_qty} (Min {p.min_stock_alert})
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveRoute('inventory')}
                >
                  GRN
                </Button>
              </div>
            ))}

            {lowWallets.length === 0 && lowStockItems.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">
                {products.length === 0 && wallets.length === 0
                  ? 'Fresh workspace ready. Add products or float wallets to get started.'
                  : 'All stock & float levels are healthy.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
