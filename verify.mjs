import { chromium } from "playwright";
import jsQR from "jsqr";
import fs from "node:fs";
import assert from "node:assert/strict";
const host = process.env.BASE_URL || "http://127.0.0.1:5185";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    locale: "id-ID",
    viewport: { width: 390, height: 844 },
  });
  const external = [];
  p.on("request", (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(host))
      external.push(new URL(r.url()).origin);
  });
  p.setDefaultTimeout(7000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.goto(host + "/settings");
  await click("Gelap");
  await click("English");
  await p.reload();
  await p.locator("body[data-theme=dark]").waitFor();
  await click("Scan");
  await p.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: () =>
        Promise.reject(new DOMException("denied", "NotAllowedError")),
    });
  });
  await click("Camera");
  await p.getByText(/NotAllowedError/).waitFor();
  for (const ext of ["png", "svg"]) {
    const file = fs.readFileSync("test-results/test." + ext);
    const url =
      "data:image/" +
      (ext === "svg" ? "svg+xml" : "png") +
      ";base64," +
      file.toString("base64");
    const pixels = await p.evaluate(async (src) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      if (im.width !== 1024 || im.height !== 1024) throw Error("resolution");
      const c = document.createElement("canvas");
      c.width = c.height = 512;
      const ctx = c.getContext("2d");
      ctx.drawImage(im, 0, 0, 512, 512);
      const bytes = ctx.getImageData(0, 0, 512, 512).data;
      let str = "";
      for (let i = 0; i < bytes.length; i += 8192)
        str += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return btoa(str);
    }, url);
    assert.equal(
      jsQR(new Uint8ClampedArray(Buffer.from(pixels, "base64")), 512, 512).data,
      "https://example.org/",
    );
    console.log(ext, "independent decode OK");
  }
  assert.deepEqual(external, []);
  console.log("dark theme, English, simulated camera denial, same origin OK");
} finally {
  await browser.close();
}
