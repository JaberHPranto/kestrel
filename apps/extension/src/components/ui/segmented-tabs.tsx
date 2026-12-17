import type { MouseEvent, ReactNode } from "react";
import { useCallback } from "react";
import { cn } from "../../lib/cn";

export interface TabItem<T extends string> {
  badge?: ReactNode;
  label: string;
  value: T;
}

interface SegmentedTabsProps<T extends string> {
  items: readonly TabItem<T>[];
  label: string;
  onChange: (value: T) => void;
  value: T;
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: SegmentedTabsProps<T>) {
  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const next = items.find(
        (item) => item.value === event.currentTarget.dataset.value
      );
      if (next) {
        onChange(next.value);
      }
    },
    [items, onChange]
  );

  return (
    <div
      aria-label={label}
      className="bg-mist grid gap-0.5 rounded-[9px] p-0.5"
      role="tablist"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            aria-selected={selected}
            className={cn(
              "flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] text-[12.5px] transition-colors",
              selected
                ? "bg-paper text-graphite font-semibold shadow-[0_0_0_1px_var(--color-hairline),0_1px_2px_rgb(29_32_38/0.08)]"
                : "text-slate hover:text-graphite font-medium"
            )}
            data-value={item.value}
            key={item.value}
            onClick={handleClick}
            role="tab"
            type="button"
          >
            {item.label}
            {item.badge}
          </button>
        );
      })}
    </div>
  );
}
