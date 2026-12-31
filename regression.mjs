import { chromium } from "playwright";
import qr from "qrcode";
import assert from "node:assert/strict";
import fs from "node:fs";
import AxeBuilder from "@axe-core/playwright";
const b = await chromium.launch({ channel: "chrome" });
const context = await b.newContext({
  locale: "id-ID",
  viewport: { width: 390, height: 844 },
});
const p = await context.newPage();
const host = "http://127.0.0.1:5185/";
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
p.setDefaultTimeout(12000);
try {
  await p.goto(host + "create");
  await click("WhatsApp");
  await p.locator(".form input").nth(1).fill("628123456789");
  assert.match(
    await p.locator(".form .note").innerText(),
    /wa.me.628123456789$/,
  );
  await click("Kontak");
  await p.locator(".form input").nth(0).fill("Demo");
  await p.locator(".form input").nth(1).fill("-----");
  assert.equal(await p.locator(".download button").isDisabled(), true);
  await click("WhatsApp");
  assert.equal(
    await p.locator(".form input").nth(1).inputValue(),
    "628123456789",
  );
  await click("URL");
  await p.locator(".form input").fill("https://example.org");
  await p.locator(".download select").last().selectOption("4096");
  await p.locator(".badge.ok").waitFor();
  const [dl] = await Promise.all([
    p.waitForEvent("download"),
    click("Unduh QR"),
  ]);
  const file = await dl.path();
  await click("Pindai");
  const upload = (buffer) =>
    p
      .locator("input[type=file]")
      .setInputFiles({ name: "q.png", mimeType: "image/png", buffer });
  await upload(fs.readFileSync(file));
  await click("Lihat lengkap");
  assert.equal(await p.locator("pre").textContent(), "https://example.org");
  await upload(
    await qr.toBuffer("WIFI:T:WPA;S:Test;P:exampleOnly;;", { width: 512 }),
  );
  await click("Lihat lengkap");
  await click("Buat ulang dan periksa");
  await click("Ganti draf");
  await click("Buat salinan baru");
  assert.equal(
    await p.locator("input[type=password]").inputValue(),
    "exampleOnly",
  );
  console.log("regression OK");
  await p.goto(host + "create");
  await p.locator(".form input").fill("https://example.org/test");
  for (let i = 0; i < 8; i++) {
    await click("Template");
    await p.locator(".tile button").nth(i).click();
    await click("Terapkan gaya");
    await p.locator(".badge.ok,.badge.bad,.badge.warn").waitFor();
    console.log(i, await p.locator(".badge").innerText());
    assert.equal(await p.locator(".download button").isEnabled(), true);
  }
  await click("Pindai");
  await p.evaluate(() => {
    window.streams = [];
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        const s = document.createElement("canvas").captureStream(5);
        window.streams.push(s);
        return s;
      },
    });
  });
  await click("Kamera");
  await click("Ganti");
  await click("Berhenti");
  assert.equal(
    await p.evaluate(() =>
      window.streams.every((s) =>
        s.getTracks().every((t) => t.readyState === "ended"),
      ),
    ),
    true,
  );
  console.log("camera mock released");

  for (const page of [
    "create",
    "scan",
    "recover",
    "templates",
    "settings",
    "library",
    "privacy",
  ]) {
    await p.goto(host + page);
    await p.waitForSelector("h1");
    const result = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    console.log(
      page,
      result.violations.map((v) => [v.id, v.nodes[0].target]),
    );
  }
} finally {
  await b.close();
}
