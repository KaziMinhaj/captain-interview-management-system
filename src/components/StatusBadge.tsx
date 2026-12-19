import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Colour by what the stage means, not by its (admin-editable) name. */
export function StatusBadge({ name, kind }: { name: string; kind: string }) {
  const style: Record<string, string> = {
    HIRED: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
    WAITING: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  };
  const variant = kind === "REJECTED" ? "destructive" : kind === "WITHDRAWN" ? "outline" : kind === "ACTIVE" ? "secondary" : "default";
  return (
    <Badge variant={variant} className={cn(style[kind])}>
      {name}
    </Badge>
  );
}
