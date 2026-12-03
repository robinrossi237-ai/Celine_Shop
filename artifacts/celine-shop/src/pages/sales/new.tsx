import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  getSearchProductsQueryKey,
  useCreateSale,
  useGetCustomers,
  useSearchProducts,
} from "@workspace/api-client-react";
import type { ProductSearchResult } from "@workspace/api-client-react";
import { BadgeDollarSign, Loader2, Package, Search, ShoppingBag, Trash2, UserPlus } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";

type CartItem = {
  variantId: number;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  maxStock: number;
  imageUrl?: string | null;
};

export default function PointOfSale() {
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [globalDiscount, setGlobalDiscount] = useState(0);
  const [customerId, setCustomerId] = useState<number | undefined>();

  const { data: searchResults } = useSearchProducts(
    { q: debouncedSearch, limit: 10 },
    { query: { enabled: debouncedSearch.length > 1, queryKey: getSearchProductsQueryKey({ q: debouncedSearch, limit: 10 }) } },
  );
  const { data: customers } = useGetCustomers({ limit: 100 });
  const createSaleMut = useCreateSale();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const addToCart = (product: ProductSearchResult, variant: any) => {
    const existing = cart.find((item) => item.variantId === variant.id);
    if (existing) {
      if (existing.quantity < variant.quantity) {
        setCart(cart.map((item) => (item.variantId === variant.id ? { ...item, quantity: item.quantity + 1 } : item)));
      }
    } else {
      setCart([
        ...cart,
        {
          variantId: variant.id,
          productName: product.name,
          variantLabel: `${variant.color} - ${variant.size}`,
          quantity: 1,
          unitPrice: product.salePrice,
          maxStock: variant.quantity,
          imageUrl: product.imageUrl,
        },
      ]);
    }
    setSearch("");
  };

  const updateQuantity = (variantId: number, qty: number) => {
    if (qty <= 0) return setCart(cart.filter((item) => item.variantId !== variantId));
    setCart(cart.map((item) => (item.variantId === variantId ? { ...item, quantity: Math.min(qty, item.maxStock) } : item)));
  };

  const subtotal = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const total = Math.max(0, subtotal - globalDiscount);

  const handleCheckout = () => {
    if (cart.length === 0) return;
    createSaleMut.mutate(
      {
        data: {
          customerId,
          discount: globalDiscount,
          items: cart.map((item) => ({ variantId: item.variantId, quantity: item.quantity, unitPrice: item.unitPrice })),
        },
      },
      {
        onSuccess: () => {
          toast({
            title: "Vente enregistrée",
            description: `Total ${formatCurrency(total)}.`,
            variant: "success",
          });
          setCart([]);
          setGlobalDiscount(0);
          setCustomerId(undefined);
        },
        onError: (error) => {
          toast({
            title: "Vente impossible",
            description: error instanceof Error ? error.message : "Une erreur est survenue.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-6 animate-in fade-in lg:flex-row">
      <div className="flex-1 overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="border-b bg-muted/20 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher un produit (nom ou référence)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-12 border-primary/20 pl-10 text-lg focus-visible:ring-primary"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-muted/5 p-4">
          {search.length < 2 ? (
            <div className="flex h-full flex-col items-center justify-center text-muted-foreground opacity-50">
              <ShoppingBag className="mb-4 h-16 w-16" />
              <p>Recherchez un produit pour l'ajouter au panier</p>
            </div>
          ) : (
            <div className="space-y-4">
              {searchResults?.map((product) => (
                <div key={product.id} className="rounded-lg border bg-background p-4 shadow-sm transition-colors hover:border-primary/50">
                  <div className="flex items-start gap-4">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} className="h-16 w-16 rounded object-cover" />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded bg-muted">
                        <Package className="h-8 w-8 text-muted-foreground/30" />
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="flex justify-between gap-4">
                        <h4 className="font-serif text-lg font-bold">{product.name}</h4>
                        <span className="font-bold text-primary">{formatCurrency(product.salePrice)}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {product.variants
                          .filter((variant) => variant.quantity > 0)
                          .map((variant) => (
                            <button
                              key={variant.id}
                              onClick={() => addToCart(product, variant)}
                              className="rounded-md border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                            >
                              {variant.color} - {variant.size} <span className="ml-1 opacity-60">({variant.quantity})</span>
                            </button>
                          ))}
                        {product.variants.filter((variant) => variant.quantity > 0).length === 0 && (
                          <span className="text-sm font-medium text-destructive">Rupture de stock complète</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {searchResults?.length === 0 && <p className="py-8 text-center text-muted-foreground">Aucun produit trouvé</p>}
            </div>
          )}
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-col overflow-hidden rounded-xl border bg-card shadow-sm lg:w-[400px]">
        <div className="flex items-center justify-between border-b bg-muted/20 p-4">
          <h3 className="font-serif text-lg font-bold">Panier Actuel</h3>
          <span className="rounded bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">{cart.length}</span>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {cart.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Le panier est vide</div>
          ) : (
            cart.map((item) => (
              <div key={item.variantId} className="flex flex-col gap-2 rounded-lg border border-border/50 bg-muted/30 p-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt="" className="h-12 w-12 rounded-md object-cover" />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-background">
                        <Package className="h-5 w-5 text-muted-foreground/40" />
                      </div>
                    )}
                    <div>
                      <p className="line-clamp-1 text-sm font-medium">{item.productName}</p>
                      <p className="text-xs text-muted-foreground">{item.variantLabel}</p>
                    </div>
                  </div>
                  <button onClick={() => updateQuantity(item.variantId, 0)} className="p-1 text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center gap-1 rounded-md border bg-background p-0.5">
                    <button onClick={() => updateQuantity(item.variantId, item.quantity - 1)} className="flex h-6 w-6 items-center justify-center rounded hover:bg-muted">
                      -
                    </button>
                    <span className="w-8 text-center text-sm font-medium">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.variantId, item.quantity + 1)} className="flex h-6 w-6 items-center justify-center rounded hover:bg-muted">
                      +
                    </button>
                  </div>
                  <span className="text-sm font-medium">{formatCurrency(item.unitPrice * item.quantity)}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-4 border-t bg-muted/10 p-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-muted-foreground" />
              <select
                className="flex-1 h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={customerId || ""}
                onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : undefined)}
              >
                <option value="">Client Anonyme</option>
                {customers?.customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Sous-total</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Remise (FCFA)</span>
              <Input type="number" min="0" className="h-8 w-24 text-right" value={globalDiscount || ""} onChange={(e) => setGlobalDiscount(Number(e.target.value))} />
            </div>

            <div className="flex items-center justify-between border-t pt-3">
              <span className="font-serif text-lg font-bold">Total</span>
              <span className="font-serif text-2xl font-bold text-primary">{formatCurrency(total)}</span>
            </div>
          </div>

          <Button className="h-12 w-full text-lg" disabled={cart.length === 0 || createSaleMut.isPending} onClick={handleCheckout}>
            {createSaleMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <><BadgeDollarSign className="mr-2 h-5 w-5" />Enregistrer la vente</>}
          </Button>
        </div>
      </div>
    </div>
  );
}
