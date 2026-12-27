import { STATUS_LABELS, type DisplayStatus } from "@/lib/metrics";

const STATUS_STYLES: Record<DisplayStatus, { pill: string; dot: string }> = {
  up: { pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
  degraded: { pill: "bg-amber-50 text-amber-900 ring-amber-600/25", dot: "bg-amber-500" },
  down: { pill: "bg-rose-50 text-rose-800 ring-rose-600/20", dot: "bg-rose-500" },
  pending: { pill: "bg-slate-100 text-slate-700 ring-slate-500/20", dot: "bg-slate-400" },
  paused: { pill: "bg-slate-100 text-slate-600 ring-slate-500/15", dot: "bg-slate-400" },
};

export function StatusBadge({
  status,
  size = "md",
  className = "",
}: {
  status: DisplayStatus;
  size?: "sm" | "md";
  className?: string;
}) {
  const styles = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset ${styles.pill} ${
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${className}`}
    >
      <span className={`size-1.5 rounded-full ${styles.dot}`} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function StatusDot({ status, className = "" }: { status: DisplayStatus; className?: string }) {
  return (
    <span
      className={`inline-block size-2.5 rounded-full ${STATUS_STYLES[status].dot} ${className}`}
      aria-hidden="true"
    />
  );
}
