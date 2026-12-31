import { describe, expect, it } from "vitest";
import {
  payload,
  blocked,
  basic,
  editor,
  edit,
  undo,
  template,
  web,
  type Fields,
} from "./model";
import { contrast, render } from "./qr";
const code = (kind: number, fields: Fields) =>
  payload({ kind, fields, style: basic });
describe("Qraft data contracts", () => {
  it("preserves full URL", () => {
    const url = "https://example.org/abc?test=%20#dest";
    expect(code(0, { url })).toBe(url);
    expect(web("javascript:void(0)")).toBe(false);
    expect(web("http://")).toBe(false);
  });
  it("preserves text", () => {
    const text = "  Halo 🙂\nBaris kedua  ";
    expect(code(1, { text })).toBe(text);
    expect(code(1, { text: "   " })).toBe("");
  });
  it("escapes network delimiters", () =>
    expect(code(2, { ssid: "a:b;c", password: "x,y", hidden: "1" })).toBe(
      "WIFI:T:WPA;S:a\\:b\\;c;P:x\\,y;H:true;;",
    ));
  it("keeps open networks free of old passwords", () =>
    expect(
      code(2, { ssid: "office", security: "nopass", password: "old" }),
    ).toBe("WIFI:T:nopass;S:office;;"));
  it("encodes a WhatsApp message once", () =>
    expect(code(3, { phone: "0812 345-678", message: "Halo 👋" })).toBe(
      "https://wa.me/62812345678?text=Halo%20%F0%9F%91%8B",
    ));
  it("escapes vCard punctuation", () =>
    expect(code(4, { name: "Éva, A", email: "a@example.org" })).toContain(
      "FN:Éva\\, A\r\nEMAIL:",
    ));
  it("rejects mail header injection", () =>
    expect(
      code(5, { to: "a@example.org", subject: "Hello\nCc: a@example.org" }),
    ).toBe(""));
  it("encodes mail bodies", () =>
    expect(code(5, { to: "a@example.org", body: "a & b" })).toBe(
      "mailto:a@example.org?body=a%20%26%20b",
    ));
  it("blocks known restricted formats", () => {
    for (const value of [
      "otpauth://totp/demo",
      "000201010212",
      "https://example.org/?token=x",
      "upi://pay",
      "abc\u0000",
    ])
      expect(blocked(value)).toBe(true);
  });
  it("escapes frame text in standalone SVG", () => {
    const svg = render(
      "demo",
      { ...basic, frame: 1, caption: "<script>&" },
      512,
    );
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;&amp;");
  });
  it("never truncates oversized payloads", () =>
    expect(() => render("A".repeat(5000), basic, 512)).toThrow());
  it("provides high contrast presets", () => {
    for (let i = 0; i < 8; i++)
      expect(contrast(template(i))).toBeGreaterThan(4.5);
  });
  it("groups slider changes and restores history", () => {
    edit({ style: { ...basic, width: 12 } }, "width");
    edit({ style: { ...basic, width: 10 } }, "width");
    undo();
    expect(editor.getState().draft.style.width).toBe(16);
    undo(true);
    expect(editor.getState().draft.style.width).toBe(10);
  });
});

import { wifiFields } from "./model";
import { project, initial } from "./photo";
it.each(["08123456789", "628123456789", "+628123456789"])(
  "normalizes %s",
  (phone) =>
    expect(
      payload({ ...editor.getState().draft, kind: 3, fields: { phone } }),
    ).toBe("https://wa.me/628123456789"),
);
it("rejects empty phone punctuation", () =>
  expect(
    payload({
      ...editor.getState().draft,
      kind: 4,
      fields: { name: "Test", tel: "-----" },
    }),
  ).toBe(""));
it("round trips escaped wifi fields", () => {
  const fields = {
    ssid: "a;b",
    password: "a;b:c",
    hidden: "1",
    security: "WPA",
  };
  expect(
    wifiFields(payload({ ...editor.getState().draft, kind: 2, fields })),
  ).toEqual(fields);
});
it("accounts for crop padding", () =>
  expect(
    project(1000, 1000, initial, {
      x: 48 / 1696,
      y: 48 / 1696,
      w: 1600 / 1696,
      h: 1600 / 1696,
    }),
  ).toEqual({ x: 0, y: 0, w: 1, h: 1 }));
