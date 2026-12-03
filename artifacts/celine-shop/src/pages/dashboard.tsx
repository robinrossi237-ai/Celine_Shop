import { 
  useGetDashboardStats, 
  useGetSalesChart, 
  useGetRecentSales,
  useGetLowStockProducts,
  useGetTopProducts,
  useGetSales
} from "@workspace/api-client-react";
import { formatCurrency, toDateInputValue } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, TrendingUp, AlertTriangle, Package, Users, Tag, ShoppingBag, Calendar, BadgeDollarSign, ChevronRight, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import { AppIcon } from "@/components/ui/app-icon";

export default function Dashboard() {
  const { data: stats } = useGetDashboardStats();
  const { data: chartData } = useGetSalesChart();
  const { data: recentSales } = useGetRecentSales();
  const { data: lowStock } = useGetLowStockProducts();
  const { data: topProducts } = useGetTopProducts();
  const today = toDateInputValue();
  const { data: todaySales } = useGetSales({ startDate: today, endDate: today, page: 1, limit: 200 });

  const todayRevenue = todaySales?.sales.reduce((sum, sale) => sum + Number(sale.total ?? 0), 0) ?? 0;
  const todayCount = todaySales?.sales.length ?? 0;
  const todayItems = todaySales?.sales.reduce((sum, sale) => sum + sale.items.reduce((acc, item) => acc + item.quantity, 0), 0) ?? 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-serif font-bold text-foreground">Bonjour.</h2>
          <p className="text-muted-foreground mt-1">Voici le résumé de votre boutique aujourd'hui.</p>
        </div>
        <Link href="/sales/new" className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 h-10 px-6">
          Nouvelle Vente
        </Link>
      </div>

      {/* Row 1: Revenue Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Revenu du jour" value={stats?.revenueToday} icon={TrendingUp} valueColor="text-foreground" />
        <StatCard title="Revenu cette semaine" value={stats?.revenueWeek} icon={ArrowUpRight} />
        <StatCard title="Revenu ce mois" value={stats?.revenueMonth} icon={Tag} />
        <StatCard title="Bénéfice ce mois" value={stats?.profitMonth} icon={TrendingUp} valueColor="text-primary" />
      </div>

      <Card className="border-border/50 shadow-sm overflow-hidden">
        <CardHeader className="border-b border-border/30 bg-muted/20 pb-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle className="text-lg font-serif flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                Résumé journalier
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Ventes enregistrées aujourd’hui et accès direct à la clôture.</p>
            </div>
            <Link href="/sales/today" className="inline-flex items-center gap-2 rounded-md border bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent">
              Ventes du jour
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 pt-6 md:grid-cols-3">
          <DailySummaryCard title="Tickets du jour" value={todayCount.toString()} icon={Calendar} />
          <DailySummaryCard title="Montant du jour" value={formatCurrency(todayRevenue)} icon={BadgeDollarSign} highlight />
          <DailySummaryCard title="Articles vendus" value={todayItems.toString()} icon={ShoppingBag} />
        </CardContent>
      </Card>

      {/* Row 2: Secondary Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Produits" value={stats?.totalProducts} isNumber icon={Package} />
        <StatCard title="Valeur du Stock" value={stats?.stockValue} icon={ShoppingBag} />
        <StatCard title="Alertes Stock" value={stats?.lowStockCount} isNumber icon={AlertTriangle} valueColor={stats?.lowStockCount ? "text-destructive" : "text-foreground"} />
        <StatCard title="Total Clients" value={stats?.totalCustomers} isNumber icon={Users} />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Chart */}
        <Card className="md:col-span-2 overflow-hidden border-border/50 shadow-sm">
          <CardHeader className="border-b border-border/30 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-serif">Aperçu des ventes (30 jours)</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-[300px] w-full">
              {chartData ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(val) => new Date(val).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis 
                      tickFormatter={(val) => `${val / 1000}k`}
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip 
                      formatter={(value: number) => formatCurrency(value)}
                      labelFormatter={(label) => new Date(label).toLocaleDateString('fr-FR')}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke="hsl(var(--primary))" 
                      strokeWidth={2}
                      fillOpacity={1} 
                      fill="url(#colorRevenue)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">Chargement...</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Sales */}
        <Card className="border-border/50 shadow-sm flex flex-col">
          <CardHeader className="border-b border-border/30 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-serif">Ventes Récentes</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 flex-1 overflow-y-auto">
            {recentSales && recentSales.length > 0 ? (
              <div className="space-y-4">
                {recentSales.map((sale) => (
                  <div key={sale.id} className="flex items-center justify-between border-b border-border/30 pb-3 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium text-sm line-clamp-1">{sale.productName}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{sale.variantLabel} • {new Date(sale.soldAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-sm">{formatCurrency(sale.total)}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Qté: {sale.quantity}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground text-sm">Aucune vente récente</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Top Products */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="border-b border-border/30 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-serif">Meilleures Ventes</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {topProducts && topProducts.length > 0 ? (
              <div className="space-y-4">
                {topProducts.slice(0, 5).map((prod, i) => (
                  <div key={prod.productId} className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded bg-muted flex-shrink-0 flex items-center justify-center overflow-hidden">
                      {prod.imageUrl ? (
                        <img src={prod.imageUrl} alt={prod.productName} className="w-full h-full object-cover" />
                      ) : (
                        <Package className="w-5 h-5 text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{prod.productName}</p>
                      <p className="text-xs text-muted-foreground">{prod.totalSold} vendus</p>
                    </div>
                    <div className="text-right font-medium text-sm">
                      {formatCurrency(prod.revenue)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground text-sm">Pas assez de données</div>
            )}
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="border-b border-border/30 bg-destructive/5 pb-4">
            <CardTitle className="text-lg font-serif text-destructive flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" /> Alertes Stock
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {lowStock && lowStock.length > 0 ? (
              <div className="space-y-4">
                {lowStock.slice(0, 5).map((item) => (
                  <div key={`${item.productId}-${item.variantLabel}`} className="flex items-center justify-between border-b border-border/30 pb-3 last:border-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-muted overflow-hidden shrink-0 flex items-center justify-center">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Package className="w-4 h-4 text-muted-foreground/50" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{item.productName}</p>
                        <p className="text-xs text-muted-foreground">{item.variantLabel}</p>
                      </div>
                    </div>
                    <div className={`px-2 py-1 rounded text-xs font-bold ${item.quantity === 0 ? 'bg-destructive/10 text-destructive' : 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'}`}>
                      {item.quantity} restants
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground text-sm">Aucun produit en rupture de stock</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ 
  title, 
  value, 
  icon: Icon, 
  isNumber = false,
  valueColor = "text-foreground" 
}: { 
  title: string; 
  value?: number; 
  icon: LucideIcon; 
  isNumber?: boolean;
  valueColor?: string;
}) {
  const displayValue = value === undefined 
    ? "..." 
    : isNumber 
      ? value 
      : formatCurrency(value);

  return (
    <Card className="border-border/50 shadow-sm overflow-hidden group">
      <div className="p-6 flex flex-col gap-2 relative">
        <div className="absolute -right-4 -top-4 w-16 h-16 rounded-full bg-primary/5 transition-transform group-hover:scale-150" />
        <div className="flex justify-between items-start mb-2">
          <p className="text-sm font-medium text-muted-foreground relative z-10">{title}</p>
          <AppIcon icon={Icon} variant="default" className="p-1 relative z-10" />
        </div>
        <h3 className={`text-2xl font-bold font-serif tracking-tight relative z-10 ${valueColor}`}>
          {displayValue}
        </h3>
      </div>
    </Card>
  );
}

function DailySummaryCard({
  title,
  value,
  icon: Icon,
  highlight = false,
}: {
  title: string;
  value: string;
  icon: LucideIcon;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${highlight ? "border-primary/20 bg-primary/5" : "border-border/50 bg-background"}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
          <p className={`mt-2 text-xl font-semibold ${highlight ? "text-primary" : "text-foreground"}`}>{value}</p>
        </div>
        <AppIcon icon={Icon} variant={highlight ? "soft" : "default"} className="p-2" />
      </div>
    </div>
  );
}
