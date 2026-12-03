import { useState, useRef, useEffect } from "react";
import { DEFAULT_PALETTE } from "./color-palette";

export function colorToHex(val: string) {
  if (!val) return "#cccccc";
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(val)) return val;
  return DEFAULT_PALETTE.find((p) => p.name.toLowerCase() === val.toLowerCase())?.value ?? "#cccccc";
}

export function ColorInput({
  value,
  onChange,
  placeholder = "Couleur (ex: Noir, Rouge sang...)",
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const suggestions = value.trim()
    ? DEFAULT_PALETTE.filter((p) => p.name.toLowerCase().includes(value.toLowerCase()))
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
      <div className="flex items-center gap-2">
        <span
          className="h-7 w-7 shrink-0 rounded-md border"
          style={{ backgroundColor: colorToHex(value) }}
        />
        <input
          value={value}
          onChange={(e) => { onChange(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>

      {open && suggestions.length > 0 && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-border bg-background shadow-lg">
          {suggestions.slice(0, 8).map((item) => (
            <button
              key={item.name}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item.name);
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-muted"
            >
              <span
                className="h-5 w-5 shrink-0 rounded-md border border-border"
                style={{ backgroundColor: item.value }}
              />
              {item.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
