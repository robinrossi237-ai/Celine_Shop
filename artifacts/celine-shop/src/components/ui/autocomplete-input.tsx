import { useState, useRef, useEffect } from "react";

export function AutocompleteInput({
  value,
  onChange,
  suggestions,
  placeholder = "",
  className = "",
  required = false,
}: {
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  placeholder?: string;
  className?: string;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const filtered = value.trim()
    ? suggestions.filter((s) => s.toLowerCase().includes(value.toLowerCase()) && s.toLowerCase() !== value.toLowerCase())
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
        required={required}
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
      />
      {open && filtered.length > 0 && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-border bg-background shadow-lg max-h-48 overflow-y-auto">
          {filtered.slice(0, 8).map((item) => (
            <button
              key={item}
              type="button"
              onMouseDown={(e) => { e.preventDefault(); onChange(item); setOpen(false); }}
              className="flex w-full items-center px-3 py-2 text-left text-sm hover:bg-muted"
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
