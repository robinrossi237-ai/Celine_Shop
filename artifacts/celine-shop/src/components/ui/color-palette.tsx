import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

type PaletteItem = { name: string; value: string };

export const DEFAULT_PALETTE: PaletteItem[] = [
  // Neutres essentiels
  { name: "Blanc", value: "#ffffff" },
  { name: "Blanc cassé", value: "#faf7f2" },
  { name: "Ivoire", value: "#fffff0" },
  { name: "Crème", value: "#fffdd0" },
  { name: "Noir", value: "#000000" },
  { name: "Noir charbon", value: "#1a1a1a" },
  { name: "Gris anthracite", value: "#2d2d2d" },
  { name: "Gris foncé", value: "#4b4b4b" },
  { name: "Gris moyen", value: "#808080" },
  { name: "Gris clair", value: "#c0c0c0" },
  { name: "Gris perle", value: "#e8e8e8" },
  { name: "Gris ardoise", value: "#64748b" },
  { name: "Gris acier", value: "#708090" },
  // Beiges & Nudes
  { name: "Beige", value: "#f5f5dc" },
  { name: "Beige rosé", value: "#f2e0d0" },
  { name: "Nude", value: "#e8c9a0" },
  { name: "Nude foncé", value: "#c8956c" },
  { name: "Sable", value: "#c2b280" },
  { name: "Camel", value: "#c19a6b" },
  { name: "Taupe", value: "#b79f82" },
  { name: "Taupe foncé", value: "#8b7355" },
  { name: "Champagne", value: "#f7e7ce" },
  { name: "Écru", value: "#f0ead6" },
  // Marrons & Terres
  { name: "Marron chocolat", value: "#3f1d0f" },
  { name: "Marron café", value: "#6f4e37" },
  { name: "Marron caramel", value: "#c68642" },
  { name: "Marron noisette", value: "#8b5e3c" },
  { name: "Marron cognac", value: "#9a4722" },
  { name: "Terre de Sienne", value: "#a0522d" },
  { name: "Rouille", value: "#b7410e" },
  { name: "Cannelle", value: "#d2691e" },
  // Rouges
  { name: "Rouge", value: "#ff0000" },
  { name: "Rouge sang", value: "#b91c1c" },
  { name: "Rouge carmin", value: "#9f1239" },
  { name: "Rouge bordeaux", value: "#800020" },
  { name: "Rouge cerise", value: "#dc143c" },
  { name: "Rouge tomate", value: "#ff6347" },
  { name: "Rouge brique", value: "#cb4154" },
  { name: "Rouge grenat", value: "#6b0f1a" },
  { name: "Bordeaux", value: "#722f37" },
  { name: "Bourgogne", value: "#800040" },
  // Roses
  { name: "Rose", value: "#ff69b4" },
  { name: "Rose fuchsia", value: "#ec4899" },
  { name: "Rose pâle", value: "#fbcfe8" },
  { name: "Rose poudré", value: "#f4c2c2" },
  { name: "Rose bonbon", value: "#ff85a1" },
  { name: "Rose saumon", value: "#ff9999" },
  { name: "Rose nude", value: "#e8b4b8" },
  { name: "Rose mauve", value: "#d8a0b0" },
  { name: "Rose vif", value: "#ff007f" },
  { name: "Vieux rose", value: "#c08081" },
  // Oranges & Corail
  { name: "Corail", value: "#fb7185" },
  { name: "Corail vif", value: "#ff6b6b" },
  { name: "Orange", value: "#ff8c00" },
  { name: "Orange brûlé", value: "#ea580c" },
  { name: "Orange mandarine", value: "#f28500" },
  { name: "Orange abricot", value: "#fbceb1" },
  { name: "Pêche", value: "#ffcba4" },
  { name: "Saumon", value: "#fa8072" },
  // Jaunes & Dorés
  { name: "Jaune", value: "#ffff00" },
  { name: "Jaune moutarde", value: "#d97706" },
  { name: "Jaune citron", value: "#fff44f" },
  { name: "Jaune paille", value: "#e4d96f" },
  { name: "Jaune safran", value: "#f4a300" },
  { name: "Doré", value: "#d4af37" },
  { name: "Or", value: "#ffd700" },
  { name: "Ocre", value: "#cc7722" },
  { name: "Kaki doré", value: "#bdb76b" },
  // Verts
  { name: "Vert", value: "#008000" },
  { name: "Vert émeraude", value: "#10b981" },
  { name: "Vert olive", value: "#556b2f" },
  { name: "Vert menthe", value: "#34d399" },
  { name: "Vert bouteille", value: "#006400" },
  { name: "Vert forêt", value: "#228b22" },
  { name: "Vert sauge", value: "#8fbc8f" },
  { name: "Vert kaki", value: "#78866b" },
  { name: "Vert militaire", value: "#4b5320" },
  { name: "Vert pistache", value: "#93c572" },
  { name: "Vert anis", value: "#84cc16" },
  { name: "Vert céladon", value: "#ace1af" },
  { name: "Vert d'eau", value: "#a8d8b9" },
  // Bleus
  { name: "Bleu", value: "#0000ff" },
  { name: "Bleu nuit", value: "#0f172a" },
  { name: "Bleu marine", value: "#001f5b" },
  { name: "Bleu roi", value: "#1e40af" },
  { name: "Bleu ciel", value: "#60a5fa" },
  { name: "Bleu pétrole", value: "#075985" },
  { name: "Bleu cobalt", value: "#0047ab" },
  { name: "Bleu électrique", value: "#0066ff" },
  { name: "Bleu turquoise", value: "#00ced1" },
  { name: "Bleu canard", value: "#048b9a" },
  { name: "Bleu glacier", value: "#a8d8ea" },
  { name: "Bleu poudre", value: "#b0c4de" },
  { name: "Bleu jean", value: "#5b7fa6" },
  { name: "Bleu lavande", value: "#8080ff" },
  // Violets & Mauves
  { name: "Violet", value: "#8b00ff" },
  { name: "Violet profond", value: "#6d28d9" },
  { name: "Violet aubergine", value: "#3b0764" },
  { name: "Violet prune", value: "#5c2d6e" },
  { name: "Mauve", value: "#e0b0ff" },
  { name: "Mauve foncé", value: "#9b59b6" },
  { name: "Lilas", value: "#c8a2c8" },
  { name: "Lavande", value: "#c7b8ff" },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Parme", value: "#d8b4fe" },
  { name: "Améthyste", value: "#9966cc" },
  // Métalliques & Spéciaux
  { name: "Argent", value: "#c0c0c0" },
  { name: "Bronze", value: "#cd7f32" },
  { name: "Cuivre", value: "#b87333" },
  { name: "Platine", value: "#e5e4e2" },
  { name: "Nacre", value: "#f0ead6" },
];

