import { useCallback, useState } from "react";
import type { ColorMatches } from "../../lib/color-match";
import { bestName, SAME } from "../../lib/color-match";

interface CopyChipProps {
  value: string;
}

function CopyChip({ value }: CopyChipProps) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(() => {
    navigator.clipboard
      .writeText(value)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  }, [value]);
  const label = copied ? "Copied" : value;
  return (
    <button
      className="hover:bg-graphite-soft cursor-pointer rounded-sm bg-[#2a2e36] px-1.75 py-0.75 font-mono text-[11px]"
      onClick={copy}
      title={`Copy ${value}`}
      type="button"
    >
      {label}
    </button>
  );
}

interface ColorCardProps {
  matches: ColorMatches;
  onClose: () => void;
}

/** What the eyedropper picked: the hex (already copied), its token or Tailwind name, and classes. */
export function ColorCard({ matches, onClose }: ColorCardProps) {
  const { hex, token, tailwind } = matches;
  const name = bestName(matches);
  const value = name ?? `[${hex}]`;
  return (
    <div
      className="bg-graphite text-paper flex w-80 flex-col gap-2 rounded-xl p-2.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06),0_14px_36px_-10px_rgb(29_32_38/0.55)]"
      data-color-card=""
    >
      <div className="flex items-center gap-2.5">
        <span
          className="size-8 shrink-0 rounded-md shadow-[inset_0_0_0_1px_rgb(255_255_255/0.15)]"
          style={{ background: hex }}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-mono text-sm">{hex}</span>
          <span className="text-xs text-[#c9cdd4]">
            Copied.{" "}
            {token ? (
              <>
                {token.distance <= SAME ? "Same as" : "Close to"} your token{" "}
                <span className="text-paper font-mono">{token.name}</span>
                {tailwind ? (
                  <span>
                    {" "}
                    · Tailwind {tailwind.distance <= SAME ? "" : "≈ "}
                    {tailwind.name}
                  </span>
                ) : null}
              </>
            ) : (
              tailwind && (
                <>
                  Tailwind {tailwind.distance <= SAME ? "" : "≈ "}
                  <span className="text-paper font-mono">{tailwind.name}</span>
                </>
              )
            )}
          </span>
        </div>
        <button
          aria-label="Close color"
          className="hover:bg-graphite-soft flex size-6 cursor-pointer items-center justify-center rounded-sm text-[#c9cdd4]"
          onClick={onClose}
          type="button"
        >
          ×
        </button>
      </div>
      <div className="flex flex-wrap gap-1">
        <CopyChip value={`bg-${value}`} />
        <CopyChip value={`text-${value}`} />
        <CopyChip value={`border-${value}`} />
      </div>
    </div>
  );
}
