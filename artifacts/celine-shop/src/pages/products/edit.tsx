import { useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useLocation, useParams } from "wouter";
import {
  getGetProductQueryKey,
  useGetCategories,
  useGetProduct,
} from "@workspace/api-client-react";
import { ArrowLeft, Loader2, Plus, Save, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ColorInput } from "@/components/ui/color-input";
import { apiClient } from "@/lib/api-client";
import { getApiBaseUrl } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

type Variant = { id: number; color: string; quantity: number };
type ProductForm = {
  name: string;
  category: string;
  categories: string;
  description: string;
  material: string;
  location: string;
  salePrice: string;
  isNew: boolean;
};

export default function EditProduct() {
  const { id: idParam } = useParams();
  const id = Number(idParam);
  const [, setLocation] = useLocation();
  const { data: productData, isLoading, refetch } = useGetProduct(id, {
    query: { enabled: !!id, queryKey: getGetProductQueryKey(id) },
  });
  const { data: categories } = useGetCategories();

  const product = productData as
    | (NonNullable<typeof productData> & { variants: Array<{ id: number; color: string; size: string; quantity: number }>; images: Array<{ id: number; url: string; isPrimary: boolean; mediaType?: string }>; previousSalePrice?: number | null; categories?: string[] })
    | undefined;

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<ProductForm | null>(null);
  const [newVariant, setNewVariant] = useState({ color: "", quantity: "0" });
  const mediaInputRef = useRef<HTMLInputElement>(null);

  const form = useMemo<ProductForm | null>(
    () =>
      draft ??
      (productData
        ? {
            name: product!.name,
            category: product!.category,
            categories: (product!.categories?.length ? product!.categories : [product!.category]).join(","),
            description: product!.description || "",
            material: product!.material || "",
            location: product!.location || "",
            salePrice: String(product!.salePrice),
            isNew: Boolean(product!.arrivalDate),
          }
        : null),
    [draft, productData, product],
  );

  const setField = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) =>
    setDraft((current) => ({
      ...(current ?? form ?? {
        name: "",
        category: "",
        categories: "",
        description: "",
        material: "",
        location: "",
        salePrice: "",
        isNew: false,
      }),
      [key]: value,
    }));

  const selectedCategories = useMemo(
    () =>
      String(form?.categories || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    [form?.categories],
  );

  const toggleCategory = (name: string) => {
    const exists = selectedCategories.includes(name);
    setField("categories", exists ? selectedCategories.filter((item) => item !== name).join(",") : [...selectedCategories, name].join(","));
  };

  if (isLoading || !form || !product) return <div className="p-8">Chargement...</div>;

  async function saveProduct(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const currentForm = form;
      if (!currentForm) return;
      await apiClient(`/products/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: currentForm.name,
          category: currentForm.category,
          categories: selectedCategories.length > 0 ? selectedCategories : [currentForm.category].filter(Boolean),
          description: currentForm.description || undefined,
          material: currentForm.material || undefined,
          location: currentForm.location || undefined,
          salePrice: Number(currentForm.salePrice),
          arrivalDate: currentForm.isNew ? new Date().toISOString().slice(0, 10) : null,
        }),
      });

      toast({
        title: "Enregistrement réussi",
        description: "Le produit a été mis à jour.",
        variant: "success",
      });

      setTimeout(() => setLocation(`/products/${id}`), 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function addVariant() {
    if (!newVariant.color.trim()) return;
    try {
      await apiClient(`/products/${id}/variants`, {
        method: "POST",
        body: JSON.stringify({
          color: newVariant.color.trim(),
          quantity: Number(newVariant.quantity),
        }),
      });
      setNewVariant({ color: "", quantity: "0" });
      await refetch();
      toast({ title: "Variante ajoutée", description: "La couleur a bien été enregistrée.", variant: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ajout de variante impossible.");
    }
  }

  async function updateVariant(variant: Variant, quantity: number) {
    try {
      await apiClient(`/variants/${variant.id}`, {
        method: "PUT",
        body: JSON.stringify({ quantity }),
      });
      await refetch();
      toast({ title: "Stock mis à jour", description: `Quantité de ${variant.color} enregistrée.`, variant: "info" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mise à jour du stock impossible.");
    }
  }

  async function removeVariant(variant: Variant) {
    if (!confirm("Supprimer cette variante ?")) return;
    try {
      await apiClient(`/variants/${variant.id}`, { method: "DELETE" });
      await refetch();
      toast({ title: "Variante supprimée", description: `${variant.color} a été retirée.`, variant: "warning" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  }

  async function removeImage(imageId: number) {
    if (!confirm("Supprimer cette photo ?")) return;
    try {
      await apiClient(`/product-images/${imageId}`, { method: "DELETE" });
      await refetch();
      toast({ title: "Photo supprimée", description: "L’image a été retirée du produit.", variant: "warning" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression de photo impossible.");
    }
  }

  async function primaryImage(imageId: number) {
    try {
      await apiClient(`/product-images/${imageId}`, { method: "PUT", body: JSON.stringify({ isPrimary: true }) });
      await refetch();
      toast({ title: "Photo principale", description: "La photo principale a été changée.", variant: "info" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Changement de photo principale impossible.");
    }
  }

  async function uploadMedia(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    try {
      const formData = new FormData();
      for (const file of files) formData.append("images", file);
      const token = localStorage.getItem("celine_token");
      const categories = (product!.categories?.length ? product!.categories : [product!.category]).filter(Boolean);
      const folder = categories[0] || "general";
      await fetch(`${getApiBaseUrl()}/products/${id}/images/upload?category=${encodeURIComponent(folder)}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      await refetch();
      toast({
        title: "Média ajouté",
        description: `${files.length} fichier(s) importé(s).`,
        variant: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import média impossible.");
    }
  }

  const displayVariants = product.variants.map((variant) => ({
    id: variant.id,
    color: variant.color,
    quantity: variant.quantity,
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12 animate-in fade-in duration-500">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation(`/products/${id}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h2 className="text-3xl font-serif font-bold">Modifier le produit</h2>
          <p className="text-muted-foreground">Nom, catégorie, couleurs, quantités et photos.</p>
        </div>
      </div>

      {error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

      <form onSubmit={saveProduct} className="space-y-6">
        <section className="grid gap-4 rounded-xl border bg-card p-6 md:grid-cols-2">
          <Field label="Nom">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Input required value={form.name} onChange={(e) => setField("name", e.target.value)} />
                <div className="inline-flex items-center gap-3 rounded-full border border-border bg-background px-3 py-2 text-sm shadow-sm">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="product-new"
                      checked={!Boolean(form.isNew)}
                      onChange={() => setField("isNew", false)}
                      className="h-4 w-4 accent-primary"
                    />
                    Standard
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="product-new"
                      checked={Boolean(form.isNew)}
                      onChange={() => setField("isNew", true)}
                      className="h-4 w-4 accent-primary"
                    />
                    Nouveauté
                  </label>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Choisissez si le produit doit apparaître dans la section Nouveautés.</p>
            </div>
          </Field>
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium">Catégories</label>
            <div className="flex flex-wrap gap-2">
              {(categories ?? []).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.name)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                    selectedCategories.includes(cat.name)
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary text-secondary-foreground hover:border-primary/50"
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {cat.name}
                </button>
              ))}
            </div>
            {selectedCategories.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Sélectionnées: <span className="font-semibold text-primary">{selectedCategories.join(", ")}</span>
              </p>
            ) : null}
          </div>
          <Field label="Matière">
            <Input value={form.material} onChange={(e) => setField("material", e.target.value)} />
          </Field>
          <Field label="Emplacement">
            <Input value={form.location} onChange={(e) => setField("location", e.target.value)} />
          </Field>
          <Field label="Prix de vente">
            <Input type="number" min="0" required value={form.salePrice} onChange={(e) => setField("salePrice", e.target.value)} />
            {product.previousSalePrice && Number(product.previousSalePrice) !== Number(product.salePrice) ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>Ancien prix:</span>
                <span className="font-medium line-through">{formatCurrency(product.previousSalePrice)}</span>
                <span>·</span>
                <span className="font-medium text-foreground">{formatCurrency(product.salePrice)}</span>
              </div>
            ) : null}
          </Field>
          <div className="md:col-span-2">
            <label className="text-sm font-medium">Description</label>
            <textarea
              className="mt-1 min-h-24 w-full rounded-md border border-input bg-background p-3 text-sm"
              value={form.description}
              onChange={(e) => setField("description", e.target.value)}
            />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <Button disabled={saving} type="submit" className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </div>
        </section>
      </form>

      <section className="space-y-4 rounded-xl border bg-card p-6">
        <div className="flex items-center justify-between border-b pb-4">
          <div>
            <h3 className="font-serif text-xl">Variantes et stock</h3>
            <p className="text-sm text-muted-foreground">Couleur et quantité uniquement.</p>
          </div>
          <div className="rounded-full bg-muted px-3 py-1 text-sm font-medium">Total: {product.totalStock ?? 0}</div>
        </div>

        <div className="divide-y">
          {displayVariants.map((variant) => (
            <div key={variant.id} className="flex items-center gap-3 py-3">
              <span className="flex-1 text-sm font-medium flex items-center gap-2">
                <span className="h-6 w-6 shrink-0 rounded-md border" style={{ backgroundColor: (() => { if (!variant.color) return "#ccc"; if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(variant.color)) return variant.color; const p = [{name:"Blanc",value:"#ffffff"},{name:"Noir",value:"#000000"},{name:"Bleu nuit",value:"#0f172a"},{name:"Bleu roi",value:"#1e40af"},{name:"Bleu ciel",value:"#60a5fa"},{name:"Rouge sang",value:"#b91c1c"},{name:"Rouge carmin",value:"#9f1239"},{name:"Rose fuchsia",value:"#ec4899"},{name:"Rose pâle",value:"#fbcfe8"},{name:"Corail",value:"#fb7185"},{name:"Orange brûlé",value:"#ea580c"},{name:"Jaune moutarde",value:"#d97706"},{name:"Vert émeraude",value:"#10b981"},{name:"Vert olive",value:"#556b2f"},{name:"Vert menthe",value:"#34d399"},{name:"Indigo",value:"#4f46e5"},{name:"Violet profond",value:"#6d28d9"},{name:"Lavande",value:"#c7b8ff"},{name:"Gris ardoise",value:"#64748b"},{name:"Taupe",value:"#b79f82"},{name:"Beige",value:"#f5f5dc"},{name:"Marron chocolat",value:"#3f1d0f"}].find(i => i.name.toLowerCase()===variant.color.toLowerCase()); return p?.value ?? "#ccc"; })() }} />
                {variant.color}
              </span>
              <Input
                className="w-24"
                type="number"
                min="0"
                defaultValue={variant.quantity}
                onBlur={(e) => {
                  const next = Number(e.target.value);
                  if (Number.isInteger(next) && next !== variant.quantity) {
                    void updateVariant(variant, next);
                  }
                }}
              />
              <Button size="icon" variant="ghost" onClick={() => void removeVariant(variant)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t pt-4">
          <ColorInput
            className="flex-1 min-w-40"
            value={newVariant.color}
            onChange={(v) => setNewVariant({ ...newVariant, color: v })}
          />
          <Input className="w-24" type="number" min="0" value={newVariant.quantity} onChange={(e) => setNewVariant({ ...newVariant, quantity: e.target.value })} />
          <Button type="button" onClick={() => void addVariant()}>
            <Plus className="mr-2 h-4 w-4" />
            Ajouter
          </Button>
        </div>
      </section>

      <section className="rounded-xl border bg-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl">Médias</h3>
            <p className="text-sm text-muted-foreground">Images et vidéos du vêtement.</p>
          </div>
          <div className="flex gap-2">
            <input ref={mediaInputRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={uploadMedia} />
            <Button type="button" variant="outline" onClick={() => mediaInputRef.current?.click()}>
              Importer des médias
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {product.images.map((image) => (
            <div key={image.id} className="relative aspect-square overflow-hidden rounded-md border bg-muted">
              {image.mediaType === "video" ? (
                <video src={image.url} className="h-full w-full object-cover" muted />
              ) : (
                <img src={image.url} className="h-full w-full object-cover" alt="" />
              )}
              <div className="absolute inset-x-1 bottom-1 flex gap-1">
                <Button size="sm" type="button" className="h-6 text-xs" variant={image.isPrimary ? "default" : "secondary"} onClick={() => void primaryImage(image.id)}>
                  Principale
                </Button>
                <Button size="icon" type="button" className="h-6 w-6" variant="destructive" onClick={() => void removeImage(image.id)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-1 text-sm font-medium">
      <span>{label}</span>
      {children}
    </label>
  );
}
