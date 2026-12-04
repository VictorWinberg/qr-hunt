import qrcode from "qrcode-generator";

const MARGIN = 2;
// Matches the brown finder patterns of the printed codes already in use.
const FINDER_COLOR = "#6b4423";

// Encodes the bare uuid, like the codes already out there: the scanner sends
// the scanned text to /api/scan/:id. High error correction leaves room for
// the logo placed on top of the centre.
export function qrSvgDataUrl(uuid: string): string {
  const qr = qrcode(0, "H");
  qr.addData(uuid);
  qr.make();
  const size = qr.getModuleCount();
  const inCorner = (i: number) => i < 7 || i >= size - 7;

  const paths = { dark: "", finder: "" };
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!qr.isDark(row, col)) continue;
      const isFinder = inCorner(row) && inCorner(col) && (row < 7 || col < 7);
      paths[isFinder ? "finder" : "dark"] += `M${col} ${row}h1v1h-1z`;
    }
  }

  const box = `${-MARGIN} ${-MARGIN} ${size + MARGIN * 2} ${size + MARGIN * 2}`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" shape-rendering="crispEdges">` +
    `<path fill="#fff" d="M${-MARGIN} ${-MARGIN}h${size + MARGIN * 2}v${size + MARGIN * 2}H${-MARGIN}z"/>` +
    `<path d="${paths.dark}"/><path fill="${FINDER_COLOR}" d="${paths.finder}"/></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