export function ColorPalette({
  value,
  onChange,
  palette,
  className,
  compact = false,
}: {
  value: string;
  onChange: (v: string) => void;
  palette?: PaletteItem[];
  className?: string;
  compact?: boolean;
}) {
  const items = palette ?? DEFAULT_PALETTE;
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const perPage = 10;
  const filteredItems = value.trim()
    ? items.filter((item) => item.name.toLowerCase().includes(value.toLowerCase()))
    : items;
  const pages = Math.max(1, Math.ceil(filteredItems.length / perPage));
  const start = page * perPage;
  const visible = filteredItems.slice(start, start + perPage);
  const showSuggestions = value.trim().length > 0 && filteredItems.length > 0;

  useEffect(() => {
    if (page >= pages) {
      setPage(pages - 1);
    }
  }, [page, pages]);

  // determine hex to show in color preview/input
  const findHex = (val: string) => {
    if (!val) return "#000000";
    const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(val) ? val : null;
    if (hexMatch) return val;
    const found = items.find((it) => it.name.toLowerCase() === String(val).toLowerCase());
    return found ? found.value : "#000000";
  };

  const selectedHex = findHex(value);

  if (compact) {
    return (
      <div className={`relative inline-block ${className ?? ""}`}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen((s) => !s)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border flex-shrink-0"
            style={{ backgroundColor: selectedHex }}
            aria-label="Ouvrir palette de couleurs"
          />
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Couleur (nom ou hex)"
            className="h-10 min-w-[220px] rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
          />
        </div>

        {showSuggestions ? (
          <div className="mt-2 max-h-48 overflow-y-auto rounded-md border border-border bg-background p-2 shadow-sm">
            {filteredItems.slice(0, 8).map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => {
                  onChange(item.name);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm transition hover:bg-muted"
              >
                <span
                  className="inline-block h-5 w-5 rounded-md border border-border"
                  style={{ backgroundColor: item.value }}
                />
                <span>{item.name}</span>
              </button>
            ))}
          </div>
        ) : null}

        {open ? (
          <div className="absolute z-20 mt-2 w-[320px] rounded-md border bg-card p-3 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 overflow-hidden">
                {visible.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      onChange(item.name);
                      setOpen(false);
                    }}
                    title={item.name}
                    className={`h-8 w-8 rounded-md border transition-colors flex-shrink-0 ${
                      value === item.name ? "ring-2 ring-offset-1 ring-primary" : "border-border"
                    }`}
                    style={{ backgroundColor: item.value }}
                  />
                ))}
              </div>
              {pages > 1 ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={page === 0}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border bg-background hover:bg-muted disabled:opacity-40"
                    aria-label="Précédent"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
                    disabled={page >= pages - 1}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border bg-background hover:bg-muted disabled:opacity-40"
                    aria-label="Suivant"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 overflow-hidden">
          {visible.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => onChange(item.name)}
              title={item.name}
              className={`h-8 w-8 rounded-md border transition-colors flex-shrink-0 ${
                value === item.name ? "ring-2 ring-offset-1 ring-primary" : "border-border"
              }`}
              style={{ backgroundColor: item.value }}
            />
          ))}
        </div>

        {pages > 1 ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border bg-background hover:bg-muted disabled:opacity-40"
              aria-label="Précédent"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}
              disabled={page >= pages - 1}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border bg-background hover:bg-muted disabled:opacity-40"
              aria-label="Suivant"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span
          className="inline-block h-8 w-8 rounded-md border border-border"
          style={{ backgroundColor: selectedHex }}
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Couleur (nom ou hex)"
          className="h-10 min-w-[220px] flex-1 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm"
        />
      </div>

      {showSuggestions ? (
        <div className="mt-2 max-h-48 overflow-y-auto rounded-md border border-border bg-background p-2 shadow-sm">
          {filteredItems.slice(0, 8).map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => onChange(item.name)}
              className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm transition hover:bg-muted"
            >
              <span
                className="inline-block h-5 w-5 rounded-md border border-border"
                style={{ backgroundColor: item.value }}
              />
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default ColorPalette;
