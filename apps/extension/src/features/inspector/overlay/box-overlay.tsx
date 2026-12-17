import type { BoxModel, ElementDescription } from "@kestral/inspector-core";
import { px, rectStyle, ringStrips } from "./geometry";

interface BoxOverlayProps {
  box: BoxModel;
  description: ElementDescription;
  variant: "hover" | "selected";
}

const TAG_HEIGHT = 20;

function NameTag({ box, description, variant }: BoxOverlayProps) {
  const above = box.border.y - TAG_HEIGHT - 4 >= 0;
  const top = above ? box.border.y - TAG_HEIGHT - 4 : box.border.y + 4;
  const showTag = description.slot !== null;
  return (
    <span
      className={
        variant === "selected"
          ? "bg-ultramarine text-paper absolute flex h-5 items-center gap-1.5 rounded-[5px] px-1.75 text-[11.5px] font-semibold whitespace-nowrap"
          : "bg-paper text-ultramarine-ink absolute flex h-5 items-center gap-1.5 rounded-[5px] px-1.75 text-[11.5px] font-medium whitespace-nowrap shadow-[0_0_0_1px_var(--color-hairline)]"
      }
      style={{ left: Math.max(4, box.border.x), top }}
    >
      {description.label}
      {showTag ? (
        <span
          className={
            variant === "selected"
              ? "font-normal text-[#dce4ff]"
              : "text-slate font-normal"
          }
        >
          {description.tag}
        </span>
      ) : null}
    </span>
  );
}

function Handles({ box }: { box: BoxModel }) {
  const { x, y, width, height } = box.border;
  const corners = [
    [x, y],
    [x + width, y],
    [x, y + height],
    [x + width, y + height],
  ] as const;
  return (
    <>
      {corners.map(([cx, cy]) => (
        <span
          className="border-ultramarine bg-paper absolute size-1.75 border-[1.5px]"
          key={`${cx}:${cy}`}
          style={{ left: cx - 3.5, top: cy - 3.5 }}
        />
      ))}
    </>
  );
}

/** Draws one element's box model: margin and padding hatching, outline, name and size. */
export function BoxOverlay({ box, description, variant }: BoxOverlayProps) {
  const selected = variant === "selected";
  return (
    <>
      {ringStrips(box.margin, box.border).map((r) => (
        <div
          className="hatch-margin absolute"
          key={`m${r.x}:${r.y}:${r.width}`}
          style={rectStyle(r)}
        />
      ))}
      {ringStrips(box.padding, box.content).map((r) => (
        <div
          className="hatch-padding absolute"
          key={`p${r.x}:${r.y}:${r.width}`}
          style={rectStyle(r)}
        />
      ))}
      {selected ? (
        <div
          className="absolute border border-dashed border-[rgb(47_91_255/0.45)]"
          style={rectStyle(box.content)}
        />
      ) : null}
      <div
        className={
          selected
            ? "border-ultramarine absolute border-[1.5px]"
            : "absolute border border-[rgb(47_91_255/0.7)]"
        }
        style={rectStyle(box.border)}
      />
      {selected ? <Handles box={box} /> : null}
      <NameTag box={box} description={description} variant={variant} />
      {selected ? (
        <span
          className="bg-ultramarine text-paper absolute flex h-5 -translate-x-1/2 items-center rounded-[5px] px-1.75 text-[11.5px] font-medium whitespace-nowrap tabular-nums"
          style={{
            left: box.border.x + box.border.width / 2,
            top: box.border.y + box.border.height + 8,
          }}
        >
          {px(box.border.width)} × {px(box.border.height)}
        </span>
      ) : null}
    </>
  );
}
