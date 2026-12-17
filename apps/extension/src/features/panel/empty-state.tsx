import type { ReactNode } from "react";
import type { MascotState } from "../../components/mascot";
import { Mascot } from "../../components/mascot";

interface EmptyStateProps {
  action?: ReactNode;
  children?: ReactNode;
  mascot: MascotState;
  title: string;
}

export function EmptyState({
  mascot,
  title,
  children,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 py-10 text-center">
      <Mascot size={132} state={mascot} />
      <h2 className="m-0 text-base font-semibold">{title}</h2>
      {children ? (
        <p className="text-slate m-0 max-w-70 text-sm">{children}</p>
      ) : null}
      {action ? (
        <div className="mt-2 flex flex-col items-center gap-2">{action}</div>
      ) : null}
    </div>
  );
}
