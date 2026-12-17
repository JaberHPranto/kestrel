import type { ReactNode } from "react";
import { KestrelMark } from "../../components/kestrel-mark";
import { cn } from "../../lib/cn";
import {
  AskIcon,
  CloseIcon,
  ColorIcon,
  InspectIcon,
  MeasureIcon,
  NoteIcon,
  PanelIcon,
  SpacingIcon,
  TypeIcon,
  YoinkIcon,
} from "./icons";

interface ToolButtonProps {
  children: ReactNode;
  label: string;
  onClick?: () => void;
  pressed?: boolean;
  soon?: boolean;
}

function ToolButton({
  label,
  pressed = false,
  soon = false,
  onClick,
  children,
}: ToolButtonProps) {
  return (
    <button
      aria-label={soon ? `${label} (coming soon)` : label}
      aria-pressed={soon ? undefined : pressed}
      className={cn(
        "flex size-9 items-center justify-center rounded-md transition-colors",
        pressed && "bg-ultramarine text-paper",
        !(pressed || soon) &&
          "hover:bg-graphite-soft hover:text-paper cursor-pointer text-[#c9cdd4]",
        soon && "cursor-default text-[#5d6370]"
      )}
      disabled={soon}
      onClick={onClick}
      title={soon ? `${label}: coming soon` : label}
      type="button"
    >
      {children}
    </button>
  );
}

interface ToolbarProps {
  hint: string;
  measuring: boolean;
  onClose: () => void;
  onOpenPanel: () => void;
}

/** The floating HUD toolbar at the bottom of the page. */
export function Toolbar({
  measuring,
  hint,
  onOpenPanel,
  onClose,
}: ToolbarProps) {
  return (
    <div className="pointer-events-auto fixed bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
      <p
        className="bg-graphite/90 text-paper m-0 rounded-md px-2.5 py-1 text-xs"
        role="status"
      >
        {hint}
      </p>
      <div
        aria-label="Kestrel tools"
        className="bg-graphite flex h-11 items-center gap-0.5 rounded-xl p-1 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06),0_10px_30px_-8px_rgb(29_32_38/0.45)]"
        role="toolbar"
      >
        <KestrelMark className="mr-1.5 ml-1" size={26} />
        <ToolButton label="Inspect" pressed={!measuring}>
          <InspectIcon />
        </ToolButton>
        <ToolButton label="Measure: hold Alt" pressed={measuring}>
          <MeasureIcon />
        </ToolButton>
        <ToolButton label="Spacing" soon>
          <SpacingIcon />
        </ToolButton>
        <ToolButton label="Typography" soon>
          <TypeIcon />
        </ToolButton>
        <ToolButton label="Pick a color" soon>
          <ColorIcon />
        </ToolButton>
        <ToolButton label="Yoink element" soon>
          <YoinkIcon />
        </ToolButton>
        <ToolButton label="Leave a note for your agent" soon>
          <NoteIcon />
        </ToolButton>
        <ToolButton label="Ask AI about this element" soon>
          <AskIcon />
        </ToolButton>
        <span className="mx-1 h-5 w-px bg-[#343842]" />
        <button
          className="text-paper hover:bg-graphite-soft flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-medium"
          onClick={onOpenPanel}
          type="button"
        >
          <PanelIcon />
          Open panel
        </button>
        <button
          aria-label="Turn off the inspector"
          className="hover:bg-graphite-soft hover:text-paper flex size-9 cursor-pointer items-center justify-center rounded-md text-[#c9cdd4]"
          onClick={onClose}
          title="Turn off (Esc)"
          type="button"
        >
          <CloseIcon />
        </button>
      </div>
    </div>
  );
}
