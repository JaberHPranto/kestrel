import type { BoxModel, Edges } from "@kestrel/inspector-core";

const fmt = (n: number) => (n === 0 ? "0" : `${Math.round(n * 10) / 10}`);

function SideValues({ edges, tone }: { edges: Edges; tone: string }) {
  return (
    <>
      <span className={`absolute top-1 left-1/2 -translate-x-1/2 ${tone}`}>
        {fmt(edges.top)}
      </span>
      <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 ${tone}`}>
        {fmt(edges.bottom)}
      </span>
      <span className={`absolute top-1/2 left-2 -translate-y-1/2 ${tone}`}>
        {fmt(edges.left)}
      </span>
      <span className={`absolute top-1/2 right-2 -translate-y-1/2 ${tone}`}>
        {fmt(edges.right)}
      </span>
    </>
  );
}

/** Margin, padding and content as nested boxes, with each side's value in px. */
export function BoxModelDiagram({ box }: { box: BoxModel }) {
  return (
    <div className="text-2xs relative h-40 rounded-md border border-dashed border-[#f3c9a0] bg-[rgb(234_120_30/0.06)] font-mono tabular-nums">
      <span className="absolute top-1 left-2 font-sans text-[#b25a14]">
        margin
      </span>
      <SideValues edges={box.edges.margin} tone="text-graphite" />
      <div className="absolute inset-x-9 inset-y-6 rounded-sm border border-[#a8d8b9] bg-[rgb(34_160_90/0.08)]">
        <span className="absolute top-1 left-2 font-sans text-[#1b7a46]">
          padding
        </span>
        <SideValues edges={box.edges.padding} tone="text-graphite" />
        <div className="bg-ultramarine-tint text-graphite absolute inset-x-10 inset-y-6 flex items-center justify-center rounded-xs border border-[rgb(47_91_255/0.35)]">
          {fmt(box.content.width)} × {fmt(box.content.height)}
        </div>
      </div>
    </div>
  );
}
