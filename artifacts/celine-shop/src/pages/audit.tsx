import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, ClipboardList, Filter, History, Search } from "lucide-react";

type StockMovement = {
  id: number;
  variantId: number;
  saleId: number | null;
  productId: number;
  productName: string;
  category: string;
  color: string;
  size: string;
  type: "receive" | "adjustment" | "sale" | "return" | "cancellation";
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string | null;
  notes: string | null;
  createdByName: string | null;
  createdAt: string;
};

type AuditEvent = {
  id: number;
  entityType: string;
  entityId: number | null;
  action: string;
  beforeData: unknown;
  afterData: unknown;
  createdBy: number | null;
  createdByName: string | null;
  createdAt: string;
};

function typeLabel(type: StockMovement["type"]) {
  switch (type) {
    case "receive":
      return { label: "Réception", className: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" };
    case "adjustment":
      return { label: "Ajustement", className: "bg-amber-500/10 text-amber-700 border-amber-500/20" };
    case "return":
      return { label: "Retour", className: "bg-blue-500/10 text-blue-700 border-blue-500/20" };
    case "cancellation":
      return { label: "Annulation", className: "bg-slate-500/10 text-slate-700 border-slate-500/20" };
    case "sale":
    default:
      return { label: "Vente", className: "bg-destructive/10 text-destructive border-destructive/20" };
  }
}

function auditLabel(action: string) {
  const normalized = action.toLowerCase();
  if (normalized.includes("create")) return { label: "Création", className: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" };
  if (normalized.includes("update")) return { label: "Modification", className: "bg-amber-500/10 text-amber-700 border-amber-500/20" };
  if (normalized.includes("delete")) return { label: "Suppression", className: "bg-destructive/10 text-destructive border-destructive/20" };
  if (normalized.includes("cancel")) return { label: "Annulation", className: "bg-slate-500/10 text-slate-700 border-slate-500/20" };
  if (normalized.includes("return")) return { label: "Retour", className: "bg-blue-500/10 text-blue-700 border-blue-500/20" };
  return { label: action, className: "bg-secondary text-secondary-foreground" };
}

export default function AuditTrailPage() {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"all" | StockMovement["type"]>("all");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditType, setAuditType] = useState("all");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [rows, events] = await Promise.all([
        apiClient<StockMovement[]>(`/stock-movements?limit=300`),
        apiClient<AuditEvent[]>(`/audit-events`),
      ]);
      setMovements(rows);
      setAuditEvents(events);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((row) => {
      if (type !== "all" && row.type !== type) return false;
      if (!q) return true;
      return [
        row.productName,
        row.category,
        row.color,
        row.size,
        row.reason,
        row.notes,
        row.createdByName,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [movements, search, type]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditEvents.filter((row) => {
      if (auditType !== "all" && row.entityType !== auditType) return false;
      if (!q) return true;
      return [row.entityType, row.action, row.createdByName, row.entityId, JSON.stringify(row.afterData), JSON.stringify(row.beforeData)]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [auditEvents, auditSearch, auditType]);

  const stats = useMemo(() => {
    const receives = movements.filter((row) => row.type === "receive").length;
    const adjustments = movements.filter((row) => row.type === "adjustment").length;
    const returns = movements.filter((row) => row.type === "return").length;
    const sales = movements.filter((row) => row.type === "sale").length;
    return { receives, adjustments, returns, sales, total: movements.length, auditTotal: auditEvents.length };
  }, [movements, auditEvents]);

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-3xl font-serif font-bold text-foreground">Audit trail</h2>
          <p className="text-muted-foreground mt-1">Journal complet des actions métier et des mouvements de stock.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/inventory" className="inline-flex items-center gap-2 rounded-md border bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent">
            <ClipboardList className="h-4 w-4" />
            Inventaire
          </Link>
          <Link href="/reports" className="inline-flex items-center gap-2 rounded-md border bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent">
            <ArrowRight className="h-4 w-4" />
            Rapports
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <MiniStat title="Mouvements" value={stats.total.toString()} />
        <MiniStat title="Réceptions" value={stats.receives.toString()} />
        <MiniStat title="Ajustements" value={stats.adjustments.toString()} />
        <MiniStat title="Retours" value={stats.returns.toString()} />
        <MiniStat title="Audit global" value={stats.auditTotal.toString()} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Journal métier</CardTitle>
          <CardDescription>Historique complet des créations, modifications, suppressions, ventes et retours.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} className="pl-9" placeholder="Rechercher dans l'audit..." />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <select
              value={auditType}
              onChange={(e) => setAuditType(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm"
            >
              <option value="all">Tous les objets</option>
              <option value="product">Produits</option>
              <option value="sale">Ventes</option>
              <option value="customer">Clients</option>
              <option value="supplier">Fournisseurs</option>
            </select>
          </div>
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            Actualiser
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Événements d'audit
          </CardTitle>
          <CardDescription>Chaque action importante enregistrée dans le système.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="max-h-[55vh] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/95 backdrop-blur">
                <tr className="text-left">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Objet</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Détails</th>
                  <th className="px-4 py-3">Utilisateur</th>
                </tr>
              </thead>
              <tbody>
                {filteredAudit.map((row) => {
                  const meta = auditLabel(row.action);
                  return (
                    <tr key={row.id} className="border-t align-top hover:bg-muted/50">
                      <td className="px-4 py-3 whitespace-nowrap">{new Date(row.createdAt).toLocaleString("fr-FR")}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{row.entityType}</div>
                        <div className="text-xs text-muted-foreground">ID: {row.entityId ?? "—"}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={meta.className}>
                          {meta.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs text-muted-foreground line-clamp-3">
                          {row.afterData ? JSON.stringify(row.afterData) : row.beforeData ? JSON.stringify(row.beforeData) : "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3">{row.createdByName || "Système"}</td>
                    </tr>
                  );
                })}
                {!loading && filteredAudit.length === 0 && (
                  <tr>
                    <td className="px-4 py-12 text-center text-muted-foreground" colSpan={5}>
                      Aucun événement ne correspond à ce filtre.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Journal d'inventaire</CardTitle>
          <CardDescription>Réceptions, ajustements, ventes, retours et annulations de stock.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" placeholder="Rechercher dans le stock..." />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm"
            >
              <option value="all">Tous les types</option>
              <option value="receive">Réceptions</option>
              <option value="adjustment">Ajustements</option>
              <option value="sale">Ventes</option>
              <option value="return">Retours</option>
              <option value="cancellation">Annulations</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Mouvements de stock
          </CardTitle>
          <CardDescription>Chaque ligne raconte une modification précise du stock.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="max-h-[75vh] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/95 backdrop-blur">
                <tr className="text-left">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Produit</th>
                  <th className="px-4 py-3">Variante</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Variation</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3">Motif</th>
                  <th className="px-4 py-3">Opérateur</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const meta = typeLabel(row.type);
                  return (
                    <tr key={row.id} className="border-t align-top hover:bg-muted/50">
                      <td className="px-4 py-3 whitespace-nowrap">{new Date(row.createdAt).toLocaleString("fr-FR")}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{row.productName}</div>
                        <div className="text-xs text-muted-foreground">                        {row.category}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{row.color}</div>
                        <div className="text-xs text-muted-foreground">{row.size}</div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={meta.className}>
                          {meta.label}
                        </Badge>
                      </td>
                      <td className={`px-4 py-3 text-right font-medium ${row.quantityChange > 0 ? "text-emerald-600" : "text-destructive"}`}>
                        {row.quantityChange > 0 ? "+" : ""}
                        {row.quantityChange}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-medium">{row.quantityBefore}</span>
                        <span className="px-1 text-muted-foreground">→</span>
                        <span className="font-medium">{row.quantityAfter}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{row.reason || "—"}</div>
                        {row.notes ? <div className="text-xs text-muted-foreground">{row.notes}</div> : null}
                      </td>
                      <td className="px-4 py-3">
                        {row.createdByName || "Système"}
                        {row.saleId ? <div className="text-xs text-muted-foreground">Vente #{row.saleId}</div> : null}
                      </td>
                    </tr>
                  );
                })}
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td className="px-4 py-12 text-center text-muted-foreground" colSpan={8}>
                      Aucun mouvement ne correspond à ce filtre.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MiniStat({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-6">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="mt-2 text-2xl font-serif font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}
