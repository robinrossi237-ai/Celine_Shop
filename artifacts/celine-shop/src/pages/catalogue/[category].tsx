import { useMemo, useState } from "react";
import { Link, useParams, useSearch } from "wouter";
import { useGetProducts } from "@workspace/api-client-react";
import { ArrowLeft, Package, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";

type Product = {
  id: number;
  name: string;
  category: string;
  categories?: string[];
  salePrice: number;
  previousSalePrice?: number | null;
  arrivalDate?: string | null;
  totalStock?: number;
  images?: Array<{ id: number; url: string; isPrimary: boolean }>;
  variants?: Array<{ id: number; color: string; size: string; quantity: number }>;
};

const COLOR_FAMILIES: { keywords: string[]; label: string }[] = [
  { keywords: ["rouge", "carmin", "bordeaux", "sang", "cramoisi"], label: "Rouge" },
  { keywords: ["rose", "fuchsia", "corail", "saumon", "magenta"], label: "Rose" },
  { keywords: ["bleu", "marine", "nuit", "roi", "ciel", "pétrole", "cobalt", "indigo", "turquoise"], label: "Bleu" },
  { keywords: ["vert", "émeraude", "olive", "menthe", "kaki", "sauge"], label: "Vert" },
  { keywords: ["jaune", "moutarde", "citron", "doré", "or"], label: "Jaune" },
  { keywords: ["orange", "brûlé", "rouille", "abricot"], label: "Orange" },
  { keywords: ["violet", "lavande", "mauve", "prune", "lilas", "aubergine"], label: "Violet" },
  { keywords: ["marron", "chocolat", "caramel", "café", "brun", "noisette", "taupe"], label: "Marron" },
  { keywords: ["beige", "crème", "ivoire", "sable", "écru"], label: "Beige" },
  { keywords: ["gris", "ardoise", "anthracite", "argent", "perle"], label: "Gris" },
  { keywords: ["blanc"], label: "Blanc" },
  { keywords: ["noir"], label: "Noir" },
];

const COLOR_SWATCHES: Record<string, string> = {
  Rouge: "#dc2626", Rose: "#f472b6", Bleu: "#3b82f6", Vert: "#22c55e",
  Jaune: "#eab308", Orange: "#f97316", Violet: "#a855f7", Marron: "#92400e",
  Beige: "#d4b896", Gris: "#9ca3af", Blanc: "#f3f4f6", Noir: "#1f2937",
};

function getColorFamily(c: string) {
  const lower = c.toLowerCase();
  for (const f of COLOR_FAMILIES) {
    if (f.keywords.some((k) => lower.includes(k))) return f.label;
  }
  return c;
}

function stockLabel(stock: number) {
  if (stock === 0) return { text: "Rupture", className: "bg-destructive/90 text-white", show: true };
  if (stock < 7) return { text: "Stock bas", className: "bg-amber-500/90 text-white", show: true };
  return { text: "", className: "", show: false };
}

function getSalePercent(product: Product) {
  const old = product.previousSalePrice;
  if (!old || old <= product.salePrice) return null;
  return Math.round((1 - product.salePrice / old) * 100);
}

function isNew(product: Product) {
  if (!product.arrivalDate) return false;
  return new Date(product.arrivalDate) >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
}

type SortKey = "default" | "price-asc" | "price-desc" | "new";

export default function CategoryCatalogue() {
  const { category } = useParams<{ category: string }>();
  const decodedCategory = decodeURIComponent(category ?? "");
  const searchString = useSearch();
  const isNewFilter = new URLSearchParams(searchString).get("filter") === "new";

  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [sort, setSort] = useState<SortKey>("default");
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading } = useGetProducts({ page: 1, limit: 1000 });
  const allProducts = (data?.products ?? []) as Product[];

  const categoryProducts = useMemo(
    () =>
      isNewFilter
        ? allProducts.filter((p) => isNew(p))
        : allProducts.filter((p) => {
            const cats = p.categories?.length ? p.categories : [p.category];
            return cats.includes(decodedCategory);
          }),
    [allProducts, decodedCategory, isNewFilter],
  );

  const availableColors = useMemo(() => {
    const families = new Set<string>();
    for (const p of categoryProducts) {
      for (const v of p.variants ?? []) {
        if (v.color?.trim()) families.add(getColorFamily(v.color.trim()));
      }
    }
    return Array.from(families).sort((a, b) => a.localeCompare(b));
  }, [categoryProducts]);

  const availableSizes = useMemo(() => {
    const sizes = new Set<string>();
    for (const p of categoryProducts) {
      for (const v of p.variants ?? []) {
        if (v.size?.trim()) sizes.add(v.size.trim());
      }
    }
    return Array.from(sizes).sort((a, b) => a.localeCompare(b));
  }, [categoryProducts]);

  const filtered = useMemo(() => {
    let list = categoryProducts;
    if (selectedColors.length > 0) {
      list = list.filter((p) =>
        (p.variants ?? []).some((v) => selectedColors.includes(getColorFamily(v.color?.trim() ?? ""))),
      );
    }
    if (selectedSizes.length > 0) {
      list = list.filter((p) =>
        (p.variants ?? []).some((v) => selectedSizes.includes(v.size?.trim() ?? "")),
      );
    }
    if (sort === "price-asc") return [...list].sort((a, b) => a.salePrice - b.salePrice);
    if (sort === "price-desc") return [...list].sort((a, b) => b.salePrice - a.salePrice);
    if (sort === "new") return [...list].sort((a, b) => (b.arrivalDate ?? "").localeCompare(a.arrivalDate ?? ""));
    return list;
  }, [categoryProducts, selectedColors, selectedSizes, sort]);

  const activeFilterCount = selectedColors.length + selectedSizes.length;

  function toggleColor(c: string) {
    setSelectedColors((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  }

  function toggleSize(s: string) {
    setSelectedSizes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  }

  function clearAll() {
    setSelectedColors([]);
    setSelectedSizes([]);
    setSort("default");
  }

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/products">
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-full border bg-background shadow-sm transition-colors hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </Link>
        <div>
          <h2 className="text-3xl font-serif font-bold text-foreground">{decodedCategory}</h2>
          <p className="text-sm text-muted-foreground">
            {isLoading ? "Chargement…" : `${filtered.length} article${filtered.length !== 1 ? "s" : ""}`}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          className="gap-2 rounded-xl"
          onClick={() => setShowFilters((v) => !v)}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filtres
          {activeFilterCount > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {activeFilterCount}
            </span>
          )}
        </Button>

        <select
          className="h-9 rounded-xl border border-input bg-background px-3 text-sm shadow-sm"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
        >
          <option value="default">Trier par défaut</option>
          <option value="price-asc">Prix croissant</option>
          <option value="price-desc">Prix décroissant</option>
          <option value="new">Nouveautés d'abord</option>
        </select>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="flex items-center gap-1 rounded-xl border border-dashed px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
          >
            <X className="h-3 w-3" />
            Effacer les filtres
          </button>
        )}

        {selectedColors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => toggleColor(c)}
            className="flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-medium shadow-sm transition-colors hover:bg-muted"
          >
            <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: COLOR_SWATCHES[c] ?? "#ccc" }} />
            {c}
            <X className="h-3 w-3 text-muted-foreground" />
          </button>
        ))}
        {selectedSizes.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => toggleSize(s)}
            className="flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-medium shadow-sm transition-colors hover:bg-muted"
          >
            {s}
            <X className="h-3 w-3 text-muted-foreground" />
          </button>
        ))}
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="rounded-2xl border bg-card p-5 shadow-sm space-y-5 animate-in fade-in slide-in-from-top-2 duration-200">
          {availableColors.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-foreground">Couleur</p>
              <div className="flex flex-wrap gap-2">
                {availableColors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleColor(c)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                      selectedColors.includes(c)
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:border-primary/50"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/10"
                      style={{ background: COLOR_SWATCHES[c] ?? "#ccc" }}
                    />
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {availableSizes.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-foreground">Taille</p>
              <div className="flex flex-wrap gap-2">
                {availableSizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSize(s)}
                    className={`rounded-xl border px-4 py-1.5 text-xs font-medium transition-all ${
                      selectedSizes.includes(s)
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground hover:border-primary/50"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[3/4] animate-pulse rounded-[2rem] bg-muted" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed bg-card py-24 text-center shadow-sm">
          <Package className="mx-auto mb-4 h-14 w-14 text-muted-foreground/30" />
          <h3 className="text-lg font-serif font-semibold">Aucun vêtement trouvé</h3>
          <p className="mt-2 text-sm text-muted-foreground">Essayez d'autres filtres.</p>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="mt-4 text-sm text-primary underline-offset-4 hover:underline"
            >
              Effacer les filtres
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((product) => {
            const primaryImage = product.images?.find((img) => img.isPrimary) || product.images?.[0];
            const stock = product.totalStock ?? 0;
            const stockMeta = stockLabel(stock);
            const salePercent = getSalePercent(product);
            const newProduct = isNew(product);
            const oldPrice =
              product.previousSalePrice && Number(product.previousSalePrice) !== Number(product.salePrice)
                ? product.previousSalePrice
                : null;
            const colorFamilies = Array.from(
              new Set((product.variants ?? []).map((v) => getColorFamily(v.color?.trim() ?? "")).filter(Boolean)),
            ).slice(0, 6);

            return (
              <Link key={product.id} href={`/products/${product.id}`} className="group">
                <div className="space-y-3">
                  <div className="relative aspect-[3/4] overflow-hidden rounded-[2rem] bg-muted/20">
                    {primaryImage ? (
                      <img
                        src={primaryImage.url}
                        alt={product.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground/30">
                        <Package className="h-12 w-12" />
                      </div>
                    )}

                    <div className="absolute left-3 top-3 flex flex-col gap-1">
                      {newProduct && (
                        <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                          Nouveau
                        </span>
                      )}
                      {stockMeta.show && (
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-sm ${stockMeta.className}`}>
                          {stockMeta.text}
                        </span>
                      )}
                    </div>

                    {salePercent && (
                      <span className="absolute right-3 top-3 rounded-full bg-rose-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                        -{salePercent}%
                      </span>
                    )}

                    {colorFamilies.length > 0 && (
                      <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                        {colorFamilies.map((family) => (
                          <span
                            key={family}
                            title={family}
                            className="h-3.5 w-3.5 rounded-full border-2 border-white shadow-sm"
                            style={{ background: COLOR_SWATCHES[family] ?? "#ccc" }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 px-1">
                    <h4 className="line-clamp-1 text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                      {product.name}
                    </h4>
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-emerald-600">{formatCurrency(product.salePrice)}</span>
                      {oldPrice && (
                        <span className="text-xs text-muted-foreground line-through">{formatCurrency(oldPrice)}</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {product.variants?.length ?? 0} variante{(product.variants?.length ?? 0) !== 1 ? "s" : ""}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
