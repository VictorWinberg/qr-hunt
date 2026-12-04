import QRCode from "qrcode";

const QUIET_ZONE = 2;
const FINDER_SIZE = 7;
const MODULE_COLOR = "#000";
// Matches the brown finder patterns of the printed codes already in use.
const FINDER_COLOR = "#6b4423";

// Printed codes hold the bare uuid: that is what the codes already out there
// encode and what the scanner sends to /api/scan/:id.
export function qrPayload(uuid: string): string {
  return uuid;
}

// High error correction leaves room for the logo placed on top of the centre.
export function qrSvgDataUrl(text: string): string {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "H" });
  const { size } = modules;
  const isFinder = (row: number, col: number) =>
    (row < FINDER_SIZE && col < FINDER_SIZE) ||
    (row < FINDER_SIZE && col >= size - FINDER_SIZE) ||
    (row >= size - FINDER_SIZE && col < FINDER_SIZE);

  let dark = "";
  let finder = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!modules.get(row, col)) continue;
      const rect = `M${col} ${row}h1v1h-1z`;
      if (isFinder(row, col)) finder += rect;
      else dark += rect;
    }
  }

  const full = size + QUIET_ZONE * 2;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" ` +
    `viewBox="${-QUIET_ZONE} ${-QUIET_ZONE} ${full} ${full}">` +
    `<rect x="${-QUIET_ZONE}" y="${-QUIET_ZONE}" width="${full}" height="${full}" fill="#fff"/>` +
    `<path fill="${MODULE_COLOR}" d="${dark}"/>` +
    `<path fill="${FINDER_COLOR}" d="${finder}"/>` +
    `</svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
