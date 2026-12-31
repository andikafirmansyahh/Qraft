import { warp } from "./photo";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import wasm from "zxing-wasm/reader/zxing_reader.wasm?url";
prepareZXingModule({ overrides: { locateFile: () => wasm } });
const utf = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
export type Hit = {
  x: number;
  y: number;
  w: number;
  h: number;
  value: string;
  invalid: boolean;
  ambiguous?: boolean;
};
function hit(
  p: { x: number; y: number }[],
  img: ImageData,
  bytes: Uint8Array,
  invalid = false,
): Hit {
  const xs = p.map((v) => v.x / img.width),
    ys = p.map((v) => v.y / img.height);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  let value = "";
  try {
    value = utf.decode(bytes);
  } catch {
    invalid = true;
  }
  return {
    x,
    y,
    w: Math.max(...xs) - x,
    h: Math.max(...ys) - y,
    value,
    invalid,
  };
}
async function read(img: ImageData, errors = false) {
  const results = await readBarcodes(img, {
    formats: ["QRCode"],
    tryHarder: true,
    tryInvert: true,
    maxNumberOfSymbols: 10,
    returnErrors: errors,
  });
  return results.map((r) =>
    hit(
      Object.values(r.position),
      img,
      r.bytes,
      !r.isValid ||
        r.contentType !== "Text" ||
        r.sequenceSize > 0 ||
        !["QRCode", "QRCodeModel2", "QRCodeModel1"].includes(r.format),
    ),
  );
}
function enhance(img: ImageData, mode: number) {
  const { width: w, height: h, data: d } = img,
    out = new ImageData(w, h);
  const l = new Float32Array(w * h);
  for (let i = 0; i < l.length; i++)
    l[i] = d[4 * i] * 0.299 + d[4 * i + 1] * 0.587 + d[4 * i + 2] * 0.114;
  for (let i = 0; i < l.length; i++) {
    const x = l[i],
      avg = (l[i - 1] + l[i + 1] + l[i - w] + l[i + w]) / 4 || x;
    let v = x;
    switch (mode) {
      case 0:
        v = (x - 128) * 2 + 128;
        break;
      case 1:
        v = x + 4 * (x - avg);
        break;
      case 2:
        v = avg;
        break;
      case 3: {
        const stride = Math.max(4, Math.floor(Math.min(w, h) / 32));
        const mean =
          (x +
            (l[i - stride] ?? x) +
            (l[i + stride] ?? x) +
            (l[i - stride * w] ?? x) +
            (l[i + stride * w] ?? x)) /
          5;
        v = x > Math.min(195, Math.max(55, mean - 10)) ? 255 : 0;
        break;
      }
      case 4:
        v = 255 - x;
    }
    out.data[4 * i] = out.data[4 * i + 1] = out.data[4 * i + 2] = v;
    out.data[4 * i + 3] = 255;
  }
  return out;
}
self.onmessage = async ({
  data: { img, expected, recover, quick, crop, preview },
}) => {
  try {
    if (crop) {
      img = warp(img, crop);
      self.postMessage({ image: img });
      if (preview) return;
    }
    if (expected !== undefined) {
      const r = await read(img);
      self.postMessage(
        r.length === 1 && !r[0].invalid && r[0].value === expected
          ? "match"
          : r.length
            ? "different"
            : "unreadable",
      );
      return;
    }
    const hits: Hit[] = [];
    function merge(v: Hit) {
      const old = hits.find(
        (a) =>
          Math.abs(a.x + a.w / 2 - v.x - v.w / 2) < Math.min(a.w, v.w) * 0.45 &&
          Math.abs(a.y + a.h / 2 - v.y - v.h / 2) < Math.min(a.h, v.h) * 0.45,
      );
      if (!old) {
        if (hits.length < 10) hits.push(v);
        return;
      }
      if (!old.value && v.value) Object.assign(old, v);
      else if (v.value && v.value !== old.value) old.ambiguous = true;
    }
    (await read(img, !quick)).forEach(merge);
    if (recover) {
      if (img.width * img.height > 4000000) {
        const scale = Math.sqrt(4000000 / (img.width * img.height));
        const tmp = await createImageBitmap(img, {
          resizeWidth: Math.round(img.width * scale),
          resizeHeight: Math.round(img.height * scale),
        });
        const ctx = new OffscreenCanvas(tmp.width, tmp.height).getContext(
          "2d",
        )!;
        ctx.drawImage(tmp, 0, 0);
        img = ctx.getImageData(0, 0, tmp.width, tmp.height);
        tmp.close();
      }
      for (let i = 0; i < 5; i++) {
        self.postMessage({ stage: i + 1, hits });
        (await read(enhance(img, i))).forEach(merge);
      }
      if (Math.max(img.width, img.height) < 760) {
        const canvas = new OffscreenCanvas(img.width, img.height),
          ctx = canvas.getContext("2d")!;
        ctx.putImageData(img, 0, 0);
        const large = new OffscreenCanvas(img.width * 2, img.height * 2),
          up = large.getContext("2d")!;
        up.drawImage(canvas, 0, 0, large.width, large.height);
        (await read(up.getImageData(0, 0, large.width, large.height))).forEach(
          merge,
        );
      }
      if (img.width * img.height < 5000000) {
        const jsQR = (await import("jsqr")).default;
        const r = jsQR(img.data, img.width, img.height);
        if (r) {
          const l = r.location;
          merge(
            hit(
              [
                l.topLeftCorner,
                l.topRightCorner,
                l.bottomLeftCorner,
                l.bottomRightCorner,
              ],
              img,
              new Uint8Array(r.binaryData),
            ),
          );
        }
      }
    }
    self.postMessage(
      hits.sort((a, b) => (Math.abs(a.y - b.y) < 0.03 ? a.x - b.x : a.y - b.y)),
    );
  } catch {
    self.postMessage(null);
  }
};
