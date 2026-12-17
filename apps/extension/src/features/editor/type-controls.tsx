import type { TailwindEngine, TypeGroup } from "@kestrel/tw-engine";
import {
  currentTypeClass,
  setTypeClass,
  typeOptions,
} from "@kestrel/tw-engine";
import type { ChangeEvent } from "react";
import { useCallback, useMemo } from "react";
import { cn } from "../../lib/cn";
import type { StyleSummary } from "../../lib/snapshot";
import { PropertyGrid } from "../panel/property-row";

interface TypeControlsProps {
  applied: string[];
  engine: TailwindEngine;
  onChange: (classes: string[]) => void;
  styles: StyleSummary;
}

const SELECT =
  "border-hairline focus:border-ultramarine h-7.5 min-w-0 flex-1 cursor-pointer rounded-sm border bg-paper px-1.5 font-mono text-xs outline-none";
const STEP =
  "border-hairline text-slate hover:bg-mist hover:text-graphite flex size-7.5 shrink-0 cursor-pointer items-center justify-center rounded-sm border text-sm disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";

const px = (value: string) => {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? `${Math.round(n * 10) / 10}px` : value;
};

interface RowProps extends Omit<TypeControlsProps, "styles"> {
  /** What the element shows when no class sets this, e.g. "16px". */
  fromPage: string;
  group: TypeGroup;
  label: string;
  /** Show − and + to step through the options. */
  stepper?: boolean;
}

function TypeRow({
  applied,
  engine,
  fromPage,
  group,
  label,
  onChange,
  stepper = false,
}: RowProps) {
  const options = useMemo(
    () => typeOptions(group, engine.theme),
    [engine, group]
  );
  const current = currentTypeClass(applied, group, engine.theme);
  const known = options.some((o) => o.className === current);
  const index = options.findIndex((o) => o.className === current);

  const set = useCallback(
    (next: string | null) =>
      onChange(setTypeClass(applied, group, next, engine.theme)),
    [applied, engine, group, onChange]
  );
  const onSelect = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => set(event.target.value || null),
    [set]
  );
  const down = useCallback(() => {
    const next = options[index - 1];
    if (next) {
      set(next.className);
    }
  }, [index, options, set]);
  const up = useCallback(() => {
    const next = options[index === -1 ? 0 : index + 1];
    if (next) {
      set(next.className);
    }
  }, [index, options, set]);

  return (
    <>
      <span className="text-slate">{label}</span>
      <div className="flex min-w-0 gap-1">
        <select
          aria-label={label}
          className={SELECT}
          onChange={onSelect}
          value={current ?? ""}
        >
          <option value="">From the page · {fromPage}</option>
          {current && !known ? (
            <option value={current}>{current}</option>
          ) : null}
          {options.map((o) => (
            <option key={o.className} value={o.className}>
              {o.className} · {o.detail}
            </option>
          ))}
        </select>
        {stepper ? (
          <>
            <button
              aria-label={`Smaller ${label.toLowerCase()}`}
              className={STEP}
              disabled={index <= 0}
              onClick={down}
              type="button"
            >
              −
            </button>
            <button
              aria-label={`Larger ${label.toLowerCase()}`}
              className={STEP}
              disabled={index === options.length - 1}
              onClick={up}
              type="button"
            >
              +
            </button>
          </>
        ) : null}
      </div>
    </>
  );
}

const ALIGN_LABELS: Record<string, string> = {
  "text-left": "Left",
  "text-center": "Center",
  "text-right": "Right",
  "text-justify": "Justify",
};

interface AlignButtonProps {
  active: boolean;
  className: string;
  fromPage: boolean;
  name: string;
  onPick: (className: string, active: boolean) => void;
}

function AlignButton({
  active,
  className,
  fromPage,
  name,
  onPick,
}: AlignButtonProps) {
  const pick = useCallback(
    () => onPick(className, active),
    [active, className, onPick]
  );
  return (
    <button
      aria-pressed={active}
      className={cn(
        "flex-1 cursor-pointer rounded-xs py-1 text-xs",
        active &&
          "bg-paper text-graphite shadow-[0_1px_2px_rgb(29_32_38/0.12)]",
        !active && "text-slate hover:text-graphite",
        fromPage && "text-graphite underline decoration-dotted"
      )}
      onClick={pick}
      title={fromPage ? `${name} (from the page)` : className}
      type="button"
    >
      {name}
    </button>
  );
}

function AlignRow({ applied, engine, onChange, styles }: TypeControlsProps) {
  const current = currentTypeClass(applied, "align", engine.theme);
  const pageAlign = `text-${styles.textAlign === "start" ? "left" : styles.textAlign}`;
  // Clicking the active one again goes back to what the page had.
  const pick = useCallback(
    (className: string, active: boolean) =>
      onChange(
        setTypeClass(applied, "align", active ? null : className, engine.theme)
      ),
    [applied, engine, onChange]
  );
  return (
    <>
      <span className="text-slate">Align</span>
      <fieldset className="bg-mist m-0 flex rounded-sm border-0 p-0.5">
        <legend className="sr-only">Text alignment</legend>
        {Object.entries(ALIGN_LABELS).map(([className, name]) => (
          <AlignButton
            active={current === className}
            className={className}
            fromPage={!current && pageAlign === className}
            key={className}
            name={name}
            onPick={pick}
          />
        ))}
      </fieldset>
    </>
  );
}

/** Font size, weight, line height, letter spacing and alignment, each as one Tailwind class. */
export function TypeControls(props: TypeControlsProps) {
  const { styles } = props;
  return (
    <PropertyGrid>
      <TypeRow
        {...props}
        fromPage={px(styles.fontSize)}
        group="size"
        label="Size"
        stepper
      />
      <TypeRow
        {...props}
        fromPage={styles.fontWeight}
        group="weight"
        label="Weight"
        stepper
      />
      <TypeRow
        {...props}
        fromPage={
          styles.lineHeight === "normal" ? "normal" : px(styles.lineHeight)
        }
        group="leading"
        label="Line height"
      />
      <TypeRow
        {...props}
        fromPage={
          styles.letterSpacing === "normal"
            ? "normal"
            : px(styles.letterSpacing)
        }
        group="tracking"
        label="Spacing"
      />
      <AlignRow {...props} />
    </PropertyGrid>
  );
}
