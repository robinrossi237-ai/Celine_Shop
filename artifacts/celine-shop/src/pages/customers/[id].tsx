import { useLocation, useParams } from "wouter";
import { useGetCustomer, useDeleteCustomer, getGetCustomerQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { ArrowLeft, UserCircle, Phone, MessageCircle, Edit, Trash2 } from "lucide-react";

export default function CustomerDetail() {
  const params = useParams();
  const id = Number(params.id);
  const [, setLocation] = useLocation();

  const { data: customer, isLoading } = useGetCustomer(id, { query: { enabled: !!id, queryKey: getGetCustomerQueryKey(id) } });
  const delMut = useDeleteCustomer();

  if (isLoading) return <div className="p-8">Chargement...</div>;
  if (!customer) return <div className="p-8">Client introuvable</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pb-12">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation('/customers')} className="rounded-full bg-background border">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h2 className="text-3xl font-serif font-bold text-foreground">Profil Client</h2>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2">
            <Edit className="w-4 h-4" /> Modifier
          </Button>
          <Button variant="destructive" size="icon" onClick={() => {
            if(confirm("Supprimer ce client ?")) {
              delMut.mutate({ id }, { onSuccess: () => setLocation('/customers') });
            }
          }}>
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Info Card */}
        <div className="md:col-span-1 bg-card border rounded-xl p-6 shadow-sm flex flex-col items-center text-center space-y-4">
          <div className="w-24 h-24 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2">
            <UserCircle className="w-12 h-12" />
          </div>
          <h3 className="font-serif text-2xl font-bold">{customer.name}</h3>
          <p className="text-xs text-muted-foreground uppercase tracking-widest">
            Client depuis {new Date(customer.createdAt).getFullYear()}
          </p>
          
          <div className="w-full pt-4 space-y-3 border-t mt-4 text-sm text-left">
            {customer.phone && (
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-muted-foreground" />
                <span>{customer.phone}</span>
              </div>
            )}
            {customer.whatsapp && (
              <div className="flex items-center gap-3 text-green-600">
                <MessageCircle className="w-4 h-4" />
                <span>{customer.whatsapp}</span>
              </div>
            )}
            {customer.notes && (
              <div className="p-3 bg-muted/30 rounded-lg text-muted-foreground mt-4 italic">
                "{customer.notes}"
              </div>
            )}
          </div>
        </div>

        {/* Stats & History */}
        <div className="md:col-span-2 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-card border rounded-xl p-6 shadow-sm">
              <p className="text-sm text-muted-foreground mb-1">Total Achats</p>
              <p className="text-3xl font-serif font-bold">{customer.totalPurchases || 0}</p>
            </div>
            <div className="bg-card border rounded-xl p-6 shadow-sm">
              <p className="text-sm text-muted-foreground mb-1">Total Dépensé</p>
              <p className="text-3xl font-serif font-bold text-primary">{formatCurrency(customer.totalSpent || 0)}</p>
            </div>
          </div>

          <div className="bg-card border rounded-xl p-6 shadow-sm">
            <h4 className="font-serif text-lg font-bold border-b pb-4 mb-4">Achats Récents</h4>
            {customer.recentSales && customer.recentSales.length > 0 ? (
              <div className="space-y-4">
                {customer.recentSales.map((sale) => (
                  <div key={sale.id} className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-sm">{sale.productName}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(sale.soldAt).toLocaleDateString('fr-FR')} • {sale.quantity} pièces
                      </p>
                    </div>
                    <div className="font-medium">
                      {formatCurrency(sale.total)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-4">Aucun achat enregistré.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
