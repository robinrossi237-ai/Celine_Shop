import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "wouter";
import {
  getGetProductQueryKey,
  useCreateCustomer,
  useCreateSale,
  useDeleteProduct,
  useGetCustomers,
  useGetProduct,
} from "@workspace/api-client-react";
import { ArrowLeft, Edit, Package, Plus, ShoppingBag, Trash2, BadgeDollarSign, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";
import { apiClient } from "@/lib/api-client";

type Movement = {
  id: number;
  type: string;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  reason: string | null;
  createdAt: string;
};

type Variant = { id: number; color: string; size?: string; quantity: number };
type MediaItem = { id: number; url: string; isPrimary: boolean; mediaType?: string };

export default function ProductDetail() {
  const params = useParams();
  const id = Number(params.id);
  const [, setLocation] = useLocation();
  const { data: product, isLoading, refetch } = useGetProduct(id, {
    query: { enabled: !!id, queryKey: getGetProductQueryKey(id) },
  });
  const delMut = useDeleteProduct();
  const [selectedImageId, setSelectedImageId] = useState<number | null>(null);

  const categories = useMemo(
    () => (product?.categories?.length ? product.categories : product?.category ? [product.category] : []),
    [product?.categories, product?.category],
  );
  const images = useMemo(() => (product?.images ?? []) as MediaItem[], [product?.images]);
  const variants = useMemo(() => (product?.variants ?? []) as Variant[], [product?.variants]);
  const selectedImage =
    images.find((image) => image.id === selectedImageId) ||
    images.find((image) => image.isPrimary) ||
    images[0] ||
    null;

  useEffect(() => {
    if (!selectedImage && images.length > 0) {
      setSelectedImageId(images.find((image) => image.isPrimary)?.id ?? images[0].id);
      return;
    }
    if (selectedImage && !images.some((image) => image.id === selectedImage.id)) {
      setSelectedImageId(images.find((image) => image.isPrimary)?.id ?? images[0]?.id ?? null);
    }
  }, [images, selectedImage]);

  const handleDelete = () => {
    if (!confirm("Supprimer ce produit définitivement ?")) return;
    delMut.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Produit supprimé", description: product?.name, variant: "destructive" });
          setLocation("/products");
        },
      },
    );
  };

  if (isLoading) return <div className="p-8">Chargement...</div>;
  if (!product) return <div className="p-8">Produit introuvable</div>;

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/products")} className="rounded-full border bg-background">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h2 className="text-3xl font-serif font-bold text-foreground">{product.name}</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {categories.map((category) => (
                <span key={category} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {category}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={() => setLocation(`/products/${id}/edit`)}>
            <Edit className="h-4 w-4" />
            Modifier
          </Button>
          <SellProductDialog productId={id} productName={product.name} salePrice={Number(product.salePrice)} variants={variants} onSold={() => void refetch()} />
          <Button variant="destructive" className="gap-2" onClick={handleDelete}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <div className="aspect-[3/4] overflow-hidden rounded-xl border bg-muted">
            {selectedImage ? (
              selectedImage.mediaType === "video" ? (
                <video src={selectedImage.url} controls className="h-full w-full object-cover" />
              ) : (
                <img src={selectedImage.url} alt={product.name} className="h-full w-full object-cover" />
              )
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Package className="h-16 w-16 text-muted-foreground/30" />
              </div>
            )}
          </div>
          {images.length > 0 && (
            <div className="flex gap-4 overflow-x-auto pb-2">
              {images.map((image) => {
                const isActive = image.id === selectedImage?.id;
                return (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setSelectedImageId(image.id)}
                  className={`group relative h-24 w-24 shrink-0 overflow-hidden rounded-lg border bg-muted transition-all ${
                    isActive ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/40"
                  }`}
                  title="Afficher en principal"
                >
                  {image.mediaType === "video" ? (
                    <video src={image.url} className="h-full w-full object-cover" muted />
                  ) : (
                    <img src={image.url} alt="" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                  )}
                  {isActive ? (
                    <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground shadow">
                      Actif
                    </span>
                  ) : null}
                </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <section className="rounded-xl border bg-card p-6 space-y-4">
            <div className="flex items-end justify-between gap-4 border-b pb-4">
              <div>
                <p className="text-sm uppercase tracking-widest text-muted-foreground">Prix de vente</p>
                <div className="flex flex-wrap items-baseline gap-3">
                  {product.previousSalePrice && Number(product.previousSalePrice) !== Number(product.salePrice) ? (
                    <p className="text-sm text-muted-foreground line-through">{formatCurrency(product.previousSalePrice)}</p>
                  ) : null}
                  <p className="text-4xl font-serif font-bold text-primary">{formatCurrency(product.salePrice)}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Stock total</p>
                <p className="text-2xl font-serif font-bold">{product.totalStock ?? 0}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <Info label="Matière" value={product.material || "—"} />
              <Info label="Emplacement" value={product.location || "—"} />
              <Info label="Catégories" value={categories.join(", ") || "—"} />
            </div>

            {product.description ? (
              <div className="border-t pt-4">
                <p className="mb-1 text-sm text-muted-foreground">Description</p>
                <p className="text-sm leading-relaxed">{product.description}</p>
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border bg-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold">Couleurs disponibles</h3>
              <div className="rounded-full bg-muted px-3 py-1 text-sm font-medium">Total: {product.totalStock ?? 0}</div>
            </div>
            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted text-left text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Couleur</th>
                    <th className="px-4 py-3 text-right">Quantité</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {variants.map((variant) => (
                    <tr key={variant.id}>
                      <td className="px-4 py-3 font-medium">{variant.color}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={variant.quantity === 0 ? "text-destructive" : variant.quantity < 5 ? "text-orange-500" : "text-emerald-600"}>
                          {variant.quantity}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {variants.length === 0 && (
                    <tr>
                      <td colSpan={2} className="px-4 py-8 text-center text-muted-foreground">
                        Aucune variante
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      <StockOperations productId={id} variants={variants} onChanged={refetch} />
    </div>
  );
}

function SellProductDialog({
  productId,
  productName,
  salePrice,
  variants,
  onSold,
}: {
  productId: number;
  productName: string;
  salePrice: number;
  variants: Variant[];
  onSold: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { data: customers } = useGetCustomers({ limit: 100 });
  const createSaleMut = useCreateSale();
  const createCustomerMut = useCreateCustomer();
  const [variantId, setVariantId] = useState(0);
  const [quantity, setQuantity] = useState("1");
  const [customerId, setCustomerId] = useState<number | undefined>();
  const [customerName, setCustomerName] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setVariantId((current) => current || variants.find((variant) => variant.quantity > 0)?.id || variants[0]?.id || 0);
  }, [variants, open]);

  const selectedVariant = variants.find((variant) => variant.id === variantId) || variants[0];

  async function submit() {
    setError("");
    const qty = Number(quantity);
    if (!selectedVariant) {
      setError("Aucune variante disponible.");
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      setError("La quantité doit être un entier strictement positif.");
      return;
    }

    let nextCustomerId = customerId;
    const typedName = customerName.trim();
    if (!nextCustomerId && typedName) {
      const existing = customers?.customers.find((customer) => customer.name.toLowerCase() === typedName.toLowerCase());
      if (existing) {
        nextCustomerId = existing.id;
      } else {
        const created = await createCustomerMut.mutateAsync({ data: { name: typedName } });
        nextCustomerId = created.id;
      }
    }

    try {
      await createSaleMut.mutateAsync({
        data: {
          customerId: nextCustomerId,
          notes: notes.trim() || `${productName} - vente rapide`,
          items: [{ variantId: selectedVariant.id, quantity: qty, unitPrice: salePrice }],
        },
      });
      toast({
        title: "Vente enregistrée",
        description: `${productName} a été vendu${qty > 1 ? ` en ${qty} exemplaires` : ""}.`,
        variant: "success",
      });
      setOpen(false);
      setQuantity("1");
      setCustomerId(undefined);
      setCustomerName("");
      setNotes("");
      onSold();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Vente impossible.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="default" className="gap-2" onClick={() => setOpen(true)}>
        <BadgeDollarSign className="h-4 w-4" />
        Vendre
      </Button>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Vendre ce vêtement</DialogTitle>
          <DialogDescription>Le produit est déjà pré-rempli. Vous n’avez qu’à choisir la quantité et le client.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">Produit</p>
                <p className="font-medium">{productName}</p>
              </div>
              <p className="text-lg font-semibold text-primary">{formatCurrency(salePrice)}</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-2 text-sm font-medium">
              <span>Variante</span>
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={variantId}
                onChange={(e) => setVariantId(Number(e.target.value))}
              >
                {variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.color} {variant.size ? `- ${variant.size}` : ""} ({variant.quantity})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm font-medium">
              <span>Quantité</span>
              <Input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </label>
            <label className="space-y-2 text-sm font-medium md:col-span-2">
              <span>Client existant</span>
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={customerId ?? ""}
                onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : undefined)}
              >
                <option value="">Créer / saisir un client</option>
                {customers?.customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-2 text-sm font-medium md:col-span-2">
              <span>Nom du client</span>
              <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Nom du client si absent de la liste" />
            </label>
            <label className="space-y-2 text-sm font-medium md:col-span-2">
              <span>Description de l’achat</span>
              <textarea
                className="min-h-24 w-full rounded-md border bg-background p-3 text-sm"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: achat pour événement, commande spéciale..."
              />
            </label>
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Annuler
          </Button>
          <Button onClick={() => void submit()} disabled={createSaleMut.isPending || createCustomerMut.isPending}>
            {createSaleMut.isPending || createCustomerMut.isPending ? "Enregistrement..." : "Valider la vente"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StockOperations({
  productId,
  variants,
  onChanged,
}: {
  productId: number;
  variants: Variant[];
  onChanged: () => void;
}) {
  const [variantId, setVariantId] = useState(variants[0]?.id || 0);
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [movements, setMovements] = useState<Movement[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    setVariantId(variants[0]?.id || 0);
  }, [variants]);

  const load = () =>
    apiClient<Movement[]>(`/stock-movements?productId=${productId}`)
      .then(setMovements)
      .catch((err) => setError(err.message));

  useEffect(() => {
    void load();
  }, [productId]);

  async function submit(type: "receive" | "adjustment") {
    const value = Number(quantity);
    if (!variantId || !Number.isInteger(value) || value === 0) {
      setError("Saisissez une quantité entière non nulle.");
      return;
    }

    try {
      await apiClient(`/variants/${variantId}/${type === "receive" ? "receive" : "adjustments"}`, {
        method: "POST",
        body: JSON.stringify(type === "receive" ? { quantity: Math.abs(value), reason } : { quantityChange: value, reason }),
      });
      setQuantity("");
      setReason("");
      onChanged();
      await load();
      toast({
        title: type === "receive" ? "Réception enregistrée" : "Ajustement enregistré",
        description: type === "receive" ? "Le stock a été augmenté." : "Le stock a été corrigé.",
        variant: type === "receive" ? "success" : "info",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Opération impossible.");
    }
  }

  return (
    <section className="rounded-xl border bg-card p-6 space-y-4">
      <div>
        <h3 className="font-serif text-xl">Mouvements de stock</h3>
        <p className="text-sm text-muted-foreground">Réception, ajustement et historique auditables.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="grid gap-2 md:grid-cols-4">
        <select className="h-10 rounded-md border bg-background px-3" value={variantId} onChange={(e) => setVariantId(Number(e.target.value))}>
          {variants.map((variant) => (
            <option key={variant.id} value={variant.id}>
              {variant.color} ({variant.quantity})
            </option>
          ))}
        </select>
        <input className="h-10 rounded-md border bg-background px-3" type="number" placeholder="Quantité (+/-)" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        <input className="h-10 rounded-md border bg-background px-3" placeholder="Motif" value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => void submit("adjustment")}>
            Ajuster
          </Button>
          <Button type="button" onClick={() => void submit("receive")}>
            Réception
          </Button>
        </div>
      </div>
      <div className="max-h-64 overflow-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              <th className="p-2 text-left">Date</th>
              <th className="p-2 text-left">Type</th>
              <th className="p-2 text-right">Variation</th>
              <th className="p-2 text-right">Stock</th>
              <th className="p-2 text-left">Motif</th>
            </tr>
          </thead>
          <tbody>
            {movements.map((movement) => (
              <tr key={movement.id} className="border-t">
                <td className="p-2">{new Date(movement.createdAt).toLocaleString("fr-FR")}</td>
                <td className="p-2 capitalize">{movement.type}</td>
                <td className={`p-2 text-right font-medium ${movement.quantityChange > 0 ? "text-emerald-600" : "text-destructive"}`}>
                  {movement.quantityChange > 0 ? "+" : ""}
                  {movement.quantityChange}
                </td>
                <td className="p-2 text-right">{movement.quantityAfter}</td>
                <td className="p-2">{movement.reason || "—"}</td>
              </tr>
            ))}
            {!movements.length && (
              <tr>
                <td className="p-4 text-center text-muted-foreground" colSpan={5}>
                  Aucun mouvement enregistré.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
