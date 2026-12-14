import { StarIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Read-only star rating. Partial stars are drawn by clipping a filled overlay. */
export function RatingStars({
  value,
  count,
  size = "sm",
  className,
}: {
  value: number;
  count?: number;
  size?: "sm" | "md";
  className?: string;
}) {
  const rating = Math.max(0, Math.min(5, value));
  const icon = size === "sm" ? "size-3.5" : "size-4.5";
  const label =
    count === 0
      ? "No ratings yet"
      : `Rated ${rating.toFixed(1)} out of 5${count !== undefined ? ` from ${count} ${count === 1 ? "review" : "reviews"}` : ""}`;

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <span role="img" aria-label={label} className="relative inline-flex">
        <span className="flex text-zinc-300 dark:text-zinc-600" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <StarIcon key={i} className={cn(icon, "fill-current")} />
          ))}
        </span>
        <span
          className="absolute inset-0 flex overflow-hidden text-amber-400"
          style={{ width: `${(rating / 5) * 100}%` }}
          aria-hidden
        >
          {Array.from({ length: 5 }, (_, i) => (
            <StarIcon key={i} className={cn(icon, "shrink-0 fill-current")} />
          ))}
        </span>
      </span>
      {count !== undefined && (
        <span aria-hidden className={cn("text-muted-foreground tabular-nums", size === "sm" ? "text-xs" : "text-sm")}>
          {count > 0 ? `${rating.toFixed(1)} (${count})` : "No reviews"}
        </span>
      )}
    </div>
  );
}
