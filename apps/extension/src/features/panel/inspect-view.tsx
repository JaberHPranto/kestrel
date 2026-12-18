import type { Edges } from "@kestrel/inspector-core";
import { elementReference } from "@kestrel/inspector-core";
import { spacingClass } from "@kestrel/tw-engine";
import { useCallback, useState } from "react";
import { Button } from "../../components/ui/button";
import type { ElementSnapshot } from "../../lib/snapshot";
import { CopyIcon } from "../hud/icons";
import { BoxModelDiagram } from "./box-model-diagram";
import { PropertyGrid, PropertyRow, Section, Swatch } from "./property-row";

const round = (n: number) => Math.round(n * 10) / 10;

/** "p-6 · 24px" when all four sides match, otherwise the four values. */
function describeEdges(edges: Edges, utility: "p" | "m") {
  const { top, right, bottom, left } = edges;
  if (top === right && right === bottom && bottom === left) {
    return {
      className: spacingClass(utility, top).className,
      detail: `${round(top)}px, all sides`,
    };
  }
  if (top === bottom && left === right) {
    const x = spacingClass(utility === "p" ? "px" : "mx", left).className;
    const y = spacingClass(utility === "p" ? "py" : "my", top).className;
    return {
      className: `${x} ${y}`,
      detail: `${round(left)} / ${round(top)}px`,
    };
  }
  return {
    className: null,
    detail: `${round(top)} ${round(right)} ${round(bottom)} ${round(left)}`,
  };
}

const firstFamily = (stack: string) =>
  stack.split(",")[0]?.replaceAll('"', "").trim() ?? stack;
const isTransparent = (color: string) =>
  color === "transparent" || color === "rgba(0, 0, 0, 0)";

function CopyButton({
  caption = "Copy",
  label,
  text,
  title,
}: {
  caption?: string;
  label: string;
  text: string;
  title?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  }, [text]);
  const shown: string = copied ? "Copied" : caption;
  return (
    <Button
      aria-label={label}
      className="shrink-0"
      onClick={copy}
      size="sm"
      title={title}
      variant="ghost"
    >
      <CopyIcon />
      {shown}
    </Button>
  );
}

export function InspectView({ snapshot }: { snapshot: ElementSnapshot }) {
  const { description, box, styles } = snapshot;
  const padding = describeEdges(box.edges.padding, "p");
  const margin = describeEdges(box.edges.margin, "m");
  const gapPx = Number.parseFloat(styles.gap);

  return (
    <div className="flex flex-col">
      <section className="flex flex-col gap-1 px-4 pt-3 pb-4 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold tracking-[-0.01em]">
            {description.label}
          </span>
          {description.slot ? (
            <span className="bg-mist text-slate rounded-[5px] px-1.5 py-px text-[11.5px]">
              shadcn {description.label}
            </span>
          ) : null}
        </div>
        {snapshot.target.text || snapshot.target.context ? (
          <p className="text-slate m-0 truncate text-[13px]">
            {snapshot.target.text ? `"${snapshot.target.text}"` : ""}
            {snapshot.target.text && snapshot.target.context ? " " : ""}
            {snapshot.target.context ? `inside ${snapshot.target.context}` : ""}
          </p>
        ) : null}
        <div className="flex items-center gap-2">
          <code
            className="text-slate min-w-0 flex-1 truncate font-mono text-xs"
            title={description.selector}
          >
            {description.selector || description.tag}
          </code>
          <CopyButton
            caption="Copy for Claude Code"
            label="Copy element for Claude Code"
            text={elementReference(snapshot.target, snapshot.page)}
            title="Copies what Claude Code needs to find this element: its text, where it sits, its source when known, and the selector"
          />
        </div>
        {snapshot.source ? (
          <div className="flex items-center gap-2">
            <code
              className="text-ultramarine-ink min-w-0 flex-1 truncate font-mono text-xs"
              title={snapshot.source}
            >
              {snapshot.source}
            </code>
            <CopyButton label="Copy source location" text={snapshot.source} />
          </div>
        ) : null}
      </section>

      <Section title="Box model">
        <BoxModelDiagram box={box} />
      </Section>

      <Section
        aside={
          description.classes.length > 0 ? (
            <CopyButton
              label="Copy classes"
              text={description.classes.join(" ")}
            />
          ) : null
        }
        title="Classes"
      >
        {description.classes.length > 0 ? (
          <ul className="m-0 flex list-none flex-wrap gap-1.25 p-0 font-mono text-xs">
            {description.classes.map((name) => (
              <li className="bg-mist rounded-sm px-1.75 py-0.75" key={name}>
                {name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate m-0 text-xs">This element has no classes.</p>
        )}
      </Section>

      <Section title="Layout">
        <PropertyGrid>
          <PropertyRow label="Size">
            <span className="tabular-nums">
              {round(box.border.width)} × {round(box.border.height)}
            </span>
          </PropertyRow>
          <PropertyRow label="Padding">
            {padding.className ? (
              <code className="font-mono">{padding.className}</code>
            ) : null}
            <span className="text-slate ml-auto">{padding.detail}</span>
          </PropertyRow>
          <PropertyRow label="Margin">
            {margin.className ? (
              <code className="font-mono">{margin.className}</code>
            ) : null}
            <span className="text-slate ml-auto">{margin.detail}</span>
          </PropertyRow>
          {Number.isFinite(gapPx) ? (
            <PropertyRow label="Gap">
              <code className="font-mono">
                {spacingClass("gap", gapPx).className}
              </code>
              <span className="text-slate ml-auto">{round(gapPx)}px</span>
            </PropertyRow>
          ) : null}
          <PropertyRow label="Display">
            <span>{styles.display}</span>
            {styles.position === "static" ? null : (
              <span className="text-slate ml-auto">{styles.position}</span>
            )}
          </PropertyRow>
          <PropertyRow label="Radius">
            <span>{styles.borderRadius}</span>
          </PropertyRow>
          <PropertyRow label="Fill">
            {isTransparent(styles.backgroundColor) ? (
              <span className="text-slate">None</span>
            ) : (
              <>
                <Swatch color={styles.backgroundColor} />
                <span className="truncate">{styles.backgroundColor}</span>
              </>
            )}
          </PropertyRow>
        </PropertyGrid>
      </Section>

      <Section title="Text">
        <PropertyGrid>
          <PropertyRow label="Font">
            <span className="truncate">{firstFamily(styles.fontFamily)}</span>
          </PropertyRow>
          <PropertyRow label="Size">
            <span className="tabular-nums">
              {styles.fontSize} / {styles.lineHeight}
            </span>
            <span className="text-slate ml-auto">
              weight {styles.fontWeight}
            </span>
          </PropertyRow>
          <PropertyRow label="Color">
            <Swatch color={styles.color} />
            <span className="truncate">{styles.color}</span>
          </PropertyRow>
        </PropertyGrid>
      </Section>
    </div>
  );
}
