import type { ReactNode } from "react";
import { KestrelMark } from "../../components/kestrel-mark";
import { cn } from "../../lib/cn";
import type { Tool } from "../inspector/store";
import {
  AskIcon,
  CloseIcon,
  ColorIcon,
  CssIcon,
  DockIcon,
  InspectIcon,
  MeasureIcon,
  NoteIcon,
  PanelIcon,
  SpacingIcon,
  TypeIcon,
  YoinkIcon,
} from "./icons";
import type { Dock } from "./use-toolbar-dock";

interface ToolButtonProps {
  /** A count shown on the button, e.g. how many notes the page has. */
  badge?: number;
  children: ReactNode;
  label: string;
  onClick?: () => void;
  pressed?: boolean;
  soon?: boolean;
  /** An on/off switch rather than a tool: shown lit, not filled, so tools stand out. */
  toggle?: boolean;
}

function ToolButton({
  badge = 0,
  label,
  pressed = false,
  soon = false,
  toggle = false,
  onClick,
  children,
}: ToolButtonProps) {
  return (
    <button
      aria-label={soon ? `${label} (coming soon)` : label}
      aria-pressed={soon ? undefined : pressed}
      className={cn(
        "relative flex size-9 items-center justify-center rounded-md transition-colors",
        pressed && !toggle && "bg-ultramarine text-paper",
        pressed &&
          toggle &&
          "bg-graphite-soft hover:text-paper cursor-pointer text-[#9db4ff]",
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
      {badge > 0 ? (
        <span className="bg-ultramarine text-paper border-graphite absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 px-0.5 font-mono text-[10px] leading-none">
          {badge}
        </span>
      ) : null}
    </button>
  );
}

interface ToolbarProps {
  /** A card shown between the hint and the toolbar, such as a picked color. */
  card?: ReactNode;
  dock: Dock;
  hint: string;
  measuring: boolean;
  noteCount: number;
  onClose: () => void;
  onMoveDock: () => void;
  onOpenPanel: () => void;
  onPickColor: () => void;
  onToggleCss: () => void;
  onToggleNotes: () => void;
  onToggleSpacing: () => void;
  onToggleType: () => void;
  onToggleYoink: () => void;
  onUseInspect: () => void;
  showCss: boolean;
  showSpacing: boolean;
  tool: Tool;
}

/** The floating HUD toolbar, at the bottom of the page or the top. */
export function Toolbar({
  card,
  dock,
  measuring,
  hint,
  noteCount,
  onToggleNotes,
  onToggleCss,
  onToggleSpacing,
  onPickColor,
  onToggleType,
  onToggleYoink,
  onUseInspect,
  showCss,
  showSpacing,
  tool,
  onMoveDock,
  onOpenPanel,
  onClose,
}: ToolbarProps) {
  const moveLabel =
    dock === "bottom"
      ? "Move toolbar to the top"
      : "Move toolbar to the bottom";
  return (
    <div
      className={cn(
        "pointer-events-auto fixed left-1/2 flex -translate-x-1/2 items-center gap-2",
        // The hint always sits on the page side of the toolbar.
        dock === "bottom" ? "bottom-6 flex-col" : "top-6 flex-col-reverse"
      )}
      data-dock={dock}
    >
      <p
        className="bg-graphite/90 text-paper m-0 rounded-md px-2.5 py-1 text-xs"
        role="status"
      >
        {hint}
      </p>
      {card}
      <div
        aria-label="Kestrel tools"
        className="bg-graphite flex h-11 items-center gap-0.5 rounded-xl p-1 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06),0_10px_30px_-8px_rgb(29_32_38/0.45)]"
        role="toolbar"
      >
        <KestrelMark className="mr-1.5 ml-1" size={26} />
        <ToolButton
          label="Inspect"
          onClick={onUseInspect}
          pressed={tool === "inspect" && !measuring}
        >
          <InspectIcon />
        </ToolButton>
        <ToolButton label="Measure: hold Alt" pressed={measuring}>
          <MeasureIcon />
        </ToolButton>
        <ToolButton
          label={showSpacing ? "Hide spacing handles" : "Show spacing handles"}
          onClick={onToggleSpacing}
          pressed={showSpacing}
          toggle
        >
          <SpacingIcon />
        </ToolButton>
        <ToolButton
          label={showCss ? "Hide the CSS card (I)" : "Show the CSS card (I)"}
          onClick={onToggleCss}
          pressed={showCss}
          toggle
        >
          <CssIcon />
        </ToolButton>
        <ToolButton
          label="Read type (T)"
          onClick={onToggleType}
          pressed={tool === "type"}
        >
          <TypeIcon />
        </ToolButton>
        <ToolButton label="Pick a color (C)" onClick={onPickColor}>
          <ColorIcon />
        </ToolButton>
        <ToolButton
          label="Yoink: copy or save an element (Y)"
          onClick={onToggleYoink}
          pressed={tool === "yoink"}
        >
          <YoinkIcon />
        </ToolButton>
        <ToolButton
          badge={noteCount}
          label="Leave a note for Claude Code (N)"
          onClick={onToggleNotes}
          pressed={tool === "note"}
        >
          <NoteIcon />
        </ToolButton>
        <ToolButton label="Ask AI about this element" soon>
          <AskIcon />
        </ToolButton>
        <span className="mx-1 h-5 w-px bg-[#343842]" />
        <button
          aria-label={moveLabel}
          className="hover:bg-graphite-soft hover:text-paper flex size-9 cursor-pointer items-center justify-center rounded-md text-[#c9cdd4]"
          onClick={onMoveDock}
          title={moveLabel}
          type="button"
        >
          <DockIcon up={dock === "bottom"} />
        </button>
        <button
          className="text-paper hover:bg-graphite-soft flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-medium"
          onClick={onOpenPanel}
          title="Open panel (Ctrl+Shift+K)"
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
