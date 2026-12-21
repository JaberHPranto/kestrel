import type { SVGProps } from "react";

const base = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

type IconProps = SVGProps<SVGSVGElement>;

export const InspectIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M5 3l14 7-6 2-2 6z" />
  </svg>
);
export const MeasureIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <rect height="8" rx="1.5" width="20" x="2" y="8" />
    <path d="M7 8v3M11 8v4M15 8v3M19 8v4" />
  </svg>
);
export const SpacingIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <rect height="18" rx="2" width="18" x="3" y="3" />
    <rect height="8" rx="1" width="8" x="8" y="8" />
  </svg>
);
export const CssIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M8 4H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1M16 4h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1" />
  </svg>
);
export const TypeIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M5 6V4h14v2M12 4v16M9 20h6" />
  </svg>
);
export const ColorIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10z" />
  </svg>
);
export const YoinkIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14" />
  </svg>
);
export const NoteIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M4 4h16v12H9l-5 4z" />
  </svg>
);
export const AskIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.5-4.5M11 8v6M8 11h6" />
  </svg>
);
export const PanelIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <rect height="16" rx="2" width="18" x="3" y="4" />
    <path d="M15 4v16" />
  </svg>
);
export const CloseIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const CopyIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <rect height="12" rx="2" width="12" x="9" y="9" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </svg>
);
export const TargetIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <circle cx="12" cy="12" r="7" />
    <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
  </svg>
);
/** Two bars and an arrow between them: moves the toolbar to the other edge. */
export const DockIcon = ({ up, ...p }: IconProps & { up: boolean }) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d={up ? "M5 4h14" : "M5 20h14"} />
    <path d={up ? "M12 20V9M8 13l4-4 4 4" : "M12 4v11M8 11l4 4 4-4"} />
  </svg>
);
export const CheckIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
export const ChevronIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);
export const ExternalIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);
export const ImageIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <rect height="16" rx="2" width="18" x="3" y="4" />
    <circle cx="9" cy="10" r="1.5" />
    <path d="m21 16-5-5-9 9" />
  </svg>
);
export const DownloadIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </svg>
);
export const SearchIcon = (p: IconProps) => (
  <svg aria-hidden="true" {...base} {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);
