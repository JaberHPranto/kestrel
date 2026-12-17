/**
 * Turns any CSS color the browser understands (rgb, oklch, color-mix, named) into hex by
 * painting one pixel. Works in the page and in extension pages; no color library needed.
 */
let context: CanvasRenderingContext2D | null = null;

export function cssColorToHex(value: string): string | null {
  if (!value || value === "transparent") {
    return null;
  }
  if (!context) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    context = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!context) {
    return null;
  }
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = "#000";
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
  if (a === 0) {
    return null;
  }
  const hex = [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return `#${hex}`;
}
