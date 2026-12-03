import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Link } from "wouter";
import { useGetStockReport } from "@workspace/api-client-react";
import { Package2, RotateCcw, Search, ShieldAlert } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

type InventoryVariant = {
  id: number;
  productId: number;
  productName: string;
  category: string;
  color: string;
  size: string;
  quantity: number;
  purchasePrice: number;
  salePrice: number;
  stockValue: number;
  lowStock: boolean;
  outOfStock: boolean;
};

function badgeVariant(row: InventoryVariant) {
  if (row.outOfStock) return "destructive" as const;
  if (row.lowStock) return "outline" as const;
  return "secondary" as const;
}

export default function InventoryPage() {
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [variants, setVariants] = useState<InventoryVariant[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [receiveQuantity, setReceiveQuantity] = useState("1");
  const [receiveReason, setReceiveReason] = useState("Réception de stock");
  const [receiveNotes, setReceiveNotes] = useState("");
  const [adjustQuantity, setAdjustQuantity] = useState("-1");
  const [adjustReason, setAdjustReason] = useState("Ajustement manuel");
  const [adjustNotes, setAdjustNotes] = useState("");
  const { data: stockReport, refetch: refetchStockReport } = useGetStockReport();

  const selected = useMemo(
    () => variants.find((row) => row.id === selectedId) ?? null,
    [selectedId, variants],
  );

  async function load() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (lowStockOnly) params.set("lowStockOnly", "true");
      const query = params.toString();
      const rows = await apiClient<InventoryVariant[]>(query ? `/inventory/variants?${query}` : "/inventory/variants");
      setVariants(rows);
      setSelectedId((current) => {
        if (current && rows.some((row) => row.id === current)) return current;
        return rows[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, lowStockOnly]);

  async function submitReceive() {
    if (!selected) return;
    const quantity = Number(receiveQuantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setError("La réception exige une quantité positive entière.");
      return;
    }
    try {
      await apiClient(`/variants/${selected.id}/receive`, {
        method: "POST",
        body: JSON.stringify({
          quantity,
          reason: receiveReason,
          notes: receiveNotes || null,
        }),
      });
      setReceiveQuantity("1");
      setReceiveNotes("");
      await Promise.all([load(), refetchStockReport()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Réception impossible.");
    }
  }

  async function submitAdjustment() {
    if (!selected) return;
    const quantityChange = Number(adjustQuantity);
    if (!Number.isInteger(quantityChange) || quantityChange === 0) {
      setError("L'ajustement exige une variation entière non nulle.");
      return;
    }
    try {
      await apiClient(`/variants/${selected.id}/adjustments`, {
        method: "POST",
        body: JSON.stringify({
          quantityChange,
          reason: adjustReason,
          notes: adjustNotes || null,
        }),
      });
      setAdjustQuantity("-1");
      setAdjustNotes("");
      await Promise.all([load(), refetchStockReport()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ajustement impossible.");
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-3xl font-serif font-bold text-foreground">Inventaire</h2>
          <p className="text-muted-foreground mt-1">Contrôlez les quantités, les réceptions et les ajustements depuis un seul écran.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/reports" className="inline-flex items-center gap-2 rounded-md border bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent">
            Rapports
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard title="Articles" value={stockReport?.totalProducts?.toString() ?? "0"} icon={Package2} />
        <MetricCard title="Pièces" value={stockReport?.totalStock?.toString() ?? "0"} icon={Package2} />
        <MetricCard title="Valeur" value={formatCurrency(stockReport?.totalValue)} highlight />
        <MetricCard title="Stock bas" value={stockReport?.lowStockCount?.toString() ?? "0"} alert={(stockReport?.lowStockCount ?? 0) > 0} icon={ShieldAlert} />
        <MetricCard title="Ruptures" value={stockReport?.outOfStockCount?.toString() ?? "0"} alert={(stockReport?.outOfStockCount ?? 0) > 0} icon={RotateCcw} />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un produit, une couleur ou une taille..."
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => setLowStockOnly(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          Seulement stock bas
        </label>
        <Button variant="outline" onClick={() => void load()} disabled={loading}>
          Actualiser
        </Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Variantes</CardTitle>
            <CardDescription>La liste complète des déclinaisons et leurs niveaux de stock.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[70vh] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/95 backdrop-blur">
                  <tr className="text-left">
                    <th className="px-4 py-3">Produit</th>
                    <th className="px-4 py-3">Variante</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3 text-right">Valeur</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {variants.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedId(row.id)}
                      className={`cursor-pointer border-t transition-colors hover:bg-muted/50 ${selected?.id === row.id ? "bg-primary/5" : ""}`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium">{row.productName}</div>
                        <div className="text-xs text-muted-foreground">
                          {row.category}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{row.color}</div>
                        <div className="text-xs text-muted-foreground">{row.size}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant={badgeVariant(row)}>{row.quantity}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">{formatCurrency(row.stockValue)}</td>
                      <td className="px-4 py-3 text-right">
                        <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSelectedId(row.id); }}>
                          Gérer
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {!loading && variants.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">
                        Aucun résultat trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Mouvement rapide</CardTitle>
              <CardDescription>Réception et ajustement sur la variante sélectionnée.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {selected ? (
                <>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium">{selected.productName}</p>
                        <p className="text-sm text-muted-foreground">
                          {selected.category} · {selected.color} · {selected.size}
                        </p>
                      </div>
                      <Badge variant={badgeVariant(selected)}>{selected.quantity} en stock</Badge>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-lg border p-4">
                    <div>
                      <p className="font-medium">Réception de stock</p>
                      <p className="text-sm text-muted-foreground">Ajoute des pièces au stock avec une trace écrite.</p>
                    </div>
                    <div className="grid gap-3">
                      <Input
                        type="number"
                        min="1"
                        value={receiveQuantity}
                        onChange={(e) => setReceiveQuantity(e.target.value)}
                        placeholder="Quantité reçue"
                      />
                      <Input
                        value={receiveReason}
                        onChange={(e) => setReceiveReason(e.target.value)}
                        placeholder="Motif"
                      />
                      <Input
                        value={receiveNotes}
                        onChange={(e) => setReceiveNotes(e.target.value)}
                        placeholder="Notes"
                      />
                      <Button onClick={() => void submitReceive()}>Enregistrer la réception</Button>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-lg border p-4">
                    <div>
                      <p className="font-medium">Ajustement</p>
                      <p className="text-sm text-muted-foreground">Utilise un nombre négatif pour une sortie, positif pour une correction.</p>
                    </div>
                    <div className="grid gap-3">
                      <Input
                        type="number"
                        value={adjustQuantity}
                        onChange={(e) => setAdjustQuantity(e.target.value)}
                        placeholder="Variation (+/-)"
                      />
                      <Input
                        value={adjustReason}
                        onChange={(e) => setAdjustReason(e.target.value)}
                        placeholder="Motif"
                      />
                      <Input
                        value={adjustNotes}
                        onChange={(e) => setAdjustNotes(e.target.value)}
                        placeholder="Notes"
                      />
                      <Button variant="outline" onClick={() => void submitAdjustment()}>
                        Enregistrer l'ajustement
                      </Button>
                    </div>
                  </div>

                  <Button asChild variant="ghost" className="w-full justify-start">
                    <Link href={`/products/${selected.productId}`}>
                      Voir la fiche produit
                    </Link>
                  </Button>
                </>
              ) : (
                <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                  Sélectionnez une variante dans le tableau pour gérer son stock.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  title,
  value,
  highlight,
  alert,
  icon: Icon,
}: {
  title: string;
  value: string;
  highlight?: boolean;
  alert?: boolean;
  icon?: ComponentType<{ className?: string }>;
}) {
  return (
    <Card className={alert ? "border-destructive/40 bg-destructive/5" : ""}>
      <CardContent className="flex items-center justify-between p-6">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className={`mt-2 text-2xl font-serif font-bold ${highlight ? "text-primary" : alert ? "text-destructive" : ""}`}>
            {value}
          </p>
        </div>
        {Icon ? <Icon className={`h-5 w-5 ${alert ? "text-destructive" : "text-muted-foreground"}`} /> : null}
      </CardContent>
    </Card>
  );
}
