import { useState } from "react";
import { 
  useGetSalesReport, 
  useGetProductsReport, 
  useGetStockReport,
  GetSalesReportPeriod,
  GetProductsReportPeriod
} from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Package, TrendingUp } from "lucide-react";

export default function Reports() {
  const [tab, setTab] = useState<"ventes" | "produits" | "stock">("ventes");
  
  return (
    <div className="space-y-8 pb-12">
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        <h2 className="text-3xl font-serif font-bold text-foreground">Rapports & Analyses</h2>
        <p className="text-muted-foreground mt-1">Plongez dans les performances de votre boutique.</p>
      </div>

      <div className="flex gap-2 border-b border-border/50 animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: "80ms", animationFillMode: "both" }}>
        {[
          { id: "ventes", label: "Ventes", icon: TrendingUp },
          { id: "produits", label: "Produits", icon: Package },
          { id: "stock", label: "Inventaire", icon: BarChart3 },
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id 
                ? "border-primary text-primary" 
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="pt-2 animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: "160ms", animationFillMode: "both" }}>
        {tab === "ventes" && <VentesReport />}
        {tab === "produits" && <ProduitsReport />}
        {tab === "stock" && <StockReport />}
      </div>
    </div>
  );
}

function VentesReport() {
  const [period, setPeriod] = useState<GetSalesReportPeriod>("month");
  const { data, isLoading } = useGetSalesReport({ period });

  if (isLoading) return <div className="py-20 text-center text-muted-foreground">Calcul des données...</div>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <select 
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
          value={period}
          onChange={(e) => setPeriod(e.target.value as any)}
        >
          <option value="week">Cette Semaine</option>
          <option value="month">Ce Mois</option>
          <option value="year">Cette Année</option>
        </select>
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        <StatCard title="Transactions" value={data.totalSales.toString()} />
        <StatCard title="Chiffre d'Affaires" value={formatCurrency(data.totalRevenue)} />
        <StatCard title="Bénéfice Brut" value={formatCurrency(data.totalProfit)} highlight />
        <StatCard title="Panier Moyen" value={formatCurrency(data.avgOrderValue)} />
      </div>

      <Card className="border-border/50 shadow-sm">
        <CardHeader>
          <CardTitle className="font-serif">Évolution du Chiffre d'Affaires</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevRep" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tickFormatter={(val) => new Date(val).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })} fontSize={12} stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={(val) => `${val / 1000}k`} fontSize={12} stroke="hsl(var(--muted-foreground))" tickLine={false} axisLine={false} />
                <Tooltip formatter={(value: number) => formatCurrency(value)} />
                <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorRevRep)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ProduitsReport() {
  const [period, setPeriod] = useState<GetProductsReportPeriod>("month");
  const { data, isLoading } = useGetProductsReport({ period });

  if (isLoading) return <div className="py-20 text-center text-muted-foreground">Calcul des données...</div>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <select 
          className="h-9 rounded-md border border-input bg-card px-3 text-sm"
          value={period}
          onChange={(e) => setPeriod(e.target.value as any)}
        >
          <option value="week">Cette Semaine</option>
          <option value="month">Ce Mois</option>
          <option value="year">Cette Année</option>
          <option value="all">Tout le temps</option>
        </select>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <Card className="border-border/50 shadow-sm border-t-4 border-t-green-500">
          <CardHeader>
            <CardTitle className="font-serif text-green-700 dark:text-green-500">Top 5 - Succès</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produit</TableHead>
                  <TableHead className="text-right">Vendus</TableHead>
                  <TableHead className="text-right">CA</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topSellers.map(p => (
                  <TableRow key={p.productId}>
                    <TableCell className="font-medium">{p.productName}</TableCell>
                    <TableCell className="text-right">{p.totalSold}</TableCell>
                    <TableCell className="text-right text-primary">{formatCurrency(p.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm border-t-4 border-t-destructive">
          <CardHeader>
            <CardTitle className="font-serif text-destructive">Flops - À surveiller</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produit</TableHead>
                  <TableHead className="text-right">Vendus</TableHead>
                  <TableHead className="text-right">CA</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.worstSellers.map(p => (
                  <TableRow key={p.productId}>
                    <TableCell className="font-medium text-muted-foreground">{p.productName}</TableCell>
                    <TableCell className="text-right">{p.totalSold}</TableCell>
                    <TableCell className="text-right text-muted-foreground">{formatCurrency(p.revenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StockReport() {
  const { data, isLoading } = useGetStockReport();

  if (isLoading) return <div className="py-20 text-center text-muted-foreground">Calcul des données...</div>;
  if (!data) return null;

  return (
    <div className="space-y-8">
      <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Réf. Uniques" value={data.totalProducts.toString()} />
        <StatCard title="Pièces en stock" value={data.totalStock.toString()} />
        <StatCard title="Valeur du stock" value={formatCurrency(data.totalValue)} highlight />
        <StatCard title="Stock Bas" value={data.lowStockCount.toString()} alert={data.lowStockCount > 0} />
        <StatCard title="Ruptures" value={data.outOfStockCount.toString()} alert={data.outOfStockCount > 0} />
      </div>

      <Card className="border-border/50 shadow-sm">
        <CardHeader>
          <CardTitle className="font-serif">Répartition par Catégorie</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead>Catégorie</TableHead>
                <TableHead className="text-right">Modèles</TableHead>
                <TableHead className="text-right">Pièces</TableHead>
                <TableHead className="text-right">Valeur</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.byCategory.map(c => (
                <TableRow key={c.category}>
                  <TableCell className="font-medium">{c.category}</TableCell>
                  <TableCell className="text-right">{c.productCount}</TableCell>
                  <TableCell className="text-right">{c.totalStock}</TableCell>
                  <TableCell className="text-right font-medium text-primary">{formatCurrency(c.stockValue)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ title, value, highlight, alert }: { title: string, value: string, highlight?: boolean, alert?: boolean }) {
  return (
    <div className={`bg-card border rounded-xl p-6 shadow-sm ${alert ? 'border-destructive/50 bg-destructive/5' : ''}`}>
      <p className="text-sm text-muted-foreground mb-2">{title}</p>
      <p className={`text-2xl font-serif font-bold ${highlight ? 'text-primary' : alert ? 'text-destructive' : 'text-foreground'}`}>
        {value}
      </p>
    </div>
  );
}
