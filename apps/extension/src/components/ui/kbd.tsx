import { cn } from "../../lib/cn";

interface KbdProps {
  className?: string;
  keys: readonly string[];
  tone?: "light" | "dark";
}

/** A keyboard shortcut, one key per cap. */
export function Kbd({ keys, tone = "light", className }: KbdProps) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)}>
      {keys.map((key) => (
        <kbd
          className={cn(
            "text-2xs inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-xs px-1 font-sans font-medium",
            tone === "dark"
              ? "bg-graphite-soft text-[#c9cdd4]"
              : "bg-mist text-slate"
          )}
          key={key}
        >
          {key}
        </kbd>
      ))}
    </span>
  );
}
