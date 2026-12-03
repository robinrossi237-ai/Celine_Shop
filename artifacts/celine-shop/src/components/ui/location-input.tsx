import { useState, useRef, useEffect } from "react";

// Rangées A→H, colonnes 1→6
const ROWS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const COLS = [1, 2, 3, 4, 5, 6];
export const ALL_LOCATIONS = ROWS.flatMap((r) => COLS.map((c) => `${r}${c}`));

export function LocationInput({
  value,
  onChange,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const suggestions = value.trim()
    ? ALL_LOCATIONS.filter((loc) => loc.toLowerCase().startsWith(value.toLowerCase()))
    : [];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <input
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder="Ex: A1, B3, H6..."
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
      />

      {/* Grille visuelle */}
      {open && !value.trim() && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-border bg-background p-3 shadow-lg">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Sélectionner un emplacement</p>
          <div className="grid grid-cols-6 gap-1">
            {ALL_LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); onChange(loc); setOpen(false); }}
                className={`rounded-md border py-1.5 text-center text-xs font-medium transition-colors hover:bg-primary hover:text-primary-foreground ${
                  value === loc ? "bg-primary text-primary-foreground" : "border-border bg-muted"
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Suggestions filtrées */}
      {open && value.trim() && suggestions.length > 0 && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-border bg-background shadow-lg">
          {suggestions.map((loc) => (
            <button
              key={loc}
              type="button"
              onMouseDown={(e) => { e.preventDefault(); onChange(loc); setOpen(false); }}
              className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted"
            >
              <span className="inline-flex h-6 w-8 items-center justify-center rounded-md bg-primary/10 text-xs font-bold text-primary">
                {loc}
              </span>
              <span className="text-muted-foreground text-xs">
                Rangée {loc[0]} — Colonne {loc.slice(1)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
