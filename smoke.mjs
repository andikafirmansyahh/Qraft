import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import QR from "qrcode";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const p = await browser.newPage({
  locale: "id-ID",
  viewport: { width: 1440, height: 970 },
});
p.setDefaultTimeout(8000);
p.on("pageerror", (e) => console.log(e.message));
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 180));
});
p.on("dialog", (d) => d.accept());
const host = process.env.BASE_URL || "http://127.0.0.1:5185";
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const shot = (name) =>
  p.screenshot({ path: "test-results/" + name + ".png", fullPage: true });
fs.mkdirSync("test-results", { recursive: true });
try {
  await p.goto(host + "/create");
  await p.locator(".form input").fill("https://example.org/");
  await p.waitForFunction(
    () => !document.querySelector(".badge").textContent.includes("Memeriksa"),
  );
  console.log(await p.locator(".badge").innerText());
  await shot("desktop");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  await click("Periksa keterbacaan");
  console.log(await p.locator("dialog").innerText());
  await click("Tutup");
  const exportQR = async (format = "PNG") => {
    await p.locator(".download select").first().selectOption(format);
    const [download] = await Promise.all([
      p.waitForEvent("download"),
      click("Unduh QR"),
    ]);
    await download.saveAs("test-results/test." + format.toLowerCase());
  };
  await exportQR();
  await exportQR("SVG");
  await click("Simpan ke koleksi");
  await p.locator("dialog input").fill("Coba");
  await click("Simpan");
  await click("Koleksi");
  await p.locator(".tile").waitFor();
  await p.locator(".tile .ico").click();
  await p.waitForSelector("[aria-pressed=true][aria-label^=Favorit]");
  await p.reload();
  await p.locator(".tile").waitFor();
  await click("Pindai");
  await p.locator("input[type=file]").setInputFiles("test-results/test.png");
  await click("Lihat lengkap");
  assert.equal(await p.locator("pre").textContent(), "https://example.org/");
  await click("Buat ulang dan periksa");

  await p.locator(".badge.ok").waitFor();
  console.log("export, library, scan, recovery OK");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-450));
  throw e;
} finally {
  await browser.close();
}
