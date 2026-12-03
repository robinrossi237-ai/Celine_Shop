import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type AppIconVariant = "default" | "soft" | "accent" | "danger";

const variantClasses: Record<AppIconVariant, string> = {
  default: "bg-muted text-muted-foreground",
  soft: "bg-primary/10 text-primary",
  accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  danger: "bg-destructive/10 text-destructive",
};

export function AppIcon({
  icon: Icon,
  variant = "default",
  className,
}: {
  icon: LucideIcon;
  variant?: AppIconVariant;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-xl p-2", variantClasses[variant], className)}>
      <Icon className="size-4" strokeWidth={1.8} />
    </span>
  );
}
