import { sendMessage } from "../../lib/messaging";
import { useInspectorStore } from "../inspector/store";

export interface Shot {
  /** True when part of the element was outside the window and isn't in the picture. */
  clipped: boolean;
  /** PNG data URL. */
  image: string;
  size: { height: number; width: number };
}

const CAPTURE_SETTLE_MS = 80;

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * A picture of one element as the page shows it. Chrome captures the visible window, so the
 * element is scrolled into view first and Kestrel's HUD is hidden for the moment of the capture.
 */
export async function captureElement(el: Element): Promise<Shot> {
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
  // The HUD fades out from inside its shadow root: styles on the host element itself lose to
  // the shadow root's `all: initial !important` reset.
  useInspectorStore.setState({ capturing: true });
  await nextFrame();
  await nextFrame();
  // Chrome captures its last finished frame; give it a moment to finish one without the HUD.
  await new Promise((resolve) => setTimeout(resolve, CAPTURE_SETTLE_MS));
  let screen: string;
  try {
    screen = await sendMessage("capture:visible");
  } finally {
    useInspectorStore.setState({ capturing: false });
  }
  const rect = el.getBoundingClientRect();
  const left = Math.max(0, rect.left);
  const top = Math.max(0, rect.top);
  const right = Math.min(window.innerWidth, rect.right);
  const bottom = Math.min(window.innerHeight, rect.bottom);
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  const img = await loadImage(screen);
  // The capture is in device pixels; the rect is in CSS pixels (zoom is in devicePixelRatio).
  const scale = window.devicePixelRatio || 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas
    .getContext("2d")
    ?.drawImage(
      img,
      left * scale,
      top * scale,
      width * scale,
      height * scale,
      0,
      0,
      canvas.width,
      canvas.height
    );
  return {
    image: canvas.toDataURL("image/png"),
    size: { width: Math.round(rect.width), height: Math.round(rect.height) },
    clipped:
      left > rect.left ||
      top > rect.top ||
      right < rect.right ||
      bottom < rect.bottom,
  };
}

/** A smaller JPEG of an image, for the library list. */
export async function thumbnail(
  image: string,
  maxWidth = 320
): Promise<string> {
  const img = await loadImage(image);
  const scale = Math.min(1, maxWidth / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    return image;
  }
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export async function copyImage(image: string) {
  const blob = await (await fetch(image)).blob();
  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
}

export interface SvgCopy {
  /** Markup to paste: currentColor kept, so the icon takes the color of its new home. */
  markup: string;
  /** Data URL that shows the icon in the color it had on the page. */
  preview: string;
}

/** An inline SVG as standalone markup. */
export function svgCopy(svg: SVGSVGElement): SvgCopy {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const rect = svg.getBoundingClientRect();
  if (!clone.hasAttribute("width")) {
    clone.setAttribute("width", String(Math.round(rect.width)));
  }
  if (!clone.hasAttribute("height")) {
    clone.setAttribute("height", String(Math.round(rect.height)));
  }
  for (const stamped of clone.querySelectorAll("[data-kestrel-src]")) {
    stamped.removeAttribute("data-kestrel-src");
  }
  clone.removeAttribute("data-kestrel-src");
  const markup = new XMLSerializer().serializeToString(clone);
  const colored = clone.cloneNode(true) as SVGSVGElement;
  colored.style.color = window.getComputedStyle(svg).color;
  const previewMarkup = new XMLSerializer().serializeToString(colored);
  return {
    markup,
    preview: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewMarkup)}`,
  };
}

/** The SVG this element is, or the one inside it. */
export function svgIn(el: Element): SVGSVGElement | null {
  if (el instanceof SVGSVGElement) {
    return el;
  }
  const owner = el.closest("svg");
  return owner ?? el.querySelector("svg");
}

export interface PageSvg extends SvgCopy {
  height: number;
  width: number;
}

const MAX_SVGS = 80;

/** The page's visible inline SVGs, each once, skipping Kestrel's own. */
export function listSvgs(host: Element | null): PageSvg[] {
  const seen = new Set<string>();
  const out: PageSvg[] = [];
  for (const svg of document.querySelectorAll("svg")) {
    if (out.length >= MAX_SVGS) {
      break;
    }
    const rect = svg.getBoundingClientRect();
    const nested = svg.parentElement?.closest("svg") !== null;
    if (nested || rect.width === 0 || host?.contains(svg)) {
      continue;
    }
    const copy = svgCopy(svg);
    if (!seen.has(copy.markup)) {
      seen.add(copy.markup);
      out.push({
        ...copy,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    }
  }
  return out;
}
