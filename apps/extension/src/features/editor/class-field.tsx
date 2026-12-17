import type { TailwindEngine } from "@kestrel/tw-engine";
import { searchClasses } from "@kestrel/tw-engine";
import type { KeyboardEvent } from "react";
import { useCallback, useId, useMemo, useState } from "react";
import { cn } from "../../lib/cn";
import { Swatch } from "../panel/property-row";
import { describeCss, swatchFor } from "./class-preview";
import type { Chip } from "./use-class-editor";

const CHIP_STYLES: Record<Chip["status"], string> = {
  original: "bg-mist text-graphite",
  added: "bg-ultramarine-tint text-ultramarine-ink",
  off: "text-slate-soft line-through shadow-[inset_0_0_0_1px_var(--color-hairline)]",
  invalid: "text-danger shadow-[inset_0_0_0_1px_rgb(217_45_32/0.5)]",
};

const CHIP_HINT: Record<Chip["status"], string> = {
  original: "Click to switch off",
  added: "Added in Kestrel. Click to switch off",
  off: "Switched off. Click to switch back on",
  invalid: "Not a Tailwind class, so it has no styles",
};

interface ClassFieldProps {
  chips: Chip[];
  engine: TailwindEngine;
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
  onToggle: (name: string) => void;
}

function ChipView({
  chip,
  engine,
  onRemove,
  onToggle,
}: { chip: Chip } & Pick<ClassFieldProps, "engine" | "onRemove" | "onToggle">) {
  const css = engine.cssFor(chip.name);
  const swatch = css ? swatchFor(engine, css) : null;
  const toggle = useCallback(() => onToggle(chip.name), [chip.name, onToggle]);
  const remove = useCallback(() => onRemove(chip.name), [chip.name, onRemove]);
  return (
    <span
      className={cn(
        "group inline-flex items-center rounded-sm font-mono text-xs",
        CHIP_STYLES[chip.status]
      )}
    >
      <button
        aria-pressed={chip.status !== "off"}
        className="flex cursor-pointer items-center gap-1.25 py-0.75 pr-1 pl-1.75"
        onClick={toggle}
        title={CHIP_HINT[chip.status]}
        type="button"
      >
        {chip.status === "added" ? (
          <span className="bg-ultramarine size-1.25 rounded-full" />
        ) : null}
        {swatch ? <Swatch color={swatch} /> : null}
        {chip.name}
      </button>
      <button
        aria-label={`Remove ${chip.name}`}
        className="text-slate hover:bg-hairline mr-0.5 flex size-4 cursor-pointer items-center justify-center rounded-xs opacity-60 hover:opacity-100"
        onClick={remove}
        type="button"
      >
        ×
      </button>
    </span>
  );
}

/** The class list as editable chips, plus an input with Tailwind autocomplete. */
export function ClassField({
  chips,
  engine,
  onAdd,
  onRemove,
  onToggle,
}: ClassFieldProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  const taken = useMemo(
    () => new Set(chips.filter((c) => c.status !== "off").map((c) => c.name)),
    [chips]
  );
  const results = useMemo(
    () => searchClasses(engine.classNames(), query, taken),
    [engine, query, taken]
  );

  const pick = useCallback(
    (name: string) => {
      onAdd(name);
      setQuery("");
      setActive(0);
    },
    [onAdd]
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "ArrowDown" && results.length > 0) {
        event.preventDefault();
        setActive((i) => (i + 1) % results.length);
      } else if (event.key === "ArrowUp" && results.length > 0) {
        event.preventDefault();
        setActive((i) => (i - 1 + results.length) % results.length);
      } else if (event.key === "Enter") {
        event.preventDefault();
        const choice = results[active] ?? query.trim();
        if (choice) {
          pick(choice);
        }
      } else if (event.key === "Escape") {
        setQuery("");
      }
    },
    [active, pick, query, results]
  );

  const onChange = useCallback((event: { target: { value: string } }) => {
    setQuery(event.target.value);
    setActive(0);
  }, []);

  const onOptionClick = useCallback(
    (event: { currentTarget: HTMLElement }) => {
      const { name } = event.currentTarget.dataset;
      if (name) {
        pick(name);
      }
    },
    [pick]
  );

  const open = results.length > 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.25 rounded-lg p-1.75 shadow-[0_0_0_1px_var(--color-hairline)] focus-within:shadow-[0_0_0_1px_var(--color-ultramarine),0_0_0_4px_rgb(47_91_255/0.12)]">
        {chips.map((chip) => (
          <ChipView
            chip={chip}
            engine={engine}
            key={chip.name}
            onRemove={onRemove}
            onToggle={onToggle}
          />
        ))}
        <input
          aria-activedescendant={open ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open}
          aria-label="Add a class"
          className="text-graphite placeholder:text-slate-soft h-5.5 min-w-24 flex-1 border-0 bg-transparent px-1 font-mono text-xs outline-none"
          onChange={onChange}
          onKeyDown={onKeyDown}
          placeholder="Add a class"
          role="combobox"
          spellCheck={false}
          value={query}
        />
      </div>
      {open ? (
        <div
          className="bg-paper rounded-lg p-1 font-mono text-xs shadow-[0_0_0_1px_var(--color-hairline),0_12px_24px_-8px_rgb(29_32_38/0.2)]"
          id={listId}
          role="listbox"
        >
          {results.map((name, index) => {
            const css = engine.cssFor(name) ?? "";
            const swatch = swatchFor(engine, css);
            const token =
              name.includes("-") &&
              engine.profile.colors[name.slice(name.indexOf("-") + 1)] !==
                undefined;
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: options are chosen from the combobox input with the arrow keys and Enter.
              <div
                aria-selected={index === active}
                className={cn(
                  "flex h-7.5 cursor-pointer items-center gap-2.25 rounded-sm px-2",
                  index === active && "bg-ultramarine-tint"
                )}
                data-name={name}
                id={`${listId}-${index}`}
                key={name}
                onClick={onOptionClick}
                role="option"
                tabIndex={-1}
              >
                {swatch ? (
                  <Swatch color={swatch} />
                ) : (
                  <span className="size-3 shrink-0" />
                )}
                <span className="truncate">{name}</span>
                <span className="text-slate ml-auto shrink-0 truncate font-sans">
                  {token ? "your token" : describeCss(css)}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
