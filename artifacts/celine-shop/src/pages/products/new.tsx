import { useRef, useState, useMemo, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useLocation } from "wouter";
import {
  useCreateCategory,
  useCreateProduct,
  useAddProductVariant,
  useGetCategories,
  useGetProducts,
} from "@workspace/api-client-react";
import { ArrowLeft, ImageIcon, Loader2, Plus, Tag, Trash2, Upload, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ColorInput } from "@/components/ui/color-input";
import { LocationInput } from "@/components/ui/location-input";
import { AutocompleteInput } from "@/components/ui/autocomplete-input";
import { apiClient } from "@/lib/api-client";
import { getApiBaseUrl } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

type FilePreview = {
  file: File;
  url: string;
  isPrimary: boolean;
};

export default function NewProduct() {
  const [, setLocation] = useLocation();
  const { data: categories, refetch: refetchCategories } = useGetCategories();
  const { data: productsData } = useGetProducts();

  const existingNames = useMemo(
    () => [...new Set((productsData?.products ?? []).map((p) => p.name).filter(Boolean))],
    [productsData],
  );
  const existingMaterials = useMemo(
    () => [...new Set((productsData?.products ?? []).map((p) => p.material).filter((m): m is string => !!m))],
    [productsData],
  );
  const createProductMut = useCreateProduct();
  const addVariantMut = useAddProductVariant();
  const createCategoryMut = useCreateCategory();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [form, setForm] = useState({
    name: "",
    categories: [] as string[],
    description: "",
    material: "",
    location: "",
    salePrice: "",
    isNew: false,
  });
  const [variants, setVariants] = useState([{ color: "", quantity: "1" }]);
  const [filePreviews, setFilePreviews] = useState<FilePreview[]>([]);

  const notifyError = (message: string) => {
    setError(message);
    toast({
      title: "Erreur",
      description: message,
      variant: "default",
    });
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      const cat = await createCategoryMut.mutateAsync({ data: { name: newCatName.trim() } });
      setForm((current) => ({
        ...current,
        categories: current.categories.includes(cat.name) ? current.categories : [...current.categories, cat.name],
      }));
      setNewCatName("");
      setShowNewCat(false);
      await refetchCategories();
    } catch {
      notifyError("Impossible de créer cette catégorie.");
    }
  };

  const toggleCategory = (name: string) => {
    setForm((current) => {
      const exists = current.categories.includes(name);
      return {
        ...current,
        categories: exists ? current.categories.filter((item) => item !== name) : [...current.categories, name],
      };
    });
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const previews = files.map((file, index) => ({
      file,
      url: URL.createObjectURL(file),
      isPrimary: filePreviews.length === 0 && index === 0,
    }));
    setFilePreviews((current) => [...current, ...previews]);
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setFilePreviews((current) => {
      const next = current.filter((_, i) => i !== index);
      if (current[index]?.isPrimary && next.length > 0) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  };

  const setPrimary = (index: number) => {
    setFilePreviews((current) => current.map((item, i) => ({ ...item, isPrimary: i === index })));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) return notifyError("Le nom du produit est requis.");
    if (form.categories.length === 0) return notifyError("Veuillez sélectionner au moins une catégorie.");
    if (!form.salePrice || Number(form.salePrice) < 0) return notifyError("Le prix de vente est requis.");

    const validVariants = variants.filter((variant) => variant.color.trim());
    if (validVariants.length === 0) {
      return notifyError("Ajoutez au moins une variante avec une couleur.");
    }

    const totalStock = validVariants.reduce((sum, variant) => sum + Math.max(0, Number(variant.quantity) || 0), 0);
    const uploadFolder = totalStock <= 0 ? "rupture-stock" : form.categories[0] || "general";
    let createdProductId: number | null = null;

    try {
      setUploading(true);

      const product = await createProductMut.mutateAsync({
        data: {
          name: form.name.trim(),
          category: form.categories[0] || "Général",
          categories: form.categories,
          description: form.description.trim() || undefined,
          material: form.material.trim() || undefined,
          location: form.location.trim() || undefined,
          salePrice: Number(form.salePrice),
          ...(form.isNew ? { arrivalDate: new Date().toISOString().slice(0, 10) } : {}),
        },
      });
      createdProductId = product.id;

      for (const variant of validVariants) {
        await addVariantMut.mutateAsync({
          id: product.id,
          data: {
            color: variant.color.trim(),
            quantity: Number(variant.quantity),
          },
        });
      }

      if (filePreviews.length > 0) {
        const formData = new FormData();
        const sorted = [...filePreviews].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
        for (const preview of sorted) formData.append("images", preview.file);

        const token = localStorage.getItem("celine_token");
        await fetch(`${getApiBaseUrl()}/products/${product.id}/images/upload?category=${encodeURIComponent(uploadFolder)}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
      }

      toast({
        title: "Enregistrement réussi",
        description: `${form.name} a été ajouté${validVariants.length ? ` avec ${validVariants.length} variante(s)` : ""}.`,
        variant: "success",
      });

      setTimeout(() => setLocation(`/products/${product.id}`), 500);
    } catch (err) {
      if (createdProductId) {
        try {
          await apiClient(`/products/${createdProductId}`, { method: "DELETE" });
        } catch {
          // Ignore cleanup failure; surface the original error instead.
        }
      }
      notifyError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-12 animate-in fade-in duration-300">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/products")} className="rounded-full">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h2 className="text-3xl font-serif font-bold">Nouveau produit</h2>
          <p className="text-muted-foreground">Créez un vêtement avec vente, couleurs et quantités.</p>
        </div>
      </div>

      {error && <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      <form onSubmit={submit} className="space-y-8">
        <section className="space-y-6 rounded-xl border bg-card p-6 shadow-sm">
          <h3 className="border-b pb-4 font-serif text-xl">Informations générales</h3>

          <div className="grid gap-6 md:grid-cols-2">
            <Field label="Nom du produit *">
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <AutocompleteInput
                    required
                    value={form.name}
                    onChange={(v) => setForm({ ...form, name: v })}
                    suggestions={existingNames}
                    placeholder="Robe satin dorée"
                    className="flex-1"
                  />
                  <div className="inline-flex items-center gap-3 rounded-full border border-border bg-background px-3 py-2 text-sm shadow-sm">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        name="product-new"
                        checked={!form.isNew}
                        onChange={() => setForm((current) => ({ ...current, isNew: false }))}
                        className="h-4 w-4 accent-primary"
                      />
                      Standard
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        name="product-new"
                        checked={form.isNew}
                        onChange={() => setForm((current) => ({ ...current, isNew: true }))}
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
              <label className="text-sm font-semibold">Catégorie *</label>
              <div className="flex flex-wrap gap-2">
                {(categories ?? []).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.name)}
                    className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                      form.categories.includes(cat.name)
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-secondary text-secondary-foreground hover:border-primary/50"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowNewCat((current) => !current)}
                  className="flex items-center gap-1 rounded-full border border-dashed border-primary/50 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nouvelle
                </button>
              </div>
              {showNewCat && (
                <div className="flex gap-2">
                  <Input
                    autoFocus
                    className="max-w-xs"
                    placeholder="Nom de la catégorie"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void handleAddCategory())}
                  />
                  <Button type="button" size="sm" onClick={() => void handleAddCategory()} disabled={createCategoryMut.isPending}>
                    <Tag className="mr-1 h-4 w-4" />
                    Créer
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setShowNewCat(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
              {form.categories.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Sélectionnées: <span className="font-semibold text-primary">{form.categories.join(", ")}</span>
                </p>
              )}
            </div>

            <Field label="Matière">
              <AutocompleteInput
                value={form.material}
                onChange={(v) => setForm({ ...form, material: v })}
                suggestions={existingMaterials}
                placeholder="Satin, coton..."
              />
            </Field>
            <Field label="Emplacement">
              <LocationInput
                value={form.location}
                onChange={(v) => setForm({ ...form, location: v })}
              />
            </Field>
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-semibold">Description</label>
              <textarea
                className="min-h-24 w-full rounded-md border border-input bg-background p-3 text-sm"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Description du produit..."
              />
            </div>
          </div>
        </section>

        <section className="space-y-6 rounded-xl border bg-card p-6 shadow-sm">
          <h3 className="border-b pb-4 font-serif text-xl">Prix</h3>
          <div className="grid gap-6 md:grid-cols-2">
            <Field label="Prix de vente (FCFA) *">
              <Input
                required
                type="number"
                min="0"
                value={form.salePrice}
                onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                placeholder="0"
              />
              {form.salePrice ? <p className="text-xs text-muted-foreground">{formatCurrency(Number(form.salePrice))}</p> : null}
            </Field>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between border-b pb-4">
            <div>
              <h3 className="font-serif text-xl">Variantes</h3>
              <p className="text-sm text-muted-foreground">Couleur et quantité uniquement.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setVariants((current) => [...current, { color: "", quantity: "1" }])}
            >
              <Plus className="mr-1 h-4 w-4" />
              Ajouter
            </Button>
          </div>

          <div className="divide-y">
            {variants.map((variant, index) => (
              <div key={index} className="flex items-center gap-3 py-3">
                <ColorInput
                  className="flex-1"
                  value={variant.color}
                  onChange={(v) => { const next = [...variants]; next[index].color = v; setVariants(next); }}
                />
                <Input
                  className="w-24"
                  type="number"
                  min="0"
                  placeholder="Qté"
                  value={variant.quantity}
                  onChange={(e) => { const next = [...variants]; next[index].quantity = e.target.value; setVariants(next); }}
                />
                <Button type="button" variant="ghost" size="icon" onClick={() => setVariants((current) => current.filter((_, i) => i !== index))}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between border-b pb-4">
            <div>
              <h3 className="font-serif text-xl">Photos du produit</h3>
              <p className="text-xs text-muted-foreground">Formats acceptés: images et vidéos.</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Importer
            </Button>
          </div>

          <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={handleFileChange} />

          {filePreviews.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border p-12 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
            >
              <ImageIcon className="h-10 w-10" />
              <span className="text-sm font-medium">Cliquez ou glissez vos photos ici</span>
              <span className="text-xs">Plusieurs images acceptées</span>
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {filePreviews.map((preview, index) => (
                <div key={index} className="group relative aspect-square">
                  <img
                    src={preview.url}
                    alt=""
                    onClick={() => setPrimary(index)}
                    className={`h-full w-full cursor-pointer rounded-lg border-2 object-cover transition-all ${
                      preview.isPrimary ? "border-primary shadow-md shadow-primary/20" : "border-border hover:border-primary/40"
                    }`}
                  />
                  {preview.isPrimary && (
                    <span className="absolute bottom-1 left-1 rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                      Principale
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                <Plus className="h-5 w-5" />
                <span className="text-xs">Ajouter</span>
              </button>
            </div>
          )}
        </section>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={uploading || createProductMut.isPending} className="gap-2 px-10 text-base">
            {uploading || createProductMut.isPending ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Enregistrement...
              </>
            ) : (
              "Créer le produit"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="space-y-2 text-sm font-semibold">
      <span>{label}</span>
      {children}
    </label>
  );
}




