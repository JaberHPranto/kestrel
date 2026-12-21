import type {
  CritiqueElement,
  CritiqueFix,
  CritiquePoint,
  Severity,
} from "@kestrel/inspector-core";
import { useCallback } from "react";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/cn";
import { CheckIcon } from "../hud/icons";

const SEVERITY: Record<Severity, { dot: string; label: string }> = {
  high: { dot: "bg-danger", label: "Fix first" },
  medium: { dot: "bg-[#C4741A]", label: "Worth fixing" },
  low: { dot: "bg-slate", label: "Polish" },
};

const CATEGORY_NAMES: Record<CritiquePoint["category"], string> = {
  spacing: "Spacing",
  alignment: "Alignment",
  hierarchy: "Hierarchy",
  typography: "Type",
  color: "Color",
  contrast: "Contrast",
  consistency: "Consistency",
  touch: "Touch target",
};

/** A fix's classes: removed ones struck through, added ones in selection blue (grey if unbuildable). */
export function ClassDiff({
  fix,
  isBuildable,
}: {
  fix: CritiqueFix;
  isBuildable: (name: string) => boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1 font-mono text-[11.5px]">
      {fix.remove.map((name) => (
        <span
          className="bg-mist text-slate rounded-[5px] px-1.5 py-0.5 line-through decoration-1"
          key={`-${name}`}
          title="Remove"
        >
          {name}
        </span>
      ))}
      {fix.add.map((name) => (
        <span
          className={cn(
            "rounded-[5px] px-1.5 py-0.5",
            isBuildable(name)
              ? "text-ultramarine-ink bg-[#EEF2FF]"
              : "bg-mist text-slate"
          )}
          key={`+${name}`}
          title={
            isBuildable(name)
              ? "Add"
              : "Not a Tailwind class on this page; it can't be tried"
          }
        >
          +{name}
        </span>
      ))}
    </div>
  );
}

/** `<button> "Get started"`, or the component name when it has one. */
export function elementName(element: CritiqueElement): string {
  const name =
    element.label === element.tag ? `<${element.tag}>` : element.label;
  return element.text ? `${name} "${element.text}"` : name;
}

interface PointCardProps {
  element: CritiqueElement | null;
  /** Classes in the fix that this page's Tailwind can build (others can't be tried). */
  isBuildable: (name: string) => boolean;
  noted: boolean;
  onNote: (point: CritiquePoint) => void;
  onReveal: (ref: string) => void;
  onTry: (point: CritiquePoint) => void;
  onUndo: (point: CritiquePoint) => void;
  point: CritiquePoint;
  tried: boolean;
}

/** One thing to fix: what, where, why, and the class change that fixes it. */
export function PointCard({
  element,
  isBuildable,
  noted,
  onNote,
  onReveal,
  onTry,
  onUndo,
  point,
  tried,
}: PointCardProps) {
  const severity = SEVERITY[point.severity];
  const reveal = useCallback(() => {
    if (element) {
      onReveal(element.ref);
    }
  }, [element, onReveal]);
  const tryIt = useCallback(() => onTry(point), [onTry, point]);
  const undo = useCallback(() => onUndo(point), [onUndo, point]);
  const note = useCallback(() => onNote(point), [onNote, point]);

  const { fix } = point;
  const buildable = fix ? fix.add.filter(isBuildable) : [];
  const canTry = Boolean(
    element && fix && (buildable.length || fix.remove.length)
  );

  return (
    <li
      className={cn(
        "flex flex-col gap-2 px-4 py-3.5 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]",
        tried &&
          "shadow-[inset_2px_0_0_var(--color-ultramarine),inset_0_-1px_0_var(--color-hairline-soft)]"
      )}
      data-point={point.id}
    >
      <div className="text-slate flex items-center gap-2 text-[11.5px]">
        <span className="text-graphite flex items-center gap-1.5 font-medium">
          <span className={cn("size-1.75 rounded-full", severity.dot)} />
          {severity.label}
        </span>
        <span>·</span>
        <span>{CATEGORY_NAMES[point.category]}</span>
      </div>
      <h3 className="m-0 text-[13.5px] leading-[1.35] font-semibold">
        {point.title}
      </h3>
      {point.detail ? (
        <p className="text-slate m-0 text-[12.5px] leading-[1.5]">
          {point.detail}
        </p>
      ) : null}
      {element ? (
        <button
          className="text-graphite hover:text-ultramarine-ink -mx-1 max-w-full cursor-pointer self-start truncate rounded-sm px-1 text-left font-mono text-[11.5px] hover:bg-[#EEF2FF]"
          onClick={reveal}
          title="Show it on the page"
          type="button"
        >
          {elementName(element)}
        </button>
      ) : null}
      {fix ? <ClassDiff fix={fix} isBuildable={isBuildable} /> : null}
      <div className="-ml-2 flex flex-wrap gap-0.5">
        {canTry && !tried ? (
          <Button onClick={tryIt} size="sm" variant="ghost">
            Try it
          </Button>
        ) : null}
        {tried ? (
          <Button onClick={undo} size="sm" variant="ghost">
            Undo
          </Button>
        ) : null}
        <Button
          className={cn(noted && "text-[#1F7A4D]")}
          disabled={noted}
          onClick={note}
          size="sm"
          variant="ghost"
        >
          {noted ? (
            <>
              <CheckIcon height={13} width={13} />
              Noted
            </>
          ) : (
            "Add note"
          )}
        </Button>
      </div>
    </li>
  );
}
