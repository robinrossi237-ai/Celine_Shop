import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useGetProducts } from "@workspace/api-client-react";
import { ChevronLeft, ChevronRight, Package, Plus, Search, Sparkles, TrendingUp, ArrowUpRight, Tag, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { AppIcon } from "@/components/ui/app-icon";
import { Card } from "@/components/ui/card";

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

function SectionTitle({ title, count }: { title: string; count: number }) {
  const [, navigate] = useLocation();
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-foreground">{title}</h3>
          <p className="text-sm text-muted-foreground">{count} article(s)</p>
        </div>
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="gap-1 text-primary hover:bg-primary/5"
        onClick={() =>
          navigate(
            title === "Nouveautés"
              ? `/catalogue/Nouveaut%C3%A9s?filter=new`
              : `/catalogue/${encodeURIComponent(title)}`,
          )
        }
      >
        Voir tout
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

function stockLabel(stock: number) {
  if (stock === 0) return { text: "Rupture", className: "bg-destructive/90 text-white", show: true };
  if (stock < 7) return { text: "Stock bas", className: "bg-amber-500/90 text-white", show: true };
  return { text: "", className: "", show: false };
}

function StatCard({
  title,
  value,
  hint,
  tone,
}: {
  title: string;
  value: string;
  hint: string;
  tone: "violet" | "green" | "orange" | "blue";
}) {
  const iconMap = {
    violet: TrendingUp,
    green: ArrowUpRight,
    orange: AlertTriangle,
    blue: Tag,
  };
  const Icon = iconMap[tone];

  return (
    <Card className="border-border/50 shadow-sm overflow-hidden group">
      <div className="p-6 flex flex-col gap-2 relative">
        <div className="absolute -right-4 -top-4 w-16 h-16 rounded-full bg-primary/5 transition-transform group-hover:scale-150" />
        <div className="flex justify-between items-start mb-2">
          <p className="text-sm font-medium text-muted-foreground relative z-10">{title}</p>
          <AppIcon icon={Icon} variant="default" className="p-1 relative z-10" />
        </div>
        <h3 className="text-3xl font-bold font-serif tracking-tight relative z-10 text-foreground">
          {value}
        </h3>
        <p className="text-xs text-muted-foreground relative z-10">{hint}</p>
      </div>
    </Card>
  );
}

export default function Products() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [color, setColor] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading } = useGetProducts({
    page: 1,
    limit: 1000,
  });

  const allProducts = (data?.products ?? []) as Product[];

  const availableCategories = useMemo(
    () =>
      Array.from(
        new Set(allProducts.flatMap((product) => (product.categories?.length ? product.categories : [product.category]).filter(Boolean))),
      ).sort((a, b) => a.localeCompare(b)),
    [allProducts],
  );

  const COLOR_SWATCHES: Record<string, string> = {
    Rouge: "#dc2626", Rose: "#f472b6", Bleu: "#3b82f6", Vert: "#22c55e",
    Jaune: "#eab308", Orange: "#f97316", Violet: "#a855f7", Marron: "#92400e",
    Beige: "#d4b896", Gris: "#9ca3af", Blanc: "#f3f4f6", Noir: "#1f2937",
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

  const getColorFamily = (c: string) => {
    const lower = c.toLowerCase();
    for (const f of COLOR_FAMILIES) {
      if (f.keywords.some((k) => lower.includes(k))) return f.label;
    }
    return c;
  };

  const availableColors = useMemo(() => {
    const families = new Set<string>();
    for (const product of allProducts) {
      for (const variant of product.variants ?? []) {
        if (variant.color?.trim()) families.add(getColorFamily(variant.color.trim()));
      }
    }
    return Array.from(families).sort((a, b) => a.localeCompare(b));
  }, [allProducts]);

  const filteredProducts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return allProducts.filter((product) => {
      const productCategories = product.categories?.length ? product.categories : [product.category];
      if (category && !productCategories.includes(category)) return false;
      if (color) {
        const hasColor = (product.variants ?? []).some((variant) => getColorFamily(variant.color?.trim() ?? "") === color);
        if (!hasColor) return false;
      }
      if (!q) return true;
      return [
        product.name,
        product.category,
        ...(product.categories ?? []),
        ...(product.variants ?? []).map((variant) => variant.color),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [allProducts, category, color, debouncedSearch]);

  const isNewProduct = (product: Product) => {
    if (!product.arrivalDate) return false;
    const arrival = new Date(product.arrivalDate);
    const threshold = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return arrival >= threshold;
  };

  const getSalePercent = (product: Product) => {
    const oldPrice = product.previousSalePrice;
    if (!oldPrice || oldPrice <= product.salePrice) return null;
    return Math.round((1 - product.salePrice / oldPrice) * 100);
  };

  const newProducts = filteredProducts.filter(isNewProduct);
  const remainingProducts = filteredProducts.filter((product) => !isNewProduct(product));

  const grouped = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const product of remainingProducts) {
      const productCategories = product.categories?.length ? product.categories : [product.category];
      for (const groupName of productCategories) {
        if (!map.has(groupName)) map.set(groupName, []);
        map.get(groupName)!.push(product);
      }
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [remainingProducts]);

  const stats = useMemo(() => {
    const total = filteredProducts.length;
    const active = filteredProducts.filter((product) => (product.totalStock ?? 0) > 0).length;
    const inactive = filteredProducts.filter((product) => (product.totalStock ?? 0) <= 0).length;
    return {
      total,
      active,
      inactive,
      categories: grouped.length,
    };
  }, [filteredProducts, grouped.length]);

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-300">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Catalogue boutique
          </div>
          <div>
            <h2 className="text-3xl font-serif font-bold text-foreground">Vêtements</h2>
            <p className="mt-1 text-muted-foreground">
              Une présentation plus vitrine, avec des images plus libres et moins de cadres.
            </p>
          </div>
        </div>

        <Link
          href="/products/new"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-medium text-primary-foreground shadow-md shadow-primary/20 transition-colors hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Nouveau vêtement
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total vêtements" value={stats.total.toString()} hint="Tous statuts confondus" tone="violet" />
        <StatCard
          title="Vêtements actifs"
          value={stats.active.toString()}
          hint={`${stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0}% du total`}
          tone="green"
        />
        <StatCard
          title="Vêtements inactifs"
          value={stats.inactive.toString()}
          hint={`${stats.total > 0 ? Math.round((stats.inactive / stats.total) * 100) : 0}% du total`}
          tone="orange"
        />
        <StatCard title="Catégories" value={stats.categories.toString()} hint="Catégories visibles" tone="blue" />
      </div>

      <div className="rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher un vêtement, une catégorie ou une couleur..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 rounded-xl pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-11 rounded-xl border border-input bg-background px-3 text-sm shadow-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Catégorie</option>
              {availableCategories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <select
              className="h-11 rounded-xl border border-input bg-background px-3 text-sm shadow-sm"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            >
              <option value="">Couleur</option>
              {availableColors.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-8">
          {[...Array(3)].map((_, index) => (
            <div key={index} className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm">
              <div className="h-8 w-56 animate-pulse rounded-xl bg-muted" />
              <div className="flex gap-4 overflow-hidden">
                {[...Array(5)].map((__, cardIndex) => (
                  <div key={cardIndex} className="min-w-56 space-y-3">
                    <div className="aspect-[3/4] animate-pulse rounded-[2rem] bg-muted" />
                    <div className="h-4 w-32 animate-pulse rounded bg-muted" />
                    <div className="h-4 w-20 animate-pulse rounded bg-muted" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {newProducts.length > 0 ? (
            <section className="space-y-4">
              <SectionTitle title="Nouveautés" count={newProducts.length} />

              <div className="relative">
                <button
                  type="button"
                  className="absolute -left-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border bg-background shadow-md md:flex"
                  onClick={() => {
                    const el = document.getElementById("row-new-products");
                    el?.scrollBy({ left: -420, behavior: "smooth" });
                  }}
                  aria-label="Défiler à gauche"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div id="row-new-products" className="flex gap-5 overflow-x-auto pb-2 pr-2 scroll-smooth">
                  {newProducts.map((product) => {
                    const primaryImage = product.images?.find((image) => image.isPrimary) || product.images?.[0];
                    const stock = product.totalStock || 0;
                    const oldPrice =
                      product.previousSalePrice && Number(product.previousSalePrice) !== Number(product.salePrice)
                        ? product.previousSalePrice
                        : null;
                    const salePercent = getSalePercent(product);

                    const colorFamiliesNew = Array.from(
                      new Set((product.variants ?? []).map((v) => getColorFamily(v.color?.trim() ?? "")).filter(Boolean)),
                    ).slice(0, 6);

                    return (
                      <Link key={product.id} href={`/products/${product.id}`} className="group min-w-56 max-w-56 shrink-0">
                        <div className="space-y-3">
                          <div className="relative aspect-[3/4] overflow-hidden rounded-[2rem] bg-transparent">
                            {primaryImage ? (
                              <img
                                src={primaryImage.url}
                                alt={product.name}
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center rounded-[2rem] bg-muted/20 text-muted-foreground/30">
                                <Package className="h-12 w-12" />
                              </div>
                            )}

                            <span className="absolute left-3 top-3 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                              Nouveauté
                            </span>
                            {salePercent ? (
                              <span className="absolute right-3 top-3 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                                Solde -{salePercent}%
                              </span>
                            ) : null}
                            {colorFamiliesNew.length > 0 && (
                              <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                                {colorFamiliesNew.map((family) => (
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
                            <h4 className="line-clamp-1 font-medium text-foreground group-hover:text-primary">{product.name}</h4>
                            <div className="flex flex-wrap gap-1">
                              {(product.categories?.length ? product.categories : [product.category]).slice(0, 2).map((item) => (
                                <span key={item} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {item}
                                </span>
                              ))}
                            </div>
                            <p className="text-sm font-semibold text-emerald-600">{formatCurrency(product.salePrice)}</p>
                            {oldPrice ? (
                              <p className="text-xs text-muted-foreground line-through">{formatCurrency(oldPrice)}</p>
                            ) : null}
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{(product.variants?.length ?? 0) || 0} variantes</span>
                              <span>{stock} en stock</span>
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className="absolute -right-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border bg-background shadow-md md:flex"
                  onClick={() => {
                    const el = document.getElementById("row-new-products");
                    el?.scrollBy({ left: 420, behavior: "smooth" });
                  }}
                  aria-label="Défiler à droite"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          ) : null}

          {grouped.length === 0 ? (
            <div className="rounded-3xl border border-dashed bg-card py-24 text-center shadow-sm">
              <Package className="mx-auto mb-4 h-14 w-14 text-muted-foreground/30" />
              <h3 className="text-lg font-serif font-semibold">Aucun vêtement trouvé</h3>
              <p className="mt-2 text-sm text-muted-foreground">Ajustez vos filtres ou ajoutez un nouveau vêtement.</p>
            </div>
          ) : (
            <div className="space-y-8">
              {grouped.map(([groupName, products]) => (
                <section key={groupName} className="space-y-4">
                  <SectionTitle title={groupName} count={products.length} />

                  <div className="relative">
                    <button
                      type="button"
                      className="absolute -left-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border bg-background shadow-md md:flex"
                      onClick={() => {
                        const el = document.getElementById(`row-${groupName}`);
                        el?.scrollBy({ left: -420, behavior: "smooth" });
                      }}
                      aria-label="Défiler à gauche"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>

                    <div id={`row-${groupName}`} className="flex gap-5 overflow-x-auto pb-2 pr-2 scroll-smooth">
                      {products.map((product) => {
                        const primaryImage = product.images?.find((image) => image.isPrimary) || product.images?.[0];
                        const stock = product.totalStock || 0;
                        const oldPrice =
                          product.previousSalePrice && Number(product.previousSalePrice) !== Number(product.salePrice)
                            ? product.previousSalePrice
                            : null;
                        const salePercent = getSalePercent(product);
                        const stockMeta = stockLabel(stock);

                        const colorFamilies = Array.from(
                          new Set((product.variants ?? []).map((v) => getColorFamily(v.color?.trim() ?? "")).filter(Boolean)),
                        ).slice(0, 6);

                        return (
                          <Link
                            key={product.id}
                            href={`/products/${product.id}`}
                            className="group min-w-56 max-w-56 shrink-0"
                          >
                            <div className="space-y-3">
                              <div className="relative aspect-[3/4] overflow-hidden rounded-[2rem] bg-transparent">
                                {primaryImage ? (
                                  <img
                                    src={primaryImage.url}
                                    alt={product.name}
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center rounded-[2rem] bg-muted/20 text-muted-foreground/30">
                                    <Package className="h-12 w-12" />
                                  </div>
                                )}

                                {stockMeta.show && (
                                  <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-sm ${stockMeta.className}`}>
                                    {stockMeta.text}
                                  </span>
                                )}
                                {salePercent ? (
                                  <span className="absolute right-3 top-3 rounded-full bg-rose-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                                    -{salePercent}%
                                  </span>
                                ) : null}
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
                                <h4 className="line-clamp-1 font-medium text-foreground group-hover:text-primary">{product.name}</h4>
                                <div className="flex flex-wrap gap-1">
                                  {(product.categories?.length ? product.categories : [product.category]).slice(0, 2).map((item) => (
                                    <span key={item} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                      {item}
                                    </span>
                                  ))}
                                </div>
                                <p className="text-sm font-semibold text-emerald-600">{formatCurrency(product.salePrice)}</p>
                                {oldPrice ? (
                                  <p className="text-xs text-muted-foreground line-through">{formatCurrency(oldPrice)}</p>
                                ) : null}
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                  <span>{(product.variants?.length ?? 0) || 0} variantes</span>
                                  <span>{stock} en stock</span>
                                </div>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      className="absolute -right-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border bg-background shadow-md md:flex"
                      onClick={() => {
                        const el = document.getElementById(`row-${groupName}`);
                        el?.scrollBy({ left: 420, behavior: "smooth" });
                      }}
                      aria-label="Défiler à droite"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
