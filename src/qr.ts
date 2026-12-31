import QRCode from "qrcode";
import type { Style } from "./model";
export function contrast(s: Style) {
  const rgb = (v: string) =>
    [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
  const lum = (a: number[]) =>
    a.reduce(
      (sum, c, i) =>
        sum +
        [0.2126, 0.7152, 0.0722][i] *
          (c <= 10 ? c / 3294.6 : ((c / 255 + 0.055) / 1.055) ** 2.4),
      0.05,
    );
  const a = rgb(s.ink),
    b = rgb(s.end),
    bg = lum(rgb(s.bg));
  return Math.min(
    ...Array.from({ length: s.gradient ? 101 : 1 }, (_, i) => {
      const r = lum(a.map((x, j) => x + ((b[j] - x) * i) / 100)) / bg;
      return Math.max(r, 1 / r);
    }),
  );
}
export function render(data: string, s: Style, size: number) {
  if (
    !Number.isInteger(size) ||
    size < 256 ||
    size > 4096 ||
    ![s.ink, s.end, s.bg].every((x) => /^#[0-9a-f]{6}$/i.test(x))
  )
    throw Error();
  const { modules: m } = QRCode.create(
    [{ mode: "byte", data: new TextEncoder().encode(data) }],
    {
      errorCorrectionLevel:
        s.ec === "Auto" ? (s.logo ? "H" : "M") : (s.ec as "M"),
    },
  );
  const n = m.size,
    band = s.frame ? Math.round(size * 0.12) : 0,
    u = Math.floor((size - band) / (n + 8));
  if (u < 1) throw Error();
  const x = Math.floor((size - u * n) / 2),
    y = Math.floor((size - band - u * n) / 2) + (s.frame === 1 ? band : 0);
  const angle = (s.angle * Math.PI) / 180,
    a = Math.cos(angle) * 0.5,
    b = Math.sin(angle) * 0.5;
  const gradient =
    s.gradient === 1
      ? '<linearGradient id="g" x1="' +
        (0.5 - a) +
        '" y1="' +
        (0.5 - b) +
        '" x2="' +
        (0.5 + a) +
        '" y2="' +
        (0.5 + b) +
        '">'
      : '<radialGradient id="g" r="70%">';
  const color = s.gradient ? "url(#g)" : s.ink;
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 ' +
    size +
    " " +
    size +
    '"><defs>' +
    gradient +
    '<stop stop-color="' +
    s.ink +
    '"/><stop offset="1" stop-color="' +
    s.end +
    '"/>' +
    (s.gradient === 1 ? "</linearGradient>" : "</radialGradient>") +
    "</defs>";
  if (!s.transparent)
    svg += '<rect width="100%" height="100%" fill="' + s.bg + '"/>';
  if (band) {
    const top = s.frame === 1 ? 0 : size - band;
    const label = s.caption
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    svg +=
      '<rect y="' +
      top +
      '" width="100%" height="' +
      band +
      '" fill="' +
      s.ink +
      '"/><text x="50%" y="' +
      (top + band * 0.65) +
      '" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="' +
      Math.min(band * 0.46, (size * 0.89) / Math.max(1, s.caption.length)) +
      '" fill="white">' +
      label +
      "</text>";
  }
  let path = "",
    reserved = "";
  function square(i: number, j: number, w: number, r: number) {
    if (!r) return "M" + i + " " + j + "h" + w + "v" + w + "h-" + w + "Z";
    const arc = "a" + r + " " + r + " 0 0 1 ",
      d = w - r * 2;
    return (
      "M" +
      (i + r) +
      " " +
      j +
      "h" +
      d +
      arc +
      r +
      " " +
      r +
      "v" +
      d +
      arc +
      -r +
      " " +
      r +
      "h-" +
      d +
      arc +
      -r +
      " " +
      -r +
      "v-" +
      d +
      arc +
      r +
      " " +
      -r +
      "Z"
    );
  }
  const radius = [0, 0.28, 0.5];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if ((i < 7 && j < 7) || (i >= n - 7 && j < 7) || (i < 7 && j >= n - 7))
        continue;
      if (m.get(j, i))
        path += square(i, j, 1, m.isReserved(j, i) ? 0 : radius[s.module]);
    }
  for (const [i, j] of [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ])
    path +=
      square(i, j, 7, 7 * radius[s.edge]) +
      square(i + 1, j + 1, 5, 5 * radius[s.edge]) +
      square(i + 2, j + 2, 3, 3 * radius[s.center]);
  svg +=
    '<g transform="translate(' +
    x +
    " " +
    y +
    ") scale(" +
    u +
    ')"><path fill-rule="evenodd" fill="' +
    color +
    '" d="' +
    path +
    '"/>';
  if (s.logo && /^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(s.logo)) {
    const w = (n * s.width) / 100,
      p = s.padding / u,
      l = (n - w) / 2;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++)
        if (m.isReserved(j, i)) reserved += square(i, j, 1, 0);
    svg +=
      '<defs><clipPath id="safe"><path clip-rule="evenodd" d="' +
      square(0, 0, n, 0) +
      reserved +
      '"/></clipPath></defs><g clip-path="url(#safe)"><rect x="' +
      (l - p) +
      '" y="' +
      (l - p) +
      '" width="' +
      (w + 2 * p) +
      '" height="' +
      (w + 2 * p) +
      '" fill="' +
      s.bg +
      '"/><image x="' +
      l +
      '" y="' +
      l +
      '" width="' +
      w +
      '" height="' +
      w +
      '" href="' +
      s.logo +
      '"/></g>';
  }
  return svg + "</g></svg>";
}
export const src = (svg: string) =>
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
export async function raster(svg: string, bg?: string) {
  const image = new Image();
  image.src = src(svg);
  await image.decode();
  const c = document.createElement("canvas");
  c.width = c.height = image.width;
  const ctx = c.getContext("2d")!;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  ctx.drawImage(image, 0, 0);
  return c;
}
export async function download(svg: string, format: string) {
  const blob =
    format === "SVG"
      ? new Blob([svg], { type: "image/svg+xml" })
      : await new Promise<Blob>(async (resolve, reject) => {
          try {
            (await raster(svg)).toBlob((b) => (b ? resolve(b) : reject()));
          } catch {
            reject();
          }
        });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "qraft-" + Date.now() + "." + format.toLowerCase();
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  return link.download;
}
