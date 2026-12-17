import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "../../components/ui/button";
import type { ColorMatches } from "../../lib/color-match";
import { bestName, createColorMatcher } from "../../lib/color-match";
import { sendMessage } from "../../lib/messaging";
import type { PageAnalysis, PageColor } from "../color/analyze";
import { Section } from "../panel/property-row";

const COPIED_FOR_MS = 1500;
const ROLE_LABEL: Record<string, string> = {
  text: "text",
  background: "bg",
  border: "border",
  icon: "icon",
};

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(null), COPIED_FOR_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = useCallback((value: string) => {
    navigator.clipboard
      .writeText(value)
      .then(() => setCopied(value))
      .catch(() => setCopied(null));
  }, []);
  return { copied, copy };
}

interface SwatchProps {
  color: PageColor;
  copied: boolean;
  matches: ColorMatches | null;
  onCopy: (hex: string) => void;
}

function Swatch({ color, copied, matches, onCopy }: SwatchProps) {
  const name = matches ? bestName(matches) : null;
  const copy = useCallback(() => onCopy(color.hex), [color.hex, onCopy]);
  return (
    <button
      className="hover:bg-mist flex cursor-pointer items-center gap-2.5 rounded-md p-1.5 text-left"
      onClick={copy}
      title={`Copy ${color.hex}. Used ${color.count}× as ${color.roles.join(", ")}`}
      type="button"
    >
      <span
        className="size-8 shrink-0 rounded-md shadow-[inset_0_0_0_1px_rgb(29_32_38/0.12)]"
        style={{ background: color.hex }}
      />
      <span className="flex min-w-0 flex-col">
        <span className="font-mono text-xs">
          {copied ? "Copied" : color.hex}
        </span>
        <span className="text-slate truncate text-[11px]">
          {name ?? "no close match"} ·{" "}
          {color.roles.map((r) => ROLE_LABEL[r]).join(", ")}
        </span>
      </span>
    </button>
  );
}

/** The page's colors as a Tailwind v4 @theme block, named after their closest match. */
function themeBlock(
  colors: PageColor[],
  match: (hex: string) => ColorMatches | null
) {
  const used = new Set<string>();
  const lines = colors.map((color, index) => {
    const matches = match(color.hex);
    let name = (matches && bestName(matches)) ?? `page-${index + 1}`;
    if (used.has(name)) {
      name = `${name}-${index + 1}`;
    }
    used.add(name);
    return `  --color-${name}: ${color.hex};`;
  });
  return ["@theme {", ...lines, "}"].join("\n");
}

interface PageStylesProps {
  tabId: number | null;
}

/** Every color and font the page uses, most used first. */
export function PageStyles({ tabId }: PageStylesProps) {
  const [analysis, setAnalysis] = useState<PageAnalysis | null>(null);
  const [tokens, setTokens] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const { copied, copy } = useCopy();

  const read = useCallback(() => {
    if (tabId === null) {
      return;
    }
    setFailed(false);
    Promise.all([
      sendMessage("page:analyze", undefined, tabId),
      sendMessage("tokens:read", undefined, tabId),
    ])
      .then(([result, profile]) => {
        setAnalysis(result);
        setTokens(profile.colors);
      })
      .catch(() => setFailed(true));
  }, [tabId]);

  useEffect(() => {
    read();
  }, [read]);

  const match = useMemo(() => createColorMatcher(tokens), [tokens]);
  const copyTheme = useCallback(() => {
    if (analysis) {
      copy(themeBlock(analysis.colors, match));
    }
  }, [analysis, copy, match]);

  if (failed) {
    return (
      <Section title="Colors and fonts">
        <p className="text-slate m-0 text-xs">
          Start the inspector on this page to read its colors and fonts.
        </p>
      </Section>
    );
  }
  if (!analysis) {
    return (
      <Section title="Colors and fonts">
        <p className="text-slate m-0 text-xs">Reading the page…</p>
      </Section>
    );
  }

  return (
    <>
      <Section
        aside={
          <Button onClick={read} size="sm" variant="ghost">
            Refresh
          </Button>
        }
        title={`Colors (${analysis.colors.length})`}
      >
        <div className="-mx-1.5 grid grid-cols-2 gap-0.5">
          {analysis.colors.map((color) => (
            <Swatch
              color={color}
              copied={copied === color.hex}
              key={color.hex}
              matches={match(color.hex)}
              onCopy={copy}
            />
          ))}
        </div>
        <Button onClick={copyTheme} size="sm">
          {copied?.startsWith("@theme") ? "Copied" : "Copy as @theme"}
        </Button>
      </Section>
      <Section title={`Fonts (${analysis.fonts.length})`}>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {analysis.fonts.map((font) => (
            <li className="flex flex-col gap-1" key={font.family}>
              <span className="text-sm font-medium">{font.family}</span>
              <span className="text-slate font-mono text-[11px]">
                Weights {font.weights.join(", ")}
              </span>
              <span className="text-slate font-mono text-[11px]">
                Sizes {font.sizes.map((s) => `${s}px`).join(", ")}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
