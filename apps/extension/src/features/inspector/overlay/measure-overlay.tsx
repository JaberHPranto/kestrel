import type { Measurement, Rect } from "@kestral/inspector-core";
import { px, rectStyle } from "./geometry";

const CAP = 12;

function MeasureLine({ m }: { m: Measurement }) {
  const lo = Math.min(m.from, m.to);
  const horizontal = m.axis === "x";
  const line = horizontal
    ? { left: lo, top: m.at - 1, width: m.length, height: 2 }
    : { left: m.at - 1, top: lo, width: 2, height: m.length };
  const caps = horizontal
    ? [
        { left: lo - 1, top: m.at - CAP / 2, width: 2, height: CAP },
        { left: lo + m.length - 1, top: m.at - CAP / 2, width: 2, height: CAP },
      ]
    : [
        { left: m.at - CAP / 2, top: lo - 1, width: CAP, height: 2 },
        { left: m.at - CAP / 2, top: lo + m.length - 1, width: CAP, height: 2 },
      ];
  const label = horizontal
    ? { left: lo + m.length / 2, top: m.at - 30, transform: "translateX(-50%)" }
    : {
        left: m.at + 10,
        top: lo + m.length / 2,
        transform: "translateY(-50%)",
      };

  return (
    <>
      <div className="bg-graphite absolute" style={line} />
      {caps.map((c) => (
        <div
          className="bg-graphite absolute"
          key={`${c.left}:${c.top}`}
          style={c}
        />
      ))}
      <span
        className="bg-ruler text-graphite absolute flex h-5.5 items-center rounded-sm px-1.75 text-[11.5px] font-semibold whitespace-nowrap tabular-nums"
        style={label}
      >
        {px(m.length)}px
      </span>
    </>
  );
}

interface MeasureOverlayProps {
  measurements: Measurement[];
  target: Rect;
}

/** Distances from the selection to the element under the pointer (Alt held). */
export function MeasureOverlay({ target, measurements }: MeasureOverlayProps) {
  return (
    <>
      <div
        className="border-graphite absolute border border-dashed"
        style={rectStyle(target)}
      />
      {measurements.map((m) => (
        <MeasureLine key={`${m.axis}:${m.from}:${m.at}`} m={m} />
      ))}
    </>
  );
}
