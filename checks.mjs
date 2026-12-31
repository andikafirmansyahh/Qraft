import { chromium } from "playwright";
import QR from "qrcode";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const host = process.env.BASE_URL || "http://127.0.0.1:5185";
const p = await browser.newPage({ locale: "id-ID" });
p.setDefaultTimeout(6500);
p.on("pageerror", (e) => console.log("error", e.message));
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const status = async () => {
  await p.locator(".badge.ok,.badge.bad,.badge.warn").waitFor();
  return p.locator(".badge").innerText();
};
try {
  await p.goto(host + "/create");
  for (const [i, list] of [
    ["https://example.org/?a=b#hello"],
    [" Halo 🥳\nsecond "],
    ["Guest;Wifi", "demo1234"],
    ["+62", "08123456789", "Halo 🌈"],
    ["Nara Putri", "+628123456789", "nara@example.org"],
    ["nara@example.org", "Halo!", "test \nbaru"],
  ].entries()) {
    await p.locator(".types button").nth(i).click();
    for (const [j, value] of list.entries())
      await p.locator(".form input,.form textarea").nth(j).fill(value);
    const label = await status();
    console.log(i, label);
    assert.equal(label, "Terbaca");
  }
  await click("Warna dan gradien");
  await click("Linear");
  await click("Bingkai");
  await click("Bawah");
  console.log("frame", await status());
  await click("Logo");
  await p.locator("input[type=file]").setInputFiles("public/Qraft-3D.png");
  await p.locator(".sub img").waitFor();
  console.log("logo", await status());
  for (const lang of ["id", "en"]) {
    if (lang === "en") await click("ID");
    for (const route of [
      "create",
      "scan",
      "recover",
      "templates",
      "library",
      "settings",
    ]) {
      await p.goto(host + "/" + route);
      await p.locator("h1").waitFor();
      for (const width of [320, 390, 768, 1024, 1366, 1440]) {
        await p.setViewportSize({ width, height: 844 });
        const over = await p.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        if (over) console.log("overflow", lang, route, width, over);
      }
    }
  }
  await click("EN");
  await click("Pulihkan");
  const codes = await Promise.all(
    ["https://example.org", "https://example.org", "otpauth://totp/test"].map(
      (s) => QR.toDataURL(s, { width: 300 }),
    ),
  );
  const img = await p.evaluate(async (codes) => {
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 300;
    const ctx = c.getContext("2d");
    ctx.filter = "blur(1.6px)";
    for (const [i, url] of codes.entries()) {
      const image = new Image();
      image.src = url;
      await image.decode();
      ctx.drawImage(image, i * 300, 0);
    }
    return c.toDataURL().split(",")[1];
  }, codes);
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "multi.png",
      mimeType: "image/png",
      buffer: Buffer.from(img, "base64"),
    });
  await p.locator(".item").first().waitFor();
  console.log(await p.locator(".item").allTextContents());
  assert.equal(await p.locator(".item").count(), 3);
  await p.locator(".item").last().click();
  assert.equal(await p.locator(".guide .bad").count(), 1);
  await p.locator(".item").first().click();
  await click("Atur manual");
  await click("Coba pulihkan");
  await p.locator(".item").first().waitFor();
  console.log("manual", await p.locator(".item").allTextContents());
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-390));
  throw e;
} finally {
  await browser.close();
}
