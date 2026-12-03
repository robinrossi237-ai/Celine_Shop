import { useState } from "react";
import { Link } from "wouter";
import { useGetSales } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar, ReceiptText, ChevronRight } from "lucide-react";

export default function Sales() {
  const [page, setPage] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data, isLoading } = useGetSales({ 
    page, 
    limit: 15,
    startDate: startDate || undefined,
    endDate: endDate || undefined
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-serif font-bold text-foreground">Historique des Ventes</h2>
          <p className="text-muted-foreground mt-1">Consultez toutes les transactions réalisées.</p>
        </div>
        <Link href="/sales/today" className="inline-flex items-center gap-2 rounded-md border bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent">
          Ventes du jour
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 bg-card p-4 rounded-xl border shadow-sm">
        <div className="flex items-center gap-2 flex-1">
          <Calendar className="w-4 h-4 text-muted-foreground" />
          <Input 
            type="date" 
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
            className="w-auto"
          />
          <span className="text-muted-foreground">à</span>
          <Input 
            type="date" 
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
            className="w-auto"
          />
        </div>
        {(startDate || endDate) && (
          <Button variant="ghost" onClick={() => { setStartDate(""); setEndDate(""); setPage(1); }}>
            Effacer
          </Button>
        )}
      </div>

      <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead>Date & Heure</TableHead>
              <TableHead>Réf. Vente</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Articles</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="h-32 text-center">Chargement...</TableCell></TableRow>
            ) : data?.sales.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-64 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <ReceiptText className="w-12 h-12 mb-2 opacity-20" />
                    <p>Aucune vente trouvée pour cette période</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              data?.sales.map(sale => (
                <TableRow key={sale.id} className="cursor-pointer group">
                  <TableCell className="font-medium">
                    {new Date(sale.soldAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                    <span className="text-muted-foreground ml-2 text-xs">
                      {new Date(sale.soldAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">#SL-{sale.id.toString().padStart(5, '0')}</TableCell>
                  <TableCell>{sale.customerName || "—"}</TableCell>
                  <TableCell>{sale.items.reduce((acc, it) => acc + it.quantity, 0)} pièces</TableCell>
                  <TableCell className="text-right font-bold text-primary">{formatCurrency(sale.total)}</TableCell>
                  <TableCell><Link href={`/sales/${sale.id}`}><ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-opacity" /></Link></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        
        {data && data.total > data.limit && (
          <div className="p-4 border-t flex justify-end gap-2 bg-muted/20">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
              Précédent
            </Button>
            <Button variant="outline" size="sm" disabled={page >= Math.ceil(data.total / data.limit)} onClick={() => setPage(p => p + 1)}>
              Suivant
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
