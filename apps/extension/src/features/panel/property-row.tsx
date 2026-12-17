import type { ReactNode } from "react";

export function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5 px-4 pt-3.5 pb-4 shadow-[inset_0_-1px_0_var(--color-hairline-soft)]">
      <div className="flex items-center justify-between">
        <h2 className="m-0 text-sm font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function PropertyGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-2 gap-y-2 text-xs">
      {children}
    </div>
  );
}

export function PropertyRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <>
      <span className="text-slate">{label}</span>
      <div className="bg-mist flex h-7 min-w-0 items-center gap-2 rounded-[7px] px-2.25">
        {children}
      </div>
    </>
  );
}

export function Swatch({ color }: { color: string }) {
  return (
    <span
      className="size-3 shrink-0 rounded-[3px] shadow-[inset_0_0_0_1px_rgb(29_32_38/0.18)]"
      style={{ background: color }}
    />
  );
}
