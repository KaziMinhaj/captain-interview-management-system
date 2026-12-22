import { Check, X } from "lucide-react";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export type StepperStatus = { id: string; name: string; kind: string };

/**
 * Progress through the job's statuses. "Reached" comes from the status history (statuses can be
 * moved in any order), the current status is ringed, the rest are grey. A Rejected or Withdrawn
 * status is shown only when the candidate is in it, as the last step.
 */
export function StatusStepper({ statuses, enteredAt, currentId, days }: {
  statuses: StepperStatus[];
  enteredAt: Record<string, Date>;
  currentId: string;
  days: number;
}) {
  const current = statuses.find((s) => s.id === currentId);
  const steps = statuses.filter((s) => s.kind === "ACTIVE" || s.kind === "HIRED" || s.id === currentId);
  const closed = current?.kind === "REJECTED" || current?.kind === "WITHDRAWN";
  return (
    <div className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
      <ol className="flex min-w-0 flex-1 items-start overflow-x-auto pb-1" aria-label="Status progress">
        {steps.map((s, i) => {
          const isCurrent = s.id === currentId;
          const reached = !!enteredAt[s.id] && !isCurrent;
          const bad = isCurrent && closed;
          return (
            <li key={s.id} className="flex min-w-24 flex-1 flex-col items-center gap-1 text-center" aria-current={isCurrent ? "step" : undefined}>
              <div className="flex w-full items-center">
                <div className={cn("h-0.5 flex-1", i === 0 ? "bg-transparent" : reached || isCurrent ? "bg-primary" : "bg-border", bad && "bg-destructive")} />
                <div
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold",
                    reached && "border-primary bg-primary text-primary-foreground",
                    isCurrent && !bad && "border-primary bg-background text-primary ring-4 ring-primary/15",
                    bad && "border-destructive bg-destructive text-white",
                    !reached && !isCurrent && "border-border bg-background text-muted-foreground",
                  )}
                >
                  {bad ? <X className="size-4" aria-hidden /> : reached ? <Check className="size-4" aria-hidden /> : i + 1}
                </div>
                <div className={cn("h-0.5 flex-1", i === steps.length - 1 ? "bg-transparent" : reached ? "bg-primary" : "bg-border")} />
              </div>
              <span className={cn("text-sm", isCurrent ? "font-semibold" : "text-muted-foreground")}>{s.name}</span>
              <span className="text-xs text-muted-foreground">{enteredAt[s.id] ? fmtDate(enteredAt[s.id]) : "\u00a0"}</span>
            </li>
          );
        })}
      </ol>
      <div className="shrink-0 rounded-lg bg-muted px-6 py-3 text-center">
        <div className="text-2xl font-semibold">{days} {days === 1 ? "day" : "days"}</div>
        <div className="text-xs text-muted-foreground">in current status</div>
      </div>
    </div>
  );
}
