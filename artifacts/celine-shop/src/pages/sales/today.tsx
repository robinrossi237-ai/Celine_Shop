import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { useGetSales } from "@workspace/api-client-react";
import { ArrowLeft, BadgeDollarSign, ChevronRight, Package, ReceiptText, ShoppingBag, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/api-client";
import { formatCurrency, toDateInputValue } from "@/lib/utils";
import { AppIcon } from "@/components/ui/app-icon";

type SavedClosure = {
  id: number;
  closureDate: string;
  salesCount: number;
  itemsSold: number;
  customerCount: number;
  theoreticalTotal: number;
  countedCash: number;
  difference: number;
  bestProductName: string | null;
  bestProductQuantity: number;
  notes: string | null;
  createdBy: number | null;
  savedAt: string;
};

function formatDayLabel(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export default function SalesToday() {
  const today = toDateInputValue();
  const [countedCash, setCountedCash] = useState("");
  const [notes, setNotes] = useState("");
  const [savedClosure, setSavedClosure] = useState<SavedClosure | null>(null);
  const [loadingClosure, setLoadingClosure] = useState(true);

  const { data, isLoading } = useGetSales({
    startDate: today,
    endDate: today,
    page: 1,
    limit: 200,
  });

  const sales = data?.sales ?? [];

  const summary = useMemo(() => {
    const revenue = sales.reduce((sum, sale) => sum + Number(sale.total ?? 0), 0);
    const items = sales.reduce((sum, sale) => sum + sale.items.reduce((acc, item) => acc + item.quantity, 0), 0);
    const customers = new Set(sales.map((sale) => sale.customerName ?? "Client anonyme"));
    const perProduct = new Map<string, number>();

    for (const sale of sales) {
      for (const item of sale.items) {
        const key = item.productName || "Article";
        perProduct.set(key, (perProduct.get(key) ?? 0) + item.quantity);
      }
    }

    const best = [...perProduct.entries()].sort((a, b) => b[1] - a[1])[0];

    return {
      revenue,
      items,
      tickets: sales.length,
      customers: customers.size,
      average: sales.length ? revenue / sales.length : 0,
      best: best ? { name: best[0], quantity: best[1] } : null,
    };
  }, [sales]);

  const counted = Number(countedCash || 0);
  const difference = counted - summary.revenue;

  useEffect(() => {
    let alive = true;
    setLoadingClosure(true);

    apiClient<{ closure: SavedClosure }>(`/sales/daily-closures/${today}`)
      .then((result) => {
        if (!alive) return;
        setSavedClosure(result.closure);
        setCountedCash(result.closure.countedCash.toString());
        setNotes(result.closure.notes ?? "");
      })
      .catch(() => {
        if (!alive) return;
        setSavedClosure(null);
      })
      .finally(() => {
        if (alive) setLoadingClosure(false);
      });

    return () => {
      alive = false;
    };
  }, [today]);

  const saveClosure = async () => {
    try {
      const result = await apiClient<{ closure: SavedClosure }>("/sales/daily-closures", {
        method: "POST",
        body: JSON.stringify({
          date: today,
          countedCash: counted,
          notes,
        }),
      });

      setSavedClosure(result.closure);
      toast({
        title: "Relevé enregistré",
        description: "La clôture du jour a été sauvegardée dans la base de données.",
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Enregistrement impossible",
        description: error instanceof Error ? error.message : "La clôture n'a pas pu être sauvegardée.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-300">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <Link href="/sales" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Retour aux ventes
          </Link>
          <div>
            <h2 className="text-3xl font-serif font-bold text-foreground">Ventes du jour</h2>
            <p className="mt-1 text-muted-foreground">{formatDayLabel(today)} — résumé complet de la journée.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/sales/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
          >
            <BadgeDollarSign className="h-4 w-4" />
            Nouvelle vente
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard title="Tickets" value={summary.tickets.toString()} icon={ReceiptText} />
        <MetricCard title="Montant du jour" value={formatCurrency(summary.revenue)} icon={BadgeDollarSign} highlight />
        <MetricCard title="Articles vendus" value={summary.items.toString()} icon={ShoppingBag} />
        <MetricCard title="Clients" value={summary.customers.toString()} icon={Users} />
        <MetricCard title="Panier moyen" value={formatCurrency(summary.average)} icon={Package} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="border-b border-border/30 bg-muted/20 pb-4">
            <CardTitle className="text-lg font-serif">Ventes enregistrées aujourd’hui</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="py-16 text-center text-muted-foreground">Chargement...</div>
            ) : sales.length > 0 ? (
              <div className="space-y-3">
                {sales.map((sale) => (
                  <Link
                    key={sale.id}
                    href={`/sales/${sale.id}`}
                    className="flex items-center justify-between rounded-2xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">
                        #{sale.id.toString().padStart(5, "0")} · {sale.customerName || "Client anonyme"}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {new Date(sale.soldAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} ·{" "}
                        {sale.items.reduce((sum, item) => sum + item.quantity, 0)} article(s)
                      </p>
                      <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">
                        {sale.items.map((item) => `${item.productName} × ${item.quantity}`).join(" • ")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-primary">{formatCurrency(sale.total)}</p>
                      <ChevronRight className="ml-auto mt-2 h-4 w-4 text-muted-foreground" />
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-16 text-center text-muted-foreground">
                <ReceiptText className="mx-auto mb-3 h-12 w-12 opacity-20" />
                Aucune vente aujourd’hui
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/50 shadow-sm">
          <CardHeader className="border-b border-border/30 bg-primary/5 pb-4">
            <CardTitle className="text-lg font-serif text-primary">Clôture quotidienne</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 pt-4">
            <div className="space-y-3 rounded-2xl border bg-muted/20 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Total théorique</span>
                <span className="font-semibold">{formatCurrency(summary.revenue)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Montant compté</span>
                <Input type="number" min="0" className="w-36 text-right" value={countedCash} onChange={(e) => setCountedCash(e.target.value)} placeholder="0" />
              </div>
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span className="font-medium">Écart de caisse</span>
                <span className={`font-semibold ${difference === 0 ? "text-emerald-600" : difference > 0 ? "text-blue-600" : "text-destructive"}`}>
                  {formatCurrency(difference)}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border p-4">
              <p className="text-sm font-medium text-muted-foreground">Meilleur article du jour</p>
              <p className="mt-1 text-lg font-semibold">{summary.best?.name ?? "—"}</p>
              <p className="text-sm text-muted-foreground">{summary.best ? `${summary.best.quantity} pièce(s) vendue(s)` : "Aucune donnée"}</p>
            </div>

            <div className="rounded-2xl border p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-muted-foreground">Note de clôture</p>
                <p className="text-xs text-muted-foreground">
                  {loadingClosure
                    ? "Chargement..."
                    : savedClosure
                      ? `Dernière sauvegarde: ${new Date(savedClosure.savedAt).toLocaleString("fr-FR")}`
                      : "Aucune clôture enregistrée"}
                </p>
              </div>
              <textarea
                className="mt-2 min-h-28 w-full rounded-md border bg-background p-3 text-sm"
                placeholder="Observations de fin de journée, écarts, retours, actions à suivre..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <Button className="mt-3 w-full gap-2" variant="outline" onClick={saveClosure}>
                Enregistrer le relevé
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MetricCard({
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
    <Card className={`overflow-hidden border-border/50 shadow-sm ${highlight ? "bg-primary/5" : ""}`}>
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className={`mt-2 text-2xl font-semibold ${highlight ? "text-primary" : "text-foreground"}`}>{value}</p>
        </div>
        <AppIcon icon={Icon} variant={highlight ? "soft" : "default"} className="p-2" />
      </CardContent>
    </Card>
  );
}
