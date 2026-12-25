import { cn } from "@/lib/utils";

export function Wordmark({
  inverse = false,
  compact = false,
}: {
  inverse?: boolean;
  compact?: boolean;
}) {
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "grid shrink-0 place-items-center rounded-md font-sans font-bold",
          compact ? "size-7 text-[11px]" : "size-9 text-sm",
          inverse ? "bg-apricot text-wine" : "bg-wine text-apricot",
        )}
      >
        VT
      </span>
      <span
        className={cn(
          "truncate font-serif",
          compact ? "text-sm" : "text-xl",
          inverse ? "text-cream" : "text-ink",
        )}
      >
        VistaTeacher
      </span>
    </>
  );
}
