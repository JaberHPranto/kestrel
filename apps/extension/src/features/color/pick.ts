import { readTokenProfile } from "@kestrel/tw-engine/tokens";
import type { ColorMatches } from "../../lib/color-match";
import { createColorMatcher } from "../../lib/color-match";
import { useInspectorStore } from "../inspector/store";

interface EyeDropperResult {
  sRGBHex: string;
}
type EyeDropperConstructor = new () => {
  open: () => Promise<EyeDropperResult>;
};

/** The page's tokens can change (a theme toggle), so the matcher is rebuilt for each pick. */
function matchOnPage(hex: string): ColorMatches | null {
  const root = window.getComputedStyle(document.documentElement);
  const { colors } = readTokenProfile((name) => root.getPropertyValue(name));
  return createColorMatcher(colors)(hex);
}

/** Shows a color's matches in the HUD and copies its hex. */
function showColor(hex: string) {
  const matches = matchOnPage(hex);
  if (!matches) {
    return;
  }
  useInspectorStore.setState({ picked: matches });
  navigator.clipboard.writeText(matches.hex).catch(() => undefined);
}

/**
 * Opens Chrome's eyedropper. Must run inside a click or key press: Chrome only opens it for one.
 * Returns false when the browser has no eyedropper.
 */
export async function pickColor(): Promise<boolean> {
  const { EyeDropper } = window as unknown as {
    EyeDropper?: EyeDropperConstructor;
  };
  if (!EyeDropper) {
    return false;
  }
  try {
    const { sRGBHex } = await new EyeDropper().open();
    showColor(sRGBHex);
  } catch {
    // Esc closes the eyedropper without a color: nothing to show.
  }
  return true;
}
