import { CWV_LABELS, type CwvRating } from "@/lib/metrics";

const RATING_STYLES: Record<CwvRating, string> = {
  good: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  "needs-improvement": "bg-amber-50 text-amber-900 ring-amber-600/25",
  poor: "bg-rose-50 text-rose-800 ring-rose-600/20",
  unknown: "bg-slate-100 text-slate-600 ring-slate-500/15",
};

export function CwvBadge({
  rating,
  prefix = "CWV",
  size = "md",
  className = "",
}: {
  rating: CwvRating;
  prefix?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset ${RATING_STYLES[rating]} ${
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${className}`}
    >
      {prefix ? `${prefix}: ` : ""}
      {CWV_LABELS[rating]}
    </span>
  );
}
