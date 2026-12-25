interface Allowance {
  remaining: number;
  limit: number;
  resetsAt: string;
}

export function AiAllowance({ usage }: { usage: Allowance }) {
  const reset = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(usage.resetsAt));
  return (
    <div className="max-w-xl space-y-2 text-xs">
      <div className="flex flex-wrap gap-2">
        <span className="bg-muted rounded-lg px-3 py-2">
          <strong>AI actions</strong> {usage.remaining} of {usage.limit}{" "}
          remaining
        </span>
        <span className="bg-muted rounded-lg px-3 py-2">
          <strong>PDF / Word exports</strong> Unlimited
        </span>
      </div>
      <p className="text-muted-foreground leading-5">
        Monthly allowances reset {reset} at 00:00 UTC. Each lesson, worksheet or
        AI refinement uses one action. Manual edits and exports are free.
      </p>
    </div>
  );
}
